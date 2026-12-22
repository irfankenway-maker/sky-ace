// Real multi-touch on a phone-sized screen, then the installed-app basics: service worker, offline reload, portrait prompt.
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const url = process.env.URL || 'http://localhost:4173', ok = (n, v) => { console.log(v ? 'ok  ' : 'FAIL', n); if (!v) process.exitCode = 1; };
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 832, height: 384 }, hasTouch: true, isMobile: true }), p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(url + '/?debug'); await p.waitForFunction(() => window.sa); const c = await ctx.newCDPSession(p), T = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, x, y]) => ({ id, x, y })) }), at = async (s) => { const r = await p.locator(s).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
await p.tap('#go'); ok('take off starts the mission', await p.evaluate(() => sa.game.mode === 'play'));
const f = await at('#fire'), bo = await at('#boost'), step = (n) => p.evaluate((n) => { for (let i = 0; i < n; i++) sa.tick(1 / 60); return { yaw: sa.game.p.yaw, x: sa.input.x, fire: sa.input.fire, boost: sa.input.boost, shots: sa.game.shots, y: sa.game.p.pos.y }; }, n);
// DevTools cannot lift one of two fingers, so that single step is a dispatched pointerup.
const s0 = await step(2); await T('touchStart', [[1, 180, 270]]); await T('touchMove', [[1, 240, 270]]); await T('touchStart', [[1, 240, 270], [2, ...f]]); const s1 = await step(40);
ok('steer right and fire together', s1.x > .8 && s1.fire && s1.shots > 2 && s1.yaw < s0.yaw - .2);
await p.dispatchEvent('#fire', 'pointerup'); const s2 = await step(5); ok('lifting one thumb keeps the other', !s2.fire && s2.x > .8); await T('touchEnd', []); await T('touchStart', [[3, ...bo]]); ok('boost holds', (await step(5)).boost); await T('touchEnd', []); const s3 = await step(5); ok('everything releases', !s3.boost && s3.x === 0);
await p.tap('#pauseBtn'); ok('pause', await p.isVisible('#pause')); await p.tap('#resume'); ok('resume', await p.isVisible('#play'));
const boxes = await p.evaluate(() => [...document.querySelectorAll('.ctl,#pauseBtn')].map((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })); ok('controls fit the screen', boxes.every(Boolean));
await p.goto(url + '/'); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(800); const m = await p.evaluate(async () => (await (await fetch('/manifest.webmanifest')).json())); ok('manifest is installable', m.display === 'fullscreen' && m.icons.length === 3);
await ctx.setOffline(true); await p.reload(); await p.waitForSelector('#go', { state: 'visible' }); await p.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 15000 }); ok('opens offline', true); await ctx.setOffline(false);
await p.setViewportSize({ width: 384, height: 832 }); ok('portrait asks to rotate', await p.isVisible('#rotate')); ok('no page errors', !errs.length); if (errs.length) console.log(errs); await b.close();
