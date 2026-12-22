import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SKY_GLSL, SUN, LIGHT } from './sky.js';

export const ARENA = 2400;            // the jet is turned back past this radius
const CELL = 40, N = 240, HALF = (CELL * N) / 2;
export const CLOUD_Y = 660;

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
const field = (x, z) => perlin(x * F + 3.7, z * F + 9.1) + 0.22 * perlin(x * F * 2.4 + 40, z * F * 2.4);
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
function rawHeight(x, z) {
  const d = canyonDist(x, z);
  const w = 104 + 60 * perlin(x / 700 + 11, z / 700);
  let t = Math.min(1, Math.max(0, (d - w) / 125));
  const s = t * 3, f = Math.floor(s);
  t = t >= 1 ? 1 : (f + smooth(0.3, 0.95, s - f)) / 3;
  const mesa = smooth(0.12, 0.26, perlin(x / 620 + 60, z / 620 + 5)) * smooth(150, 330, d);
  const H = 285 + 90 * perlin(x / 900, z / 900 + 30) + mesa * 130;
  const floor = 13 + 9 * perlin(x / 90, z / 90) - 34 * (1 - smooth(14, 46, d));
  return floor + t * H + t * 16 * perlin(x / 110 + 9, z / 110);
}

const W = N + 1;
const H = new Float32Array(W * W);
for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) H[j * W + i] = rawHeight(i * CELL - HALF, j * CELL - HALF);
// Each cell is split along the flatter diagonal so cliffs follow their contours.
const diagAC = (a, b, c, d) => Math.abs(a - c) < Math.abs(b - d);

export function heightAt(x, z) {
  const u = (x + HALF) / CELL, v = (z + HALF) / CELL;
  const i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i >= N || j >= N) return 290;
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
const shade = new Float32Array(W * W), open = new Float32Array(W * W);
{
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

const col = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const STRATA = ['#6d2f3d', '#93403c', '#b75440', '#d8794a', '#c25f42', '#e39a62', '#a94a3e', '#cf7048', '#eab07a'].map(col);
const TOP = [col('#d9935a'), col('#c67d50'), col('#a9764a')], SAND = col('#dba56c'), GREEN = col('#5f8055'), REED = col('#8a9a55');
const SUNL = [2.05, 1.32, 0.80], SKYL = [0.50, 0.40, 0.66], BOUNCE = [0.30, 0.13, 0.10];

function light(alb, nx, ny, nz, sh, op, out, o) {
  const ndl = Math.max(0, nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z) * sh;
  const up = ny * 0.5 + 0.5;
  for (let k = 0; k < 3; k++) out[o + k] = Math.min(1, alb[k] * (SUNL[k] * ndl + (SKYL[k] * up + BOUNCE[k] * (1 - up * .6)) * op));
}

function terrain(group) {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const C = 8, S = N / C, r = rng(5);
  const tmp = [0, 0, 0];
  for (let cj = 0; cj < C; cj++) for (let ci = 0; ci < C; ci++) {
    const pos = new Float32Array(S * S * 18), c = new Uint8Array(S * S * 18);
    let p = 0;
    const tri = (...v) => {
      const P = v.map(([i, j]) => [i * CELL - HALF, H[j * W + i], j * CELL - HALF, j * W + i]);
      const ax = P[1][0] - P[0][0], ay = P[1][1] - P[0][1], az = P[1][2] - P[0][2], bx = P[2][0] - P[0][0], by = P[2][1] - P[0][1], bz = P[2][2] - P[0][2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const mx = (P[0][0] + P[1][0] + P[2][0]) / 3, my = (P[0][1] + P[1][1] + P[2][1]) / 3, mz = (P[0][2] + P[1][2] + P[2][2]) / 3;
      let alb;
      if (my < 34 && ny > 0.55) alb = my < 9 ? REED : (perlin(mx / 130, mz / 130 + 80) > 0.02 ? GREEN : SAND);
      else if (ny > 0.8) alb = TOP[Math.min(2, Math.floor((perlin(mx / 240 + 7, mz / 240) + 0.5) * 3)) | 0] || TOP[0];
      else alb = STRATA[Math.floor(Math.max(0, my + 14 * perlin(mx / 300, mz / 300)) / 31) % STRATA.length];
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
  // plain that carries the plateau on to the horizon
  const ring = new THREE.RingGeometry(HALF * 0.99, 15000, 48, 1).rotateX(-Math.PI / 2);
  const rm = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: '#a86a55' })); rm.position.y = 270; group.add(rm);
}

function water(group) {
  const mat = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 } }]),
    vertexShader: `varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 vW; uniform float t;
#include <fog_pars_fragment>
      void main(){
        vec3 V = normalize(vW - cameraPosition);
        vec2 p = vW.xz;
        float far = 1.0 / (1.0 + length(vW - cameraPosition) * 0.004);
        float a = sin(dot(p, vec2(.071,.043)) + t*1.3 + 1.7*sin(p.y*.021)), b = sin(dot(p, vec2(-.052,.118)) - t*1.6 + 1.9*sin(p.x*.017)), c2 = sin(dot(p, vec2(.19,.13)) + t*2.3);
        vec3 n = normalize(vec3((a*.05 + c2*.03)*far, 1.0, (b*.05 - c2*.03)*far));
        vec3 R = reflect(V, n); R.y = abs(R.y);
        float fr = 0.25 + 0.75*pow(1.0-max(dot(-V,n),0.0), 3.0);
        vec3 c = mix(vec3(0.02,0.10,0.14), saSkyBase(R), fr);
        float s = pow(max(dot(R, normalize(vec3(${SUN.x},${SUN.y + .12},${SUN.z}))),0.0), 90.0);
        c += vec3(1.0,0.6,0.25)*s*1.6;
        gl_FragColor = vec4(c,1.0);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2).rotateX(-Math.PI / 2), mat);
  group.add(m); return mat;
}

function paint(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g;
}

function props(group) {
  const r = rng(21), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const pine = mergeGeometries([paint(new THREE.CylinderGeometry(.5, .7, 4, 5).translate(0, 2, 0), '#6b3f38'), paint(new THREE.ConeGeometry(4, 9, 6).translate(0, 7, 0), '#4c7258'), paint(new THREE.ConeGeometry(3, 8, 6).translate(0, 11.5, 0), '#6b8f5c')]);
  const scrub = paint(new THREE.IcosahedronGeometry(4, 0).scale(1.3, .8, 1.1).translate(0, 2, 0), '#8f8a4e');
  const spire = mergeGeometries([paint(new THREE.CylinderGeometry(7, 13, 34, 6).translate(0, 14, 0), '#b75440'), paint(new THREE.CylinderGeometry(9, 7.5, 13, 6).translate(1, 37, 0), '#d8794a'), paint(new THREE.CylinderGeometry(5, 9, 9, 6).translate(1, 48, 1), '#e39a62')]);
  const sets = [[pine, 1100, (x, z, h) => h > 5 && h < 40 && canyonDist(x, z) > 40], [scrub, 700, (x, z, h) => h > 230], [spire, 90, (x, z, h) => h > 240]];
  for (const [g, count, ok] of sets) {
    const sectors = 9, lists = Array.from({ length: sectors }, () => []);
    let tries = 0, got = 0;
    while (got < count && tries++ < count * 60) {
      const x = (r() - .5) * 6400, z = (r() - .5) * 6400, h = heightAt(x, z);
      if (!ok(x, z, h) || Math.abs(heightAt(x + 12, z) - h) > 7 || Math.abs(heightAt(x, z + 12) - h) > 7) continue;
      const s = .7 + r() * .8; q.setFromAxisAngle(up, r() * 6.28);
      M.compose(new THREE.Vector3(x, h - 1, z), q, new THREE.Vector3(s, s * (.85 + r() * .4), s));
      lists[Math.min(2, ((x + 3200) / 2134) | 0) * 3 + Math.min(2, ((z + 3200) / 2134) | 0)].push(M.clone()); got++;
    }
    for (const l of lists) if (l.length) { const im = new THREE.InstancedMesh(g, mat, l.length); l.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); group.add(im); }
  }
}

function clouds(group) {
  const r = rng(9), list = [];
  const mat = new THREE.MeshLambertMaterial({ color: '#fff0e6', flatShading: true, emissive: '#8a4a63', emissiveIntensity: .55 });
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
  for (let i = 0; i < 74; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 3900, s = .8 + r() * 1.5;
    const c = { x: Math.cos(a) * d, y: CLOUD_Y + (r() - .3) * 190, z: Math.sin(a) * d, s };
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
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), r = rng(4), out = [];
  const pick = [];
  for (const n of nodes) {
    if (Math.hypot(n.x, n.z) > 2000 || pick.some((p) => Math.hypot(p.x - n.x, p.z - n.z) < 780)) continue;
    pick.push(n); if (pick.length >= 8) break;
  }
  for (const n of pick) {
    const [tx, tz] = canyonDir(n.x, n.z), ax = -tz, az = tx;   // across the canyon
    const R = 128, parts = [], cols = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI, s = 27 + r() * 9 + Math.abs(Math.cos(a)) * 12;
      const u = Math.cos(a) * R, y = Math.sin(a) * R * 1.35 + 6;
      const g = paint(new THREE.DodecahedronGeometry(s, 0).rotateX(r() * 3).rotateY(r() * 3), ['#b75440', '#d8794a', '#c25f42', '#a94a3e'][i % 4]);
      g.translate(n.x + ax * u, y, n.z + az * u); parts.push(g);
      cols.push({ x: n.x + ax * u, y, z: n.z + az * u, r: s * .86 });
    }
    group.add(new THREE.Mesh(mergeGeometries(parts), mat));
    out.push({ x: n.x, z: n.z, tx, tz, cols, side: 0, cool: 0 });
  }
  return out;
}

export function buildWorld(scene) {
  const group = new THREE.Group();
  terrain(group); const wmat = water(group); props(group); const cl = clouds(group);
  const nodes = [], r = rng(3);
  for (let i = 0; i < 9000; i++) { const x = (r() - .5) * 4600, z = (r() - .5) * 4600; if (Math.hypot(x, z) < 2200 && canyonDist(x, z) < 22 && heightAt(x, z) < 25) nodes.push({ x, z }); }
  const arch = arches(group, nodes);
  scene.add(group);
  return { group, clouds: cl, nodes, arches: arch, canyonDir, update(t) { wmat.uniforms.t.value = t; } };
}
