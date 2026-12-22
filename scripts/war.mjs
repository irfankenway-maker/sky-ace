// Autopilot play test of whole Long War runs, through the real result and upgrade steps.
// Usage: node scripts/war.mjs [runs] [skill] [jet] [weapon] [permanent upgrade level]
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const [runs, skill, jet, wep, lvl] = [+process.argv[2] || 8, +(process.argv[3] ?? .7), process.argv[4] || 'f16', process.argv[5] || 'amraam', +process.argv[6] || 0], errs = [], out = []; let j = 0;
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all([0, 1, 2, 3].map(async () => {
  const p = await b.newPage({ viewport: { width: 416, height: 192 } }); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); await p.goto('http://localhost:4173/?debug'); await p.waitForFunction(() => window.sa, null, { timeout: 60000 }); await p.addScriptTag({ path: 'scripts/bot.js' });
  while (j++ < runs) {
    const log = []; await p.evaluate(([jet, wep, l]) => { Object.assign(sa.save, { jet, weapon: wep, credits: 0, flown: true, run: null, shop: l ? { hull: l, dmg: l, gun: l, wing: l, start: Math.min(3, l), life: 1 } : {} }); sa.newRun(); }, [jet, wep, lvl]);
    for (let s = 0; s < 8; s++) {
      const r = await p.evaluate(async (skill) => { const R = sa.save.run; while (R.draft) { sa.openRun(); document.querySelector('#cards button').click(); } sa.setSel(Math.floor(Math.random() * R.routes.length)); const m = R.routes[0]; await sa.takeOff(); const g = sa.game, I = sa.input; Object.assign(I, { x: 0, y: 0, fire: false, boost: false, brake: false }); let n = 0; const c0 = sa.save.credits; while (!(g.result && g.endT > .5) && n++ < 20000) { if (skill >= 0) bot(skill); g.step(1 / 60); sa.fx.update(1 / 60, sa.cam, g.bullets); } for (let i = 0; i < 1200 && document.getElementById('end').hidden; i++) sa.tick(1 / 60); return { m: g.mission?.title || m.title, r: g.crashed ? 'crash' : g.result || 'stuck', t: Math.round(g.time), h: Math.round(100 * g.hull / g.hullMax), k: g.kills, c: sa.save.credits, live: !!sa.save.run, left: g.left() }; }, skill);
      log.push(r); if (!r.live) break;
    }
    out.push(log);
  }
}));
for (const L of out) console.log(`${L.at(-1).r === 'win' ? 'WON ' : 'lost'} ${L.length} sorties, ${L.at(-1).c} credits: ` + L.map((r) => `${r.m} ${r.r}${r.r === 'win' ? '' : ` (${r.left})`} t${r.t} h${r.h}`).join(' | '));
console.log('errors:', errs.length ? [...new Set(errs)] : 'none'); await b.close();
