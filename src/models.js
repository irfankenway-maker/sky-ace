import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Everything here is built from vertices in code. Forward is -Z.
const colorize = (g, hex) => {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.computeVertexNormals(); return g;
};
const geom = (tris) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris.flat(2)), 3)); return g; };

// Skin a tube through sections: { z, y, w, h, x? }, sides = polygon count.
function loft(secs, hex, sides = 8, x0 = 0) {
  const ring = (s) => Array.from({ length: sides }, (_, i) => {
    const a = ((i + .5) / sides) * Math.PI * 2;
    return [x0 + (s.x || 0) + Math.cos(a) * s.w, s.y + Math.sin(a) * s.h, s.z];
  });
  const R = secs.map(ring), t = [];
  for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < sides; i++) {
    const a = R[k][i], b = R[k][(i + 1) % sides], c = R[k + 1][(i + 1) % sides], d = R[k + 1][i];
    t.push([a, d, b], [b, d, c]);
  }
  const f = R[0], l = R[R.length - 1];
  for (let i = 1; i < sides - 1; i++) { t.push([f[0], f[i], f[i + 1]]); t.push([l[0], l[i + 1], l[i]]); }
  return colorize(geom(t), hex);
}
// A tapered blade from a root edge to a tip edge. le/te = leading/trailing points.
function blade(rootL, rootT, tipL, tipT, thick, hex, n = [0, 1, 0]) {
  const mid = (a, b, k, o) => [a[0] + (b[0] - a[0]) * k + n[0] * o, a[1] + (b[1] - a[1]) * k + n[1] * o, a[2] + (b[2] - a[2]) * k + n[2] * o];
  const rU = mid(rootL, rootT, .4, thick), rD = mid(rootL, rootT, .4, -thick), tU = mid(tipL, tipT, .4, thick * .3), tD = mid(tipL, tipT, .4, -thick * .3);
  const quad = (a, b, c, d) => [[a, b, c], [a, c, d]];
  const t = [...quad(rootL, rU, tU, tipL), ...quad(rU, rootT, tipT, tU), ...quad(rootL, tipL, tD, rD), ...quad(rD, tD, tipT, rootT), [tipL, tU, tipT], [tipL, tipT, tD]];
  return colorize(geom(t), hex);
}
const mirror = (g) => {
  const m = g.clone(), p = m.attributes.position, c = m.attributes.color;
  for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i));
  for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)]; p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, ...a); }
  c.needsUpdate = true; m.computeVertexNormals(); return m;
};
const both = (g) => [g, mirror(g)];

const bodyMat = () => new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 40, specular: '#7a4a38', side: THREE.DoubleSide });
const glowMat = (hex) => new THREE.MeshBasicMaterial({ color: hex, fog: false });

let dot;
export function glowTexture() {
  if (dot) return dot;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (dot = new THREE.CanvasTexture(c));
}
const glow = (hex, s, x, y, z) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: hex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); p.scale.setScalar(s); p.position.set(x, y, z); return p; };
const flame = (hex, x, y, z, r, l) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, l, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, l / 2), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.position.set(x, y, z); return m; };

const CREAM = '#f6e7cf', ORANGE = '#f26b2e', NAVY = '#2b3358', STEEL = '#8f93a6', DARK = '#33324a';

// Each airframe: list of parts, engine positions, wingtips, flame size.
const fuse = (c, sp, w = 1) => [
  loft([{ z: -10.8, y: -.1, w: .06, h: .06 }, { z: -9, y: 0, w: .5, h: .42 }], sp),
  loft([{ z: -9, y: 0, w: .5, h: .42 }, { z: -5.6, y: .16, w: 1.02 * w, h: .88 }, { z: -2, y: .2, w: 1.3 * w, h: 1.05 }, { z: 2.5, y: .16, w: 1.5 * w, h: .98 }, { z: 6.4, y: .12, w: 1.25 * w, h: .8 }], c)];
const canopy = (hex = '#1b2a4a') => loft([{ z: -6.4, y: .72, w: .1, h: .08 }, { z: -4.9, y: 1.02, w: .56, h: .58 }, { z: -3, y: 1.2, w: .62, h: .66 }, { z: -1.2, y: 1.12, w: .48, h: .46 }], hex, 6);
const FRAMES = {
  kestrel: { engines: [[1.65, .05, 7.7]], tip: [8.6, -.2, 4.8], fr: .56, build: (C, S, D) => [
    ...fuse(C, S), loft([{ z: -1.4, y: 1.12, w: .5, h: .42 }, { z: 2, y: 1.12, w: .5, h: .34 }, { z: 6, y: .8, w: .2, h: .14 }], D, 6), canopy(),
    ...both(loft([{ z: -3, y: -.1, w: .62, h: .78 }, { z: -2.4, y: -.1, w: .72, h: .86 }, { z: 3, y: 0, w: .95, h: .86 }, { z: 6.2, y: .05, w: .86, h: .8 }], C, 6, 1.65)),
    ...both(loft([{ z: -3.12, y: -.1, w: .5, h: .64 }, { z: -2.9, y: -.1, w: .5, h: .64 }], '#15162a', 6, 1.65)),
    ...both(loft([{ z: 6.2, y: .05, w: .84, h: .78 }, { z: 7.9, y: .05, w: .62, h: .6 }], DARK, 8, 1.65)),
    ...both(blade([.9, .12, -5.4], [1.4, .12, 1], [2.5, .08, -1.1], [2.5, .08, 1.2], .14, C)),
    ...both(blade([1.9, .06, -1.5], [1.9, .06, 4.4], [7, -.14, 2.5], [7, -.14, 4.6], .24, C)), ...both(blade([7, -.14, 2.5], [7, -.14, 4.6], [8.7, -.2, 3.9], [8.7, -.2, 5], .09, S)), ...both(blade([3.4, .22, 1.2], [3.4, .22, 1.9], [6.3, .1, 2.9], [6.3, .1, 3.5], .1, D)),
    ...both(blade([2, .05, 5.2], [2, .05, 7.9], [5, -.05, 7.7], [5, -.05, 8.9], .13, C)),
    ...both(blade([1.7, .7, 3.6], [1.9, .7, 7.2], [2.9, 3.1, 6.6], [2.9, 3.1, 7.9], .13, C, [.93, -.36, 0])), ...both(blade([2.9, 3.1, 6.6], [2.9, 3.1, 7.9], [3.2, 3.75, 7.2], [3.2, 3.75, 8.1], .06, S, [.93, -.36, 0])), ...pods(4.4)] },
  swift: { engines: [[0, .1, 7.9]], tip: [6.7, 0, 5.8], fr: .8, build: (C, S, D) => [
    ...fuse(C, S, .92), canopy(), loft([{ z: -1.4, y: 1.1, w: .46, h: .4 }, { z: 3, y: 1.1, w: .5, h: .4 }, { z: 6.6, y: .9, w: .4, h: .3 }], C, 6),
    loft([{ z: 5.8, y: .1, w: 1.16, h: .92 }, { z: 8.2, y: .1, w: .84, h: .8 }], DARK, 8), loft([{ z: -3.6, y: -.75, w: .8, h: .4 }, { z: -2, y: -.7, w: .95, h: .5 }, { z: 3, y: -.5, w: .9, h: .4 }], D, 6),
    ...both(blade([1.1, 0, -2.8], [1.1, 0, 6], [6.2, 0, 4.6], [6.2, 0, 6], .22, C)), ...both(blade([6.2, 0, 4.6], [6.2, 0, 6], [6.9, .1, 5.3], [6.9, .1, 6.2], .08, S)), ...both(blade([2.4, .16, .4], [2.4, .16, 1.5], [5.4, .1, 4.4], [5.4, .1, 5.2], .12, S)),
    ...both(blade([.9, .5, -5], [.9, .5, -3.2], [3.5, .6, -3.1], [3.5, .6, -2.3], .1, S)), blade([0, 1.2, 2.2], [0, 1.2, 7], [0, 4.3, 6.4], [0, 4.3, 8], .15, C, [1, 0, 0]), blade([0, 3.3, 5], [0, 3.3, 7.68], [0, 4.4, 6.5], [0, 4.4, 8.05], .17, S, [1, 0, 0]), ...pods(3.6)] },
  bastion: { engines: [[2.6, 1.7, 7.2]], tip: [10.6, .3, 2.4], fr: .72, build: (C, S, D) => [
    loft([{ z: -9.4, y: -.3, w: .5, h: .5 }, { z: -7.6, y: -.1, w: 1.1, h: .95 }, { z: -3, y: .1, w: 1.55, h: 1.35 }, { z: 3, y: .1, w: 1.6, h: 1.25 }, { z: 8.6, y: .6, w: .7, h: .6 }], C), loft([{ z: -10.4, y: -.5, w: .22, h: .22 }, { z: -8.6, y: -.45, w: .26, h: .26 }], DARK, 6), canopy(),
    ...both(loft([{ z: .6, y: 1.7, w: .9, h: .9 }, { z: 1.6, y: 1.7, w: 1.2, h: 1.2 }, { z: 5.4, y: 1.7, w: 1.1, h: 1.1 }, { z: 7.4, y: 1.7, w: .76, h: .76 }], D, 8, 2.6)), ...both(loft([{ z: .5, y: 1.7, w: .74, h: .74 }, { z: .7, y: 1.7, w: .74, h: .74 }], '#15162a', 8, 2.6)),
    ...both(blade([1.4, -.1, -2.2], [1.4, -.1, 2.6], [10, .1, -.4], [10, .1, 2.2], .36, C)), ...both(blade([10, .1, -.4], [10, .1, 2.2], [10.8, .7, .8], [10.8, .7, 2.6], .12, S)), ...both(blade([4.4, .28, -1.2], [4.4, .28, -.2], [8.6, .28, -.4], [8.6, .28, .4], .14, S)),
    ...both(blade([.5, .7, 6], [.5, .7, 9], [4.6, .8, 6.6], [4.6, .8, 9], .16, C)), ...both(blade([4.6, .1, 6.2], [4.6, .1, 9.2], [4.8, 3.2, 7.4], [4.8, 3.2, 9.4], .16, C, [1, 0, 0])), ...both(blade([4.75, 2.4, 7], [4.75, 2.4, 9.35], [4.8, 3.3, 7.4], [4.8, 3.3, 9.45], .19, S, [1, 0, 0])), ...pods(3.8), ...pods(5.8), ...pods(7.8)] },
  nightjar: { engines: [[1.3, .1, 7]], tip: [8.4, .1, -2.6], fr: .6, build: (C, S, D) => [
    loft([{ z: -12, y: 0, w: .08, h: .05 }, { z: -8, y: .1, w: .9, h: .55 }, { z: -2, y: .2, w: 1.9, h: .95 }, { z: 4, y: .15, w: 2.1, h: .8 }, { z: 7, y: .1, w: 1.7, h: .5 }], C, 6), canopy('#5a2a18'), ...both(loft([{ z: 6, y: .1, w: .8, h: .5 }, { z: 7.4, y: .1, w: .7, h: .42 }], DARK, 6, 1.3)),
    ...both(blade([1.6, .1, .6], [1.6, .1, 6], [8, .1, -3.8], [8, .1, -1.8], .22, C)), ...both(blade([8, .1, -3.8], [8, .1, -1.8], [8.8, .1, -5], [8.8, .1, -2.6], .08, S)), ...both(blade([2.6, .24, 2], [2.6, .24, 2.8], [7.2, .2, -2], [7.2, .2, -1.4], .1, S)),
    ...both(blade([1, .2, -7], [1, .2, -4.6], [3.6, .3, -5], [3.6, .3, -4], .1, D)), ...both(blade([1.8, .5, 3.4], [1.8, .5, 7], [4, 3, 6.4], [4, 3, 8], .12, C, [.75, -.66, 0])), ...both(blade([3.5, 2.4, 5.9], [3.5, 2.4, 7.8], [4.1, 3.1, 6.6], [4.1, 3.1, 8.1], .14, S, [.75, -.66, 0]))] },
};
function pods(x) { return [...both(loft([{ z: -.6, y: -.62, w: .04, h: .04 }, { z: .3, y: -.62, w: .2, h: .2 }, { z: 3.6, y: -.62, w: .2, h: .2 }], '#e9e4de', 6, x)), ...both(blade([x, -.45, 1], [x, -.45, 3], [x, -.05, 1.3], [x, -.05, 3], .08, STEEL, [1, 0, 0]))]; }
const PAINT = { kestrel: [CREAM, ORANGE, NAVY], swift: ['#e8eef2', '#1f8fc4', '#24406b'], bastion: ['#c9b98a', '#c23b2e', '#5a5f4a'], nightjar: ['#34324e', '#ffb03a', '#4c4a70'], rook: ['#8f9bb0', '#e8c14a', '#2b3358'], juno: ['#f0ddd8', '#c43a74', '#4a2f58'] };

export function makeJet(kind = 'kestrel', paint = kind) {
  const F = FRAMES[kind], g = new THREE.Group(), mat = bodyMat(); mat.emissive.set('#3a2c40'); mat.emissiveIntensity = .5;
  g.add(new THREE.Mesh(mergeGeometries(F.build(...PAINT[paint])), mat));
  const at = F.engines.flatMap(([x, y, z]) => (x ? [[x, y, z], [-x, y, z]] : [[x, y, z]])), u = g.userData;
  u.flames = [...at.map((e) => flame('#ff9a4a', ...e, F.fr, 4.2)), ...at.map((e) => flame('#fff0c8', ...e, F.fr * .57, 2.2))]; u.outer = at.length;
  u.glows = at.map(([x, y, z]) => glow('#ff8a3c', 4, x, y, z + .5)); g.add(...u.flames, ...u.glows);
  u.tips = [new THREE.Vector3(...F.tip), new THREE.Vector3(-F.tip[0], F.tip[1], F.tip[2])]; u.mat = mat; return g;
}
const cache = {};
export function makeDrone(type) {
  const g = new THREE.Group();
  if (!cache[type]) {
    let p;
    if (type === 'dart') p = [
      loft([{ z: -6.5, y: 0, w: .1, h: .06 }, { z: -2.5, y: .1, w: 1.2, h: .7 }, { z: 2, y: .1, w: 1.3, h: .8 }, { z: 4, y: .1, w: .7, h: .5 }], '#4b4766', 6),
      ...both(blade([.8, 0, -2.2], [.8, 0, 3], [6.4, .5, 3.6], [6.4, .5, 5.2], .22, '#69648a')),
      ...both(blade([6.4, .5, 3.6], [6.4, .5, 5.2], [7, -1.4, 4.8], [7, -1.4, 5.6], .1, '#e04a3c')),
      blade([0, .7, .4], [0, .7, 3.6], [0, 2.4, 3.2], [0, 2.4, 4.4], .12, '#e04a3c', [1, 0, 0]),
    ];
    if (type === 'mantis') p = [
      loft([{ z: -10, y: -.4, w: 1.4, h: .9 }, { z: -6, y: 0, w: 3.1, h: 2 }, { z: 3, y: .2, w: 3.5, h: 2.3 }, { z: 9, y: .7, w: 1.4, h: 1 }, { z: 13, y: 1.1, w: .7, h: .6 }], '#5a4a5e', 8),
      loft([{ z: -5, y: 2, w: 1.2, h: .4 }, { z: -2, y: 2.6, w: 1.9, h: .9 }, { z: 4, y: 2.4, w: 1.5, h: .7 }], '#8a4a4c', 6),
      ...both(blade([2.8, .8, -3.4], [2.8, .8, 3.4], [15, 1.8, -.6], [15, 1.8, 2.8], .5, '#6e5a70')),
      ...both(loft([{ z: -4.2, y: 1.1, w: 1.5, h: 1.5 }, { z: -3, y: 1.1, w: 1.9, h: 1.9 }, { z: 2.6, y: 1.1, w: 1.7, h: 1.7 }, { z: 4.2, y: 1.1, w: 1.1, h: 1.1 }], '#3d3850', 8, 9)),
      ...both(blade([.5, 1.2, 9.5], [.5, 1.2, 13], [5, 4.6, 12.6], [5, 4.6, 14.6], .2, '#e07a3c', [.6, -.75, 0])),
      loft([{ z: -4.6, y: -2.6, w: .9, h: .8 }, { z: -2.4, y: -2.4, w: 1.2, h: 1 }], '#2c2a3e', 6),
    ];
    if (type === 'viper') p = [
      loft([{ z: -10, y: 0, w: .08, h: .08 }, { z: -6, y: .1, w: .8, h: .6 }, { z: 0, y: .2, w: 1.5, h: 1 }, { z: 6, y: .1, w: 1.1, h: .8 }], '#26243a', 6),
      ...both(blade([1, .1, .5], [1, .1, 6], [8.4, 0, -4.6], [8.4, 0, -2.4], .24, '#3c3858')),      // forward-swept
      ...both(blade([8.4, 0, -4.6], [8.4, 0, -2.4], [9.2, .2, -6.6], [9.2, .2, -3.6], .1, '#ff3f6c')),
      ...both(blade([.7, .2, -6], [.7, .2, -4], [3.2, .3, -4.4], [3.2, .3, -3.4], .1, '#ff3f6c')),
      ...both(blade([1, .6, 2.4], [1, .6, 6.2], [2.6, 3.4, 5.6], [2.6, 3.4, 7.4], .14, '#3c3858', [.93, -.36, 0])),
      blade([0, 1, -2], [0, 1, 4], [0, 1.7, 1], [0, 1.7, 4], .3, '#ff3f6c', [1, 0, 0]),
    ];
    if (type === 'magpie') { const K = '#17161f', Wh = '#f4f1ea'; p = [
      loft([{ z: -11, y: 0, w: .08, h: .08 }, { z: -6, y: .1, w: .9, h: .65 }, { z: 0, y: .2, w: 1.6, h: 1.05 }, { z: 6.4, y: .1, w: 1.2, h: .85 }], K, 8), loft([{ z: -5.6, y: .8, w: .3, h: .2 }, { z: -3.4, y: 1.15, w: .6, h: .5 }, { z: -1, y: 1.1, w: .4, h: .3 }], '#ff5a3c', 6),
      ...both(blade([1.2, .1, -2], [1.2, .1, 5], [5, .1, .6], [5, .1, 3.8], .24, K)), ...both(blade([5, .1, .6], [5, .1, 3.8], [10, .1, 2.6], [10, .1, 4.2], .14, Wh)), ...both(blade([.8, .3, -6.4], [.8, .3, -4.4], [3.4, .4, -4.6], [3.4, .4, -3.6], .1, Wh)),
      ...both(blade([1.2, .6, 2.6], [1.2, .6, 6.6], [2.8, 3.8, 6], [2.8, 3.8, 7.8], .14, K, [.93, -.36, 0])), ...both(blade([2.4, 3, 5.2], [2.4, 3, 7.5], [2.9, 3.9, 6], [2.9, 3.9, 7.9], .16, Wh, [.93, -.36, 0]))]; }
    if (type === 'tower') p = [
      loft([{ z: -4, y: 0, w: 9, h: 9 }, { z: 3, y: 0, w: 8, h: 8 }], '#8d8a94', 8), loft([{ z: 3, y: 0, w: 4, h: 4 }, { z: 34, y: 0, w: 2, h: 2 }], '#e6e2da', 6), loft([{ z: 12, y: 0, w: 3.7, h: 3.7 }, { z: 17, y: 0, w: 3.4, h: 3.4 }], '#d8483a', 6), loft([{ z: 24, y: 0, w: 2.9, h: 2.9 }, { z: 28, y: 0, w: 2.7, h: 2.7 }], '#d8483a', 6),
      loft([{ z: 34, y: 0, w: 1, h: 1 }, { z: 36, y: 0, w: 7, h: 7 }, { z: 39, y: 0, w: 9.5, h: 9.5 }, { z: 39.4, y: 0, w: 9, h: 9 }, { z: 36.6, y: 0, w: 1, h: 1 }], '#c9c6cf', 10), loft([{ z: 36, y: 0, w: .4, h: .4 }, { z: 46, y: 0, w: .2, h: .2 }], '#d8483a', 5)].map((g) => g.rotateX(-Math.PI / 2));
    if (type === 'launcher') p = [
      loft([{ z: -5, y: 0, w: 15, h: 11 }, { z: 3, y: 0, w: 13, h: 9 }], '#54506a', 8), ...[-6, 0, 6].flatMap((x) => [loft([{ z: 3, y: 0, w: 2.4, h: 2.4 }, { z: 14, y: 0, w: 2.2, h: 2.2 }], '#7a7694', 6, x), loft([{ z: 14, y: 0, w: 1.6, h: 1.6 }, { z: 14.4, y: 0, w: 1.6, h: 1.6 }], '#e04a3c', 6, x)])].map((g) => g.rotateX(-Math.PI / 2));
    if (type === 'flak' || type === 'turret') p = [
      loft([{ z: -4, y: 0, w: 7, h: 7 }, { z: 2, y: 0, w: 6, h: 6 }], '#5c5870', 6).rotateX(-Math.PI / 2), loft([{ z: 2, y: 0, w: 4.4, h: 4.4 }, { z: 7, y: 0, w: 3, h: 3 }], '#8a4a4c', 6).rotateX(-Math.PI / 2), ...both(loft([{ z: -11, y: 6, w: .6, h: .6 }, { z: 0, y: 5, w: .8, h: .8 }], '#33304a', 6, 1.5))];
    if (type === 'engine') p = [
      loft([{ z: -26, y: 0, w: 13, h: 13 }, { z: -20, y: 0, w: 17, h: 17 }, { z: 14, y: 0, w: 15, h: 15 }, { z: 26, y: 0, w: 10, h: 10 }], '#4a4460', 10), loft([{ z: -26.5, y: 0, w: 11, h: 11 }, { z: -25, y: 0, w: 11, h: 11 }], '#1a1626', 10), loft([{ z: -10, y: 0, w: 17.4, h: 17.4 }, { z: -4, y: 0, w: 17, h: 17 }], '#e0603c', 10)];
    if (type === 'core') p = [new THREE.IcosahedronGeometry(17, 1)].map((g) => colorize(g, '#ff7a4a'));
    cache[type] = mergeGeometries(p);
  }
  const mat = bodyMat(); mat.emissive.set('#4a2c48'); mat.emissiveIntensity = .55; g.userData.mat = mat;
  g.add(new THREE.Mesh(cache[type], mat));
  if (type === 'dart') { g.add(glow('#ff5a3c', 4, 0, .1, 4.6), glow('#ff3030', 2.4, 0, .1, -5)); g.scale.setScalar(1.8); }
  if (type === 'mantis') { g.add(glow('#ffa040', 6, 9, 1.1, 4.8), glow('#ffa040', 6, -9, 1.1, 4.8), glow('#ff5030', 4, 0, -2.7, -5)); g.scale.setScalar(1.6); }
  if (type === 'magpie') { g.add(glow('#ffd0a0', 6, 0, .1, 7.4)); g.scale.setScalar(1.75); }
  if (type === 'tower') g.add(glow('#ff3a30', 14, 0, 47, 0));
  if (type === 'launcher') g.add(glow('#ff6a40', 26, 0, 17, 0));
  if (type === 'flak' || type === 'turret') g.add(glow('#ff4030', 5, 0, 8, 0));
  if (type === 'engine') g.add(glow('#ff8a40', 52, 0, 0, 30));
  if (type === 'core') { mat.emissive.set('#ff6a30'); g.add(glow('#ff7a40', 90, 0, 0, 0)); }
  if (type === 'viper') { g.add(glow('#ff3f8c', 6, 0, .1, 6.8), glow('#ff3f6c', 2.6, 0, .4, -7)); g.scale.setScalar(1.7); }
  return g;
}

export function makeMissile(hex) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(mergeGeometries([loft([{ z: -2.6, y: 0, w: .05, h: .05 }, { z: -1.6, y: 0, w: .34, h: .34 }, { z: 2, y: 0, w: .34, h: .34 }], '#f2ece4', 6), ...both(blade([.3, 0, .8], [.3, 0, 2], [1.1, 0, 1.6], [1.1, 0, 2.2], .06, hex)), blade([0, .3, .8], [0, .3, 2], [0, 1.1, 1.6], [0, 1.1, 2.2], .06, hex, [1, 0, 0])]), bodyMat());
  m.scale.setScalar(1.3); g.add(m, glow(hex, 9, 0, 0, 3.2)); g.visible = false; return g;
}

// The mothership: a flying wing about 480 units across. Engines, turrets and the core are separate targets bolted on.
export const LEV = { engines: [[-150, 6, 20], [-78, 8, 0], [78, 8, 0], [150, 6, 20]], turrets: [[-110, 24, -20], [110, 24, -20], [-40, 34, -60], [40, 34, -60], [0, -34, -40]], core: [0, 34, 30] };
export function makeLeviathan() {
  const A = '#3b3650', B = '#544c6c', R = '#d8523a', g = new THREE.Group(), p = [
    loft([{ z: -150, y: -4, w: 5, h: 3 }, { z: -110, y: 0, w: 30, h: 14 }, { z: -20, y: 4, w: 62, h: 28 }, { z: 60, y: 6, w: 54, h: 24 }, { z: 110, y: 8, w: 26, h: 10 }], A, 10),
    ...both(blade([40, 4, -92], [40, 4, 92], [232, 10, 40], [232, 10, 92], 17, B)), ...both(blade([232, 10, 40], [232, 10, 92], [262, 34, 74], [262, 34, 110], 4, R)), ...both(blade([70, 20, -46], [70, 20, -34], [215, 18, 42], [215, 18, 50], 4, R)),
    ...both(blade([24, 14, 60], [30, 14, 118], [44, 74, 104], [44, 74, 132], 4, A, [1, -.2, 0])), ...both(blade([40, 60, 96], [42, 60, 128], [45, 78, 106], [45, 78, 134], 5, R, [1, -.2, 0])),
    loft([{ z: -76, y: 24, w: 10, h: 6 }, { z: -58, y: 30, w: 17, h: 13 }, { z: -20, y: 30, w: 15, h: 12 }, { z: 0, y: 26, w: 8, h: 6 }], B, 8), loft([{ z: -66, y: 33, w: 14, h: 5 }, { z: -52, y: 36, w: 15.5, h: 5 }], '#ffb45a', 8), loft([{ z: 8, y: 26, w: 26, h: 10 }, { z: 54, y: 26, w: 24, h: 9 }], '#241f33', 8),
    loft([{ z: -80, y: -22, w: 16, h: 9 }, { z: 60, y: -20, w: 24, h: 12 }], '#2a2539', 8)];
  const mat = bodyMat(); mat.emissive.set('#4a2c50'); mat.emissiveIntensity = .5; g.add(new THREE.Mesh(mergeGeometries(p), mat)); g.userData.mat = mat;
  for (const x of [-262, 262]) g.add(glow('#ff4030', 26, x, 36, 100)); g.add(glow('#ffb060', 60, 0, 34, -72)); return g;
}
