import '@fontsource/saira-extra-condensed/latin-600.css';
import '@fontsource/saira-extra-condensed/latin-700.css';
import '@fontsource/saira-extra-condensed/latin-800.css';
import './style.css';
import * as THREE from 'three';
import { installFog, makeSky, LIGHT } from './sky.js';
import { buildWorld } from './world.js';
import { FX } from './fx.js';
import { Game, dirOf, TOTAL } from './game.js';
import { Hud } from './hud.js';
import { initInput, readInput, releaseAll, input, settings, saveSettings } from './input.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id), debug = new URLSearchParams(location.search).has('debug');
await Promise.all([600, 700, 800].map((w) => document.fonts.load(`${w} 20px "Saira Extra Condensed"`))).catch(() => {});
await new Promise((r) => setTimeout(r, 30));

installFog();
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#ffffff', 0.00027);
const cam = new THREE.PerspectiveCamera(56, 2, 1.5, 16000); scene.add(cam);
const sky = makeSky(); scene.add(sky);
const sun = new THREE.DirectionalLight('#ffc48a', 3.1); sun.position.copy(LIGHT).multiplyScalar(100); scene.add(sun, new THREE.HemisphereLight('#a99ae0', '#c4614a', 1.9));
const fill = new THREE.DirectionalLight('#ffb0a0', 1.0); fill.position.set(-.4, .5, 1); scene.add(fill);
const world = buildWorld(scene), fx = new FX(scene), game = new Game(scene, world, fx, cam), hud = new Hud($('hud'));

// The title hangs in the sky and the jet flies in front of it.
const title = (() => {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 640; const x = c.getContext('2d');
  x.font = '800 700px "Saira Extra Condensed"'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff3e2'; const w = x.measureText('Sky Ace').width; x.setTransform(2000 / w, 0, 0, 1.06, 1024, 540); x.fillText('Sky Ace', 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false })); m.renderOrder = 2; cam.add(m); return m;
})();

let W, H, dpr = Math.min(devicePixelRatio || 1, 2);
function resize() {
  W = innerWidth; H = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); hud.size(W, H);
  const D = 58, vh = 2 * D * Math.tan(THREE.MathUtils.degToRad(24)), vw = vh * cam.aspect, k = Math.min(vw * .84 / 3.2, vh * .74); title.scale.setScalar(k); title.position.set(0, vh * .13, -D);
}
addEventListener('resize', resize); resize();

// ---------------------------------------------------------------- screens
let state = 'menu', best = JSON.parse(localStorage.getItem('sky-ace-best') || 'null'), coach = 0, sayT = 0, ended = false, from = 'menu';
const show = (id, on) => { $(id).hidden = !on; };
function setState(s) {
  state = s; show('menu', s === 'menu'); show('pause', s === 'pause' || s === 'settings'); show('end', s === 'end'); show('play', s === 'play'); title.visible = s === 'menu' || (s === 'settings');
  if (s !== 'play') { hud.clear(); releaseAll(); }
  $('pauseT').textContent = s === 'settings' ? 'Settings' : 'Paused'; $('resume').textContent = s === 'settings' ? 'Done' : 'Keep flying'; show('again', s === 'pause'); show('quit', s === 'pause');
  audio.setIntensity(s === 'play' ? 2 : 0);
  if (best) { show('best', true); $('best').textContent = `Best score ${best.score.toLocaleString('en')}`; }
}
async function immerse() {
  try { if (!document.fullscreenElement && matchMedia('(pointer:coarse)').matches) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch {}
  try { await screen.orientation.lock('landscape'); } catch {}
  try { immerse.wake = await navigator.wakeLock.request('screen'); } catch {}
}
function takeOff() { audio.startAudio(); audio.play('tap'); immerse(); setState('play'); hud.size(W, H); game.start(); ended = false; say('Ready', '', 1.4); if (!localStorage.getItem('sky-ace-flown')) startCoach(); }
function pause() { if (state === 'play' && !game.result) { setState('pause'); audio.suspend(); } }
$('go').onclick = $('retry').onclick = $('again').onclick = takeOff;
$('pauseBtn').onclick = pause;
$('opt').onclick = () => { audio.startAudio(); audio.play('tap'); setState('settings'); };
$('resume').onclick = () => { audio.resume(); if (state === 'settings') setState('menu'); else { setState('play'); immerse(); } };
$('quit').onclick = $('home').onclick = () => { audio.resume(); audio.play('tap'); game.menu(); setState('menu'); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.suspend(); } else if (state !== 'pause') audio.resume(); });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && matchMedia('(pointer:coarse)').matches && !matchMedia('(display-mode: fullscreen)').matches) pause(); });
addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') state === 'pause' ? $('resume').click() : pause(); });
const applySet = () => { audio.prefs.sound = settings.sound; audio.prefs.music = settings.music; audio.applyPrefs(); };
for (const [id, k] of [['sSound', 'sound'], ['sMusic', 'music'], ['sBuzz', 'buzz'], ['sInv', 'invert']]) { $(id).checked = settings[k]; $(id).onchange = (e) => { settings[k] = e.target.checked; saveSettings(); applySet(); }; }
$('sSens').value = settings.sens; $('sSens').oninput = (e) => { settings.sens = +e.target.value; saveSettings(); }; applySet();

// ---------------------------------------------------------------- messages
function say(text, cls = '', t = 1.8) { const s = $('say'); s.textContent = text; s.className = `on ${cls}`; sayT = t; }
game.onEvent = (k, d) => {
  if (k === 'wave') say(d, '', 2.4);
  if (k === 'note' || k === 'nolock') say(d, '', 1.4);
  if (k === 'warn') say(d, 'warn', 1.6);
  if (k === 'kill') say(`${d.name} down +${d.pts}${d.combo > 1 ? `, ${d.combo} in a row` : ''}`, 'kill', 1.5);
  if (k === 'end') { audio.setIntensity(1); say(d === 'win' ? 'Sky clear' : d === 'time' ? 'Out of time' : '', '', 2); }
};
function finish() {
  ended = true; const r = game.result, win = r === 'win'; localStorage.setItem('sky-ace-flown', '1'); const record = !best || game.score > best.score; if (record) { best = { score: game.score }; localStorage.setItem('sky-ace-best', JSON.stringify(best)); }
  $('endT').textContent = win ? 'Canyon clear' : r === 'time' ? 'They got away' : 'Shot down';
  $('endP').textContent = win ? (record ? 'New best score.' : `Best score ${best.score.toLocaleString('en')}.`) : r === 'time' ? 'Boost between waves to save time, and use missiles on the Mantis gunships.' : 'Turn hard when the missile warning shows, or hide in a cloud. Your hull repairs when you stay out of fire.';
  $('stars').innerHTML = win ? [1, 2, 3].map((i) => `<svg class="${i <= game.rank ? 'f' : ''}" viewBox="0 0 24 24"><path d="M12 2l3 6.600 7 .8-5.200 4.800 1.500 7L12 17.600 5.700 21.200l1.500-7L2 9.400l7-.8z"/></svg>`).join('') : ''; $('stars').setAttribute('aria-label', `${game.rank} of 3 stars`);
  const row = (a, b, c = '') => `<dt class="${c}">${a}</dt><dd class="${c}">${b}</dd>`, acc = game.shots ? Math.round(100 * game.hits / game.shots) : 0, n = (x) => x.toLocaleString('en');
  $('tally').innerHTML = row('Drones down', `${game.kills} of ${TOTAL}`) + row('Gun accuracy', `${acc}%`) + (win ? row('Time left', `+${n(game.bonus.time)}`) + row('Hull left', `+${n(game.bonus.hull)}`) : '') + row('Score', n(game.score), 'tot');
  setState('end'); audio.setIntensity(0);
}
// First flight only: one hint at a time, each cleared by doing it.
const STEPS = [['l', 'Drag here to steer', () => Math.abs(input.x) + Math.abs(input.y) > .5], ['f', 'Hold the orange button to fire', () => input.fire], ['f', 'Lock on, then launch a missile', () => game.missiles.some((m) => m.on && !m.foe)], ['b', 'Hold to boost', () => input.boost]];
function startCoach() { coach = 1; paintCoach(); }
function paintCoach() { const s = STEPS[coach - 1]; $('coach').innerHTML = s ? `<span class="${s[0]}">${s[1]}</span>` : ''; if (!s) coach = 0; }
$('coach').innerHTML = '';

// ---------------------------------------------------------------- HUD values: write to the DOM only when they change
const memo = {}; const set = (k, v, fn) => { if (memo[k] !== v) { memo[k] = v; fn(v); } };
const pips = [...$('ammo').children], hull = $('hull'), ring = document.querySelector('#boost .ring');
function paintHud() {
  set('score', game.score, (v) => ($('score').textContent = v.toLocaleString('en')));
  set('time', Math.ceil(game.time), (v) => { $('time').textContent = `${(v / 60) | 0}:${String(v % 60).padStart(2, '0')}`; $('time').classList.toggle('low', v <= 20); });
  set('left', TOTAL - game.kills, (v) => ($('left').textContent = v === 1 ? '1 drone left' : `${v} drones left`));
  set('hull', Math.round(game.hull), (v) => { hull.firstChild.style.transform = `scaleX(${v / 100})`; hull.classList.toggle('low', v < 35); });
  set('ammo', game.ammo, (v) => { pips.forEach((p, i) => p.classList.toggle('f', i < v)); $('missile').classList.toggle('none', !v); });
  set('lock', game.locked && game.ammo > 0, (v) => $('missile').classList.toggle('ready', v));
  set('boost', Math.round(game.boost * 50) * 2, (v) => (ring.style.strokeDashoffset = 100 - v));
  set('blk', game.boostLock, (v) => $('boost').classList.toggle('empty', v));
}
function paintOver() { set('cl', state === 'menu' ? 0 : Math.round(game.cloud * 72) / 100, (v) => ($('cloud').style.opacity = v)); set('hu', state === 'play' ? Math.round(Math.max(game.flash, game.hull < 30 && !game.dead && !game.result ? .3 + .15 * Math.sin(game.t * 6) : 0) * 50) / 50 : 0, (v) => ($('hurt').style.opacity = v)); }

initInput({ pad: $('pad'), stick: $('stick'), knob: $('knob'), fire: $('fire'), missile: $('missile'), boost: $('boost') });
game.menu(); setState('menu');

// ---------------------------------------------------------------- loop
let last = performance.now(), slowMs = 16, frames = 0;
function tick(dt) {
  if (state === 'pause') return;
  readInput(); game.step(dt); fx.update(dt * game.slow, cam, game.bullets); sky.material.uniforms.t.value += dt; world.update(game.t);
  if (state === 'play') { paintHud(); cam.updateMatrixWorld(); hud.draw(game, cam, dirOf); if (sayT > 0 && (sayT -= dt) <= 0) $('say').className = ''; if (coach && STEPS[coach - 1][2]()) { coach++; paintCoach(); } if (game.result && game.endT > 2.6 && !ended) finish(); }
  paintOver(); audio.engine(state === 'play' && !game.dead, game.boosting, Math.abs(game.p.sx));
}
function frame(t) {
  requestAnimationFrame(frame); const ms = t - last; last = t; const dt = Math.min(ms / 1000, .05); if (dt <= 0 || document.hidden) return;
  tick(dt); if (state !== 'pause') renderer.render(scene, cam);
  // drop resolution, never frame rate, if the phone gets hot
  if (ms < 200) slowMs += (ms - slowMs) * .04; if (++frames > 120 && !debug) { frames = 0; const c = Math.min(devicePixelRatio || 1, 2); if (slowMs > 21 && dpr > 1) { dpr = Math.max(1, dpr - .25); resize(); } else if (slowMs < 12 && dpr < c) { dpr = Math.min(c, dpr + .25); resize(); } }
}
if (debug) window.sa = { game, input, settings, cam, renderer, scene, tick, render: () => renderer.render(scene, cam), setState, takeOff, world, fx, THREE };
renderer.compile(scene, cam); if (!debug) requestAnimationFrame(frame); else { tick(.016); renderer.render(scene, cam); }
$('boot').classList.add('off'); setTimeout(() => $('boot').remove(), 500);

// ---------------------------------------------------------------- install + offline
let ask = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; show('install', true); });
$('install').onclick = async () => { if (!ask) return; ask.prompt(); await ask.userChoice; ask = null; show('install', false); };
addEventListener('appinstalled', () => show('install', false));
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');
