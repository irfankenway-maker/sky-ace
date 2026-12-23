import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAINT, MARK, tag, painted } from './paint.js';

// Everything here is built from vertices in code. Forward is -Z.
export const colorize = (g, hex) => {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.computeVertexNormals(); return g;
};
const geom = (tris) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris.flat(2)), 3)); return g; };

// Skin a tube through sections: { z, y, w, h, x? }, sides = polygon count.
export function loft(secs, hex, sides = 8, x0 = 0) {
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
export function blade(rootL, rootT, tipL, tipT, thick, hex, n = [0, 1, 0], end = .3) {
  const mid = (a, b, k, o) => [a[0] + (b[0] - a[0]) * k + n[0] * o, a[1] + (b[1] - a[1]) * k + n[1] * o, a[2] + (b[2] - a[2]) * k + n[2] * o];
  const rU = mid(rootL, rootT, .4, thick), rD = mid(rootL, rootT, .4, -thick), tU = mid(tipL, tipT, .4, thick * end), tD = mid(tipL, tipT, .4, -thick * end);
  const quad = (a, b, c, d) => [[a, b, c], [a, c, d]];
  const t = [...quad(rootL, rU, tU, tipL), ...quad(rU, rootT, tipT, tU), ...quad(rootL, tipL, tD, rD), ...quad(rD, tD, tipT, rootT), [tipL, tU, tipT], [tipL, tipT, tD]];
  return colorize(geom(t), hex);
}
export const mirror = (g) => {
  const m = g.clone(), p = m.attributes.position, c = m.attributes.color;
  for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i));
  for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)]; p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)); p.setXYZ(i + 2, ...a); }
  c.needsUpdate = true; m.computeVertexNormals(); return m;
};
export const both = (g) => [g, mirror(g)];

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

// Each airframe is modelled on a real aircraft: parts, engine positions, wingtips, flame size.
const K0 = '#15162a', GLASS = '#1b2a4a';
const nose = (z0, z1, y, w, h, c) => loft([{ z: z0, y: y - .12, w: .05, h: .05 }, { z: z1, y, w, h }], c);
let bare = false;   // the airframe seen from inside its own cockpit has no canopy
const bubble = (z, y, k = 1, hex = GLASS) => bare ? loft([{ z, y: -.2, w: .01, h: .01 }, { z: z + .1, y: -.2, w: .01, h: .01 }], hex, 3) : loft([{ z: z - 2.6 * k, y: y - .3, w: .1, h: .08 }, { z: z - 1.2 * k, y, w: .54 * k, h: .56 * k }, { z: z + .5 * k, y: y + .16, w: .6 * k, h: .64 * k }, { z: z + 2.4 * k, y: y - .06, w: .4 * k, h: .34 * k }], hex, 6);
const nozzle = (x, y, z, r) => { const g = loft([{ z: z - 1.5, y, w: r * 1.2, h: r * 1.2 }, { z, y, w: r, h: r }], DARK, 10, x); return x ? both(g) : [g]; };
const fin = (x0, x1, y0, y1, a, b, c, d, hex, cap) => { const n = [y1 - y0, x0 - x1, 0], l = Math.hypot(n[0], n[1]); n[0] /= l; n[1] /= l; const m = (k) => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k], z = (p, q, k) => p + (q - p) * k, f = [blade([...m(0), a], [...m(0), b], [...m(1), c], [...m(1), d], .13, hex, n), blade([...m(.76), z(a, c, .76)], [...m(.76), z(b, d, .76)], [...m(1.02), z(a, c, 1.02)], [...m(1.02), z(b, d, 1.02)], .16, cap, n)]; return x0 || x1 ? f.flatMap(both) : f; };
const wing = (x0, y0, a, b, x1, y1, c, d, hex, t = .22) => both(blade([x0, y0, a], [x0, y0, b], [x1, y1, c], [x1, y1, d], t, hex));
// A wing in coloured bands. cuts = [[where the band starts on the leading edge, on the trailing edge, colour], ...], 0 = root, 1 = tip.
const bands = (x0, y0, a, b, x1, y1, c, d, cuts, t = .22) => { const L = (k) => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, a + (c - a) * k], T = (k) => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, b + (d - b) * k], th = (k) => t * (1 - .7 * k);
  return cuts.flatMap(([l, e, hex], i) => { const [l2, e2] = cuts[i + 1] || [1, 1], k = (l + e) / 2, k2 = (l2 + e2) / 2; return both(blade(L(l), T(e), L(l2), T(e2), th(k), hex, [0, 1, 0], th(k2) / th(k))); }); };
const rail = (x, y, z, k = 1) => both(loft([{ z: z - 2.2 * k, y, w: .03, h: .03 }, { z: z - 1.5 * k, y, w: .15 * k, h: .15 * k }, { z: z + 2 * k, y, w: .15 * k, h: .15 * k }], '#e9e4de', 6, x));
const FRAMES = {
  // F-16C: one engine, chin intake, bubble canopy, cropped delta with missiles on the wingtips
  f16: { engines: [[0, .1, 7.6]], tip: [5.9, .05, 4.4], fr: .74, build: (C, S, D) => [
    nose(-10.4, -8, .1, .55, .5, D), loft([{ z: -8, y: .1, w: .55, h: .5 }, { z: -4.8, y: .25, w: .95, h: .85 }, { z: -1, y: .25, w: 1.25, h: 1.05 }, { z: 3.4, y: .2, w: 1.25, h: 1.02 }, { z: 6.2, y: .12, w: 1, h: .94 }], C), bubble(-4.3, 1.16, 1.12),
    loft([{ z: -3.7, y: -.95, w: .84, h: .42 }, { z: -2.6, y: -.92, w: .9, h: .5 }, { z: 2.4, y: -.6, w: .85, h: .5 }], C, 6), loft([{ z: -3.8, y: -.95, w: .7, h: .31 }, { z: -3.6, y: -.95, w: .7, h: .31 }], K0, 6), loft([{ z: -.6, y: 1.1, w: .44, h: .34 }, { z: 3, y: 1.1, w: .44, h: .4 }, { z: 6.4, y: .8, w: .3, h: .3 }], C, 6), ...nozzle(0, .1, 7.7, .72),
    ...wing(.8, .22, -5.2, 0, 1.9, .16, -.9, .4, C, .1), ...wing(1.1, .1, -1.1, 3.5, 5.7, .05, 2, 3.4, C), ...wing(1.4, .2, 2.7, 3.5, 5.5, .12, 2.9, 3.4, D, .14), ...rail(5.85, .05, 2.6), ...wing(1, .05, 4.9, 7.4, 3.6, -.05, 6.7, 7.8, C, .14),
    ...fin(0, 0, 1.1, 4.7, 2.2, 6.4, 5.4, 7.2, C, S), ...both(blade([.6, -.7, 4.2], [.6, -.7, 5.8], [1.1, -1.6, 4.8], [1.1, -1.6, 5.9], .06, C, [.87, .48, 0])), ...rail(3.2, -.55, 1.8, 1.1)] },
  // F/A-18E: two engines side by side, long leading-edge extensions, forward canted fins
  f18: { engines: [[.95, .05, 8]], tip: [6.9, .1, 4], fr: .56, build: (C, S, D) => [
    nose(-11, -8.6, 0, .56, .5, D), loft([{ z: -8.6, y: 0, w: .56, h: .5 }, { z: -5.4, y: .15, w: .95, h: .9 }, { z: -1, y: .2, w: 1.35, h: 1.05 }, { z: 4, y: .15, w: 1.75, h: .9 }, { z: 6.8, y: .1, w: 1.55, h: .7 }], C), bubble(-5, 1.05, 1.05),
    ...both(loft([{ z: -1.2, y: -.45, w: .62, h: .62 }, { z: 2, y: -.3, w: .8, h: .74 }, { z: 6.4, y: .05, w: .78, h: .74 }], C, 6, 1.45)), ...both(loft([{ z: -1.35, y: -.45, w: .5, h: .5 }, { z: -1.15, y: -.45, w: .5, h: .5 }], K0, 6, 1.45)), ...nozzle(.95, .05, 8.1, .56), loft([{ z: -2, y: 1.05, w: .5, h: .42 }, { z: 2.5, y: .95, w: .5, h: .3 }], C, 6),
    ...wing(.8, .32, -6.4, .8, 2.5, .25, -1.6, .6, C, .1), ...wing(1.6, .15, -.6, 3.8, 6.8, .05, 1.8, 3.7, C), ...wing(2, .25, 2.9, 3.8, 6.6, .12, 2.8, 3.7, S, .13), ...rail(6.95, .05, 2.3), ...wing(1.5, .05, 5.4, 8.3, 4.6, -.02, 7.4, 8.8, C, .14),
    ...fin(1.25, 2.75, .7, 4, 2.6, 5.8, 5.2, 6.8, C, S), ...rail(3.6, -.6, 1.6, 1.1), ...rail(5.1, -.5, 2.2, .95)] },
  // A-10C: straight wing, two pods above the tail, twin rudders, that gun
  a10: { engines: [[2.1, 1.75, 6.9]], tip: [10, .5, 2.4], fr: .7, build: (C, S, D) => [
    loft([{ z: -9.6, y: -.35, w: .5, h: .5 }, { z: -8, y: -.1, w: 1.05, h: .95 }, { z: -4, y: .1, w: 1.3, h: 1.25 }, { z: 3, y: .1, w: 1.25, h: 1.15 }, { z: 9, y: .5, w: .5, h: .5 }], C), loft([{ z: -10.8, y: -.55, w: .24, h: .24 }, { z: -8.8, y: -.5, w: .28, h: .28 }], K0, 6), bubble(-5.4, 1.3, 1.05),
    ...both(loft([{ z: 1.4, y: 1.75, w: .95, h: .95 }, { z: 2.4, y: 1.75, w: 1.15, h: 1.15 }, { z: 5.4, y: 1.75, w: 1, h: 1 }, { z: 7, y: 1.75, w: .74, h: .74 }], C, 10, 2.1)), ...both(loft([{ z: 1.3, y: 1.75, w: .8, h: .8 }, { z: 1.5, y: 1.75, w: .8, h: .8 }], K0, 10, 2.1)),
    ...wing(1.1, -.2, -2.2, 1.4, 4, -.2, -2.2, 1.4, C, .34), ...wing(4, -.2, -2.2, 1.4, 9.8, .5, -1.4, 1.3, C, .3), ...wing(9.8, .5, -1.4, 1.3, 10.3, .1, -.8, 1.4, S, .1), ...both(loft([{ z: -3.6, y: -.7, w: .3, h: .3 }, { z: 1.8, y: -.6, w: .3, h: .3 }], C, 6, 3.6)),
    ...wing(.4, .7, 6.6, 9.2, 4.2, .7, 6.9, 9.2, C, .15), ...fin(4.2, 4.25, -.2, 3.2, 6.6, 9.4, 7.6, 9.5, C, S), ...pods(2.8), ...pods(5.2), ...pods(7)] },
  // F-14D: broad flat back, engines far apart, and wings that sweep back as it speeds up
  f14: { engines: [[1.95, -.1, 8.6]], tip: [9.6, .2, 3], fr: .68, swing: [2.7, .2, .4], build: (C, S, D) => [
    nose(-12, -9.4, -.1, .62, .56, D), loft([{ z: -9.4, y: -.1, w: .62, h: .56 }, { z: -5.8, y: .1, w: 1, h: 1 }, { z: -2, y: .25, w: 1.15, h: 1.05 }, { z: 3, y: .3, w: .9, h: .6 }, { z: 8, y: .15, w: .6, h: .3 }], C), bubble(-5.6, 1.12, 1.3),
    ...both(loft([{ z: -2.8, y: -.25, w: .72, h: .85 }, { z: 0, y: -.2, w: .95, h: .9 }, { z: 6.6, y: -.1, w: .92, h: .88 }], C, 8, 1.95)), ...both(loft([{ z: -2.95, y: -.25, w: .56, h: .7 }, { z: -2.75, y: -.25, w: .56, h: .7 }], K0, 6, 1.95)), ...nozzle(1.95, -.1, 8.6, .74),
    ...wing(1, .35, -3.4, 5, 3.4, .3, -.6, 4, C, .2), blade([0, .42, 0], [0, .42, 8.2], [1.6, .3, 1], [1.6, .3, 7.4], .1, C), blade([0, .42, 0], [0, .42, 8.2], [-1.6, .3, 1], [-1.6, .3, 7.4], .1, C),
    ...wing(2.4, 0, 5.6, 8.4, 5.6, -.1, 7.8, 9.4, C, .15), ...fin(2, 2.45, .6, 4, 4.2, 7.4, 6.6, 8.2, C, S), ...rail(.8, -1.1, .5, 1.3), ...rail(3.1, -.8, 1, 1)],
    wing: (C, S, D) => [blade([0, 0, -1.6], [0, 0, 2], [6.7, 0, 1], [6.7, 0, 2.4], .2, C), blade([5.6, .02, .55], [5.6, .02, 2.3], [6.9, .02, 1.05], [6.9, .02, 2.45], .16, S), blade([.6, .1, 1.3], [.6, .1, 1.9], [5.4, .1, 1.8], [5.4, .1, 2.2], .13, D)] },
  // Su-27 family: drooped nose, blended body, wide-set engines and a long tail sting
  su27: { engines: [[1.55, -.25, 8]], tip: [7.6, .1, 4.2], fr: .66, build: (C, S, D, can) => [
    nose(-12.6, -9.8, -.25, .6, .55, D), loft([{ z: -9.8, y: -.25, w: .6, h: .55 }, { z: -6.4, y: .25, w: .95, h: .95 }, { z: -2.4, y: .4, w: 1.15, h: .95 }, { z: 3, y: .3, w: 1.1, h: .7 }, { z: 7, y: .1, w: .55, h: .42 }, { z: 10.8, y: .05, w: .26, h: .26 }], C), bubble(-6.2, 1.2, 1.1),
    ...both(loft([{ z: -1.6, y: -.8, w: .66, h: .6 }, { z: 1.4, y: -.55, w: .8, h: .72 }, { z: 6.2, y: -.25, w: .82, h: .8 }], C, 8, 1.55)), ...both(loft([{ z: -1.75, y: -.8, w: .54, h: .48 }, { z: -1.55, y: -.8, w: .54, h: .48 }], K0, 6, 1.55)), ...nozzle(1.55, -.25, 8.1, .68),
    ...wing(.8, .35, -7, 2, 2.7, .25, -1.2, 5.6, C, .16), ...(can ? bands(2.4, .2, -.9, 4.8, 7.4, .08, 3, 4.6, [[0, 0, C], [.3, .46, S], [.46, .62, D], [.56, .72, S], [.62, .78, C]]) : wing(2.4, .2, -.9, 4.8, 7.4, .08, 3, 4.6, C)), ...wing(2.8, .28, 3.9, 4.9, 7.2, .12, 3.8, 4.7, D, .13), ...rail(7.55, .08, 3.2), ...(can ? [...bands(1.2, .5, -5.4, -3.2, 3.9, .56, -3.4, -2.5, [[0, 0, C], [.42, .42, S]], .1), loft([{ z: 2.4, y: .5, w: 1.04, h: .62 }, { z: 3.4, y: .45, w: 1, h: .6 }], S)] : []), ...wing(2.5, -.05, 6, 8.8, 5.6, -.15, 7.8, 9.3, C, .14),
    ...fin(2.45, 2.65, .1, 4.5, 3.8, 7.6, 6.6, 8.4, C, S), ...rail(4.2, -.55, 2.2, 1.1)] },
  // F-15C: big square intakes, a broad wing with raked tips, two upright fins on booms
  f15: { engines: [[.98, -.05, 8.5]], tip: [7.5, .36, 4], fr: .66, build: (C, S, D) => [
    nose(-12.2, -9.5, -.15, .62, .56, D), loft([{ z: -9.5, y: -.15, w: .62, h: .56 }, { z: -6.6, y: .2, w: 1, h: .96 }, { z: -2.6, y: .34, w: 1.2, h: .98 }, { z: 2.6, y: .26, w: 1.5, h: .8 }, { z: 7.2, y: .06, w: 1.45, h: .66 }], C), bubble(-6.1, 1.2, 1.2),
    ...both(loft([{ z: -4.9, y: .1, w: .62, h: 1.02 }, { z: -4.2, y: -.12, w: .78, h: 1.22 }, { z: 0, y: -.05, w: .95, h: 1.12 }, { z: 6.4, y: 0, w: .9, h: .86 }], C, 4, 1.72)), ...both(loft([{ z: -5, y: .1, w: .5, h: .88 }, { z: -4.8, y: .1, w: .5, h: .88 }], K0, 4, 1.72)), ...nozzle(.98, -.05, 8.6, .7),
    ...bands(1.9, .5, -2.3, 4.6, 7.4, .36, 3, 4.6, [[0, 0, C], [.26, .5, S], [.36, .6, C], [.46, .7, S], [.56, .8, C]], .26), ...wing(2.4, .6, 3.7, 4.7, 5.4, .5, 3.9, 4.7, D, .13), ...wing(7.35, .36, 3, 4.6, 7.75, .36, 3.9, 4.9, D, .08),
    ...both(loft([{ z: 3.6, y: .2, w: .34, h: .3 }, { z: 7, y: .1, w: .38, h: .34 }, { z: 9.8, y: .05, w: .16, h: .16 }], C, 6, 2.2)), ...wing(2.3, .02, 6.2, 9.4, 5.8, 0, 8.4, 10.2, C, .15),
    ...fin(2.2, 2.26, .3, 4.9, 4.6, 8.4, 7.4, 8.9, C, S), ...both(loft([{ z: 7, y: 5, w: .1, h: .1 }, { z: 7.8, y: 5, w: .16, h: .16 }, { z: 9.2, y: 5, w: .1, h: .1 }], D, 6, 2.27)), ...rail(3.5, -.35, 1.9, 1.1), ...rail(1.9, -1.15, 2, 1.2)] },
  // F-22A: diamond wing, canted fins, everything faceted
  f22: { engines: [[.85, .1, 7.6]], tip: [6.9, .05, 3], fr: .56, build: (C, S, D) => [
    loft([{ z: -11, y: 0, w: .06, h: .05 }, { z: -8.4, y: .1, w: .75, h: .5 }, { z: -4.4, y: .2, w: 1.35, h: .95 }, { z: 0, y: .15, w: 2.1, h: 1 }, { z: 4.4, y: .1, w: 2.1, h: .85 }, { z: 6.6, y: .1, w: 1.7, h: .5 }], C, 6), bubble(-5, 1, 1.15, '#6b3b1c'),
    ...both(loft([{ z: -3.9, y: -.15, w: .55, h: .62 }, { z: -2, y: -.1, w: .75, h: .72 }, { z: 3, y: 0, w: .8, h: .7 }], C, 4, 1.65)), ...both(loft([{ z: -4.05, y: -.15, w: .43, h: .5 }, { z: -3.85, y: -.15, w: .43, h: .5 }], K0, 4, 1.65)), ...both(loft([{ z: 6, y: .1, w: .7, h: .46 }, { z: 7.8, y: .1, w: .6, h: .3 }], DARK, 4, .85)),
    ...wing(1.7, .1, -2.4, 5, 6.8, .02, 2, 3.3, C, .24), ...wing(2.2, .22, 3.9, 4.9, 6.4, .1, 3, 3.6, D, .14), ...wing(1.8, .05, 5, 8, 5, .02, 7, 8.6, C, .15), ...fin(1.7, 3, .6, 3.7, 2.4, 6.6, 4.8, 7, C, S), ...wing(1.3, .3, -4.4, -2, 1.9, .2, -2.4, -1.6, D, .1)] },
  // F-35A: one big engine, a short deep body, bumps in place of splitter plates at the intakes, canted fins, weapons kept inside
  f35: { engines: [[0, .1, 7.5]], tip: [5.95, .02, 3.1], fr: .92, build: (C, S, D) => [
    loft([{ z: -9.8, y: -.12, w: .05, h: .04 }, { z: -8, y: 0, w: .72, h: .46 }, { z: -5, y: .16, w: 1.22, h: .9 }, { z: -2.4, y: .2, w: 1.7, h: 1.12 }, { z: 2.4, y: .16, w: 1.9, h: 1.12 }, { z: 5.2, y: .12, w: 1.45, h: 1 }], C, 6), loft([{ z: -9.9, y: -.12, w: .04, h: .03 }, { z: -8.6, y: -.04, w: .54, h: .35 }], D, 6), bubble(-4.2, 1.06, 1.02, '#6b451c'),
    loft([{ z: -2.8, y: 1.12, w: .46, h: .4 }, { z: .6, y: 1.12, w: .66, h: .42 }, { z: 4.8, y: .86, w: .6, h: .34 }], C, 6), loft([{ z: -8.1, y: -.62, w: .06, h: .05 }, { z: -7.5, y: -.56, w: .2, h: .17 }, { z: -6.8, y: -.5, w: .22, h: .14 }], GLASS, 6),
    ...both(loft([{ z: -4.1, y: -.08, w: .5, h: .72 }, { z: -2.6, y: -.06, w: .72, h: .86 }, { z: 2, y: 0, w: .7, h: .8 }, { z: 5, y: .05, w: .4, h: .55 }], C, 4, 1.5)), ...both(loft([{ z: -4.25, y: -.08, w: .4, h: .6 }, { z: -4.02, y: -.08, w: .4, h: .6 }], K0, 4, 1.52)), ...both(loft([{ z: -5, y: .06, w: .05, h: .1 }, { z: -4.1, y: .02, w: .3, h: .42 }, { z: -3.4, y: .02, w: .3, h: .4 }], C, 6, 1.06)),
    loft([{ z: 4.7, y: .1, w: 1.16, h: 1.06 }, { z: 6.4, y: .1, w: 1.06, h: 1.02 }], '#4a4858', 12), loft([{ z: 6.3, y: .1, w: 1.02, h: .98 }, { z: 7.7, y: .1, w: .82, h: .8 }], DARK, 12),
    ...wing(1.7, .1, -2.1, 4.3, 5.9, .02, 1.7, 3.3, C, .26), ...wing(2, .24, 3.2, 4.25, 5.6, .1, 2.7, 3.45, D, .13), ...wing(1.1, .36, -5, -2, 1.95, .24, -2.5, -1.4, C, .1), ...wing(1.5, .02, 4.4, 7.3, 4.5, -.04, 6.3, 8.1, C, .16),
    ...fin(1.45, 2.65, .7, 3.7, 2.9, 6.2, 5.2, 6.9, C, S), ...wing(5.55, .06, 1.42, 3.36, 5.98, .03, 1.76, 3.3, S, .07)] },
  // MiG-21: a tube with a cone in the nose, small delta, one tall fin
  mig21: { engines: [[0, 0, 7.2]], tip: [4.6, 0, 3.8], fr: .74, build: (C, S, D) => [
    loft([{ z: -9.6, y: 0, w: .04, h: .04 }, { z: -8, y: 0, w: .42, h: .42 }], S), loft([{ z: -8.3, y: 0, w: .68, h: .68 }, { z: -5.4, y: 0, w: .98, h: .98 }, { z: 2, y: .02, w: 1.08, h: 1.08 }, { z: 6.4, y: 0, w: .92, h: .92 }], C, 10), bubble(-4.8, .9, .85), loft([{ z: -3.2, y: .95, w: .4, h: .4 }, { z: 2.4, y: .95, w: .42, h: .42 }, { z: 5, y: .7, w: .3, h: .3 }], C, 6), ...nozzle(0, 0, 7.3, .74),
    ...wing(.9, -.1, -2, 3.8, 4.6, -.1, 3, 3.9, C, .18), ...wing(1.2, -.02, 3, 3.9, 4, -.04, 3.3, 3.9, S, .13), ...wing(.8, -.05, 4.4, 6.4, 3.2, -.1, 6.3, 7.3, C, .12), ...fin(0, 0, .9, 4, 2.6, 6.6, 5.8, 7.4, C, S), ...rail(2.6, -.55, 1.4, .9)] },
  // MiG-29: shorter Fulcrum, twin fins, wide leading-edge roots
  mig29: { engines: [[1.35, -.2, 7.2]], tip: [5.8, .05, 3.8], fr: .62, build: (C, S, D) => [
    nose(-10.6, -8, -.1, .56, .5, D), loft([{ z: -8, y: -.1, w: .56, h: .5 }, { z: -5, y: .2, w: .88, h: .88 }, { z: -1.6, y: .35, w: 1.1, h: .9 }, { z: 3, y: .25, w: 1.3, h: .66 }, { z: 6.8, y: .1, w: .9, h: .4 }], C), bubble(-5, 1.02, .95),
    ...both(loft([{ z: -2.2, y: -.65, w: .6, h: .55 }, { z: .8, y: -.45, w: .76, h: .7 }, { z: 5.6, y: -.2, w: .76, h: .74 }], C, 8, 1.35)), ...both(loft([{ z: -2.35, y: -.65, w: .48, h: .44 }, { z: -2.15, y: -.65, w: .48, h: .44 }], K0, 6, 1.35)), ...nozzle(1.35, -.2, 7.3, .62),
    ...wing(.8, .3, -5.4, 1.6, 2.4, .22, -1.4, 3.8, C, .15), ...wing(2.2, .15, -.9, 3.8, 5.7, .05, 2.4, 3.6, C), ...wing(2.6, .23, 3, 3.9, 5.5, .1, 3, 3.7, S, .13), ...wing(2, -.05, 5.2, 7.6, 4.6, -.15, 6.8, 8, C, .13), ...fin(1.9, 2.5, .2, 3.7, 2.8, 6.2, 5.4, 7, C, S), ...rail(3.6, -.5, 1.8)] },
  // Su-57: broad and flat with small all-moving fins
  su57: { engines: [[1.75, -.05, 7.8]], tip: [7.3, .05, 3.9], fr: .66, build: (C, S, D) => [
    loft([{ z: -11.8, y: 0, w: .06, h: .06 }, { z: -9, y: .1, w: .7, h: .55 }, { z: -5, y: .3, w: 1.05, h: .95 }, { z: 0, y: .25, w: 1.7, h: .8 }, { z: 6, y: .1, w: 1.2, h: .45 }, { z: 9.8, y: .05, w: .3, h: .2 }], C, 8), bubble(-5.8, 1.08, 1.1, '#7a3a1c'),
    ...both(loft([{ z: -2.6, y: -.45, w: .66, h: .56 }, { z: 1, y: -.25, w: .85, h: .7 }, { z: 6, y: -.05, w: .8, h: .7 }], C, 6, 1.75)), ...both(loft([{ z: -2.75, y: -.45, w: .53, h: .44 }, { z: -2.55, y: -.45, w: .53, h: .44 }], K0, 6, 1.75)), ...nozzle(1.75, -.05, 7.9, .66),
    ...wing(.9, .3, -6.6, 2, 3, .2, -2.4, 5.6, C, .18), ...wing(2.8, .2, -2, 4.8, 7.2, .06, 2.9, 4.2, C), ...wing(3.4, .26, 3.8, 4.8, 6.8, .12, 3.4, 4.3, S, .14), ...wing(2.6, 0, 5.4, 8, 5.6, -.05, 7.4, 8.8, C, .14), ...fin(2.3, 3.4, .3, 3.1, 4.4, 7.2, 6.2, 7.8, C, S)] },
  // Tu-95: a long silver tube, swept wings, four big propellers
  tu95: { engines: [], tip: [14, .6, 5], fr: 1, build: (C, S, D) => [
    loft([{ z: -15, y: 0, w: .4, h: .4 }, { z: -13.4, y: .1, w: 1, h: 1 }, { z: -8, y: .2, w: 1.25, h: 1.25 }, { z: 5, y: .2, w: 1.25, h: 1.25 }, { z: 13, y: .7, w: .6, h: .6 }, { z: 15, y: .8, w: .3, h: .3 }], C, 10), loft([{ z: -13.6, y: .8, w: .7, h: .4 }, { z: -12.2, y: 1.15, w: .8, h: .45 }], GLASS, 6),
    ...wing(1, .7, -4.4, .4, 7, .7, -.6, 2.9, C, .34), ...wing(7, .7, -.6, 2.9, 15, .5, 4.4, 6.2, C, .24), ...wing(14, .56, 3.6, 5.9, 15.2, .52, 4.6, 6.3, S, .2),
    ...[[4.6, -4], [9, -1.2]].flatMap(([x, z]) => both(loft([{ z: z - 2.6, y: .55, w: .2, h: .2 }, { z: z - 1.8, y: .55, w: .62, h: .62 }, { z: z + 3.6, y: .6, w: .5, h: .5 }, { z: z + 5, y: .7, w: .2, h: .2 }], D, 8, x))), ...wing(.4, 1, 10.4, 13.4, 5.2, 1.1, 13.4, 14.8, C, .16), ...fin(0, 0, 1, 6.4, 8.6, 13.6, 13.4, 15.2, C, S)] },
};
function pods(x) { return [...both(loft([{ z: -.6, y: -.62, w: .04, h: .04 }, { z: .3, y: -.62, w: .2, h: .2 }, { z: 3.6, y: -.62, w: .2, h: .2 }], '#e9e4de', 6, x)), ...both(blade([x, -.45, 1], [x, -.45, 3], [x, -.05, 1.3], [x, -.05, 3], .08, STEEL, [1, 0, 0]))]; }
const PLANE = { parked: 'mig29', mig31: 'f15', su35: 'su27', su37: 'su27' }, FOES = { parked: 1.7, mig21: 1.65, mig29: 1.7, su27: 1.65, su57: 1.7, tu95: 2.3, mig31: 1.95 };
const geo = {};
// own = a jet the player flies. Its geometry only marks which paint goes where, and the paint shop's shader does the rest.
const skin = (kind, paint, inside, own) => { const k = kind + paint + (inside ? '-in' : ''); if (!geo[k]) { bare = !!inside; geo[k] = mergeGeometries(FRAMES[PLANE[kind] || kind].build(...(own ? MARK : PAINT[paint]), kind === 'su37')); if (own) tag(geo[k]); bare = false; } return geo[k]; };

export function makeJet(kind = 'f16', paint = kind, inside = false) {
  const F = FRAMES[PLANE[kind] || kind], own = paint === kind, g = new THREE.Group(), mat = own ? painted(kind, bodyMat()) : bodyMat(), u = g.userData; mat.emissive.set('#3a2c40'); mat.emissiveIntensity = .5;
  g.add(new THREE.Mesh(skin(kind, paint, inside, own), mat));
  if (F.swing) { const w = mergeGeometries(F.wing(...(own ? MARK : PAINT[paint]))); u.swing = [w, mirror(w)].map((q, i) => { if (own) tag(q, F.swing[0] * (i ? -1 : 1), F.swing[1], F.swing[2]); const m = new THREE.Mesh(q, mat); m.position.set(F.swing[0] * (i ? -1 : 1), F.swing[1], F.swing[2]); g.add(m); return m; }); }
  const at = F.engines.flatMap(([x, y, z]) => (x ? [[x, y, z], [-x, y, z]] : [[x, y, z]]));
  u.flames = [...at.map((e) => flame('#ff9a4a', ...e, F.fr, 4.2)), ...at.map((e) => flame('#fff0c8', ...e, F.fr * .57, 2.2))]; u.outer = at.length;
  u.glows = at.map(([x, y, z]) => glow('#ff8a3c', 4, x, y, z + .5)); g.add(...u.flames, ...u.glows);
  u.tips = [new THREE.Vector3(...F.tip), new THREE.Vector3(-F.tip[0], F.tip[1], F.tip[2])]; u.mat = mat; return g;
}
const cache = {};
export function makeDrone(type) {
  const g = new THREE.Group();
  if (!cache[type]) {
    let p;
    if (FOES[type]) p = null;
    const box = (x, y, z, w, h, d, hex) => colorize(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
    if (type === 'tank') p = [
      ...both(loft([{ z: -9, y: 1.6, w: 1.4, h: 1.5 }, { z: -7, y: 1.6, w: 1.7, h: 2 }, { z: 7, y: 1.6, w: 1.7, h: 2 }, { z: 9, y: 1.8, w: 1.4, h: 1.4 }], '#35333f', 6, 4.6)), loft([{ z: -9.4, y: 3, w: 4.2, h: .6 }, { z: -6, y: 3.4, w: 5, h: 1.6 }, { z: 8, y: 3.6, w: 5, h: 1.6 }], '#7d7f5e', 6),
      loft([{ z: -4.4, y: 5.6, w: 2, h: .7 }, { z: -2, y: 5.8, w: 3.4, h: 1.4 }, { z: 4, y: 5.8, w: 3, h: 1.3 }], '#8f9069', 6), loft([{ z: -14, y: 5.8, w: .42, h: .42 }, { z: -3, y: 5.8, w: .5, h: .5 }], '#4c4c40', 6), box(1.4, 7.4, 1, 1.6, .8, 1.6, '#c8322c')];
    if (type === 'radar') p = [
      loft([{ z: -4, y: 0, w: 11, h: 9 }, { z: 5, y: 0, w: 10, h: 8 }], '#8d8a94', 6).rotateX(-Math.PI / 2), loft([{ z: 4, y: 0, w: 2.6, h: 2.6 }, { z: 20, y: 0, w: 1.6, h: 1.6 }], '#e6e2da', 6).rotateX(-Math.PI / 2), box(0, 9, 0, 6.4, 2.4, 6.4, '#c8322c'),
      loft([{ z: -2, y: 26, w: 12, h: 8 }, { z: 1.4, y: 26, w: 7, h: 4.6 }, { z: 3, y: 26, w: 2, h: 1.5 }], '#d9d6dc', 12), loft([{ z: -8, y: 26, w: .8, h: .8 }, { z: -2, y: 26, w: .5, h: .5 }], '#c8322c', 6)];
    if (type === 'sam') p = [
      ...both(loft([{ z: -11, y: 2, w: 1.4, h: 1.8 }, { z: 11, y: 2, w: 1.4, h: 1.8 }], '#2f2d38', 6, 5)), box(0, 4.4, 0, 11, 2.6, 23, '#6b7058'), box(0, 7.2, -8.4, 9, 4.4, 5, '#7a7f64'), box(0, 7.6, -11, 7.4, 1.8, .6, '#1b2a4a'),
      ...[-3.6, 0, 3.6].flatMap((x) => [loft([{ z: -13, y: 0, w: 1.55, h: 1.55 }, { z: 5, y: 0, w: 1.55, h: 1.55 }], '#8e9374', 8, x), loft([{ z: -14.4, y: 0, w: .3, h: .3 }, { z: -13, y: 0, w: 1.2, h: 1.2 }], '#c8322c', 8, x)]).map((g) => g.rotateX(.75).translate(0, 11, 5))];
    if (type === 'ship') p = [
      loft([{ z: -48, y: 4, w: .4, h: 3.4 }, { z: -34, y: 2.4, w: 5, h: 5 }, { z: -10, y: 1.6, w: 7.6, h: 5.6 }, { z: 30, y: 1.6, w: 7.4, h: 5.4 }, { z: 44, y: 2, w: 6, h: 4.6 }], '#7c8796', 8), box(0, 6.6, 4, 9, 1, 78, '#5b6472'),
      box(0, 10.5, -6, 10, 8, 16, '#a3adba'), box(0, 16.4, -8, 8, 4.4, 9, '#b7c0cb'), box(0, 16.8, -12.7, 7.4, 1.5, .6, '#1b2a4a'), box(0, 9.6, 14, 7, 6, 10, '#a3adba'), loft([{ z: 12, y: 0, w: 2.6, h: 2.2 }, { z: 19, y: 0, w: 2, h: 1.7 }], '#4a5160', 6).rotateX(-Math.PI / 2).translate(0, 0, 12), loft([{ z: 18, y: 0, w: 1, h: 1 }, { z: 34, y: 0, w: .3, h: .3 }], '#d9dde2', 5).rotateX(-Math.PI / 2).translate(0, 0, -6), box(0, 27, -6, 7, 1, 1, '#d9dde2'),
      loft([{ z: -30, y: 9, w: 2.4, h: 2 }, { z: -25, y: 9, w: 2.8, h: 2.4 }], '#8d97a5', 6), loft([{ z: -38, y: 9.6, w: .4, h: .4 }, { z: -29, y: 9.2, w: .5, h: .5 }], '#4a5160', 6), box(0, 7.4, 34, 9, .5, 14, '#c8322c')];
    if (type === 'flak' || type === 'turret') p = [
      loft([{ z: -4, y: 0, w: 7, h: 7 }, { z: 2, y: 0, w: 6, h: 6 }], '#5c5870', 6).rotateX(-Math.PI / 2), loft([{ z: 2, y: 0, w: 4.4, h: 4.4 }, { z: 7, y: 0, w: 3, h: 3 }], '#8a4a4c', 6).rotateX(-Math.PI / 2), ...both(loft([{ z: -11, y: 6, w: .6, h: .6 }, { z: 0, y: 5, w: .8, h: .8 }], '#33304a', 6, 1.5))];
    if (type === 'engine') p = [
      loft([{ z: -26, y: 0, w: 13, h: 13 }, { z: -20, y: 0, w: 17, h: 17 }, { z: 14, y: 0, w: 15, h: 15 }, { z: 26, y: 0, w: 10, h: 10 }], '#4a4460', 10), loft([{ z: -26.5, y: 0, w: 11, h: 11 }, { z: -25, y: 0, w: 11, h: 11 }], '#1a1626', 10), loft([{ z: -10, y: 0, w: 17.4, h: 17.4 }, { z: -4, y: 0, w: 17, h: 17 }], '#e0603c', 10)];
    if (type === 'core') p = [new THREE.IcosahedronGeometry(17, 1)].map((g) => colorize(g, '#ff7a4a'));
    if (type === 'cruise') p = [loft([{ z: -13, y: 0, w: .3, h: .3 }, { z: -10, y: 0, w: 2, h: 2 }, { z: 9, y: 0, w: 2, h: 2 }, { z: 12, y: 0, w: 1.2, h: 1.2 }], '#d9d3c6', 8), loft([{ z: -9.6, y: 0, w: 2.1, h: 2.1 }, { z: -7.6, y: 0, w: 2.1, h: 2.1 }], '#c8322c', 8), ...both(blade([1.8, 0, -2], [1.8, 0, 2.6], [11, .2, 2], [11, .2, 4.4], .3, '#8f93a6')), ...both(blade([1.2, 0, 8], [1.2, 0, 11.5], [5, 0, 10.4], [5, 0, 12.2], .24, '#8f93a6')), blade([0, 1.4, 8], [0, 1.4, 11.5], [0, 5.5, 10.4], [0, 5.5, 12.2], .24, '#c8322c', [1, 0, 0]), box(0, -2.6, 3, 2, 1.6, 6, '#6f7280')];
    if (type === 'truck' || type === 'aaa') p = [...[-5.5, 1.5, 6.5].flatMap((z) => both(loft([{ z: -.8, y: 0, w: 1.7, h: 1.7 }, { z: .8, y: 0, w: 1.7, h: 1.7 }], '#26242e', 8).rotateY(Math.PI / 2).translate(3.4, 1.7, z))), box(0, 3, 0, 6.4, 1.2, 20, '#4c4a55'), box(0, 5.6, -7.6, 6.6, 4.6, 4.4, '#c8322c'), box(0, 6.6, -9.9, 5.8, 1.8, .4, '#1b2a4a'),
      ...(type === 'truck' ? [loft([{ z: -4.6, y: 6.8, w: 2.6, h: 2.4 }, { z: -4, y: 6.8, w: 3.3, h: 3.1 }, { z: 9, y: 6.8, w: 3.3, h: 3.1 }, { z: 9.8, y: 6.8, w: 2.6, h: 2.4 }], '#e3d6b8', 10), loft([{ z: 1, y: 6.8, w: 3.45, h: 3.25 }, { z: 3.4, y: 6.8, w: 3.45, h: 3.25 }], '#f26b2e', 10)] : [box(0, 4.6, 3, 6.4, 2, 13, '#6b7058'), loft([{ z: -2, y: 0, w: 3, h: 3 }, { z: 2, y: 0, w: 2.4, h: 2.4 }], '#7a7f64', 7).rotateX(-Math.PI / 2).translate(0, 7, 4), ...both(loft([{ z: -6, y: 9.5, w: .4, h: .4 }, { z: 5, y: 8.6, w: .5, h: .5 }], '#33304a', 6, 1.2))])];
    if (type === 'a50' || type === 'c130') { const own = type === 'c130', A = own ? '#dfe3e6' : '#c4c6cc', B = own ? '#3c6fb0' : '#c8322c', S = own ? '#8fa0b2' : '#8a8f9c'; p = [
      loft([{ z: -27, y: -.8, w: 1, h: .9 }, { z: -24, y: 0, w: 2.9, h: 2.9 }, { z: -17, y: .4, w: 3.7, h: 3.9 }, { z: 9, y: .4, w: 3.7, h: 3.9 }, { z: 26, y: 3, w: .9, h: 1.3 }], A, 10), box(0, 2.7, -21.5, 4, 1.4, 2.4, '#1b2a4a'), loft([{ z: -9, y: .5, w: 3.85, h: 4.05 }, { z: -6, y: .5, w: 3.85, h: 4.05 }], B, 10),
      ...(own ? both(blade([2, 3.9, -7], [2, 3.9, 1.4], [35, 4.8, -3.4], [35, 4.8, .8], .8, S)) : both(blade([2.6, 3.7, -9], [2.6, 3.7, 3.4], [33, 1.8, 7], [33, 1.8, 11.5], .8, S))), blade([0, 3, 15], [0, 4, 26], [0, 17, 22.5], [0, 17, 28.5], .7, A, [1, 0, 0]), blade([0, 11, 20.2], [0, 11, 27], [0, 17, 22.5], [0, 17, 28.5], .8, B, [1, 0, 0]),
      ...both(blade([.4, own ? 4.4 : 16, 19.5], [.4, own ? 4.4 : 16, 26], [13, own ? 4.8 : 15, 23], [13, own ? 4.8 : 15, 27], .5, S)), ...[11, 20].flatMap((x) => both(loft([{ z: own ? -11 : -7, y: 0, w: 1.1, h: 1.1 }, { z: own ? -9 : -5, y: 0, w: 1.6, h: 1.7 }, { z: 1, y: 0, w: 1.3, h: 1.3 }, { z: 3, y: 0, w: .7, h: .7 }], own ? A : '#6f7280', 8, x).translate(0, own ? 3.6 : .7 - (x - 11) * .06, own ? 0 : (x - 11) * .42 - 1)))];
      if (!own) p.push(loft([{ z: -1.1, y: 0, w: 8.5, h: 8.5 }, { z: 1.1, y: 0, w: 8.5, h: 8.5 }], '#3b3f4c', 14).rotateX(Math.PI / 2).translate(0, 11.5, 5), box(0, 7, 5, 1.2, 6, 4, S), box(0, 11.5, 5, 17.2, 2.4, 2.2, '#e9ecf0')); }
    cache[type] = p ? mergeGeometries(p) : skin(type, type === 'parked' ? 'mig29' : type);
  }
  const mat = bodyMat(); mat.emissive.set('#4a2c48'); mat.emissiveIntensity = .55; g.userData.mat = mat;
  g.add(new THREE.Mesh(cache[type], mat));
  if (type === 'parked') { g.children[0].position.y = 1.6; g.scale.setScalar(FOES[type]); }
  else if (FOES[type]) { const F = FRAMES[PLANE[type] || type]; for (const [x, y, z] of F.engines) for (const k of x ? [1, -1] : [1]) g.add(glow('#ff8a4a', 4.6, x * k, y, z + .6), flame('#ff9a4a', x * k, y, z, F.fr, 3.4)); g.scale.setScalar(FOES[type]); }
  if (type === 'cruise') g.add(glow('#ff8a3c', 14, 0, 0, 13), flame('#ff9a4a', 0, 0, 12, 1.4, 10));
  if (type === 'a50' || type === 'c130') { g.scale.setScalar(type === 'a50' ? 1.35 : 1.15); g.userData.spin = []; if (type === 'c130') for (const x of [11, 20, -11, -20]) { const m = new THREE.Mesh(mergeGeometries([0, 1].map((i) => new THREE.PlaneGeometry(.9, 9.5).rotateZ(i * Math.PI / 2))), new THREE.MeshBasicMaterial({ color: '#2b3358', transparent: true, opacity: .75, side: THREE.DoubleSide })), o = new THREE.Mesh(new THREE.CircleGeometry(4.8, 18), new THREE.MeshBasicMaterial({ color: '#e8f0ff', transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false })); m.position.set(x, 3.6, -11.2); o.position.copy(m.position); g.add(m, o); g.userData.spin.push(m); } }
  if (type === 'tu95') for (const [x, z] of [[4.6, -6.4], [9, -3.6]]) for (const k of [1, -1]) { const m = new THREE.Mesh(new THREE.CircleGeometry(2.5, 16), new THREE.MeshBasicMaterial({ color: '#e8e4ee', transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false })); m.position.set(x * k, .55, z); g.add(m); }
  if (type === 'radar') g.add(glow('#ff3a30', 11, 0, 34, 0));
  if (type === 'sam') g.add(glow('#ff6a40', 9, 0, 9, 13));
  if (type === 'ship') { g.add(glow('#ff3a30', 9, 0, 35, -6)); g.scale.setScalar(1.35); }
  if (type === 'tank') g.scale.setScalar(1.15);
  if (type === 'flak' || type === 'turret') g.add(glow('#ff4030', 5, 0, 8, 0));
  if (type === 'engine') g.add(glow('#ff8a40', 52, 0, 0, 30));
  if (type === 'core') { mat.emissive.set('#ff6a30'); g.add(glow('#ff7a40', 90, 0, 0, 0)); }
  return g;
}

// A guided bomb: a fat body with a boat tail and four fins.
let bombG; export const bombGeo = () => (bombG ||= mergeGeometries([loft([{ z: -2.6, y: 0, w: .12, h: .12 }, { z: -1.5, y: 0, w: .62, h: .62 }, { z: 1, y: 0, w: .62, h: .62 }, { z: 2.4, y: 0, w: .3, h: .3 }], '#8a9078', 8), loft([{ z: -1.2, y: 0, w: .66, h: .66 }, { z: -.8, y: 0, w: .66, h: .66 }], '#f6b41e', 8), ...both(blade([.2, 0, 1.2], [.2, 0, 2.6], [1.3, 0, 1.9], [1.3, 0, 2.7], .06, '#5c6250')), blade([0, .2, 1.2], [0, .2, 2.6], [0, 1.3, 1.9], [0, 1.3, 2.7], .06, '#5c6250', [1, 0, 0]), blade([0, -.2, 1.2], [0, -.2, 2.6], [0, -1.3, 1.9], [0, -1.3, 2.7], .06, '#5c6250', [1, 0, 0])]));
export function makeMissile(hex) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(mergeGeometries([loft([{ z: -2.6, y: 0, w: .05, h: .05 }, { z: -1.6, y: 0, w: .34, h: .34 }, { z: 2, y: 0, w: .34, h: .34 }], '#f2ece4', 6), ...both(blade([.3, 0, .8], [.3, 0, 2], [1.1, 0, 1.6], [1.1, 0, 2.2], .06, hex)), blade([0, .3, .8], [0, .3, 2], [0, 1.1, 1.6], [0, 1.1, 2.2], .06, hex, [1, 0, 0])]), bodyMat());
  const f = glow(hex, 9, 0, 0, 3.2); m.scale.setScalar(1.3); g.add(m, f); g.visible = false; Object.assign(g.userData, { body: m, flame: f, geo: m.geometry }); return g;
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
