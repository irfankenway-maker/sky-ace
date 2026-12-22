// Everything that stands on the land: towns, towers, fields, roads, traffic, trees, turbines, pumps, boats and the weather.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function paint(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g;
}
const Y = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color(), ONE = new THREE.Vector3(1, 1, 1);
const at = (x, y, z, rot, sx, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, rot), new THREE.Vector3(sx, sy, sz));
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const sector = (x, z) => Math.max(0, Math.min(2, Math.floor((x + 2400) / 1600))) * 3 + Math.max(0, Math.min(2, Math.floor((z + 2400) / 1600)));
const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c), cyl = (a, b, h, n, x, y, z, c) => paint(new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), c), ball = (r, x, y, z, c, sy = 1, d = 0) => paint(new THREE.IcosahedronGeometry(r, d).scale(1, sy, 1).translate(x, y, z), c);
const lambert = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...o });

// a roof with its ridge along z, one unit in every direction, standing on y = 0
const GABLE = (() => {
  const a = [-.5, 0, -.5], b = [.5, 0, -.5], c = [.5, 0, .5], d = [-.5, 0, .5], e = [0, 1, -.5], f = [0, 1, .5], g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, d, f, a, f, e, b, e, f, b, f, c, d, c, f, a, e, b].flat(2), 3)); g.computeVertexNormals(); return g;
})();
const TREES = {
  pine: (m) => mergeGeometries([cyl(.5, .7, 4, 5, 0, 2, 0, '#6b3f38'), paint(new THREE.ConeGeometry(4, 9, 6).translate(0, 7, 0), m.tree), paint(new THREE.ConeGeometry(3, 8, 6).translate(0, 11.5, 0), m.snow ? '#eef4ff' : '#6b8f5c')]),
  round: () => mergeGeometries([cyl(.5, .8, 5, 5, 0, 2.5, 0, '#5c4436'), ball(4.2, 0, 8, 0, '#ffffff', 1.05), ball(3, 2, 10.4, 1, '#ffffff')]),
  palm: () => mergeGeometries([paint(new THREE.CylinderGeometry(.35, .6, 11, 5).rotateZ(-.1).translate(.5, 5.5, 0), '#8a6a4a'), ...[0, 1, 2, 3, 4, 5].map((i) => paint(new THREE.ConeGeometry(1.1, 6.4, 3).scale(1, 1, .3).rotateZ(-2.05).translate(2.7, -1.2, 0).rotateY(i * 1.047).translate(1.1, 11.6, 0), i % 2 ? '#4c8f46' : '#5fa652'))]),
  scrub: () => paint(new THREE.IcosahedronGeometry(4, 0).scale(1.3, .8, 1.1).translate(0, 2, 0), '#8f8a4e'),
  cactus: () => mergeGeometries([cyl(1, 1.1, 9, 6, 0, 4.5, 0, '#5a8a4c'), cyl(.7, .7, 4, 5, 2.4, 6, 0, '#5a8a4c'), cyl(.6, .6, 4, 5, -2.2, 5, .3, '#4f7d44')]),
  spire: () => mergeGeometries([cyl(7, 13, 34, 6, 0, 14, 0, '#b75440'), cyl(9, 7.5, 13, 6, 1, 37, 0, '#d8794a'), cyl(5, 9, 9, 6, 1, 48, 1, '#e39a62')]),
  berg: () => mergeGeometries([paint(new THREE.DodecahedronGeometry(14, 0).scale(1.5, .8, 1).translate(0, 3, 0), '#d8ecf8'), paint(new THREE.DodecahedronGeometry(9, 0).rotateY(1).translate(8, 9, 3), '#f4faff')]),
};

export function dress(L, map, id, S) {
  const r = L.rng(21), H = L.height, noise = L.perlin, night = S.night, N = (v) => Math.floor(v), moving = [], houses = [], roads = [], trees = [], clear = [], parts = [], solids = new Map(), lamps = [], out = { tint: null, flash: 0 };
  const dry = (x, z, k = 40, h = 6) => H(x, z) > h && H(x + k, z) > h && H(x - k, z) > h && H(x, z + k) > h && H(x, z - k) > h, flat = (x, z, k = 12, t = 7) => { const h = H(x, z); return Math.abs(H(x + k, z) - h) < t && Math.abs(H(x, z + k) - h) < t; };
  const near = (x, z, a) => a.some((c) => Math.hypot(c.x - x, c.z - z) < c.r), of = (a) => a[N(r() * a.length)], colour = (h) => { C.set(h); return [C.r, C.g, C.b]; };
  const solid = (b) => { const S = L.lot; for (let i = N((b.x - b.w) / S); i <= N((b.x + b.w) / S); i++) for (let j = N((b.z - b.d) / S); j <= N((b.z + b.d) / S); j++) solids.set(i * 4096 + j, b); };
  const house = (x, z, w, d, h, rot, wall, roof, rh, blank) => houses.push({ x, z, g: H(x, z), w, d, h, rot, c: [...colour(wall), blank ? 0 : 1], roof, rh });
  const mesh = (g, m) => new THREE.Mesh(g, m || lambert());
  const scatter = (kind, count, ok, o = {}) => trees.push({ kind, count, ok, ...o });

  // ---- a village: houses around a crossing, one church or tower in the middle
  function village(x, z, n, R, style) {
    clear.push({ x, z, r: R + 25 }); const T = { red: [['#f1e6d2', '#e8d3ae', '#d9c4a6', '#f4efe4'], ['#b5533c', '#a3452f', '#c4684a']], white: [['#fbf6ec', '#f3ead8', '#efe0c8'], ['#d98a5a', '#4f8fb0', '#c9744a']], mud: [['#cfa36c', '#bf9260', '#dbb37c', '#c79a62'], null], wood: [['#8a5a3c', '#7a4c34', '#a06a44'], ['#4a5a52', '#5a4a44', '#3f4f5c']], polar: [['#d8572f', '#e0e6ee', '#3f6f9f', '#d8b23a'], null] }[style];
    for (let i = 0, k = 0; i < n * 8 && k < n; i++) { const a = r() * 6.28, D = 24 + Math.sqrt(r()) * R, X = x + Math.cos(a) * D, Z = z + Math.sin(a) * D, G = H(X, Z); if (G < 4 || !flat(X, Z) || Math.abs(X - x) < 14 || Math.abs(Z - z) < 14 || houses.some((h) => Math.hypot(h.x - X, h.z - Z) < 19)) continue; const w = 8 + r() * 5, d = 11 + r() * 8; house(X, Z, w, d, T[1] ? 6 + r() * 4 : 6 + r() * 9, N(r() * 4) * 1.571 + (r() - .5) * .3, of(T[0]), T[1] && of(T[1]), 4 + r() * 2.5); k++; if (night > .4 && k % 3 === 0) lamps.push(X + 9, G + 7, Z + 9); }
    if (style === 'red' || style === 'white') { const X = x + 22, Z = z + 20, g = H(X, Z); house(X, Z + 16, 13, 26, 13, 0, '#f4efe4', '#8a4632', 8, true); parts.push(box(9, 34, 9, X, g + 15, Z, '#efe6d4'), paint(new THREE.ConeGeometry(7.4, 18, 4).rotateY(.785).translate(X, g + 41, Z), style === 'red' ? '#5c6f78' : '#3f7fa4')); }
    if (style === 'mud') { const X = x + 24, Z = z + 24, g = H(X, Z); parts.push(box(26, 14, 26, X, g + 6, Z, '#e4c08a'), ball(11, X, g + 13, Z, '#5fa6a0', 1, 1), cyl(2.6, 3.4, 46, 8, X + 18, g + 22, Z - 14, '#ecd0a0'), paint(new THREE.ConeGeometry(4, 9, 8).translate(X + 18, g + 49, Z - 14), '#5fa6a0')); }
    if (style === 'polar') { const g = H(x, z); parts.push(ball(13, x + 34, g + 10, z, '#f4f8fc', 1, 1), cyl(9, 10, 8, 10, x + 34, g + 3, z, '#8fa4b8'), cyl(.8, 1.2, 60, 5, x - 24, g + 30, z + 24, '#d8572f')); lamps.push(x - 24, g + 61, z + 24); }
  }
  const settle = (n, style, count, R, ok = () => true) => { for (let i = 0, k = 0; i < 900 && k < n; i++) { const x = N((r() - .5) * 108) * 40, z = N((r() - .5) * 108) * 40; if (Math.hypot(x, z) > 2150 || !dry(x, z, 90, 5) || !flat(x, z, 60, 14) || near(x, z, clear.map((c) => ({ ...c, r: c.r + 420 }))) || !ok(x, z)) continue; village(x, z, count, R, style); k++; } };

  // ---- cities: one plan per lot
  function city() {
    const S = L.lot, old = map.city === 'old', gulf = map.city === 'gulf', reach = old ? 2500 : 2816, n = N(reach / S), av = old ? [7, 7] : gulf ? [6, 6] : [5, 6], parks = new Set(), KEY = (i, j) => i * 4096 + j;
    const WALL = old ? ['#f0e2c6', '#e6cfa6', '#d9b48c', '#efe9dc', '#e3bfa0', '#d8c9b0', '#c9a58a'] : gulf ? ['#eef2f4', '#d6e2e8', '#b8d0dc', '#e8dcc6', '#9fc0d0', '#f6f6f2'] : ['#8f9bab', '#a8a49c', '#7f8fa6', '#b8aa98', '#6f7f94', '#c4c2bc', '#8c7f78', '#5f6f88'], ROOF = ['#b5533c', '#a3452f', '#c4684a', '#9a4a38', '#8a5a4a', '#5c6f78'];
    const big = old ? [[1, -9], [-14, 5], [15, 9], [-9, -19], [19, -14]] : [];
    for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
      const x = (i + .5) * S, z = (j + .5) * S, R = Math.hypot(x, z); if (R > reach || !dry(x, z, S * .48, 5.5)) continue; const g = H(x, z), rnd = L.rng(i * 977 + j * 13 + 40000);
      const road = i % av[0] === 0 || j % av[1] === 0, k = big.findIndex(([a, b]) => (i === a || i === a + 1) && (j === b || j === b + 1)); if (road && k < 0) continue;
      if (k >= 0) { parks.add(KEY(i, j)); continue; }
      if (old) {
        if (noise(x / 330 + 60, z / 330 + 20) > .3 || rnd() < .05) { parks.add(KEY(i, j)); continue; } const far = R > 1700; if (far && rnd() < .3) { parks.add(KEY(i, j)); continue; }
        const h = 13 + rnd() * 9 + 9 * L.smooth(1300, 200, R), turn = rnd() < .5, rh = 7 + rnd() * 3; const put = (dx, dz, w, d) => house(x + dx, z + dz, w, d, h + rnd() * 4 - 2, 0, WALL[N(rnd() * 7)], ROOF[N(rnd() * 6)], rh);
        if (far) put(rnd() * 20 - 10, rnd() * 20 - 10, turn ? 24 : 40, turn ? 40 : 24); else if (rnd() < .16) house(x, z, 58, 58, h + 8, 0, WALL[N(rnd() * 7)], null, 0); else if (turn) { put(-19, 0, 23, 62); put(19, 0, 23, 62); } else { put(0, -19, 62, 23); put(0, 19, 62, 23); }
        solid({ x, z, w: far ? 26 : 35, d: far ? 26 : 35, g, h: h + rh * .7, top: g + h + rh * .7 }); continue;
      }
      if (rnd() < (gulf ? .3 : .12)) { parks.add(KEY(i, j)); continue; }
      const down = Math.max(0, noise(x / 700 + 21, z / 700 + 4) + (gulf ? .12 : .2)) * 1.5, h = gulf ? 16 + rnd() * 26 + down * down * (140 + rnd() * 330) : 22 + rnd() * 40 + down * down * (130 + rnd() * 420), w = (gulf ? 17 : 15) + rnd() * 10, d = (gulf ? 17 : 15) + rnd() * 10, c = WALL[N(rnd() * WALL.length)];
      house(x, z, w * 2, d * 2, h > 150 ? h * .72 : h, 0, c, null, 0); if (h > 150) house(x, z, w * 1.35, d * 1.35, h, 0, c, null, 0); if (h > 230 && rnd() < .5) parts.push(cyl(.6, 1.6, 46, 5, x, g + h + 20, z, '#c8ccd4'));
      if (h > 170) lamps.push(x, g + h + (h > 230 ? 4 : 3), z); solid({ x, z, w, d, g, h, top: g + h });
    }
    big.forEach(([a, b], k) => {   // cathedral first, then smaller churches
      const x = (a + 1) * S, z = (b + 1) * S, g = H(x, z); if (g < 5) return; const s = k ? .55 : 1; house(x, z, 44 * s, 120 * s, 40 * s, 0, '#e9dfcb', '#5f7a74', 24 * s, true); house(x, z + 8 * s, 100 * s, 34 * s, 36 * s, 0, '#e9dfcb', '#5f7a74', 20 * s, true); clear.push({ x, z, r: 110 });
      for (const q of k ? [0] : [-1, 1]) { const X = x + q * 26 * s, Z = z + 64 * s; house(X, Z, 20 * s, 20 * s, 88 * s, 0, '#e2d6be', null, 0, true); parts.push(paint(new THREE.ConeGeometry(15 * s, 44 * s, 4).rotateY(.785).translate(X, g + 110 * s, Z), '#5f7a74')); lamps.push(X, g + 133 * s, Z); }
      if (!k) parts.push(ball(20, x, g + 68, z + 8, '#6f9088', 1.1, 1), cyl(18, 20, 22, 10, x, g + 56, z + 8, '#e9dfcb')); solid({ x, z, w: 40 * s, d: 72 * s, g, h: 70 * s, top: g + 70 * s });
    });
    if (gulf) for (const [sx, sz, h0] of [[-2, -7, 640], [9, 3, 430]]) { let bx = null, bd = 1e9; for (let i = -14; i < 14; i++) for (let j = -14; j < 14; j++) { const x = (i + .5) * S, z = (j + .5) * S, D = Math.hypot(i - sx, j - sz); if (dry(x, z, 40) && D < bd) { bd = D; bx = [x, z]; } } if (!bx) continue; const [x, z] = bx, g = H(x, z); for (let i = houses.length; i--;) if (Math.abs(houses[i].x - x) < 40 && Math.abs(houses[i].z - z) < 40) houses.splice(i, 1); [[60, .34], [46, .56], [33, .76], [20, .9], [9, 1]].forEach(([w, k]) => house(x, z, w, w, h0 * k, 0, '#c4dbe6', null, 0)); parts.push(cyl(.8, 3, 70, 6, x, g + h0 + 30, z, '#e8eef2')); lamps.push(x, g + h0 + 66, z); solid({ x, z, w: 28, d: 28, g, h: h0 * .8, top: g + h0 * .8 }); }
    for (let i = -n; i < n; i++) if (i % av[0] === 0) roads.push({ ax: 'z', c: (i + .5) * S, w: old ? 16 : 20 }); for (let j = -n; j < n; j++) if (j % av[1] === 0) roads.push({ ax: 'x', c: (j + .5) * S, w: old ? 16 : 20 }); roads.reach = reach;
    if (S === 80) { const GREEN = [L.col('#7fae52'), L.col('#6f9e4a')], PAVE = [L.col(gulf ? '#d8c8a8' : '#a8a08e'), L.col(gulf ? '#cfbf9e' : '#9c947f')]; out.tint = (x, h, z, ny) => { if (h < 7 || Math.hypot(x, z) > reach || ny < .8) return null; const i = N(x / S), j = N(z / S), k = (i + j) & 1; return parks.has(KEY(i, j)) ? GREEN[k] : PAVE[k]; }; }
    const inPark = (x, z) => parks.has(KEY(N(x / S), N(z / S))) || Math.hypot(x, z) > reach + 40; scatter(gulf ? 'palm' : 'round', gulf ? 800 : old ? 1700 : 700, (x, z, h) => h > 5 && h < 60 && inPark(x, z) && !near(x, z, clear), { tones: gulf ? null : ['#5f9a48', '#74a84e', '#4c8a48', '#8aa84e'] });
    if (!old) bridge();
  }
  // a suspension bridge over the widest stretch of water near the middle that has land on both sides
  function bridge() {
    let best = null; for (let z = -1500; z <= 1500; z += 60) { let a = null; for (let x = -2000; x <= 2000; x += 20) { const h = H(x, z); if (h > 6) { if (a !== null && x - a > 420 && x - a < 1300) { const s = Math.abs(z) + Math.abs((x + a) / 2) + Math.abs(x - a - 800); if (!best || s < best.s) best = { s, z, a: a - 60, b: x + 60 }; } a = x; } } } if (!best) return;
    const { z, a, b } = best, l = b - a, y = 46, red = '#c8543c', t1 = a + l * .24, t2 = a + l * .76, top = 150; parts.push(box(l, 5, 26, (a + b) / 2, y, z, '#6a6f7a')); for (const t of [t1, t2]) for (const s of [-1, 1]) parts.push(box(9, top + 30, 7, t, top / 2 - 15, z + s * 15, red)); for (const t of [t1, t2]) for (const h of [y + 40, top - 6]) parts.push(box(8, 7, 32, t, h, z, red));
    const cable = (x) => (x < t1 ? y + (top - y) * ((x - a) / (t1 - a)) ** 1.6 : x > t2 ? y + (top - y) * ((b - x) / (b - t2)) ** 1.6 : y + 8 + (top - y - 8) * ((x - (t1 + t2) / 2) / ((t2 - t1) / 2)) ** 2); const st = l / 44;
    for (let i = 0; i < 44; i++) for (const s of [-1, 1]) { const x0 = a + i * st, y0 = cable(x0), y1 = cable(x0 + st), g = new THREE.BoxGeometry(Math.hypot(st, y1 - y0) + 1, 2.2, 2.2).rotateZ(Math.atan2(y1 - y0, st)).translate(x0 + st / 2, (y0 + y1) / 2, z + s * 15); parts.push(paint(g, red)); if (y0 - y > 6) parts.push(box(.9, y0 - y, .9, x0, (y0 + y) / 2, z + s * 15, '#d88a78')); if (i % 3 === 0) lamps.push(x0, y + 8, z + s * 12); }
    for (const e of [a, b]) parts.push(box(46, y + 20, 24, e, y / 2 - 10, z, '#8a8790')); lamps.push(t1, top + 6, z, t2, top + 6, z);
    roads.deck = { ax: 'x', c: z, a, b, y: y + 3 };
  }

  // ---- farmland: fields between roads every 320 m
  function fields() {
    const B = 320, CROP = ['#dcb84e', '#86b54a', '#5f9640', '#94694a', '#ecd444', '#abc95e', '#c9a24a', '#73a644', '#e2c66a', '#7a5a44', '#9a86bc'].map((h) => L.col(h)), WOOD = L.col('#4c7a3c'), GRASS = L.col('#8ebc56');
    const part = (x, z) => { const i = N(x / B), j = N(z / B), u = x / B - i, v = z / B - j, k = N(hash(i, j) * 4); return [i, j, k === 0 ? (u < .5 ? 0 : 1) : k === 1 ? (v < .5 ? 0 : 1) : k === 2 ? (u < .5 ? 0 : 1) + (v < .5 ? 0 : 2) : N(v * 4), k]; };
    const wood = (x, z) => { const [i, j] = part(x, z); return noise((i + .5) * .55 + 80, (j + .5) * .55) > .2 || Math.hypot(x, z) > 3400 && hash(i + 9, j) > .4; }; out.wood = wood;
    settle(8, 'red', 24, 105, (x, z) => x % B === 0 && z % B === 0 && !wood(x + 40, z + 40)); if (clear.length < 5) settle(6, 'red', 24, 105);
    const homes = [...clear];   // before the turbines are added
    out.tint = (x, h, z, ny) => { if (h < 6 || ny < .7) return null; if (near(x, z, homes)) return GRASS; if (L.canyonDist(x, z) < 90) return GRASS; const [i, j, p] = part(x, z); return wood(x, z) ? WOOD : CROP[N(hash(i * 5 + p, j * 7 + p * 3) * CROP.length)]; };
    for (let i = -9; i <= 9; i++) { if (hash(i, 3) < .75) roads.push({ ax: 'x', c: i * B, w: 9 }); if (hash(i, 8) < .75) roads.push({ ax: 'z', c: i * B, w: 9 }); } roads.reach = 3000;
    scatter('round', 1900, (x, z, h) => h > 5 && wood(x, z) && !near(x, z, clear), { tones: ['#4c8a42', '#5f9a48', '#437a3e', '#74a04a'], span: 6400, size: 1.6 }); scatter('round', 900, (x, z, h) => h > 7 && !wood(x, z) && !near(x, z, clear), { tones: ['#5f9a48', '#6fa84e', '#87ac52'], snap: 160, size: .8 }); scatter('round', 260, (x, z, h) => h > 3 && L.canyonDist(x, z) < 90, { tones: ['#7aa860', '#8ab468'], size: .8 });
    turbines([[-1500, -900, 230, 40], [500, 700, 60, 240], [900, -1700, 210, 60]]);
  }
  function turbines(rows) {
    const spots = []; for (const [x, z, dx, dz] of rows) for (let i = 0; i < 6; i++) { const X = x + dx * i, Z = z + dz * i; if (dry(X, Z) && !near(X, Z, clear)) { spots.push([X, H(X, Z), Z, r() * 6]); clear.push({ x: X, z: Z, r: 40 }); } }
    out.later = (group) => { const tower = mergeGeometries([cyl(1.4, 3, 88, 8, 0, 44, 0, '#f4f6f8'), box(4, 4.4, 11, 0, 89, 1, '#e6eaee')]), blades = mergeGeometries([0, 1, 2].map((i) => paint(new THREE.BoxGeometry(3, 46, .8).translate(0, 24, 0).rotateZ(i * 2.094), '#ffffff'))); const a = new THREE.InstancedMesh(tower, lambert(), spots.length), b = new THREE.InstancedMesh(blades, lambert(), spots.length); a.frustumCulled = b.frustumCulled = false; spots.forEach(([x, y, z], i) => { a.setMatrixAt(i, at(x, y - 1, z, .5, 1)); if (night > .4) lamps.push(x, y + 93, z); });
      group.add(a, b); moving.push((t) => { spots.forEach(([x, y, z, k], i) => { Q.setFromEuler(E.set(0, .5, t * 1.5 + k, 'YXZ')); b.setMatrixAt(i, M.compose(P.set(x - 2.6, y + 88, z - 5.4), Q, ONE)); }); b.instanceMatrix.needsUpdate = true; }); };
  }

  function desert() {
    const PYR = [[650, -750, 140, 176], [960, -520, 100, 128], [420, -1010, 62, 80]]; for (const [x, z, w, h] of PYR) { const g = H(x, z) - 6; clear.push({ x, z, r: w * 1.5 }); solid({ x, z, w, d: w, g, h, top: g + h, taper: true }); for (let i = 0; i < 9; i++) { const a = 1 - i / 9, b = 1 - (i + 1) / 9; parts.push(paint(new THREE.CylinderGeometry(w * 1.414 * b + .01, w * 1.414 * a, h / 9, 4, 1, i < 8).rotateY(.785).translate(x, g + h * (i + .5) / 9, z), i === 8 ? '#f6e2b0' : i % 2 ? '#dcae6c' : '#e6bc7c')); } }
    settle(4, 'mud', 46, 120); const near0 = near; roads.push({ ax: 'x', c: 240, w: 13 }, { ax: 'z', c: -360, w: 13 }); roads.reach = 3400;
    const pumps = []; for (let i = 0; i < 26 && pumps.length < 16; i++) { const x = -1350 + (i % 6) * 130, z = 820 + N(i / 6) * 150; if (dry(x, z) && flat(x, z) && !near0(x, z, clear)) { pumps.push([x, H(x, z), z, r() * 6]); clear.push({ x, z, r: 30 }); } }
    const flares = [[-1420, 760], [-560, 1300]].map(([x, z]) => [x, H(x, z), z]); for (const [x, y, z] of flares) { parts.push(cyl(1.4, 2.6, 60, 6, x, y + 29, z, '#8f5a44')); clear.push({ x, z, r: 40 }); }
    out.later = (group) => { const base = mergeGeometries([box(9, 1.6, 22, 0, .8, 0, '#5a5f68'), box(1.6, 13, 1.6, -2, 6.5, 0, '#c8543c'), box(1.6, 13, 1.6, 2, 6.5, 0, '#c8543c'), box(5, 5, 5, 0, 3, 8, '#3f4a58')]), beam = mergeGeometries([box(2, 2, 24, 0, 0, 0, '#d8a23a'), box(2.6, 6, 3, 0, -1, -12, '#d8a23a'), box(4, 4, 3, 0, -1, 11, '#3f4a58')]), a = new THREE.InstancedMesh(base, lambert(), pumps.length), b = new THREE.InstancedMesh(beam, lambert(), pumps.length); a.frustumCulled = b.frustumCulled = false; pumps.forEach(([x, y, z], i) => a.setMatrixAt(i, at(x, y, z, 0, 1.5)));
      const fire = flares.map(([x, y, z]) => { const f = new THREE.Mesh(new THREE.ConeGeometry(4, 20, 6).translate(0, 9, 0), new THREE.MeshBasicMaterial({ color: '#ffb040', fog: false })); f.position.set(x, y + 58, z); group.add(f); return f; });
      group.add(a, b); moving.push((t) => { pumps.forEach(([x, y, z, k], i) => { Q.setFromEuler(E.set(Math.sin(t * 1.3 + k) * .32, 0, 0)); b.setMatrixAt(i, M.compose(P.set(x, y + 20, z), Q, C1)); }); b.instanceMatrix.needsUpdate = true; for (const f of fire) f.scale.set(1 + Math.sin(t * 17) * .15, 1 + Math.sin(t * 11 + f.position.x) * .3, 1 + Math.cos(t * 13) * .15); }); };
    scatter('palm', 420, (x, z, h) => h > 1 && h < 9 && noise(x / 620 + 44, z / 620 + 12) > .3); scatter('cactus', 320, (x, z, h) => h > 9 && !near(x, z, clear)); scatter('scrub', 420, (x, z, h) => h > 9 && !near(x, z, clear), { size: .7 });
  }
  const C1 = new THREE.Vector3(1.5, 1.5, 1.5);

  if (map.city) city(); else if (map.fields) fields(); else if (id === 'desert') desert();
  else if (map.canyon) { settle(3, 'mud', 22, 90); scatter('pine', 900, (x, z, h) => h > 5 && h < 40 && L.canyonDist(x, z) > 40 && L.canyonDist(x, z) < 190 && !near(x, z, clear)); scatter('scrub', 900, (x, z, h) => h > 34); scatter('cactus', 300, (x, z, h) => h > 20 && h < 120); scatter('spire', 34, (x, z, h) => h > 30 && L.canyonDist(x, z) > 260); }
  else if (map.wood) { settle(5, 'wood', 14, 90); scatter('round', 2300, (x, z, h) => h > 7 && h < 170 && !near(x, z, clear), { tones: ['#d8742c', '#e8a03a', '#c4502c', '#d8b83c', '#8a9a3e'], size: 1.75, grove: true }); scatter('pine', 900, (x, z, h) => h > 7 && h < 170 && !near(x, z, clear), { hex: '#3f6a4a', size: 1.7, grove: true }); }
  else if (map.snow) { settle(3, 'polar', 12, 70); scatter('pine', 900, (x, z, h) => h > 13 && h < 120 && !near(x, z, clear)); scatter('berg', 90, (x, z, h) => h < -6, { deep: true }); }
  else { settle(6, 'white', 20, 85); scatter('palm', 900, (x, z, h) => h > 5 && h < 17 && !near(x, z, clear)); scatter('round', 1000, (x, z, h) => h > 15 && !near(x, z, clear), { tones: ['#4c9a52', '#3f8a4a', '#6fae58'] }); }

  // ---------------------------------------------------------------- building the meshes
  function blocks(group) {
    if (!houses.length) return; const [A, B, D] = S.lamp.map((c) => new THREE.Vector3(...c)), tower = map.city && map.city !== 'old';
    const mat = new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { night: { value: night }, win: { value: tower ? new THREE.Vector2(4.2, 6) : new THREE.Vector2(4.6, 5) }, glass: { value: tower ? 1 : .35 } }]), L: { value: S.LIGHT }, A: { value: A }, B: { value: B }, D: { value: D } },
      vertexShader: `attribute vec4 tint; varying vec3 vP, vN, vO, vC, vW; varying float vR, vG;
        #include <fog_pars_vertex>
        void main(){ vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vO = normal; vN = normalize(mat3(instanceMatrix) * normal); vP = position * sc; vC = tint.rgb; vG = tint.a; vR = fract(sin(dot(instanceMatrix[3].xz, vec2(12.98,78.23)))*4375.5);
          vec4 w = instanceMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `varying vec3 vP, vN, vO, vC, vW; varying float vR, vG; uniform vec3 L, A, B, D; uniform vec2 win; uniform float night, glass;
        #include <fog_pars_fragment>
        float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*4375.85); }
        void main(){ vec3 n = normalize(vN); vec3 c = vC * (0.9 + 0.2*vR) * (A*max(dot(n, L), 0.0) + B*(0.5 + 0.5*n.y) + D*(0.7 - 0.3*n.y)) * (0.6 + 0.4*smoothstep(0.0, 34.0, vP.y));
          if (n.y < 0.5 && vG > 0.5) { float u = abs(vO.x) > 0.5 ? vP.z : vP.x; vec2 g = vec2(u, vP.y)/win + 50.0, id = floor(g), f = fract(g); float px = fwidth(g.x) + fwidth(g.y);
            float w = step(0.2, f.x)*step(f.x, 0.8)*step(0.25, f.y)*step(f.y, 0.78), far = smoothstep(0.35, 1.3, px); float on = step(1.0 - night*(0.24 + vR*0.26), h2(id + vR*17.0 + vO.xz*3.0));
            vec3 R = reflect(normalize(vW - cameraPosition), n); vec3 gl = saSkyBase(vec3(R.x, abs(R.y) + 0.04, R.z)) * (0.35 + 0.45*glass) + c*0.22;
            c = mix(c, gl, mix(w, 0.32, far) * mix(0.75, 0.95, glass)); vec3 lit = mix(vec3(1.0,0.62,0.26), vec3(0.45,0.72,1.0), step(0.8, h2(id.yy + vR))); c += lit * mix(w*on, 0.33*night*0.4, far) * 0.9; }
          gl_FragColor = vec4(c, 1.0);
          #include <fog_fragment>
          #include <colorspace_fragment>
        }` });
    const body = Array.from({ length: 9 }, () => []), roof = Array.from({ length: 9 }, () => []); for (const h of houses) { const s = sector(h.x, h.z); body[s].push(h); if (h.roof) roof[s].push(h); }
    for (const l of body) if (l.length) { const g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), t = new Float32Array(l.length * 4), im = new THREE.InstancedMesh(g, mat, l.length); g.deleteAttribute('uv'); l.forEach((h, i) => { im.setMatrixAt(i, at(h.x, h.g - 5, h.z, h.rot, h.w, h.h + 5, h.d)); t.set(h.c, i * 4); }); g.setAttribute('tint', new THREE.InstancedBufferAttribute(t, 4)); im.computeBoundingSphere(); group.add(im); }
    const rm = new THREE.MeshLambertMaterial({ flatShading: true }); for (const l of roof) if (l.length) { const im = new THREE.InstancedMesh(GABLE.clone(), rm, l.length); l.forEach((h, i) => { const long = h.d >= h.w; im.setMatrixAt(i, at(h.x, h.g + h.h - .1, h.z, h.rot + (long ? 0 : 1.571), (long ? h.w : h.d) + 1.6, h.rh, (long ? h.d : h.w) + 1.6)); im.setColorAt(i, C.set(h.roof)); }); im.computeBoundingSphere(); group.add(im); }
  }
  function plant(group) {
    const mat = lambert(); for (const { kind, count, ok, tones, snap, size = 1, hex, deep, grove, span = 6000 } of trees) {
      const g = TREES[kind](hex ? { ...map, tree: hex } : map), lists = Array.from({ length: 9 }, () => []), one = !tones && kind !== 'pine'; let got = 0, tries = 0;
      while (got < count && tries++ < count * 40) { let x = (r() - .5) * span, z = (r() - .5) * span; if (snap) { if (r() < .5) x = Math.round(x / snap) * snap + 9; else z = Math.round(z / snap) * snap + 9; } const h = H(x, z); if (!ok(x, z, h) || (grove && noise(x / 260 + 5, z / 260 + 70) < r() * .5 - .22) || (!deep && !flat(x, z))) continue; const s = (.7 + r() * .8) * size * (deep ? .6 + r() * .9 : 1); lists[sector(x, z)].push([at(x, (deep ? 0 : h) - 1, z, r() * 6.28, s, s * (.85 + r() * .4), s), tones ? of(tones) : null]); got++; }
      for (const l of lists) if (l.length) { const im = new THREE.InstancedMesh(g, mat, l.length); l.forEach(([m, c], i) => { im.setMatrixAt(i, m); if (c) im.setColorAt(i, C.set(c)); }); im.computeBoundingSphere(); group.add(im); }
    }
  }
  function lay(group) {
    if (!roads.length && !roads.deck) return; const pos = [], idx = [], runs = [], piers = [], R = roads.reach || 3000, STEP = 20;
    for (const { ax, c, w } of roads) { const p = (s, o) => (ax === 'x' ? [s, c + o] : [c + o, s]); const lim = Math.sqrt(Math.max(0, R * R - c * c)), pts = []; for (let s = -lim + (lim % STEP); s <= lim; s += STEP) { const h = Math.max(H(...p(s, 0)), H(...p(s, w / 2)), H(...p(s, -w / 2))); pts.push([s, h]); }
      let i = 0; while (i < pts.length) { while (i < pts.length && pts[i][1] < 5) i++; const run = []; while (i < pts.length) { if (pts[i][1] >= 5) run.push([pts[i][0], pts[i++][1] + .9]); else { let j = i; while (j < pts.length && pts[j][1] < 5) j++; if (j >= pts.length || (j - i) * STEP > 340) break; const y0 = run.at(-1)[1], y1 = pts[j][1] + .9, n = j - i + 1; for (let k = 1; k < n; k++) { const u = k / n, y = y0 + (y1 - y0) * u + Math.sin(u * 3.14) * Math.min(7, n); run.push([pts[i + k - 1][0], y]); if (k % 2 === 0) piers.push([...p(pts[i + k - 1][0], 0), y, ax, w]); } i = j; } }
        if (run.length * STEP < 160) continue; const o = pos.length / 3; for (const [s, y] of run) { const [x1, z1] = p(s, -w / 2), [x2, z2] = p(s, w / 2); pos.push(x1, y, z1, x2, y, z2); if (night > .3 && Math.round(s / STEP) % 4 === 0) lamps.push(x2, y + 8, z2); } for (let k = 0; k < run.length - 1; k++) { const q = o + k * 2; ax === 'x' ? idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2) : idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } if (run.length * STEP > 500) runs.push({ ax, c, w, run }); } }
    if (pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); group.add(mesh(g, new THREE.MeshLambertMaterial({ color: map.fields ? '#b8a888' : id === 'desert' ? '#6a6460' : '#5a5b66', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }))); }
    if (piers.length) { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: '#a8a090' }), piers.length); piers.forEach(([x, z, y, ax, w], i) => im.setMatrixAt(i, at(x, y / 2 - 8, z, 0, ax === 'x' ? 5 : w, y + 14, ax === 'x' ? w : 5))); im.frustumCulled = false; group.add(im); }
    if (roads.deck) runs.push({ ...roads.deck, w: 14, run: Array.from({ length: 20 }, (_, i) => [roads.deck.a + (roads.deck.b - roads.deck.a) * i / 19, roads.deck.y]), many: 14 });
    if (!runs.length) return; const cars = [], TONE = ['#e8e8ec', '#c8443c', '#3f6fa8', '#2f3440', '#d8a83a', '#8fa4b0']; for (let k = 0; k < 110; k++) { const l = k < 14 && roads.deck ? runs.at(-1) : of(runs); cars.push({ l, s: r(), v: (18 + r() * 16) * (r() < .5 ? 1 : -1), big: r() < .22 }); }
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshLambertMaterial({ emissive: '#ffd8a0', emissiveIntensity: night > .4 ? .7 : 0 }), cars.length); cars.forEach((c, i) => im.setColorAt(i, C.set(of(TONE)))); im.frustumCulled = false; group.add(im);
    moving.push((t) => { cars.forEach((c, i) => { const { run, ax, c: line, w } = c.l, a = run[0][0], len = run.at(-1)[0] - a, s = (((c.s * len + c.v * t) % len) + len) % len, f = s / len * (run.length - 1), k = Math.min(run.length - 2, N(f)), y = run[k][1] + (run[k + 1][1] - run[k][1]) * (f - k), o = line + Math.sign(c.v) * w * .24; const L1 = c.big ? 15 : 8, W1 = c.big ? 4.4 : 3.8, h = c.big ? 5 : 3; M.makeScale(ax === 'x' ? L1 : W1, h, ax === 'x' ? W1 : L1); M.setPosition(ax === 'x' ? a + s : o, y, ax === 'x' ? o : a + s); im.setMatrixAt(i, M); }); im.instanceMatrix.needsUpdate = true; });
  }
  function boats(group) {
    const l = []; for (let i = 0; i < 4000 && l.length < 26; i++) { const x = (r() - .5) * 4600, z = (r() - .5) * 4600; if ([[0, 0], [90, 0], [-90, 0], [0, 90], [0, -90]].every(([a, b]) => H(x + a, z + b) < -8)) l.push([x, z, r() * 6.28]); } if (!l.length) return;
    const g = mergeGeometries([paint(new THREE.ConeGeometry(3, 18, 4).rotateX(-Math.PI / 2).scale(1, .5, 1).translate(0, 1, 0), '#f4f0e8'), cyl(.3, .3, 22, 4, 0, 12, 0, '#a08060'), paint(new THREE.ConeGeometry(6, 18, 3).scale(.08, 1, 1).translate(0, 13, 3), '#ffffff')]), im = new THREE.InstancedMesh(g, lambert({ side: THREE.DoubleSide }), l.length); im.frustumCulled = false; group.add(im);
    moving.push((t) => { l.forEach(([x, z, k], i) => { const a = k + t * .02; Q.setFromEuler(E.set(Math.sin(t * .9 + k) * .04, a, Math.sin(t * 1.1 + k) * .09, 'YXZ')); im.setMatrixAt(i, M.compose(P.set(x + Math.cos(a) * 60, 0, z - Math.sin(a) * 60), Q, C1)); }); im.instanceMatrix.needsUpdate = true; });
  }
  function shine(group) {   // street lamps and warning lights after dark
    if (night < .3 || !lamps.length) return; const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), q = x.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(.25, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 32, 32);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), color: '#ffb45e', size: 26, transparent: true, opacity: Math.min(1, night * .9), blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); p.frustumCulled = false; p.renderOrder = 3; group.add(p);
  }
  function weather(group) {
    if (!S.wet) return; const n = map.snow ? 1500 : 900, a = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const p = [r(), r(), r()]; a.set(p, i * 6); a.set(p, i * 6 + 3); e[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('end', new THREE.BufferAttribute(e, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, fall: { value: map.snow ? new THREE.Vector3(14, -22, 6) : new THREE.Vector3(20, -170, 10) }, len: { value: map.snow ? .03 : .05 }, a: { value: map.snow ? .8 : .34 } }, vertexShader: `attribute float end; uniform float t, len; uniform vec3 fall; varying float vA; void main(){ vec3 B = vec3(150.0, 110.0, 150.0); vec3 p = mod(position*B + fall*t - cameraPosition, B) - B*0.5; vA = smoothstep(75.0, 30.0, length(p)) * smoothstep(3.0, 14.0, length(p)); p -= fall * len * end; gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + p, 1.0); }`, fragmentShader: `uniform float a; varying float vA; void main(){ gl_FragColor = vec4(0.82, 0.88, 0.94, vA * a); }` });
    const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 6; group.add(l); let next = 5, boom = 0, bolt = null;
    moving.push((t, dt) => { m.uniforms.t.value = t; if (map.snow) return; out.flash = Math.max(0, out.flash - dt * 3.2); if (bolt && out.flash < .45) { group.remove(bolt); bolt.geometry.dispose(); bolt.material.dispose(); bolt = null; } if (boom > 0 && (boom -= dt) <= 0) out.thunder = (out.thunder || 0) + 1; if ((next -= dt) > 0) return; next = 6 + Math.random() * 9; out.flash = 1; boom = .8 + Math.random() * 1.2;
      const an = Math.random() * 6.28, pts = []; let x = Math.cos(an) * 3000, z = Math.sin(an) * 3000; for (let y = 760; y > 0; y -= 60) { const x2 = x + (Math.random() - .5) * 90, z2 = z + (Math.random() - .5) * 90, w = 3 + y * .006; pts.push(x - w, y, z, x + w, y, z, x2, y - 60, z2, x, y, z - w, x, y, z + w, x2, y - 60, z2); x = x2; z = z2; } const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); bolt = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: '#f0f4ff', side: THREE.DoubleSide, fog: false })); bolt.frustumCulled = false; group.add(bolt); });
  }
  out.taken = (x, z) => near(x, z, clear);
  out.build = (group) => { lay(group); if (houses.length || solids.size) blocks(group); plant(group); if (parts.length) { const m = mesh(mergeGeometries(parts)); m.frustumCulled = false; group.add(m); } out.later?.(group); if (map.sea) boats(group); shine(group); weather(group); if (solids.size) L.setLots(solids); };
  out.update = (t, dt) => { for (const f of moving) f(t, dt); };
  return out;
}
