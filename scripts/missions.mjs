// How often the autopilot wins each kind of Long War sortie, and how it loses. The world loads once per sortie and is flown several times.
// Usage: node scripts/missions.mjs [flights per place] [skill] [jet] [kinds, comma separated] [steps, comma separated] [twist]
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const [n, skill, jet, only, steps, twist] = [+process.argv[2] || 4, +(process.argv[3] ?? .7), process.argv[4] || 'f16', process.argv[5] || '', (process.argv[6] || '1,3,5').split(',').map(Number), process.argv[7] || ''], errs = [], out = {};
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async () => { const p = await b.newPage({ viewport: { width: 416, height: 192 } }); p.on('pageerror', (e) => errs.push(e.stack || e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); await p.goto(process.env.URL || 'http://localhost:4173/?debug'); await p.waitForFunction(() => window.sa, null, { timeout: 60000 }); await p.addScriptTag({ path: 'scripts/bot.js' }); return p; };
let p = await open(); const kinds = only ? only.split(',') : await p.evaluate(() => sa.kinds()); await p.close(); const jobs = kinds.flatMap((k) => steps.flatMap((s) => [0, 1].map((i) => [k, s, i])));
await Promise.all([0, 1, 2].map(async () => {
  while (jobs.length) {
    const [kind, step, i] = jobs.shift(), p = await open();
    const r = await p.evaluate(async ([kind, step, i, n, skill, jet, twist]) => {
      Object.assign(sa.save, { jet, weapon: 'amraam', flown: true, run: null, shop: {} }); sa.newRun(); const R = sa.save.run; R.step = step; R.draft = null; for (let k = 0; k < step; k++) { const d = sa.draw(R.boons)[0]; R.boons[d] = (R.boons[d] || 0) + 1; }
      let m, tries = 0; const seen = []; do { m = sa.routes(step).find((x) => x.kind === kind); } while (!m && tries++ < 400); if (!m) return []; if (twist) m = sa.sortie(kind, m.map, step, m.palette, twist, 'rare'); else m = sa.sortie(kind, m.map, step, m.palette);
      R.routes = [m]; sa.openRun(); sa.setSel(0); await sa.takeOff(); const g = sa.game, I = sa.input, out = [];
      for (let k = 0; k < n; k++) { if (k) { m = sa.sortie(kind, m.map, step, m.palette, twist || undefined, 'rare'); g.clearAll?.(); R.hull = 1; g.start(m, jet, 'amraam', R); } Object.assign(I, { x: 0, y: 0, fire: false, boost: false, brake: false }); let c = 0; while (!(g.result && g.endT > .3) && c++ < 20000) { bot(skill); g.step(1 / 60); sa.fx.update(1 / 60, sa.cam, g.bullets); } out.push({ map: m.map, r: g.result, t: Math.round(c / 60), left: g.left(), h: Math.round(g.hull / g.hullMax * 100), s: g.score, f: g.friend ? Math.round(g.friend.hp / g.friend.max * 100) : '', th: g.G?.through ?? '' }); } return out;
    }, [kind, step, i, n, skill, jet, twist]).catch((e) => (errs.push(e.message), [])); await p.close(); (out[kind] ||= []).push(...r.map((x) => ({ ...x, step }))); if (process.env.LIVE) console.log(kind, step, r.map((x) => `${x.map} ${x.r} t${x.t} h${x.h} s${x.s} ${x.f !== '' ? `f${x.f}` : ''}${x.th !== '' ? `th${x.th}` : ''}${x.r === 'win' ? '' : ` (${x.left})`}`).join(' | '));
  }
}));
for (const k of kinds) { const l = out[k] || [], pc = (f) => Math.round(l.filter(f).length / (l.length || 1) * 100), av = (f) => Math.round(l.reduce((a, x) => a + f(x), 0) / (l.length || 1)); console.log(k.padEnd(10), `${pc((x) => x.r === 'win')}% won`.padEnd(10), `down ${pc((x) => x.r === 'down')}%, late ${pc((x) => x.r === 'time')}%, lost ${pc((x) => x.r === 'lost')}%`.padEnd(34), `${av((x) => x.t)} s, hull ${av((x) => x.h)}%, score ${av((x) => x.s)}, by step ${steps.map((s) => { const q = l.filter((x) => x.step === s); return Math.round(q.filter((x) => x.r === 'win').length / (q.length || 1) * 100); }).join('/')}`); }
console.log('errors:', errs.length ? [...new Set(errs)].slice(0, 6) : 'none'); await b.close();
