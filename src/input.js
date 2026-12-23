// Left half of the screen is a floating stick; the right side has the missile, special, target and throttle. Keyboard works too.
export const input = { x: 0, y: 0, fire: false, boost: false, brake: false, missile: false, special: false, flare: false, next: false, watch: false, active: false, thr: 1, brk: 1, hard: false };   // thr and brk: how far the throttle is pushed; hard: braking all the way, which on a phone also asks for a High-G turn
export const settings = Object.assign({ pull: true, expert: false, autogun: true, help: true, sens: 1, cockpit: false, level: 'normal', speed: 'throttle', fps: 120, sound: true, music: true, voice: true, buzz: true }, JSON.parse(localStorage.getItem('sky-ace-settings') || '{}'));
export const saveSettings = () => localStorage.setItem('sky-ace-settings', JSON.stringify(settings));
export const haptic = { fn: null }, stick = { x: 0, y: 0 };   // filled in by the controller
export const buzz = (p) => { if (settings.buzz) { navigator.vibrate?.(p); haptic.fn?.(p); } };

const R = 58, keys = new Set();
let sid = null, ox = 0, oy = 0, tx = 0, ty = 0;
export function initInput(els) {
  const { pad, stick: ring, knob, fire, missile, special, target, thr, flare } = els;
  const move = (e) => {
    let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy);
    if (l > R) { ox += dx * (1 - R / l); oy += dy * (1 - R / l); dx *= R / l; dy *= R / l; ring.style.transform = `translate(${ox}px,${oy}px)`; }
    knob.style.transform = `translate(${dx}px,${dy}px)`; tx = dx / R; ty = -dy / R;
  };
  pad.addEventListener('pointerdown', (e) => { if (sid !== null) return; sid = e.pointerId; pad.setPointerCapture(sid); ox = e.clientX; oy = e.clientY; ring.classList.add('on'); input.active = true; ring.style.transform = `translate(${ox}px,${oy}px)`; move(e); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === sid) move(e); });
  const up = (e) => { if (e.pointerId !== sid) return; sid = null; tx = ty = 0; ring.classList.remove('on'); knob.style.transform = ''; };
  pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  const hold = (el, k) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); input[k] = true; el.classList.add('down'); });
    const off = () => { input[k] = false; el.classList.remove('down'); };
    el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
  };
  hold(fire, 'fire');
  // one throttle: top half boosts, bottom half brakes, slide between them
  let th = null; const set = (e) => { const r = thr.getBoundingClientRect(), v = 1 - (e.clientY - r.top) / r.height * 2, up = v > 0, k = Math.max(.25, Math.min(1, Math.abs(v) * 1.5)); input.boost = up; input.brake = !up; input.thr = up ? k : 1; input.brk = up ? 1 : k; input.hard = v < -.72; thr.classList.toggle('up', up); thr.classList.toggle('dn', !up); };
  thr.addEventListener('pointerdown', (e) => { e.preventDefault(); th = e.pointerId; thr.setPointerCapture(th); set(e); }); thr.addEventListener('pointermove', (e) => { if (e.pointerId === th) set(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) thr.addEventListener(n, (e) => { if (e.pointerId !== th) return; th = null; input.boost = input.brake = input.hard = false; input.thr = input.brk = 1; thr.classList.remove('up', 'dn'); });
  // tap for the next target, hold to look at the one you have
  let tm = 0; target.addEventListener('pointerdown', (e) => { e.preventDefault(); target.setPointerCapture(e.pointerId); target.classList.add('down'); clearTimeout(tm); tm = setTimeout(() => { tm = 0; input.watch = true; }, 230); });
  const toff = (e) => { target.classList.remove('down'); if (tm && e.type === 'pointerup') input.next = true; clearTimeout(tm); tm = 0; input.watch = false; }; target.addEventListener('pointerup', toff); target.addEventListener('pointercancel', toff);
  special.addEventListener('pointerdown', (e) => { e.preventDefault(); input.special = true; special.classList.add('down'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) special.addEventListener(n, () => special.classList.remove('down'));
  flare.addEventListener('pointerdown', (e) => { e.preventDefault(); input.flare = true; flare.classList.add('down'); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) flare.addEventListener(n, () => flare.classList.remove('down'));
  missile.addEventListener('pointerdown', (e) => { e.preventDefault(); input.missile = true; missile.classList.add('down'); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) missile.addEventListener(n, () => missile.classList.remove('down'));
  addEventListener('keydown', (e) => { keys.add(e.code); if (e.code === 'KeyM' || e.code === 'KeyE') input.missile = !e.repeat || input.missile; if (e.code === 'KeyR' && !e.repeat) input.special = true; if (e.code === 'KeyG' && !e.repeat) input.flare = true; if (e.code === 'KeyT' && !e.repeat) input.next = true; if (e.code === 'KeyF') input.watch = true; if (e.code === 'Space') input.fire = true; if (e.code.startsWith('Shift')) input.boost = true; if (e.code === 'KeyQ' || e.code === 'ControlLeft') input.brake = true; });
  addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'KeyF') input.watch = false; if (e.code === 'Space') input.fire = false; if (e.code.startsWith('Shift')) input.boost = false; if (e.code === 'KeyQ' || e.code === 'ControlLeft') input.brake = false; });
  addEventListener('blur', releaseAll); addEventListener('contextmenu', (e) => e.preventDefault());
}
export function releaseAll() { keys.clear(); input.fire = input.boost = input.brake = input.missile = input.special = input.flare = input.next = input.watch = input.hard = false; input.thr = input.brk = 1; }
const curve = (v) => Math.sign(v) * Math.pow(Math.abs(v), 1.35);
export function readInput() {
  const k = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
  const x = tx + stick.x + k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), y = ty + stick.y + k('ArrowUp', 'KeyW') - k('ArrowDown', 'KeyS');
  const c = (v) => Math.max(-1, Math.min(1, v));
  input.x = c(curve(c(x)) * settings.sens); input.y = c(curve(c(y)) * settings.sens) * (settings.pull ? -1 : 1);
}
