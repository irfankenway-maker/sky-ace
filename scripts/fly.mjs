// Autopilot test: flies whole missions in a real browser and reports the results. Usage: node scripts/fly.mjs [runs] [skill 0-1]
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const runs = +process.argv[2] || 3, skill = +(process.argv[3] ?? .7), url = process.env.URL || 'http://localhost:4173';
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 832, height: 384 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto(url + '/?debug'); await p.waitForFunction(() => window.sa, null, { timeout: 60000 });
for (let i = 0; i < runs; i++) console.log(JSON.stringify(await p.evaluate((skill) => {
  const { game: g, input: I } = sa; g.start(); const idle = skill < 0; let bumps = 0, n = 0; const h0 = g.hurt.bind(g); g.hurt = (x, c) => { if (c && g.sinceHit >= .6) bumps++; h0(x, c); };
  const w = (x) => Math.atan2(Math.sin(x), Math.cos(x)); let ex = 0, ey = 0;
  while (!(g.result && g.endT > 1) && n++ < 14000) {
    let t = g.target; if (!t) t = [...g.drones].sort((a, b) => a.dist - b.dist)[0]; I.x = I.y = 0; I.fire = false; I.boost = false; if (idle) { g.step(1 / 60); continue; }
    if (n % 30 === 0) { ex = (Math.random() - .5) * (1 - skill); ey = (Math.random() - .5) * .6 * (1 - skill); }
    if (g.inc && Math.random() < skill) { I.x = 1; } else if (t) { const dx = t.pos.x - g.p.pos.x, dy = t.pos.y - g.p.pos.y, dz = t.pos.z - g.p.pos.z, e = w(Math.atan2(-dx, -dz) - g.p.yaw) + ex, pt = Math.atan2(dy, Math.hypot(dx, dz)) + ey; I.x = Math.max(-1, Math.min(1, -e * 2.2)); I.y = Math.max(-1, Math.min(1, pt / .98)); I.fire = Math.abs(e) < .16 && t.dist < 700; I.boost = t.dist > 800 && Math.abs(e) < .4; if (g.locked && Math.random() < .05 * skill) I.missile = true; }
    g.step(1 / 60); sa.fx.update(1 / 60, sa.cam, g.bullets);
  }
  g.hurt = h0; return { result: g.result, score: g.score, rank: g.rank, kills: g.kills, timeLeft: Math.round(g.time), hull: Math.round(g.hull), wave: g.wave + 1, bumps, arches: g.archN, acc: +(g.hits / g.shots).toFixed(2) };
}, skill)));
console.log('errors:', errs.length ? errs : 'none'); await b.close(); if (errs.length) process.exit(1);
