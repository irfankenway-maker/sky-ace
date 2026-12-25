import * as THREE from 'three';
import { heightAt } from './world.js';
const v = new THREE.Vector3(), f = new THREE.Vector3(), TAU = Math.PI * 2;
const LIGHT = '#fff3e2', FOE = '#ff4a4a', MARK = '#ffe14d', PALE = '#ffe9dc', TASK = '#ff9548', DARK = '#241a3d', INK = 'rgba(36,26,61,.55)', F19 = '800 19px "Saira Extra Condensed",sans-serif';

export class Hud {
  constructor(cv) { this.cv = cv; this.x = cv.getContext('2d'); }
  size(w, h, box) { const d = Math.min(devicePixelRatio || 1, 2), k = d / (devicePixelRatio || 1); this.w = w; this.h = h; this.cv.width = box ? Math.round(box[0] * k) : w * d; this.cv.height = box ? Math.round(box[1] * k) : h * d; this.x.setTransform(d, 0, 0, d, 0, 0); this.box = null; }
  ground(x, z) { return Math.max(0, heightAt(x, z)); }
  clear() { this.x.clearRect(0, 0, this.w, this.h); }
  proj(p, cam) { v.copy(p).project(cam); f.copy(p).applyMatrix4(cam.matrixWorldInverse); return { x: (v.x * .5 + .5) * this.w, y: (-v.y * .5 + .5) * this.h, back: f.z > 0 }; }
  draw(g, cam, dirOf, dt = 1 / 60) {
    this.dt = dt;
    const c = this.x, { w, h } = this, t = g.t; this.clear(); if (g.dead) return; this.touch = !document.body.classList.contains('pad');   // keep clear of the buttons under the right thumb
    c.lineCap = 'round'; c.textAlign = 'center'; c.font = '700 15px "Saira Extra Condensed",sans-serif';
    const stroke = (col, lw) => { c.strokeStyle = INK; c.lineWidth = lw + 2; c.stroke(); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); };
    // gunsight
    const p = g.p; dirOf(p.yaw, p.pitch, v).multiplyScalar(420).add(p.pos); const s = this.proj(v.clone(), cam); this.sight = s;
    if (!g.result && !s.back) {
      c.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(s.x + a * 5, s.y + b * 5); c.lineTo(s.x + a * 10, s.y + b * 10); } stroke(LIGHT, 1.6);
      if (g.hitT > 0) { const r = 5 + 6 * (1 - g.hitT / .16); c.beginPath(); for (const a of [-1, 1]) for (const b of [-1, 1]) { c.moveTo(s.x + a * r, s.y + b * r); c.lineTo(s.x + a * (r + 5), s.y + b * (r + 5)); } stroke('#ffd08a', 2.2); }
      c.beginPath(); c.arc(s.x, s.y, 1.3, 0, TAU); c.fillStyle = g.aimed ? FOE : LIGHT; c.fill(); if (g.aimed) { c.beginPath(); c.arc(s.x, s.y, 14, 0, TAU); stroke(FOE, 2); }   // the railgun is on someone
    }
    if (!g.result && g.pro) this.flight(g, cam, dirOf, s, stroke);
    // Every enemy gets a thin pale box, mission targets with an orange pointer. The one you are aiming at is the only one in yellow, then red once locked,
    // with heavy brackets that close in on it, a solid name plate, and an arrow that carries the plate along when it is out of view.
    const T = g.target, hot = g.locked, col = hot ? FOE : MARK;
    const seen = (q) => !q.back && q.x > 10 && q.x < w - 10 && q.y > 8 && q.y < h - 8, tip = (x, y, k, col) => { c.beginPath(); c.moveTo(x - k, y - k * 1.1); c.lineTo(x + k, y - k * 1.1); c.lineTo(x, y); c.closePath(); c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); c.fill(); };
    for (const d of g.drones) {
      if (d === T || !d.must && d.dist > 2500) continue; const q = this.proj(d.pos, cam);
      if (seen(q)) { const r = Math.max(6, Math.min(36, d.T.r * 340 / d.dist)); c.globalAlpha = d.dist > 1700 ? .45 : .7; c.beginPath(); c.rect(q.x - r, q.y - r, r * 2, r * 2); stroke(PALE, 1.1); c.globalAlpha = 1; if (d.must) tip(q.x, q.y - r - 5, 5, TASK); }
      else if (d.must && d.dist < 2400 || d.dist < 600) this.edge(q, d.must ? TASK : PALE, 5);
    }
    if (T) {
      const q = this.proj(T.pos, cam), name = `${T.T.ace && !g.run ? 'Magpie' : T.T.name}  ${(T.dist * 3 / 1000).toFixed(1)} km`, e = (1 - Math.min(1, g.aimT / .32)) ** 3;
      if (seen(q)) {
        const r = Math.max(14, Math.min(44, T.T.r * 380 / T.dist)) + e * 90 + (hot ? Math.sin(t * 14) * 1.5 : 0), k = Math.max(7, r * .45); c.globalAlpha = 1 - e * .7;
        c.beginPath(); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = q.x + i * r, y = q.y + j * r; c.moveTo(x, y - j * k); c.lineTo(x, y); c.lineTo(x - i * k, y); } stroke(col, 3);
        const up = q.y > h - r - 60, y = up ? q.y - r - 34 : q.y + r + 7; if (!up) tip(q.x, q.y - r - 8 - Math.abs(Math.sin(t * 4)) * 5, 9, col); this.plate(q.x, y, hot ? `Lock  ${name}` : name, col, hot, T.hp / T.max); c.globalAlpha = 1;
      } else { const [x, y] = this.edge(q, col, 15 + Math.sin(t * 7) * 2); this.plate(x, y + 24, name, col, hot, T.hp / T.max); }
      // the seeker slides from the gunsight to the target
      if (g.lock > 0 && !hot && g.msl > 0 && !s.back && !q.back) { const k = g.lock * g.lock * (3 - 2 * g.lock), x = s.x + (q.x - s.x) * k, y = s.y + (q.y - s.y) * k, R = 9; c.beginPath(); c.moveTo(x, y - R); c.lineTo(x + R, y); c.lineTo(x, y + R); c.lineTo(x - R, y); c.closePath(); stroke(MARK, 2); }
    }
    // special weapon locks: a small ring fills up on each target, one after the other, and gets a pip in the middle when that shot is ready to go
    if (!g.result) for (const d of g.seek || []) { const q = this.proj(d.pos, cam); if (q.back) continue; const k = d.sl || 0, on = k >= 1; c.beginPath(); c.arc(q.x, q.y, 7, -TAU / 4, -TAU / 4 + TAU * Math.max(.04, k)); stroke(on ? FOE : LIGHT, 2); if (on) { c.beginPath(); c.arc(q.x, q.y, 2.2, 0, TAU); c.fillStyle = FOE; c.fill(); } }
    // a missile that you steer: keep its target inside the circle until it hits
    if (g.guide && !g.result && !s.back) { const R = Math.tan(g.guide.W.hold) / Math.tan(cam.fov * Math.PI / 360) * h / 2, bad = g.guide.blind; c.setLineDash(bad ? [9, 9] : []); c.globalAlpha = bad ? .5 + .4 * Math.sin(t * 16) : .6; c.beginPath(); c.arc(s.x, s.y, R, 0, TAU); stroke(bad ? FOE : MARK, bad ? 2.4 : 1.5); c.setLineDash([]); c.globalAlpha = 1; }
    // free-falling bombs: a ring lies on the ground where the next one would land
    const I = g.impact; if (I?.R && !g.result) { const col = I.n ? FOE : LIGHT; c.beginPath(); let pen = false; for (let i = 0; i <= 28; i++) { const an = i / 28 * TAU, x = I.p.x + Math.cos(an) * I.R, z = I.p.z + Math.sin(an) * I.R, q = this.proj(v.set(x, Math.max(I.p.y - 30, this.ground(x, z)) + 4, z).clone(), cam); if (q.back) { pen = false; continue; } if (pen) c.lineTo(q.x, q.y); else c.moveTo(q.x, q.y); pen = true; } c.globalAlpha = I.n ? .95 : .6; stroke(col, I.n ? 2.6 : 1.6); c.globalAlpha = 1; const q = this.proj(I.p, cam); if (!q.back) { c.beginPath(); c.moveTo(q.x - 6, q.y); c.lineTo(q.x + 6, q.y); c.moveTo(q.x, q.y - 4); c.lineTo(q.x, q.y + 4); stroke(col, 2); } }
    for (const f of g.allies) { const q = this.proj(f.pos, cam), D = f.pos.distanceTo(p.pos); if (q.back || g.coaching || D > 1300) continue; c.beginPath(); c.moveTo(q.x - 5, q.y - 17); c.lineTo(q.x + 5, q.y - 17); c.lineTo(q.x, q.y - 11); c.closePath(); stroke('#8fc1ff', 1.4); }
    c.textAlign = 'center'; const BLUE = '#8fc1ff', km = (o) => `${(o.distanceTo(p.pos) * 3 / 1000).toFixed(1)} km`;
    if (g.friend?.hp > 0) { const F = g.friend, q = this.proj(F.pos, cam), hit = F.hurt > 0 || g.drones.some((d) => d.prey && d.pos.distanceTo(F.pos) < 420), col = hit && Math.sin(t * 9) > 0 ? '#fff3e2' : BLUE; if (seen(q)) { const D = F.pos.distanceTo(p.pos), r = Math.max(12, Math.min(60, 9000 / D)); this.plate(q.x, q.y - r - 34, `Transport  ${km(F.pos)}`, col, false, F.hp / F.max); } else { const [x, y] = this.edge(q, col, 11); this.plate(x, y + 18, 'Transport', col, false, F.hp / F.max); } }
    if (g.inc) { const q = this.proj(g.inc.p, cam); if (Math.sin(t * 22) > -.3) this.edge(q, '#ff2f45', 14); }
    this.radar(g);
  }
  flight(g, cam, dirOf, s, stroke) {
    const c = this.x, p = g.p;
    // horizon and climb bars: drawn from real directions, so they roll and slide with the world
    if (g.view < .3 && Math.abs(p.pitch) < 1.25) for (const deg of [-40, -20, 0, 20, 40]) {
      const el = deg * Math.PI / 180; if (Math.abs(el - p.pitch) > .42) continue; const W = deg ? .075 : g.inside ? .1 : .2, gap = deg ? .035 : g.inside ? .04 : .075, pt = (o) => { dirOf(p.yaw + o, el, v).multiplyScalar(900).add(cam.position); return this.proj(v.clone(), cam); };
      c.beginPath(); for (const k of [-1, 1]) { const A = pt(k * gap), B = pt(k * W); if (A.back || B.back) continue; c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); } c.globalAlpha = deg ? .45 : .7; stroke(LIGHT, deg ? 1.2 : 1.6); c.globalAlpha = 1;
    }
  }
  // a solid slanted plate, so it reads over fields, sea and sky alike, with the health of the target along its foot
  plate(x, y, text, col, hot, hp) {
    const c = this.x; c.font = F19; const W = c.measureText(text).width / 2 + 10; const m = this.box, low = !this.touch && y + 34 > this.h - 146, by = m && y + 34 > m.y && y < m.y + m.s, side = this.touch && y > this.h * .3 ? 190 : low ? 236 : 0; x = Math.max((by ? m.x + m.s : 0) + W + 8, Math.min(this.w - side - W - 8, x)); c.beginPath(); c.moveTo(x - W + 4, y); c.lineTo(x + W + 4, y); c.lineTo(x + W - 4, y + 23); c.lineTo(x - W - 4, y + 23); c.closePath(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); c.fillStyle = col; c.fill();
    c.textAlign = 'center'; c.fillStyle = hot ? '#fff' : DARK; c.fillText(text, x, y + 17.5); if (hp < 1) { c.fillStyle = DARK; c.fillRect(x - W, y + 25, W * 2, 5); c.fillStyle = col; c.fillRect(x - W + 1, y + 26, (W * 2 - 2) * Math.max(0, hp), 3); }
  }
  edge(q, col, s) {
    const c = this.x, cx = this.w / 2, cy = this.h / 2; let dx = q.x - cx, dy = q.y - cy; if (q.back) { dx = -dx; dy = -dy; if (Math.abs(dy) < 40) dy = 40; }
    const a = Math.atan2(dy, dx), x = cx + Math.cos(a) * this.w * (this.touch ? .22 : .27), y = cy + Math.sin(a) * this.h * .36;
    c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(s, 0); c.lineTo(-s * .7, -s); c.lineTo(-s * .2, 0); c.lineTo(-s * .7, s); c.closePath(); c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.fill(); c.restore(); return [x, y];
  }
  // The map box is laid out in CSS, so each layout decides where it goes. Measured again only when the layout changes.
  place() { const key = document.body.className + this.w + 'x' + this.h; if (key === this.key && this.box) return this.box; const r = document.getElementById('mapBox').getBoundingClientRect(); if (!r.width) return null; this.key = key; return (this.box = { x: r.left, y: r.top, s: r.width }); }
  // Your jet sits below the middle and always flies up. Aircraft are arrows that point where they fly, ground targets are squares, missiles are darts with a tail.
  radar(g) {
    const m = this.place(); if (!m) return; const c = this.x, S = m.s, u = Math.max(1, S / 118), p = g.p, ox = m.x + S / 2, oy = m.y + S * .62, z = this.zoom = (this.zoom || 1000) + (Math.max(1000, Math.min(2200, (g.target?.dist || 0) * 1.2)) - (this.zoom || 1000)) * (1 - Math.exp(-1.83 * this.dt)), K = S * .62 / z, hot = !!g.inc, blink = Math.sin(g.t * 16) > -.2;
    c.save(); c.beginPath(); c.roundRect(m.x, m.y, S, S, 5); c.fillStyle = this.touch ? 'rgba(30,22,54,.56)' : 'rgba(30,22,54,.7)'; c.fill(); c.strokeStyle = hot && blink ? FOE : 'rgba(255,243,226,.5)'; c.lineWidth = hot ? 2.5 : 1.5; c.stroke(); c.clip();
    const co = Math.cos(p.yaw), si = Math.sin(p.yaw), at = (x, z) => { const dx = x - p.pos.x, dz = z - p.pos.z; return [(dx * co - dz * si) * K, (dx * si + dz * co) * K]; }, turn = (v) => Math.atan2(v.x * co - v.z * si, -(v.x * si + v.z * co));
    // a grid that slides and turns with the world
    c.strokeStyle = 'rgba(255,243,226,.1)'; c.lineWidth = 1; c.beginPath(); const G = 400, L = 2000, gx = Math.round(p.pos.x / G) * G, gz = Math.round(p.pos.z / G) * G; for (let i = -4; i <= 4; i++) for (const [x0, z0, x1, z1] of [[gx + i * G, gz - L, gx + i * G, gz + L], [gx - L, gz + i * G, gx + L, gz + i * G]]) { const a = at(x0, z0), b = at(x1, z1); c.moveTo(ox + a[0], oy + a[1]); c.lineTo(ox + b[0], oy + b[1]); } c.stroke();
    c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox - S * .4, m.y); c.lineTo(ox + S * .4, m.y); c.closePath(); c.fillStyle = 'rgba(255,243,226,.06)'; c.fill();
    const pin = 6 * u, put = (o) => { const [a, b] = at(o.x, o.z), x = ox + a, y = oy + b, X = Math.max(m.x + pin, Math.min(m.x + S - pin, x)), Y = Math.max(m.y + pin, Math.min(m.y + S - pin, y)); return [X, Y, X !== x || Y !== y ? .72 : 1]; };
    const arrow = (x, y, a, r, col, rim) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, -r * 1.25); c.lineTo(r * .92, r); c.lineTo(0, r * .5); c.lineTo(-r * .92, r); c.closePath(); if (rim) { c.lineJoin = 'round'; c.strokeStyle = rim; c.lineWidth = 3.5; c.stroke(); } c.fillStyle = col; c.fill(); c.restore(); };
    const square = (x, y, r, col, rim) => { if (rim) { c.fillStyle = rim; c.fillRect(x - r - 2, y - r - 2, r * 2 + 4, r * 2 + 4); } c.fillStyle = col; c.fillRect(x - r, y - r, r * 2, r * 2); };
    const foe = (d, col, k, rim) => { const [x, y, e] = put(d.pos); if (d.T.site || d.T.part) square(x, y, 3.3 * u * k * e, col, rim); else arrow(x, y, turn(d.vel.lengthSq() > 25 ? d.vel : { x: -Math.sin(d.yaw), z: -Math.cos(d.yaw) }), (d.T.big ? 6.6 : 4.8) * u * k * e, col, rim); };
    for (const f of g.allies) { const [x, y, e] = put(f.pos); arrow(x, y, turn(f.vel), 4 * u * e, '#7db4ff'); }
    if (g.G?.home) { const [x, y] = put(g.G.home); c.strokeStyle = '#7db4ff'; c.lineWidth = 2 * u; c.beginPath(); c.arc(x, y, 4.5 * u, 0, TAU); c.stroke(); }
    if (g.friend?.hp > 0) { const [x, y] = put(g.friend.pos); arrow(x, y, turn(g.friend.vel), 7 * u, '#7db4ff', LIGHT); }
    for (const d of g.drones) if (d !== g.target) foe(d, d.must ? TASK : PALE, 1); if (g.target) foe(g.target, g.locked ? FOE : MARK, 1.25, DARK);
    for (const q of g.missiles) { if (!q.on) continue; const [a, b] = at(q.p.x, q.p.z), x = ox + a, y = oy + b; if (x < m.x || x > m.x + S || y < m.y || y > m.y + S) { if (!q.foe || q.lost) continue; } const bad = q.foe && !q.lost, [X, Y] = put(q.p), A = turn(q.v), l = (q.foe ? 11 : 8) * u, col = bad ? (blink ? '#ff2f45' : '#ffd0c8') : q.foe ? '#b98a93' : q.who === 'ally' ? '#a9cdff' : '#fff'; c.save(); c.translate(X, Y); c.rotate(A); c.strokeStyle = col; c.globalAlpha = .55; c.lineWidth = 1.4 * u; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, l); c.stroke(); c.globalAlpha = 1; c.beginPath(); c.moveTo(0, -4 * u); c.lineTo(2 * u, 1.5 * u); c.lineTo(-2 * u, 1.5 * u); c.closePath(); c.fillStyle = col; c.fill(); c.restore(); }
    arrow(ox, oy, 0, 5.6 * u, LIGHT, DARK); c.restore();
  }
}
