// Sorties that are not about shooting everything down: guard a transport, photograph sites, hold out, stop cruise missiles, raid an airfield, run down a convoy.
// These are methods of Game. A mission asks for one with `goal: { type, ... }`; `this.G` is its state while it is flown.
import * as THREE from 'three';
import { ARENA, heightAt, normalAt } from './world.js';
import { makeDrone, glowTexture } from './models.js';
import { play } from './audio.js';
import { buzz } from './input.js';

const V = () => new THREE.Vector3(), a = V(), b = V(), n = V(), Y = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), rt = V();
const ground = (x, z) => Math.max(0, heightAt(x, z)), pickOf = (l) => l[(Math.random() * l.length) | 0], clamp = (x, l, h) => Math.max(l, Math.min(h, x));
export const PHOTO = 210;                       // how close, and how low, a photo has to be taken
const CIRCUIT = 950, FRIEND = 88;               // the transport's round trip: radius and speed

// ---- things that belong to one goal: the light over a photo site, a supply crate under its parachute
let glowM; const beam = () => {
  const g = new THREE.Group(), add = (o) => (o.depthWrite = false, g.add(o)), mat = (op) => new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  add(new THREE.Mesh(new THREE.CylinderGeometry(5, 9, 420, 10, 1, true).translate(0, 210, 0), mat(.16))); const ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2), mat(.8)); ring.position.y = 14; add(ring); g.userData.ring = ring;
  const s = new THREE.Sprite(glowM ||= new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffe14d', blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(70); s.position.y = 24; add(s); return g;
};
const crate = () => { const g = new THREE.Group(), m = (geo, col) => g.add(new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color: col, flatShading: true, side: THREE.DoubleSide }))); m(new THREE.BoxGeometry(7, 6, 7), '#a9793f'); m(new THREE.SphereGeometry(13, 10, 4, 0, Math.PI * 2, 0, 1.25).translate(0, 13, 0), '#f26b2e'); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, 17), new THREE.MeshBasicMaterial({ color: '#fff3e2' })); l.position.set(x * 5.5, 10, z * 5.5); l.rotation.set(z * .4, 0, -x * .4); g.add(l); } return g; };

export const GOALS = {
  // ---- setting up
  startGoal(q) {
    const G = this.G = { ...q, t: 0, left: q.time || 0, next: 1.5, fly: 1.5, n: 0, through: 0, bits: [] }, p = this.p; this.musts = Infinity;
    if (q.type === 'escort') {
      const an = p.yaw + Math.PI, F = this.friend = { obj: this.cargo ||= makeDrone('c130'), pos: V(), vel: V(), fwd: V(), yaw: 0, an, hp: 0, max: Math.round(q.hp * (this.D.free ? 3 : 1) / this.D.hurt), y: 0, hurt: 0 }; F.hp = F.max; if (!F.obj.parent) this.scene.add(F.obj); F.obj.visible = true;
      F.an = Math.atan2(p.pos.x + p.fwd.x * 420, p.pos.z + p.fwd.z * 420); let top = 0; for (let k = 0; k < 40; k++) top = Math.max(top, ground(Math.sin(k / 40 * 6.283) * CIRCUIT, Math.cos(k / 40 * 6.283) * CIRCUIT)); F.y = clamp(top + 130, 340, 900); this.flyFriend(0); G.every = G.left / G.need;
    }
    if (q.type === 'recon') {
      const pool = this.world.sites.filter((s) => Math.hypot(s.x, s.z) < ARENA - 500 && (s.shut || 0) < 60 && Math.hypot(s.x - p.pos.x, s.z - p.pos.z) > 750); let at = p.pos; G.points = [];
      for (let k = 0; k < G.need; k++) { let best = null, bs = 1e9; for (const s of pool) { if (G.points.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 620)) continue; const D = Math.hypot(s.x - at.x, s.z - at.z), v = Math.abs(D - (k ? 950 : 1150)) + Math.random() * 260 + (k ? 0 : (1 - ((s.x - at.x) * p.fwd.x + (s.z - at.z) * p.fwd.z) / D) * 500); if (v < bs) { bs = v; best = s; } } if (!best) break; const o = { x: best.x, y: best.h, z: best.z, obj: beam(), pos: V().set(best.x, best.h + 40, best.z) }; o.obj.position.set(o.x, o.y, o.z); this.scene.add(o.obj); G.bits.push(o.obj); G.points.push(o); at = o; }
      G.need = G.points.length; this.sitePool = this.sitePool.filter((s) => !G.points.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 90));
      G.points.forEach((o, i) => { if (i && q.guards[i - 1]) this.guard(q.guards[i - 1], o.x, o.z); });
    }
    if (q.type === 'intercept') { G.home = V().set(0, ground(0, 0) + 10, 0); const s = [...this.world.sites].sort((x, y) => Math.hypot(x.x, x.z) - Math.hypot(y.x, y.z))[0]; if (s) G.home.set(s.x, s.h + 10, s.z); G.next = 2.5; }
    if (q.type === 'convoy') this.column2(q); if (q.type === 'raid') this.musts = this.mission.waves.flatMap((w) => w.sites).filter((t) => t === 'parked').length;
  },
  endGoal() { for (const o of this.G?.bits || []) this.scene.remove(o); if (this.friend) this.friend.obj.visible = false; this.friend = this.G = null; },
  guard(type, x, z) { let best = null, bs = 1e9; for (const s of this.sitePool) { const D = Math.hypot(s.x - x, s.z - z); if (D < bs) { bs = D; best = s; } } if (!best || bs > 420) return; this.sitePool = this.sitePool.filter((s) => s !== best && Math.hypot(s.x - best.x, s.z - best.z) > 80); this.add(type, { tgt: [] }, (d) => { d.pos.set(best.x, best.h + d.T.cy, best.z); d.base = best.h; d.obj.position.set(best.x, best.h, best.z); }); },
  // A stretch of dry, fairly level land for trucks to drive along.
  column2(q) {
    const p = this.p, G = this.G, S = this.world.sites; let best = null, bs = 1e9; const len = 1500;
    for (let k = 0; k < 160; k++) { const s = pickOf(S), yaw = Math.random() * 6.283, dx = -Math.sin(yaw), dz = -Math.cos(yaw), D = Math.hypot(s.x - p.pos.x, s.z - p.pos.z); if (D < 500 || Math.hypot(s.x + dx * len, s.z + dz * len) > ARENA - 250) continue; let was = s.h, bad = Math.abs(D - 1000) * .05; for (let L = 40; L <= len; L += 40) { const h = heightAt(s.x + dx * L, s.z + dz * L); bad += h < 3 ? 60 : Math.max(0, Math.abs(h - was) - 5) * 1.6; was = h; } if (bad < bs) { bs = bad; best = { s, dx, dz, yaw }; } }
    const { s, dx, dz, yaw } = best; G.v = len / q.time; q.trucks.forEach((type, i) => { const off = -i * 72; this.add(type, { tgt: q.trucks }, (d) => { d.drive = { x: s.x, z: s.z, dx, dz, at: off, yaw }; d.must = type === 'truck'; d.yaw = yaw; this.driveOn(d, 0); }); });
    this.musts = q.trucks.filter((t) => t === 'truck').length * q.columns; G.cols = (G.cols || 0) + 1; this.column = null;
  },
  driveOn(d, dt) {
    const r = d.drive; r.at = Math.min(1500, r.at + (this.G?.v || 14) * dt); const x = r.x + r.dx * r.at, z = r.z + r.dz * r.at, h = ground(x, z); d.pos.set(x, h + d.T.cy, z); d.vel.set(r.dx, 0, r.dz).multiplyScalar(dt ? this.G?.v || 14 : 0); d.base = h;
    normalAt(x, z, n); rt.set(r.dx, 0, r.dz).addScaledVector(n, -(r.dx * n.x + r.dz * n.z)).normalize(); a.crossVectors(rt, n).normalize(); M.makeBasis(a, n, rt.negate()); d.obj.quaternion.setFromRotationMatrix(M); d.obj.position.set(x, h, z);
    if (dt && Math.random() < dt * 6) this.fx.smoke(b.set(x - r.dx * 8, h + 3, z - r.dz * 8), 3, .9, 1);
  },
  flyFriend(dt) {
    const F = this.friend; F.an += FRIEND / CIRCUIT * dt; F.pos.set(Math.sin(F.an) * CIRCUIT, F.y + Math.sin(this.t * .7) * 5, Math.cos(F.an) * CIRCUIT); F.fwd.set(Math.cos(F.an), 0, -Math.sin(F.an)); F.vel.copy(F.fwd).multiplyScalar(FRIEND); F.yaw = Math.atan2(-F.fwd.x, -F.fwd.z); F.hurt = Math.max(0, F.hurt - dt * 5);
    F.obj.position.copy(F.pos); F.obj.rotation.set(0, F.yaw, .14, 'YXZ'); F.obj.userData.mat.emissiveIntensity = .5 + F.hurt * 2; for (const m of F.obj.userData.spin || []) m.rotation.z += dt * 24;
    if (F.hp < F.max * .6 && Math.random() < dt * 18) this.fx.smoke(F.pos, 5, 1.3, 1);
  },
  hitFriend(x) { const F = this.friend; if (!F || this.result || F.hp <= 0) return; F.hp -= x; F.hurt = 1; if (this.D.free) F.hp = Math.max(F.hp, F.max * .3); if (this.t > (F.call || 0)) { F.call = this.t + 9; this.onEvent('note', 'The transport is under fire'); } if (F.hp <= 0) { F.hp = 0; F.obj.visible = false; this.fx.boom(F.pos, 2.6); play('boom'); this.finish('lost'); } },

  // ---- every step
  stepGoal(dt) {
    const G = this.G, p = this.p; if (!G || !dt) return; if (this.friend && this.friend.hp > 0) this.flyFriend(dt);
    for (const o of G.falling || []) if (o.y > o.h) { o.y -= 26 * dt; o.obj.position.y = o.y; o.obj.rotation.set(Math.sin(this.t * 1.8 + o.k) * .16, o.k, Math.cos(this.t * 1.5 + o.k) * .16); }
    for (const o of G.points || []) { const k = (this.t * .7 + o.x) % 1; o.obj.userData.ring.scale.setScalar(30 + k * (PHOTO - 40)); o.obj.userData.ring.material.opacity = .8 * (1 - k); }
    if (this.result || this.dead) return; G.t += dt; const foes = this.drones.filter((d) => !d.T.site && !d.T.path).length;
    // fighters that keep coming: more of them as it goes on
    if (G.want && (G.fly -= dt) <= 0) { G.fly = 1; const want = G.want + (G.t > 40) + (G.t > 85); if (foes < want && !(G.type === 'recon' && G.n < 1 || G.type === 'intercept' && G.n < 1)) { const l = Array(Math.min(2, want - foes)).fill(0).map(() => pickOf(G.pool)); this.spawnWave({ air: l, plain: true, tgt: ['hold', 'escort'].includes(G.type) ? undefined : [] }); if (this.friend) for (const d of this.drones.slice(-l.length)) if (this.drones.filter((x) => x.prey).length < 2) d.prey = true; } }
    if (G.type === 'hold' && this.kills >= (G.step ||= 4)) { G.step += 4; this.patch(.16); this.sp = Math.min(this.spMax, this.sp + 2); }
    if (G.type === 'hold' || G.type === 'escort') {
      G.left = Math.max(0, G.left - dt); this.time = G.left;
      if (G.type === 'escort' && G.n < G.need && G.t >= G.every * (G.n + 1) - 1.5) { G.n++; const o = { obj: crate(), y: this.friend.pos.y - 16, h: ground(this.friend.pos.x, this.friend.pos.z) + 3, k: Math.random() * 6 }; o.obj.position.copy(this.friend.pos); this.scene.add(o.obj); G.bits.push(o.obj); (G.falling ||= []).push(o); this.score += 300; play('drop'); this.onEvent('note', `Supplies away, ${G.n} of ${G.need} +300`); this.patch(.08); }
      if (G.left <= 0) { if (this.friend) this.score += Math.round(this.friend.hp / this.friend.max * 10) * 100; this.won(); }
    }
    if (G.type === 'recon') {
      const l = G.points.filter((o) => !o.done); for (const o of l) { const D = Math.hypot(o.x - p.pos.x, o.z - p.pos.z); if (D < PHOTO && p.pos.y - o.y < PHOTO + 60) { o.done = true; o.obj.visible = false; G.n++; this.score += 800; G.flash = 1; play('photo'); buzz(30); this.onEvent('note', `Photo ${G.n} of ${G.need} +800`); this.patch(.08); } }
      G.flash = Math.max(0, (G.flash || 0) - dt * 3); l.sort((x, y) => x.pos.distanceToSquared(p.pos) - y.pos.distanceToSquared(p.pos)); this.point = G.points.find((o) => o === this.point && !o.done) || l.find((o) => !o.done) || null; if (!this.point) this.won();
    }
    if (G.type === 'intercept') {
      const live = this.drones.filter((d) => d.T.path);
      for (const d of live) { const D = Math.hypot(d.pos.x - G.home.x, d.pos.z - G.home.z); if (D < 45) { d.gone = true; this.drones.splice(this.drones.indexOf(d), 1); this.retire(d); this.fx.boom(d.pos, 2.4); play('boom', .8); this.shake = Math.max(this.shake, .4); G.through++; const spare = G.spare - G.through; if (this.D.free) continue; if (spare < 0) { this.finish('lost'); return; } this.onEvent('note', spare ? `One got through. ${spare} more and it is over` : 'One got through. Not one more'); } }
      if (!live.length && (G.next -= dt) <= 0) { if (G.n >= G.salvos.length) return this.won(); this.salvoIn(G.salvos[G.n++]); G.next = 2.2; if (G.n > 1) this.patch(.12); this.onEvent('wave', G.n === G.salvos.length ? 'Last missiles inbound' : 'Missiles inbound'); }
    }
    if (G.type === 'raid' && G.t > G.scramble && (G.next -= dt) <= 0) {   // the parked fighters start to take off
      const d = pickOf(this.drones.filter((x) => x.type === 'parked')); G.next = 16; if (d) { const at = d.pos.clone(), i = this.drones.indexOf(d); d.gone = true; this.drones.splice(i, 1); this.retire(d); this.add(pickOf(G.pool), { tgt: [] }, (x) => { x.must = true; x.pos.copy(at).y += 14; x.yaw = Math.random() * 6; x.pitch = .5; x.wp.copy(at).y += 260; x.st = 'roam'; x.stT = 5; x.wt = 4; }); this.onEvent('wave', 'One is taking off'); }
    }
    if (G.type === 'convoy') { const l = this.drones.filter((d) => d.drive && d.must); if (!l.length && G.cols < G.columns && this.need < this.musts) { if ((G.gap = (G.gap ?? 1.5) - dt) <= 0) { this.column2(this.mission.goal); this.patch(.15); this.onEvent('wave', 'Another column'); } return; } this.time = Math.max(0, (1500 - Math.max(...l.map((d) => d.drive.at), 0)) / G.v); if (l.length && this.time <= 0 && !this.D.free) this.finish('time'); }
  },
  // an ace who comes for you some way into the flight: not part of the job, but hard to ignore
  hunt(dt) { if (this.mission.twist?.id !== 'hunted' || (this.hunted -= dt) > 0) return; this.hunted = 1e9; this.spawnWave({ air: ['su57'], tgt: [], plain: true }); const d = this.drones.at(-1); d.hp = d.max *= .5; this.onEvent('wave', 'An ace is after you'); },
  won() { this.need = this.musts = 0; },
  salvoIn(k) {
    const G = this.G, an = Math.atan2(this.p.fwd.x, this.p.fwd.z) + (Math.random() - .5) * 2.8, R = 2150, x0 = G.home.x + Math.sin(an) * R, z0 = G.home.z + Math.cos(an) * R;
    for (let i = 0; i < k; i++) { const o = (i - (k - 1) / 2) * 120, back = (i % 2) * 130, x = x0 + Math.cos(an) * o + Math.sin(an) * back, z = z0 - Math.sin(an) * o + Math.cos(an) * back; this.add('cruise', { tgt: ['cruise'] }, (d) => { d.pos.set(x, ground(x, z) + 130, z); d.yaw = Math.atan2(-(G.home.x - x), -(G.home.z - z)); }); }
  },
  // Cruise missiles hug the ground on a straight line to their target.
  cruiseOn(d, dt) {
    const G = this.G; if (!G?.home) return; a.subVectors(G.home, d.pos); const D = Math.hypot(a.x, a.z), dx = a.x / D, dz = a.z / D, sp = d.T.v + this.level * 3; let h = 0; for (const s of [0, 90, 200, 330]) if (s < D) h = Math.max(h, ground(d.pos.x + dx * s, d.pos.z + dz * s)); const want = D < 260 ? G.home.y + D * .25 : h + 75;
    const vy = clamp((want - d.pos.y) * 1.2, -50, 90); d.vel.set(dx * sp, vy, dz * sp); d.pos.addScaledVector(d.vel, dt); d.yaw = Math.atan2(-dx, -dz); d.pitch = Math.atan2(vy, sp); d.obj.position.copy(d.pos); d.obj.rotation.set(d.pitch, d.yaw, 0, 'YXZ'); this.fx.feed(d.rib, d.pos, dt); if (Math.random() < dt * 16) this.fx.smoke(d.pos, 2.4, 1, 2);
  },
  goalLeft() {
    const G = this.G; if (!G) return null; if (G.type === 'escort') return `Supplies dropped: ${G.n} of ${G.need}`; if (G.type === 'hold') return `Hold on. ${this.kills} shot down`; if (G.type === 'recon') return `Photos: ${G.n} of ${G.need}`;
    if (G.type === 'intercept') { const l = this.drones.filter((d) => d.T.path).length; return l ? `${l} missile${l > 1 ? 's' : ''} inbound` : 'More on the way'; } return null;
  },
};
