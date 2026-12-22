// Controller support, for the Steam Deck and any gamepad in a browser. Steam presents the Deck's controls as an Xbox pad.
import { input, stick, haptic } from './input.js';

export const desktop = navigator.userAgent.includes('Electron');
export const pad = { on: false, seen: false, look: { x: 0, y: 0 } };
const A = 0, B = 1, X = 2, Y = 3, L1 = 4, R1 = 5, L2 = 6, R2 = 7, START = 9, R3 = 11, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15, DIRS = { [UP]: [0, -1], [DOWN]: [0, 1], [LEFT]: [-1, 0], [RIGHT]: [1, 0] };
export const ORDER_KEYS = { [UP]: 'attack', [LEFT]: 'split', [RIGHT]: 'cover', [DOWN]: 'form' };
let was = [], now = [], live = -1, ui, screen = '', key = '', lockT = 0, rep = 0, dir = null, yT = 0, held = {}, dead = false;

const $ = (id) => document.getElementById(id);
function read() {
  let best = null; for (const g of navigator.getGamepads?.() || []) { if (!g?.connected || g.buttons.length < 10) continue; const busy = g.buttons.some((b) => b.pressed) || g.axes.some((a, i) => i < 2 && Math.abs(a) > .5); if (!best || busy && g.index !== live || g.index === live && !best.busy) { best = { g, busy }; } }
  if (!best) return null; const g = best.g; if (best.busy || live < 0) live = g.index; const b = g.buttons.map((x) => Math.max(x.value, x.pressed ? 1 : 0)); let [x, y, rx, ry] = g.axes;
  if (g.mapping !== 'standard') { const a = g.axes, t = (v) => ((v ?? -1) + 1) / 2, r = [...b]; [rx, ry] = [a[3], a[4]]; b[6] = t(a[2]); b[7] = t(a[5]); b[8] = r[6]; b[9] = r[7]; b[R3] = r[10] || 0; b[UP] = a[7] < -.5 ? 1 : 0; b[DOWN] = a[7] > .5 ? 1 : 0; b[LEFT] = a[6] < -.5 ? 1 : 0; b[RIGHT] = a[6] > .5 ? 1 : 0; }   // the order Linux reports for an Xbox pad without a mapping
  const zone = (u, v, d) => { u ||= 0; v ||= 0; const l = Math.hypot(u, v); if (l < d) return [0, 0]; const k = Math.min(1, (l - d) / (.96 - d)) / l; return [u * k, v * k]; };
  return { g, b, l: zone(x, y, .13), r: zone(rx, ry, .16) };
}
export function setMode(on) { if (pad.on === on) return; pad.on = on; document.body.classList.toggle('pad', on); if (!on) { document.activeElement?.blur(); stick.x = stick.y = 0; } else focusFirst(); ui.changed(); }
export function initPad(o) {
  ui = o; document.body.classList.toggle('desk', desktop); haptic.fn = (p) => { if (!pad.on) return; const g = navigator.getGamepads?.()[live], ms = Array.isArray(p) ? p.reduce((a, b) => a + b, 0) : p; g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: Math.max(60, ms * 2.2), strongMagnitude: Math.min(1, .25 + ms / 110), weakMagnitude: Math.min(1, .35 + ms / 90) }).catch(() => {}); };
  addEventListener('pointerdown', (e) => { if (e.isTrusted) setMode(false); }, true); addEventListener('gamepaddisconnected', (e) => { if (e.gamepad.index === live) { live = -1; if (pad.on && ui.state() === 'play') ui.pause(); } });
}

// ---- menus: the stick or D-pad moves to the nearest button in that direction
const seen = (e) => !e.disabled && e.offsetParent !== null, items = () => { const s = $(ui.state()); return s ? [...s.querySelectorAll('button,input')].filter(seen) : []; };
const keyOf = (e) => e.id || ['i', 'k', 'id', 'tab'].map((k) => e.dataset[k] ?? '').join(':');
const FIRST = { menu: '#go', map: '.next,li:last-child button', brief: '#launch', hangar: '#racks div:not(#tabs) .sel', paint: '#pics .sel,#pics button', run: '#routes .sel,#runGo', draft: '#cards button', pause: '#resume', end: '#retry' };
function focus(e) { if (!e) return; key = keyOf(e); e.focus({ preventScroll: true }); }
function focusFirst() { const s = $(ui.state()); if (!s || !pad.on) return; const l = items(), sel = FIRST[ui.state()]; focus((sel || '*').split(',').map((q) => l.find((e) => e.matches(q))).find(Boolean) || l[0]); }
function current() { const l = items(), a = document.activeElement; if (l.includes(a)) return a; const same = l.find((e) => keyOf(e) === key); if (same) { same.focus({ preventScroll: true }); return same; } focusFirst(); return document.activeElement; }
function move([dx, dy]) {
  const from = current(); if (!from?.getBoundingClientRect) return; if (from.type === 'range' && dx) { from.value = +from.value + dx * from.step; from.dispatchEvent(new Event('input')); return ui.tap(); }
  const a = from.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bs = 1e9;
  for (const e of items()) { if (e === from) continue; const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - ax, y = r.top + r.height / 2 - ay, along = x * dx + y * dy, gap = dx ? Math.max(r.top - a.bottom, a.top - r.bottom) : Math.max(r.left - a.right, a.left - r.right), perp = Math.abs(dx ? y : x); if (along < 6) continue; const s = along + perp * .5 + (gap > -4 ? 1000 + gap * 2 : 0); if (s < bs) { bs = s; best = e; } }
  if (!best) return; focus(best); if (best.closest('#racks') && !best.classList.contains('back') || best.closest('#routes')) best.click(); else ui.tap(); current();
}
function press() {
  const e = current(); if (!e) return; const st = ui.state(); if (st === 'hangar' && e.closest('#racks') && e.dataset.k) return $('take').disabled ? ui.tap() : $('take').click(); if (st === 'run' && e.closest('#routes')) return $('runGo').click(); e.click();
}
function menus(s, dt) {
  const st = ui.state(); if (st !== screen) { screen = st; key = ''; lockT = st === 'end' || st === 'draft' ? .55 : 0; focusFirst(); } else if (pad.on) current();
  if ((lockT -= dt) > 0) return;
  let d = null; for (const k of [UP, DOWN, LEFT, RIGHT]) if (now[k]) d = +k; if (!d && Math.hypot(...s.l) > .55) d = Math.abs(s.l[0]) > Math.abs(s.l[1]) ? (s.l[0] > 0 ? RIGHT : LEFT) : s.l[1] > 0 ? DOWN : UP;
  if (d !== dir) { dir = d; rep = .36; if (d) move(DIRS[d]); } else if (d && (rep -= dt) <= 0) { rep = .11; move(DIRS[d]); }
  const hit = (k) => now[k] && !was[k];
  if (hit(A)) press(); else if (hit(B)) { if (st === 'pause') $('resume').click(); else $(st)?.querySelector('.back')?.click(); } else if (hit(START)) { if (st === 'pause') $('resume').click(); else if (st === 'menu') $('go').click(); }
  else if (st === 'hangar' && hit(Y) && !$('toPaint').hidden) $('toPaint').click(); else if (st === 'paint' && hit(X)) $('luck').click(); else if (st === 'paint' && (hit(L1) || hit(R1))) { [...$('ptabs').children].find((e) => !e.classList.contains('on')).click(); key = ''; focusFirst(); }
  else if (st === 'hangar' && (hit(L1) || hit(R1))) { const t = [...$('tabs').children], i = t.findIndex((e) => e.classList.contains('on')); t[(i + (hit(R1) ? 1 : t.length - 1)) % t.length].click(); key = ''; focusFirst(); }
}
// ---- flying
function hold(k, v) { if (!!held[k] === v) return; held[k] = v; input[k] = v; }
function fly(s, dt) {
  if (screen !== 'play') { screen = 'play'; lockT = .15; } const hit = (k) => now[k] && !was[k]; stick.x = s.l[0]; stick.y = -s.l[1]; pad.look.x = s.r[0]; pad.look.y = s.r[1]; if ((lockT -= dt) > 0) return;
  hold('fire', !!now[A]); hold('boost', s.b[R2] > .25); hold('brake', s.b[L2] > .25); if (hit(B) || hit(R1)) input.missile = true; if (hit(X) || hit(L1)) input.special = true;
  if (now[Y]) { yT += dt; if (yT > .23) hold('watch', true); } else { if (was[Y] && yT <= .23) input.next = true; yT = 0; hold('watch', false); }
  for (const k in ORDER_KEYS) if (hit(k)) ui.order(ORDER_KEYS[k]); if (hit(R3)) ui.view(); if (hit(START)) ui.pause();
}
export function pollPad(dt) {
  const s = read(); if (!s) { if (!dead) { dead = true; stick.x = stick.y = pad.look.x = pad.look.y = 0; for (const k in held) hold(k, false); } return; } dead = false;
  if (!pad.seen) { pad.seen = true; ui.changed(); } was = now; now = s.b.map((v) => v > .5);
  if (!pad.on && (now.some((v, i) => v && !was[i]) || Math.hypot(...s.l) > .5)) { setMode(true); ui.wake(); }
  if (!pad.on) return; if (now.some((v, i) => v && !was[i])) ui.wake();
  if (ui.state() === 'play') fly(s, dt); else { stick.x = stick.y = 0; pad.look.x = ui.state() === 'paint' ? s.r[0] : 0; pad.look.y = ui.state() === 'paint' ? s.r[1] : 0; for (const k in held) held[k] = false; menus(s, dt); }
}
