// Pictures from every pilot's seat. Usage: node scripts/cockpits.mjs [jets] [mission] [look: 0 ahead, 1 left, 2 back, 3 down] [deck]
import { createRequire } from 'node:module'; import fs from 'node:fs'; const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
fs.mkdirSync('shots', { recursive: true }); const jets = (process.argv[2] || 'f16,f18,a10,f14,f15,su35,su37,f35,f22').split(','), m = +(process.argv[3] || 2), look = +(process.argv[4] || 0), deck = !!process.argv[5];
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let j = 0;
await Promise.all([0, 1, 2, 3].map(async () => {
  const p = await b.newPage({ viewport: deck ? { width: 848, height: 530 } : { width: 832, height: 384 }, deviceScaleFactor: 1.5, hasTouch: !deck }); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver') && console.log(m.text().slice(0, 900)));
  await p.goto('http://localhost:4173/?debug'); await p.waitForFunction(() => window.sa, null, { timeout: 60000 }); await p.addScriptTag({ path: 'scripts/bot.js' });
  while (j < jets.length) {
    const k = jets[j++]; await p.evaluate(([k, m]) => { sa.save.flown = true; sa.save.jet = k; sa.settings.cockpit = true; return sa.fly(m - 1); }, [k, m]);
    const info = await p.evaluate((look) => { for (let i = 0; i < 330; i++) { bot(1); if (look) sa.input.x = sa.input.y = 0; if (look && i > 250) { sa.pad.look.x = [0, -.55, -1, 0][look]; sa.pad.look.y = [0, .1, .1, .8][look]; } sa.tick(1 / 60); } sa.renderer.info.autoReset = false; sa.renderer.info.reset(); sa.render(); const r = { calls: sa.renderer.info.render.calls, tris: sa.renderer.info.render.triangles }; sa.pad.look.x = sa.pad.look.y = 0; return r; }, look);
    await p.waitForFunction(() => document.getElementById('boot').className === 'off'); await p.waitForTimeout(1100); await p.screenshot({ path: `shots/seat_${k}${look || ''}${deck ? 'd' : ''}.png` }); console.log(k, JSON.stringify(info));
  }
})); await b.close();
