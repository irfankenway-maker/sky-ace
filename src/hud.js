import * as THREE from 'three';
const v = new THREE.Vector3(), f = new THREE.Vector3(), TAU = Math.PI * 2;
const LIGHT = '#fff3e2', FOE = '#ff4a4a', MARK = '#ffe14d', PALE = '#ffe9dc', TASK = '#ff9548', DARK = '#241a3d', INK = 'rgba(36,26,61,.55)', F16 = '700 16px "Saira Extra Condensed",sans-serif', F19 = '800 19px "Saira Extra Condensed",sans-serif';

export class Hud {
  constructor(cv) { this.cv = cv; this.x = cv.getContext('2d'); this.ox = 20; }
  size(w, h, box) { const d = Math.min(devicePixelRatio || 1, 2), k = d / (devicePixelRatio || 1); this.w = w; this.h = h; this.cv.width = box ? Math.round(box[0] * k) : w * d; this.cv.height = box ? Math.round(box[1] * k) : h * d; this.x.setTransform(d, 0, 0, d, 0, 0); this.ox = Math.max(20, parseFloat(getComputedStyle(document.getElementById('stats')).left) - 92 || 20); }
  clear() { this.x.clearRect(0, 0, this.w, this.h); }
  proj(p, cam) { v.copy(p).project(cam); f.copy(p).applyMatrix4(cam.matrixWorldInverse); return { x: (v.x * .5 + .5) * this.w, y: (-v.y * .5 + .5) * this.h, back: f.z > 0 }; }
  draw(g, cam, dirOf) {
    const c = this.x, { w, h } = this, t = g.t; this.clear(); if (g.dead) return; this.touch = !document.body.classList.contains('pad');   // keep clear of the buttons under the right thumb
    c.lineCap = 'round'; c.textAlign = 'center'; c.font = '700 15px "Saira Extra Condensed",sans-serif';
    const stroke = (col, lw) => { c.strokeStyle = INK; c.lineWidth = lw + 2; c.stroke(); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); };
    // gunsight
    const p = g.p; dirOf(p.yaw, p.pitch, v).multiplyScalar(420).add(p.pos); const s = this.proj(v.clone(), cam); this.sight = s;
    if (!g.result && !s.back) {
      c.beginPath(); c.arc(s.x, s.y, 15, 0, TAU); for (const [a, b] of [[1, 0], [-1, 0], [0, 1]]) { c.moveTo(s.x + a * 15, s.y + b * 15); c.lineTo(s.x + a * 24, s.y + b * 24); } stroke(LIGHT, 2);
      if (g.hitT > 0) { const r = 6 + 9 * (1 - g.hitT / .16); c.beginPath(); for (const a of [-1, 1]) for (const b of [-1, 1]) { c.moveTo(s.x + a * r, s.y + b * r); c.lineTo(s.x + a * (r + 7), s.y + b * (r + 7)); } stroke('#ffd08a', 3); }
      c.beginPath(); c.arc(s.x, s.y, 1.8, 0, TAU); c.fillStyle = LIGHT; c.fill();
    }
    if (!g.result) this.flight(g, cam, dirOf, s, stroke);
    // Every enemy gets a thin pale box, mission targets with an orange pointer. The one you are aiming at is the only one in yellow, then red once locked,
    // with heavy brackets that close in on it, a solid name plate, and an arrow that carries the plate along when it is out of view.
    const tag = (s, x, y, col) => { c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = INK; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); }, T = g.target, hot = g.locked, col = hot ? FOE : MARK;
    const seen = (q) => !q.back && q.x > 10 && q.x < w - 10 && q.y > 8 && q.y < h - 8, tip = (x, y, k, col) => { c.beginPath(); c.moveTo(x - k, y - k * 1.1); c.lineTo(x + k, y - k * 1.1); c.lineTo(x, y); c.closePath(); c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); c.fill(); };
    for (const d of g.drones) {
      if (d === T || !d.must && d.dist > 1900) continue; const q = this.proj(d.pos, cam);
      if (seen(q)) { const r = Math.max(6, Math.min(36, d.T.r * 340 / d.dist)); c.globalAlpha = d.dist > 1300 ? .45 : .7; c.beginPath(); c.rect(q.x - r, q.y - r, r * 2, r * 2); stroke(PALE, 1.1); c.globalAlpha = 1; if (d.must) tip(q.x, q.y - r - 5, 5, TASK); }
      else if (d.must && d.dist < 1700 || d.dist < 600) this.edge(q, d.must ? TASK : PALE, 5);
    }
    if (T) {
      const q = this.proj(T.pos, cam), name = `${T.T.ace && !g.run ? 'Magpie' : T.T.name}  ${(T.dist * 3 / 1000).toFixed(1)} km`, e = (1 - Math.min(1, g.aimT / .32)) ** 3;
      if (seen(q)) {
        const r = Math.max(17, Math.min(52, T.T.r * 420 / T.dist)) + e * 90 + (hot ? Math.sin(t * 14) * 1.5 : 0), k = Math.max(9, r * .5), D = Math.hypot(q.x - s.x, q.y - s.y); c.globalAlpha = 1 - e * .7;
        if (!s.back && !hot && D > r + 60) { const ux = (q.x - s.x) / D, uy = (q.y - s.y) / D; c.save(); c.globalAlpha = .6; c.setLineDash([3, 9]); c.lineDashOffset = -t * 40; c.beginPath(); c.moveTo(s.x + ux * 30, s.y + uy * 30); c.lineTo(q.x - ux * (r + 12), q.y - uy * (r + 12)); stroke(MARK, 2); c.restore(); }
        c.beginPath(); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = q.x + i * r, y = q.y + j * r; c.moveTo(x, y - j * k); c.lineTo(x, y); c.lineTo(x - i * k, y); } stroke(col, 4);
        const up = q.y > h - r - 60, y = up ? q.y - r - 34 : q.y + r + 7; if (!up) tip(q.x, q.y - r - 8 - Math.abs(Math.sin(t * 4)) * 5, 9, col); this.plate(q.x, y, hot ? `Lock  ${name}` : name, col, hot, T.hp / T.max); c.globalAlpha = 1;
      } else { const [x, y] = this.edge(q, col, 15 + Math.sin(t * 7) * 2); this.plate(x, y + 24, name, col, hot, T.hp / T.max); }
      // the seeker slides from the gunsight to the target
      if (g.lock > 0 && !hot && g.msl > 0 && !s.back && !q.back) { const k = g.lock * g.lock * (3 - 2 * g.lock), x = s.x + (q.x - s.x) * k, y = s.y + (q.y - s.y) * k, R = 13; c.beginPath(); c.moveTo(x, y - R); c.lineTo(x + R, y); c.lineTo(x, y + R); c.lineTo(x - R, y); c.closePath(); stroke(MARK, 2.6); }
    }
    if (g.marks?.length && g.sp > 0) for (const d of g.marks) { const q = this.proj(d.pos, cam); if (q.back) continue; c.beginPath(); c.arc(q.x, q.y, 4, 0, TAU); stroke(LIGHT, 1.8); }
    c.font = F16; for (const f of g.allies) { const q = this.proj(f.pos, cam), D = f.pos.distanceTo(p.pos); if (q.back || g.coaching || D > 1300) continue; c.beginPath(); c.moveTo(q.x - 5, q.y - 17); c.lineTo(q.x + 5, q.y - 17); c.lineTo(q.x, q.y - 11); c.closePath(); stroke('#8fc1ff', 1.4); tag(f.name, q.x, q.y - 22, '#a9cdff'); }
    c.textAlign = 'center';
    if (g.inc) { const q = this.proj(g.inc.p, cam); if (Math.sin(t * 22) > -.3) this.edge(q, '#ff2f45', 14); }
    this.radar(g);
  }
  flight(g, cam, dirOf, s, stroke) {
    const c = this.x, p = g.p;
    // horizon and climb bars: drawn from real directions, so they roll and slide with the world
    if (g.view < .3 && Math.abs(p.pitch) < 1.25) for (const deg of g.pro ? [-40, -20, 0, 20, 40] : [0]) {
      const el = deg * Math.PI / 180; if (Math.abs(el - p.pitch) > .42) continue; const W = deg ? .075 : g.inside ? .1 : .2, gap = deg ? .035 : g.inside ? .04 : .075, pt = (o) => { dirOf(p.yaw + o, el, v).multiplyScalar(900).add(cam.position); return this.proj(v.clone(), cam); };
      c.beginPath(); for (const k of [-1, 1]) { const A = pt(k * gap), B = pt(k * W); if (A.back || B.back) continue; c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); } c.globalAlpha = deg ? .45 : .7; stroke(LIGHT, deg ? 1.2 : 1.6); c.globalAlpha = 1;
    }
  }
  // a solid slanted plate, so it reads over fields, sea and sky alike, with the health of the target along its foot
  plate(x, y, text, col, hot, hp) {
    const c = this.x; c.font = F19; const W = c.measureText(text).width / 2 + 10; x = Math.max(W + 8, Math.min((this.touch && y > this.h * .42 ? this.w * .76 : this.w) - W - 8, x)); c.beginPath(); c.moveTo(x - W + 4, y); c.lineTo(x + W + 4, y); c.lineTo(x + W - 4, y + 23); c.lineTo(x - W - 4, y + 23); c.closePath(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); c.fillStyle = col; c.fill();
    c.textAlign = 'center'; c.fillStyle = hot ? '#fff' : DARK; c.fillText(text, x, y + 17.5); if (hp < 1) { c.fillStyle = DARK; c.fillRect(x - W, y + 25, W * 2, 5); c.fillStyle = col; c.fillRect(x - W + 1, y + 26, (W * 2 - 2) * Math.max(0, hp), 3); }
  }
  edge(q, col, s) {
    const c = this.x, cx = this.w / 2, cy = this.h / 2; let dx = q.x - cx, dy = q.y - cy; if (q.back) { dx = -dx; dy = -dy; if (Math.abs(dy) < 40) dy = 40; }
    const a = Math.atan2(dy, dx), x = cx + Math.cos(a) * this.w * (this.touch ? .22 : .27), y = cy + Math.sin(a) * this.h * .36;
    c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(s, 0); c.lineTo(-s * .7, -s); c.lineTo(-s * .2, 0); c.lineTo(-s * .7, s); c.closePath(); c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.fill(); c.restore(); return [x, y];
  }
  radar(g) {
    const c = this.x, R = 37, x = this.ox + R, y = 14 + R, p = g.p; c.save(); c.beginPath(); c.arc(x, y, R, 0, TAU); c.fillStyle = 'rgba(36,26,61,.5)'; c.fill(); c.strokeStyle = 'rgba(255,243,226,.55)'; c.lineWidth = 1.5; c.stroke(); c.clip();
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - 26, y - R); c.lineTo(x + 26, y - R); c.fillStyle = 'rgba(255,243,226,.12)'; c.fill();
    const co = Math.cos(p.yaw), si = Math.sin(p.yaw);
    const put = (o, r, col) => { const dx = o.x - p.pos.x, dz = o.z - p.pos.z; let a = (dx * co - dz * si) / 1200 * R, b = (dx * si + dz * co) / 1200 * R; const l = Math.hypot(a, b), m = R - 4; if (l > m) { a *= m / l; b *= m / l; } c.beginPath(); c.arc(x + a, y + b, r, 0, TAU); c.fillStyle = col; c.fill(); };
    for (const d of g.drones) if (d !== g.target) put(d.pos, d.T.big || d.T.site || d.T.part ? 3.6 : 2.6, d.must ? TASK : PALE); if (g.target) { put(g.target.pos, 6.5, DARK); put(g.target.pos, 5, g.locked ? FOE : MARK); } for (const f of g.allies) put(f.pos, 2.4, '#7db4ff'); if (g.inc) put(g.inc.p, 3, '#ff2f45');
    c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 4, y + 4); c.lineTo(x - 4, y + 4); c.closePath(); c.fillStyle = LIGHT; c.fill(); c.restore();
  }
}
