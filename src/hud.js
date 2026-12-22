import * as THREE from 'three';
const v = new THREE.Vector3(), f = new THREE.Vector3(), TAU = Math.PI * 2;
const LIGHT = '#fff3e2', FOE = '#ff4a4a', GREEN = '#a4ffb0', INK = 'rgba(36,26,61,.55)', F16 = '700 16px "Saira Extra Condensed",sans-serif', F13 = '700 13px "Saira Extra Condensed",sans-serif';

export class Hud {
  constructor(cv) { this.cv = cv; this.x = cv.getContext('2d'); this.ox = 20; }
  size(w, h, box) { const d = Math.min(devicePixelRatio || 1, 2), k = d / (devicePixelRatio || 1); this.w = w; this.h = h; this.cv.width = box ? Math.round(box[0] * k) : w * d; this.cv.height = box ? Math.round(box[1] * k) : h * d; this.x.setTransform(d, 0, 0, d, 0, 0); this.ox = Math.max(20, parseFloat(getComputedStyle(document.getElementById('stats')).left) - 92 || 20); }
  clear() { this.x.clearRect(0, 0, this.w, this.h); }
  proj(p, cam) { v.copy(p).project(cam); f.copy(p).applyMatrix4(cam.matrixWorldInverse); return { x: (v.x * .5 + .5) * this.w, y: (-v.y * .5 + .5) * this.h, back: f.z > 0 }; }
  draw(g, cam, dirOf) {
    const c = this.x, { w, h } = this, t = g.t; this.clear(); if (g.dead) return;
    c.lineCap = 'round'; c.textAlign = 'center'; c.font = '700 15px "Saira Extra Condensed",sans-serif';
    const stroke = (col, lw) => { c.strokeStyle = INK; c.lineWidth = lw + 2; c.stroke(); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); };
    // gunsight
    const p = g.p; dirOf(p.yaw, p.pitch, v).multiplyScalar(420).add(p.pos); const s = this.proj(v.clone(), cam); this.sight = s;
    if (!g.result) {
      c.beginPath(); c.arc(s.x, s.y, 15, 0, TAU); for (const [a, b] of [[1, 0], [-1, 0], [0, 1]]) { c.moveTo(s.x + a * 15, s.y + b * 15); c.lineTo(s.x + a * 24, s.y + b * 24); } stroke(LIGHT, 2);
      if (g.hitT > 0) { const r = 6 + 9 * (1 - g.hitT / .16); c.beginPath(); for (const a of [-1, 1]) for (const b of [-1, 1]) { c.moveTo(s.x + a * r, s.y + b * r); c.lineTo(s.x + a * (r + 7), s.y + b * (r + 7)); } stroke('#ffd08a', 3); }
      c.beginPath(); c.arc(s.x, s.y, 1.8, 0, TAU); c.fillStyle = LIGHT; c.fill();
    }
    if (!g.result) this.flight(g, cam, dirOf, s, stroke);
    // every enemy gets a box with its name and distance; mission targets are tagged
    const tag = (s, x, y, col, al = 'center') => { c.textAlign = al; c.lineWidth = 3; c.strokeStyle = INK; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); }, far = (m) => `${(m * 3 / 1000).toFixed(1)} km`;
    const list = [...g.drones].sort((x, y) => y.dist - x.dist); let named = 0;
    for (const d of list) {
      const tgt = d === g.target, q = this.proj(d.pos, cam), on = !q.back && q.x > 10 && q.x < w - 10 && q.y > 8 && q.y < h - 8; if (!d.must && !tgt && d.dist > 1900) continue;
      if (on) {
        const r = Math.max(tgt ? 11 : 7, Math.min(42, d.T.r * 400 / d.dist)), hot = tgt && g.locked, col = hot ? FOE : GREEN; c.globalAlpha = tgt ? 1 : d.dist > 1300 ? .55 : .85;
        c.beginPath(); c.rect(q.x - r, q.y - r, r * 2, r * 2); if (d.T.site && !tgt) { c.moveTo(q.x - r, q.y + r + 3); c.lineTo(q.x + r, q.y + r + 3); } stroke(col, tgt ? 2.4 : 1.3);
        if (tgt) { c.beginPath(); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = q.x + i * (r + 6), y = q.y + j * (r + 6), k = 7; c.moveTo(x, y - j * k); c.lineTo(x, y); c.lineTo(x - i * k, y); } stroke(col, 2.4); }
        if (tgt || d.dist < 900 && named++ < 5) { c.font = tgt ? F16 : F13; tag(d.T.ace && !g.run ? 'Magpie' : d.T.name, q.x + r + 10, q.y - r + 8, col, 'left'); tag(far(d.dist), q.x + r + 10, q.y - r + 8 + (tgt ? 16 : 13), col, 'left'); }
        if (d.must) { c.font = F13; const y = q.y - r - (tgt ? 13 : 7); c.fillStyle = FOE; c.fillRect(q.x - 14, y - 11, 28, 14); c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText('TGT', q.x, y); }
        if (tgt && d.hp < d.max) { c.fillStyle = INK; c.fillRect(q.x - 20, q.y + r + 10, 40, 5); c.fillStyle = col; c.fillRect(q.x - 20, q.y + r + 10, 40 * d.hp / d.max, 5); }
        c.globalAlpha = 1;
      } else if (tgt || d.must && d.dist < 1700 || d.dist < 600) this.edge(q, tgt ? GREEN : d.must ? FOE : '#ffb0a0', tgt ? 10 : d.must ? 7 : 5);
    }
    // the seeker slides from the gunsight to the target, then turns red
    const T = g.target; if (T && g.lock > 0 && g.msl > 0) { const q = this.proj(T.pos, cam); if (!q.back) { const k = g.lock * g.lock * (3 - 2 * g.lock), x = s.x + (q.x - s.x) * k, y = s.y + (q.y - s.y) * k, R = g.locked ? 13 + Math.sin(t * 16) * 1.5 : 13; c.beginPath(); c.moveTo(x, y - R); c.lineTo(x + R, y); c.lineTo(x, y + R); c.lineTo(x - R, y); c.closePath(); stroke(g.locked ? FOE : GREEN, 2.6); if (g.locked) { c.font = F16; tag('Lock', x, y + Math.max(R, T.T.r * 400 / T.dist) + 30, FOE); } } }
    if (g.marks?.length && g.sp > 0) for (const d of g.marks) { const q = this.proj(d.pos, cam); if (q.back) continue; c.beginPath(); c.arc(q.x, q.y, 5, 0, TAU); stroke('#ffd08a', 2); }
    c.font = F16; for (const f of g.allies) { const q = this.proj(f.pos, cam), D = f.pos.distanceTo(p.pos); if (q.back || g.coaching || D > 1300) continue; c.beginPath(); c.moveTo(q.x - 5, q.y - 17); c.lineTo(q.x + 5, q.y - 17); c.lineTo(q.x, q.y - 11); c.closePath(); stroke('#8fc1ff', 1.4); tag(f.name, q.x, q.y - 22, '#a9cdff'); }
    c.textAlign = 'center';
    if (g.inc) { const q = this.proj(g.inc.p, cam); if (Math.sin(t * 22) > -.3) this.edge(q, '#ff2f45', 14); }
    this.radar(g);
  }
  flight(g, cam, dirOf, s, stroke) {
    const c = this.x, p = g.p, w = this.w;
    // horizon and climb bars: drawn from real directions, so they roll and slide with the world
    if (g.view < .3 && Math.abs(p.pitch) < 1.25) for (const deg of g.pro ? [-40, -20, 0, 20, 40] : [0]) {
      const el = deg * Math.PI / 180; if (Math.abs(el - p.pitch) > .42) continue; const W = deg ? .075 : .2, gap = deg ? .035 : .075, pt = (o) => { dirOf(p.yaw + o, el, v).multiplyScalar(900).add(cam.position); return this.proj(v.clone(), cam); };
      c.beginPath(); for (const k of [-1, 1]) { const A = pt(k * gap), B = pt(k * W); if (A.back || B.back) continue; c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); } c.globalAlpha = deg ? .45 : .7; stroke(LIGHT, deg ? 1.2 : 1.6); c.globalAlpha = 1;
    }
    const cx = w / 2, y = this.h * .47, off = Math.min(150, w * .19); c.font = '700 21px "Saira Extra Condensed",sans-serif'; c.lineWidth = 3; c.strokeStyle = INK;
    const txt = (t, x, yy, al, col) => { c.textAlign = al; c.strokeText(t, x, yy); c.fillStyle = col; c.fillText(t, x, yy); };
    txt(`${Math.round(p.speed * 6)}`, cx - off, y, 'right', g.stalled ? '#ff4a4a' : LIGHT); txt(`${Math.round(p.pos.y * 6 / 10) * 10}`, cx + off, y, 'left', g.pull ? '#ff4a4a' : LIGHT);
    c.font = '600 13px "Saira Extra Condensed",sans-serif'; txt('Speed', cx - off, y + 15, 'right', LIGHT); txt('Height', cx + off, y + 15, 'left', LIGHT); if (g.g > 3) txt(`${g.g.toFixed(1)} G`, cx - off, y + 32, 'right', LIGHT);
    c.textAlign = 'center'; c.font = '700 15px "Saira Extra Condensed",sans-serif';
  }
  edge(q, col, s) {
    const c = this.x, cx = this.w / 2, cy = this.h / 2; let dx = q.x - cx, dy = q.y - cy; if (q.back) { dx = -dx; dy = -dy; if (Math.abs(dy) < 40) dy = 40; }
    const a = Math.atan2(dy, dx), x = cx + Math.cos(a) * this.w * .27, y = cy + Math.sin(a) * this.h * .36;
    c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(s, 0); c.lineTo(-s * .7, -s); c.lineTo(-s * .2, 0); c.lineTo(-s * .7, s); c.closePath(); c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.fill(); c.restore();
  }
  radar(g) {
    const c = this.x, R = 37, x = this.ox + R, y = 14 + R, p = g.p; c.save(); c.beginPath(); c.arc(x, y, R, 0, TAU); c.fillStyle = 'rgba(36,26,61,.5)'; c.fill(); c.strokeStyle = 'rgba(255,243,226,.55)'; c.lineWidth = 1.5; c.stroke(); c.clip();
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - 26, y - R); c.lineTo(x + 26, y - R); c.fillStyle = 'rgba(255,243,226,.12)'; c.fill();
    const co = Math.cos(p.yaw), si = Math.sin(p.yaw);
    const put = (o, r, col) => { const dx = o.x - p.pos.x, dz = o.z - p.pos.z; let a = (dx * co - dz * si) / 1200 * R, b = (dx * si + dz * co) / 1200 * R; const l = Math.hypot(a, b), m = R - 4; if (l > m) { a *= m / l; b *= m / l; } c.beginPath(); c.arc(x + a, y + b, r, 0, TAU); c.fillStyle = col; c.fill(); };
    for (const d of g.drones) put(d.pos, d.T.big || d.T.site || d.T.part ? 3.8 : 2.8, d === g.target ? GREEN : d.must ? FOE : '#ffb0a0'); for (const f of g.allies) put(f.pos, 2.4, '#7db4ff'); if (g.inc) put(g.inc.p, 3, '#ff2f45');
    c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 4, y + 4); c.lineTo(x - 4, y + 4); c.closePath(); c.fillStyle = LIGHT; c.fill(); c.restore();
  }
}
