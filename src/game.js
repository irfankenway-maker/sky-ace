import * as THREE from 'three';
import { ARENA, heightAt, normalAt, cloudiness } from './world.js';
import { makeJet, makeDrone, makeMissile, makeLeviathan, LEV } from './models.js';
import { JETS, WEAPONS, CALLS } from './campaign.js';
import { play } from './audio.js';
import { input, buzz, settings } from './input.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const a = V(), b = V(), c = V(), n = V(), up = V(), rt = V(), q1 = Q(), q2 = Q(), eu = new THREE.Euler();
const clamp = (x, l, h) => Math.max(l, Math.min(h, x));
const damp = (x, t, k, dt) => x + (t - x) * (1 - Math.exp(-k * dt));
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const Y = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, -1), any = (l) => l[(Math.random() * l.length) | 0];
export const dirOf = (yaw, pitch, o) => o.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));

// ---- balance -------------------------------------------------------------
export const FLIGHT = { cruise: 158, burner: 262, brake: 94, stall: 76, recover: 98, pitch: 1.08, push: .62, roll: 3.1, gravity: 50, ceiling: 1500 };
const TYPES = {
  dart:     { hp: 26,  r: 19, v: 122, turn: .95, score: 100, trail: '#ff8f6a', name: 'Dart', gun: [420, 4, 4] },   // gun: speed, rounds, damage
  mantis:   { hp: 115, r: 32, v: 82,  turn: .42, score: 300, trail: '#ffc27a', name: 'Mantis', gun: [300, 3, 5], big: true },
  viper:    { hp: 62,  r: 20, v: 140, turn: 1.05, score: 400, trail: '#ff5c96', name: 'Viper', gun: [440, 4, 4], msl: 10 },
  magpie:   { hp: 560, r: 20, v: 168, turn: 1.3, score: 2500, trail: '#f4f1ea', name: 'Magpie', gun: [500, 6, 4], msl: 6.5, ace: true },
  tower:    { hp: 170, r: 26, site: true, must: true, score: 500, name: 'Tower', cy: 24 },
  launcher: { hp: 78, r: 24, site: true, must: true, score: 500, name: 'Launcher', cy: 9, msl: 28 },
  flak:     { hp: 60,  r: 15, site: true, score: 200, name: 'Flak gun', gun: [290, 3, 4], cy: 6 },
  engine:   { hp: 280, r: 30, part: true, must: true, score: 1000, name: 'Engine' },
  turret:   { hp: 90,  r: 16, part: true, score: 250, name: 'Turret', gun: [290, 3, 3] },
  core:     { hp: 620, r: 30, part: true, must: true, score: 5000, name: 'Core' },
};
const NICE = { dart: 'drones', mantis: 'drones', viper: 'drones', tower: 'towers', launcher: 'launchers', engine: 'engines', core: 'core', magpie: 'ace' };

export class Game {
  constructor(scene, fx, cam) {
    Object.assign(this, { scene, fx, cam });
    this.jets = {}; this.pool = {};
    this.missiles = Array.from({ length: 12 }, (_, i) => { const m = makeMissile(i < 8 ? '#5ff0d8' : '#ff4a5e'); scene.add(m); return { m, on: false, foe: i >= 8, p: V(), v: V() }; });
    this.p = { pos: V(), q: Q(), yaw: 0, pitch: 0, roll: 0, vel: V(), fwd: V(), up: V(), sx: 0, sy: 0, speed: 150 };
    this.allies = ['rook', 'juno'].map((k, i) => { const obj = makeJet('kestrel', k); obj.visible = false; scene.add(obj); return { obj, pos: V(), vel: V(), yaw: 0, pitch: 0, roll: 0, side: i ? 1 : -1, gun: 0, burst: 0, name: k }; });
    this.lev = makeLeviathan(); this.lev.visible = false; scene.add(this.lev);
    this.drones = []; this.wrecks = []; this.bullets = []; this.cq = Q(); this.camPos = V(); this.ribs = []; this.mode = 'menu'; this.t = 0; this.shake = 0; this.onEvent = () => {}; this.said = {};
  }
  setWorld(w) { this.world = w; }
  setJet(kind) { if (!this.jets[kind]) { this.jets[kind] = makeJet(kind); this.scene.add(this.jets[kind]); } for (const k in this.jets) this.jets[k].visible = k === kind; this.jet = this.jets[kind]; this.kind = kind; this.J = JETS[kind]; }

  clearAll() {
    for (const d of this.drones) this.retire(d); for (const d of this.wrecks) this.bin(d);
    this.drones.length = this.wrecks.length = this.bullets.length = 0; for (const m of this.missiles) { m.on = false; m.m.visible = false; }
    this.fx.clear(); this.boss = null; this.lev.visible = false; for (const f of this.allies) f.obj.visible = false;
  }
  base() {
    this.clearAll(); const p = this.p;
    p.sx = p.sy = p.roll = 0; p.speed = 150; this.maxAmmo = Math.max(1, Math.round(this.J.ammo * this.W.ammo)); this.hullMax = this.J.hull;
    Object.assign(this, { hull: this.hullMax, sinceHit: 9, ammo: this.maxAmmo, reload: 0, boost: 1, boostLock: false, boosting: 0, braking: 0, gunT: 0, time: 0, score: 0, kills: 0, wave: -1, waveT: 3.2, target: null, lock: 0, locked: false, cloud: 0, slow: 1, slowT: 0, out: 0, warnT: 0, incoming: false, inc: null, endT: 0, result: null, hits: 0, shots: 0, combo: 0, comboT: 0, archN: 0, flash: 0, freeze: 0, dead: false, stalled: false, pull: false, stallT: 0, callT: 0, need: 0, g: 1, said: {}, fires: [], crashed: false, hitT: 0 });
    this.jet.visible = true; this.ribs = [this.fx.ribbon('#fff0df', .55, .75), this.fx.ribbon('#fff0df', .55, .75)];
  }
  place(x, y, z, yaw) { const p = this.p; p.pos.set(x, y, z); p.q.setFromAxisAngle(Y, yaw); this.derive(); p.vel.copy(p.fwd).multiplyScalar(p.speed); this.cq.copy(p.q); this.placeCam(1, true); }

  start(mission, jet, weapon) {
    this.mission = mission; this.W = WEAPONS[weapon]; this.setJet(jet); this.base(); this.time = this.timeMax = mission.time; this.mode = 'play';
    const w = this.world; let x = 0, z = 1700, yaw = 0, y = 0;
    if (w.canyonMap) {   // begin low, in a canyon that runs towards the light
      let best = w.nodes[0], bs = 1e9;
      for (const nd of w.nodes) { const [dx, dz] = w.canyonDir(nd.x, nd.z), s = (1 - Math.abs(dz)) * 1500 + Math.abs(nd.x) + Math.abs(nd.z - 1250) + openRun(nd, dx, dz) * 900 + (w.arches.some((A) => Math.hypot(A.x - nd.x, A.z - nd.z) < 620) ? 1500 : 0); if (s < bs) { bs = s; best = nd; } }
      const [dx, dz] = w.canyonDir(best.x, best.z), k = dz < 0 ? 1 : -1; x = best.x; z = best.z; y = mission.waves[0].sites ? 360 : 185; yaw = Math.atan2(-dx * k, -dz * k);
    } else {   // the line towards the light with the lowest ground, high enough to clear it
      let bs = 1e9; for (let X = -700; X <= 700; X += 100) { let top = 0; for (let s = 0; s <= 1500; s += 50) for (const o of [-70, 0, 70]) top = Math.max(top, heightAt(X + o, z - s) - s * .06); const sc = top + Math.abs(X) * .12; if (sc < bs) { bs = sc; x = X; y = top + 110; } } y = clamp(y, 260, 900);
    }
    this.place(x, y, z, yaw);
    this.musts = mission.waves.reduce((s, wv) => s + [...(wv.air || []), ...(wv.sites || [])].filter((t) => this.isMust(t, wv)).length + (wv.boss ? 5 : 0), 0);
    this.sitePool = [...w.sites];
    // in a canyon, prefer sites a jet can actually see and dive at along the river
    if (w.canyonMap) for (const s of w.sites) if (s.shut === undefined) { const [dx, dz] = w.canyonDir(s.x, s.z); let best = 1e9; for (const k of [1, -1]) for (const turn of [-.25, 0, .25]) { const X = (dx - dz * turn) * k, Z = (dz + dx * turn) * k; let bad = 0; for (let D = 80; D <= 720; D += 80) bad = Math.max(bad, heightAt(s.x + X * D, s.z + Z * D) - (s.h + 20 + D * .42)); best = Math.min(best, bad); } s.shut = Math.max(0, best); }
    for (const f of this.allies) { f.obj.visible = true; f.yaw = yaw; f.pitch = f.roll = 0; f.pos.copy(this.slot(f, a)); f.pos.y = Math.max(f.pos.y, heightAt(f.pos.x, f.pos.z) + 40); }
    this.onEvent('radio', mission.open);
  }
  menu(jet, weapon) { this.W = WEAPONS[weapon]; this.setJet(jet); this.base(); this.mode = 'menu'; this.show = 0; const w = this.world; this.place(0, Math.max(heightAt(0, 1300) + 160, w.canyonMap ? 470 : 380), 1300, Math.PI / 2); this.p.speed = 95; }
  isMust(type, wave) { return TYPES[type].must || (!TYPES[type].site && !TYPES[type].part && !(wave.sites?.length || wave.boss)); }

  // ---------------------------------------------------------------- spawning
  spawnWave(wv) {
    const p = this.p; let i = 0;
    for (const type of wv.sites || []) {
      let best = null, bs = 1e9; const want = 620 + (i >> 1) * 330;
      for (const s of this.sitePool) { const dx = s.x - p.pos.x, dz = s.z - p.pos.z, D = Math.hypot(dx, dz); if (Math.hypot(s.x, s.z) > ARENA - 350) continue; const front = 1 - (dx * p.fwd.x + dz * p.fwd.z) / (D || 1); const s2 = Math.abs(D - want) + front * 330 + (D < 380 ? 2000 : 0) + Math.random() * 130 + (s.shut || 0) * 14; if (s2 < bs) { bs = s2; best = s; } }
      this.sitePool = this.sitePool.filter((s) => Math.hypot(s.x - best.x, s.z - best.z) > (type === 'flak' ? 130 : 270)); this.add(type, wv, (d) => { d.pos.set(best.x, best.h + d.T.cy, best.z); d.base = best.h; d.obj.position.set(best.x, best.h, best.z); d.obj.rotation.set(0, Math.random() * 6, 0); }); i++;
    }
    if (wv.boss) {
      const B = this.boss = { pos: V().set(0, 620, -500), yaw: Math.PI / 2, t: 0, fall: 0 }; this.lev.visible = true; this.lev.rotation.set(0, B.yaw, 0); this.lev.position.copy(B.pos); this.lev.updateMatrixWorld();
      for (const o of LEV.engines) this.add('engine', wv, (d) => (d.off = o)); for (const o of LEV.turrets) this.add('turret', wv, (d) => { d.off = o; d.flip = o[1] < 0; }); this.moveBoss(0);
    }
    i = 0; for (const type of wv.air || []) {
      const ang = p.yaw + (i % 2 ? 1 : -1) * (.12 + .16 * (i >> 1)) + (Math.random() - .5) * .1, R = 700 + i * 90;
      this.add(type, wv, (d) => { d.pos.set(p.pos.x - Math.sin(ang) * R, 0, p.pos.z - Math.cos(ang) * R); const l = Math.hypot(d.pos.x, d.pos.z); if (l > ARENA * .9) { d.pos.x *= ARENA * .9 / l; d.pos.z *= ARENA * .9 / l; } d.pos.y = Math.max(heightAt(d.pos.x, d.pos.z) + 90, d.T.big ? 400 : 240, type === 'magpie' ? 620 : 0); d.yaw = p.yaw + (Math.random() - .5); d.wp.copy(d.pos); }); i++;
    }
  }
  add(type, wv, set) {
    const T = TYPES[type], obj = (this.pool[type] ||= []).pop() || (() => { const o = makeDrone(type); this.scene.add(o); return o; })(); obj.visible = true;
    const d = { type, T, obj, must: this.isMust(type, wv), hp: T.hp, pos: V(), yaw: 0, pitch: 0, roll: 0, vel: V(), wp: V(), wt: 0, st: 'roam', stT: 2 + Math.random() * 3, gun: 1.5 + Math.random() * 2, msl: 4 + Math.random() * 4, burst: 0, hurt: 0, rib: T.trail ? this.fx.ribbon(T.trail, T.big ? 1.6 : 1, .7) : null, smokeT: 0, ph: Math.random() * 6, dist: 999, ang: 9, sp: 1 };
    set(d); this.drones.push(d); return d;
  }
  bin(d) { d.obj.visible = false; this.pool[d.type].push(d.obj); }
  retire(d) { this.bin(d); this.fx.drop(d.rib); }

  // ---------------------------------------------------------------- per-step update
  step(dt) {
    this.t += dt;
    if (this.mode === 'menu') return this.menuFly(dt);
    if (this.slowT > 0) { this.slowT -= dt; this.slow = this.slowT > 0 ? .3 : 1; }
    const real = dt; if (this.freeze > 0) { this.freeze -= dt; dt = 0; } else dt *= this.slow;   // a beat of stillness on each kill
    if (dt > 0) { if (!this.dead) (settings.easy ? this.flyEasy : this.fly).call(this, dt); this.weapons(dt); this.moveBoss(dt); this.ai(dt); this.wing(dt); this.moveShots(dt); this.moveWrecks(dt); }
    this.rules(dt, real); this.shake = Math.max(0, this.shake - real * 1.6); this.flash = Math.max(0, this.flash - real * 2.2); this.placeCam(real);
  }
  menuFly(dt) {
    const p = this.p; p.speed = 95; const ang = Math.atan2(p.pos.x, p.pos.z), r = Math.hypot(p.pos.x, p.pos.z), want = ang + Math.PI / 2 + clamp((r - 1300) / 900, -.8, .8), e = wrap(want - p.yaw);
    p.sx = damp(p.sx, clamp(-e * .8 + Math.sin(this.t * .5) * .35, -.6, .6), 1.5, dt); const floor = Math.max(heightAt(p.pos.x + p.fwd.x * 150, p.pos.z + p.fwd.z * 150), heightAt(p.pos.x, p.pos.z)) + 130;
    const yaw = p.yaw - p.sx * .42 * dt, pitch = damp(p.pitch, clamp((Math.max(floor, (this.world.canyonMap ? 430 : 330) + Math.sin(this.t * .3) * 40) - p.pos.y) / 260, -.2, .6), 1.4, dt), roll = damp(p.roll, -p.sx * 1.2, 2, dt);
    p.q.setFromEuler(eu.set(pitch, yaw, roll, 'YXZ')); this.derive(); p.vel.copy(p.fwd).multiplyScalar(p.speed); p.pos.addScaledVector(p.vel, dt); this.boosting = .2; this.poseJet(dt, .3); this.placeCam(dt);
  }
  derive() { const p = this.p; p.fwd.set(0, 0, -1).applyQuaternion(p.q); p.up.set(0, 1, 0).applyQuaternion(p.q); eu.setFromQuaternion(p.q, 'YXZ'); p.pitch = Math.asin(clamp(p.fwd.y, -1, 1)); if (Math.abs(p.fwd.y) < .995) p.yaw = Math.atan2(-p.fwd.x, -p.fwd.z); p.roll = eu.z; }
  spin(axis, ang) { this.p.q.multiply(q1.setFromAxisAngle(axis, ang)); }
  throttle(dt, end) {
    const F = FLIGHT, wantB = input.boost && !this.boostLock && !end; if (wantB) { this.boost -= dt * .2; if (this.boost <= 0) { this.boost = 0; this.boostLock = true; } } else { this.boost = Math.min(1, this.boost + dt * .15); if (this.boost > .25) this.boostLock = false; }
    this.boosting = damp(this.boosting, wantB && this.boost > 0 ? 1 : 0, 5, dt); this.braking = damp(this.braking, input.brake && !this.stalled && !end ? 1 : 0, 6, dt);
    return (F.cruise + this.boosting * (F.burner - F.cruise)) * this.J.speed * (1 - this.braking) + F.brake * this.braking;
  }
  // Real flight: stick rolls and pitches the aircraft; speed trades with height; too slow and it stalls.
  fly(dt) {
    const p = this.p, F = FLIGHT, end = this.result === 'win', want = this.throttle(dt, end), J = this.J;
    p.sx = damp(p.sx, end ? 0 : input.x, 9, dt); p.sy = damp(p.sy, end ? 0 : input.y, 8, dt);
    const eff = clamp((p.speed - 42) / 78, .12, 1) * (this.stalled ? .3 : 1) * clamp(1.28 - p.speed / 700, .7, 1);
    const pull = p.sy * (p.sy > 0 ? F.pitch * (1 + this.braking * .38) : F.push) * J.turn * eff;
    this.g = damp(this.g, 1 + pull * p.speed / 26, 6, dt);
    // light touch: banked wings turn the nose, and near level the wings settle
    let roll = -p.sx * Math.abs(p.sx) ** .25 * F.roll * J.roll * Math.max(eff, .4); const bank = -p.roll;
    if (Math.abs(p.sx) < .06 && Math.abs(p.roll) < .5 && Math.abs(p.pitch) < .7) roll -= p.roll * 1.4;
    this.spin(FRONT, roll * dt); this.spin(RIGHT, pull * dt);
    if (Math.abs(p.pitch) < 1.2) p.q.premultiply(q1.setFromAxisAngle(Y, -Math.sin(bank) * .3 * eff * Math.cos(p.pitch) * dt)); p.q.normalize(); this.derive();
    // energy
    p.speed += (want - p.speed) * (want > p.speed ? .55 + this.boosting * .5 : .42 + this.braking * .9) * dt; p.speed -= p.fwd.y * F.gravity * dt; p.speed -= Math.abs(pull) * 15 * dt; p.speed = clamp(p.speed, 34, 390);
    if (!this.stalled && p.speed < F.stall) { this.stalled = true; this.stallT = 0; this.call('stall'); } else if (this.stalled && p.speed > F.recover) this.stalled = false;
    if (this.stalled) { this.stallT -= dt; if (this.stallT <= 0) { this.stallT = .5; play('stall'); } this.drop(1.0 * dt, -1); this.shake = Math.max(this.shake, .22); }
    if (p.pos.y > F.ceiling) this.drop(clamp((p.pos.y - F.ceiling) / 200, 0, 1) * 1.2 * dt, -1);
    this.edge(dt);
    // the aircraft slides a little before it bites
    b.copy(p.fwd).multiplyScalar(p.speed); if (this.stalled) b.y -= 42; p.vel.lerp(b, 1 - Math.exp(-4.6 * dt)); p.pos.addScaledVector(p.vel, dt); this.contact(false); this.poseJet(dt, Math.abs(pull));
  }
  drop(ang, s) { const p = this.p; rt.crossVectors(p.fwd, Y); if (rt.lengthSq() < .001) rt.set(1, 0, 0).applyQuaternion(p.q); if (p.fwd.y > -.75) { p.q.premultiply(q1.setFromAxisAngle(rt.normalize(), ang * s)).normalize(); this.derive(); } }
  edge(dt) { const p = this.p, r = Math.hypot(p.pos.x, p.pos.z); this.out = clamp((r - ARENA) / 260, 0, 1); if (this.out > 0) { const e = wrap(Math.atan2(p.pos.x, p.pos.z) - p.yaw); p.q.premultiply(q1.setFromAxisAngle(Y, clamp(e * 1.6, -1, 1) * 1.4 * this.out * dt)).normalize(); this.derive(); } }
  // Easy steering: point the stick where you want to go; the jet levels itself and climbs over walls.
  flyEasy(dt) {
    const p = this.p, end = this.result === 'win', want0 = this.throttle(dt, end); this.stalled = false; p.speed = damp(p.speed, Math.max(want0 * .88, 96), 2, dt);
    p.sx = damp(p.sx, end ? 0 : input.x, 7, dt); p.sy = damp(p.sy, end ? .2 : input.y, 7, dt); const yaw = wrap(p.yaw - p.sx * 1.2 * this.J.turn * dt); let want = p.sy * .98; if (p.pos.y > 1100) want = Math.min(want, -(p.pos.y - 1100) / 300);
    dirOf(yaw, 0, a); let need = -9; for (const s of [.35, .7, 1.05]) { const D = p.speed * s, h = heightAt(p.pos.x + a.x * D, p.pos.z + a.z * D) + 20; need = Math.max(need, Math.atan2(h - p.pos.y, D)); } if (need > want) want = clamp(need + .08, -1.1, 1.15);
    p.q.setFromEuler(eu.set(damp(p.pitch, want, need > .3 ? 4.6 : 3.1, dt), yaw, damp(p.roll, -p.sx * 1.18, 6, dt), 'YXZ')); this.derive(); this.edge(dt); p.vel.copy(p.fwd).multiplyScalar(p.speed); p.pos.addScaledVector(p.vel, dt); this.g = 1 + Math.abs(p.sx) * 4; this.contact(true); this.poseJet(dt, Math.abs(p.sx) * .9);
  }
  contact(easy) {
    const p = this.p, end = this.result === 'win'; let hit = 0;
    const h = Math.max(heightAt(p.pos.x, p.pos.z), 0) + 4;
    if (p.pos.y < h) { normalAt(p.pos.x, p.pos.z, n); if (p.pos.y < 6) n.copy(Y); hit = easy || end || n.y > .4 && p.vel.dot(n) / p.speed > -.5 ? 1 : 2; p.pos.y = h + 4; }
    for (const A of this.world.arches) {
      const dx = p.pos.x - A.x, dz = p.pos.z - A.z; if (dx * dx + dz * dz > 62500) { A.side = 0; continue; }
      const s = Math.sign(dx * A.tx + dz * A.tz); if (A.side && s !== A.side && Math.abs(-dx * A.tz + dz * A.tx) < 105 && p.pos.y < 145 && this.t > (A.cool || 0) && !end) { A.cool = this.t + 12; this.score += 250; this.archN++; play('arch'); this.onEvent('note', 'Arch run +250'); } A.side = s;
      for (const o of A.cols) { a.set(p.pos.x - o.x, p.pos.y - o.y, p.pos.z - o.z); const L = a.length(); if (L < o.r + 4) { n.copy(a).divideScalar(L); p.pos.addScaledVector(n, o.r + 6 - L); hit = easy || p.vel.dot(n) / p.speed > -.5 ? 1 : 2; break; } }
    }
    if (this.boss && !this.boss.fall) { c.copy(p.pos).sub(this.boss.pos).applyAxisAngle(Y, -this.boss.yaw); const ax = Math.abs(c.x), wing = ax < 62 ? 30 : 13; if (ax < 240 && c.z > -100 + ax * .5 && c.z < 105 && Math.abs(c.y - 6) < wing) { n.set(0, c.y > 6 ? 1 : -1, 0); p.pos.y = this.boss.pos.y + 6 + n.y * (wing + 3); hit = easy || Math.abs(p.fwd.y) < .4 ? 1 : 2; } }
    if (hit === 2) { this.hurt(999, true); return; }
    if (hit === 1) { const d = p.vel.dot(n); if (d < 0) p.vel.addScaledVector(n, -1.5 * d); a.copy(p.vel).normalize(); a.y = Math.max(a.y, n.y > 0 ? .12 : -.3); q2.setFromUnitVectors(p.fwd, a.normalize()); p.q.premultiply(q2).normalize(); this.derive(); this.hurt(easy ? 14 : 20 + 40 * clamp(-d / p.speed, 0, .5), true); this.fx.spark(p.pos, 14); }
    // ground warning
    this.pull = false; if (!easy && !end) for (const s of [.5, 1, 1.5, 2]) if (p.pos.y + p.vel.y * s < Math.max(0, heightAt(p.pos.x + p.vel.x * s, p.pos.z + p.vel.z * s)) + 4) { this.pull = true; break; }
    if (this.pull && input.y > -.2 && !this.stalled) this.drop(.55 / 60, 1);   // the jet helps a little, the pilot still has to pull
    this.cloud = this.cloud + (clamp(cloudiness(this.world.clouds, p.pos) * 2.2, 0, 1) - this.cloud) * .12;
  }
  poseJet(dt, load) {
    const p = this.p, j = this.jet, u = j.userData; j.position.copy(p.pos); j.quaternion.copy(p.q); j.updateMatrixWorld();
    const f = (.75 + this.boosting * 1.15) * (1 - this.braking * .6) + Math.random() * .16; u.flames.forEach((m, i) => m.scale.set(1, 1, f * (i >= u.outer ? .9 : 1))); u.glows.forEach((g) => g.scale.setScalar(3.4 + this.boosting * 3.6 + Math.random() * .5));
    u.tips.forEach((t, i) => this.fx.feed(this.ribs[i], a.copy(t).applyMatrix4(j.matrixWorld), dt, clamp(.1 + load * .95 + this.boosting * .4, 0, 1)));
    if (load > .8 && !this.stalled && Math.random() < dt * 40) { a.set((Math.random() - .5) * 7, .9, 1).applyMatrix4(j.matrixWorld); this.fx.p(a.x, a.y, a.z, p.vel.x * .8, p.vel.y * .8, p.vel.z * .8, .22, 2, 8, [1, .93, .9], .3); }   // vapour off the wings
  }

  // ---------------------------------------------------------------- targeting and weapons
  weapons(dt) {
    const p = this.p, W = this.W; if (this.dead || this.result) { this.target = null; this.locked = false; this.lock = 0; input.missile = false; return; }
    let best = null, bs = 1e9; for (const d of this.drones) { b.subVectors(d.pos, p.pos); const L = b.length(); d.dist = L; const ang = Math.acos(clamp(b.dot(p.fwd) / L, -1, 1)); d.ang = ang; if (L > W.range * 1.05 || ang > .42) continue; const s = ang * 900 + L * .35 - (d === this.target ? 130 : 0) - (d.must ? 60 : 0); if (s < bs) { bs = s; best = d; } }
    if (best !== this.target) { this.target = best; this.lock = 0; this.locked = false; this.tk = 0; }
    if (best && best.ang < .38 && this.ammo > 0) { const was = this.lock; this.lock = Math.min(1, this.lock + dt / W.lock); this.tk = (this.tk || 0) - dt; if (!this.locked && this.tk <= 0) { this.tk = .13; play('tick'); } if (this.lock >= 1 && was < 1) { this.locked = true; play('lock'); buzz(18); } }
    else { this.lock = Math.max(0, this.lock - dt * 2); if (this.lock < 1) this.locked = false; }
    // guns: rounds bend towards the lead point when the nose is close to it
    this.gunT -= dt; if (input.fire && this.gunT <= 0) {
      this.gunT = .085; this.side = -(this.side || 1); this.shots++; const from = b.set(this.side * 1.9, -.1, -5).applyMatrix4(this.jet.matrixWorld).clone(), dir = p.fwd.clone(), t = this.target;
      if (t) { const tof = t.pos.distanceTo(from) / 1000; c.copy(t.pos).addScaledVector(t.vel, tof).sub(from).normalize(); const off = Math.acos(clamp(c.dot(dir), -1, 1)); if (off < .22) dir.lerp(c, off < .15 ? .97 : .6).normalize(); }
      dir.x += (Math.random() - .5) * .008; dir.y += (Math.random() - .5) * .008; this.bullets.push({ p: from, v: dir.multiplyScalar(1000), life: 1.15, w: 1.5, len: 26, col: MINE, foe: false, dmg: 5.4 }); play('gun'); this.fx.p(from.x, from.y, from.z, p.vel.x, p.vel.y, p.vel.z, .06, 5, 3, [1, .75, .35], .8, 1);
    }
    if (this.ammo < this.maxAmmo) { this.reload += dt; if (this.reload >= W.reload) { this.reload = 0; this.ammo++; } }
    if (input.missile) { input.missile = false; if (this.locked && this.ammo > 0 && this.target) {
      const tg = W.n > 1 ? this.drones.filter((d) => d.dist < W.range && d.ang < .75).sort((x, y) => (y === this.target) - (x === this.target) || x.ang - y.ang) : [this.target];
      for (let i = 0; i < W.n; i++) { b.set((i % 2 ? 1 : -1) * (3 + i) * (this.ammo % 2 ? 1 : -1), -1.4, 0).applyMatrix4(this.jet.matrixWorld); c.copy(p.vel); if (W.n > 1) c.addScaledVector(rt.set(1, 0, 0).applyQuaternion(p.q), (i - 1.5) * 70).addScaledVector(p.up, 40 * (i % 2)); this.launch(false, tg[i % tg.length], b, c); }
      this.ammo--; this.lock = .25; this.locked = false; buzz(35); } else this.onEvent('nolock', this.ammo ? 'Hold a target in the ring to lock on' : 'Missiles reloading'); }
  }
  launch(foe, target, pos, vel) { const m = this.missiles.find((x) => !x.on && x.foe === foe); if (!m) return; m.on = true; m.t = 0; m.tg = target; m.p.copy(pos); m.v.copy(vel).multiplyScalar(foe ? 1.1 : 1.25); if (m.v.length() < 60) m.v.set(0, 90, 0); m.m.visible = true; m.sm = 0; m.lost = false; play('missile', 1); this.shake = Math.max(this.shake, foe ? 0 : .18); }
  moveShots(dt) {
    const p = this.p, B = this.bullets, live = !this.dead && !this.result;
    for (let i = B.length - 1; i >= 0; i--) {
      const o = B[i]; o.life -= dt; b.copy(o.p); o.p.addScaledVector(o.v, dt); let dead = o.life <= 0;
      if (!dead && !o.foe && !o.ally) for (const d of this.drones) if (segDist(b, o.p, d.pos) < d.T.r) { dead = true; this.hits++; this.hitT = .16; this.fx.spark(o.p.lerp(d.pos, .5), 3, [1, .8, .4]); play('hit'); this.damage(d, o.dmg); break; }
      if (!dead && o.p.y < Math.max(0, heightAt(o.p.x, o.p.z))) { dead = true; if (!o.foe) this.fx.p(o.p.x, o.p.y + 2, o.p.z, 0, 20, 0, .5, 4, 15, this.world.id === 'islands' || this.world.id === 'ice' ? [.85, .92, .96] : [.72, .45, .33], .6); }
      if (!dead && o.foe && live && segDist(b, o.p, p.pos) < 6) { dead = true; this.hurt(o.dmg); this.fx.spark(o.p, 5); }
      if (dead) { B[i] = B[B.length - 1]; B.pop(); }
    }
    this.incoming = false; this.inc = null;
    for (const m of this.missiles) {
      if (!m.on) continue; m.t += dt; const W = this.W, tgt = m.foe ? (live ? p : null) : m.tg, sp = clamp(m.v.length() + dt * 260, 0, m.foe ? 268 : W.speed), alive = m.foe ? tgt : tgt && !tgt.gone && this.drones.includes(tgt);
      if (!m.foe && !alive && !m.lost) m.tg = this.drones.find((d) => d.pos.distanceTo(m.p) < 500 && !d.gone) || null;
      if (alive && !m.lost) {
        c.copy(tgt.pos).addScaledVector(tgt.vel, Math.min(1, tgt.pos.distanceTo(m.p) / 500) * .6).sub(m.p); const L = c.length(); c.divideScalar(L); n.copy(m.v).normalize(); const ang = Math.acos(clamp(n.dot(c), -1, 1));
        const max = (m.foe ? 1.12 : W.turn + m.t) * dt; if (ang > 1e-4) n.lerp(c, Math.min(1, max / ang)).normalize(); m.v.copy(n).multiplyScalar(sp);
        // enemy missiles are beaten by a hard turn, or by hiding in cloud
        if (m.foe && m.t > .8) { if (ang > 1.2 || this.cloud > .55) { m.lost = true; this.score += 50; this.onEvent('note', this.cloud > .55 ? 'Lost you in the cloud +50' : 'Missile dodged +50'); this.call('dodge'); } }
        if (m.foe && !m.lost) { this.incoming = true; this.inc = m; }
        if (L < (m.foe ? 11 : m.tg.T.r + 8)) { this.kill(m); this.fx.boom(m.p, .5); if (m.foe) { this.hurt(20); play('boom', .6); } else this.damage(tgt, W.dmg); continue; }
      } else m.v.setLength(sp);
      m.p.addScaledVector(m.v, dt); m.m.position.copy(m.p); m.m.quaternion.setFromUnitVectors(FWD, n.copy(m.v).normalize());
      m.sm -= dt; while (m.sm <= 0) { m.sm += W.n > 1 && !m.foe ? .03 : .018; this.fx.smoke(c.copy(m.p).addScaledVector(n, -4 - Math.random() * 4), m.foe ? 3 : 3.4, 1.6, 2); }
      if (m.t > (m.foe ? 7 : 4.8) || m.lost && m.t > 4 || m.p.y < Math.max(0, heightAt(m.p.x, m.p.z)) && m.t > .3) { this.fx.boom(m.p, .4); play('boom', .25); this.kill(m); }
    }
  }
  kill(m) { m.on = false; m.m.visible = false; }
  damage(d, dmg, ally) {
    if (d.gone) return; d.hp -= dmg; d.hurt = 1; if (d.hp > 0) return; d.gone = true; const T = d.T;
    if (!ally) { this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 8; const pts = T.score * Math.min(this.combo, 5); this.score += pts; this.onEvent('kill', { name: T.name, pts, combo: this.combo }); this.call(this.combo >= 3 ? 'streak' : 'kill'); buzz(45); this.freeze = .05; }
    this.kills++; if (d.must) this.need++; this.drones.splice(this.drones.indexOf(d), 1);
    const k = d.type === 'core' ? 3 : d.type === 'engine' ? 2 : T.big || T.site ? 1.6 : 1.1; this.fx.boom(d.pos, k); const near = clamp(1.2 - d.pos.distanceTo(this.p.pos) / 1200, .3, 1); play('boom', near); this.shake = Math.max(this.shake, near * .3 * k);
    if (T.site || T.part) { this.bin(d); d.burn = 14; if (T.part && d.type !== 'core') this.boss.burn.push(d.off); if (T.site) (this.fires ||= []).push({ p: d.pos.clone(), t: 0 }); }
    else { this.fx.drop(d.rib); d.t = 0; d.spin = (Math.random() < .5 ? -1 : 1) * (4 + Math.random() * 4); this.wrecks.push(d); }     // the wreck spirals down
    if (d.type === 'engine') this.patch(.18);
    if (d.type === 'engine' && !this.drones.some((x) => x.type === 'engine')) { this.add('core', {}, (x) => (x.off = LEV.core)); this.moveBoss(0); this.onEvent('radio', this.mission.core); this.onEvent('wave', 'The core is open'); }
    if (d.type === 'core') { this.boss.fall = .001; for (const x of [...this.drones]) if (x.T.part) this.damage(x, 1e4, true); }
    if (this.need >= this.musts) this.slowT = 1.5;
  }
  patch(k) { if (!this.dead) this.hull = Math.min(this.hullMax, this.hull + this.hullMax * k); }
  hurt(x, crash) {
    if (this.dead || this.result === 'win' || (crash && x < 900 && this.sinceHit < .6)) return; const was = this.hull; this.hull -= x; this.sinceHit = 0; this.flash = Math.min(1, this.flash + x / 18); this.shake = Math.max(this.shake, Math.min(1, .2 + x / 40)); play('hurt'); buzz(x > 10 ? 90 : 30);
    if (this.hull <= 0) { this.hull = 0; this.dead = true; this.crashed = x > 900; this.jet.visible = false; this.fx.boom(this.p.pos, 1.8); play('boom'); this.shake = 1.1; this.ribs.forEach((r) => this.fx.drop(r)); this.finish('down'); }
    else if (was > this.hullMax * .3 && this.hull <= this.hullMax * .3) this.call('low', true);
  }
  // short radio calls, spaced out so they never pile up
  call(k, force) { if (!force && (this.t < this.callT || this.said[k] > this.t)) return; this.callT = this.t + 5; this.said[k] = this.t + (k === 'kill' ? 7 : 14); this.onEvent('call', any(CALLS[k])); }

  // ---------------------------------------------------------------- drones
  ai(dt) {
    const p = this.p, quiet = this.dead || this.result;
    if (this.fires) for (const f of this.fires) { f.t += dt; if (f.t < 25 && Math.random() < dt * 14) this.fx.p(f.p.x, f.p.y - 8, f.p.z, 6, 22, 0, 2.8, 9, 34, [.13, .09, .12], .5); if (f.t < 9 && Math.random() < dt * 14) this.fx.p(f.p.x + (Math.random() - .5) * 12, f.p.y - 10, f.p.z, 0, 16, 0, .6, 13, 4, [1, .42, .1], .9, 1); }
    for (const d of this.drones) {
      const T = d.T; b.subVectors(p.pos, d.pos); const L = b.length(); d.stT -= dt; d.wt -= dt; d.gun -= dt; d.msl -= dt; d.hurt = Math.max(0, d.hurt - dt * 6); d.obj.userData.mat.emissiveIntensity = (d.type === 'core' ? .8 + .3 * Math.sin(this.t * 7) : .55) + d.hurt * 2.4; let face = 1;
      if (d.hp < T.hp * .5) { d.smokeT -= dt; if (d.smokeT <= 0) { d.smokeT = .05; this.fx.smoke(d.pos, 4, 1, 1); } }
      if (T.site || T.part) { if (T.gun) d.obj.rotation.y = Math.atan2(-b.x, -b.z); }
      else { dirOf(d.yaw, d.pitch, a); face = a.dot(b) / L; this.pilot(d, L, face, quiet, dt); }
      if (quiet) continue;
      const clear = L < (T.site ? 760 : 850) && this.sees(d.pos, p.pos);
      if (T.gun && d.gun <= 0 && clear && (T.big || T.site || T.part || face > .955) && !(d.flip ? b.y > 20 : T.part && b.y < -20)) {
        const [v, rounds, dmg] = T.gun, orb = T.big || T.site || T.part; d.burst = d.burst > 0 ? d.burst - 1 : rounds; d.gun = d.burst ? .13 : orb ? 2.7 : T.ace ? 1.3 : 2;
        c.copy(p.pos).addScaledVector(p.vel, L / v * .85).sub(d.pos).normalize(); const sprd = this.cloud > .5 ? .25 : .06; c.x += (Math.random() - .5) * sprd; c.y += (Math.random() - .5) * sprd; c.z += (Math.random() - .5) * sprd;
        this.bullets.push({ p: d.pos.clone(), v: c.clone().multiplyScalar(v), life: 2.7, w: orb ? 5 : 3, len: orb ? 13 : 18, col: orb ? ORB : FOE, foe: true, dmg });
      }
      if (T.msl && d.msl <= 0 && clear && L > 260 && (T.site || face > .86) && this.cloud < .5 && !this.incoming) { d.msl = T.msl + Math.random() * 4; this.launch(true, p, d.pos, d.vel); this.incoming = true; this.onEvent('warn', 'Missile! Turn hard'); this.call('missile', true); }
    }
  }
  pilot(d, L, face, quiet, dt) {
    const p = this.p, T = d.T; let sp = T.v;
    if (T.big) { if (d.wt <= 0 || d.wp.distanceToSquared(d.pos) < 14000) { d.wt = 9; const an = p.yaw + (Math.random() - .5) * 1.7, R = 420 + Math.random() * 350; d.wp.set(p.pos.x - Math.sin(an) * R, 390 + Math.random() * 130, p.pos.z - Math.cos(an) * R); } }
    else {
      if (d.stT <= 0) { const busy = this.drones.filter((x) => x.st === 'hunt').length; d.st = d.st === 'hunt' || quiet || (busy >= (this.wave > 0 ? 3 : 2) && !T.ace) ? 'roam' : 'hunt'; d.stT = d.st === 'hunt' ? (T.msl ? 8 : 5) : (T.ace ? 2.5 : 4) + Math.random() * 4; d.wt = 0; }
      if (d.st === 'hunt') { if (T.msl && face < .3) d.wp.copy(p.pos).addScaledVector(p.fwd, -170); else d.wp.copy(p.pos).addScaledVector(p.vel, clamp(L / 420, 0, .8)); d.wp.y = Math.max(d.wp.y, 90); if (L < 130) { d.st = 'roam'; d.stT = 4; d.wt = 0; } }
      else if (d.wt <= 0 || (d.wp.x - d.pos.x) ** 2 + (d.wp.z - d.pos.z) ** 2 < 8000) {
        // roam: run down the valleys, biased to stay in front of the player
        d.wt = 5; let best = null, bs = 1e9; const N = this.world.nodes, fx = p.pos.x - Math.sin(p.yaw) * 500, fz = p.pos.z - Math.cos(p.yaw) * 500;
        for (let k = 0; k < 26; k++) { const w = N[(Math.random() * N.length) | 0], dx = w.x - d.pos.x, dz = w.z - d.pos.z, D = Math.hypot(dx, dz) || 1, s = Math.abs(D - 440) + (1 - (dx * a.x + dz * a.z) / D) * 260 + Math.hypot(w.x - fx, w.z - fz) * .75; if (s < bs) { bs = s; best = w; } }
        d.wp.set(best.x, Math.max(0, heightAt(best.x, best.z)) + 110 + Math.random() * (T.msl ? 480 : 260), best.z);
      }
      if (d.st === 'roam' && L < 330 && face < 0) sp *= 1.14;      // chased: open the throttle and weave
    }
    if (L > 1000) sp *= 1.7;
    this.steer(d, d.wp, sp, T.turn, T.big ? 0 : T.ace ? .5 : .3, dt); d.obj.position.copy(d.pos); d.obj.rotation.set(d.pitch, d.yaw, d.roll * (T.big ? .7 : 1.05), 'YXZ'); this.fx.feed(d.rib, d.pos, dt);
  }
  steer(d, wp, sp, turn, weave, dt) {
    c.subVectors(wp, d.pos); dirOf(d.yaw, 0, a); const wy = Math.atan2(-c.x, -c.z) + Math.sin(this.t * 1.7 + (d.ph || 0)) * weave; let w = Math.atan2(c.y, Math.hypot(c.x, c.z));
    for (const s of [.5, 1, 1.6]) { const D = sp * s, h = Math.max(0, heightAt(d.pos.x + a.x * D, d.pos.z + a.z * D)) + 34; w = Math.max(w, Math.atan2(h - d.pos.y, D) + .05); }
    const tr = clamp(wrap(wy - d.yaw) * 2, -1, 1) * turn; d.yaw = wrap(d.yaw + tr * dt); d.pitch = damp(d.pitch, clamp(w, -.8, 1.15), 2.4, dt); d.roll = damp(d.roll, tr, 4, dt); dirOf(d.yaw, d.pitch, d.vel).multiplyScalar(sp); d.pos.addScaledVector(d.vel, dt); d.pos.y = Math.max(d.pos.y, heightAt(d.pos.x, d.pos.z) + 14, 14);
  }
  sees(f, t) { for (let k = 1; k < 7; k++) { const u = k / 7; if (heightAt(f.x + (t.x - f.x) * u, f.z + (t.z - f.z) * u) > f.y + (t.y - f.y) * u + 3) return false; } return true; }

  // ---------------------------------------------------------------- your squadron
  slot(f, o) { const p = this.p; return o.set(p.pos.x + Math.cos(p.yaw) * f.side * 38 + Math.sin(p.yaw) * -14, p.pos.y + 5, p.pos.z - Math.sin(p.yaw) * f.side * 38 + Math.cos(p.yaw) * -14); }
  wing(dt) {
    const p = this.p, duel = this.drones.some((d) => d.T.ace);
    this.allies.forEach((f, i) => {
      let t = null, bs = 1e9; if (!duel && !this.result) for (const d of this.drones) { if (d === this.target || d.type === 'core') continue; const s = d.pos.distanceTo(f.pos) + (d === f.tg ? -200 : 0) + (this.allies[1 - i].tg === d ? 500 : 0) + (d.T.site ? 400 : 0); if (s < bs && s < 1500) { bs = s; t = d; } } f.tg = t;
      let sp = 150, near = 0; if (t) { b.copy(t.pos).addScaledVector(t.vel, .5); if (t.T.site || t.T.part) b.y += 90; near = t.pos.distanceTo(f.pos); if (near < 150) f.away = 3; if ((f.away = (f.away || 0) - dt) > 0) b.copy(f.pos).addScaledVector(dirOf(f.yaw, .2, n), 400); }
      else { this.slot(f, b); const L = b.distanceTo(f.pos); if (duel) b.y += 260; sp = clamp(p.speed + L * .6 - 10, 90, 330); b.addScaledVector(p.vel, clamp(L / 200, .5, 1.2)); }
      this.steer(f, b, sp, 1.5, 0, dt); f.obj.position.copy(f.pos); f.obj.rotation.set(f.pitch, f.yaw, f.roll * .9, 'YXZ');
      f.gun -= dt; if (t && f.gun <= 0 && near < 520 && !(f.away > 0)) { dirOf(f.yaw, f.pitch, n); c.subVectors(t.pos, f.pos).normalize(); if (n.dot(c) > .93) { f.burst = f.burst > 0 ? f.burst - 1 : 8; f.gun = f.burst ? .1 : 2.4; this.bullets.push({ p: f.pos.clone(), v: c.clone().multiplyScalar(900), life: near / 900, w: 1.4, len: 22, col: MINE, ally: true }); if (t.hp > t.T.hp * .3 || !t.must) this.damage(t, .9, true); } }   // they soften targets up; the finish is yours
      f.obj.userData.flames.forEach((m) => (m.scale.z = .8 + Math.random() * .2));
    });
  }
  // ---------------------------------------------------------------- the mothership
  moveBoss(dt) {
    const B = this.boss; if (!B) return; B.t += dt; B.burn ||= [];
    if (!B.fall) { B.yaw += dt * .035; B.pos.x += -Math.sin(B.yaw) * 24 * dt; B.pos.z += -Math.cos(B.yaw) * 24 * dt; B.pos.y = 620 + Math.sin(B.t * .4) * 8; }
    else if (B.pos.y > -60) { B.fall += dt; B.pos.y -= B.fall * B.fall * 9 * dt + 4 * dt; B.pos.x += -Math.sin(B.yaw) * 30 * dt; B.pos.z += -Math.cos(B.yaw) * 30 * dt; if (Math.random() < dt * 7) { a.set((Math.random() - .5) * 400, 10, (Math.random() - .5) * 140).applyAxisAngle(Y, B.yaw).add(B.pos); this.fx.boom(a, 1 + Math.random()); play('boom', .7); this.shake = Math.max(this.shake, .3); } }
    this.lev.position.copy(B.pos); this.lev.rotation.set(-Math.min(.22, B.fall * .03), B.yaw, Math.min(.35, B.fall * .05), 'YXZ'); this.lev.updateMatrixWorld();
    for (const d of this.drones) if (d.T.part) { d.pos.set(...d.off).applyMatrix4(this.lev.matrixWorld); d.vel.set(-Math.sin(B.yaw) * 24, 0, -Math.cos(B.yaw) * 24); d.obj.position.copy(d.pos); if (d.type === 'engine') d.obj.rotation.set(0, B.yaw, 0); if (d.flip) d.obj.rotation.z = Math.PI; }
    for (const o of B.burn) if (Math.random() < dt * 11) { a.set(...o).applyMatrix4(this.lev.matrixWorld); this.fx.p(a.x, a.y, a.z, Math.sin(B.yaw) * 20, 14, Math.cos(B.yaw) * 20, 2.6, 14, 46, [.12, .08, .12], .55); if (Math.random() < .5) this.fx.p(a.x, a.y, a.z, 0, 6, 0, .5, 26, 8, [1, .42, .1], .9, 1); }
  }
  moveWrecks(dt) {
    for (let i = this.wrecks.length - 1; i >= 0; i--) { const d = this.wrecks[i]; d.t += dt; d.vel.y -= 95 * dt; d.pos.addScaledVector(d.vel, dt); d.obj.position.copy(d.pos); d.obj.rotation.z += d.spin * dt; d.obj.rotation.x -= .5 * dt; d.obj.userData.mat.emissiveIntensity = 1.2;
      if (Math.random() < dt * 40) this.fx.smoke(d.pos, 6, 1.6, 1); if (Math.random() < dt * 36) this.fx.p(d.pos.x, d.pos.y, d.pos.z, 0, 0, 0, .3, 9, 3, [1, .45, .1], .9, 1);
      if (d.t > 5 || d.pos.y < Math.max(0, heightAt(d.pos.x, d.pos.z))) { this.fx.boom(d.pos, .8); play('boom', .35); this.bin(d); this.wrecks.splice(i, 1); } }
  }

  // ---------------------------------------------------------------- mission flow
  left() {   // what is still to do, for the counter under the clock
    const l = this.drones.filter((d) => d.must), n = this.musts - this.need, k = l[0]; if (!k) return n ? 'Next wave' : ''; if (k.type === 'core') return 'Destroy the core'; if (k.type === 'magpie') return 'Shoot down Magpie'; const w = NICE[k.type]; return `${n - (k.type === 'engine' ? 1 : 0)} ${n - (k.type === 'engine' ? 1 : 0) === 1 ? w.slice(0, -1) : w} left`;
  }
  rules(dt, real) {
    this.sinceHit += dt; this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
    if (!this.dead && !this.result && this.sinceHit > 6) this.hull = Math.min(this.hullMax, this.hull + dt * 2.5);
    if (this.result) { this.endT += real; return; }
    this.warnT -= dt; if (this.incoming && this.warnT <= 0) { this.warnT = .34; play('warn'); }
    const W = this.mission.waves; this.time -= dt; if (this.time < 30 && !this.said.time) { this.said.time = 1e9; this.onEvent('call', CALLS.time[0]); }
    if (this.need >= this.musts) { this.bonus = { time: Math.round(this.time) * 20, hull: Math.round(this.hull / this.hullMax * 100) * 10 }; this.score += this.bonus.time + this.bonus.hull; this.finish('win'); }
    else if (this.time <= 0) { this.time = 0; this.finish('time'); }
    else if (!this.drones.some((d) => d.must) && this.wave < W.length - 1) { this.waveT -= dt; if (this.waveT <= 0) { this.wave++; this.waveT = 2.2; const w = W[this.wave]; this.spawnWave(w); this.onEvent('radio', w.say); if (this.wave) this.patch(.35); if (this.wave) this.onEvent('wave', this.wave === W.length - 1 ? 'Last wave' : `Wave ${this.wave + 1}`); } }
  }
  finish(r) {
    this.result = r; this.endT = 0; this.stars = r !== 'win' ? 0 : 1 + (this.hull >= this.hullMax * .7) + (this.time >= this.timeMax * .5);
    this.credits = Math.round(this.score / (r === 'win' ? 10 : 22) / 10) * 10; this.onEvent('end', r); this.onEvent('radio', r === 'win' ? this.mission.win : r === 'time' ? CALLS.late : [any(CALLS.down)], true);
  }

  // ---------------------------------------------------------------- chase camera
  placeCam(dt, snap) {
    const p = this.p, cam = this.cam;
    if (this.mode === 'menu') { const h = this.show, e = (1 - (this.reveal = Math.min(1, (this.reveal ?? 1) + dt / 1.1))) ** 3, o = p.yaw + (h ? this.t * .45 : .62 + Math.sin(this.t * .13) * .16) - e * 2.4, R = (h ? 29 : 31) * (1 + e * 1.6); cam.up.copy(Y); a.set(p.pos.x + Math.sin(o) * R, p.pos.y + (h ? 6 : 3.6) + Math.sin(this.t * .21) * 1.5, p.pos.z + Math.cos(o) * R); cam.position.copy(a); if (h) { cam.lookAt(p.pos.x + Math.cos(o) * 2.6, p.pos.y - .5, p.pos.z - Math.sin(o) * 2.6); } else { dirOf(p.yaw, 0, b); cam.lookAt(p.pos.x + b.x * 4, p.pos.y + 5.6, p.pos.z + b.z * 4); } cam.fov = 48; cam.updateProjectionMatrix(); this.camPos.copy(a); return; }
    if (this.dead) { this.camPos.y += dt * 7; const o = this.endT * .25; cam.up.copy(Y); cam.position.copy(this.camPos); cam.position.x += Math.sin(o) * 6; cam.position.y = Math.max(cam.position.y, heightAt(cam.position.x, cam.position.z) + 8); cam.lookAt(p.pos); return this.jolt(cam); }
    if (this.boss?.fall && this.result) { cam.up.copy(Y); this.camPos.addScaledVector(p.vel, dt * .25); cam.position.copy(this.camPos); q1.setFromRotationMatrix(M4.lookAt(cam.position, this.boss.pos, Y)); cam.quaternion.slerp(q1, 1 - Math.exp(-2.2 * dt)); return this.jolt(cam); }
    const k = settings.easy ? 0 : 1; if (k) q2.copy(p.q); else q2.setFromEuler(eu.set(p.pitch * .9, p.yaw, p.roll * .34, 'YXZ'));
    if (snap) this.cq.copy(q2); else this.cq.slerp(q2, 1 - Math.exp(-(k ? 5.2 : 9) * dt)); up.set(0, 1, 0).applyQuaternion(this.cq); a.set(0, 0, -1).applyQuaternion(this.cq);
    b.copy(p.pos).addScaledVector(a, -(33 + this.boosting * 6 - this.braking * 5)).addScaledVector(up, 10.4); b.y = Math.max(b.y, heightAt(b.x, b.z) + 5, 4);
    this.camPos.copy(b); cam.position.copy(b); cam.up.copy(up); c.copy(p.pos).addScaledVector(a, 260).addScaledVector(up, 1); cam.lookAt(c);
    const f = 56 + this.boosting * 15 - this.braking * 4; if (Math.abs(cam.fov - f) > .02) { cam.fov = snap ? f : damp(cam.fov, f, 6, dt); cam.updateProjectionMatrix(); } this.jolt(cam);
  }
  jolt(cam) { const s = this.shake * this.shake; if (s > .001) { cam.rotateX(Math.sin(this.t * 71) * s * .05); cam.rotateY(Math.sin(this.t * 57 + 2) * s * .05); cam.rotateZ(Math.sin(this.t * 49 + 4) * s * .06); } }
}
const M4 = new THREE.Matrix4(), RIGHT = new THREE.Vector3(1, 0, 0), FRONT = new THREE.Vector3(0, 0, 1), MINE = new THREE.Color(3, 2.3, 1.1), FOE = new THREE.Color(3, .5, .35), ORB = new THREE.Color(3, 1.1, .3);
// How blocked the view is when setting off from a canyon node, 0 = clear run towards the sun.
function openRun(nd, dx, dz) { const k = dz < 0 ? 1 : -1; let bad = 0; for (let s = 60; s <= 780; s += 60) bad += Math.max(0, heightAt(nd.x + dx * k * s, nd.z + dz * k * s) - 90) / 200; return bad; }
const sd = V(), se = V();
function segDist(p0, p1, q) { sd.subVectors(p1, p0); se.subVectors(q, p0); const t = clamp(se.dot(sd) / (sd.lengthSq() || 1), 0, 1); return sd.multiplyScalar(t).sub(se).length(); }
