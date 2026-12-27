import '@fontsource/saira-extra-condensed/latin-600.css';
import '@fontsource/saira-extra-condensed/latin-700.css';
import '@fontsource/saira-extra-condensed/latin-800.css';
import './style.css';
import * as THREE from 'three';
import { installFog, makeSky, setFogSky, SKIES } from './sky.js';
import { buildWorld, MAPS, heightAt } from './world.js';
import { FX } from './fx.js';
import { Game, dirOf, STD } from './game.js';
import { Hud } from './hud.js';
import { Cockpit } from './cockpit.js';
import { JETS, WEAPONS, LEVELS, MISSIONS, ORDERS, BOONS, FAMILIES, SET, owned, SHOP, PRIZES, TWISTS, sortie, kinds, RUN_LEN, shopMax, shopCost, routes, draw, mods, save, persist, mode, setFree, resetSave } from './campaign.js';
import { PATTERNS, SCHEMES, SWATCHES, FINISH, PARTS, factory, clean, same, apply, dry, thumb } from './paint.js';
import { initInput, readInput, releaseAll, input, settings, saveSettings } from './input.js';
import { pace, sharp, RATES, aboutRate } from './pace.js'; import { Gauge } from './gauge.js'; import { openNotes, after } from './notes.js';
import * as audio from './audio.js';
import { makeRadio } from './radio.js';
import { update, initUpdate, look, notice } from './update.js';
import { pad, desktop, initPad, pollPad, setMode, layout, ACTIONS, nameOf, keysOf, keyName, bind, listen, holding, resetLayout, setSticks } from './pad.js';

const $ = (id) => document.getElementById(id), debug = new URLSearchParams(location.search).has('debug'), num = (x) => x.toLocaleString('en');
await Promise.all([600, 700, 800].map((w) => document.fonts.load(`${w} 20px "Saira Extra Condensed"`))).catch(() => {});
const breathe = () => new Promise((r) => setTimeout(r, 40)); await breathe();

installFog();
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#ffffff', 0.00027);
const cam = new THREE.PerspectiveCamera(56, 2, 1.5, 16000); scene.add(cam);
const sky = makeSky(); scene.add(sky);
const sun = new THREE.DirectionalLight('#ffffff', 3), hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 2), fill = new THREE.DirectionalLight('#ffffff', 1); fill.position.set(-.4, .5, 1); scene.add(sun, hemi, fill);
const fx = new FX(scene), game = new Game(scene, fx, cam), hud = new Hud($('hud')), seat = new Cockpit();
let world = null;
function loadWorld(id, palette) {
  const want = palette ?? MAPS[id].sky; if (world?.id === id && world.sky === want) return;
  world?.dispose(); world = buildWorld(scene, id, palette); game.setWorld(world); const S = SKIES[want];
  setFogSky(scene.fog, want); sky.setSky(want); sun.color.set(S.sunL[0]); sun.intensity = S.sunL[1]; sun.position.copy(S.LIGHT).multiplyScalar(100); hemi.color.set(S.hemi[0]); hemi.groundColor.set(S.hemi[1]); hemi.intensity = S.hemi[2]; fill.color.set(S.fill[0]); fill.intensity = S.fill[1]; $('cloud').style.background = S.veil; seat.light(sun, hemi, fill, S.night); renderer.compile(scene, cam);
}
// The world first, then the cockpit over it with its own depth, so nothing outside ever cuts into the instruments.
function render() { renderer.render(scene, cam); if (!seat.on) return; renderer.autoClear = false; renderer.clearDepth(); renderer.render(seat.scene, seat.cam); renderer.autoClear = true; }

// The title hangs in the sky and the jet flies in front of it.
const title = (() => {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 640; const x = c.getContext('2d');
  x.font = '800 700px "Saira Extra Condensed"'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff3e2'; const w = x.measureText('Sky Ace').width; x.setTransform(2000 / w, 0, 0, 1.06, 1024, 540); x.fillText('Sky Ace', 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false })); m.renderOrder = 2; cam.add(m); return m;
})();

let titleT = 0, rumble; const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let box = null, W, H, dpr = Math.min(devicePixelRatio || 1, 2);
function resize(e) {
  if (e && desktop) dpr = Math.min(devicePixelRatio || 1, 2);   // docking to a TV changes the pixel density
  W = innerWidth; H = innerHeight; const k = dpr / (devicePixelRatio || 1); if (box) renderer.setDrawingBufferSize((box[0] * k + .01) / dpr, (box[1] * k + .01) / dpr, dpr); else { renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); } cam.aspect = W / H; cam.updateProjectionMatrix(); hud.size(W, H, box);
  const D = 58, vh = 2 * D * Math.tan(THREE.MathUtils.degToRad(24)), vw = vh * cam.aspect, tk = Math.min(vw * .84 / 3.2, vh * .74); title.scale.setScalar(tk); title.userData.y = vh * .13;
}
addEventListener('resize', resize); resize();
// Exact screen pixels, so a zoomed window is not a pixel short and soft.
if (desktop) new ResizeObserver((e) => { const b = e[0].devicePixelContentBoxSize?.[0]; if (b && Math.abs(b.inlineSize - innerWidth * devicePixelRatio) < 4) { box = [b.inlineSize, b.blockSize]; resize(true); } }).observe($('gl'), { box: 'device-pixel-content-box' });

// ---------------------------------------------------------------- screens
const SCREENS = ['menu', 'map', 'brief', 'hangar', 'paint', 'run', 'draft', 'pause', 'wipe', 'keys', 'notes', 'end', 'play'], FLYING = ['play', 'pause', 'keys'], halted = () => (state === 'pause' || state === 'keys') && !settingsOnly;   // a flight stands still behind its pause menu
let state = 'menu', pick = Math.min(save.stage, MISSIONS.length - 1), backTo = 'menu', settingsOnly = false, ended = false, sayT = 0, coach = 0, war = false, sel = 0;
let fromPaint = false; const mission = () => (war ? save.run.routes[sel] : MISSIONS[pick]);
function setState(s) {
  state = s; for (const k of SCREENS) $(k).hidden = k !== s; if (s === 'menu' && !title.visible) titleT = 0; title.visible = s === 'menu'; if (s === 'hangar' && !fromPaint || s === 'brief') game.reveal = 0; game.show = s === 'hangar' ? 1 : s === 'paint' ? 2 : 0; document.body.classList.toggle('manual', !settings.autogun); document.body.classList.toggle('gas', settings.speed === 'throttle'); $('fire').hidden = settings.autogun; closeOrders(); if (s !== 'play') { hud.clear(); releaseAll(); } paintLegend();
  $('purse1').textContent = $('purse2').textContent = `${num(save.credits)} credits`; $('purse1').hidden = !save.flown || mode.free; $('purse2').hidden = mode.free;
}
// Swapping maps takes a moment on a phone, so cover it.
async function goMenu(s = 'menu') { war = false; const m = MISSIONS[s === 'menu' ? Math.min(save.stage, MISSIONS.length - 1) : pick]; await cover(() => { loadWorld(m.map, m.palette); game.menu(save.jet, save.weapon); setState(s); paintMenu(); }, m); audio.music('menu'); look(); }
async function cover(fn, m) { const b = $('boot'), first = !world, need = first || world.id !== m.map || world.sky !== (m.palette ?? MAPS[m.map].sky); if (need && !first) { b.className = 'pre'; void b.offsetWidth; b.className = ''; await new Promise((r) => setTimeout(r, 420)); } fn(); if (need) { if (debug) tick(.016); render(); await breathe(); } b.className = 'off'; }
// A mark on the patch notes after an update, until they have been opened. Somebody who has never flown has nothing to catch up on, and a pilot from before the notes existed only the versions since 4.4.5.
function paintSeen() { if (!settings.seen) { settings.seen = ['sky-ace-save', 'sky-ace-free'].some((k) => /"flown":true/.test(localStorage.getItem(k))) ? '4.4.5' : update.version; saveSettings(); } $('toNotes').classList.toggle('un', after(update.version, settings.seen)); }
function paintMenu() {
  paintSeen();
  paintLevel();
  const all = save.stage >= MISSIONS.length, m = MISSIONS[Math.min(save.stage, MISSIONS.length - 1)]; $('freeBtn').textContent = mode.free ? 'Leave Free Play' : 'Free Play'; document.body.classList.toggle('free', mode.free); $('go').textContent = mode.free ? 'Fly' : all ? 'Fly again' : save.stage ? 'Continue' : 'Fly';
  $('war').textContent = save.run ? 'Resume war' : 'Long War'; $('pitch').textContent = mode.free ? 'Free Play: every jet, weapon and mission is open, and nothing can bring you down.' : all ? 'The sky is yours, Comet. The Long War is waiting.' : save.stage ? `Next: ${m.title}` : 'You are Comet, call sign of the newest pilot in Halcyon squadron.';
}
async function immerse() {
  if (desktop) return;
  try { if (!document.fullscreenElement && matchMedia('(pointer:coarse)').matches) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch {}
  try { await screen.orientation.lock('landscape'); } catch {}
  try { immerse.wake = await navigator.wakeLock.request('screen'); } catch {}
}
const STAR = '<path d="M12 2l3 6.600 7 .8-5.200 4.800 1.500 7L12 17.600 5.700 21.200l1.500-7L2 9.400l7-.8z"/>', star = (f) => `<svg class="${f ? 'f' : ''}" viewBox="0 0 24 24" aria-hidden="true">${STAR}</svg>`;
// A mission card shows its own sky above its own ground.
const GROUND = { canyon: '#b75440', night: '#b75440', islands: '#1f9aa8', farm: '#8fb552', desert: '#e2b473', lakes: '#b8702e', ice: '#dcebf6', city: '#6a7488', town: '#b86a4c', gulf: '#dcc294' }, rgb = (c) => `rgb(${c.map((x) => Math.round(x * 255)).join(' ')})`;
const SWATCH = (m) => { const S = SKIES[m.palette ?? MAPS[m.map].sky], g = GROUND[m.map], dark = Math.round(8 + (S.night > .8 ? 62 : S.night > .4 ? 36 : 0)); return `linear-gradient(${rgb(S.cols[6])},${rgb(S.cols[5])} 30%,${rgb(S.cols[1])} 55%,color-mix(in srgb,${g},#0a0d22 ${dark}%) 56%,color-mix(in srgb,${g},#0a0d22 ${dark + 26}%))`; };
function openMap() {
  $('list').innerHTML = MISSIONS.map((m, i) => `<li style="--n:${i}"><button data-i="${i}" class="${i === save.stage ? 'next' : ''}" style="--g:${SWATCH(m)}" ${i > save.stage ? 'disabled' : ''} aria-label="Mission ${i + 1}, ${m.title}, ${i > save.stage ? 'locked' : `${save.rank[m.id] || 0} of 3 stars`}"><i>${i + 1}</i><b>${m.title}</b><span>${i > save.stage ? '' : [1, 2, 3].map((k) => star(k <= (save.rank[m.id] || 0))).join('')}</span></button></li>`).join('');
  setState('map');
}
$('list').onclick = (e) => { const b = e.target.closest('button'); if (b && !b.disabled) { audio.play('tap'); openBrief(+b.dataset.i); } };
async function openBrief(i) {
  war = false; pick = i; const m = MISSIONS[i]; await cover(() => { loadWorld(m.map, m.palette); game.menu(save.jet, save.weapon); setState('brief'); }, m); audio.music('menu'); audio.prepare();
  $('briefT').textContent = m.title; $('briefP').textContent = m.brief; $('briefL').textContent = `${JETS[save.jet].name} ${JETS[save.jet].nick} with ${WEAPONS[save.weapon].name}, ${WEAPONS[save.weapon].nick}`;
}
// ---- hangar
let view = { kind: 'jet', id: 'f16' };
function openHangar(from) { backTo = from; view = { kind: 'jet', id: save.jet }; setState('hangar'); paintHangar(); }
function paintHangar() {
  const rack = (el, set, note, kind) => { $(el).hidden = view.kind !== kind; $(el).innerHTML = Object.entries(set).map(([id, x]) => `<button data-k="${kind}" data-id="${id}" data-on="${x.on || ''}" class="${view.kind === kind && view.id === id ? 'sel' : ''}">${x.name}<small>${note(id, x)}</small></button>`).join(''); };
  const owned = (own, cur) => (id, x) => (id === cur ? 'in use' : own.includes(id) ? '' : num(x.cost)); rack('jets', JETS, owned(save.jets, save.jet), 'jet'); rack('weps', WEAPONS, owned(save.weapons, save.weapon), 'wep'); rack('shops', SHOP, (id) => `${save.shop[id] || 0} of ${shopMax(id)}`, 'shop');
  for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.tab === view.kind);
  const K = view.kind, x = { jet: JETS, wep: WEAPONS, shop: SHOP }[K][view.id], lv = save.shop[view.id] || 0, own = K === 'shop' ? false : (K === 'jet' ? save.jets : save.weapons).includes(view.id), cur = K === 'shop' ? lv >= shopMax(view.id) : (K === 'jet' ? save.jet : save.weapon) === view.id, cost = K === 'shop' ? shopCost(view.id) : x.cost;
  if (K === 'jet' && game.kind !== view.id) { game.menu(view.id, save.weapon); game.show = 1; game.reveal = .25; }
  if ($('hangT').textContent !== x.name) for (const [id, t] of [['hangT', x.name], ['hangP', x.about], ['traits', '']]) { const el = $(id); el.className = ''; void el.offsetWidth; el.textContent = ''; const s = document.createElement('span'); s.textContent = t; el.append(s); if (id === 'hangP' && x.nick) { const n = document.createElement('b'); n.textContent = x.full ? `${x.full}, ${x.nick}. ${x.far}.` : x.nick; el.prepend(n, ' '); } if (id === 'traits') el.replaceChildren(...['pros', 'cons'].flatMap((k) => (x[k] || []).map((t) => { const li = document.createElement('li'); li.className = k; li.textContent = t; return li; }))); el.className = 'swap'; }
  const bars = K === 'jet' ? [['Speed', x.speed, .74, 1.2], ['Turn', x.turn, .86, 1.32], ['Hull', x.hull, 50, 170], ['Gun', x.gun, .5, 2], ['Missiles', x.msl, 25, 60], ['Special', x.sp, 0, 14]] : K === 'wep' ? [['Damage', x.kind === 'laser' ? x.dmg * 2 : x.kind === 'rocket' ? x.dmg * 5 : x.spread ? x.dmg * 2 : x.dmg, 40, 380], ['Targets', x.spread ? 4 : x.kind === 'rail' ? 3 : x.splash > 250 ? 4 : x.splash > 100 ? 3 : x.n, 0, 4], ['Range', x.range, 500, 3200], ['Shots', x.sp * x.slots ** .3, .5, 4]] : [['Level', lv, 0, shopMax(view.id)]];
  $('spec').dataset.k = K; const B = $('bars'), key = K + bars.length; if (B.dataset.k !== key) { B.dataset.k = key; B.innerHTML = bars.map(([n]) => `<dt>${n}</dt><dd><i style="transform:scaleX(0)"></i></dd>`).join(''); void B.offsetWidth; } bars.forEach(([, v, a, b], i) => (B.querySelectorAll('i')[i].style.transform = `scaleX(${Math.max(K === 'shop' ? 0 : .08, Math.min(1, (v - a) / (b - a))).toFixed(2)})`));
  $('hangNext').textContent = K === 'shop' ? x.step + (view.id === 'start' || view.id === 'life' ? '' : ' per level') : '';
  const t = $('take'), short = cost - save.credits; t.disabled = cur || (!own && short > 0); $('toPaint').hidden = K !== 'jet'; t.textContent = cur ? (K === 'shop' ? 'Fully upgraded' : 'In use') : own ? `Use ${x.name}` : short > 0 ? `${num(short)} more needed` : `Buy for ${num(cost)}`;
  $('purse2').textContent = `${num(save.credits)} credits`;
}
$('racks').onclick = (e) => { const b = e.target.closest('button'); if (b?.dataset.tab) view = { kind: b.dataset.tab, id: { jet: save.jet, wep: save.weapon, shop: 'hull' }[b.dataset.tab] }; else if (b?.dataset.k) view = { kind: b.dataset.k, id: b.dataset.id }; else return; { audio.play('tap'); paintHangar(); } };
$('take').onclick = () => { const K = view.kind; if (K === 'shop') { const c = shopCost(view.id); if (save.credits < c || (save.shop[view.id] || 0) >= shopMax(view.id)) return; save.credits -= c; save.shop[view.id] = (save.shop[view.id] || 0) + 1; audio.play('buy'); persist(); return paintHangar(); } const jet = K === 'jet', list = jet ? save.jets : save.weapons, x = (jet ? JETS : WEAPONS)[view.id]; if (!list.includes(view.id)) { if (save.credits < x.cost) return; save.credits -= x.cost; list.push(view.id); audio.play('buy'); } else audio.play('tap'); save[jet ? 'jet' : 'weapon'] = view.id; persist(); paintHangar(); };

// ---- paint shop. Every change shows on the jet at once and is kept for that jet.
const coat = (id) => clean(id, save.paint[id]), HSL = {}, tmpC = new THREE.Color();
let shop = { tab: 's', part: 0, mix: false }, own = null, tapT = 0;
const wearAll = () => { for (const id in JETS) apply(id, coat(id)); }; wearAll();
function wear(x, spray = true) { own = x; if (same(x, factory(view.id))) delete save.paint[view.id]; else save.paint[view.id] = x; apply(view.id, x, spray); tapT = .6; paintShop(); }
function openPaint() { own = coat(view.id); shop = { tab: 's', part: 0, mix: false }; game.turn = -.75; game.tilt = .42; game.spun = 0; setState('paint'); buildPics(); buildMix(); paintShop(); }
const schemes = () => ({ factory: { name: 'Factory paint', ...factory(view.id) }, ...SCHEMES });
function buildPics() {
  const list = shop.tab === 's' ? schemes() : PATTERNS; $('pics').className = shop.tab; $('pics').innerHTML = Object.entries(list).map(([k, x], i) => `<button data-k="${k}" style="--n:${i}" aria-label="${x.name}"><canvas width="104" height="104"></canvas><span>${x.name}</span></button>`).join('');
  for (const b of $('ptabs').children) b.classList.toggle('on', b.dataset.tab === shop.tab); drawPics();
}
function drawPics() { const all = schemes(); for (const b of $('pics').children) thumb(b.firstChild, shop.tab === 's' ? all[b.dataset.k] : { ...own, p: b.dataset.k }); }
function buildMix() {
  $('parts').innerHTML = PARTS.map((n, i) => `<button data-i="${i}"><i></i>${n}</button>`).join(''); $('inks').innerHTML = SWATCHES.map((h) => `<button data-k="${h}" style="--c:${h}" aria-label="Colour ${h}"></button>`).join(''); $('fins').innerHTML = Object.entries(FINISH).map(([k, f]) => `<button data-k="${k}">${f[0]}</button>`).join('');
}
function paintShop() {
  const cols = PATTERNS[own.p].cols, live = (i) => i > 2 || i < cols; if (!live(shop.part)) shop.part = 0; const all = schemes(), hit = Object.keys(all).find((k) => same(all[k], own)), name = hit ? all[hit].name : `My ${JETS[view.id].name}`;
  if ($('paintT').textContent !== name) { const t = $('paintT'); t.className = ''; void t.offsetWidth; t.textContent = name; t.className = 'swap'; }
  for (const b of $('pics').children) b.classList.toggle('sel', shop.tab === 's' ? b.dataset.k === hit : b.dataset.k === own.p);
  [...$('parts').children].forEach((b, i) => { b.disabled = !live(i); b.classList.toggle('sel', i === shop.part); b.firstChild.style.background = own.c[i]; }); for (const b of $('inks').children) b.classList.toggle('sel', b.dataset.k === own.c[shop.part]); for (const b of $('fins').children) b.classList.toggle('sel', b.dataset.k === own.f);
  $('inks').hidden = shop.mix; $('blend').hidden = !shop.mix; $('blendBtn').textContent = shop.mix ? 'Colour chart' : 'Mix my own';
  if (shop.mix) { tmpC.set(own.c[shop.part]).getHSL(HSL, THREE.SRGBColorSpace); if (document.activeElement?.type !== 'range') { if (HSL.s > .02) $('bH').value = HSL.h * 360; $('bS').value = HSL.s * 100; $('bL').value = HSL.l * 100; } $('blend').style.setProperty('--h', `hsl(${$('bH').value} 90% 55%)`); $('blend').style.setProperty('--c', own.c[shop.part]); }
}
const dye = (h, spray) => wear({ ...own, c: own.c.map((o, i) => (i === shop.part ? h : o)) }, spray);
$('ptabs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; shop.tab = b.dataset.tab; audio.play('tap'); buildPics(); paintShop(); };
$('pics').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; audio.play('spray'); if (shop.tab === 's') { const { p, f, c } = schemes()[b.dataset.k]; wear({ p, f, c: [...c] }); } else wear({ ...own, p: b.dataset.k }); };
$('parts').onclick = (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; shop.part = +b.dataset.i; audio.play('tap'); paintShop(); };
$('inks').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; audio.play('spray'); dye(b.dataset.k); if (shop.tab === 'p') drawPics(); };
$('fins').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; audio.play('tap'); wear({ ...own, f: b.dataset.k }, false); };
$('blendBtn').onclick = () => { shop.mix = !shop.mix; $('blendBtn').setAttribute('aria-pressed', shop.mix); audio.play('tap'); paintShop(); };
for (const k of ['bH', 'bS', 'bL']) $(k).oninput = () => { dye('#' + tmpC.setHSL($('bH').value / 360, $('bS').value / 100, $('bL').value / 100, THREE.SRGBColorSpace).getHexString(THREE.SRGBColorSpace), false); if (shop.tab === 'p') drawPics(); };
$('luck').onclick = () => {   // a new coat whose colours belong together
  const r = Math.random, h = r(), hsl = (a, s, l) => '#' + tmpC.setHSL(((a % 1) + 1) % 1, s, l, THREE.SRGBColorSpace).getHexString(THREE.SRGBColorSpace), k = Object.keys(PATTERNS).filter((p) => p !== 'plain' && p !== own.p), s = .25 + r() * .6, dark = r() < .5, off = [.04, -.06, .5, .33][(r() * 4) | 0];
  audio.play('spray'); wear({ p: k[(r() * k.length) | 0], f: ['matte', 'satin', 'satin', 'metal'][(r() * 4) | 0], c: [hsl(h, s, dark ? .32 : .58), hsl(h + off, s * .9, dark ? .16 : .3), hsl(h - off * .5, s * .7, dark ? .55 : .8), hsl(h + .5, .85, .58), hsl(h + off, .4, .16)] }); if (shop.tab === 'p') drawPics();
};
const leavePaint = () => { persist(); fromPaint = true; setState('hangar'); fromPaint = false; paintHangar(); };
$('paintDone').onclick = () => { audio.play('tap'); leavePaint(); }; $('toPaint').onclick = () => { audio.play('tap'); openPaint(); };
{ let id = null, x0 = 0, y0 = 0; const t = $('turn'); t.onpointerdown = (e) => { id = e.pointerId; t.setPointerCapture(id); x0 = e.clientX; y0 = e.clientY; }; t.onpointermove = (e) => { if (e.pointerId !== id) return; spin((e.clientX - x0) * -.011, (e.clientY - y0) * .008); x0 = e.clientX; y0 = e.clientY; }; t.onpointerup = t.onpointercancel = () => (id = null); }
function spin(a, b) { game.turn += a; game.tilt = Math.max(-1.1, Math.min(1.25, game.tilt + b)); game.spun = 4; }

// ---- the Long War: random sorties, an upgrade after each, one life
function newRun() { save.run = { step: 0, boons: {}, hull: 1, lives: save.shop.life || 0, kills: 0, routes: routes(0), draft: null, picks: save.shop.start || 0, rolls: 2 }; if (save.run.picks) save.run.draft = draw({}); persist(); }
function openRun() {
  const r = save.run; if (r?.draft) return openDraft(); war = !!r; sel = 0; setState('run'); $('runGo').textContent = r ? 'Take off' : 'Start the run'; $('runQuit').hidden = !r; $('routes').hidden = $('track').hidden = !r; $('kit').hidden = !r;
  $('runP').textContent = r ? (r.step === RUN_LEN - 1 ? 'This is it. Bring down the mothership.' : 'Choose your next sortie.') : `Seven sorties, different every time. Pick an upgrade after each one. Get shot down and the run is over, but your credits and hangar stay.${save.wars ? ` Wars won: ${save.wars}.` : save.far ? ` Best so far: sortie ${save.far}.` : ''}`; if (r) paintRun();
}
function paintRun() {
  const r = save.run; $('track').innerHTML = Array.from({ length: RUN_LEN }, (_, i) => `<li class="${i < r.step ? 'done' : i === r.step ? 'now' : ''}"></li>`).join('');
  $('routes').innerHTML = r.routes.map((m, i) => `<li style="--n:${i}"><button data-i="${i}" class="${i === sel ? 'sel' : ''}" style="--g:${SWATCH(m)}"><b>${m.title}</b><p>${m.brief}</p><small>${m.place}${m.pay > 1 && m.prize !== 'cash' ? `, pays ${m.pay} times as much` : ''}</small>${m.twist ? `<i>${m.twist.text}<u>${PRIZES[m.prize]}</u></i>` : ''}</button></li>`).join('');
  $('kit').innerHTML = `<span class="hp">Hull ${Math.round(r.hull * 100)}%${r.lives ? ', second chance ready' : ''}</span>` + sets(r.boons) + Object.entries(r.boons).filter(([k]) => BOONS[k].of === 'deal').map(([k]) => `<span class="fam deal">${pic('deal')}<u>${BOONS[k].name}</u></span>`).join('');
}
$('routes').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; sel = +b.dataset.i; audio.play('tap'); for (const x of $('routes').querySelectorAll('button')) x.classList.toggle('sel', x === b); };
// The six families as small pictures, and how far along you are in each: three upgrades switch on its bonus.
const PIC = { miss: 'M20.5 3.5c-4 .2-6.900 1.700-9.200 4.400L6.400 13.500l4.100 4.100 5.600-4.900c2.700-2.300 4.200-5.200 4.400-9.200zM5.500 14.500 3 21l6.500-2.500z', guns: 'M3 8h11v3H3zM3 13h11v3H3zM16 6l5 6-5 6z', fly: 'M12 2.500 14 9l8 5v2l-8-2.500-.5 5 2.500 2v1L12 20.500 8 21.500v-1l2.500-2-.5-5L2 16v-2l8-5z', hull: 'M12 2.500 20 5.500v6c0 5-3.300 8.300-8 10-4.700-1.700-8-5-8-10v-6z', trick: 'M12 2.500l1.800 5.700L19.500 6l-2.600 5 5.100 2.500-5.600 1.300.6 5.700L12 17l-5 3.500.6-5.700L2 13.500 7.100 11 4.500 6l5.700 2.200z', team: 'M12 2.500 15 9l-3-1.500L9 9zM5.500 11l3 6.500-3-1.500-3 1.500zM18.500 11l3 6.500-3-1.500-3 1.500z', deal: 'M12 2.500 22.500 21h-21zM10.800 9.500l.4 6h1.600l.4-6zM11 17v2h2v-2z' };
const pic = (f) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${PIC[f]}"/></svg>`, pips = (n, add = 0) => `<i class="pips" aria-hidden="true">${Array.from({ length: SET }, (_, i) => `<b class="${i < n ? 'on' : i < n + add ? 'add' : ''}"></b>`).join('')}</i>`;
const sets = (have) => Object.entries(FAMILIES).map(([f, x]) => [f, x, owned(have, f)]).filter(([f, , n]) => n && f !== 'deal').map(([f, x, n]) => `<span class="fam ${f}${n >= SET ? ' full' : ''}" title="${x.bonus}">${pic(f)}<u>${x.name}</u><s>${n}</s>${pips(n)}</span>`).join('');
function openDraft() {
  const r = save.run; war = true; setState('draft'); $('draftT').textContent = r.picks ? `${r.step ? 'Reward' : 'Head start'}: choose ${r.picks > 1 ? `${r.picks} upgrades` : r.step ? 'one more' : 'an upgrade'}` : r.rare ? 'Reward: a rare upgrade' : 'Choose an upgrade'; paintDraft();
}
function paintDraft() {
  const r = save.run; $('sets').innerHTML = sets(r.boons) || `<span class="tip">Three from one family switch on its bonus.</span>`; $('reroll').textContent = r.rolls ? `New cards (${r.rolls} left)` : 'No new cards left'; $('reroll').disabled = !r.rolls;
  $('cards').innerHTML = r.draft.map((k, i) => { const x = BOONS[k], F = FAMILIES[x.of], n = r.boons[k] || 0, c = owned(r.boons, x.of), deal = x.of === 'deal'; return `<li style="--n:${i}"><button data-k="${k}" class="${x.of}${x.rare ? ' rare' : ''}"><small class="of">${pic(x.of)}${F.name}${x.rare ? ', rare' : ''}</small><b>${x.name}</b><p>${x.about}</p>${deal ? `<p class="con">${x.con}</p>` : `<small class="set">${pips(c, 1)}${c === SET - 1 ? `<em>${F.bonus}</em>` : n ? `You have ${n} of ${x.max}` : c >= SET ? 'Bonus is on' : ''}</small>`}</button></li>`; }).join('');
}
$('reroll').onclick = () => { const r = save.run; if (!r?.draft || !r.rolls) return; r.rolls--; r.draft = draw(r.boons, 3, r.draft, r.rare); audio.play('spray'); persist(); paintDraft(); if (pad.on) $('cards').querySelector('button').focus(); };
$('cards').onclick = (e) => { const b = e.target.closest('button'), r = save.run; if (!b || !r?.draft) return; const k = b.dataset.k, f = BOONS[k].of; r.boons[k] = (r.boons[k] || 0) + 1; if (k === 'plate') r.hull = Math.min(1, r.hull + .3); audio.play('buy'); if (f !== 'deal' && owned(r.boons, f) === SET) audio.play('arch'); if (r.picks) r.picks--; r.draft = r.picks ? draw(r.boons) : null; persist(); openRun(); };
$('war').onclick = () => { audio.startAudio(); audio.play('tap'); immerse(); openRun(); };
$('runGo').onclick = () => { audio.play('tap'); if (!save.run) { newRun(); openRun(); } else { war = true; takeOff(); } };
$('runHangar').onclick = () => { audio.play('tap'); openHangar('run'); };
let sure = 0; $('runQuit').onclick = () => { if (performance.now() > sure) { sure = performance.now() + 3000; $('runQuit').textContent = 'Tap again to give up'; setTimeout(() => ($('runQuit').textContent = 'Give up this run'), 3000); return; } sure = 0; $('runQuit').textContent = 'Give up this run'; save.run = null; persist(); openRun(); };

function takeOff() {
  const m = mission(); audio.startAudio(); audio.play('tap'); immerse();
  return cover(() => { loadWorld(m.map, m.palette); radio.reset(); setState('play'); pace.go(); steady(); paintView(); hud.size(W, H, box); game.eye.copy(seat.eye(save.jet)); game.start(m, save.jet, save.weapon, war ? save.run : null); seat.warm(save.jet, renderer, game); ended = false; $('rails').innerHTML = '<i></i>'.repeat(game.rails.length); for (const i of [0, 1, 2]) delete memo['rail' + i]; $('say').className = ''; paintOrder(ORDERS.find((o) => o.id === game.order)); coach = 0; paintCoach(); audio.music(m.waves.some((w) => w.boss || w.air?.includes('su57')) ? 'boss' : 'flight'); audio.prepare(); if (!save.flown) startCoach(); $('news').className = ''; notice(); }, m);
}
function pause() { if (state === 'play' && !game.result) { settingsOnly = false; openPause(); audio.suspend(); } }
function openPause() { setState('pause'); paintLevel(); $('toKeys').hidden = !(desktop || pad.seen); $('pauseT').textContent = settingsOnly ? 'Settings' : 'Paused'; $('resume').textContent = settingsOnly ? 'Done' : 'Keep flying'; $('again').hidden = $('quit').hidden = settingsOnly; $('toWipe').hidden = !settingsOnly; }
$('go').onclick = () => { audio.startAudio(); audio.play('tap'); immerse(); if (mode.free) return openMap(); openBrief(Math.min(save.stage, MISSIONS.length - 1)); };
$('launch').onclick = $('again').onclick = takeOff;
$('retry').onclick = () => { if (war || $('retry').dataset.run) { $('retry').dataset.run = ''; war = false; return openRun(); } if ($('retry').dataset.next) openBrief(pick + 1); else takeOff(); };
$('pauseBtn').onclick = $('pauseBtn').onpointerup = pause;   // a tap right after a flick of the stick sends no click
$('toMap').onclick = () => { audio.startAudio(); audio.play('tap'); openMap(); };
$('toNotes').onclick = () => { audio.startAudio(); audio.play('tap'); const seen = settings.seen; settings.seen = update.version; saveSettings(); paintSeen(); setState('notes'); openNotes(seen, () => audio.play('tap')); };
$('toHangar').onclick = () => { audio.startAudio(); audio.play('tap'); openHangar('menu'); };
$('briefHangar').onclick = () => { audio.play('tap'); openHangar('brief'); };
$('endHangar').onclick = () => { audio.play('tap'); game.menu(save.jet, save.weapon); audio.music('menu'); openHangar('menu'); };
for (const b of document.querySelectorAll('.back')) b.onclick = () => { audio.play('tap'); if (state === 'keys') { hush(); openPause(); } else if (state === 'wipe') openPause(); else if (state === 'notes') setState('menu'); else if (state === 'paint') leavePaint(); else if (state === 'hangar' && backTo === 'brief') openBrief(pick); else if (state === 'hangar' && backTo === 'run') openRun(); else goMenu(); };
$('opt').onclick = () => { audio.startAudio(); audio.play('tap'); settingsOnly = true; openPause(); };
$('resume').onclick = () => { audio.resume(); if (settingsOnly) setState('menu'); else { pace.go(); steady(); setState('play'); immerse(); } };
$('quit').onclick = $('home').onclick = () => { audio.resume(); audio.play('tap'); radio.clear(); goMenu(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.suspend(); } else if (!halted()) audio.resume(); });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && matchMedia('(pointer:coarse)').matches && !matchMedia('(display-mode: fullscreen)').matches) pause(); });
addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') state === 'pause' ? $('resume').click() : state === 'keys' ? $('keysDone').click() : state === 'wipe' ? $('wipeNo').click() : state === 'play' ? pause() : e.code === 'Escape' && $(state).querySelector('.back')?.click(); });
function toggleView() { if (game.result || game.dead) return; settings.cockpit = !settings.cockpit; saveSettings(); $('sCock').checked = settings.cockpit; paintView(); audio.play('tap'); }
const paintView = () => { $('viewBtn').classList.toggle('on', settings.cockpit); document.body.classList.toggle('seat', settings.cockpit); }; paintView();
$('viewBtn').onpointerdown = (e) => { e.preventDefault(); toggleView(); };
addEventListener('keydown', (e) => { if ((e.code === 'KeyV' || e.code === 'KeyC') && !e.repeat && state === 'play') toggleView(); });
// Difficulty sits in Settings, on every briefing and on the Long War page.
const LVL = [...document.querySelectorAll('.lvl')]; for (const e of LVL) { e.setAttribute('role', 'group'); e.setAttribute('aria-label', 'Difficulty'); e.insertAdjacentHTML('afterbegin', '<span>Difficulty</span>' + ['easy', 'normal', 'ace'].map((l) => `<button data-l="${l}">${LEVELS[l].name}</button>`).join('')); e.onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; settings.level = b.dataset.l; saveSettings(); audio.play('tap'); paintLevel(); }; }
const SPEED = { throttle: 'Hold to speed up or slow down. Let go and the jet carries its speed.', meter: 'Boost drains a meter that refills. Let go and the jet returns to cruise at once.' };
let telling = false;   // Settings is showing what the frame rate limit gives
const paintLevel = (about, rate = false) => {
  telling = rate;
  for (const e of LVL) { e.hidden = mode.free; for (const b of e.querySelectorAll('button')) { b.classList.toggle('sel', b.dataset.l === settings.level); b.setAttribute('aria-pressed', b.dataset.l === settings.level); } if (e.querySelector('p')) e.querySelector('p').textContent = LEVELS[settings.level].about; }
  for (const b of $('speed').querySelectorAll('button')) { b.classList.toggle('sel', b.dataset.s === settings.speed); b.setAttribute('aria-pressed', b.dataset.s === settings.speed); }
  for (const b of $('fps').querySelectorAll('button')) { b.classList.toggle('sel', +b.dataset.f === settings.fps); b.setAttribute('aria-pressed', +b.dataset.f === settings.fps); }
  $('aboutP').textContent = about || (mode.free ? SPEED[settings.speed] : LEVELS[settings.level].about + (state === 'pause' && !settingsOnly ? ' Starts with your next flight.' : ''));
};
if (!RATES.includes(settings.fps)) settings.fps = 120; pace.limit = settings.fps; $('fps').insertAdjacentHTML('beforeend', RATES.map((n) => `<button data-f="${n}">${n}</button>`).join(''));
$('fps').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; pace.limit = settings.fps = +b.dataset.f; sharp.reset(); steady(); saveSettings(); audio.play('tap'); paintLevel(aboutRate(!!window.deck), true); };
$('speed').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; settings.speed = b.dataset.s; document.body.classList.toggle('gas', b.dataset.s === 'throttle'); saveSettings(); audio.play('tap'); paintLevel(SPEED[settings.speed]); }; paintLevel();

// ---- controller layout: every action on any button, two buttons each
let waitT = 0; const HELP = () => 'Choose a slot, then press the button you want there. Menus always use A and B.';
const chip = (b) => (b === null ? '<i class="no">None</i>' : `<i>${nameOf(b)}</i>`), word = (k) => ACTIONS[k][0].split(',')[0];
function openKeys() { setState('keys'); $('keysP').textContent = HELP(); paintBinds(); }
function paintBinds(...hot) {
  const row = (n, k, l, i) => `<div style="--n:${i}"><span>${n}</span>${l}</div>`;
  $('binds').innerHTML = Object.entries(ACTIONS).map(([k, [n]], i) => row(n, k, layout.keys[k].map((b, j) => `<button data-k="${k}" data-i="${j}" class="${hot.includes(k) ? 'new' : ''}" aria-label="${n}, ${j ? 'second' : 'first'} button: ${nameOf(b) || 'none'}">${chip(b)}</button>`).join(''), i)).join('')
    + row('Steer with', 'steer', `<button data-k="steer" class="wide"><i>${layout.steer === 'l' ? 'Left stick' : 'Right stick'}</i></button>`, 14) + row('Other stick', 'look', `<button data-k="look" class="wide"><i>${layout.look ? 'Looks around' : 'Four buttons'}</i></button>`, 15); paintKeys();
}
function hush() { listen(null); clearTimeout(waitT); }
$('binds').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return; const { k, i } = b.dataset; hush(); audio.play('tap');
  if (k === 'steer' || k === 'look') { setSticks(k === 'steer' ? { steer: layout.steer === 'l' ? 'r' : 'l' } : { look: !layout.look }); $('keysP').textContent = layout.look ? HELP() : `The ${layout.steer === 'l' ? 'right' : 'left'} stick now works as four extra buttons.`; return paintBinds(k); }
  paintBinds(); const at = $('binds').querySelector(`[data-k=${k}][data-i="${i}"]`); at.classList.add('wait'); at.innerHTML = '<i>Press</i>'; at.focus({ preventScroll: true }); $('keysP').textContent = `Press the new button for: ${word(k)}. Wait to keep it as it is.`;
  const done = (t) => { hush(); $('keysP').textContent = t || HELP(); }; waitT = setTimeout(() => { done(); paintBinds(); }, 6000);
  listen((n) => { const r = bind(k, +i, n); audio.play(r ? 'buy' : 'no'); done(!r ? 'Pause always needs a button.' : r.lost ? `${word(r.k)} has no button now.` : r.k ? `${word(k)} and ${word(r.k)} traded buttons.` : `${word(k)} is on ${nameOf(n)}.`); paintBinds(k, r.k); }, !pad.on);
};
$('toKeys').onclick = () => { audio.play('tap'); openKeys(); };
$('keysReset').onclick = () => { hush(); resetLayout(); audio.play('buy'); $('keysP').textContent = 'Every button is back where it was.'; paintBinds(...Object.keys(ACTIONS)); };
const clearKey = (e) => { const { k, i } = e?.dataset || {}; if (!ACTIONS[k]) return; const r = bind(k, +i, null); audio.play(r ? 'tap' : 'no'); $('keysP').textContent = r ? keysOf(k).length ? HELP() : `${word(k)} has no button now.` : 'Pause always needs a button.'; paintBinds(k); };
function litKeys() { for (const b of $('binds').querySelectorAll('[data-i]')) b.classList.toggle('lit', holding(layout.keys[b.dataset.k][b.dataset.i])); }
// the prompts in flight follow the layout
const CROSS = { 12: 'u', 13: 'd', 14: 'l', 15: 'r' }, OWORD = { attack: 'Attack mine', split: 'Free fire', cover: 'Cover me', form: 'Form up' };
function paintKeys() {
  for (const [id, k] of [['missile', 'missile'], ['special', 'special'], ['flare', 'flare'], ['target', 'next'], ['fire', 'fire'], ['thr', 'boost']]) $(id).dataset.b = keyName(k); document.querySelector('#opts em').textContent = keyName('view');
  const at = Object.keys(OWORD).map((k) => [k, keysOf(k).find((b) => CROSS[b])]), cross = at.every(([, b]) => b); $('dpad').classList.toggle('list', !cross);
  $('dpad').innerHTML = at.map(([k, b]) => `<b data-o="${k}" class="${cross ? CROSS[b] : ''}">${cross ? '' : `<i>${keyName(k) || 'None'}</i>`}${OWORD[k]}</b>`).join('') + (cross ? '<svg viewBox="0 0 60 60"><path d="M21 3h18v18h18v18H39v18H21V39H3V21h18z"/></svg>' : ''); for (const e of $('dpad').children) e.classList.toggle('sel', e.dataset.o === game.order);
}
// ---------------------------------------------------------------- radio: subtitles, see radio.js
const radio = makeRadio({ game, box: $('radio'), sound: audio.radio, ground: heightAt });
const applySet = () => { for (const k of ['sound', 'music']) audio.prefs[k] = settings[k]; audio.applyPrefs(); if (radio.on !== settings.chat) { radio.on = settings.chat; radio.clear(); } };
for (const [id, k] of [['sSound', 'sound'], ['sMusic', 'music'], ['sChat', 'chat'], ['sBuzz', 'buzz'], ['sPull', 'pull'], ['sGun', 'autogun'], ['sHelp', 'help'], ['sExp', 'expert'], ['sCock', 'cockpit']]) { $(id).checked = settings[k]; $(id).onchange = (e) => { settings[k] = e.target.checked; saveSettings(); applySet(); paintView(); }; }
$('sSens').value = settings.sens; $('sSens').oninput = (e) => { settings.sens = +e.target.value; saveSettings(); }; applySet();

// ---- orders to the squadron: time slows down while the list is open
function closeOrders() { $('orders').hidden = true; $('orderBtn').classList.remove('on'); game.menuSlow = false; }
$('orderBtn').onpointerdown = (e) => { e.preventDefault(); if (!$('orders').hidden) return closeOrders(); audio.play('tap'); $('orders').innerHTML = ORDERS.map((o, i) => `<button data-o="${o.id}" class="${game.order === o.id ? 'sel' : ''}" style="animation-delay:${i * 30}ms">${o.name}</button>`).join(''); $('orders').hidden = false; $('orderBtn').classList.add('on'); game.menuSlow = true; };
const squad = (o) => `Squadron: ${o.name.toLowerCase()}`;
let fade = 0; const show = () => { clearTimeout(fade); for (const id of ['wingT', 'dpad']) $(id).classList.add('on'); fade = setTimeout(() => { for (const id of ['wingT', 'dpad']) $(id).classList.remove('on'); }, 5000); };   // the squadron's orders show for a moment, then make way
const paintOrder = (o) => { show(); $('wingT').textContent = squad(o); for (const e of $('dpad').children) e.classList?.toggle('sel', e.dataset.o === o.id); };
const give = (id) => { closeOrders(); if (state === 'play' && !game.result) game.setOrder(id); };
$('orders').onpointerdown = (e) => { e.preventDefault(); const b = e.target.closest('button'); if (b) give(b.dataset.o); };
addEventListener('keydown', (e) => { const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (i >= 0 && state === 'play') give(ORDERS[i].id); });
function say(text, cls = '', t = 1.6) { const s = $('say'); s.className = ''; void s.offsetWidth; s.textContent = text; s.className = `on ${cls}`; sayT = t; }
game.onEvent = (k, d, now) => {
  if (k === 'radio') radio.push(d, now);
  if (k === 'chat') radio.chat(d, now);
  if (k === 'wave') say(d, '', 2);
  if (k === 'note' || k === 'nolock') say(d, '', 1.3);
  if (k === 'hit') say('Hit', '', .8);
  if (k === 'miss') say('Missed', '', .8);
  if (k === 'order') paintOrder(d);
  if (k === 'kill') say(`${d.name} destroyed +${num(d.pts)}${d.how ? `, ${d.how.toLowerCase()}` : ''}${d.combo > 1 ? ` (x${d.combo})` : ''}`, 'kill', 1.4);
  if (k === 'end') audio.music(d === 'win' ? 'win' : 'lose', false);
};
function countUp(el, to, pre) { const t0 = performance.now() + 500, run = (t) => { if (!el.isConnected) return; const k = Math.min(1, Math.max(0, (t - t0) / 900)); el.textContent = pre + num(Math.round(to * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(run); }; run(t0); }
function finish() {
  ended = true; const r = game.result, win = r === 'win', m = mission(), run = war ? save.run : null, first = !run && win && pick === save.stage, record = !run && game.score > (save.best[m.id] || 0), before = save.credits;
  save.credits += game.credits; save.flown = true; if (win && !run) { save.best[m.id] = Math.max(save.best[m.id] || 0, game.score); save.rank[m.id] = Math.max(save.rank[m.id] || 0, game.stars); if (first) save.stage++; }
  const last = run ? run.step === RUN_LEN - 1 : pick === MISSIONS.length - 1; let over = false;
  if (run) { save.far = Math.max(save.far, run.step + 1); if (win && !last) { run.step++; run.hull = Math.min(1, game.hull / game.hullMax + .25); const z = m.prize; run.rare = z === 'rare'; run.picks = z === 'two' ? 2 : 0; if (z === 'fix') run.hull = 1; if (z === 'rolls') run.rolls += 2; run.draft = draw(run.boons, 3, [], run.rare); run.seen = [m.map, ...(run.seen || [])].slice(0, 3); run.done = [m.kind, ...(run.done || [])].slice(0, 4); run.routes = routes(run.step, run.seen, run.done); } else { over = true; if (win) save.wars++; save.run = null; } } persist();
  $('endT').textContent = win ? (last ? (run ? 'You won the war' : 'Leviathan is down') : run ? 'Sortie complete' : 'Mission complete') : m.fail && r !== 'down' ? m.fail[0] : r === 'time' ? 'They got away' : game.crashed ? 'You crashed' : 'Shot down';
  const now = [...Object.entries(JETS).filter(([id]) => !save.jets.includes(id)), ...Object.entries(WEAPONS).filter(([id]) => !save.weapons.includes(id))].map(([, x]) => x).filter((x) => x.cost <= save.credits && x.cost > before);
  const lost = m.fail && r !== 'down' ? m.fail[1] : r === 'time' ? 'Boost between targets, and order your squadron to split up.' : game.crashed ? settings.help ? 'Use the brake before you dive at a ground target.' : 'Pull up when the red warning shows, or turn on Collision help in Settings.' : 'Turn hard when you hear a missile, or order your squadron to cover you.';
  $('endP').textContent = now.length ? `You can now afford ${new Intl.ListFormat('en').format(now.map((x) => x.name.replaceAll('-', '\u2011')))} in the hangar.` : over && !win ? `The run ends at sortie ${run.step + 1} of ${RUN_LEN}. ${lost}` : win ? (last && first ? 'Orchard is finished. Now try the Long War, a run that is different every time.' : run && !last ? 'Pick an upgrade, then choose where to fly next.' : record ? 'New best score.' : '') : lost;
  $('stars').hidden = !!run; $('stars').innerHTML = [['Finish the mission', win], ['Keep most of your hull', win && game.hull >= game.hullMax * .7], [`Leave ${Math.round(game.timeMax * .5)} seconds on the clock`, win && game.time >= game.timeMax * .5]].map(([t, f], i) => `<li style="--n:${i}">${star(f)}${t}</li>`).join('');
  const row = (a, b, c = '') => `<dt class="${c}">${a}</dt><dd class="${c}">${b}</dd>`;
  $('tally').innerHTML = row('Destroyed', game.kills) + (win ? row('Time bonus', `+${num(game.bonus.time)}`) + row('Hull bonus', `+${num(game.bonus.hull)}`) : '') + row('Score', num(game.score), 'tot') + row('Credits', `+${num(game.credits)}`, 'cr');
  [...$('tally').children].forEach((e, i) => e.style.setProperty('--n', i >> 1)); countUp(document.querySelector('#tally dd.tot'), game.score, ''); countUp(document.querySelector('#tally dd.cr'), game.credits, '+'); for (let i = 0; i < game.stars && win; i++) setTimeout(() => state === 'end' && audio.play('arch'), 700 + i * 380);
  const next = !run && win && !last; $('retry').textContent = run ? (over ? 'New run' : 'Choose an upgrade') : next ? 'Next mission' : 'Fly again'; $('retry').dataset.next = next ? 1 : ''; $('retry').dataset.run = run ? 1 : ''; $('end').classList.toggle('won', win); setState('end');
}
// First flight only: one hint at a time, each cleared by doing it.
const P = (a, b) => (pad.on ? a : b), K = (k) => keyName(k) || 'its button', side = () => (layout.steer === 'l' ? 'left' : 'right'), gas = () => settings.speed === 'throttle';
const STEPS = [['l', () => P(`Turn with the ${side()} stick`, 'Drag sideways to turn'), () => Math.abs(input.x) > .5], ['l', () => settings.pull ? P('Pull back to climb, push forward to dive', 'Pull down to climb, push up to dive') : P('Push forward to climb, pull back to dive', 'Push up to climb, pull down to dive'), () => Math.abs(input.y) > .5],
  ['f', () => P(`Yellow brackets mark your target. Hold it in view until they turn red, then press ${K('missile')}`, 'Yellow brackets mark your target. Hold it in view until they turn red, then launch'), () => game.missiles.some((m) => m.on && m.who === 'me')], ['f', () => P(`Tap ${K('next')} for the next target, hold ${K('next')} to look at it`, 'Tap for the next target, hold to look at it'), () => input.next || input.watch || game.pickT > 0],
  ['b', () => gas() ? P(`Hold ${K('boost')} to speed up, ${K('brake')} to slow down`, 'Push up to speed up, down to slow down') : P(`Hold ${K('boost')} to boost, ${K('brake')} to brake`, 'Top half boosts, bottom half brakes'), () => input.boost || input.brake], ...[['b', () => P(`Hold ${K('boost')} and ${K('brake')} together while you turn for a High-G turn`, 'Brake all the way down while you turn for a High-G turn'), () => !gas() || game.highG > .5]],
  ['x', () => P(`Press ${K('flare')} to drop flares when a missile is on you`, 'Drop flares when a missile is on you'), () => game.lights.length > 0], ['o', () => P($('dpad').classList.contains('list') ? `Order your squadron: ${K('attack')} sends them at your target` : 'Order your squadron with the D-pad', 'Give your squadron an order'), () => game.orderT > 0], ['o', () => P(keyName('view') === 'R3' ? 'Press the right stick to see from the cockpit' : `Press ${K('view')} to see from the cockpit`, 'Tap the eye to see from the cockpit'), () => settings.cockpit]];
function startCoach() { coach = 1; paintCoach(); }
function paintCoach() { const s = STEPS[coach - 1]; if (s?.[0] === 'o') show(); $('coach').innerHTML = s ? `<span class="${s[0]}">${s[1]()}</span>` : ''; if (!s) coach = 0; }

// ---------------------------------------------------------------- HUD values: write to the DOM only when they change
const memo = {}; const set = (k, v, fn) => { if (memo[k] !== v) { memo[k] = v; fn(v); } };
const hull = $('hull'), spRing = document.querySelector('#special .ring'), flRing = document.querySelector('#flare .ring');
function paintHud() {
  set('score', game.score, (v) => { $('score').textContent = num(v); if (v) $('score').animate([{ transform: 'scale(1.35)', color: '#ffd08a' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); });
  set('time', game.D.free && !['hold', 'escort'].includes(game.G?.type) ? -1 : Math.ceil(game.time), (v) => { $('time').hidden = v < 0; $('time').textContent = `${(v / 60) | 0}:${String(v % 60).padStart(2, '0')}`; $('time').classList.toggle('low', v <= 20); });
  set('left', game.left(), (v) => ($('left').textContent = v));
  set('hull', Math.round(game.hull / game.hullMax * 100), (v) => { for (const e of hull.children) e.style.transform = `scaleX(${v / 100})`; hull.classList.toggle('low', v < 35); });
  set('msl', game.D.free ? '∞' : game.msl, (v) => { $('mslN').textContent = v; $('missile').classList.toggle('none', !v); });
  game.rails.forEach((r, i) => set('rail' + i, Math.round(r * 20) / 20, (v) => $('rails').children[i].style.setProperty('--k', v)));
  set('spName', game.W.name, (v) => ($('spName').textContent = v)); set('sp', game.D.free ? '∞' : game.sp, (v) => { $('spN').textContent = v; $('special').style.opacity = v ? 1 : .45; }); set('spT', Math.round(game.spT * 50) * 2, (v) => (spRing.style.strokeDashoffset = 100 - v));
  set('fl', Math.ceil(game.flareWait), (v) => { $('flN').textContent = v || ''; $('flare').classList.toggle('off', v > 0); }); set('flT', Math.round((1 - game.flareWait / game.flareMax) * 50) * 2, (v) => (flRing.style.strokeDashoffset = 100 - v)); set('flHot', game.incoming && game.flareT <= 0, (v) => $('flare').classList.toggle('hot', v));
  set('lock', game.locked && game.rails.some((r) => r >= 1), (v) => $('missile').classList.toggle('ready', v));
  set('boost', Math.round((settings.speed === 'throttle' ? game.boosting - game.braking * 1.6 : game.boost) * 50) / 50, (v) => { $('fuel').style.transform = `scaleY(${Math.min(1, Math.abs(v))})`; $('fuel').classList.toggle('neg', v < 0); });
  set('blk', game.boostLock, (v) => $('thr').classList.toggle('empty', v));
  set('alarm', game.result ? '' : game.incoming ? 'Missile' : game.stalled ? 'Stall' : game.pull ? 'Pull up' : game.out > .02 ? 'Turn back' : game.help > .55 && settings.help ? 'Steering clear' : settings.speed === 'throttle' && game.p.speed < 100 && !game.D.free ? 'Low speed' : game.highG > .5 ? 'High-G turn' : '', (v) => { if (v) $('alarm').textContent = v; $('alarm').className = v ? `on ${['Steering clear', 'Low speed', 'High-G turn'].includes(v) ? 'soft' : ''}` : ''; });
}
function paintOver() { set('cl', FLYING.includes(state) ? Math.round(game.cloud * 72) / 100 : 0, (v) => ($('cloud').style.opacity = v)); set('hu', state === 'play' ? Math.round(Math.max(game.flash, game.hull < game.hullMax * .3 && !game.dead && !game.result ? .3 + .15 * Math.sin(game.t * 6) : 0) * 50) / 50 : 0, (v) => ($('hurt').style.opacity = v)); }

initInput({ pad: $('pad'), stick: $('stick'), knob: $('knob'), fire: $('fire'), missile: $('missile'), special: $('special'), target: $('target'), thr: $('thr'), flare: $('flare') });

// ---------------------------------------------------------------- controller
const cap = (k, t) => `<span><i>${k}</i>${t}</span>`, LEGEND = { menu: [['A', 'Select']], map: [['A', 'Select'], ['B', 'Back']], brief: [['A', 'Select'], ['B', 'Back']], hangar: [['A', 'Buy or use'], ['Y', 'Paint'], ['L1', ''], ['R1', 'Switch tab'], ['B', 'Back']], paint: [['A', 'Choose'], ['R', 'Turn the jet'], ['X', 'Surprise me'], ['L1', ''], ['R1', 'Switch tab'], ['B', 'Done']], run: [['A', 'Select'], ['B', 'Back']], draft: [['A', 'Choose']], wipe: [['A', 'Select'], ['B', 'Keep my progress']], notes: [['L', 'Choose a version'], ['B', 'Back']], keys: [['A', 'Change'], ['X', 'Clear'], ['Y', 'Reset to default'], ['B', 'Done']], pause: [['A', 'Select'], ['B', 'Resume']], end: [['A', 'Select']] };
function paintLegend() { const l = LEGEND[state], none = desktop && !pad.seen && performance.now() > 3000; $('legend').hidden = !l || !(pad.on || none); $('legend').innerHTML = !l ? '' : pad.on && !none ? l.map(([k, t]) => cap(k, state === 'pause' && settingsOnly && k === 'B' ? 'Done' : t)).join('') : none ? '<span>Press any button. If nothing happens, choose a Gamepad layout for Sky Ace in Steam.</span>' : ''; }
initPad({ state: () => state, pause, view: toggleView, order: give, tap: () => audio.play('tap'), wake: audio.startAudio, clearKey, changed: () => { paintLegend(); $('toKeys').hidden = !(desktop || pad.seen); if (coach) paintCoach(); } }); paintKeys();
initUpdate({ desktop, inFlight: () => state === 'play', before: () => { audio.play('buy'); persist(); } });
// Reset progress: a screen of its own that says what goes and what stays, with the safe answer first.
$('toWipe').onclick = () => {
  audio.play('tap'); const s = save, won = Object.keys(s.best).length, up = Object.values(s.shop).reduce((a, n) => a + n, 0), n = (k, one, many) => `${num(k)} ${k === 1 ? one : many}`;
  $('wipeP').textContent = mode.free ? 'This starts Free Play over. Your normal progress is not touched.' : 'This cannot be undone. You will lose:';
  $('wipeL').innerHTML = mode.free ? '' : [`${num(s.credits)} credits`, n(s.jets.length - 1, 'bought jet', 'bought jets'), n(s.weapons.length - 2, 'bought weapon', 'bought weapons'), n(won, 'finished mission', 'finished missions'), n(up, 'permanent upgrade', 'permanent upgrades'), s.run ? 'your current Long War' : ''].filter((x) => x && !x.startsWith('0 ')).map((x, i) => `<li style="--n:${i}">${x}</li>`).join('') || '<li>nothing yet, this is a new game</li>';
  $('wipeK').textContent = 'Settings, controls and paint jobs stay.'; setState('wipe');
};
$('wipeYes').onclick = async () => { if (state !== 'wipe') return; audio.play('boom', .5); resetSave(); wearAll(); pick = 0; settingsOnly = false; await goMenu(); $('pitch').textContent = mode.free ? 'Free Play starts over.' : 'Your progress is erased. Welcome to your first day, Comet.'; };
$('freeBtn').onclick = () => { audio.startAudio(); audio.play('buy'); setFree(!mode.free); wearAll(); pick = Math.min(save.stage, MISSIONS.length - 1); goMenu(); };
if (desktop) {  $('quitGame').hidden = false; $('quitGame').onclick = () => window.close(); addEventListener('blur', pause); setMode(true); setTimeout(paintLegend, 3200); }

// ---------------------------------------------------------------- loop
let drawn = null, last = 0, work = 0, gaps = [], span = 0; const gauge = new Gauge(renderer.getContext()); pace.probe = !!window.deck; window.deck?.onScreen?.((s) => { pace.told(s.hz, s.limit); sharp.reset(); steady(); if (telling) paintLevel(aboutRate(true), true); });
function steady() { gaps = []; span = 0; sharp.slow = sharp.fine = 0; sharp.trial = null; }
// Fewer lines, never fewer frames, if the graphics chip cannot keep up. A frame rate limit, here or on the Deck, is not a reason. Changes come before drawing, because a new size empties the picture.
function focus(real, dt) {
  gaps.push(real); if ((span += dt) < .8) return; const g = gaps; gaps = []; span = 0; if (g.length < 8 || halted() || pace.looking || debug && !sharp.on) return;
  const c = Math.min(devicePixelRatio || 1, 2), low = Math.min(c, desktop ? c * .75 : 1), px = Math.round(H * dpr), n = sharp.look({ gaps: g, chip: gauge.ms, want: Math.max(1 / 60, pace.aim(pace.limit)), px, min: Math.round(H * low), top: Math.round(H * c), tick: pace.tick || undefined, now: performance.now() });
  if (n !== px) { dpr = Math.max(low, Math.min(c, n / H)); gauge.clear(); resize(); }
}
function tick(dt) {
  if (halted()) return; if (game.menuSlow) dt *= .3;
  if (!debug || !window.bot || window.bot.off) readInput(); game.hitT -= dt; game.pro = settings.expert; game.coaching = coach > 0; for (let i = 0, n = dt > .02 ? 2 : 1; i < n; i++) game.step(dt / n); fx.update(game.freeze > 0 ? 0 : dt * game.slow, cam, game.bullets); sky.material.uniforms.t.value += dt; world.update(game.t); sky.material.uniforms.fl.value = calm ? 0 : world.flash * .6; if (world.thunder !== rumble) { rumble = world.thunder; if (rumble && state !== 'menu') audio.play('thunder'); } radio.step(dt); if (game.inside && FLYING.includes(state)) { if (!seat.on || seat.cur !== seat.made[game.kind]) seat.show(game.kind); seat.update(game, cam, input, dt); } else if (seat.on) seat.hide();
  dry(dt); if (state === 'paint') { if (pad.on && (pad.look.x || pad.look.y)) spin(pad.look.x * dt * 2.6, pad.look.y * dt * 1.6); if ((game.spun -= dt) < 0) game.turn += dt * .35; }
  if (title.visible) { titleT = Math.min(1, titleT + dt / 1.2); const e = (1 - titleT) ** 4; title.position.set(0, title.userData.y + e * 30 + Math.sin(game.t * .5) * .25, -58 - e * 420); title.rotation.set(-e * .9, Math.sin(game.t * .35) * .035, 0); title.material.opacity = Math.min(1, titleT * 4); }
  if (state === 'play') { paintHud(); cam.updateMatrixWorld(); hud.draw(game, cam, dirOf, dt); if (sayT > 0 && (sayT -= dt) <= 0) $('say').className = ''; if (coach && STEPS[coach - 1][2]()) { coach++; paintCoach(); } if (game.result && game.result !== 'win' && !ended && game.endT > 2) finish(); else if (game.result && !ended && game.endT > 3 && (!radio.on || !radio.q.length && radio.t < .3 || game.endT > (mission().kind ? 9 : 14))) finish(); }
  paintOver(); audio.engine(state === 'play' && !game.dead, game.boosting, Math.min(1, Math.abs(game.g - 1) / 7), game.p.speed);
}
function frame(t) {
  requestAnimationFrame(frame); if (document.hidden) return; const draws = !halted(); if (!pace.wants(t, pace.limit, { draws, busy: Math.max(gauge.ms, work) })) return;
  const w0 = performance.now(), real = last ? (t - last) / 1000 : 1 / 60; last = t; if (real <= 0) return; const dt = Math.min(draws ? pace.even(real) : real, .05);
  focus(real, dt); pollPad(dt); tick(dt); if (state === 'keys') litKeys(); if (!halted()) { gauge.start(); render(); gauge.stop(); } work += (performance.now() - w0 - work) * .15; drawn?.(t, dt);
}
await goMenu(); if (debug) window.sa = { lines: (n) => { dpr = n / H; resize(); }, persist, sortie, kinds, TWISTS, PRIZES, JETS, STD, draw, mods, pace, sharp, gauge, loop: (f) => { drawn = f; requestAnimationFrame(frame); }, layout, openKeys, audio, pad, pollPad, get state() { return state; }, mode, setFree: (v) => { setFree(v); wearAll(); return goMenu(); }, openPaint, dry, height: heightAt, game, input, settings, cam, renderer, scene, tick, render, seat, setState, takeOff, openRun, newRun, setSel: (i) => { sel = i; war = true; }, ORDERS, BOONS, FAMILIES, SET, owned, routes, openBrief, openMap, openHangar, loadWorld, save, radio, update, look, notice, get world() { return world; }, fx, THREE, MISSIONS, fly: (i) => { war = false; pick = i; return takeOff(); } }; else requestAnimationFrame(frame);

// ---------------------------------------------------------------- install + offline
let ask = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; $('install').hidden = false; });
$('install').onclick = async () => { if (!ask) return; ask.prompt(); await ask.userChoice; ask = null; $('install').hidden = true; };
addEventListener('appinstalled', () => ($('install').hidden = true));
if ('serviceWorker' in navigator && import.meta.env.PROD && !desktop) navigator.serviceWorker.register('/sw.js');
