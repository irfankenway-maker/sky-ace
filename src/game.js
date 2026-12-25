import * as THREE from 'three';
import { pad } from './pad.js';
import { ARENA, heightAt, normalAt, cloudiness } from './world.js';
import { makeJet, makeDrone, makeMissile, makeLeviathan, bombGeo, LEV } from './models.js';
import { JETS, WEAPONS, LEVELS, MISSIONS, ORDERS, mods, mode } from './campaign.js';
import { play } from './audio.js';
import { GOALS } from './goals.js';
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
// The throttle: hold to gain or lose speed, let go and the jet carries it, easing back to cruise over half a minute. Hard turns and climbs cost speed, dives give it back.
export const THROTTLE = { top: 285, push: 33, brake: 42, ease: .055, settle: 6, climb: 34, turn: 13, highG: 26 };
const AHEAD = [.12, .25, .4, .55, .75, .95, 1.2, 1.5, 1.85, 2.25, 2.7];
export const STD = { dmg: 82, range: 1300, speed: 470, turn: 3.3, reload: 2.8, lock: .75 };   // the everyday missile, two rails
// Where each enemy likes to fight. from = how far out it arrives, roam = how far ahead of you it loiters, guns = how close it must be to use its gun, at = [nearest, furthest] missile shot,
// keep = it holds this distance: when you get inside it runs, unless you are already on top of it.
const TYPES = {
  mig21: { hp: 60,  r: 20, v: 124, turn: .9,   score: 100, trail: '#ff8f6a', name: 'MiG-21', gun: [420, 4, 4], from: 1000, roam: 500, guns: 650 },   // short range. gun: speed, rounds, damage
  mig29: { hp: 95,  r: 21, v: 138, turn: 1.05, score: 300, trail: '#ff7a5c', name: 'MiG-29', gun: [440, 4, 4], msl: 13, from: 1350, roam: 750, guns: 600, at: [260, 1100] },   // medium
  su27:  { hp: 150, r: 22, v: 144, turn: 1.15, score: 450, trail: '#ff5c96', name: 'Su-27', gun: [440, 5, 4], msl: 10, from: 1700, roam: 1050, guns: 600, at: [420, 1700], keep: 620 },   // long, and handy up close too
  mig31: { hp: 130, r: 26, v: 178, turn: .62, score: 450, trail: '#ffc25c', name: 'MiG-31', msl: 13, from: 2100, roam: 1500, at: [700, 2400], keep: 1000 },   // very long: fast, clumsy and without a gun
  su57:  { hp: 900, r: 22, v: 168, turn: 1.3,  score: 2500, trail: '#f4f1ea', name: 'Su-57', gun: [500, 6, 4], msl: 6.5, ace: true, from: 1500, roam: 800, guns: 700, at: [260, 1700] },
  tu95:  { hp: 280, r: 36, v: 82,  turn: .32,  score: 600, trail: '#ffc27a', name: 'Tu-95', gun: [300, 3, 5], big: true, from: 1500, guns: 750 },
  tank:  { hp: 55,  r: 18, site: true, score: 150, name: 'Tank', cy: 5, gap: 55, gun: [300, 2, 3] },
  flak:  { hp: 60,  r: 17, site: true, score: 200, name: 'AA gun', cy: 6, gap: 130, gun: [290, 3, 4] },
  sam:   { hp: 80,  r: 22, site: true, score: 400, name: 'SAM', cy: 9, gap: 270, msl: 24 },
  radar: { hp: 150, r: 26, site: true, score: 500, name: 'Radar', cy: 17, gap: 270 },
  ship:  { hp: 330, r: 40, site: true, sea: true, score: 800, name: 'Frigate', cy: 14, gap: 380, gun: [310, 3, 4], msl: 30 },
  cruise: { hp: 30,  r: 18, v: 124,  score: 200, trail: '#ff6a4a', name: 'Cruise missile', path: true },
  a50:   { hp: 1100, r: 38, v: 138, turn: .34, score: 3000, trail: '#ffc27a', name: 'Radar plane', big: true, flee: true },
  truck: { hp: 75,  r: 17, site: true, score: 220, name: 'Fuel truck', cy: 5, gap: 55 },
  aaa:   { hp: 60,  r: 17, site: true, score: 220, name: 'Gun truck', cy: 6, gap: 55, gun: [290, 3, 4] },
  parked: { hp: 45, r: 20, site: true, score: 300, name: 'Parked fighter', cy: 5, gap: 75, near: true },
  engine:   { hp: 280, r: 30, part: true, must: true, score: 1000, name: 'Engine' },
  turret:   { hp: 90,  r: 16, part: true, score: 250, name: 'Turret', gun: [290, 3, 3] },
  core:     { hp: 620, r: 30, part: true, must: true, score: 5000, name: 'Core' },
};
const SIT = .035;   // how high the pilot sits above the drawn eye point: the view is mostly glass, with the top of the panel at the bottom
const SLOTS = [[-38, -14], [38, -14], [-74, -34]];

const ground = (x, z) => Math.max(0, heightAt(x, z));
export class Game {
  constructor(scene, fx, cam) {
    Object.assign(this, { scene, fx, cam });
    this.jets = {}; this.pool = {};
    this.missiles = [...Array(16).fill('me'), ...Array(6).fill('ally'), ...Array(5).fill('foe')].map((who) => { const m = makeMissile(who === 'foe' ? '#ff4a5e' : who === 'me' ? '#5ff0d8' : '#7db4ff'); scene.add(m); return { m, on: false, who, foe: who === 'foe', p: V(), v: V() }; });
    this.p = { pos: V(), q: Q(), yaw: 0, pitch: 0, roll: 0, vel: V(), fwd: V(), up: V(), bank: 0, sx: 0, sy: 0, speed: 150 };
    this.crew = this.allies = [['Rook', 'f18'], ['Juno', 'f16'], ['Brick', 'f14']].map(([name, jet], i) => { const obj = makeJet(jet, name.toLowerCase()); obj.visible = false; scene.add(obj); return { obj, pos: V(), vel: V(), yaw: 0, pitch: 0, roll: 0, i, gun: 0, burst: 0, msl: 4 + i * 2, name }; });
    this.lev = makeLeviathan(); this.lev.visible = false; scene.add(this.lev); this.beam = makeBeam(); scene.add(this.beam); this.slug = makeBeam([.25, .8, 1]); scene.add(this.slug); this.impact = { p: V(), R: 0, n: 0 }; this.head = V(); this.eye = V(); this.rain = [];
    this.drones = []; this.wrecks = []; this.bullets = []; this.cq = Q(); this.camPos = V(); this.ribs = []; this.mode = 'menu'; this.t = 0; this.shake = 0; this.onEvent = () => {}; this.said = {};
  }
  setWorld(w) { this.world = w; }
  setJet(kind) { if (!this.jets[kind]) { this.jets[kind] = makeJet(kind); this.scene.add(this.jets[kind]); } for (const k in this.jets) this.jets[k].visible = k === kind; this.jet = this.jets[kind]; this.kind = kind; this.J = JETS[kind]; }

  clearAll() {
    for (const d of this.drones) this.retire(d); for (const d of this.wrecks) this.bin(d);
    this.drones.length = this.wrecks.length = this.bullets.length = 0; for (const m of this.missiles) { m.on = false; m.m.visible = false; }
    this.fx.clear(); this.rain.length = 0; this.salvo = null; this.beamT = this.slugT = 0; this.beam.visible = this.slug.visible = false; this.guide = null; this.aimed = false; this.impact.R = 0; this.boss = null; this.lev.visible = false; for (const f of this.crew) f.obj.visible = false; this.endGoal();
  }
  base(run) { this.grab = 0; this.veer = 0; this.help = 0;
    this.run = run || null; const M = this.M = mods(this.run), D = this.D = mode.free ? LEVELS.free : LEVELS[settings.level] || LEVELS.normal; M.wing *= D.wing; this.foes = 0; this.foeGap = 0;
    this.clearAll(); const p = this.p;
    p.sx = p.sy = p.roll = 0; p.bank = 0; p.speed = 150; this.hullMax = Math.round(this.J.hull * M.hull); this.msl = this.J.msl; this.rails = Array(this.J.rails + M.rail).fill(1); this.sp = this.spMax = Math.round(this.J.sp * this.W.sp * M.sp); this.spT = 1; this.flareMax = this.D.flare * M.flares;
    Object.assign(this, { hull: this.hullMax, sinceHit: 9, boost: 1, boostLock: false, boosting: 0, braking: 0, highG: 0, stalled: false, gunT: 0, time: 0, score: 0, kills: 0, wave: -1, waveT: 3.2, target: null, lock: 0, locked: false, cloud: 0, slow: 1, slowT: 0, out: 0, warnT: 0, incoming: false, inc: null, endT: 0, result: null, hits: 0, shots: 0, combo: 0, comboT: 0, archN: 0, flash: 0, freeze: 0, dead: false, stalled: false, pull: false, stallT: 0, callT: 0, need: 0, g: 1, said: {}, mine: 0, reactT: 0, fires: [], crashed: false, hitT: 0, order: 'split', orderT: 0, flareT: 0, decoyT: 0, burstT: 0, lights: [], pickT: 0, swapT: 0, help: 0, level: 0, wdone: 0 });
    this.jet.visible = true; this.ribs = [this.fx.ribbon('#fff0df', .55, .75), this.fx.ribbon('#fff0df', .55, .75)];
  }
  place(x, y, z, yaw) { const p = this.p; p.pos.set(x, y, z); p.q.setFromAxisAngle(Y, yaw); this.derive(); p.vel.copy(p.fwd).multiplyScalar(p.speed); this.cq.copy(p.q); this.placeCam(1, true); }

  start(mission, jet, weapon, run) {
    this.mission = mission; this.W = WEAPONS[weapon]; this.setJet(jet); this.base(run); this.level = mission.level ?? (this.D.extra ? MISSIONS.indexOf(mission) * .25 : 0); if (run) this.hull = Math.min(this.hullMax, Math.max(1, run.hull * this.hullMax)); this.time = this.timeMax = Math.round(mission.time * this.D.time); this.mode = 'play'; const TW = mission.twist?.id; this.hunted = 35; this.allies = TW === 'alone' ? [] : this.crew; if (TW === 'light') { this.msl = Math.ceil(this.msl * .45); this.sp = this.spMax = Math.ceil(this.sp * .5); }
    const w = this.world; let x = 0, z = 1700, yaw = 0, y = 0;
    if (w.canyonMap) {   // begin low, in a canyon that runs towards the light
      let best = w.nodes[0], bs = 1e9;
      for (const nd of w.nodes) { const [dx, dz] = w.canyonDir(nd.x, nd.z), s = (1 - Math.abs(dz)) * 1500 + Math.abs(nd.x) + Math.abs(nd.z - 1250) + openRun(nd, dx, dz) * 900 + (w.arches.some((A) => Math.hypot(A.x - nd.x, A.z - nd.z) < 620) ? 1500 : 0); if (s < bs) { bs = s; best = nd; } }
      const [dx, dz] = w.canyonDir(best.x, best.z), k = dz < 0 ? 1 : -1; x = best.x; z = best.z; y = mission.goal || mission.waves[0].sites ? 360 : 185; yaw = Math.atan2(-dx * k, -dz * k);
    } else {   // the line towards the light with the lowest ground, high enough to clear it
      let bs = 1e9; for (let X = -700; X <= 700; X += 100) { let top = 0; for (let s = 0; s <= 1500; s += 50) for (const o of [-70, 0, 70]) top = Math.max(top, heightAt(X + o, z - s) - s * .06); const sc = top + Math.abs(X) * .12; if (sc < bs) { bs = sc; x = X; y = top + 110; } } y = clamp(y, 260, 900);
    }
    this.place(x, y, z, yaw);
    this.musts = mission.waves.reduce((s, wv) => s + [...(wv.air || []), ...(wv.sites || [])].filter((t) => this.isMust(t, wv)).length + (wv.boss ? 5 : 0), 0);
    this.sitePool = [...w.sites]; this.seaPool = [...w.sea];
    // in a canyon, prefer sites a jet can actually see and dive at along the river
    if (w.canyonMap) for (const s of w.sites) if (s.shut === undefined) { const [dx, dz] = w.canyonDir(s.x, s.z); let best = 1e9; for (const k of [1, -1]) for (const turn of [-.25, 0, .25]) { const X = (dx - dz * turn) * k, Z = (dz + dx * turn) * k; let bad = 0; for (let D = 80; D <= 720; D += 80) bad = Math.max(bad, heightAt(s.x + X * D, s.z + Z * D) - (s.h + 20 + D * .42)); best = Math.min(best, bad); } s.shut = Math.max(0, best); }
    for (const f of this.allies) { f.obj.visible = true; f.yaw = yaw; f.pitch = f.roll = 0; f.pos.copy(this.slot(f, a)); f.pos.y = Math.max(f.pos.y, heightAt(f.pos.x, f.pos.z) + 40); }
    if (mission.goal) this.startGoal(mission.goal); if (TW === 'sams') for (let i = 0; i < 3; i++) { const an = yaw + (i - 1) * .7, R = 1000 + i * 250; this.guard('sam', x - Math.sin(an) * R, z - Math.cos(an) * R); }
    if (mission.kind) this.onEvent('chat', 'open_' + mission.kind); else this.onEvent('radio', mission.open); if (mission.start) this.onEvent('wave', mission.start);
    // the first enemies are already in the air when the curtain lifts
    this.opening = true; if (mission.waves[0]) { this.wave = 0; this.waveT = 2.2; this.spawnWave(mission.waves[0]); if (mission.waves[0].say) this.onEvent('radio', mission.waves[0].say); } this.stepGoal?.(1e-6); this.opening = false;
  }
  menu(jet, weapon) { this.W = WEAPONS[weapon]; this.setJet(jet); this.base(); this.mode = 'menu'; this.show = 0; const w = this.world; this.place(0, Math.max(heightAt(0, 1300) + 160, w.canyonMap ? 470 : 380), 1300, Math.PI / 2); this.p.speed = 95; }
  isMust(type, wv) { const T = TYPES[type]; return wv.tgt ? wv.tgt.includes(type) : wv.boss ? !!T.must : !!T.site || !!T.must || !wv.sites?.length; }

  // ---------------------------------------------------------------- spawning
  // Nothing may appear out of thin air in front of the player. How far a place is outside the view, in radians: below 0 it can be seen. `opening` is the moment before the curtain lifts, when anything goes.
  hidden(x, z) { const p = this.p, c = this.cam, half = Math.atan(Math.tan(c.fov * Math.PI / 360) * c.aspect), to = Math.atan2(p.pos.x - x, p.pos.z - z); c.getWorldDirection(n); let off = Math.abs(wrap(to - p.yaw)); if (Math.hypot(n.x, n.z) > .3) off = Math.min(off, Math.abs(wrap(to - Math.atan2(-n.x, -n.z)))); return off - half - .22; }
  // Where the next wave comes from: a side you are not looking at, as far out as they like to start, and over the map.
  entry(R) {
    const p = this.p; let best = null, bs = 1e9; for (let k = 0; k < 40; k++) { const an = p.yaw + (Math.random() - .5) * 6.283, x = p.pos.x - Math.sin(an) * R, z = p.pos.z - Math.cos(an) * R, h = this.hidden(x, z), s = (h < .12 ? 3000 - h * 2000 : h * 260) + Math.max(0, Math.hypot(x, z) - ARENA) * 1.4 + Math.random() * 200; if (s < bs) { bs = s; best = an; } }
    const o = wrap(best - p.yaw); this.side3 = Math.abs(o) > 2.4 ? 'behind' : o > 0 ? 'the left' : 'the right'; return best;
  }
  spawnWave(wv) {
    const p = this.p, open = this.opening; let i = 0; this.column = null; this.side3 = '';
    for (const type of wv.sites || []) {
      const sea = TYPES[type].sea, pool = sea ? this.seaPool : this.sitePool; let best = null, bs = 1e9; const want = (TYPES[type].msl ? 1250 : 1000) + (i >> 1) * 320, near = (type === 'tank' || TYPES[type].near) && this.column;
      for (const s of pool) { const dx = s.x - p.pos.x, dz = s.z - p.pos.z, D = Math.hypot(dx, dz); if (Math.hypot(s.x, s.z) > ARENA - 350) continue; const front = 1 - (dx * p.fwd.x + dz * p.fwd.z) / (D || 1); const s2 = near ? Math.hypot(s.x - near.x, s.z - near.z) + (s.shut || 0) * 3 : Math.abs(D - want) + (open ? front * 330 : this.hidden(s.x, s.z) < 0 ? 2500 : 0) + (D < 420 ? 2000 : 0) + Math.random() * 130 + (s.shut || 0) * 14; if (s2 < bs) { bs = s2; best = s; } }
      if (!best) best = pool[0] || this.world.sites[0]; if (type === 'tank' || TYPES[type].near) this.column = best; const keep = (s) => Math.hypot(s.x - best.x, s.z - best.z) > TYPES[type].gap; if (sea) this.seaPool = pool.filter(keep); else this.sitePool = pool.filter(keep);
      this.add(type, wv, (d) => { d.pos.set(best.x, best.h + d.T.cy, best.z); d.base = best.h; d.obj.position.set(best.x, best.h, best.z); d.obj.rotation.set(0, Math.random() * 6, 0); if (!open) d.msl += 3; }); i++;
    }
    if (wv.boss) {
      const B = this.boss = { pos: V().set(0, 620, -500), yaw: Math.PI / 2, t: 0, fall: 0 }; this.lev.visible = true; this.lev.rotation.set(0, B.yaw, 0); this.lev.position.copy(B.pos); this.lev.updateMatrixWorld();
      for (const o of LEV.engines) this.add('engine', wv, (d) => (d.off = o)); for (const o of LEV.turrets) this.add('turret', wv, (d) => { d.off = o; d.flip = o[1] < 0; }); this.moveBoss(0);
    }
    // harder flights bring escorts: not mission targets, but they come for you
    i = 0; const grunt = this.D.extra > 1 && this.wave > 0 ? 'mig29' : 'mig21', extra = wv.boss || wv.plain || this.wave < 0 ? [] : Array(this.D.extra).fill(grunt), own = (wv.air || []).length, all = [...(wv.air || []), ...extra], way = open || !all.length ? p.yaw : this.entry(Math.max(...all.map((t) => TYPES[t].from || 1500))); for (const type of all) {
      const ang = way + (open ? (i % 2 ? 1 : -1) * (.12 + .16 * (i >> 1)) : (i % 2 ? 1 : -1) * .05 * (i + 1 >> 1)) + (Math.random() - .5) * .06, R = (TYPES[type].from || 1500) + (open ? 600 : 200) + i * 80;
      this.add(type, wv, (d) => { d.pos.set(p.pos.x - Math.sin(ang) * R, 0, p.pos.z - Math.cos(ang) * R); const l = Math.hypot(d.pos.x, d.pos.z); if (open && l > ARENA * .97) { d.pos.x *= ARENA * .97 / l; d.pos.z *= ARENA * .97 / l; } d.pos.y = Math.max(heightAt(d.pos.x, d.pos.z) + 90, d.T.big ? 400 : 240, type === 'su57' ? 620 : 0); d.yaw = Math.atan2(d.pos.x - p.pos.x, d.pos.z - p.pos.z) + (open ? Math.random() - .5 : 0); d.wp.copy(d.pos); if (!open) d.msl += 5; if (i >= own) d.must = false; }); i++;
    }
  }
  add(type, wv, set) {
    if (type === 'mig31') this.call('mig31');
    const T = TYPES[type], obj = (this.pool[type] ||= []).pop() || (() => { const o = makeDrone(type); this.scene.add(o); return o; })(); obj.visible = true;
    const hp = T.hp * (1 + this.level * .122) * this.D.hp, d = { type, T, obj, must: this.isMust(type, wv), hp, max: hp, brk: 0, pos: V(), yaw: 0, pitch: 0, roll: 0, vel: V(), wp: V(), wt: 0, st: 'roam', stT: 2 + Math.random() * 3, gun: 1.5 + Math.random() * 2, msl: 4 + Math.random() * 4, burst: 0, hurt: 0, rib: T.trail ? this.fx.ribbon(T.trail, T.big ? 1.6 : 1, .7) : null, smokeT: 0, ph: Math.random() * 6, dist: 999, ang: 9, sp: 1 };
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
    if (dt > 0) { if (!this.dead) (settings.expert ? this.fly : this.flyStd).call(this, dt); this.weapons(dt); this.moveBoss(dt); this.stepGoal(dt); this.ai(dt); this.wing(dt); this.moveShots(dt); this.moveWrecks(dt); }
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
  // How fast the speed changes with the throttle, in place of the boost meter
  thrust(dt, end, load) {
    const p = this.p, T = THROTTLE, k = this.J.speed, cruise = FLIGHT.cruise * k * this.J.cruise, up = input.boost && !end ? input.thr : 0, down = input.brake && !end ? input.brk : 0, v = p.speed;
    this.boost = 1; this.boostLock = false; this.boosting = damp(this.boosting, up * (1 - down * .6), 5, dt); this.braking = damp(this.braking, down, 6, dt); const was = this.highG; this.highG = damp(this.highG, load > .5 && (up > .4 && down > .4 || down > .4 && input.hard) && v > this.floor() + 6 ? 1 : 0, 6, dt); if (was < .5 && this.highG >= .5) { play('whoosh'); buzz(30); }
    // half a trigger holds half the extra speed; the push fades as the air thickens up
    const roof = T.top * k * this.M.top, top = cruise + up * (roof - cruise); let a = up && v < top ? T.push * this.J.push * this.M.push * (.35 + .65 * up) * Math.min(1, (top - v) / 45) : clamp((cruise - v) * T.ease, -T.settle, T.settle); if (down) a = Math.min(a, 6) - T.brake * down * (1 - this.highG * .8);
    if (v > roof) a -= (v - roof) * .4;   // a long dive runs into thick air
    // In the simple flight model ordinary turns and climbs never stall the jet: only the brakes, a long High-G turn or a climb straight up do
    const spare = settings.expert ? 1 : clamp((v - 92) / 45, 0, 1), up2 = p.fwd.y > 0 ? (1 - (this.grab || 0)) * (p.fwd.y > .75 ? 1 : spare) : 1;
    return a - p.fwd.y * T.climb * up2 * (p.fwd.y > 0 ? this.J.climb : 1) - (load * T.turn * spare + this.highG * T.highG) * this.J.bleed * this.M.keep;
  }
  // Slow jets turn tighter, fast ones wider, and a High-G turn beats both for as long as the speed lasts.
  bite() { const v = this.p.speed / this.J.speed; return (v < 158 ? 1 + (158 - v) / 63 * .26 * this.J.slow : 1 - Math.min(1, (v - 158) / 110) * .2) * (1 + this.highG * .55 * this.J.gee); }
  floor() { return FLIGHT.stall * (this.J.slow > 1 ? .8 : 1); }
  stalling(dt) {
    const p = this.p, F = FLIGHT; if (!this.stalled && p.speed < this.floor() && !this.D.free) { this.stalled = true; this.stallT = 0; this.call('stall'); } else if (this.stalled && p.speed > F.recover) this.stalled = false;
    if (this.stalled) { this.stallT -= dt; if (this.stallT <= 0) { this.stallT = .5; play('stall'); } this.drop(1.0 * dt, -1); this.shake = Math.max(this.shake, .22); }
  }
  throttle(dt, end) {
    this.highG = 0; const F = FLIGHT, wantB = input.boost && !this.boostLock && !end; if (wantB) { if (!this.D.free) this.boost -= dt * .2; if (this.boost <= 0) { this.boost = 0; this.boostLock = true; } } else { this.boost = Math.min(1, this.boost + dt * .15); if (this.boost > .25) this.boostLock = false; }
    this.boosting = damp(this.boosting, wantB && this.boost > 0 ? 1 : 0, 5, dt); this.braking = damp(this.braking, input.brake && !this.stalled && !end ? 1 : 0, 6, dt);
    return (F.cruise + this.boosting * (F.burner * this.M.top - F.cruise)) * this.J.speed * (1 - this.braking) + F.brake * this.braking;
  }
  // Real flight: stick rolls and pitches the aircraft; speed trades with height; too slow and it stalls.
  fly(dt) {
    const p = this.p, F = FLIGHT, end = this.result === 'win', gas = settings.speed === 'throttle', want = gas ? 0 : this.throttle(dt, end), J = this.J;
    p.sx = damp(p.sx, end ? 0 : input.x, 9, dt); p.sy = damp(p.sy, end ? 0 : input.y, 8, dt);
    const eff = clamp((p.speed - 42) / 78, .12, 1) * (this.stalled ? .3 : 1) * clamp(1.28 - p.speed / 700, .7, 1);
    const pull = p.sy * (p.sy > 0 ? F.pitch * (1 + (gas ? this.highG * .5 : this.braking * .38)) : F.push) * J.turn * this.M.turn * eff;
    this.g = damp(this.g, 1 + pull * p.speed / 26, 6, dt);
    // light touch: banked wings turn the nose, and near level the wings settle
    let roll = -p.sx * Math.abs(p.sx) ** .25 * F.roll * Math.max(eff, .4); const bank = -p.roll;
    if (Math.abs(p.sx) < .06 && Math.abs(p.roll) < .5 && Math.abs(p.pitch) < .7) roll -= p.roll * 1.4;
    this.spin(FRONT, roll * dt); this.spin(RIGHT, pull * dt);
    if (Math.abs(p.pitch) < 1.2) p.q.premultiply(q1.setFromAxisAngle(Y, -Math.sin(bank) * .3 * eff * Math.cos(p.pitch) * dt)); p.q.normalize(); this.derive();
    // energy
    if (gas) p.speed = clamp(p.speed + this.thrust(dt, end, Math.min(1, Math.abs(pull))) * dt, 34, 390); else { p.speed += (want - p.speed) * (want > p.speed ? .55 + this.boosting * .5 : .42 + this.braking * .9) * dt; p.speed -= p.fwd.y * F.gravity * dt; p.speed -= Math.abs(pull) * 15 * J.bleed * this.M.keep * dt; p.speed = clamp(p.speed, 34, 390); } this.stalling(dt);
    if (p.pos.y > F.ceiling) this.drop(clamp((p.pos.y - F.ceiling) / 200, 0, 1) * 1.2 * dt, -1);
    if (settings.help) this.avoid(dt); this.edge(dt);
    // the aircraft slides a little before it bites
    b.copy(p.fwd).multiplyScalar(p.speed); if (this.stalled) b.y -= 42; p.vel.lerp(b, 1 - Math.exp(-4.6 * dt)); p.pos.addScaledVector(p.vel, dt); this.contact(false, dt); this.poseJet(dt, Math.abs(pull));
  }
  drop(ang, s) { const p = this.p; rt.crossVectors(p.fwd, Y); if (rt.lengthSq() < .001) rt.set(1, 0, 0).applyQuaternion(p.q); if (p.fwd.y > -.75) { p.q.premultiply(q1.setFromAxisAngle(rt.normalize(), ang * s)).normalize(); this.derive(); } }
  edge(dt) { const p = this.p, r = Math.hypot(p.pos.x, p.pos.z); this.out = clamp((r - ARENA) / 260, 0, 1); if (this.out > 0) { const e = wrap(Math.atan2(p.pos.x, p.pos.z) - p.yaw); p.q.premultiply(q1.setFromAxisAngle(Y, clamp(e * 1.6, -1, 1) * 1.4 * this.out * dt)).normalize(); this.derive(); } }
  // One-thumb flying: sideways turns, up and down climbs and dives (hold it to loop), let go and the jet levels itself.
  // The control frame keeps its own horizon; the bank you see is added on top.
  flyStd(dt) {
    const p = this.p, end = this.result === 'win', gas = settings.speed === 'throttle', want = gas ? 0 : this.throttle(dt, end), turn = this.J.turn * this.M.turn * (this.stalled ? .35 : 1); if (!gas) this.stalled = false;
    p.sx = damp(p.sx, end ? 0 : input.x, 9, dt); p.sy = damp(p.sy, end ? .15 : input.y, 9, dt); const load = Math.min(1, Math.hypot(p.sx, p.sy)), slow = gas ? this.bite() : 1 + this.braking * .4 - this.boosting * .16;
    p.q.multiply(q1.setFromAxisAngle(FRONT, -p.bank)); const grab = settings.help ? this.grab || 0 : 0; let pitch = p.sy * (p.sy > 0 ? 1.12 : .95 * (1 - grab * .85)) * turn * slow, yaw = -p.sx * 1.08 * turn * slow * (p.sx * (this.veer || 0) > 0 ? 1 - grab * .7 : 1);
    // slight aim help: with the stick nearly still, the nose settles on the target
    const t = this.target; if (t && !end && load < .45 && t.ang < .2 && t.dist < 1000) { c.copy(t.pos).addScaledVector(t.vel, t.dist / 1000).sub(p.pos).normalize().applyQuaternion(q1.copy(p.q).invert()); const k = (1 - load / .45) * 1.5; yaw += clamp(-c.x * 3, -.35, .35) * k; pitch += clamp(c.y * 3, -.35, .35) * k; }
    this.derive(); this.spin(RIGHT, pitch * dt); if (Math.abs(p.fwd.y) < .8 && p.up.y > 0) p.q.premultiply(q1.setFromAxisAngle(Y, yaw * dt)); else this.spin(Y, yaw * dt); p.q.normalize(); this.derive();
    if (p.up.y > .15 || Math.abs(p.sy) < .35) this.spin(FRONT, -p.roll * Math.min(1, dt * (p.up.y > 0 ? 3.2 : 2.6)) * Math.max(0, 1 - Math.abs(p.fwd.y) ** 6));   // wings level, also after half a loop
    if (Math.abs(p.sy) < .1 && Math.abs(p.sx) < .1 && p.fwd.y < 1 && !(t && t.ang < .2)) this.spin(RIGHT, -Math.asin(clamp(p.fwd.y, -1, 1)) * Math.min(1, dt * .55));
    this.derive(); if (settings.help && !end) this.avoid(dt); if (p.pos.y > FLIGHT.ceiling) this.drop(clamp((p.pos.y - FLIGHT.ceiling) / 200, 0, 1) * 1.3 * dt, -1); this.edge(dt);
    p.bank = damp(p.bank, clamp(-(p.sx + (this.veer || 0) * -.5) * 1.22, -1.4, 1.4), 6.5, dt); p.q.multiply(q1.setFromAxisAngle(FRONT, p.bank)).normalize(); this.derive();
    if (gas) { p.speed = clamp(p.speed + this.thrust(dt, end, load) * dt, (this.D.free ? 88 : 60) + 90 * (settings.help ? this.grab || 0 : 0), 390); this.stalling(dt); } else { p.speed += (want - p.speed) * (want > p.speed ? .75 + this.boosting * .6 : .6 + this.braking * 1.1) * dt; p.speed = clamp(p.speed - (p.fwd.y > 0 ? 1 - (this.grab || 0) : 1) * p.fwd.y * 26 * dt - load * 9 * this.J.bleed * this.M.keep * dt, 88 + 62 * (settings.help ? this.grab || 0 : 0), 390); } this.g = damp(this.g, 1 + load * p.speed / 26 * (1 + this.highG * .3), 6, dt);
    b.copy(p.fwd).multiplyScalar(p.speed); p.vel.lerp(b, 1 - Math.exp(-6 * dt)); p.pos.addScaledVector(p.vel, dt); this.contact(false, dt); this.poseJet(dt, load * .95);
  }
  // Collision help: looks along several paths ahead, climbs over what it can and turns towards the open side of what it cannot.
  avoid(dt) {
    const p = this.p, sp = Math.max(p.speed, 90), y = p.pos.y, look = (o) => { const x = -Math.sin(p.yaw + o), z = -Math.cos(p.yaw + o); let m = -9; for (const s of AHEAD) { const D = sp * s, X = p.pos.x + x * D, Z = p.pos.z + z * D, w = 11 + D * .03, h = Math.max(0, heightAt(X + z * w, Z - x * w), heightAt(X - z * w, Z + x * w)) + 20 + Math.min(16, D * .06); m = Math.max(m, Math.atan2(h - y, D)); } return m; };
    const need = look(0), flat = Math.asin(clamp(p.vel.y / (p.vel.length() || 1), -1, 1)); let up = clamp((need - Math.min(flat, p.pitch)) * 5, 0, 2.6), veer = 0;
    if (Math.abs(p.fwd.y) > .9 && p.fwd.y > 0) up = 0;
    if (need > .22 && need > p.pitch - .1) { let best = need - .12, side = 0; for (const o of [.35, -.35, .7, -.7, 1.1, -1.1]) { const k = look(o) + Math.abs(o) * .16 - (Math.sign(o) === -Math.sign(p.sx) && Math.abs(p.sx) > .2 ? .2 : 0); if (k < best) { best = k; side = o; } } veer = clamp(side * 3, -1, 1) * clamp((need - .15) * 2.4, .3, 1.5); }
    for (const A of this.world.arches) for (const o of A.cols) { a.set(o.x - p.pos.x, o.y - y, o.z - p.pos.z); const f = a.dot(p.fwd); if (f < 0 || f > sp * 1.7) continue; b.copy(a).addScaledVector(p.fwd, -f); const L = b.length(), R = o.r + 17; if (L > R) continue; const side = Math.sign(a.x * Math.cos(p.yaw) - a.z * Math.sin(p.yaw)) || 1; veer = Math.abs(veer) > 1 ? veer : side * 1.5 * (1 - L / R + .35); }
    if (this.boss && !this.boss.fall) for (const s of [.5, 1, 1.5]) { c.copy(p.pos).addScaledVector(p.vel, s).sub(this.boss.pos); const dy = c.y - 6; c.applyAxisAngle(Y, -this.boss.yaw); const ax = Math.abs(c.x), deep = (ax < 70 ? 52 : 34) - Math.abs(dy); if (ax < 270 && c.z > -165 + ax * .4 && c.z < 130 && deep > 0) { const s2 = y > this.boss.pos.y + 6 ? 1 : -1; this.drop(1.7 * dt, s2); break; } }
    this.grab = damp(this.grab || 0, clamp(up / .8 + Math.abs(veer) * .7, 0, 1), 9, dt); this.help = damp(this.help, up > .25 || Math.abs(veer) > .25 ? 1 : 0, 8, dt); this.veer = damp(this.veer || 0, veer, 6, dt);
    if (up > 0) this.drop(up * dt, 1); if (Math.abs(this.veer) > .02) { p.q.premultiply(q1.setFromAxisAngle(Y, this.veer * dt)).normalize(); this.derive(); }
  }
  contact(easy, dt) {
    const p = this.p, end = this.result === 'win'; let hit = 0;
    const h = Math.max(heightAt(p.pos.x, p.pos.z), 0) + 4;
    if (p.pos.y < h) { normalAt(p.pos.x, p.pos.z, n); if (p.pos.y < 6) n.copy(Y); hit = easy || end || n.y > .4 && p.vel.dot(n) / p.speed > -.5 ? 1 : 2; p.pos.y = h + 4; }
    for (const A of this.world.arches) {
      const dx = p.pos.x - A.x, dz = p.pos.z - A.z; if (dx * dx + dz * dz > 62500) { A.side = 0; continue; }
      const s = Math.sign(dx * A.tx + dz * A.tz); if (A.side && s !== A.side && Math.abs(-dx * A.tz + dz * A.tx) < 105 && p.pos.y < 145 && this.t > (A.cool || 0) && !end) { A.cool = this.t + 12; this.score += 250; this.archN++; play('arch'); this.onEvent('note', 'Arch run +250'); } A.side = s;
      for (const o of A.cols) { a.set(p.pos.x - o.x, p.pos.y - o.y, p.pos.z - o.z); const L = a.length(); if (L < o.r + 4) { n.copy(a).divideScalar(L); p.pos.addScaledVector(n, o.r + 6 - L); hit = easy || p.vel.dot(n) / p.speed > -.5 ? 1 : 2; break; } }
    }
    if (this.boss && !this.boss.fall) { c.copy(p.pos).sub(this.boss.pos).applyAxisAngle(Y, -this.boss.yaw); const ax = Math.abs(c.x), wing = ax < 62 ? 30 : 13; if (ax < 240 && c.z > -100 + ax * .5 && c.z < 105 && Math.abs(c.y - 6) < wing) { n.set(0, c.y > 6 ? 1 : -1, 0); p.pos.y = this.boss.pos.y + 6 + n.y * (wing + 3); hit = easy || Math.abs(p.fwd.y) < .4 ? 1 : 2; } }
    if (hit === 2 && this.D.free) hit = 1; if (hit === 2 && settings.help && !settings.expert) { hit = 1; this.hurt(24, true); if (this.dead) return; }   // with the help on, a bad hit costs a lot of hull but is not the end
    if (hit === 2) { this.hurt(999, true); return; }
    if (hit === 1) { const d = p.vel.dot(n); if (d < 0) p.vel.addScaledVector(n, -1.5 * d); a.copy(p.vel).normalize(); a.y = Math.max(a.y, n.y > 0 ? .12 : -.3); q2.setFromUnitVectors(p.fwd, a.normalize()); p.q.premultiply(q2).normalize(); this.derive(); this.hurt(easy ? 14 : 20 + 40 * clamp(-d / p.speed, 0, .5), true); this.fx.spark(p.pos, 14); }
    // ground warning
    this.pull = false; if (!easy && !end) for (const s of [.5, 1, 1.5, 2]) if (p.pos.y + p.vel.y * s < Math.max(0, heightAt(p.pos.x + p.vel.x * s, p.pos.z + p.vel.z * s)) + 4) { this.pull = true; break; }
    if (this.pull && settings.help && this.help > .3) this.pull = false;   // no alarm while the collision help has it in hand
    this.cloud = this.cloud + (clamp(cloudiness(this.world.clouds, p.pos) * 2.2, 0, 1) - this.cloud) * (1 - Math.exp(-7.7 * dt));
  }
  poseJet(dt, load) {
    const p = this.p, j = this.jet, u = j.userData; if (u.swing) { const w = clamp((p.speed - 140) / 120, 0, 1) * .72; u.swing[0].rotation.y = -w; u.swing[1].rotation.y = w; } j.position.copy(p.pos); j.quaternion.copy(p.q); j.updateMatrixWorld();
    const f = (.75 + this.boosting * 1.15) * (1 - this.braking * .6) + Math.random() * .16; u.flames.forEach((m, i) => m.scale.set(1, 1, f * (i >= u.outer ? .9 : 1))); u.glows.forEach((g) => g.scale.setScalar(3.4 + this.boosting * 3.6 + Math.random() * .5));
    u.tips.forEach((t, i) => this.fx.feed(this.ribs[i], a.copy(t).applyMatrix4(j.matrixWorld), dt, clamp(.1 + load * .95 + this.boosting * .4, 0, 1)));
    if (load > .8 && !this.stalled && Math.random() < dt * 40) { a.set((Math.random() - .5) * 7, .9, 1).applyMatrix4(j.matrixWorld); this.fx.p(a.x, a.y, a.z, p.vel.x * .8, p.vel.y * .8, p.vel.z * .8, .22, 2, 8, [1, .93, .9], .3); }   // vapour off the wings
  }

  // ---------------------------------------------------------------- targeting and weapons
  range(r = STD.range) { return r * this.M.range * this.J.range; }
  // Orders the nearest-to-the-nose enemy first, mission targets a little ahead of the rest.
  rank(d) { return d.ang * 760 + d.dist * .42 - (d.must ? 170 : 0) + (d.dist > 2600 ? 900 : 0); }
  choose(skip) { let best = null, bs = 1e9; for (const d of this.drones) { if (d === skip || d.type === 'turret' && this.drones.some((x) => x.must && x.T.part && x.dist < 1500)) continue; const s = this.rank(d); if (s < bs) { bs = s; best = d; } } return best; }
  aim(t, by) { this.target = t; this.lock = 0; this.locked = false; this.tk = this.aimT = 0; if (by) { this.pickT = 7; play('tap'); } }
  weapons(dt) {
    const p = this.p, W = this.W, M = this.M; this.flares(dt); if (this.dead || this.result) { this.target = null; this.beamT = 0; this.beam.visible = false; this.salvo = null; this.locked = false; this.lock = 0; input.missile = input.special = input.next = input.flare = false; return; }
    for (const d of this.drones) { b.subVectors(d.pos, p.pos); d.dist = b.length(); d.ang = Math.acos(clamp(b.dot(p.fwd) / d.dist, -1, 1)); }
    // target: stays until it is destroyed, you switch, or you clearly line up on another one
    this.aimT += dt; this.pickT -= dt; let t = this.target; if (t && (t.gone || !this.drones.includes(t))) t = null; if (!t) { t = this.choose(); if (t !== this.target) this.aim(t); }
    if (input.next) { input.next = false; const l = [...this.drones].filter((d) => d !== t).sort((x, y) => (x.seen > this.t - 5) - (y.seen > this.t - 5) || this.rank(x) - this.rank(y)); if (l[0]) { if (t) t.seen = this.t; this.aim(t = l[0], true); } }
    if (t && this.pickT < 0 && t.ang > .5) { const o = this.choose(t); this.swapT = o && o.ang < .3 && o.dist < this.range() ? this.swapT + dt : 0; if (this.swapT > .7) { this.swapT = 0; this.aim(t = o); } } else this.swapT = 0;
    // lock: hold the target inside the missile's view and range
    if (t) { this.seeT = (this.seeT || 0) - dt; if (this.seeT <= 0) { this.seeT = .15; t.clear = this.sees(p.pos, t.pos) || !!t.T.site && this.sees(b.copy(p.pos).setY(p.pos.y + 170), t.pos); } const can = t.ang < (t.T.site ? .68 : .5) * M.wide * this.J.wide && t.dist < this.range() && t.clear !== false; this.inRange = t.dist < this.range(); const was = this.lock;
      if (can) { this.lock = Math.min(1, this.lock + dt / (STD.lock * this.D.lock) * M.lock * this.J.lock); this.tk -= dt; if (this.lock < 1 && this.tk <= 0) { this.tk = .13; play('tick'); } if (this.lock >= 1 && was < 1) { this.locked = true; play('lock'); buzz(18); } } else { this.lock = Math.max(0, this.lock - dt * 2.2); if (this.lock < .6) this.locked = false; } }
    // guns fire by themselves when the nose is on an enemy
    this.gunT -= dt; const reach = 620 * M.reach; let g = null, gb = settings.autogun ? .13 : 0; if (gb) for (const d of this.drones) if (d.dist < reach && d.ang < gb) { gb = d.ang; g = d; } if (g && !(this.t > (g.gc || 0))) { if (!g.gs) g = null; } else if (g) { g.gc = this.t + .2; g.gs = this.sees(p.pos, g.pos); if (!g.gs) g = null; }
    this.firing = !!g || input.fire; if (this.firing && this.gunT <= 0) {
      this.gunT = Math.max(this.gunT, -dt) + .1;   // what is left over counts, so the gun is as quick at every frame rate
       this.side = -(this.side || 1); this.shots++; const from = b.set(this.side * 1.4, -.1, -6).applyMatrix4(this.jet.matrixWorld).clone(), dir = p.fwd.clone(), at = g || t;
      if (at) { c.copy(at.pos).addScaledVector(at.vel, at.pos.distanceTo(from) / 1000).sub(from).normalize(); const off = Math.acos(clamp(c.dot(dir), -1, 1)); if (off < .22) dir.lerp(c, off < .15 ? .97 : .6).normalize(); }
      dir.x += (Math.random() - .5) * .008; dir.y += (Math.random() - .5) * .008; this.bullets.push({ p: from, v: dir.multiplyScalar(1000), life: .7 * M.reach + .15, w: 1.5, len: 26, col: MINE, foe: false, dmg: 4.6 * this.J.gun * M.gun * this.hot(), gun: true }); play('gun'); this.fx.p(from.x, from.y, from.z, p.vel.x, p.vel.y, p.vel.z, .06, 5, 3, [1, .75, .35], .8, 1);
    }
    // missiles: two rails that reload on their own
    this.special(dt, t); const quick = STD.reload * M.load * (this.order === 'form' ? .7 : 1); this.rails.forEach((r, i) => { if (r < 1 && this.msl > this.rails.filter((x) => x >= 1).length) this.rails[i] = Math.min(1, r + dt / quick); });
    if (input.missile) { input.missile = false; const i = this.rails.findIndex((r) => r >= 1);
      if (!this.locked) this.onEvent('nolock', t && !this.inRange ? 'Too far to lock' : 'Not locked yet'); else if (i < 0) this.onEvent('nolock', this.msl ? 'Reloading' : 'No missiles left');
      else { this.rails[i] = 0; if (!this.D.free) this.msl--; { b.set((i % 2 ? 1 : -1) * 4, -1.2, 0).applyMatrix4(this.jet.matrixWorld); this.launch('me', t, b, p.vel, STD); } buzz(35); } }
    // special weapons: each target locks one after the other while it stays in view, and one shot goes to each. Shots come back one at a time.
    this.spT = Math.min(1, this.spT + dt / (W.reload * M.sload)); const guided = !W.kind || W.kind === 'bomb', more = W.kind ? 0 : this.J.extra, slots = this.slots = W.slots + (W.kind === 'rocket' || W.kind === 'laser' ? 0 : M.salvo) + more, ready = this.ready = Math.min(this.sp, Math.floor(this.spT * slots + .001)), n = Math.min(ready, W.n + M.salvo + more);
    const fits = (d) => W.on === 'any' || !!d.T.part || (W.on === 'ground') === !!d.T.site, view = W.view * Math.min(1.35, this.J.wide), key = (d) => (d === t ? -1 : 0) - (d.must ? .3 : 0) - (d.sl || 0) * .5 + d.ang;
    const seek = this.seek = guided && n ? this.drones.filter((d) => fits(d) && d.dist < this.spRange(d) && d.ang < view).sort((x, y) => key(x) - key(y)).slice(0, n) : []; let busy = false;
    for (const d of this.drones) if (!seek.includes(d)) d.sl = Math.max(0, (d.sl || 0) - dt * 2.5); for (const d of seek) if ((d.sl || 0) < 1 && !busy) { busy = true; d.sl = Math.min(1, (d.sl || 0) + dt / (.4 * this.D.lock) * M.lock * this.J.lock); if (d.sl >= 1) play('tick'); }
    this.marks = seek.filter((d) => d.sl >= 1); this.predict(W, ready); const use = (k) => { if (!this.D.free) this.sp -= k; this.spT = Math.max(0, this.spT - k / slots); };
    if (input.special) { input.special = false; const l = this.marks;
      if (!this.sp) this.onEvent('nolock', `No ${W.name} left`); else if (!ready) this.onEvent('nolock', 'Reloading');
      else if (W.kind === 'rocket') { this.call('rocket'); use(1); this.salvo = { n: W.n + M.salvo * 4, t: 0 }; buzz(60); }
      else if (W.kind === 'laser') { this.call('laser'); use(1); this.beamT = 2.5 + M.salvo * .6; play('laser'); buzz(40); }
      else if (W.kind === 'rail') { this.call('rail'); use(1); this.fireSlug(); buzz(70); }
      else if (W.kind === 'free') { this.call('bomb'); this.side2 = -(this.side2 || 1); b.set(this.side2 * 3, -1.6, 0).applyMatrix4(this.jet.matrixWorld); const m = this.launch('me', null, b, p.vel, W); if (m) { use(1); m.up = p.pos.y - ground(p.pos.x, p.pos.z); } buzz(40); }
      else if (!l.length) this.onEvent('nolock', seek.length ? 'Not locked yet' : W.on === 'ground' ? 'No ground target in range' : 'No aircraft in range');
      else { this.call(W.kind === 'bomb' ? 'bomb' : W.range > 2000 ? 'far' : 'special'); use(l.length); l.forEach((d, k) => { b.set((k % 2 ? 1 : -1) * (3 + k), -1.4, 0).applyMatrix4(this.jet.matrixWorld); c.copy(p.vel).addScaledVector(rt.set(1, 0, 0).applyQuaternion(p.q), (k - (l.length - 1) / 2) * (W.kind ? 25 : 60)); this.launch('me', d, b, c, W); d.sl = 0; }); buzz(50); } }
  }
  // How far the special weapon reaches. A glide bomb goes further the higher you drop it.
  spRange(d) { const W = this.W, R = this.range(W.range); return W.kind === 'bomb' ? Math.min(R, 380 + Math.max(0, this.p.pos.y - d.pos.y) * 3.4) : R; }
  // Where a free-falling bomb would land if you dropped it now, how wide it hits, and how many targets are under it.
  predict(W, ready) {
    const I = this.impact, p = this.p; I.R = 0; I.n = 0; this.aimed = false;
    if (W.kind === 'rail') { this.aimed = ready > 0 && this.drones.some((d) => d.dist < this.range(W.range) && d.ang < .03 + d.T.r * .6 / d.dist); return; } if (W.kind !== 'free' || !ready) return;
    a.copy(p.vel); b.copy(p.pos).y -= 2; let k = 0; for (; k < 90; k++) { a.y -= FALL * .1; b.addScaledVector(a, .1); if (b.y < ground(b.x, b.z)) break; } if (k > 88) return; I.p.set(b.x, ground(b.x, b.z), b.z); I.R = this.cover(W, p.pos.y - ground(p.pos.x, p.pos.z)); I.d = 1e9; for (const d of this.drones) if (d.T.site) { const D = Math.hypot(d.pos.x - b.x, d.pos.z - b.z); I.d = Math.min(I.d, D); if (D < I.R + d.T.r * .5) I.n++; }
  }
  cover(W, up) { return W.spread ? clamp(100 + up * .5, 120, 330) : W.splash; }
  // Free-falling bombs: gravity does the rest. One that opens on the way down lets every piece look for its own target.
  fall(m, dt) {
    const W = m.W; m.v.y -= FALL * dt; m.p.addScaledVector(m.v, dt); m.m.position.copy(m.p); m.m.quaternion.setFromUnitVectors(FWD, n.copy(m.v).normalize()); const h = ground(m.p.x, m.p.z), part = this.drones.find((d) => d.T.part && d.pos.distanceTo(m.p) < d.T.r + 12);
    if (W.spread && !part && m.t > .4 && m.p.y - h < 130) {
      this.kill(m); this.fx.boom(m.p, .4); play('drop'); const R = this.cover(W, m.up), s = (m.v.y + Math.sqrt(m.v.y ** 2 + 2 * FALL * Math.max(0, m.p.y - h))) / FALL, x = m.p.x + m.v.x * s, z = m.p.z + m.v.z * s, N = W.spread + this.M.salvo * 3, dmg = W.dmg * this.M.sdmg * this.hot() * this.J.ground;
      const l = this.drones.filter((d) => d.T.site && Math.hypot(d.pos.x - x, d.pos.z - z) < R + d.T.r).sort((u, v) => v.must - u.must); for (let i = 0; i < N; i++) { const d = i < l.length * 3 && l[i % l.length], an = i * 2.4, r = R * Math.sqrt((i + .5) / N) * .9, X = d ? d.pos.x + (Math.random() - .5) * 14 : x + Math.cos(an) * r, Z = d ? d.pos.z + (Math.random() - .5) * 14 : z + Math.sin(an) * r, at = V().set(X, ground(X, Z) + 5, Z), T = .5 + i * .06; this.rain.push({ p: at, t: T, dmg, R: W.splash }); this.bullets.push({ p: m.p.clone(), v: at.clone().sub(m.p).divideScalar(T), life: T, w: 1.8, len: 12, col: ORB, ally: true }); } return;
    }
    if (m.p.y > h && !part) { if (m.t > 12) this.kill(m); return; } this.kill(m); this.burst(part ? m.p : c.set(m.p.x, h + 4, m.p.z), W);
  }
  burst(at, W, share = 1) {
    at = at.clone(); const R = W.splash, dmg = W.dmg * share * this.M.sdmg * this.hot(), near = clamp(1.3 - at.distanceTo(this.p.pos) / 1000, .15, 1), site = W.on === 'ground' ? this.J.ground : this.J.air; this.fx.boom(at, W.even ? 3.4 : R > 100 ? 2.4 : 1.2); play('boom', near); this.shake = Math.max(this.shake, near * .5);
    if (W.even) for (let i = 0; i < 9; i++) { const an = i * .7; this.fx.boom(a.set(at.x + Math.cos(an) * R * .55, at.y + 8, at.z + Math.sin(an) * R * .55), 1.5); }
    for (const o of [...this.drones]) { const D = (W.on === 'ground' && !o.T.part ? Math.hypot(o.pos.x - at.x, o.pos.z - at.z) + Math.max(0, Math.abs(o.pos.y - at.y) - 160) : o.pos.distanceTo(at)) - o.T.r; if (D < R) { this.hitT = .16; this.damage(o, dmg * site * (W.even ? 1 : 1 - .4 * clamp(D / R, 0, 1))); } }
  }
  // The railgun: one slug that crosses the map at once and goes through everything in line.
  fireSlug() {
    const p = this.p, W = this.W, from = b.set(0, -.9, -9).applyMatrix4(this.jet.matrixWorld).clone(), dir = p.fwd.clone(), R = this.range(W.range); let best = null, bs = 9; for (const d of this.drones) if (d.dist < R && d.ang < .03 + d.T.r * .6 / d.dist && d.ang < bs) { bs = d.ang; best = d; } if (best) dir.copy(best.pos).sub(from).normalize();
    let len = R; for (let s = 60; s < R; s += 30) if (from.y + dir.y * s < ground(from.x + dir.x * s, from.z + dir.z * s)) { len = s; break; } const dmg = W.dmg * this.M.sdmg * this.hot();
    for (const d of [...this.drones]) { const s = c.copy(d.pos).sub(from).dot(dir); if (s < 0 || s > len + d.T.r || c.addScaledVector(dir, -s).length() > d.T.r + 7) continue; this.hitT = .16; this.fx.boom(d.pos, .7); this.fx.spark(d.pos, 16, [.5, .85, 1]); if (d.hp > dmg) this.onEvent('hit', d.T.name); this.damage(d, dmg); }
    const S = this.slug; S.position.copy(from); S.quaternion.setFromUnitVectors(FWD, dir); S.len = len; S.visible = true; this.slugT = .4; for (let s = 20; s < Math.min(len, 1400); s += 26 + s * .05) { c.copy(from).addScaledVector(dir, s); this.fx.p(c.x, c.y, c.z, (Math.random() - .5) * 12, (Math.random() - .5) * 12, (Math.random() - .5) * 12, .9, 3, 9, [.6, .85, 1], .55, 1); } if (len < R) this.fx.boom(c.copy(from).addScaledVector(dir, len), .8);
    play('rail'); this.shake = Math.max(this.shake, .45); p.vel.addScaledVector(p.fwd, -14);
  }
  // Weapons that work without a missile: a stream of rockets, and a beam from the nose.
  special(dt, t) {
    const p = this.p, W = this.W, M = this.M, S = this.salvo;
    if (S) { S.t -= dt; while (S.n > 0 && S.t <= 0) { S.t += .075; S.n--; const from = b.set((S.n % 2 ? 1 : -1) * 4.4, -1.1, -2).applyMatrix4(this.jet.matrixWorld).clone(), dir = p.fwd.clone(); if (t) { c.copy(t.pos).addScaledVector(t.vel, t.dist / 560).sub(from).normalize(); if (c.dot(dir) > .965) dir.lerp(c, .75).normalize(); } dir.x += (Math.random() - .5) * .03; dir.y += (Math.random() - .5) * .03; dir.z += (Math.random() - .5) * .03; this.bullets.push({ p: from, v: dir.multiplyScalar(560), life: W.range * M.range / 560, w: 2.6, len: 9, col: ORB, foe: false, dmg: W.dmg * M.sdmg * this.hot(), R: W.splash, sm: 0 }); play('rocket'); this.shake = Math.max(this.shake, .14); } if (S.n <= 0) this.salvo = null; }
    if (this.slugT > 0) { this.slugT -= dt; const w = Math.max(.01, this.slugT / .4) ** 2 * 1.7; this.slug.scale.set(w, w, this.slug.len); if (this.slugT <= 0) this.slug.visible = false; }
    this.beamT = Math.max(0, this.beamT - dt); const on = this.beamT > 0, B = this.beam; B.visible = on; if (!on) return;
    const from = b.set(0, -.9, -9).applyMatrix4(this.jet.matrixWorld).clone(), dir = p.fwd.clone(); let hit = null, best = .15, len = W.range * M.range; for (const d of this.drones) if (d.ang < best + (d === t ? .05 : 0) && d.dist < len && this.sees(p.pos, d.pos)) { best = d.ang; hit = d; }
    if (hit) { dir.copy(hit.pos).sub(from); len = dir.length(); dir.divideScalar(len); } else for (let s = 60; s < len; s += 40) if (from.y + dir.y * s < Math.max(0, heightAt(from.x + dir.x * s, from.z + dir.z * s))) { len = s; break; }
    B.position.copy(from); B.quaternion.setFromUnitVectors(FWD, dir); const w = Math.min(1, this.beamT * 5) * (.85 + Math.random() * .3); B.scale.set(w, w, len); c.copy(dir).multiplyScalar(len).add(from); if (Math.random() < dt * 45) this.fx.spark(c, 2, [1, .55, .25]); if (Math.random() < dt * 25) this.fx.smoke(c, 5, 1, 1);
    if (hit) { this.hitT = .1; this.damage(hit, W.dmg * M.sdmg * this.hot() * dt); }
  }
  blast(at, R, dmg, first, k = .35) { this.fx.boom(at, k); play('boom', k * .8); if (first) this.damage(first, dmg); for (const o of [...this.drones]) if (o !== first && o.pos.distanceTo(at) < R + o.T.r) this.damage(o, dmg * .7); }
  // what your streak, your speed and a battered hull add to everything you fire
  hot() { const M = this.M; return (M.streak ? 1 + Math.min(.3, this.combo * .06) : 1) * (M.fast && this.p.speed > FLIGHT.cruise * this.J.speed * 1.12 ? 1.25 : 1) * (M.stand && this.hull < this.hullMax * .5 ? 1.5 : 1); }
  // A missile that lost you, by a hard turn, cloud or flares.
  shook(note, how = 'dodge') { this.score += 50; this.call(how); this.onEvent('note', note + ' +50'); if (this.M.cold) { this.patch(.05); this.rails.forEach((r, i) => { if (this.msl > i) this.rails[i] = 1; }); play('lock'); } }
  setOrder(id) { this.order = id; this.orderT = this.t; const o = ORDERS.find((x) => x.id === id); for (const f of this.allies) { f.tg = null; f.away = 0; f.msl = Math.min(f.msl, 1.5 + f.i); } this.onEvent('order', o); if (this.allies.length) this.call('order_' + id); }
  launch(who, target, pos, vel, W) { const m = this.missiles.find((x) => !x.on && x.who === who); if (!m) return null; m.on = true; m.t = 0; m.tg = target; m.W = W; m.p.copy(pos); m.v.copy(vel).multiplyScalar(W.kind === 'free' ? 1 : who === 'foe' ? 1.1 : 1.25); m.k = who === 'me' ? this.M.motor : 1; m.blind = false; if (m.v.length() < 60) m.v.set(0, 90, 0); const bomb = W.kind === 'bomb' || W.kind === 'free', u = m.m.userData; u.body.geometry = bomb ? bombGeo() : u.geo; u.flame.visible = !bomb; u.body.scale.setScalar(W.even ? 1.9 : 1.3); m.m.visible = true; m.sm = 0; m.lost = m.spoof = m.tried = false; m.bait = null; m.from = target?.pos.distanceTo(pos) || 0; play(bomb ? 'drop' : 'missile', who === 'ally' ? .35 : 1); if (who === 'me') this.shake = Math.max(this.shake, .18); return m; }
  moveShots(dt) {
    const p = this.p, B = this.bullets, live = !this.dead && !this.result;
    for (let i = B.length - 1; i >= 0; i--) {
      const o = B[i]; o.life -= dt; b.copy(o.p); o.p.addScaledVector(o.v, dt); let dead = o.life <= 0;
      if (!dead && !o.foe && !o.ally) for (const d of this.drones) if (segDist(b, o.p, d.pos) < d.T.r) { dead = true; this.hits++; this.hitT = .16; this.fx.spark(o.p.lerp(d.pos, .5), 3, [1, .8, .4]); play('hit'); if (o.R) this.blast(o.p.clone(), o.R, o.dmg, d); else this.damage(d, this.gunDmg(d, o)); break; }
      if (o.R && !dead && (o.sm -= dt) <= 0) { o.sm = .03; this.fx.smoke(o.p, 2.2, .8, 2); }
      if (!dead && o.p.y < Math.max(0, heightAt(o.p.x, o.p.z))) { dead = true; if (o.R) this.blast(o.p.clone(), o.R, o.dmg * .7); else if (!o.foe) this.fx.p(o.p.x, o.p.y + 2, o.p.z, 0, 20, 0, .5, 4, 15, this.world.wet ? [.85, .92, .96] : [.72, .45, .33], .6); }
      if (!dead && o.foe && live && segDist(b, o.p, p.pos) < 6 * this.J.size) { dead = true; this.hurt(o.dmg); this.fx.spark(o.p, 5); }
      if (!dead && o.foe && this.friend?.hp > 0 && segDist(b, o.p, this.friend.pos) < 24) { dead = true; this.hitFriend(o.dmg); this.fx.spark(o.p, 4); }
      if (dead) { B[i] = B[B.length - 1]; B.pop(); }
    }
    this.incoming = false; this.inc = null; this.foes = 0; this.guide = null; let near = 1e9;
    for (let i = this.rain.length - 1; i >= 0; i--) { const r = this.rain[i]; if ((r.t -= dt) <= 0) { this.rain.splice(i, 1); this.blast(r.p, r.R || 42, r.dmg, null, .5); } }
    for (const m of this.missiles) {
      if (!m.on) continue; m.t += dt; if (m.W.kind === 'free') { this.fall(m, dt); continue; } const W = m.W, tgt = m.foe ? (live ? p : null) : m.tg, bomb = W.kind === 'bomb', life = W.life || Math.max(5.4, W.range / W.speed + 1.6), sp = clamp(m.v.length() + dt * (W.acc || 260), 0, W.speed * m.k), alive = m.foe ? tgt : tgt && !tgt.gone && this.drones.includes(tgt);
      if (!m.foe && !alive && !m.lost) m.tg = this.drones.find((d) => d.pos.distanceTo(m.p) < 500 && !d.gone && (!W.on || W.on === 'any' || d.T.part || (W.on === 'ground') === !!d.T.site)) || null;
      if (W.hold && alive && !m.lost) { this.guide = m; m.blind = tgt.ang > W.hold && m.t > .5; }   // this one only sees what you point at
      if (bomb && m.t < .4) m.v.y -= 90 * dt; else if (alive && !m.lost && !m.blind) {
        c.copy(tgt.pos).addScaledVector(tgt.vel, Math.min(1, tgt.pos.distanceTo(m.p) / 500) * .6).sub(m.p); const L = c.length(); if (W.skim && L > 230) { let h = 0; for (const s of [40, 120, 220]) h = Math.max(h, heightAt(m.p.x + m.v.x / sp * s, m.p.z + m.v.z / sp * s)); c.y = (h + 17 - m.p.y) * 2.2; } else if (tgt.T?.site && L > 170) c.y += bomb ? Math.min(40, (L - 170) * .12) : W.top ? Math.min(520, (L - 170) * 1.25) : Math.min(190, (L - 170) * .6);   // missiles climb over the terrain and come down on ground targets
        c.normalize(); n.copy(m.v).normalize(); const ang = Math.acos(clamp(n.dot(c), -1, 1));
        const max = (m.foe ? this.D.seek * (.6 + .4 * this.J.size) * W.turn : (W.turn + m.t) * m.k) * dt; if (ang > 1e-4) n.lerp(c, Math.min(1, max / ang)).normalize(); m.v.copy(n).multiplyScalar(sp);
        if (W.once && !m.lost && m.t > .5 && ang > 1.3) { m.lost = true; this.onEvent('miss'); this.call('miss', tgt); }   // the big fast ones do not come back for a second try
        // enemy missiles are beaten by a hard turn, or by hiding in cloud
        if (m.foe && m.t > .8) { if (ang > 1.2 || this.cloud > .55) { m.lost = true; this.shook(this.cloud > .55 ? 'Lost you in the cloud' : 'Missile dodged'); } }
        if (m.foe && !m.lost && this.decoyT > 0 && m.t > .2 && L < 650) { m.lost = true; m.bait = (this.lights.at(-1)?.p || p.pos).clone(); this.shook('Missile fooled', 'flared'); }
        if (m.foe && !m.lost && m.t > .9 && !m.spoof) { m.spoof = true; if (this.allies.length && Math.random() < (this.order === 'cover' ? .6 : this.M.escort ? .3 : 0) + (this.order === 'cover' && this.M.escort ? .2 : 0)) { m.lost = true; this.flare(this.allies[0].pos); this.onEvent('note', 'Your squadron drew the missile away'); this.call('drew'); } }
        if (m.foe && !m.lost) { this.incoming = true; this.foes++; if (L < near) { near = L; this.inc = m; } }
        // enemy pilots fight back: flares and a hard break. Close shots, and shots from behind, are much harder to shake
        if (m.who === 'me' && !m.tried && L < 260 && !tgt.T.site && !tgt.T.part && !tgt.T.path) { m.tried = true; let k = this.D.evade * (tgt.T.ace ? 1.7 : tgt.T.big ? .5 : tgt.type === 'mig21' ? .55 : 1) * (1 - (W.sure || 0)) * this.M.sure; k *= (m.from < 450 ? .4 : m.from > 1100 * this.M.range * this.J.range ? 1.35 : 1) / m.k; if (dirOf(tgt.yaw, tgt.pitch, a).dot(n) > .7) k *= .6; if (this.t > (tgt.flr || 0) && Math.random() < k) { tgt.flr = this.t + 7; tgt.brk = 1.5; this.flare(tgt.pos); if (W.prox) { this.kill(m); this.burst(m.p, W, .6); continue; } m.lost = true; this.onEvent('note', 'Flares! It shook the missile off'); this.call('evade', tgt); continue; } }
        if (L < (m.foe ? 11 : m.tg.T.r + (W.prox || 8))) { this.kill(m); this.fx.boom(m.p, bomb ? 1.8 : W.prox ? 1.6 : W.splash > 100 ? 1.8 : .5); if (m.foe) { this.hurt(20); play('boom', .6); } else this.strike(tgt, m); if (bomb) { this.shake = Math.max(this.shake, .5 * clamp(1.3 - L2(m.p, p.pos) / 900, .1, 1)); play('boom', 1); } continue; }
      } else { m.v.setLength(Math.max(sp, 1)); if (m.bait) { m.bait.y -= 14 * dt; c.subVectors(m.bait, m.p); if (c.length() < 16) { this.kill(m); this.fx.boom(m.p, .6); play('boom', .4); continue; } m.v.normalize().lerp(c.normalize(), Math.min(1, dt * 5)).setLength(sp); } }   // a fooled missile chases the flare
      m.p.addScaledVector(m.v, dt); m.m.position.copy(m.p); m.m.quaternion.setFromUnitVectors(FWD, n.copy(m.v).normalize());
      m.sm -= dt; if (bomb) m.sm = 1; while (m.sm <= 0) { m.sm += m.who === 'ally' || W.n > 1 ? .03 : .018; this.fx.smoke(c.copy(m.p).addScaledVector(n, -4 - Math.random() * 4), m.foe ? 3 : 3.4, 1.6, 2); }
      if (m.who === 'me' && !m.lost && alive && m.t > life) { this.onEvent('miss'); this.call('miss', tgt); }
      if (m.t > life || m.lost && m.t > 4 || m.p.y < Math.max(0, heightAt(m.p.x, m.p.z)) && m.t > .3) { this.fx.boom(m.p, .4); play('boom', .25); this.kill(m); }
    }
  }
  get flareWait() { return Math.max(0, this.flareT - this.flareMax * (this.M.drops - 1)); }   // seconds until you can drop again
  // Your own flares: one press drops a fan of them, and every missile on your tail turns after them.
  flares(dt) {
    const p = this.p; this.flareT = Math.max(0, this.flareT - dt); this.decoyT = Math.max(0, this.decoyT - dt);
    if (input.flare) { input.flare = false; if (!this.dead && !this.result) { if (this.flareWait > 0) this.onEvent('nolock', 'Flares reloading'); else { this.flareT += this.flareMax; this.decoyT = 1.5; if (this.M.dazzle) for (const d of this.drones) if (!d.T.site && !d.T.part && !d.T.big && d.pos.distanceTo(p.pos) < 900) { d.st = 'roam'; d.stT = 6; d.wt = 0; d.gun = Math.max(d.gun, 3); } this.burstT = .6; this.burstN = 0; if (this.M.screen) this.foeGap = Math.max(this.foeGap, this.t + this.M.screen); play('flare'); buzz([20, 40, 20, 40, 20]); } } }
    if (this.burstT > 0) { this.burstT -= dt; this.burstN -= dt; while (this.burstN <= 0) { this.burstN += .085; for (const s of [-1, 1]) this.lights.push({ p: V().set(s * 2.5, -1.2, 5).applyMatrix4(this.jet.matrixWorld), v: V().set(s * (46 + Math.random() * 40), 12 - Math.random() * 26, 0).applyQuaternion(p.q).addScaledVector(p.vel, .86), t: 0, sm: 0 }); } }
    for (let i = this.lights.length - 1; i >= 0; i--) { const o = this.lights[i]; o.t += dt; if (o.t > 1.9) { this.lights.splice(i, 1); continue; } o.v.multiplyScalar(1 - Math.min(1, dt * 1.3)); o.v.y -= 26 * dt; o.p.addScaledVector(o.v, dt); const k = Math.min(1, (1.9 - o.t) * 1.6), z = 5 + Math.random() * 3; this.fx.p(o.p.x, o.p.y, o.p.z, 0, 0, 0, .06, z * 1.7 * k, z * k, [1, .62, .22], .8, 1); this.fx.p(o.p.x, o.p.y, o.p.z, 0, 0, 0, .05, z * .7 * k, z * .5 * k, [1, .97, .85], 1, 1); if ((o.sm -= dt) <= 0) { o.sm = .07; this.fx.smoke(o.p, 1.8, 1.1, 2); } }
  }
  flare(at) { for (let i = 0; i < 14; i++) this.fx.p(at.x, at.y - 2, at.z, (Math.random() - .5) * 90, -30 - Math.random() * 40, (Math.random() - .5) * 90, 1.4, 7, 2, [1, .85, .5], .95, 1); }
  gunDmg(d, o) { const M = this.M; if (!o.gun) return o.dmg; if (M.heat) { const i = this.rails.findIndex((r) => r < 1); if (i >= 0 && this.msl > this.rails.filter((x) => x >= 1).length) this.rails[i] = Math.min(1, this.rails[i] + M.heat / 10); } return o.dmg * (d === this.target && this.locked ? M.crack : 1) * (d.T.site || d.T.part ? M.ripper : 1); }
  strike(d, m) {
    if (m.who === 'me') { d.shot = m.from; d.shotT = this.t; } const W = m.W, ally = m.who === 'ally', dmg = W.dmg * (d.T.sea && W.sea || 1) * (ally ? 1 : (W === STD ? this.M.dmg * (d.hp >= d.max ? this.M.opener : 1) : this.M.sdmg) * this.hot() * (d.T.site || d.T.part ? this.J.ground : this.J.air)), at = d.pos.clone(), R = W.splash || (!ally && W === STD && this.M.frag ? 90 : 0); if (!ally) { this.hitT = .16; if (d.hp > dmg) this.onEvent('hit', d.T.name); }
    if (R) for (const o of [...this.drones]) if (o !== d && o.pos.distanceTo(at) < R + o.T.r) this.damage(o, dmg * (W.splash ? .7 : .35 * this.M.frag), ally); this.damage(d, ally && d.must && this.order !== 'attack' ? Math.min(dmg, Math.max(0, d.hp - d.max * .12)) : dmg, ally);
  }
  kill(m) { m.on = false; m.m.visible = false; }
  damage(d, dmg, ally) {
    if (d.gone) return; if (!ally) { const L = d.pos.distanceTo(this.p.pos); dmg *= L > 833 ? this.M.long : L < 400 ? this.M.close : 1; } d.hp -= dmg; d.hurt = 1; if (!ally) d.prey = false;   // hit one and it turns on you instead
    if (d.hp > 0) return; d.gone = true; const T = d.T;
    if (ally) { this.score += T.score >> 1; if (!T.part) this.call('wing', d); } else { if (this.M.medic) this.patch(this.M.medic); this.mine = (this.mine || 0) + 1; if (this.M.follow) { const i = this.rails.findIndex((r) => r < 1); if (i >= 0 && this.msl > this.rails.filter((x) => x >= 1).length) this.rails[i] = 1; } if (this.M.resup && this.mine % 4 === 0 && this.sp < this.spMax) this.sp++; this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 8; const how = d.shot > 1150 && this.t - d.shotT < .1 ? 'Long shot' : !T.site && !T.part && d.pos.distanceTo(this.p.pos) < 240 ? 'Close kill' : '', pts = T.score * Math.min(this.combo, 5) + (how ? 100 : 0); this.score += pts; this.onEvent('kill', { name: T.name, pts, combo: this.combo, ground: T.site, how }); this.call(how && !T.ace && Math.random() < .5 ? (how === 'Long shot' ? 'longshot' : 'closekill') : this.fate(d), d); buzz(45); this.freeze = .05; }
    this.kills++; if (d.must) this.need++; this.drones.splice(this.drones.indexOf(d), 1);
    const k = d.type === 'core' ? 3 : d.type === 'engine' ? 2 : T.big || T.site ? 1.6 : 1.1; this.fx.boom(d.pos, k); const near = clamp(1.2 - d.pos.distanceTo(this.p.pos) / 1200, .3, 1); play('boom', near); this.shake = Math.max(this.shake, near * .3 * k);
    if (this.M.chain && !ally) { const at = d.pos.clone(); for (const o of [...this.drones]) if (!o.gone && o.pos.distanceTo(at) < 150 + o.T.r) this.damage(o, 45 * this.M.chain, true); }
    if (T.site || T.part) { this.bin(d); d.burn = 14; if (T.part && d.type !== 'core') this.boss.burn.push(d.off); if (T.site) (this.fires ||= []).push({ p: d.pos.clone(), t: 0 }); }
    else { this.fx.drop(d.rib); d.t = 0; d.spin = (Math.random() < .5 ? -1 : 1) * (4 + Math.random() * 4); this.wrecks.push(d); }     // the wreck spirals down
    if (d.type === 'engine') this.patch(.18);
    if (d.type === 'engine' && !this.drones.some((x) => x.type === 'engine')) { this.add('core', {}, (x) => (x.off = LEV.core)); this.moveBoss(0); this.onEvent('radio', this.mission.core); this.onEvent('wave', 'The core is open'); }
    if (d.type === 'core') { this.boss.fall = .001; for (const x of [...this.drones]) if (x.T.part) this.damage(x, 1e4, true); }
    if (this.need >= this.musts) this.slowT = 1.5;
  }
  // what kind of loss this is, for the radio
  fate(d) { const T = d.T; return T.part ? (d.type === 'engine' ? 'engine' : 'special') : T.path ? 'killcruise' : T.ace ? 'killace' : T.big ? 'killbig' : T.sea ? 'killship' : d.type === 'parked' ? 'killpark' : d.drive ? 'killtruck' : d.type === 'sam' ? 'killsam' : T.site ? 'killground' : this.combo > 3 && Math.random() < .5 ? 'streak' : 'kill'; }
  patch(k) { if (!this.dead) this.hull = Math.min(this.hullMax, this.hull + this.hullMax * k); }
  hurt(x, crash) {
    if (this.dead || this.result === 'win' || (crash && this.sinceHit < .6)) return; if (!crash) { x *= (1 + this.level * .05) * this.D.hurt; const M = this.M; x *= M.tough; if (M.react && this.sinceHit > 1 && this.t > (this.reactT || 0)) { this.reactT = this.t + 12; this.sinceHit = 0; this.onEvent('note', 'The armour held'); play('hit'); return; } if (M.gee && (this.highG > .4 || this.braking > .5)) x *= .7; if (M.low && this.p.pos.y - Math.max(0, heightAt(this.p.pos.x, this.p.pos.z)) < 110) x *= .65; } const was = this.hull; this.hull -= x; if (this.D.free) this.hull = Math.max(this.hull, this.hullMax * .4); this.sinceHit = 0; this.flash = Math.min(1, this.flash + x / 18); this.shake = Math.max(this.shake, Math.min(1, .2 + x / 40)); play('hurt'); buzz(x > 10 ? 90 : 30);
    if (this.hull <= 0 && this.run?.lives > 0) { this.run.lives--; this.hull = this.hullMax * .5; this.sinceHit = 0; if (x > 900) { this.p.pos.y += 120; this.p.vel.y = 60; } this.fx.boom(this.p.pos, 1); play('boom'); this.onEvent('note', 'Second chance used'); this.call('again'); return; }
    if (this.hull <= 0) { this.hull = 0; this.dead = true; this.crashed = x > 900; this.jet.visible = false; this.fx.boom(this.p.pos, 1.8); play('boom'); this.shake = 1.1; this.ribs.forEach((r) => this.fx.drop(r)); this.finish('down'); }
    else if (was > this.hullMax * .3 && this.hull <= this.hullMax * .3) this.call('low'); else if (!this.dead && !this.result) this.call(crash ? 'bump' : 'hit');
  }
  // tells the radio that something happened, and who it happened to
  call(k, about) { this.onEvent('chat', k, about); }

  // ---------------------------------------------------------------- drones
  ai(dt) {
    const me = this.p, quiet = this.dead || this.result;
    if (this.fires) for (const f of this.fires) { f.t += dt; if (f.t < 25 && Math.random() < dt * 14) this.fx.p(f.p.x, f.p.y - 8, f.p.z, 6, 22, 0, 2.8, 9, 34, [.13, .09, .12], .5); if (f.t < 9 && Math.random() < dt * 14) this.fx.p(f.p.x + (Math.random() - .5) * 12, f.p.y - 10, f.p.z, 0, 16, 0, .6, 13, 4, [1, .42, .1], .9, 1); }
    for (const d of this.drones) {
      const T = d.T, D = this.D, p = d.prey && this.friend?.hp > 0 ? this.friend : me; b.subVectors(p.pos, d.pos); const L = b.length(); d.stT -= dt; d.wt -= dt; d.gun -= dt; d.msl -= dt; d.hurt = Math.max(0, d.hurt - dt * 6); d.obj.userData.mat.emissiveIntensity = (d.type === 'core' ? .8 + .3 * Math.sin(this.t * 7) : .55) + d.hurt * 2.4; let face = 1;
      if (d.hp < d.max * .5) { d.smokeT -= dt; if (d.smokeT <= 0) { d.smokeT = .05; this.fx.smoke(d.pos, 4, 1, 1); } }
      if (T.path) { this.cruiseOn(d, dt); continue; } if (d.drive) this.driveOn(d, quiet ? 0 : dt); if (T.site || T.part) { if (T.gun && !d.drive) d.obj.rotation.y = Math.atan2(-b.x, -b.z); }
      else { dirOf(d.yaw, d.pitch, a); face = a.dot(b) / L; this.pilot(d, L, face, quiet, dt); }
      if (quiet) continue;
      const gunAt = T.guns || (T.sea ? 950 : 760), at = T.at || [260, T.sea ? 1200 : 1450], shoot = T.gun && d.gun <= 0 && L < gunAt, fox = T.msl && p === me && d.msl <= 0 && L > at[0] && L < at[1], clear = (shoot || fox) && this.sees(d.pos, p.pos);
      if (shoot && clear && (T.big || T.site || T.part || face > .955) && !(d.flip ? b.y > 20 : T.part && b.y < -20)) {
        const [v, rounds, dmg] = T.gun, orb = T.big || T.site || T.part; d.burst = d.burst > 0 ? d.burst - 1 : rounds; d.gun = d.burst ? .13 : (orb ? 2.7 : T.ace ? 1.3 : 2) / D.fire;
        c.copy(p.pos).addScaledVector(p.vel, L / v * Math.min(1.02, .85 + (D.aim - 1) * .14)).sub(d.pos).normalize(); const sprd = this.cloud > .5 ? .25 : .06 / D.aim; c.x += (Math.random() - .5) * sprd; c.y += (Math.random() - .5) * sprd; c.z += (Math.random() - .5) * sprd;
        this.bullets.push({ p: d.pos.clone(), v: c.clone().multiplyScalar(v), life: 2.7, w: orb ? 5 : 3, len: orb ? 13 : 18, col: orb ? ORB : FOE, foe: true, dmg });
      }
      if (fox && clear && (T.site || face > .86) && this.cloud < .5 && this.foes < D.foes && this.t > this.foeGap) { const hide = this.J.stealth * this.M.hide; d.msl = (T.msl + Math.random() * 4) / hide / D.fire; this.foes++; this.foeGap = this.t + 2.2 / hide; this.launch('foe', p, d.pos, d.vel, L > 900 ? FAR : FOEM); this.incoming = true; this.onEvent('warn'); this.call(T.site ? 'sam' : 'missile', d); }
    }
  }
  pilot(d, L, face, quiet, dt) {
    const p = d.prey && this.friend?.hp > 0 ? this.friend : this.p, T = d.T; let sp = T.v;
    if (d.prey && p !== this.p && !(d.wide > this.t)) { d.st = 'hunt'; d.stT = 3; if (L < 130) d.wide = this.t + 3.5; }   // after the transport
    if (T.flee) { if (d.wt <= 0 || d.wp.distanceToSquared(d.pos) < 20000) { d.wt = 3; const out = Math.atan2(d.pos.x - p.pos.x, d.pos.z - p.pos.z), R = Math.hypot(d.pos.x, d.pos.z), side = Math.atan2(d.pos.x, d.pos.z) + (Math.sin(d.yaw + Math.PI - Math.atan2(d.pos.x, d.pos.z)) > 0 ? 1 : -1) * (1.6 + Math.max(0, R / ARENA - .55) * 2), an = R > ARENA * .55 ? side : out; d.wp.set(d.pos.x + Math.sin(an) * 900, 0, d.pos.z + Math.cos(an) * 900); const wr = Math.hypot(d.wp.x, d.wp.z), far = ARENA * .7; if (wr > far) { d.wp.x *= far / wr; d.wp.z *= far / wr; } d.wp.y = clamp(ground(d.wp.x, d.wp.z) + 260, 380, 900); } sp *= L < 700 ? 1.12 : 1; }
    else if (T.big) { if (d.wt <= 0 || d.wp.distanceToSquared(d.pos) < 14000) { d.wt = 9; const an = p.yaw + (Math.random() - .5) * 1.7, R = 800 + Math.random() * 500; d.wp.set(p.pos.x - Math.sin(an) * R, 390 + Math.random() * 130, p.pos.z - Math.cos(an) * R); } }
    else {
      if (d.stT <= 0) { const busy = this.drones.filter((x) => x.st === 'hunt').length; d.st = d.st === 'hunt' || quiet || (busy >= (this.wave > 0 || this.level > 2 ? 3 : 2) + this.D.hunt && !T.ace) ? 'roam' : 'hunt'; d.stT = d.st === 'hunt' ? (T.msl ? 8 : 5) : (T.ace ? 2.5 : 4) + Math.random() * 4; d.wt = 0; }
      // a long-range pilot who finds you too close runs for a while, then turns back for another shot
      if (T.keep && !quiet) { if (L < T.keep && L > 300 && this.t > (d.rest || 0)) { d.run = this.t + 5.5; d.rest = this.t + 15; } if (this.t < d.run) { if (L < 260) d.run = 0; else { const an = Math.atan2(d.pos.x - p.pos.x, d.pos.z - p.pos.z); d.wp.set(d.pos.x + Math.sin(an) * 900, 0, d.pos.z + Math.cos(an) * 900); const r = Math.hypot(d.wp.x, d.wp.z), far = ARENA * .8; if (r > far) { d.wp.x *= far / r; d.wp.z *= far / r; } d.wp.y = ground(d.wp.x, d.wp.z) + 320; d.wt = 0; sp *= 1.3; } } }
      if (this.t < (d.run || 0)) d.chased = false; else if (d.st === 'hunt') { if (T.msl && L < 900 && face < .3) d.wp.copy(p.pos).addScaledVector(p.fwd, -170); else d.wp.copy(p.pos).addScaledVector(p.vel, clamp(L / 420, 0, .8)); d.wp.y = Math.max(d.wp.y, 90); if (L < 130) { d.st = 'roam'; d.stT = 4; d.wt = 0; } }
      else if (d.wt <= 0 || (d.wp.x - d.pos.x) ** 2 + (d.wp.z - d.pos.z) ** 2 < 8000) {
        // roam: run down the valleys, biased to stay in front of the player
        d.wt = 5; let best = null, bs = 1e9; const N = this.world.nodes, ahead = T.roam || 500, own = Math.min(900, 340 + ahead * .25), fx = p.pos.x - Math.sin(p.yaw) * ahead, fz = p.pos.z - Math.cos(p.yaw) * ahead;
        for (let k = 0; k < 26; k++) { const w = N[(Math.random() * N.length) | 0], dx = w.x - d.pos.x, dz = w.z - d.pos.z, D = Math.hypot(dx, dz) || 1, s = Math.abs(D - own) + (1 - (dx * a.x + dz * a.z) / D) * 260 + Math.hypot(w.x - fx, w.z - fz) * .75; if (s < bs) { bs = s; best = w; } }
        d.wp.set(best.x, Math.max(0, heightAt(best.x, best.z)) + 110 + Math.random() * (T.msl ? 480 : 260), best.z);
      }
      if (d.st === 'roam' && L < 330 && face < 0) sp *= 1.14; d.chased = this.missiles.some((m) => m.on && m.tg === d && m.p.distanceToSquared(d.pos) < 90000);      // chased: open the throttle and weave
    }
    if (L > (T.from || 700) + 250 && !T.flee) sp *= 1.7;
    this.steer(d, d.wp, sp, T.turn * ((d.brk -= dt) > 0 ? 2.1 : d.chased && this.D.evade ? 1.25 : 1), T.big ? 0 : d.chased ? .9 : T.ace ? .5 : .3, dt); d.obj.position.copy(d.pos); d.obj.rotation.set(d.pitch, d.yaw, d.roll * (T.big ? .7 : 1.05), 'YXZ'); this.fx.feed(d.rib, d.pos, dt);
  }
  steer(d, wp, sp, turn, weave, dt) {
    c.subVectors(wp, d.pos); dirOf(d.yaw, 0, a); const wy = Math.atan2(-c.x, -c.z) + Math.sin(this.t * 1.7 + (d.ph || 0)) * weave; let w = Math.atan2(c.y, Math.hypot(c.x, c.z));
    for (const s of [.5, 1, 1.6]) { const D = sp * s, h = Math.max(0, heightAt(d.pos.x + a.x * D, d.pos.z + a.z * D)) + 34; w = Math.max(w, Math.atan2(h - d.pos.y, D) + .05); }
    const tr = clamp(wrap(wy - d.yaw) * 2, -1, 1) * turn; d.yaw = wrap(d.yaw + tr * dt); d.pitch = damp(d.pitch, clamp(w, -.8, 1.15), 2.4, dt); d.roll = damp(d.roll, tr, 4, dt); dirOf(d.yaw, d.pitch, d.vel).multiplyScalar(sp); d.pos.addScaledVector(d.vel, dt); d.pos.y = Math.max(d.pos.y, heightAt(d.pos.x, d.pos.z) + 14, 14);
  }
  sees(f, t) { for (let k = 1; k < 7; k++) { const u = k / 7; if (heightAt(f.x + (t.x - f.x) * u, f.z + (t.z - f.z) * u) > f.y + (t.y - f.y) * u + 3) return false; } return true; }

  // ---------------------------------------------------------------- your squadron
  slot(f, o) { const p = this.p, [x, z] = SLOTS[f.i], k = this.order === 'form' ? .72 : 1; return o.set(p.pos.x + Math.cos(p.yaw) * x * k - Math.sin(p.yaw) * z, p.pos.y + 4 + f.i * 3, p.pos.z - Math.sin(p.yaw) * x * k - Math.cos(p.yaw) * z); }
  wing(dt) {
    const p = this.p, O = this.order, W = this.M.wing;
    this.allies.forEach((f, i) => {
      let t = null, bs = 1e9; f.msl -= dt; f.gun -= dt; const D = this.drones;
      if (!this.result && O !== 'form') {
        if (O === 'attack') t = this.target;
        else for (const d of D) { if (d.type === 'core') continue; const mates = this.allies.reduce((n, o) => n + (o !== f && o.tg === d), 0), at = O === 'cover' ? p.pos : f.pos, s = d.pos.distanceTo(at) + (d === f.tg ? -200 : 0) + mates * 420 + (O === 'cover' && d.st === 'hunt' ? -500 : 0) + (O === 'split' ? (d === this.target ? 350 : 0) + (f.name === 'Brick' ? (d.T.site ? -350 : 250) : d.T.site ? 350 : 0) : 0); if (s < bs && s < (O === 'cover' ? 1000 : 1900)) { bs = s; t = d; } }
      }
      f.tg = t; let sp = 155, near = 0;
      if (t) { const g = t.T.site || t.T.part; b.copy(t.pos).addScaledVector(t.vel, .5); if (g) b.y += 70; near = t.pos.distanceTo(f.pos); if (near < (g ? 230 : 130)) f.away = 2.6; if ((f.away = (f.away || 0) - dt) > 0) b.copy(f.pos).addScaledVector(dirOf(f.yaw + (i - 1) * .5, .25, n), 400); sp = near > 700 ? 250 : 165; }
      else { this.slot(f, b); const L = b.distanceTo(f.pos); sp = clamp(p.speed + L * .6 - 10, 90, 340); b.addScaledVector(p.vel, clamp(L / 200, .5, 1.2)); }
      this.steer(f, b, sp, 1.6, 0, dt); f.obj.position.copy(f.pos); f.obj.rotation.set(f.pitch, f.yaw, f.roll * .9, 'YXZ');
      if (t && !(f.away > 0)) { dirOf(f.yaw, f.pitch, n); c.subVectors(t.pos, f.pos).normalize(); const on = n.dot(c);
        if (near < 520 && f.gun <= 0 && on > .93) { f.burst = f.burst > 0 ? f.burst - 1 : 8; f.gun = f.burst ? .1 : 2.2; this.bullets.push({ p: f.pos.clone(), v: c.clone().multiplyScalar(900), life: near / 900, w: 1.4, len: 22, col: MINE, ally: true }); if (O === 'attack' || !t.must || t.hp > t.max * .15) this.damage(t, 1.3 * W, true); }
        if (f.msl <= 0 && near < 1300 && near > 180 && on > .8 && this.sees(f.pos, t.pos)) { f.msl = (O === 'attack' ? 7 : 10) * this.M.foxes * (.85 + Math.random() * .4) * (this.level ? 1 : 1); this.launch('ally', t, f.pos, f.vel, { ...STD, dmg: 48 * W }); } }
      f.obj.userData.flames.forEach((m) => (m.scale.z = .8 + Math.random() * .2)); const sw = f.obj.userData.swing; if (sw) { const w = clamp((sp - 150) / 120, 0, 1) * .7; sw[0].rotation.y = -w; sw[1].rotation.y = w; }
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
    const goal = this.goalLeft(); if (goal) return goal; const l = this.drones.filter((d) => d.must), n = this.musts - this.need, k = l[0]; if (!k) return n ? 'More on the way' : ''; if (k.type === 'core') return 'Destroy the core'; if (k.type === 'su57') return this.run ? 'Shoot down the ace' : 'Shoot down Magpie'; const m = n - (k.type === 'engine' ? 1 : 0); return `${m} ${k.type === 'engine' ? 'engine' : 'target'}${m === 1 ? '' : 's'} left`;
  }
  rules(dt, real) {
    this.sinceHit += dt; this.comboT -= dt; if (this.comboT <= 0) this.combo = 0;
    if (!this.dead && !this.result && (this.D.free ? this.sinceHit > 2 : this.sinceHit > 6 && !this.run)) this.hull = Math.min(this.hullMax, this.hull + dt * 2.5 * this.D.heal); if (this.M.mend && this.sinceHit > 5 && !this.result) this.patch(this.M.mend * dt);
    if (this.result) { this.endT += real; return; }
    this.hunt(dt); this.warnT -= dt; if (this.incoming && this.warnT <= 0) { this.warnT = .34; play('warn'); }
    const W = this.mission.waves, own = this.G && ['hold', 'escort', 'convoy'].includes(this.G.type); if (!this.D.free && !own) this.time -= dt;   // some goals run the clock themselves
    if (this.time < 30 && !own && !this.said.time) { this.said.time = 1e9; this.call('time'); }
    if (this.need >= this.musts) { this.bonus = { time: own ? 0 : Math.round(this.time) * 20, hull: Math.round(this.hull / this.hullMax * 100) * 10 }; this.score += this.bonus.time + this.bonus.hull; this.finish('win'); }
    else if (this.time <= 0 && !own) { this.time = 0; this.finish('time'); }
    else if (!this.drones.some((d) => d.must) && this.wave < W.length - 1) { this.waveT -= dt; if (this.waveT <= 0) { this.wave++; this.waveT = 2.2; const w = W[this.wave]; this.spawnWave(w); if (w.say) this.onEvent('radio', w.say); else if (this.wave) this.call(this.wave === W.length - 1 ? 'lastwave' : 'wave'); if (this.wave) { this.patch(this.run ? .22 : .2 + .15 * this.D.heal); this.sp = Math.min(this.spMax, this.sp + 2); } if (this.wave) this.onEvent('wave', (this.wave === W.length - 1 ? 'Last wave' : `Wave ${this.wave + 1}`) + (this.side3 ? ` from ${this.side3}` : '')); } }
  }
  finish(r) {
    this.result = r; this.endT = 0; this.stars = r !== 'win' ? 0 : 1 + (this.hull >= this.hullMax * .7) + (this.time >= this.timeMax * .5);
    this.credits = Math.round(this.score / (r === 'win' ? 10 : 22) * this.M.pay * this.D.pay * (r === 'win' ? this.mission.pay || 1 : 1) / 10) * 10; this.onEvent('end', r); if (r === 'win' && this.mission.win && !this.mission.kind) this.onEvent('radio', this.mission.win, true); else { const G = { trucks: 'late_trucks', escort: 'late_escort', intercept: 'late_intercept', chase: 'late_chase' }, k = this.mission.kind; this.call(r === 'win' ? (k ? 'win_' + k : 'win') : r === 'down' ? 'down' : G[k] || 'late'); }
  }

  // ---------------------------------------------------------------- chase camera
  placeCam(dt, snap) {
    const p = this.p, cam = this.cam; this.inside = settings.cockpit && this.mode === 'play' && !this.dead && !(this.boss?.fall && this.result); if (this.jet) this.jet.visible = !this.dead && !this.inside; if (this.inside) return this.seat(dt, snap);
    if (this.mode === 'menu') { const h = this.show, T = h > 1, e = (1 - (this.reveal = Math.min(1, (this.reveal ?? 1) + dt / 1.1))) ** 3, o = p.yaw + (T ? this.turn : h ? this.t * .45 : .62 + Math.sin(this.t * .13) * .16) - e * 2.4, R = (T ? 32 : h ? 29 : 31) * (1 + e * 1.6); cam.up.copy(Y); if (T) { const l = this.tilt; a.set(p.pos.x + Math.sin(o) * R * Math.cos(l), p.pos.y + Math.sin(l) * R, p.pos.z + Math.cos(o) * R * Math.cos(l)); } else a.set(p.pos.x + Math.sin(o) * R, p.pos.y + (h ? 6 : 3.6) + Math.sin(this.t * .21) * 1.5, p.pos.z + Math.cos(o) * R); cam.position.copy(a); if (h) { cam.lookAt(p.pos.x + Math.cos(o) * 2.6, p.pos.y - .5, p.pos.z - Math.sin(o) * 2.6); } else { dirOf(p.yaw, 0, b); cam.lookAt(p.pos.x + b.x * 4, p.pos.y + 5.6, p.pos.z + b.z * 4); } cam.fov = 48; cam.updateProjectionMatrix(); this.camPos.copy(a); return; }
    if (this.dead) { this.camPos.y += dt * 7; const o = this.endT * .25; cam.up.copy(Y); cam.position.copy(this.camPos); cam.position.x += Math.sin(o) * 6; cam.position.y = Math.max(cam.position.y, heightAt(cam.position.x, cam.position.z) + 8); cam.lookAt(p.pos); return this.jolt(cam); }
    if (this.boss?.fall && this.result) { cam.up.copy(Y); this.camPos.addScaledVector(p.vel, dt * .25); cam.position.copy(this.camPos); q1.setFromRotationMatrix(M4.lookAt(cam.position, this.boss.pos, Y)); cam.quaternion.slerp(q1, 1 - Math.exp(-2.2 * dt)); return this.jolt(cam); }
    this.view = damp(this.view || 0, input.watch && this.target && !this.result ? 1 : 0, 9, dt);
    const k = settings.expert ? 1 : 0; q2.copy(p.q); if (!k) q2.multiply(q1.setFromAxisAngle(FRONT, -p.bank * .72));
    if (snap) this.cq.copy(q2); else this.cq.slerp(q2, 1 - Math.exp(-(k ? 5.2 : 7) * dt)); up.set(0, 1, 0).applyQuaternion(this.cq); a.set(0, 0, -1).applyQuaternion(this.cq);
    b.copy(p.pos).addScaledVector(a, -(33 + this.boosting * 6 - this.braking * 5)).addScaledVector(up, 10.4); b.y = Math.max(b.y, heightAt(b.x, b.z) + 5, 4);
    this.camPos.copy(b); cam.position.copy(b); cam.up.copy(up); if (this.view > .02 && this.target) { n.subVectors(this.target.pos, p.pos).normalize(); se.copy(p.pos).addScaledVector(n, -36).addScaledVector(Y, 9); se.y = Math.max(se.y, heightAt(se.x, se.z) + 5); cam.position.lerp(se, this.view); q1.setFromRotationMatrix(M4.lookAt(cam.position, c.copy(p.pos).addScaledVector(a, 260).addScaledVector(up, 1), up)); q2.setFromRotationMatrix(M4.lookAt(cam.position, this.target.pos, Y)); cam.quaternion.copy(q1).slerp(q2, this.view); return this.jolt(cam); }
    c.copy(p.pos).addScaledVector(a, 260).addScaledVector(up, 1); cam.lookAt(c);
    const f = 56 + this.boosting * 15 - this.braking * 4; if (Math.abs(cam.fov - f) > .02) { cam.fov = snap ? f : damp(cam.fov, f, 6, dt); cam.updateProjectionMatrix(); }
    // the right stick swings the camera around the jet
    const lk = this.lk ||= { x: 0, y: 0 }; lk.x = damp(lk.x, pad.look.x, 9, dt); lk.y = damp(lk.y, pad.look.y, 9, dt); if (Math.hypot(lk.x, lk.y) > .01 && this.view < .5) { q1.setFromAxisAngle(up, -lk.x * 2.7); rt.set(1, 0, 0).applyQuaternion(cam.quaternion); q2.setFromAxisAngle(rt, -lk.y * .9); q1.multiply(q2); cam.position.sub(p.pos).applyQuaternion(q1).add(p.pos); cam.position.y = Math.max(cam.position.y, heightAt(cam.position.x, cam.position.z) + 5, 4); cam.quaternion.premultiply(q1); }
    this.jolt(cam);
  }
  // From the pilot's seat. The head leans with the load, the right stick looks around, and holding "target" turns to the target.
  seat(dt, snap) {
    const p = this.p, cam = this.cam, lk = this.lk ||= { x: 0, y: 0 }, H = this.head; lk.x = damp(lk.x, pad.look.x, 8, dt); lk.y = damp(lk.y, pad.look.y, 8, dt); this.view = 0; this.watch = damp(this.watch || 0, input.watch && this.target && !this.result ? 1 : 0, 9, dt);
    let yaw = -lk.x * 2.5, pit = .085 - lk.y * .85 + this.braking * -.02; if (this.watch > .01 && this.target) { n.subVectors(this.target.pos, p.pos).applyQuaternion(q1.copy(p.q).invert()).normalize(); yaw += (clamp(Math.atan2(-n.x, -n.z), -2.7, 2.7) - yaw) * this.watch; pit += (clamp(Math.asin(clamp(n.y, -1, 1)), -.5, 1.35) - pit) * this.watch; }
    H.x = damp(H.x, clamp(-p.sx * .035, -.05, .05) - Math.sin(yaw) * .15, 5, dt); H.y = damp(H.y, SIT + clamp((this.g - 1) * -.005, -.025, .02), 5, dt); H.z = damp(H.z, this.boosting * .035 - this.braking * .05, 5, dt); if (snap) H.set(0, SIT, 0);
    up.set(0, 1, 0).applyQuaternion(p.q); cam.up.copy(up); cam.position.copy(this.eye).add(H).applyQuaternion(p.q).add(p.pos); cam.quaternion.copy(p.q).multiply(q1.setFromEuler(eu.set(pit, yaw, 0, 'YXZ'))); this.camPos.copy(cam.position); this.cq.copy(p.q);
    const f = 66 + this.boosting * 7 - this.braking * 3; if (Math.abs(cam.fov - f) > .02) { cam.fov = snap ? f : damp(cam.fov, f, 6, dt); cam.updateProjectionMatrix(); } if (this.boosting > .5) this.shake = Math.max(this.shake, .11); this.jolt(cam);
  }
  jolt(cam) { const s = this.shake * this.shake; if (s > .001) { cam.rotateX(Math.sin(this.t * 71) * s * .05); cam.rotateY(Math.sin(this.t * 57 + 2) * s * .05); cam.rotateZ(Math.sin(this.t * 49 + 4) * s * .06); } }
}
const FALL = 46;   // how fast free bombs fall: slow enough to see them land
const L2 = (u, v) => u.distanceTo(v);
function makeBeam(col = [1, .16, .08]) { const g = new THREE.Group(), add = (r, c, o) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, -.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.frustumCulled = false; g.add(m); }; add(.35, [3, 2.6, 2], 1); add(1.2, col, .55); g.children[1].material.blending = THREE.NormalBlending; g.children[0].renderOrder = 2; g.visible = false; return g; }
const M4 = new THREE.Matrix4(), RIGHT = new THREE.Vector3(1, 0, 0), FRONT = new THREE.Vector3(0, 0, 1), MINE = new THREE.Color(3, 2.3, 1.1), FOE = new THREE.Color(3, .5, .35), ORB = new THREE.Color(3, 1.1, .3), FOEM = { n: 1, speed: 268, turn: 1, life: 7 }, FAR = { n: 1, speed: 340, turn: .8, life: 8 };   // enemy missiles: the one fired from far away is faster and turns wider
// How blocked the view is when setting off from a canyon node, 0 = clear run towards the sun.
function openRun(nd, dx, dz) { const k = dz < 0 ? 1 : -1; let bad = 0; for (let s = 60; s <= 780; s += 60) bad += Math.max(0, heightAt(nd.x + dx * k * s, nd.z + dz * k * s) - 90) / 200; return bad; }
const sd = V(), se = V();
function segDist(p0, p1, q) { sd.subVectors(p1, p0); se.subVectors(q, p0); const t = clamp(se.dot(sd) / (sd.lengthSq() || 1), 0, 1); return sd.multiplyScalar(t).sub(se).length(); }
Object.assign(Game.prototype, GOALS);
