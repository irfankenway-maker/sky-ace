// Checks that the long flight song plays from its file, stops while paused, carries on, loops and gives way to other music.
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const ok = (n, v, x = '') => { console.log(v ? 'ok  ' : 'FAIL', n, x); if (!v) process.exitCode = 1; }, errs = [];
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 640, height: 320 }, hasTouch: true });
p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:4173/?debug'); await p.waitForFunction(() => window.sa);
const at = () => p.evaluate(() => sa.audio.nowPlaying()), wait = (ms) => p.waitForTimeout(ms);
await p.evaluate(() => { sa.audio.startAudio(); sa.audio.music('menu'); }); await wait(1500); ok('menu music plays', (await at()).name === 'menu' && (await at()).playing);
await p.evaluate(() => sa.audio.music('flight')); await wait(2500); const a = await at(); ok('song plays from its file', a.long && a.playing && a.at > .5, JSON.stringify(a)); ok('song is at least five minutes', a.secs >= 300, `${a.secs?.toFixed(1)} s`);
await p.evaluate(() => sa.audio.suspend()); await wait(300); const h1 = (await at()).at; await wait(900); const h2 = await at(); ok('stops while paused', !h2.playing && Math.abs(h2.at - h1) < .05); await p.evaluate(() => sa.audio.resume()); await wait(1200); const c = await at(); ok('carries on after', c.playing && c.at > h2.at + .5, `${h2.at.toFixed(2)} to ${c.at.toFixed(2)}`);
await p.evaluate(() => { sa.audio.track.el.currentTime = sa.audio.track.el.duration - 1; }); await wait(2500); const l = await at(); ok('loops', l.playing && l.at < 5, l.at?.toFixed(2));
await p.evaluate(() => sa.audio.music('win', false)); await wait(2600); ok('gives way to other music', (await at()).name === 'win'); ok('no page errors', !errs.length, errs.join(' | ')); await b.close();
