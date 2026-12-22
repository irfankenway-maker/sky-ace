// Pictures of how the current target is marked: out of lock, locked, just switched and out of view; outside and in the cockpit; phone and Deck size.
import { createRequire } from 'node:module'; import fs from 'node:fs'; const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
fs.mkdirSync('shots', { recursive: true }); const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all([[false, false, 1], [false, true, 2], [true, false, 4], [true, true, 7]].map(async ([deck, inside, m]) => {
  const p = await b.newPage({ viewport: deck ? { width: 848, height: 530 } : { width: 832, height: 384 }, deviceScaleFactor: 1.5, hasTouch: !deck }); p.on('pageerror', (e) => { console.log('ERR', e.message); process.exitCode = 1; });
  await p.goto('http://localhost:4173/?debug'); await p.waitForFunction(() => window.sa, null, { timeout: 60000 }); await p.addScriptTag({ path: 'scripts/bot.js' });
  await p.evaluate(([i, m]) => { sa.save.flown = true; sa.settings.cockpit = i; return sa.fly(m); }, [inside, m]); await p.waitForFunction(() => document.getElementById('boot').className === 'off'); await p.waitForTimeout(700);
  const shot = async (n, how) => { const r = await p.evaluate((how) => {
    const g = sa.game, hold = () => { sa.input.missile = sa.input.special = sa.input.next = false; g.hull = g.hullMax; };
    const until = (f, n = 1500) => { for (let i = 0; i < n && !f(); i++) { bot(1); hold(); sa.tick(1 / 60); } return f(); }, on = () => { const v = g.target?.pos.clone().project(sa.cam); return v && v.z < 1 && Math.abs(v.x) < .7 && Math.abs(v.y) < .6; };
    let ok; if (how === 'open') ok = until(() => g.drones.length > 3 && !g.locked && on() && g.aimT > .6 && g.lock < .3); else if (how === 'lock') ok = until(() => g.locked && on()); else if (how === 'new') { ok = until(() => g.drones.length > 2); sa.input.next = true; sa.tick(1 / 60); for (let i = 0; i < 5; i++) sa.tick(1 / 60); } else { ok = until(() => g.drones.length > 2); for (let k = 0; k < 9 && on(); k++) { sa.input.next = true; for (let i = 0; i < 40; i++) sa.tick(1 / 60); } ok = !on(); }
    sa.render(); return [ok, g.target?.T.name, +(g.lock || 0).toFixed(2)];
  }, how); await p.waitForTimeout(250); await p.screenshot({ path: `shots/target_${deck ? 'deck' : 'phone'}_${inside ? 'in' : 'out'}_${n}.png` }); console.log(deck, inside, n, JSON.stringify(r)); };
  for (const n of ['open', 'lock', 'new', 'away']) await shot(n, n);
})); await b.close();
