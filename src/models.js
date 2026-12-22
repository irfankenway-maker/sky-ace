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

export function makeJet() {
  const g = new THREE.Group();
  const parts = [
    loft([{ z: -10.8, y: -.1, w: .06, h: .06 }, { z: -9, y: 0, w: .5, h: .42 }], ORANGE),
    loft([{ z: -9, y: 0, w: .5, h: .42 }, { z: -5.6, y: .16, w: 1.02, h: .88 }, { z: -2, y: .2, w: 1.3, h: 1.05 }, { z: 2.5, y: .16, w: 1.5, h: .98 }, { z: 6.4, y: .12, w: 1.25, h: .8 }], CREAM),
    // spine
    loft([{ z: -1.4, y: 1.12, w: .5, h: .42 }, { z: 2, y: 1.12, w: .5, h: .34 }, { z: 6, y: .8, w: .2, h: .14 }], NAVY, 6),
    // canopy
    loft([{ z: -6.4, y: .72, w: .1, h: .08 }, { z: -4.9, y: 1.02, w: .56, h: .58 }, { z: -3, y: 1.2, w: .62, h: .66 }, { z: -1.2, y: 1.12, w: .48, h: .46 }], '#1b2a4a', 6),
    // intakes + engine nacelles
    ...both(loft([{ z: -3, y: -.1, w: .62, h: .78 }, { z: -2.4, y: -.1, w: .72, h: .86 }, { z: 3, y: 0, w: .95, h: .86 }, { z: 6.2, y: .05, w: .86, h: .8 }], CREAM, 6, 1.65)),
    ...both(loft([{ z: -3.12, y: -.1, w: .5, h: .64 }, { z: -2.9, y: -.1, w: .5, h: .64 }], '#15162a', 6, 1.65)),
    ...both(loft([{ z: 6.2, y: .05, w: .84, h: .78 }, { z: 7.9, y: .05, w: .62, h: .6 }], DARK, 8, 1.65)),
    // leading-edge extension, wings, orange tips
    ...both(blade([.9, .12, -5.4], [1.4, .12, 1], [2.5, .08, -1.1], [2.5, .08, 1.2], .14, CREAM)),
    ...both(blade([1.9, .06, -1.5], [1.9, .06, 4.4], [7, -.14, 2.5], [7, -.14, 4.6], .24, CREAM)),
    ...both(blade([7, -.14, 2.5], [7, -.14, 4.6], [8.7, -.2, 3.9], [8.7, -.2, 5], .09, ORANGE)),
    ...both(blade([3.4, .22, 1.2], [3.4, .22, 1.9], [6.3, .1, 2.9], [6.3, .1, 3.5], .1, NAVY)),
    // tailplanes, canted fins
    ...both(blade([2, .05, 5.2], [2, .05, 7.9], [5, -.05, 7.7], [5, -.05, 8.9], .13, CREAM)),
    ...both(blade([1.7, .7, 3.6], [1.9, .7, 7.2], [2.9, 3.1, 6.6], [2.9, 3.1, 7.9], .13, CREAM, [.93, -.36, 0])),
    ...both(blade([2.9, 3.1, 6.6], [2.9, 3.1, 7.9], [3.2, 3.75, 7.2], [3.2, 3.75, 8.1], .06, ORANGE, [.93, -.36, 0])),
    // wing missiles
    ...both(loft([{ z: -.6, y: -.62, w: .04, h: .04 }, { z: .3, y: -.62, w: .2, h: .2 }, { z: 3.6, y: -.62, w: .2, h: .2 }], '#e9e4de', 6, 4.4)),
    ...both(blade([4.4, -.45, 1], [4.4, -.45, 3], [4.4, -.05, 1.3], [4.4, -.05, 3], .08, STEEL, [1, 0, 0])),
  ];
  const mat = bodyMat(); mat.emissive.set('#3a2436'); mat.emissiveIntensity = .5;
  g.add(new THREE.Mesh(mergeGeometries(parts), mat));
  g.userData.flames = [flame('#ff9a4a', 1.65, .05, 7.7, .56, 4.2), flame('#ff9a4a', -1.65, .05, 7.7, .56, 4.2), flame('#fff0c8', 1.65, .05, 7.7, .32, 2.2), flame('#fff0c8', -1.65, .05, 7.7, .32, 2.2)];
  g.userData.glows = [glow('#ff8a3c', 4, 1.65, .05, 8.2), glow('#ff8a3c', 4, -1.65, .05, 8.2)];
  g.add(...g.userData.flames, ...g.userData.glows);
  g.userData.tips = [new THREE.Vector3(8.6, -.2, 4.8), new THREE.Vector3(-8.6, -.2, 4.8)];
  g.userData.mat = mat;
  return g;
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
    cache[type] = mergeGeometries(p);
  }
  const mat = bodyMat(); mat.emissive.set('#4a2c48'); mat.emissiveIntensity = .55; g.userData.mat = mat;
  g.add(new THREE.Mesh(cache[type], mat));
  if (type === 'dart') { g.add(glow('#ff5a3c', 4, 0, .1, 4.6), glow('#ff3030', 2.4, 0, .1, -5)); g.scale.setScalar(1.8); }
  if (type === 'mantis') { g.add(glow('#ffa040', 6, 9, 1.1, 4.8), glow('#ffa040', 6, -9, 1.1, 4.8), glow('#ff5030', 4, 0, -2.7, -5)); g.scale.setScalar(1.6); }
  if (type === 'viper') { g.add(glow('#ff3f8c', 6, 0, .1, 6.8), glow('#ff3f6c', 2.6, 0, .4, -7)); g.scale.setScalar(1.7); }
  return g;
}

export function makeMissile(hex) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(mergeGeometries([loft([{ z: -2.6, y: 0, w: .05, h: .05 }, { z: -1.6, y: 0, w: .34, h: .34 }, { z: 2, y: 0, w: .34, h: .34 }], '#f2ece4', 6), ...both(blade([.3, 0, .8], [.3, 0, 2], [1.1, 0, 1.6], [1.1, 0, 2.2], .06, hex)), blade([0, .3, .8], [0, .3, 2], [0, 1.1, 1.6], [0, 1.1, 2.2], .06, hex, [1, 0, 0])]), bodyMat());
  m.scale.setScalar(1.3); g.add(m, glow(hex, 9, 0, 0, 3.2)); g.visible = false; return g;
}
