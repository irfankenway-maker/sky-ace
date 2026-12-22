import * as THREE from 'three';
import { ARENA, CLOUD_Y, heightAt, normalAt, cloudiness } from './world.js';
import { makeJet, makeDrone, makeMissile } from './models.js';
import { play } from './audio.js';
import { input, buzz } from './input.js';

const V = () => new THREE.Vector3();
const a = V(), b = V(), c = V(), n = V();
const clamp = (x, l, h) => Math.max(l, Math.min(h, x));
const damp = (x, t, k, dt) => x + (t - x) * (1 - Math.exp(-k * dt));
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
export const dirOf = (yaw, pitch, o) => o.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));

export const MISSION = 180;
const TYPES = {
  dart:   { hp: 32,  r: 17, v: 118, turn: 1.0,  score: 100, trail: '#ff8f6a', name: 'Dart' },
  mantis: { hp: 150, r: 30, v: 78,  turn: 0.42, score: 300, trail: '#ffc27a', name: 'Mantis' },
  viper:  { hp: 82,  r: 18, v: 138, turn: 1.12, score: 400, trail: '#ff5c96', name: 'Viper' },
};
const WAVES = [
  { say: 'Four Darts in the canyon', kind: ['dart', 'dart', 'dart', 'dart'] },
  { say: 'Mantis gunships ahead', kind: ['mantis', 'mantis', 'dart', 'dart'] },
  { say: 'Vipers. They carry missiles', kind: ['viper', 'viper', 'dart', 'dart', 'dart'] },
  { say: 'Last wave. Clear the sky', kind: ['viper', 'viper', 'viper', 'mantis', 'dart'] },
];
export const TOTAL = WAVES.reduce((s, w) => s + w.kind.length, 0);
const LOCK_T = 0.8, MAX_AMMO = 4, RELOAD = 5;

export class Game {
  constructor(scene, world, fx, cam) {
    Object.assign(this, { scene, world, fx, cam });
    this.jet = makeJet(); scene.add(this.jet);
    this.pool = { dart: [], mantis: [], viper: [] };
    this.missiles = Array.from({ length: 8 }, (_, i) => { const m = makeMissile(i < 4 ? '#5ff0d8' : '#ff4a5e'); scene.add(m); return { m, on: false, foe: i >= 4, p: V(), v: V() }; });
    this.p = { pos: V(), yaw: 0, pitch: 0, roll: 0, vel: V(), sx: 0, sy: 0, speed: 130 };
    this.drones = []; this.wrecks = []; this.bullets = []; this.shake = 0; this.cq = new THREE.Quaternion(); this.camPos = V(); this.look = V();
    this.mode = 'menu'; this.t = 0; this.onEvent = () => {}; this.ribs = [];
    this.reset();
  }
  reset() {
    const p = this.p, w = this.world;
    for (const d of this.drones) this.retire(d);
    for (const d of this.wrecks) d.obj.visible = false;
    this.drones.length = this.wrecks.length = this.bullets.length = 0; for (const m of this.missiles) { m.on = false; m.m.visible = false; }
    this.fx.clear();
    // begin low, inside a canyon that runs towards the sun
    let best = null, bs = 1e9;
    for (const nd of w.nodes) { const [dx, dz] = w.canyonDir(nd.x, nd.z), s = (1 - Math.abs(dz)) * 1500 + Math.abs(nd.x) + Math.abs(nd.z - 1250) + openRun(nd, dx, dz) * 900 + (w.arches.some((A) => Math.hypot(A.x - nd.x, A.z - nd.z) < 620) ? 1500 : 0); if (s < bs) { bs = s; best = nd; } }
    const [dx, dz] = w.canyonDir(best.x, best.z), k = dz < 0 ? 1 : -1;
    p.pos.set(best.x, 165, best.z); p.yaw = Math.atan2(-dx * k, -dz * k); p.pitch = 0.05; p.roll = 0; p.sx = p.sy = 0; p.speed = 130;
    Object.assign(this, { hull: 100, sinceHit: 9, ammo: MAX_AMMO, reload: 0, boost: 1, boostLock: false, boosting: 0, gunT: 0, time: MISSION, score: 0, kills: 0, wave: -1, waveT: 2.2, target: null, lock: 0, locked: false, cloud: 0, slow: 1, slowT: 0, out: 0, warnT: 0, pull: false, incoming: false, endT: 0, result: null, hits: 0, shots: 0, combo: 0, comboT: 0, archN: 0, flash: 0, freeze: 0, dead: false });
    this.jet.visible = true;
    this.ribs = [this.fx.ribbon('#fff0df', .55, .75), this.fx.ribbon('#fff0df', .55, .75)];
    this.placeCam(1, true);
  }
  start() { this.reset(); this.mode = 'play'; }
  menu() { this.reset(); this.mode = 'menu'; this.p.pos.y = 470; }

  spawn(type) {
    const T = TYPES[type], p = this.p; let obj = this.pool[type].pop(); if (!obj) { obj = makeDrone(type); this.scene.add(obj); } obj.visible = true;
    const d = { type, T, obj, hp: T.hp, pos: V(), yaw: 0, pitch: 0, roll: 0, vel: V(), wp: V(), wt: 0, st: 'roam', stT: 3 + Math.random() * 3, gun: 1 + Math.random() * 2, msl: 4 + Math.random() * 3, burst: 0, hurt: 0, rib: this.fx.ribbon(T.trail, type === 'mantis' ? 1.6 : 1, .7), smokeT: 0, ph: Math.random() * 6 };
    const i = this.drones.length, ang = p.yaw + (i % 2 ? 1 : -1) * (.12 + .16 * (i >> 1)) + (Math.random() - .5) * .1, R = 640 + i * 90;
    d.pos.set(p.pos.x - Math.sin(ang) * R, 0, p.pos.z - Math.cos(ang) * R);
    const l = Math.hypot(d.pos.x, d.pos.z); if (l > ARENA * .9) { d.pos.x *= ARENA * .9 / l; d.pos.z *= ARENA * .9 / l; }
    d.pos.y = Math.max(heightAt(d.pos.x, d.pos.z) + 90, type === 'mantis' ? 400 : 230); d.yaw = p.yaw + (Math.random() - .5); d.wp.copy(d.pos); this.drones.push(d);
  }
  retire(d) { d.obj.visible = false; this.pool[d.type].push(d.obj); this.fx.drop(d.rib); }

  // ---------------------------------------------------------------- per-step update
  step(dt) {
    this.t += dt;
    if (this.mode === 'menu') { this.menuFly(dt); return; }
    if (this.slowT > 0) { this.slowT -= dt; this.slow = this.slowT > 0 ? .32 : 1; }
    const real = dt; if (this.freeze > 0) { this.freeze -= dt; dt = 0; } else dt *= this.slow;   // a beat of stillness on each kill
    if (!this.dead) this.fly(dt); else { this.p.pos.addScaledVector(this.p.vel, 0); }
    this.weapons(dt); this.ai(dt); this.moveShots(dt); this.fly2(dt); this.rules(dt, real);
    this.shake = Math.max(0, this.shake - real * 1.6); this.flash = Math.max(0, this.flash - real * 2.2);
    this.placeCam(real);
  }
  menuFly(dt) {
    const p = this.p; p.speed = 95;
    // follow a wide circle over the canyons with a lazy weave
    const ang = Math.atan2(p.pos.x, p.pos.z), r = Math.hypot(p.pos.x, p.pos.z), want = ang + Math.PI / 2 + clamp((r - 1300) / 900, -.8, .8);
    const e = wrap(want - p.yaw); p.sx = damp(p.sx, clamp(-e * .8 + Math.sin(this.t * .5) * .35, -.6, .6), 1.5, dt);
    p.yaw -= p.sx * .42 * dt; p.pitch = damp(p.pitch, clamp((430 + Math.sin(this.t * .3) * 40 - p.pos.y) / 300, -.2, .3), 1, dt); p.roll = damp(p.roll, -p.sx * 1.2, 2, dt);
    dirOf(p.yaw, p.pitch, p.vel).multiplyScalar(p.speed); p.pos.addScaledVector(p.vel, dt); this.boosting = .2; this.poseJet(dt); this.placeCam(dt);
  }
  fly(dt) {
    const p = this.p, end = this.result === 'win';
    // boost drains and refills; empty tank must recover a little first
    const wantB = input.boost && !this.boostLock && !end; if (wantB) { this.boost -= dt * .3; if (this.boost <= 0) { this.boost = 0; this.boostLock = true; } } else { this.boost = Math.min(1, this.boost + dt * .16); if (this.boost > .25) this.boostLock = false; }
    this.boosting = damp(this.boosting, wantB && this.boost > 0 ? 1 : 0, 5, dt);
    p.speed = damp(p.speed, 128 + this.boosting * 92, 2.2, dt);
    let ix = end ? 0 : input.x, iy = end ? .25 : input.y;
    // gently turned home at the edge of the map
    const r = Math.hypot(p.pos.x, p.pos.z); this.out = clamp((r - ARENA) / 260, 0, 1);
    if (this.out > 0) { const e = wrap(Math.atan2(p.pos.x, p.pos.z) - p.yaw); ix = ix * (1 - this.out) - clamp(e * 1.6, -1, 1) * this.out; }
    p.sx = damp(p.sx, ix, 7, dt); p.sy = damp(p.sy, iy, 7, dt);
    p.yaw = wrap(p.yaw - p.sx * (1.22 - this.boosting * .22) * dt);
    let want = p.sy * .98; if (p.pos.y > 1050) want = Math.min(want, -(p.pos.y - 1050) / 300);
    // terrain assist: ease the nose up when a wall or the floor is close ahead
    dirOf(p.yaw, 0, a); let need = -9; const base = p.pos.y;
    for (const s of [.35, .7, 1.05]) { const D = p.speed * s, h = heightAt(p.pos.x + a.x * D, p.pos.z + a.z * D) + 20; need = Math.max(need, Math.atan2(h - base, D)); }
    this.pull = need > p.pitch + .12 && need > .05; if (need > want) want = clamp(need + .08, -1.1, 1.15);
    p.pitch = damp(p.pitch, want, need > .3 ? 4.6 : 3.1, dt);
    p.roll = damp(p.roll, -p.sx * 1.18, 6, dt);
    dirOf(p.yaw, p.pitch, p.vel).multiplyScalar(p.speed); p.pos.addScaledVector(p.vel, dt);

    const h = heightAt(p.pos.x, p.pos.z) + 5; if (p.pos.y < h || p.pos.y < 6) {
      normalAt(p.pos.x, p.pos.z, n); p.pos.y = Math.max(h, 6) + 5; p.pos.addScaledVector(n, 7); p.pitch = Math.max(p.pitch, .55); if (n.y < .7) p.yaw = wrap(p.yaw + clamp(wrap(Math.atan2(-n.x, -n.z) - p.yaw), -.5, .5));
      this.hurt(16, true); this.fx.spark(p.pos, 14);
    }
    for (const A of this.world.arches) {
      const dx = p.pos.x - A.x, dz = p.pos.z - A.z; if (dx * dx + dz * dz > 62500) { A.side = 0; continue; }
      const s = Math.sign(dx * A.tx + dz * A.tz);
      if (A.side && s !== A.side && Math.abs(-dx * A.tz + dz * A.tx) < 105 && p.pos.y < 145 && this.t > A.cool && !end) { A.cool = this.t + 12; this.score += 250; this.archN++; play('arch'); this.onEvent('note', 'Arch run +250'); }
      A.side = s;
      for (const q of A.cols) { const d2 = (p.pos.x - q.x) ** 2 + (p.pos.y - q.y) ** 2 + (p.pos.z - q.z) ** 2, R = q.r + 5; if (d2 < R * R) { n.set(p.pos.x - q.x, p.pos.y - q.y, p.pos.z - q.z).normalize(); p.pos.addScaledVector(n, R - Math.sqrt(d2) + 3); p.pitch = n.y < 0 ? -.3 : .5; this.hurt(16, true); this.fx.spark(p.pos, 14); break; } }
    }
    this.cloud = damp(this.cloud, clamp(cloudiness(this.world.clouds, p.pos) * 2.2, 0, 1), 8, dt);
    this.poseJet(dt);
  }
  poseJet(dt) {
    const p = this.p, j = this.jet, u = j.userData; j.position.copy(p.pos); j.rotation.set(p.pitch + p.sy * .12, p.yaw - p.sx * .1, p.roll, 'YXZ'); j.updateMatrixWorld();
    const f = .75 + this.boosting * 1.15 + Math.random() * .16; u.flames.forEach((m, i) => { m.scale.set(1, 1, f * (i > 1 ? .9 : 1)); }); u.glows.forEach((g) => g.scale.setScalar(3.4 + this.boosting * 3.6 + Math.random() * .5));
    u.tips.forEach((t, i) => this.fx.feed(this.ribs[i], a.copy(t).applyMatrix4(j.matrixWorld), dt, clamp(.16 + Math.abs(p.sx) * .8 + this.boosting * .5, 0, 1)));
  }

  // ---------------------------------------------------------------- targeting and weapons
  weapons(dt) {
    const p = this.p; if (this.dead || this.result) { this.target = null; this.locked = false; this.lock = 0; input.missile = false; return; }
    dirOf(p.yaw, p.pitch, a); let best = null, bs = 1e9;
    for (const d of this.drones) { b.subVectors(d.pos, p.pos); const L = b.length(); d.dist = L; const ang = Math.acos(clamp(b.dot(a) / L, -1, 1)); d.ang = ang; if (L > 1150 || ang > .4) continue; const s = ang * 900 + L * .35 - (d === this.target ? 130 : 0); if (s < bs) { bs = s; best = d; } }
    if (best !== this.target) { this.target = best; this.lock = 0; this.locked = false; this.tk = 0; }
    if (best && best.ang < .36 && this.ammo > 0) { const was = this.lock; this.lock = Math.min(1, this.lock + dt / LOCK_T); this.tk = (this.tk || 0) - dt; if (!this.locked && this.tk <= 0) { this.tk = .13; play('tick'); } if (this.lock >= 1 && was < 1) { this.locked = true; play('lock'); buzz(18); } }
    else { this.lock = Math.max(0, this.lock - dt * 2); if (this.lock < 1) this.locked = false; }
    // guns: rounds bend towards the lead point when the nose is close to it
    this.gunT -= dt; this.muzzle = 0;
    if (input.fire && this.gunT <= 0) {
      this.gunT = .085; this.side = -(this.side || 1); this.shots++; this.muzzle = 1;
      const from = b.set(this.side * 1.9, -.1, -5).applyMatrix4(this.jet.matrixWorld).clone(), dir = a.clone();
      const t = this.target; if (t) { const tof = t.pos.distanceTo(from) / 1000; c.copy(t.pos).addScaledVector(t.vel, tof).sub(from).normalize(); const off = Math.acos(clamp(c.dot(dir), -1, 1)); if (off < .2) dir.lerp(c, off < .13 ? .97 : .6).normalize(); }
      dir.x += (Math.random() - .5) * .008; dir.y += (Math.random() - .5) * .008;
      this.bullets.push({ p: from, v: dir.multiplyScalar(1000), life: 1.15, w: 1.5, len: 26, col: MINE, foe: false, dmg: 5.2 }); play('gun'); this.fx.p(from.x, from.y, from.z, p.vel.x, p.vel.y, p.vel.z, .06, 5, 3, [1, .75, .35], .8, 1);
    }
    if (this.ammo < MAX_AMMO) { this.reload += dt; if (this.reload >= RELOAD) { this.reload = 0; this.ammo++; } }
    if (input.missile) { input.missile = false; if (this.locked && this.ammo > 0 && this.target) { this.launch(false, this.target, b.set((this.ammo % 2 ? 1 : -1) * 4.4, -1.4, 0).applyMatrix4(this.jet.matrixWorld), p.vel); this.ammo--; this.lock = .25; this.locked = false; buzz(35); } else this.onEvent('nolock', this.ammo ? 'Hold a drone in the ring to lock on' : 'Missiles reloading'); }
  }
  launch(foe, target, pos, vel) {
    const m = this.missiles.find((x) => !x.on && x.foe === foe); if (!m) return; m.on = true; m.t = 0; m.tg = target; m.p.copy(pos); m.v.copy(vel).multiplyScalar(foe ? 1.1 : 1.25); m.m.visible = true; m.sm = 0; m.lost = false; play('missile'); this.shake = Math.max(this.shake, foe ? 0 : .18);
  }
  moveShots(dt) {
    const p = this.p, B = this.bullets;
    for (let i = B.length - 1; i >= 0; i--) {
      const o = B[i]; o.life -= dt; b.copy(o.p); o.p.addScaledVector(o.v, dt); let dead = o.life <= 0;
      if (!dead && o.p.y < heightAt(o.p.x, o.p.z)) { dead = true; if (!o.foe) this.fx.p(o.p.x, o.p.y + 2, o.p.z, 0, 20, 0, .5, 4, 15, [.72, .45, .33], .6); }
      if (!dead && o.foe && !this.dead && !this.result && segDist(b, o.p, p.pos) < 6) { dead = true; this.hurt(o.dmg); this.fx.spark(o.p, 5); }
      if (!dead && !o.foe) for (const d of this.drones) if (segDist(b, o.p, d.pos) < d.T.r) { dead = true; this.hits++; this.fx.spark(o.p.lerp(d.pos, .5), 3, [1, .8, .4]); play('hit'); this.damage(d, o.dmg); break; }
      if (dead) { B[i] = B[B.length - 1]; B.pop(); }
    }
    this.incoming = false; this.inc = null;
    for (const m of this.missiles) {
      if (!m.on) continue; m.t += dt; const tgt = m.foe ? (this.dead || this.result ? null : p) : m.tg; const sp = clamp(m.v.length() + dt * 260, 0, m.foe ? 235 : 430);
      const alive = m.foe ? tgt : tgt && this.drones.includes(tgt);
      if (alive && !m.lost) {
        c.copy(tgt.pos).addScaledVector(tgt.vel, Math.min(1, tgt.pos.distanceTo(m.p) / 500) * .6).sub(m.p); const L = c.length(); c.divideScalar(L); n.copy(m.v).normalize(); const ang = Math.acos(clamp(n.dot(c), -1, 1));
        const max = (m.foe ? 1.22 : 3.4 + m.t) * dt; if (ang > 1e-4) n.lerp(c, Math.min(1, max / ang)).normalize(); m.v.copy(n).multiplyScalar(sp);
        // foe missiles are beaten by a hard turn, or by hiding in cloud
        if (m.foe) { if (ang > 1.35 || this.cloud > .55) { m.lost = true; this.score += 50; this.onEvent('note', this.cloud > .55 ? 'Lost you in the cloud +50' : 'Missile dodged +50'); } else { this.incoming = true; this.inc = m; } }
        if (L < (m.foe ? 11 : m.tg.T.r + 8)) { this.kill(m); if (m.foe) { this.fx.boom(m.p, .5); this.hurt(26); play('boom', .6); } else { this.fx.boom(m.p, .45); this.damage(tgt, 80); } continue; }
      } else m.v.setLength(sp);
      m.p.addScaledVector(m.v, dt); m.m.position.copy(m.p); m.m.quaternion.setFromUnitVectors(FWD, n.copy(m.v).normalize());
      m.sm -= dt; while (m.sm <= 0) { m.sm += .016; this.fx.smoke(c.copy(m.p).addScaledVector(n, -4 - Math.random() * 4), m.foe ? 3 : 3.4, 1.7, 2); }
      if (m.t > (m.foe ? 7 : 4.5) || m.lost && m.t > 4 || m.p.y < heightAt(m.p.x, m.p.z)) { this.fx.boom(m.p, .4); play('boom', .25); this.kill(m); }
    }
  }
  kill(m) { m.on = false; m.m.visible = false; }
  damage(d, dmg) {
    d.hp -= dmg; d.hurt = 1; if (d.hp > 0 || d.gone) return; d.gone = true;
    this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 7; const pts = d.T.score * this.combo; this.score += pts; this.kills++;
    this.drones.splice(this.drones.indexOf(d), 1); this.fx.boom(d.pos, d.type === 'mantis' ? 1.7 : 1.1);
    const near = clamp(1.2 - d.pos.distanceTo(this.p.pos) / 1200, .3, 1); play('boom', near); this.shake = Math.max(this.shake, near * .55); buzz(45); this.freeze = .055;
    this.onEvent('kill', { name: d.T.name, pts, combo: this.combo });
    this.fx.drop(d.rib); d.t = 0; d.spin = (Math.random() < .5 ? -1 : 1) * (4 + Math.random() * 4); this.wrecks.push(d);     // the wreck spirals down
    if (this.kills === TOTAL) { this.slowT = 1.5; }
  }
  hurt(x, crash) {
    if (this.dead || this.result === 'win' || (crash && this.sinceHit < .6)) return; this.hull -= x; this.sinceHit = 0; this.flash = Math.min(1, this.flash + x / 18); this.shake = Math.max(this.shake, .2 + x / 40); play('hurt'); buzz(x > 10 ? 90 : 30);
    if (this.hull <= 0) { this.hull = 0; this.dead = true; this.jet.visible = false; this.fx.boom(this.p.pos, 1.8); play('boom'); this.shake = 1.1; this.ribs.forEach((r) => this.fx.drop(r)); this.finish('down'); }
  }

  // ---------------------------------------------------------------- drones
  ai(dt) {
    const p = this.p;
    for (const d of this.drones) {
      const T = d.T; b.subVectors(p.pos, d.pos); const L = b.length(); dirOf(d.yaw, d.pitch, a); const face = a.dot(b) / L; d.stT -= dt; d.wt -= dt; d.gun -= dt; d.msl -= dt; d.hurt = Math.max(0, d.hurt - dt * 6);
      const quiet = this.dead || this.result; let sp = T.v;
      if (d.type === 'mantis') { if (d.wt <= 0 || d.wp.distanceToSquared(d.pos) < 14000) { d.wt = 9; const an = p.yaw + (Math.random() - .5) * 1.7, R = 420 + Math.random() * 350; d.wp.set(p.pos.x - Math.sin(an) * R, 390 + Math.random() * 130, p.pos.z - Math.cos(an) * R); } }
      else {
        if (d.stT <= 0) { const attackers = this.drones.filter((x) => x.st === 'hunt').length; d.st = d.st === 'hunt' || quiet || attackers >= (this.wave > 1 ? 3 : 2) ? 'roam' : 'hunt'; d.stT = d.st === 'hunt' ? (d.type === 'viper' ? 8 : 5) : 4 + Math.random() * 4; d.wt = 0; }
        if (d.st === 'hunt') { dirOf(p.yaw, 0, c); if (d.type === 'viper' && face < .3) d.wp.copy(p.pos).addScaledVector(c, -160); else d.wp.copy(p.pos).addScaledVector(p.vel, clamp(L / 420, 0, .8)); d.wp.y = Math.max(d.wp.y, 90); if (L < 130) { d.st = 'roam'; d.stT = 4; d.wt = 0; } }
        else if (d.wt <= 0 || (d.wp.x - d.pos.x) ** 2 + (d.wp.z - d.pos.z) ** 2 < 8000) {
          // roam: run down the canyons, biased to stay in front of the player
          d.wt = 5; let best = null, bs = 1e9; dirOf(p.yaw, 0, c); const fx = p.pos.x + c.x * 480, fz = p.pos.z + c.z * 480;
          for (let k = 0; k < 26; k++) { const w = this.world.nodes[(Math.random() * this.world.nodes.length) | 0], dx = w.x - d.pos.x, dz = w.z - d.pos.z, D = Math.hypot(dx, dz) || 1; const s = Math.abs(D - 420) + (1 - (dx * a.x + dz * a.z) / D) * 260 + Math.hypot(w.x - fx, w.z - fz) * .75; if (s < bs) { bs = s; best = w; } }
          d.wp.set(best.x, 95 + Math.random() * (d.type === 'viper' ? 420 : 210), best.z);
        }
        if (d.st === 'roam' && L < 330 && face < 0) sp *= 1.14;      // chased: open the throttle and weave
      }
      if (L > 1000) sp *= 1.7;
      c.subVectors(d.wp, d.pos); const weave = d.type === 'mantis' ? 0 : Math.sin(this.t * 1.7 + d.ph) * .3; const wy = Math.atan2(-c.x, -c.z) + weave; let wp = Math.atan2(c.y, Math.hypot(c.x, c.z));
      for (const s of [.5, 1, 1.6]) { const D = sp * s, h = heightAt(d.pos.x + a.x * D, d.pos.z + a.z * D) + 34; wp = Math.max(wp, Math.atan2(h - d.pos.y, D) + .05); }
      const e = wrap(wy - d.yaw), tr = clamp(e * 2, -1, 1) * T.turn; d.yaw = wrap(d.yaw + tr * dt); d.pitch = damp(d.pitch, clamp(wp, -.7, 1.1), 2.4, dt); d.roll = damp(d.roll, tr * (d.type === 'mantis' ? .7 : 1.05), 4, dt);
      dirOf(d.yaw, d.pitch, d.vel).multiplyScalar(sp); d.pos.addScaledVector(d.vel, dt); d.pos.y = Math.max(d.pos.y, heightAt(d.pos.x, d.pos.z) + 14);
      d.obj.position.copy(d.pos); d.obj.rotation.set(d.pitch, d.yaw, d.roll, 'YXZ'); d.obj.userData.mat.emissiveIntensity = .55 + d.hurt * 2.4; this.fx.feed(d.rib, d.pos, dt);
      if (d.hp < T.hp * .5) { d.smokeT -= dt; if (d.smokeT <= 0) { d.smokeT = .05; this.fx.smoke(d.pos, 4, 1, 1); } }
      if (quiet) continue;
      // firing
      const clear = L < 850 && this.sees(d.pos, p.pos);
      if (d.gun <= 0 && clear && (d.type === 'mantis' || face > .955)) {
        d.burst = d.burst > 0 ? d.burst - 1 : d.type === 'mantis' ? 2 : 4; d.gun = d.burst ? .13 : d.type === 'mantis' ? 2.5 : 1.9;
        const v = d.type === 'mantis' ? 300 : 420; c.copy(p.pos).addScaledVector(p.vel, L / v * .85).sub(d.pos).normalize(); const sprd = this.cloud > .5 ? .25 : .055; c.x += (Math.random() - .5) * sprd; c.y += (Math.random() - .5) * sprd; c.z += (Math.random() - .5) * sprd;
        this.bullets.push({ p: d.pos.clone(), v: c.clone().multiplyScalar(v), life: 2.6, w: d.type === 'mantis' ? 5 : 3, len: d.type === 'mantis' ? 13 : 18, col: d.type === 'mantis' ? ORB : FOE, foe: true, dmg: d.type === 'mantis' ? 5 : 4 });
      }
      if (d.type === 'viper' && d.msl <= 0 && clear && L > 240 && face > .86 && this.cloud < .5 && !this.incoming) { d.msl = 9 + Math.random() * 4; this.launch(true, p, d.pos, d.vel); this.incoming = true; this.onEvent('warn', 'Missile! Turn hard'); }
    }
  }
  sees(f, t) { for (let k = 1; k < 7; k++) { const u = k / 7; if (heightAt(f.x + (t.x - f.x) * u, f.z + (t.z - f.z) * u) > f.y + (t.y - f.y) * u) return false; } return true; }
  fly2(dt) {
    for (let i = this.wrecks.length - 1; i >= 0; i--) { const d = this.wrecks[i]; d.t += dt; d.vel.y -= 95 * dt; d.pos.addScaledVector(d.vel, dt); d.obj.position.copy(d.pos); d.obj.rotation.z += d.spin * dt; d.obj.rotation.x -= .5 * dt; d.obj.userData.mat.emissiveIntensity = 1.2;
      this.fx.smoke(d.pos, 6, 1.6, 1); if (Math.random() < .6) this.fx.p(d.pos.x, d.pos.y, d.pos.z, 0, 0, 0, .3, 9, 3, [1, .45, .1], .9, 1);
      if (d.t > 4 || d.pos.y < heightAt(d.pos.x, d.pos.z)) { this.fx.boom(d.pos, .8); play('boom', .35); d.obj.visible = false; this.pool[d.type].push(d.obj); this.wrecks.splice(i, 1); } }
  }

  // ---------------------------------------------------------------- mission flow
  rules(dt, real) {
    this.sinceHit += dt; this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
    if (!this.dead && !this.result && this.sinceHit > 5) this.hull = Math.min(100, this.hull + dt * 3);
    if (this.result) { this.endT += real; return; }
    this.warnT -= dt; if (this.incoming && this.warnT <= 0) { this.warnT = .34; play('warn'); }
    this.time -= dt;
    if (!this.drones.length && this.wave < WAVES.length) { this.waveT -= dt; if (this.waveT <= 0) { this.wave++; this.waveT = 2.4; if (this.wave < WAVES.length) { WAVES[this.wave].kind.forEach((k) => this.spawn(k)); play('wave'); this.onEvent('wave', WAVES[this.wave].say); } } }
    if (this.kills >= TOTAL) { this.bonus = { time: Math.round(this.time) * 20, hull: Math.round(this.hull) * 10 }; this.score += this.bonus.time + this.bonus.hull; this.finish('win'); }
    else if (this.time <= 0) { this.time = 0; this.finish('time'); }
  }
  finish(r) { this.result = r; this.endT = 0; play(r === 'win' ? 'win' : 'lose'); this.onEvent('end', r); }
  get rank() { return this.result !== 'win' ? 0 : this.score >= 16000 ? 3 : this.score >= 11000 ? 2 : 1; }

  // ---------------------------------------------------------------- chase camera
  placeCam(dt, snap) {
    const p = this.p, cam = this.cam, menu = this.mode === 'menu';
    if (menu) { const o = p.yaw + .62 + Math.sin(this.t * .13) * .16; a.set(p.pos.x + Math.sin(o) * 31, p.pos.y + 3.6 + Math.sin(this.t * .21) * 1.5, p.pos.z + Math.cos(o) * 31); cam.position.copy(a); dirOf(p.yaw, 0, b); cam.up.set(0, 1, 0); cam.lookAt(p.pos.x + b.x * 4, p.pos.y + 5.6, p.pos.z + b.z * 4); cam.fov = 48; cam.updateProjectionMatrix(); this.camPos.copy(a); return; }
    if (this.dead) { this.camPos.y += dt * 7; const o = this.endT * .25; cam.position.copy(this.camPos); cam.position.x += Math.sin(o) * 6; cam.lookAt(p.pos); this.jolt(cam); return; }
    dirOf(p.yaw, p.pitch * .82, a); const back = 33 + this.boosting * 5;
    b.copy(p.pos).addScaledVector(a, -back); b.y += 10.4 - p.sy * 2.6; const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw); b.x += rx * -p.sx * 3.4; b.z += rz * -p.sx * 3.4;
    b.y = Math.max(b.y, heightAt(b.x, b.z) + 5, 5);
    if (snap) this.camPos.copy(b); else { this.camPos.addScaledVector(p.vel, dt * this.slow); this.camPos.lerp(b, 1 - Math.exp(-9 * dt)); }
    cam.position.copy(this.camPos);
    dirOf(p.yaw, p.pitch, a); c.copy(p.pos).addScaledVector(a, 260); c.y += 1; const roll = p.roll * .34; cam.up.set(-Math.cos(p.yaw) * Math.sin(roll), Math.cos(roll), Math.sin(p.yaw) * Math.sin(roll)); cam.lookAt(c);
    const f = 56 + this.boosting * 15; if (Math.abs(cam.fov - f) > .02) { cam.fov = snap ? f : damp(cam.fov, f, 6, dt); cam.updateProjectionMatrix(); }
    this.jolt(cam);
  }
  jolt(cam) { const s = this.shake * this.shake; if (s > .001) { cam.rotateX(Math.sin(this.t * 71) * s * .05); cam.rotateY(Math.sin(this.t * 57 + 2) * s * .05); cam.rotateZ(Math.sin(this.t * 49 + 4) * s * .06); } }
}
// How blocked the view is when setting off from a canyon node, 0 = clear run towards the sun.
function openRun(nd, dx, dz) { const k = dz < 0 ? 1 : -1; let bad = 0; for (let s = 60; s <= 780; s += 60) bad += Math.max(0, heightAt(nd.x + dx * k * s, nd.z + dz * k * s) - 90) / 200; return bad; }
const FWD = new THREE.Vector3(0, 0, -1), MINE = new THREE.Color(3, 2.3, 1.1), FOE = new THREE.Color(3, .5, .35), ORB = new THREE.Color(3, 1.1, .3);
const sd = V(), se = V();
function segDist(p0, p1, q) { sd.subVectors(p1, p0); se.subVectors(q, p0); const t = clamp(se.dot(sd) / (sd.lengthSq() || 1), 0, 1); return sd.multiplyScalar(t).sub(se).length(); }
