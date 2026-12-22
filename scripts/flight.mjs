// Flight model checks: a full loop, a stall and its recovery, a crash, and the cost of a frame in each map.
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const ok = (n, v, x = '') => { console.log(v ? 'ok  ' : 'FAIL', n, x); if (!v) process.exitCode = 1; };
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 832, height: 384 } });
await p.goto('http://localhost:4173/?debug'); await p.waitForFunction(() => window.sa, null, { timeout: 60000 });
await p.evaluate(() => { sa.settings.easy = false; return sa.fly(1); });
const R = await p.evaluate(() => {
  const g = sa.game, I = sa.input, P = g.p, T = sa.THREE; const reset = (y, sp) => { g.hull = g.hullMax; g.place(0, y, 1700, 0); P.speed = sp; g.stalled = false; Object.assign(I, { x: 0, y: 0, fire: false, boost: false, brake: false }); }, up = new T.Vector3(); g.waveT = 1e9;
  reset(600, 200); I.y = 1; I.boost = true; let inv = 0, n = 0, top = 0; const y0 = P.pos.y; for (; n < 900; n++) { g.step(1 / 60); up.set(0, 1, 0).applyQuaternion(P.q); inv = Math.min(inv, up.y); top = Math.max(top, P.pos.y); if (inv < -.9 && up.y > .97 && P.pitch < .15 && P.pitch > -.4) break; } const loop = { secs: +(n / 60).toFixed(1), inv: +inv.toFixed(2), height: Math.round(top - y0) };
  reset(900, 120); I.y = 1; I.boost = false; let st = -1, rec = -1; for (n = 0; n < 1500; n++) { if (P.pitch > 1.1) I.y = 0; g.step(1 / 60); if (g.stalled && st < 0) st = n; if (st >= 0) I.y = 0; if (st >= 0 && !g.stalled) { rec = n; break; } } const stall = { at: +(st / 60).toFixed(1), rec: +((rec - st) / 60).toFixed(1), y: Math.round(P.pos.y) };
  reset(400, 160); I.y = -1; for (n = 0; n < 900 && !g.result; n++) g.step(1 / 60); return { loop, stall, crash: g.crashed };
});
ok('loop', R.loop.inv < -.9 && R.loop.secs < 14, JSON.stringify(R.loop)); ok('stall and recover', R.stall.at > 0 && R.stall.rec > 0, JSON.stringify(R.stall)); ok('crash', R.crash);
for (let i = 0; i < 6; i++) { await p.evaluate((i) => sa.fly(i), i); const c = await p.evaluate(() => { for (let k = 0; k < 400; k++) sa.game.step(1 / 60); const t = performance.now(); for (let k = 0; k < 300; k++) sa.tick(1 / 60); const ms = (performance.now() - t) / 300; sa.render(); return { calls: sa.renderer.info.render.calls, ktris: Math.round(sa.renderer.info.render.triangles / 1000), logic: +ms.toFixed(2) }; }); ok(`map ${i + 1} frame cost`, c.calls < 180 && c.ktris < 260, JSON.stringify(c)); }
await b.close();
