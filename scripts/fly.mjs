// Autopilot play test: flies whole missions in a real browser. Usage: node scripts/fly.mjs [runs] [skill 0-1, -1 = hands off] [missions, e.g. 1,2] [jet] [weapon]. LEVEL=easy|normal|ace picks the difficulty, SPEED=throttle|meter the speed control
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const runs = +process.argv[2] || 3, skills = (process.argv[3] ?? '.7').split(',').map(Number), ms = (process.argv[4] || '1,2,3,4,5,6,7,8,9').split(',').map(Number), jet = process.argv[5] || 'f16', wep = process.argv[6] || 'amraam', errs = [];
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), jobs = skills.flatMap((s) => ms.map((m) => [m, s])), out = []; let j = 0;
await Promise.all([0, 1, 2, 3].map(async () => {
  const p = await b.newPage({ viewport: { width: 416, height: 192 } }); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto((process.env.URL || 'http://localhost:4173') + '/?debug'); await p.waitForFunction(() => window.sa, null, { timeout: 60000 }); await p.addScriptTag({ path: 'scripts/bot.js' });
  while (j < jobs.length) {
    const [m, skill] = jobs[j++], R = []; for (let i = 0; i < runs; i++) {
      await p.evaluate(([m, jet, wep, level, speed]) => { sa.save.jet = jet; sa.save.weapon = wep; sa.settings.level = level; sa.settings.speed = speed; return sa.fly(m - 1); }, [m, jet, wep, process.env.LEVEL || 'normal', process.env.SPEED || 'throttle']);
      R.push(await p.evaluate((skill) => { const g = sa.game, I = sa.input; let n = 0, stall = 0, pull = 0; Object.assign(I, { x: 0, y: 0, fire: false, boost: false, brake: false }); while (!(g.result && g.endT > .5) && n++ < 20000) { if (skill >= 0) bot(skill); g.step(1 / 60); sa.fx.update(1 / 60, sa.cam, g.bullets); stall += g.stalled ? 1 : 0; pull += g.pull ? 1 : 0; } return { r: g.crashed ? 'crash' : g.result || 'stuck', t: Math.round(g.time), hull: Math.round(100 * g.hull / g.hullMax), wave: g.wave + 1, kills: g.kills, stars: g.stars, cr: g.credits, stall: Math.round(stall / 60), pull: Math.round(pull / 60), left: g.left(), score: g.score }; }, skill));
    }
    out.push([m, skill, R]);
  }
}));
out.sort((a, b) => a[1] - b[1] || a[0] - b[0]); for (const [m, s, R] of out) console.log(`m${m} skill ${s}: ${R.filter((r) => r.r === 'win').length}/${R.length}  ` + R.map((r) => `${r.r}${r.r === 'win' ? '*'.repeat(r.stars) : ` w${r.wave}(${r.left})`} t${r.t} h${r.hull} k${r.kills} c${r.cr} s${r.stall} p${r.pull}`).join(' | '));
console.log('errors:', errs.length ? [...new Set(errs)] : 'none'); await b.close();
