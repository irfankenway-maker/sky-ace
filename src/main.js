import '@fontsource/saira-extra-condensed/latin-600.css';
import '@fontsource/saira-extra-condensed/latin-700.css';
import '@fontsource/saira-extra-condensed/latin-800.css';
import './style.css';
import * as THREE from 'three';
import { installFog, makeSky, setFogSky, SKIES } from './sky.js';
import { buildWorld, MAPS, heightAt } from './world.js';
import { FX } from './fx.js';
import { Game, dirOf } from './game.js';
import { Hud } from './hud.js';
import { JETS, WEAPONS, MISSIONS, save, persist } from './campaign.js';
import { initInput, readInput, releaseAll, input, settings, saveSettings } from './input.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id), debug = new URLSearchParams(location.search).has('debug'), num = (x) => x.toLocaleString('en');
await Promise.all([600, 700, 800].map((w) => document.fonts.load(`${w} 20px "Saira Extra Condensed"`))).catch(() => {});
const breathe = () => new Promise((r) => setTimeout(r, 40)); await breathe();

installFog();
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#ffffff', 0.00027);
const cam = new THREE.PerspectiveCamera(56, 2, 1.5, 16000); scene.add(cam);
const sky = makeSky(); scene.add(sky);
const sun = new THREE.DirectionalLight('#ffffff', 3), hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 2), fill = new THREE.DirectionalLight('#ffffff', 1); fill.position.set(-.4, .5, 1); scene.add(sun, hemi, fill);
const fx = new FX(scene), game = new Game(scene, fx, cam), hud = new Hud($('hud'));
let world = null;
function loadWorld(id, palette) {
  const want = palette ?? MAPS[id].sky; if (world?.id === id && world.sky === want) return;
  world?.dispose(); world = buildWorld(scene, id, palette); game.setWorld(world); const S = SKIES[want];
  setFogSky(scene.fog, want); sky.setSky(want); sun.color.set(S.sunL[0]); sun.intensity = S.sunL[1]; sun.position.copy(S.LIGHT).multiplyScalar(100); hemi.color.set(S.hemi[0]); hemi.groundColor.set(S.hemi[1]); hemi.intensity = S.hemi[2]; fill.color.set(S.fill[0]); fill.intensity = S.fill[1]; $('cloud').style.background = S.veil; renderer.compile(scene, cam);
}

// The title hangs in the sky and the jet flies in front of it.
const title = (() => {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 640; const x = c.getContext('2d');
  x.font = '800 700px "Saira Extra Condensed"'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff3e2'; const w = x.measureText('Sky Ace').width; x.setTransform(2000 / w, 0, 0, 1.06, 1024, 540); x.fillText('Sky Ace', 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false })); m.renderOrder = 2; cam.add(m); return m;
})();

let titleT = 0;
let W, H, dpr = Math.min(devicePixelRatio || 1, 2);
function resize() {
  W = innerWidth; H = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); hud.size(W, H);
  const D = 58, vh = 2 * D * Math.tan(THREE.MathUtils.degToRad(24)), vw = vh * cam.aspect, k = Math.min(vw * .84 / 3.2, vh * .74); title.scale.setScalar(k); title.userData.y = vh * .13;
}
addEventListener('resize', resize); resize();

// ---------------------------------------------------------------- screens
const SCREENS = ['menu', 'map', 'brief', 'hangar', 'pause', 'end', 'play'], FLYING = ['play', 'pause'];
let state = 'menu', pick = Math.min(save.stage, MISSIONS.length - 1), backTo = 'menu', settingsOnly = false, ended = false, sayT = 0, coach = 0;
function setState(s) {
  state = s; for (const k of SCREENS) $(k).hidden = k !== s; if (s === 'menu' && !title.visible) titleT = 0; title.visible = s === 'menu'; if (s === 'hangar' || s === 'brief') game.reveal = 0; game.show = s === 'hangar' ? 1 : 0; if (s !== 'play') { hud.clear(); releaseAll(); }
  $('purse1').textContent = $('purse2').textContent = `${num(save.credits)} credits`; $('purse1').hidden = !save.flown;
}
// Swapping maps takes a moment on a phone, so cover it.
async function goMenu(s = 'menu') { const m = MISSIONS[s === 'menu' ? Math.min(save.stage, MISSIONS.length - 1) : pick]; await cover(() => { loadWorld(m.map, m.palette); game.menu(save.jet, save.weapon); setState(s); paintMenu(); }, m); audio.music('menu'); }
async function cover(fn, m) { const b = $('boot'), first = !world, need = first || world.id !== m.map || world.sky !== (m.palette ?? MAPS[m.map].sky); if (need && !first) { b.className = 'pre'; void b.offsetWidth; b.className = ''; await new Promise((r) => setTimeout(r, 420)); } fn(); if (need) { if (debug) tick(.016); renderer.render(scene, cam); await breathe(); } b.className = 'off'; }
function paintMenu() {
  const all = save.stage >= MISSIONS.length, m = MISSIONS[Math.min(save.stage, MISSIONS.length - 1)]; $('go').textContent = all ? 'Fly again' : save.stage ? 'Continue' : 'Fly';
  $('pitch').textContent = all ? 'The sky is yours, Comet. Fly any mission again for more stars.' : save.stage ? `Next: ${m.title}` : 'You are Comet, call sign of the newest pilot in Halcyon squadron.';
}
async function immerse() {
  try { if (!document.fullscreenElement && matchMedia('(pointer:coarse)').matches) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch {}
  try { await screen.orientation.lock('landscape'); } catch {}
  try { immerse.wake = await navigator.wakeLock.request('screen'); } catch {}
}
const STAR = '<path d="M12 2l3 6.600 7 .8-5.200 4.800 1.500 7L12 17.600 5.700 21.200l1.500-7L2 9.400l7-.8z"/>', star = (f) => `<svg class="${f ? 'f' : ''}" viewBox="0 0 24 24" aria-hidden="true">${STAR}</svg>`;
const SWATCH = { canyon: 'linear-gradient(#6d3f7a,#e8685a 55%,#b75440 56%,#6d2f3d)', islands: 'linear-gradient(#2f7cc0,#a8dbe0 55%,#1f8f9a 56%,#0c5a72)', ice: 'linear-gradient(#3b4d92,#f0b0b0 55%,#cddcf0 56%,#62729a)', night: 'linear-gradient(#0c1030,#33507a 55%,#33304a 56%,#171a33)', city: 'linear-gradient(#1a1440,#e0605a 55%,#2a2440 56%,#14102a)' };
function openMap() {
  $('list').innerHTML = MISSIONS.map((m, i) => `<li style="--n:${i}"><button data-i="${i}" class="${i === save.stage ? 'next' : ''}" style="--g:${m.palette === 3 ? SWATCH.night : SWATCH[m.map]}" ${i > save.stage ? 'disabled' : ''} aria-label="Mission ${i + 1}, ${m.title}, ${i > save.stage ? 'locked' : `${save.rank[m.id] || 0} of 3 stars`}"><i>${i + 1}</i><b>${m.title}</b><span>${i > save.stage ? '' : [1, 2, 3].map((k) => star(k <= (save.rank[m.id] || 0))).join('')}</span></button></li>`).join('');
  setState('map');
}
$('list').onclick = (e) => { const b = e.target.closest('button'); if (b && !b.disabled) { audio.play('tap'); openBrief(+b.dataset.i); } };
async function openBrief(i) {
  pick = i; const m = MISSIONS[i]; await cover(() => { loadWorld(m.map, m.palette); game.menu(save.jet, save.weapon); setState('brief'); }, m); audio.music('menu'); audio.prepare([...m.open, ...(m.waves[0].say || [])]);
  $('briefT').textContent = m.title; $('briefP').textContent = m.brief; $('briefL').textContent = `${JETS[save.jet].name} with ${WEAPONS[save.weapon].name} missiles`;
}
// ---- hangar
let view = { kind: 'jet', id: 'kestrel' };
function openHangar(from) { backTo = from; view = { kind: 'jet', id: save.jet }; setState('hangar'); paintHangar(); }
function paintHangar() {
  const rack = (el, set, own, cur, kind) => { $(el).innerHTML = Object.entries(set).map(([id, x]) => `<button data-k="${kind}" data-id="${id}" class="${view.kind === kind && view.id === id ? 'sel' : ''}">${x.name}<small>${id === cur ? 'in use' : own.includes(id) ? '' : num(x.cost)}</small></button>`).join(''); };
  rack('jets', JETS, save.jets, save.jet, 'jet'); rack('weps', WEAPONS, save.weapons, save.weapon, 'wep');
  const jet = view.kind === 'jet', x = (jet ? JETS : WEAPONS)[view.id], own = (jet ? save.jets : save.weapons).includes(view.id), cur = (jet ? save.jet : save.weapon) === view.id; if (jet && game.kind !== view.id) { game.menu(view.id, save.weapon); game.show = 1; game.reveal = .25; }
  $('jets').hidden = !jet; $('weps').hidden = jet; for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.tab === view.kind);
  if ($('hangT').textContent !== x.name) for (const [id, t] of [['hangT', x.name], ['hangP', x.about]]) { const el = $(id); el.className = ''; void el.offsetWidth; el.textContent = t; el.className = 'swap'; }
  const bars = jet ? [['Speed', x.speed, .8, 1.2], ['Turn', x.turn, .75, 1.25], ['Roll', x.roll, .5, 1.35], ['Hull', x.hull, 30, 175], ['Missiles', x.ammo, 0, 7]] : [['Damage', x.dmg * x.n, 0, 215], ['Range', x.range, 300, 2000], ['Lock speed', 1 / x.lock, .4, 1.5], ['Reload', 1 / x.reload, 0, .2]];
  const B = $('bars'); if (B.dataset.k !== view.kind) { B.dataset.k = view.kind; B.innerHTML = bars.map(([n]) => `<dt>${n}</dt><dd><i style="transform:scaleX(0)"></i></dd>`).join(''); void B.offsetWidth; } bars.forEach(([, v, a, b], i) => (B.querySelectorAll('i')[i].style.transform = `scaleX(${Math.max(.08, Math.min(1, (v - a) / (b - a))).toFixed(2)})`));
  const t = $('take'), short = x.cost - save.credits; t.disabled = cur || (!own && short > 0); t.textContent = cur ? 'In use' : own ? `Use ${x.name}` : short > 0 ? `${num(short)} more needed` : `Buy for ${num(x.cost)}`;
  $('purse2').textContent = `${num(save.credits)} credits`;
}
$('racks').onclick = (e) => { const b = e.target.closest('button'); if (b?.dataset.tab) view = { kind: b.dataset.tab, id: b.dataset.tab === 'jet' ? save.jet : save.weapon }; else if (b?.dataset.k) view = { kind: b.dataset.k, id: b.dataset.id }; else return; { audio.play('tap'); paintHangar(); } };
$('take').onclick = () => { const jet = view.kind === 'jet', list = jet ? save.jets : save.weapons, x = (jet ? JETS : WEAPONS)[view.id]; if (!list.includes(view.id)) { if (save.credits < x.cost) return; save.credits -= x.cost; list.push(view.id); audio.play('buy'); } else audio.play('tap'); save[jet ? 'jet' : 'weapon'] = view.id; persist(); paintHangar(); };

function takeOff() {
  const m = MISSIONS[pick]; audio.startAudio(); audio.play('tap'); immerse();
  return cover(() => { loadWorld(m.map, m.palette); radio.clear(); setState('play'); hud.size(W, H); game.start(m, save.jet, save.weapon); ended = false; $('say').className = ''; coach = 0; paintCoach(); audio.music(m.waves.some((w) => w.boss || w.air?.includes('magpie')) ? 'boss' : 'battle'); audio.prepare(m.waves.flatMap((w) => w.say || []).concat(m.core || [], m.win)); if (!save.flown) startCoach(); }, m);
}
function pause() { if (state === 'play' && !game.result) { settingsOnly = false; openPause(); audio.suspend(); } }
function openPause() { setState('pause'); $('pauseT').textContent = settingsOnly ? 'Settings' : 'Paused'; $('resume').textContent = settingsOnly ? 'Done' : 'Keep flying'; $('again').hidden = $('quit').hidden = settingsOnly; }
$('go').onclick = () => { audio.startAudio(); audio.play('tap'); immerse(); openBrief(Math.min(save.stage, MISSIONS.length - 1)); };
$('launch').onclick = $('again').onclick = takeOff;
$('retry').onclick = () => { if ($('retry').dataset.next) openBrief(pick + 1); else takeOff(); };
$('pauseBtn').onclick = $('pauseBtn').onpointerup = pause;   // a tap right after a flick of the stick sends no click
$('toMap').onclick = () => { audio.startAudio(); audio.play('tap'); openMap(); };
$('toHangar').onclick = () => { audio.startAudio(); audio.play('tap'); openHangar('menu'); };
$('briefHangar').onclick = () => { audio.play('tap'); openHangar('brief'); };
$('endHangar').onclick = () => { audio.play('tap'); game.menu(save.jet, save.weapon); audio.music('menu'); openHangar('menu'); };
for (const b of document.querySelectorAll('.back')) b.onclick = () => { audio.play('tap'); if (state === 'hangar' && backTo === 'brief') openBrief(pick); else goMenu(); };
$('opt').onclick = () => { audio.startAudio(); audio.play('tap'); settingsOnly = true; openPause(); };
$('resume').onclick = () => { audio.resume(); if (settingsOnly) setState('menu'); else { setState('play'); immerse(); } };
$('quit').onclick = $('home').onclick = () => { audio.resume(); audio.play('tap'); radio.clear(); goMenu(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.suspend(); } else if (state !== 'pause' || settingsOnly) audio.resume(); });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && matchMedia('(pointer:coarse)').matches && !matchMedia('(display-mode: fullscreen)').matches) pause(); });
addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') state === 'pause' ? $('resume').click() : pause(); });
const applySet = () => { for (const k of ['sound', 'music', 'voice']) audio.prefs[k] = settings[k]; audio.applyPrefs(); };
for (const [id, k] of [['sSound', 'sound'], ['sMusic', 'music'], ['sVoice', 'voice'], ['sBuzz', 'buzz'], ['sPull', 'pull'], ['sEasy', 'easy']]) { $(id).checked = settings[k]; $(id).onchange = (e) => { settings[k] = e.target.checked; saveSettings(); applySet(); }; }
$('sSens').value = settings.sens; $('sSens').oninput = (e) => { settings.sens = +e.target.value; saveSettings(); }; applySet();

// ---------------------------------------------------------------- radio: one voice at a time, story first
const radio = {
  q: [], t: 0, story: false,
  clear() { this.q.length = 0; this.t = 0; this.story = false; $('radio').className = ''; audio.hush(); },
  push(lines, now) { if (!lines) return; if (now) this.clear(); else if (!this.story) this.t = Math.min(this.t, .2); this.q.push(...lines.map((l) => [...l, true])); },
  call(l) { if (!this.q.length && this.t <= 0) this.q.push([...l, false]); },
  step(dt) {
    if (this.t > 0 && (this.t -= dt) > 0) return; const l = this.q.shift(); if (!l) { if (this.on) { $('radio').className = ''; this.on = false; } this.story = false; return; }
    this.on = true; this.story = l[2]; this.t = 1.4 + l[1].length * .06; const [b, s] = $('radio').children; b.textContent = l[0]; b.className = l[0] === 'Magpie' ? 'foe' : ''; s.textContent = l[1]; $('radio').className = 'on'; const me = l; this.cur = l; audio.speak(l[0], l[1]).then((d) => { if (this.cur === me && this.t > 0) this.t = d + .35; });
  },
};
function say(text, cls = '', t = 1.6) { const s = $('say'); s.className = ''; void s.offsetWidth; s.textContent = text; s.className = `on ${cls}`; sayT = t; }
game.onEvent = (k, d, now) => {
  if (k === 'radio') radio.push(d, now);
  if (k === 'call') radio.call(d);
  if (k === 'wave') say(d, '', 2);
  if (k === 'note' || k === 'nolock') say(d, '', 1.3);
  if (k === 'kill') say(`${d.name} down +${num(d.pts)}${d.combo > 1 ? `, ${d.combo} in a row` : ''}`, 'kill', 1.4);
  if (k === 'end') audio.music(d === 'win' ? 'win' : 'lose', false);
};
function countUp(el, to, pre) { const t0 = performance.now() + 500, run = (t) => { if (!el.isConnected) return; const k = Math.min(1, Math.max(0, (t - t0) / 900)); el.textContent = pre + num(Math.round(to * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(run); }; run(t0); }
function finish() {
  ended = true; const r = game.result, win = r === 'win', m = MISSIONS[pick], first = win && pick === save.stage, record = game.score > (save.best[m.id] || 0), before = save.credits;
  save.credits += game.credits; save.flown = true; if (win) { save.best[m.id] = Math.max(save.best[m.id] || 0, game.score); save.rank[m.id] = Math.max(save.rank[m.id] || 0, game.stars); if (first) save.stage++; } persist();
  const last = pick === MISSIONS.length - 1; $('endT').textContent = win ? (last ? 'Leviathan is down' : 'Mission complete') : r === 'time' ? 'They got away' : 'Shot down'; if (r === 'down' && game.crashed) $('endT').textContent = 'You crashed';
  const now = [...Object.entries(JETS).filter(([id]) => !save.jets.includes(id)), ...Object.entries(WEAPONS).filter(([id]) => !save.weapons.includes(id))].map(([, x]) => x).filter((x) => x.cost <= save.credits && x.cost > before);
  $('endP').textContent = now.length ? `You can now afford ${new Intl.ListFormat('en').format(now.map((x) => x.name))} in the hangar.` : win ? (last && first ? 'The drones are falling into the sea. Thank you for flying with Halcyon.' : record ? 'New best score.' : '') : r === 'time' ? 'Boost between targets, and save missiles for the big ones.' : game.crashed ? 'Pull up when the red warning shows. Easy steering in Settings keeps you off the rocks.' : 'Brake and pull hard to beat a missile, or hide in a cloud.';
  $('stars').innerHTML = [['Finish the mission', win], ['Keep most of your hull', win && game.hull >= game.hullMax * .7], [`Leave ${Math.round(game.timeMax * .5)} seconds on the clock`, win && game.time >= game.timeMax * .5]].map(([t, f], i) => `<li style="--n:${i}">${star(f)}${t}</li>`).join('');
  const row = (a, b, c = '') => `<dt class="${c}">${a}</dt><dd class="${c}">${b}</dd>`, acc = game.shots ? Math.round(100 * game.hits / game.shots) : 0;
  $('tally').innerHTML = row('Targets down', game.kills) + row('Gun accuracy', `${acc}%`) + (win ? row('Time bonus', `+${num(game.bonus.time)}`) + row('Hull bonus', `+${num(game.bonus.hull)}`) : '') + row('Score', num(game.score), 'tot') + row('Credits', `+${num(game.credits)}`, 'cr');
  [...$('tally').children].forEach((e, i) => e.style.setProperty('--n', i >> 1)); countUp(document.querySelector('#tally dd.tot'), game.score, ''); countUp(document.querySelector('#tally dd.cr'), game.credits, '+'); for (let i = 0; i < game.stars && win; i++) setTimeout(() => state === 'end' && audio.play('arch'), 700 + i * 380);
  const next = win && !last; $('retry').textContent = next ? 'Next mission' : 'Fly again'; $('retry').dataset.next = next ? 1 : ''; $('end').classList.toggle('won', win); setState('end');
}
// First flight only: one hint at a time, each cleared by doing it.
const STEPS = [['l', () => settings.easy ? 'Drag here to steer' : 'Drag left or right to roll', () => Math.abs(input.x) > .5], ['l', () => settings.pull ? 'Pull down to climb and turn' : 'Push up to climb and turn', () => input.y > .5], ['f', () => 'Hold the orange button to fire', () => input.fire], ['f', () => 'Lock on, then launch a missile', () => game.missiles.some((m) => m.on && !m.foe)], ['b', () => 'Boost to go faster, brake to turn tighter', () => input.boost || input.brake]];
function startCoach() { coach = 1; paintCoach(); }
function paintCoach() { const s = STEPS[coach - 1]; $('coach').innerHTML = s ? `<span class="${s[0]}">${s[1]()}</span>` : ''; if (!s) coach = 0; }

// ---------------------------------------------------------------- HUD values: write to the DOM only when they change
const memo = {}; const set = (k, v, fn) => { if (memo[k] !== v) { memo[k] = v; fn(v); } };
const hull = $('hull'), ring = document.querySelector('#boost .ring');
function paintHud() {
  set('score', game.score, (v) => { $('score').textContent = num(v); if (v) $('score').animate([{ transform: 'scale(1.35)', color: '#ffd08a' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); });
  set('time', Math.ceil(game.time), (v) => { $('time').textContent = `${(v / 60) | 0}:${String(v % 60).padStart(2, '0')}`; $('time').classList.toggle('low', v <= 20); });
  set('left', game.left(), (v) => ($('left').textContent = v));
  set('hull', Math.round(game.hull / game.hullMax * 100), (v) => { for (const e of hull.children) e.style.transform = `scaleX(${v / 100})`; hull.classList.toggle('low', v < 35); });
  set('max', game.maxAmmo, (v) => { $('ammo').innerHTML = '<i></i>'.repeat(v); memo.ammo = -1; });
  set('ammo', game.ammo, (v) => { [...$('ammo').children].forEach((p, i) => p.classList.toggle('f', i < v)); $('missile').classList.toggle('none', !v); });
  set('lock', game.locked && game.ammo > 0, (v) => $('missile').classList.toggle('ready', v));
  set('boost', Math.round(game.boost * 50) * 2, (v) => (ring.style.strokeDashoffset = 100 - v));
  set('blk', game.boostLock, (v) => $('boost').classList.toggle('empty', v));
  set('alarm', game.result ? '' : game.incoming ? 'Missile' : game.stalled ? 'Stall' : game.pull ? 'Pull up' : game.out > .02 ? 'Turn back' : '', (v) => { if (v) $('alarm').textContent = v; $('alarm').className = v ? 'on' : ''; });
}
function paintOver() { set('cl', FLYING.includes(state) ? Math.round(game.cloud * 72) / 100 : 0, (v) => ($('cloud').style.opacity = v)); set('hu', state === 'play' ? Math.round(Math.max(game.flash, game.hull < game.hullMax * .3 && !game.dead && !game.result ? .3 + .15 * Math.sin(game.t * 6) : 0) * 50) / 50 : 0, (v) => ($('hurt').style.opacity = v)); }

initInput({ pad: $('pad'), stick: $('stick'), knob: $('knob'), fire: $('fire'), missile: $('missile'), boost: $('boost'), brake: $('brake') });

// ---------------------------------------------------------------- loop
let last = performance.now(), slowMs = 16, frames = 0;
function tick(dt) {
  if (state === 'pause' && !settingsOnly) return;
  if (!debug || !window.bot) readInput(); game.hitT -= dt; game.coaching = coach > 0; game.step(dt); fx.update(game.freeze > 0 ? 0 : dt * game.slow, cam, game.bullets); sky.material.uniforms.t.value += dt; world.update(game.t); radio.step(dt);
  if (title.visible) { titleT = Math.min(1, titleT + dt / 1.2); const e = (1 - titleT) ** 4; title.position.set(0, title.userData.y + e * 30 + Math.sin(game.t * .5) * .25, -58 - e * 420); title.rotation.set(-e * .9, Math.sin(game.t * .35) * .035, 0); title.material.opacity = Math.min(1, titleT * 4); }
  if (state === 'play') { paintHud(); cam.updateMatrixWorld(); hud.draw(game, cam, dirOf); if (sayT > 0 && (sayT -= dt) <= 0) $('say').className = ''; if (coach && STEPS[coach - 1][2]()) { coach++; paintCoach(); } if (game.result && game.result !== 'win' && !ended && game.endT > 2) finish(); else if (game.result && !ended && game.endT > 3 && (!radio.q.length || game.endT > 16)) { if (radio.t <= 0 || game.endT > 16) finish(); } }
  paintOver(); audio.engine(state === 'play' && !game.dead, game.boosting, Math.min(1, Math.abs(game.g - 1) / 7), game.p.speed);
}
function frame(t) {
  requestAnimationFrame(frame); const ms = t - last; last = t; const dt = Math.min(ms / 1000, .05); if (dt <= 0 || document.hidden) return;
  tick(dt); if (state !== 'pause' || settingsOnly) renderer.render(scene, cam);
  // drop resolution, never frame rate, if the phone gets hot
  if (ms < 200) slowMs += (ms - slowMs) * .04; if (++frames > 90 && !debug) { frames = 0; const c = Math.min(devicePixelRatio || 1, 2); if (slowMs > 19 && dpr > 1) { dpr = Math.max(1, dpr - .25); resize(); } else if (slowMs < 12 && dpr < c) { dpr = Math.min(c, dpr + .25); resize(); } }
}
await goMenu(); if (debug) window.sa = { height: heightAt, game, input, settings, cam, renderer, scene, tick, render: () => renderer.render(scene, cam), setState, takeOff, openBrief, openMap, openHangar, loadWorld, save, radio, get world() { return world; }, fx, THREE, MISSIONS, fly: (i) => { pick = i; return takeOff(); } }; else requestAnimationFrame(frame);

// ---------------------------------------------------------------- install + offline
let ask = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; $('install').hidden = false; });
$('install').onclick = async () => { if (!ask) return; ask.prompt(); await ask.userChoice; ask = null; $('install').hidden = true; };
addEventListener('appinstalled', () => ($('install').hidden = true));
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js');
