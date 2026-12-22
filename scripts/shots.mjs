import { createRequire } from 'node:module'; import fs from 'node:fs'; const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
fs.mkdirSync('shots', { recursive: true });
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 832, height: 384 }, deviceScaleFactor: 2, hasTouch: true });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.text().slice(0, 900)));
await p.goto('http://localhost:4173/?debug'); await p.waitForFunction(() => window.sa, null, { timeout: 60000 });
const run = (n, fn = '') => p.evaluate(([n, fn]) => { const g = sa.game, I = sa.input, f = new Function('g', 'I', 'i', fn); for (let i = 0; i < n; i++) { f(g, I, i); sa.tick(1 / 60); if (g.result && fn.includes('STOP')) break; } sa.render(); }, [n, fn]);
const snap = (n) => p.screenshot({ path: `shots/${n}.png` });
const bot = `const w=x=>Math.atan2(Math.sin(x),Math.cos(x));let t=g.target||g.drones[0];Object.defineProperty(I,'x',{value:0,writable:true});if(t){const dx=t.pos.x-g.p.pos.x,dy=t.pos.y-g.p.pos.y,dz=t.pos.z-g.p.pos.z,e=w(Math.atan2(-dx,-dz)-g.p.yaw);g.p.sx+=(Math.max(-1,Math.min(1,-e*2.2))-g.p.sx)*.25;g.p.sy+=(Math.max(-1,Math.min(1,Math.atan2(dy,Math.hypot(dx,dz))))-g.p.sy)*.25;I.fire=Math.abs(e)<.16&&t.dist<700;if(g.locked&&Math.random()<.04)I.missile=true;}`;
await run(200); await p.waitForTimeout(600); await snap('menu');
await p.evaluate(() => sa.takeOff()); await run(75); await snap('start');
await run(150, bot); await snap('fight1'); await run(90, bot); await snap('fight2'); await run(200, bot); await snap('fight3');
await run(1200, bot); await snap('fight4'); await run(60, bot); await snap('fight5');
await p.evaluate(() => { sa.game.hull = 100; sa.game.p.pos.y = 640; sa.game.p.pitch = 0; }); await run(50); await snap('clouds');
await p.evaluate(() => document.getElementById('pauseBtn').click()); await snap('pause'); await p.evaluate(() => document.getElementById('resume').click());
await p.evaluate(() => { const g = sa.game; g.kills = 16; g.drones.slice().forEach((d) => g.retire(d)); g.drones.length = 0; g.dead = false; g.hull = 80; g.result = null; }); await run(200); await snap('end');
await b.close();
