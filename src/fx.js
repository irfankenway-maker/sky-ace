import * as THREE from 'three';
import { glowTexture } from './models.js';

const MAXP = 1400, RIB = 26, SEG = 44, TRC = 160, DEB = 90;
const q = new THREE.Quaternion(), M = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler(), Z = new THREE.Vector3(0, 0, 1);

export class FX {
  constructor(scene) {
    // ---- billboards: smoke (alpha) and fire (additive) share one draw call through premultiplied blending
    const g = new THREE.InstancedBufferGeometry(); g.index = new THREE.PlaneGeometry(1, 1).index; g.setAttribute('position', new THREE.PlaneGeometry(1, 1).attributes.position);
    this.pp = new Float32Array(MAXP * 4); this.pc = new Float32Array(MAXP * 4); this.pm = new Float32Array(MAXP * 2);
    const add = (n, a, k) => { const t = new THREE.InstancedBufferAttribute(a, k); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, t); return t; };
    this.aP = add('iP', this.pp, 4); this.aC = add('iC', this.pc, 4); this.aM = add('iM', this.pm, 2);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 iP, iC; attribute vec2 iM; varying vec2 vU; varying vec4 vC; varying float vA; varying float vS;
        void main(){ float c=cos(iM.x), s=sin(iM.x); vU = position.xy*2.0; vec2 r = mat2(c,s,-s,c)*position.xy; vC=iC; vA=iM.y; vS=iM.x;
          vec4 p = viewMatrix*vec4(iP.xyz,1.0); p.xy += r*iP.w; vC.a *= smoothstep(4.0, 26.0, -p.z); gl_Position = projectionMatrix*p; }`,
      fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vA; varying float vS;
        void main(){ float a = atan(vU.y,vU.x); float r = length(vU) * (1.0 + 0.11*sin(a*3.0+vS*9.0) + 0.07*sin(a*5.0-vS*5.0));
          float k = 1.0 - smoothstep(mix(0.45,0.0,vA), 0.88, r); k *= vC.a; if(k<0.004) discard;
          vec3 c = vC.rgb * (vA > 0.5 ? 1.0 : 0.82 + 0.32*vU.y*0.6);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb*k, k*(1.0-vA)); }`,
    });
    const pm = new THREE.Mesh(g, mat); pm.frustumCulled = false; pm.renderOrder = 5; scene.add(pm); this.pg = g;
    this.parts = []; this.free = [];

    // ---- ribbons
    this.rib = Array.from({ length: RIB }, () => ({ on: false, dying: 0, pts: [], w: 1, col: new THREE.Color(), a: 1 }));
    const rg = new THREE.BufferGeometry(); this.rp = new Float32Array(RIB * SEG * 6); this.rc = new Float32Array(RIB * SEG * 8);
    rg.setAttribute('position', new THREE.BufferAttribute(this.rp, 3).setUsage(THREE.DynamicDrawUsage)); rg.setAttribute('color', new THREE.BufferAttribute(this.rc, 4).setUsage(THREE.DynamicDrawUsage));
    const idx = []; for (let r = 0; r < RIB; r++) for (let i = 0; i < SEG - 1; i++) { const o = (r * SEG + i) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    rg.setIndex(idx); this.rg = rg;
    const rm = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); rm.frustumCulled = false; rm.renderOrder = 4; scene.add(rm);

    // ---- tracers
    this.tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(.34, .1, 1, 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ fog: false }), TRC);
    this.tr.frustumCulled = false; this.tr.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(this.tr);
    // ---- debris
    this.db = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1.7, 0), new THREE.MeshLambertMaterial({ color: '#574b66', flatShading: true, emissive: '#a03a20', emissiveIntensity: .35 }), DEB);
    this.db.frustumCulled = false; this.db.count = 0; scene.add(this.db); this.debris = [];
    // ---- shock rings
    this.rings = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 40), new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; scene.add(m); return { m, t: 9 }; });
  }
  p(x, y, z, vx, vy, vz, life, s0, s1, col, a, add = 0) {
    if (this.parts.length >= MAXP) return;
    this.parts.push({ x, y, z, vx, vy, vz, t: 0, life, s0, s1, r: col[0], g: col[1], b: col[2], a, add, rot: Math.random() * 6.28, vr: (Math.random() - .5) * 1.6 });
  }
  smoke(pos, size = 4, life = 1.6, tone = 0) {
    const c = tone === 0 ? [.78, .58, .56] : tone === 1 ? [.10, .07, .10] : [1, .82, .70];
    this.p(pos.x, pos.y, pos.z, (Math.random() - .5) * 5, 3 + Math.random() * 4, (Math.random() - .5) * 5, life, size * .5, size * 2.6, c, tone === 1 ? .55 : .5);
  }
  spark(pos, n = 5, col = [1, .6, .2]) { for (let i = 0; i < n; i++) this.p(pos.x, pos.y, pos.z, (Math.random() - .5) * 90, (Math.random() - .5) * 90, (Math.random() - .5) * 90, .25 + Math.random() * .2, 3.4, .4, col, 1, 1); }
  boom(pos, k = 1) {
    const R = () => Math.random() - .5;
    this.p(pos.x, pos.y, pos.z, 0, 0, 0, .28, 50 * k, 90 * k, [1, .82, .5], 1, 1);
    for (let i = 0; i < 14 * k; i++) this.p(pos.x + R() * 9 * k, pos.y + R() * 9 * k, pos.z + R() * 9 * k, R() * 60 * k, R() * 60 * k, R() * 60 * k, .5 + Math.random() * .45, 13 * k, 26 * k, i % 3 ? [1, .34, .06] : [1, .72, .25], .95, 1);
    for (let i = 0; i < 12 * k; i++) this.p(pos.x + R() * 12 * k, pos.y + R() * 12 * k, pos.z + R() * 12 * k, R() * 34, 8 + R() * 30, R() * 34, 1.5 + Math.random() * 1.4, 12 * k, 44 * k, [.16, .09, .13], .62);
    for (let i = 0; i < 12 * k && this.debris.length < DEB; i++) this.debris.push({ p: pos.clone(), v: new THREE.Vector3(R() * 150, R() * 120 + 30, R() * 150), r: Math.random() * 6, w: R() * 14, t: 0, s: .6 + Math.random() * 1.1 });
    const r = this.rings.reduce((a, b) => (a.t > b.t ? a : b)); r.t = 0; r.k = k; r.m.position.copy(pos);
  }
  ribbon(hex, w, a) { const r = this.rib.find((x) => !x.on && !x.pts.length); if (!r) return null; r.on = true; r.col.set(hex); r.w = w; r.a = a; r.tick = 0; return r; }
  feed(r, pos, dt, a = 1) { if (!r) return; r.tick -= dt; r.head = r.head || new THREE.Vector3(); r.head.copy(pos); r.ha = a; if (r.tick <= 0) { r.tick = .035; r.pts.unshift({ p: pos.clone(), a }); if (r.pts.length > SEG - 1) r.pts.pop(); } }
  drop(r) { if (r) r.on = false; }
  clear() { this.parts.length = 0; this.debris.length = 0; for (const r of this.rib) { r.on = false; r.pts.length = 0; } }

  update(dt, cam, bullets) {
    // particles, swap-remove
    const P = this.parts; let n = 0;
    for (let i = 0; i < P.length;) {
      const o = P[i]; o.t += dt; if (o.t >= o.life) { P[i] = P[P.length - 1]; P.pop(); continue; }
      const k = o.t / o.life, dr = Math.exp(-1.6 * dt); o.vx *= dr; o.vy *= dr; o.vz *= dr; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.rot += o.vr * dt;
      const j = i * 4; this.pp[j] = o.x; this.pp[j + 1] = o.y; this.pp[j + 2] = o.z; this.pp[j + 3] = o.s0 + (o.s1 - o.s0) * Math.sqrt(k);
      this.pc[j] = o.r; this.pc[j + 1] = o.g; this.pc[j + 2] = o.b; this.pc[j + 3] = o.a * (1 - k) * Math.min(1, o.t * 30 + .3); this.pm[i * 2] = o.rot; this.pm[i * 2 + 1] = o.add; i++; n = i;
    }
    this.pg.instanceCount = n; this.aP.needsUpdate = this.aC.needsUpdate = this.aM.needsUpdate = true;

    // ribbons
    const cp = cam.position, A = this.rp, C = this.rc; let dirx, diry, dirz;
    this.rib.forEach((r, ri) => {
      if (!r.on && r.pts.length) { r.tick -= dt; if (r.tick <= 0) { r.tick = .03; r.pts.pop(); } }
      const L = r.pts.length, base = ri * SEG;
      for (let i = 0; i < SEG; i++) {
        const o = (base + i) * 6, c = (base + i) * 8, k = Math.min(i, L);
        const at = (m) => (m <= 0 ? (r.on && r.head) || (L ? r.pts[0].p : cp) : r.pts[Math.min(m - 1, L - 1)].p);
        if (L < 2) { A.fill(0, o, o + 6); C[c + 3] = C[c + 7] = 0; continue; }
        const p0 = at(k), pa = at(k - 1), pb = at(k + 1);
        dirx = pb.x - pa.x; diry = pb.y - pa.y; dirz = pb.z - pa.z;
        const tx = cp.x - p0.x, ty = cp.y - p0.y, tz = cp.z - p0.z;
        let sx = diry * tz - dirz * ty, sy = dirz * tx - dirx * tz, sz = dirx * ty - diry * tx; const l = Math.hypot(sx, sy, sz) || 1;
        const f = k / Math.max(L, SEG * .6), w = r.w * (.35 + f) / l; sx *= w; sy *= w; sz *= w;
        A[o] = p0.x + sx; A[o + 1] = p0.y + sy; A[o + 2] = p0.z + sz; A[o + 3] = p0.x - sx; A[o + 4] = p0.y - sy; A[o + 5] = p0.z - sz;
        const al = r.a * Math.max(0, 1 - f) * (k ? r.pts[k - 1].a : r.ha ?? 1) * (i >= L ? 0 : 1);
        for (let m = 0; m < 2; m++) { C[c + m * 4] = r.col.r; C[c + m * 4 + 1] = r.col.g; C[c + m * 4 + 2] = r.col.b; C[c + m * 4 + 3] = al; }
      }
    });
    this.rg.attributes.position.needsUpdate = this.rg.attributes.color.needsUpdate = true;

    // tracers
    let k = 0;
    for (const b of bullets) { if (k >= TRC) break; v.copy(b.v).normalize(); q.setFromUnitVectors(Z, v); s.set(b.w, b.w, b.len); M.compose(b.p, q, s); this.tr.setMatrixAt(k, M); this.tr.setColorAt(k, b.col); k++; }
    this.tr.count = k; this.tr.instanceMatrix.needsUpdate = true; this.tr.instanceColor.needsUpdate = true;

    // debris
    const D = this.debris;
    for (let i = D.length - 1; i >= 0; i--) { const o = D[i]; o.t += dt; if (o.t > 1.8) { D.splice(i, 1); continue; } o.v.y -= 70 * dt; o.p.addScaledVector(o.v, dt); if (Math.random() < dt * 9) this.smoke(o.p, 2.2, .7, 1); }
    D.forEach((o, i) => { q.setFromEuler(e.set(o.r + o.w * o.t, o.w * o.t * .7, 0)); s.setScalar(o.s * (1 - o.t / 2.2)); M.compose(o.p, q, s); this.db.setMatrixAt(i, M); });
    this.db.count = D.length; this.db.instanceMatrix.needsUpdate = true;

    for (const r of this.rings) { r.t += dt; const u = r.t / .55; r.m.visible = u < 1; if (u < 1) { r.m.quaternion.copy(cam.quaternion); r.m.scale.setScalar((8 + 74 * Math.sqrt(u)) * r.k); r.m.material.opacity = (1 - u) * .55; } }
  }
}
