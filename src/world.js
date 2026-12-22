import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SKIES } from './sky.js';
import { dress, paint } from './places.js';

export const ARENA = 2400;            // the jet is turned back past this radius
const CELL = 40, N = 240, HALF = (CELL * N) / 2;

// ---- seeded noise ----
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const perm = new Uint8Array(512);
{ const r = rng(77); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
const G = [[1, 0], [-1, 0], [0, 1], [0, -1], [.707, .707], [-.707, .707], [.707, -.707], [-.707, -.707]];
function perlin(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
  const g = (ix, iy, dx, dy) => { const q = G[perm[(perm[ix & 255] + iy) & 255] & 7]; return q[0] * dx + q[1] * dy; };
  const a = g(xi, yi, xf, yf), b = g(xi + 1, yi, xf - 1, yf), c = g(xi, yi + 1, xf, yf - 1), d = g(xi + 1, yi + 1, xf - 1, yf - 1);
  return (a + u * (b - a)) + v * ((c + u * (d - c)) - (a + u * (b - a)));
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const F = 1 / 1250;
const field = (x0, z) => { const x = x0 + shift; return perlin(x * F + 3.7, z * F + 9.1) + 0.22 * perlin(x * F * 2.4 + 40, z * F * 2.4); };
// Distance to the centre line of the nearest canyon.
export function canyonDist(x, z) {
  const n = field(x, z), e = 12;
  const gx = (field(x + e, z) - n) / e, gz = (field(x, z + e) - n) / e;
  return Math.abs(n) / Math.max(Math.hypot(gx, gz), 0.42 * F);
}
function canyonDir(x, z) {
  const n = field(x, z), e = 12;
  const gx = field(x + e, z) - n, gz = field(x, z + e) - n, l = Math.hypot(gx, gz) || 1;
  return [-gz / l, gx / l];
}
function canyonHeight(x, z) {
  const d = canyonDist(x, z), w = 150 + 70 * perlin(x / 700 + 11, z / 700), wild = smooth(-.02, .22, perlin(x / 1500 + 5, z / 1500 + 2));   // wild = table land, otherwise open plain
  let t = Math.min(1, Math.max(0, (d - w) / 150));
  const s = t * 3, f = Math.floor(s);
  t = t >= 1 ? 1 : (f + smooth(0.3, 0.95, s - f)) / 3;
  const butte = smooth(.33, .38, perlin(x / 360 + 60, z / 360 + 5)) * smooth(230, 330, d);
  const H = 26 + wild * (95 + 45 * perlin(x / 900, z / 900 + 30)) + butte * (190 - wild * 90);
  const floor = 13 + 9 * perlin(x / 90, z / 90) - 34 * (1 - smooth(14, 46, d));
  return floor + t * H + t * 9 * perlin(x / 110 + 9, z / 110);
}


// ---- maps ----
const hexes = (l) => l.map((h) => col(h));
const col = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
let LOT = 64;                                     // city block size
const RED = { strata: hexes(['#6d2f3d', '#93403c', '#b75440', '#d8794a', '#c25f42', '#e39a62', '#a94a3e', '#cf7048', '#eab07a']), top: hexes(['#d9935a', '#c67d50', '#a9764a']), low: hexes(['#8a9a55', '#5f8055', '#dba56c']) };
const canyon = {
  look: RED, canyon: true, plain: 60, cloudY: 660, raw: canyonHeight, deep: [.02, .12, .15], node: (x, z, h) => canyonDist(x, z) < 22 && h < 25, arch: ['#b75440', '#d8794a', '#c25f42', '#a94a3e'], tree: '#4c7258',
  site: (x, z, h) => h > 5 && h < 40 && canyonDist(x, z) < 90, low: 34, bank: 9,
};
export const MAPS = {
  canyon: { ...canyon, sky: 0 },
  night: { ...canyon, sky: 3, shift: 7300 },
  islands: {
    sky: 1, sea: true, cloudY: 640, low: 12, bank: 3, tree: '#3f8a52', arch: ['#c9b28c', '#b59a78', '#a08a72', '#d6c19a'], deep: [.01, .24, .33],
    look: { strata: hexes(['#c9b28c', '#a98f70', '#8f7c68', '#b39a7a', '#9a8672']), top: hexes(['#5ea04e', '#4a8c4a', '#7bb257']), low: hexes(['#f2dfb0', '#ead29a', '#f2dfb0']) },
    raw(x, z) {   // low green islands with wide beaches, and one hill here and there
      const n = perlin(x / 700 + 2, z / 700 + 6) + .4 * perlin(x / 280, z / 280 + 9) + .1 * perlin(x / 110, z / 110), k = smooth(.12, .22, n), hill = smooth(.42, .72, n);
      return -26 + 32 * smooth(.02, .13, n) + k * 17 + hill * 95 + k * 7 * perlin(x / 90, z / 90);
    },
    node: (x, z, h) => h < 60, site: (x, z, h) => h > 5 && h < 130, archOk: (h) => h < -12,
  },
  ice: {   // a frozen sea: flat floes with dark water between them, mountains only on the horizon
    sky: 2, plain: -4, cloudY: 690, low: 7, bank: 2, tree: '#5d7f8c', snow: true, deep: [.10, .26, .38],
    look: { strata: hexes(['#7f93b4', '#93a6c6', '#a8bad6', '#8a9dbf', '#b4c6de']), top: hexes(['#f3f6ff', '#e6eefa', '#ffffff']), low: hexes(['#a9c8de', '#dceaf6', '#eef5fc']) },
    raw(x, z) {
      const w = 90 * perlin(x / 420 + 9, z / 420), c = Math.abs(perlin((x + w) / 520 + 1, (z - w) / 520 + 3)), c2 = Math.abs(perlin((x - w) / 300 + 21, z / 300 + 13)), bay = smooth(.2, .32, perlin(x / 900 + 31, z / 900 + 8));
      const floe = Math.min(smooth(.012, .05, c), smooth(.0, .035, c2)) * (1 - bay), shore = smooth(.05, .3, perlin(x / 1000 + 3, z / 1000 + 17)), R = Math.hypot(x, z), far = smooth(2700, 3900, R) * smooth(-.25, .15, perlin(x / 1500 + 14, z / 1500));
      return -14 + 22 * floe + shore * floe * (16 + 34 * Math.max(0, perlin(x / 260 + 5, z / 260))) + far * (190 + 420 * Math.max(0, 1 - Math.abs(perlin(x / 640 + 1, z / 640 + 3)) * 2.6));
    },
    node: (x, z, h) => h < 60, site: (x, z, h) => h > 5 && h < 60,
  },
  city: {   // Meridian: glass towers around a bay
    sky: 4, sea: true, cloudY: 900, low: 60, bank: -20, city: 'bay', deep: [.02, .14, .24],
    look: { strata: hexes(['#6a6876', '#74727e']), top: hexes(['#5d7a56', '#66705f', '#6a6876']), low: hexes(['#6a6876', '#5f5e6b', '#5f7d57']) },
    raw(x, z) { const n = perlin(x / 1300 + 3.2, z / 1300 + 8.4) + .3 * perlin(x / 420, z / 420 + 2); return -24 + 34 * smooth(-.06, .0, n); },
    node: (x, z, h) => h < 40, site: (x, z, h) => h > 5,
  },
  gulf: {   // a new city between the desert and the sea
    sky: 6, sea: true, cloudY: 1000, low: 60, bank: 5, city: 'gulf', lot: 80, tree: '#4f8a4a', deep: [.01, .30, .34],
    look: { strata: hexes(['#d9b98a', '#cfae80']), top: hexes(['#d8b880', '#cdab72', '#dfc28e']), low: hexes(['#ead2a0', '#d2b27c', '#dcc08c']) },
    raw(x, z) { const n = perlin(x / 1150 + 23.2, z / 1150 + 48.4) + .22 * perlin(x / 380 + 7, z / 380 + 2) + .12; return -24 + 33 * smooth(-.05, .01, n) + 14 * smooth(.3, .6, n) * (1 + perlin(x / 160, z / 160)); },
    node: (x, z, h) => h < 40, site: (x, z, h) => h > 5 && h < 40,
  },
  town: {   // an old river city: red roofs, bridges, parks and church towers
    sky: 8, plain: 14, cloudY: 760, low: 0, bank: -20, city: 'old', lot: 80, tree: '#4f8a45', deep: [.03, .16, .18],
    look: { strata: hexes(['#8f8a72', '#9a947c']), top: hexes(['#86a855', '#729a4c', '#9ab464']), low: hexes(['#8f8a72', '#9a947c', '#8f8a72']) },
    raw(x, z) { const d = canyonDist(x, z), R = Math.hypot(x, z), far = smooth(2500, 3600, R); return -14 + 24 * smooth(62, 84, d) + smooth(120, 500, d) * 7 * (1 + perlin(x / 600, z / 600)) + far * (24 + 70 * Math.max(0, perlin(x / 700 + 4, z / 700))); },
    node: (x, z, h) => h < 40, site: (x, z, h) => h > 5 && h < 26,
  },
  farm: {   // flat patchwork fields with villages, roads, woods and wind turbines
    sky: 1, plain: 16, cloudY: 700, low: 0, bank: -20, tree: '#4c8a42', fields: true, deep: [.03, .20, .24],
    look: { strata: hexes(['#8a7a58', '#97865f']), top: hexes(['#8fb552', '#7aa648', '#a3c25e']), low: hexes(['#9a8a5e', '#8a7a58', '#9a8a5e']) },
    raw(x, z) { const d = canyonDist(x, z), far = smooth(2700, 3800, Math.hypot(x, z)); return -12 + 26 * smooth(26, 62, d) + smooth(60, 700, d) * 13 * (1 + perlin(x / 800 + 4, z / 800)) + far * (20 + 110 * Math.max(0, perlin(x / 900 + 4, z / 900 + 40))); },
    node: (x, z, h) => h < 70, site: (x, z, h) => h > 5 && h < 60,
  },
  desert: {   // dunes, a salt plain, oases, pyramids, oil pumps and a mud-brick town
    sky: 6, plain: 14, cloudY: 1000, low: 4, bank: -20, tree: '#5f9a48', arch: ['#c99a62', '#b8854f', '#d9b07a', '#a8764a'], arches: 3, deep: [.02, .26, .28],
    look: { strata: hexes(['#c98a48', '#d2954f', '#bd7f42']), top: hexes(['#dba45c', '#cf964e', '#e3b06a']), low: hexes(['#7fa552', '#7fa552', '#9ab05e']) },
    raw(x, z) {
      const v = (x * .93 + z * .36) / 330 + 1.5 * perlin(x / 800 + 2, z / 800), f = v - Math.floor(v), saw = f < .72 ? f / .72 : (1 - f) / .28, big = smooth(-.2, .12, perlin(x / 1300 + 7, z / 1300 + 3)) * smooth(500, 900, Math.hypot(x - 650, z + 750));
      const oasis = smooth(.3, .42, perlin(x / 620 + 44, z / 620 + 12)); return 12 + 5 * perlin(x / 240, z / 240) + big * (6 + 62 * saw * saw * (3 - 2 * saw)) * (1 - oasis) - oasis * 22;
    },
    node: (x, z, h) => h < 70, site: (x, z, h) => h > 5 && h < 50,
  },
  lakes: {   // autumn woods around a hundred lakes
    sky: 5, plain: 14, cloudY: 660, low: 5, bank: 1, tree: '#c9722e', wood: true, deep: [.02, .15, .24],
    look: { strata: hexes(['#8a7a66', '#7a6c5c', '#968670']), top: hexes(['#a8863a', '#8f8c40', '#bd7a34']), low: hexes(['#c9b482', '#b8a070', '#c9b482']) },
    raw(x, z) { const n = perlin(x / 560 + 12, z / 560 + 33) + .4 * perlin(x / 230 + 3, z / 230) + .06, far = smooth(2700, 3900, Math.hypot(x, z)); return -14 + 24 * smooth(-.06, .05, n) + 26 * smooth(.12, .7, n) * (1 + .6 * perlin(x / 150, z / 150)) + far * (30 + 190 * Math.max(0, perlin(x / 800 + 9, z / 800))); },
    node: (x, z, h) => h < 70, site: (x, z, h) => h > 5 && h < 60,
  },
};

const W = N + 1, H = new Float32Array(W * W), shade = new Float32Array(W * W), open = new Float32Array(W * W);
let map = null, shift = 0, LIGHT, lots = null;
// Each cell is split along the flatter diagonal so cliffs follow their contours.
const diagAC = (a, b, c, d) => Math.abs(a - c) < Math.abs(b - d);

export function heightAt(x, z) {
  const u = (x + HALF) / CELL, v = (z + HALF) / CELL;
  const i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i >= N || j >= N) return map.plain ?? -24;
  if (lots) { const b = lots.get(Math.floor(x / LOT) * 4096 + Math.floor(z / LOT)); if (b) { const u = Math.abs(x - b.x) / b.w, w = Math.abs(z - b.z) / b.d; if (u < 1 && w < 1) return b.taper ? Math.max(b.g, b.g + b.h * (1 - Math.max(u, w))) : b.top; } }
  const fx = u - i, fz = v - j;
  const a = H[j * W + i], b = H[j * W + i + 1], c = H[(j + 1) * W + i + 1], d = H[(j + 1) * W + i];
  if (diagAC(a, b, c, d)) return fx > fz ? a + (b - a) * fx + (c - b) * fz : a + (c - d) * fx + (d - a) * fz;
  return fx + fz < 1 ? a + (b - a) * fx + (d - a) * fz : c + (d - c) * (1 - fx) + (b - c) * (1 - fz);
}
export function normalAt(x, z, out) {
  const e = 14;
  return out.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize();
}

// ---- baked light: sun shadow and sky openness per grid point ----
function bake() {
  const hl = Math.hypot(LIGHT.x, LIGHT.z), dx = LIGHT.x / hl, dz = LIGHT.z / hl, slope = LIGHT.y / hl;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF, h = H[j * W + i];
    let k = 1;
    for (let s = 1; s < 18; s++) { const L = s * 34; k = Math.min(k, 1 - (heightAt(x + dx * L, z + dz * L) - h - L * slope) / 26); if (k <= 0) { k = 0; break; } }
    shade[j * W + i] = Math.max(0, Math.min(1, k));
    let o = 0;
    for (let a = 0; a < 8; a++) { const r = a % 2 ? 110 : 60; o += Math.max(0, heightAt(x + Math.cos(a * .785) * r, z + Math.sin(a * .785) * r) - h) / r; }
    open[j * W + i] = 1 / (1 + o * 0.16);
  }
}

let SUNL, SKYL, BOUNCE;

function light(alb, nx, ny, nz, sh, op, out, o) {
  const ndl = Math.max(0, nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z) * sh;
  const up = ny * 0.5 + 0.5;
  for (let k = 0; k < 3; k++) out[o + k] = Math.min(1, alb[k] * (SUNL[k] * ndl + (SKYL[k] * up + BOUNCE[k] * (1 - up * .6)) * op));
}

function terrain(group) {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const C = 8, S = N / C, r = rng(5), L = map.look;
  const tmp = [0, 0, 0], tint = map.tint;
  for (let cj = 0; cj < C; cj++) for (let ci = 0; ci < C; ci++) {
    const pos = new Float32Array(S * S * 18), c = new Uint8Array(S * S * 18);
    let p = 0;
    const tri = (...v) => {
      const P = v.map(([i, j]) => [i * CELL - HALF, H[j * W + i], j * CELL - HALF, j * W + i]);
      const ax = P[1][0] - P[0][0], ay = P[1][1] - P[0][1], az = P[1][2] - P[0][2], bx = P[2][0] - P[0][0], by = P[2][1] - P[0][1], bz = P[2][2] - P[0][2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const mx = (P[0][0] + P[1][0] + P[2][0]) / 3, my = (P[0][1] + P[1][1] + P[2][1]) / 3, mz = (P[0][2] + P[1][2] + P[2][2]) / 3;
      let alb = tint?.(mx, my, mz, ny);
      if (alb); else if (my < map.low && ny > 0.55) alb = L.low[my < map.bank ? 0 : perlin(mx / 130, mz / 130 + 80) > 0.02 ? 1 : 2];
      else if (ny > (map.snow ? .66 : map.sea ? .74 : map.canyon ? .8 : .7)) alb = L.top[Math.max(0, Math.min(2, Math.floor((perlin(mx / 240 + 7, mz / 240) + 0.5) * 3)))];
      else alb = L.strata[Math.floor(Math.max(0, my + 14 * perlin(mx / 300, mz / 300)) / 31) % L.strata.length];
      const jit = 0.93 + r() * 0.14;
      for (const q of P) {
        pos[p] = q[0]; pos[p + 1] = q[1]; pos[p + 2] = q[2];
        light(alb, nx, ny, nz, shade[q[3]], open[q[3]], tmp, 0);
        for (let k = 0; k < 3; k++) c[p + k] = Math.min(255, tmp[k] * jit * 255);
        p += 3;
      }
    };
    for (let j = cj * S; j < (cj + 1) * S; j++) for (let i = ci * S; i < (ci + 1) * S; i++) {
      const a = [i, j], b = [i + 1, j], cc = [i + 1, j + 1], d = [i, j + 1];
      if (diagAC(H[j * W + i], H[j * W + i + 1], H[(j + 1) * W + i + 1], H[(j + 1) * W + i])) { tri(a, cc, b); tri(a, d, cc); } else { tri(a, d, b); tri(b, d, cc); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(c, 3, true));
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; group.add(m);
  }
  // plain that carries the land on to the horizon
  if (map.plain !== undefined) {
    const ring = new THREE.RingGeometry(HALF * 0.99, 15000, 48, 1).rotateX(-Math.PI / 2), c = new THREE.Color(); light(map.canyon ? col('#c67d50') : L.top[0], 0, 1, 0, 1, 1, tmp, 0); c.setRGB(...tmp, THREE.LinearSRGBColorSpace);
    const rm = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: c })); rm.position.y = map.plain; group.add(rm);
  }
}

function water(group) {
  const mat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, deep: { value: new THREE.Vector3(...map.deep.map((v, i) => v * SKIES[map.sky].sea[i])) }, glint: { value: new THREE.Vector3(...SKIES[map.sky].glow) } }]),
    vertexShader: `varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 vW; uniform float t; uniform vec3 deep, glint;
#include <fog_pars_fragment>
      void main(){
        vec3 V = normalize(vW - cameraPosition);
        vec2 p = vW.xz;
        float far = 1.0 / (1.0 + length(vW - cameraPosition) * 0.004);
        vec2 q = p + 34.0*vec2(sin(p.y*.0127 + p.x*.0051 + t*.21), sin(p.x*.0109 - p.y*.0063 - t*.17)) + 13.0*vec2(sin(p.y*.037 - p.x*.011), sin(p.x*.031 + p.y*.017));   // bends the waves so they never line up into a grid
        float wind = .62 + .38*sin(p.x*.0043 - p.y*.0019 + 1.6*sin(p.y*.0037 + p.x*.0013) + t*.06);
        float a = sin(dot(q, vec2(.071,.043)) + t*1.3) * wind, b = sin(dot(q, vec2(-.031,.104)) - t*1.6) * wind, c2 = sin(dot(q, vec2(.19,.13)) + t*2.3) * wind;
        vec3 n = normalize(vec3((a*.05 + c2*.03)*far, 1.0, (b*.05 - c2*.03)*far));
        vec3 R = reflect(V, n); R.y = abs(R.y);
        float fr = 0.25 + 0.75*pow(1.0-max(dot(-V,n),0.0), 3.0);
        vec3 c = mix(deep, saSkyBase(R), fr);
        vec3 sn = saC[7]; float s = pow(max(dot(R, normalize(sn + vec3(0.0, 0.06, 0.0))), 0.0), 90.0);
        c += glint * s * 1.6;
        gl_FragColor = vec4(c,1.0);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(map.sea ? 30000 : HALF * 2, map.sea ? 30000 : HALF * 2).rotateX(-Math.PI / 2), mat);
  group.add(m); return mat;
}

function clouds(group) {
  const r = rng(9), list = [];
  const [pc, pe, pi] = SKIES[map.sky].puff, mat = new THREE.MeshLambertMaterial({ color: pc, flatShading: true, emissive: pe, emissiveIntensity: pi });
  const geos = [];
  for (let k = 0; k < 4; k++) {
    const parts = [], n = 7 + k;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - .5) * 2, s = (1 - Math.abs(a) * .62) * (34 + r() * 16);
      const g = new THREE.IcosahedronGeometry(s, 1); const p = g.attributes.position;
      for (let v = 0; v < p.count; v++) if (p.getY(v) < 0) p.setY(v, p.getY(v) * .38);   // flat bellies
      g.translate(a * 105 + (r() - .5) * 20, s * .15, (r() - .5) * 62); parts.push(g);
    }
    const g = mergeGeometries(parts); g.deleteAttribute('uv'); g.computeVertexNormals(); geos.push(g);
  }
  const by = geos.map(() => []);
  for (let i = 0; i < (map.city ? 44 : SKIES[map.sky].wet ? 120 : 64); i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 3900, s = .8 + r() * 1.5;
    const c = { x: Math.cos(a) * d, y: map.cloudY - (SKIES[map.sky].wet ? 90 : 0) + (r() - .3) * 190, z: Math.sin(a) * d, s };
    const rot = (r() - .5) * 1.2; c.rot = rot; list.push(c);
    by[i % 4].push(new THREE.Matrix4().compose(new THREE.Vector3(c.x, c.y, c.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), new THREE.Vector3(s, s, s)));
  }
  by.forEach((l, k) => { const im = new THREE.InstancedMesh(geos[k], mat, l.length); l.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); im.frustumCulled = false; group.add(im); });
  return list;
}
// 0 outside, up to 1 deep inside a cloud
export function cloudiness(list, p) {
  let k = 0;
  for (const c of list) {
    const dy = p.y - c.y; if (dy > 60 * c.s || dy < -30 * c.s) continue;
    const dx = p.x - c.x, dz = p.z - c.z, co = Math.cos(c.rot), si = Math.sin(c.rot);
    const lx = (dx * co - dz * si) / (125 * c.s), lz = (dx * si + dz * co) / (62 * c.s), ly = dy / (46 * c.s);
    k = Math.max(k, 1 - (lx * lx + ly * ly + lz * lz));
  }
  return k;
}

function arches(group, nodes) {
  if (!map.arch) return [];
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), r = rng(4), out = [];
  const pick = [];
  for (const n of nodes) {
    if (Math.hypot(n.x, n.z) > 2000 || (map.archOk && !map.archOk(heightAt(n.x, n.z))) || pick.some((p) => Math.hypot(p.x - n.x, p.z - n.z) < 780)) continue;
    pick.push(n); if (pick.length >= (map.arches || (map.sea ? 5 : 6))) break;
  }
  for (const n of pick) {
    const [tx, tz] = canyonDir(n.x, n.z), ax = -tz, az = tx;   // across the canyon
    const y0 = Math.max(0, heightAt(n.x, n.z)) - 6, R = 128, parts = [], cols = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI, s = 27 + r() * 9 + Math.abs(Math.cos(a)) * 12;
      const u = Math.cos(a) * R, y = y0 + Math.sin(a) * R * 1.35;
      const g = paint(new THREE.DodecahedronGeometry(s, 0).rotateX(r() * 3).rotateY(r() * 3), map.arch[i % 4]);
      g.translate(n.x + ax * u, y, n.z + az * u); parts.push(g);
      cols.push({ x: n.x + ax * u, y, z: n.z + az * u, r: s * .86 });
    }
    group.add(new THREE.Mesh(mergeGeometries(parts), mat));
    out.push({ x: n.x, z: n.z, tx, tz, cols, side: 0, cool: 0 });
  }
  return out;
}

// What places.js needs to put things on the land that is being built.
const land = { ARENA, HALF, CELL, perlin, smooth, rng, canyonDist, col, height: (x, z) => heightAt(x, z), get lot() { return LOT; }, setLots: (m) => { lots = m; } };

export function buildWorld(scene, id, sky) {
  map = { ...MAPS[id] }; if (sky !== undefined) map.sky = sky; lots = null; LOT = map.lot || 64; const S = SKIES[map.sky]; LIGHT = S.LIGHT; [SUNL, SKYL, BOUNCE] = S.lamp; shift = map.shift || 0;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) H[j * W + i] = map.raw(i * CELL - HALF, j * CELL - HALF);
  const group = new THREE.Group(), place = dress(land, map, id, S);   // plans towns and fields first, so the ground can be coloured to match
  map.tint = place.tint; bake(); terrain(group); const wmat = water(group); place.build(group); const cl = clouds(group);
  const nodes = [], sites = [], sea = [], r = rng(3);
  for (let i = 0; i < 9000; i++) {
    const x = (r() - .5) * 4600, z = (r() - .5) * 4600, h = heightAt(x, z); if (Math.hypot(x, z) > 2200) continue;
    if (sea.length < 160 && h < -8 && [[70, 0], [-70, 0], [0, 70], [0, -70], [50, 50], [-50, 50], [50, -50], [-50, -50]].every(([a, b]) => heightAt(x + a, z + b) < -4)) sea.push({ x, z, h: 0 });
    if (nodes.length < 420 && map.node(x, z, h)) nodes.push({ x, z });
    if (sites.length < 400 && map.site(x, z, h) && !place.taken(x, z) && Math.max(Math.abs(heightAt(x + 22, z) - h), Math.abs(heightAt(x, z + 22) - h), Math.abs(heightAt(x - 22, z) - h), Math.abs(heightAt(x, z - 22) - h)) < 13) sites.push({ x, z, h });
  }
  const arch = arches(group, nodes); scene.add(group); let was = 0;
  return { id, sky: map.sky, group, clouds: cl, nodes, sites, sea, arches: arch, canyonDir, canyonMap: !!map.canyon, wet: !!(map.sea || map.snow), get flash() { return place.flash; }, get thunder() { return place.thunder; },
    update(t) { wmat.uniforms.t.value = t; place.update(t, Math.min(.1, Math.max(0, t - was))); was = t; }, dispose() { scene.remove(group); group.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); o.dispose?.(); }); } };
}
