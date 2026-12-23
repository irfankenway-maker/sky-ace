// The paint shop. Every flyable jet wears five colours, a camouflage pattern and a finish, and all of it can change while you watch:
// the airframe's vertices only say which kind of paint goes where, and the shader mixes the rest. One draw call, one small texture.
import * as THREE from 'three';

// Factory colours: [body, accent, trim]
export const PAINT = {
  f16: ['#c9ced6', '#f26b2e', '#8b93a3'], f18: ['#b4bdc9', '#f26b2e', '#76808f'], a10: ['#8f9684', '#f26b2e', '#5f665a'], f14: ['#d6d5cf', '#f26b2e', '#7d8494'], su35: ['#8fb3cf', '#f26b2e', '#4a6f94'], f22: ['#8c95a8', '#f26b2e', '#6a7288'], f35: ['#939aa3', '#f26b2e', '#6b737e'],
  f15: ['#b9c2ce', '#c92a3a', '#3c4963'], su37: ['#5b6372', '#f6b41e', '#343946'],   // the two aces' jets: silver with red chevrons, slate with amber bands
  rook: ['#9aa5b8', '#e8c14a', '#4e5870'], juno: ['#dcd6d8', '#d8447e', '#8a7486'], brick: ['#a89f8c', '#4fae8a', '#6a6455'],
  mig21: ['#b9b4a4', '#c8322c', '#6f6a60'], mig29: ['#6f7f78', '#c8322c', '#4a5752'], su27: ['#7f9cc0', '#c8322c', '#3f5a80'], mig31: ['#8d939b', '#c8322c', '#4b525c'], su57: ['#17161f', '#f4f1ea', '#2a2836'], tu95: ['#c4c6cc', '#c8322c', '#565a68'],
};
export const PARTS = ['Main', 'Second', 'Third', 'Accent', 'Trim'];
export const FINISH = { matte: ['Matt', 8, '#2a2830', 0], satin: ['Satin', 40, '#7a4a38', 0], metal: ['Metal', 90, '#fff0dc', .62] };   // name, shininess, highlight, how much sky it mirrors
// Patterns drawn from the ways real aircraft have been painted. `cols` = how many of the camouflage colours it uses.
export const PATTERNS = {
  plain: { name: 'Plain', cols: 1 }, patches: { name: 'Patches', cols: 3 }, waves: { name: 'Waves', cols: 3 }, splinter: { name: 'Splinter', cols: 3 }, digital: { name: 'Digital', cols: 3 }, tiger: { name: 'Tiger', cols: 2 },
  mottle: { name: 'Mottle', cols: 3 }, lozenge: { name: 'Lozenge', cols: 3 }, dazzle: { name: 'Dazzle', cols: 3 }, belly: { name: 'Two-tone', cols: 2, mode: 1 }, fade: { name: 'Fade', cols: 2, mode: 2 },
};
// Ready-made schemes: pattern, finish, [main, second, third, accent, trim]
export const SCHEMES = {
  woodland: { name: 'Pine forest', p: 'patches', f: 'matte', c: ['#4d5a3c', '#2f3a2c', '#7c7350', '#d9cfa8', '#262b24'] },
  desert: { name: 'Dry river', p: 'waves', f: 'matte', c: ['#d8bd8c', '#a06a42', '#b9bd8e', '#7a3f28', '#8a6a48'] },
  arctic: { name: 'Pack ice', p: 'splinter', f: 'satin', c: ['#eef2f5', '#b3c3d0', '#5d7287', '#e8453a', '#3b4a5a'] },
  heath: { name: 'Northern heath', p: 'splinter', f: 'matte', c: ['#54683f', '#26302a', '#b59a68', '#efe3bd', '#1f2622'] },
  ghost: { name: 'Morning fog', p: 'patches', f: 'matte', c: ['#aab3bc', '#8f99a4', '#c3cad0', '#76808b', '#7f8994'] },
  sea: { name: 'Deep water', p: 'waves', f: 'satin', c: ['#3f7894', '#1f4460', '#8fbccb', '#f2d25a', '#16304a'] },
  static: { name: 'Night static', p: 'digital', f: 'matte', c: ['#39445c', '#1c2334', '#66738f', '#58e0d0', '#12172a'] },
  tundra: { name: 'Snow melt', p: 'mottle', f: 'matte', c: ['#e9ebe6', '#6e7a5f', '#a9ab98', '#3a4234', '#4d5644'] },
  tiger: { name: 'Bengal', p: 'tiger', f: 'satin', c: ['#f28a1e', '#1a1512', '#ffd88a', '#fff2dc', '#1a1512'] },
  dazzle: { name: 'Harbour dazzle', p: 'dazzle', f: 'satin', c: ['#f4f1e8', '#1d2330', '#4d86a8', '#e8453a', '#1d2330'] },
  quilt: { name: 'Patchwork', p: 'lozenge', f: 'satin', c: ['#5a7a9c', '#c98a6a', '#5d8a64', '#f3e2a8', '#4a4668'] },
  ember: { name: 'Hot metal', p: 'fade', f: 'metal', c: ['#e23a24', '#ffb42e', '#ffffff', '#fff3e2', '#2a1a20'] },
  reef: { name: 'Coral reef', p: 'waves', f: 'satin', c: ['#19b5a8', '#ff6f61', '#ffe08a', '#fff6e6', '#0f5f6a'] },
  gala: { name: 'Gold leaf', p: 'belly', f: 'metal', c: ['#e0b040', '#f6f0e0', '#ffffff', '#5a1f2a', '#3a2418'] },
};
export const SWATCHES = ['#f6f3ec', '#c9ced6', '#939aa3', '#5b6372', '#343946', '#15161e', '#8f9684', '#54683f', '#2f3a2c', '#7c7350',
  '#d8bd8c', '#b59a68', '#a06a42', '#5e3a28', '#8fb3cf', '#3f7894', '#1f4460', '#1f3fae', '#2f86ff', '#58e0d0',
  '#19b5a8', '#2fae5a', '#a6dc3a', '#ffe14a', '#f6b41e', '#f26b2e', '#e23a24', '#8f1f2c', '#ff6f9c', '#d63cc0', '#7a4fd0', '#5a1f4a'];

const mixHex = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();
export const factory = (id) => { const [C, S, D] = PAINT[id]; return { p: 'plain', f: 'satin', c: [C, D, mixHex(C, '#ffffff', .4), S, D] }; };
const HEX = /^#[0-9a-f]{6}$/i;
export function clean(id, x) {   // a saved paint from an older or damaged save still gives a jet that can fly
  const d = factory(id); if (!x || typeof x !== 'object') return d; return { p: PATTERNS[x.p] ? x.p : d.p, f: FINISH[x.f] ? x.f : d.f, c: d.c.map((h, i) => (HEX.test(x.c?.[i]) ? x.c[i] : h)) };
}
export const same = (a, b) => a.p === b.p && a.f === b.f && a.c.every((h, i) => h.toLowerCase() === b.c[i].toLowerCase());

// ---- pattern pictures: red = where the second colour goes, green = the third. They tile, and they are drawn once, when first needed.
const N = 512, TAU = Math.PI * 2, pics = {}, texs = {};
const rnd = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const wrap = (x, draw) => { for (const a of [-N, 0, N]) for (const b of [-N, 0, N]) { x.save(); x.translate(a, b); draw(); x.restore(); } };
function field(seed, fx, fy, oct = 2) {   // smooth random hills that meet at the edges
  const r = rnd(seed), G = []; for (let o = 0; o < oct; o++) { const w = fx << o, h = fy << o, g = new Float32Array(w * h); for (let i = 0; i < g.length; i++) g[i] = r(); G.push([w, h, g, .5 ** o * (o ? .7 : 1)]); }
  const s = (t) => t * t * (3 - 2 * t); return (u, v) => { let a = 0, n = 0; for (const [w, h, g, k] of G) { const X = u * w, Y = v * h, x0 = Math.floor(X), y0 = Math.floor(Y), tx = s(X - x0), ty = s(Y - y0), at = (i, j) => g[((j % h) + h) % h * w + ((i % w) + w) % w]; a += k * ((at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty); n += k; } return a / n; };
}
// The part of a field above its own (1 - share) level, so every pattern covers about as much of a jet as planned.
const above = (F, share) => { const v = []; for (let j = 0; j < 48; j++) for (let i = 0; i < 48; i++) v.push(F(i / 48, j / 48)); v.sort((p, q) => p - q); const k = v[(v.length * (1 - share)) | 0]; return (u, w) => F(u, w) - k; };
const hills = (x, A, B, a, b, soft = 9, warp) => { A = above(A, a); B = above(B, b); const im = x.createImageData(N, N), d = im.data, c = (v) => Math.max(0, Math.min(255, 127.5 + v * soft * 128)); for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i += 4) { let u = k / N, v = j / N; if (warp) v += (warp(u, v) - .5) * .16; d[i] = c(A(u, v)); d[i + 1] = c(B(u, v)); d[i + 3] = 255; } x.putImageData(im, 0, 0); };
const DRAW = {
  patches: (x) => hills(x, field(7, 7, 6), field(91, 6, 6), .4, .24),
  waves: (x) => hills(x, field(2323, 3, 11), field(5791, 3, 10), .38, .24, 8, field(511, 5, 3)),
  mottle: (x) => hills(x, field(311, 16, 16, 1), field(77, 14, 14, 1), .3, .2, 5),
  digital: (x) => { const A = above(field(4177, 7, 7), .4), B = above(field(1319, 7, 7), .24), n = 64, s = N / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i + .5) / n, v = (j + .5) / n, a = A(u, v) + (Math.sin(i * 12.9 + j * 78.2) * 43758.5 % 1) * .03, b = B(u, v) + (Math.sin(i * 39.3 + j * 11.1) * 24634.6 % 1) * .035; const r = a > 0, g = b > 0; if (r || g) { x.fillStyle = `rgb(${r ? 255 : 0},${g ? 255 : 0},0)`; x.fillRect(i * s, j * s, s + .5, s + .5); } } },
  splinter: (x) => { const r = rnd(4242), P = Array.from({ length: 26 }, (_, i) => [((i % 5) + .15 + r() * .7) * N / 5, (((i / 5) | 0) + .15 + r() * .7) * N / 5, r() * TAU]); x.globalCompositeOperation = 'lighten'; P.forEach(([a, b, t], i) => { const w = N * (.1 + r() * .08), h = N * (.05 + r() * .06), k = .4 + r() * .6, pts = [[-w, -h * k], [w * .3, -h], [w, h * .2], [w * .1, h], [-w * .7, h * .5]]; x.fillStyle = i % 5 < 3 ? '#f00' : '#0f0'; wrap(x, () => { x.translate(a, b); x.rotate(t); x.beginPath(); pts.forEach((q) => x.lineTo(...q)); x.fill(); }); }); },
  tiger: (x) => { const r = rnd(99); for (let i = 0; i < 9; i++) for (const s of [0, 1]) { const y = (i + (s ? .5 : 0) + r() * .3) * N / 9, L = N * (.3 + r() * .16), h = N * (.014 + r() * .012), c = (r() - .5) * 60, k = 26 + r() * 26; x.fillStyle = '#f00'; wrap(x, () => { x.translate(s * N / 2, y); x.beginPath(); x.moveTo(0, -h * .4); x.bezierCurveTo(L * .3, -h * 2 + k * .5, L * .55, -h * 2.4 - k * .2, L, c); x.bezierCurveTo(L * .55, h * 2.4 - k * .1, L * .3, h * 2.4 + k * .5, 0, h * 1.6); x.fill(); if (i % 3 === 0) { x.beginPath(); x.moveTo(L * .42, 0); x.quadraticCurveTo(L * .6, 26, L * .82, 34); x.quadraticCurveTo(L * .55, 38, L * .36, 8); x.fill(); } }); } },
  lozenge: (x) => { const n = 12, s = N / n, h = s * .5, R = rnd(17), kind = Array.from({ length: n * 2 * n }, () => (R() * 3) | 0); for (let j = 0; j < n * 2; j++) for (let i = 0; i < n; i++) { const k = kind[j * n + i]; if (!k) continue; x.fillStyle = k === 1 ? '#f00' : '#0f0'; wrap(x, () => { x.translate((i + (j % 2 ? .5 : 0)) * s, j * h); x.beginPath(); x.moveTo(0, -h); x.lineTo(s / 2, 0); x.lineTo(0, h); x.lineTo(-s / 2, 0); x.fill(); }); } },
  dazzle: (x) => { const r = rnd(2718), bar = (cx, cy, a, w, L, n, col) => { x.fillStyle = col; wrap(x, () => { x.translate(cx, cy); x.rotate(a); for (let i = 0; i < n; i++) { const y = (i - n / 2) * w * 2; x.beginPath(); x.moveTo(-L, y); x.lineTo(L * .8, y + w * .35); x.lineTo(L, y + w * 1.05); x.lineTo(-L * .9, y + w * .9); x.fill(); } }); }; x.globalCompositeOperation = 'lighten'; for (let i = 0; i < 9; i++) bar(((i % 3) + .5 + r() * .2) * N / 3, (((i / 3) | 0) + .5 + r() * .2) * N / 3, [.6, -.7, 1.45, -.2, 2.3][i % 5], N * (.024 + r() * .014), N * .17, 4 + i % 2, i % 4 === 2 ? '#0f0' : '#f00'); },
};
export function picture(id) {   // the canvas behind a pattern
  if (pics[id]) return pics[id]; const c = document.createElement('canvas'); c.width = c.height = DRAW[id] ? N : 4; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, N, N); DRAW[id]?.(x); return (pics[id] = c);
}
const texture = (id) => { const k = DRAW[id] ? id : 'plain'; if (!texs[k]) { const t = texs[k] = new THREE.CanvasTexture(picture(k)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; } return texs[k]; };

// ---- the material
const KEY = ['#ff0001', '#ff0002', '#ff0003'], SLOT = [1, 4, 5].map((s, i) => [new THREE.Color(KEY[i]), s]);
export const MARK = KEY;   // build an airframe in these three "colours", and tag() turns them into paint slots
export function tag(g, dx = 0, dy = 0, dz = 0) {
  const c = g.attributes.color, p = g.attributes.position, n = c.count, a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { let s = 0; if (c.getX(i) === 1 && c.getY(i) === 0) for (const [k, v] of SLOT) if (Math.abs(c.getZ(i) - k.b) < 1e-5) s = v; a.set([p.getX(i) + dx, p.getY(i) + dy, p.getZ(i) + dz, s], i * 4); if (s) c.setXYZ(i, 1, 1, 1); }
  g.setAttribute('paint', new THREE.BufferAttribute(a, 4)); return g;
}
const U = {}, mats = {};
const uniforms = (id) => (U[id] ||= { pCol: { value: Array.from({ length: 5 }, () => new THREE.Color()) }, pMap: { value: null }, pMode: { value: 0 }, pSky: { value: 0 }, qCol: { value: Array.from({ length: 5 }, () => new THREE.Color()) }, qMap: { value: null }, qMode: { value: 0 }, pEdge: { value: 99 } });
export function painted(id, mat) {
  const u = uniforms(id); (mats[id] ||= []).push(mat); mat.customProgramCacheKey = () => 'paint';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec4 paint; varying vec4 vPt; varying float vUpN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPt = paint; vUpN = normal.y;');
    s.fragmentShader = `uniform vec3 pCol[5]; uniform vec3 qCol[5]; uniform sampler2D pMap; uniform sampler2D qMap; uniform int pMode; uniform int qMode; uniform float pSky; uniform float pEdge; varying vec4 vPt; varying float vUpN;
      vec3 coat(vec3 c0, vec3 c1, vec3 c2, vec3 c3, vec3 c4, vec2 t, int mode) {
        if (vPt.w > 4.5) return c4; if (vPt.w > 3.5) return c3;
        if (mode == 1) return mix(c1, c0, smoothstep(-.3, -.22, gl_FrontFacing ? vUpN : -vUpN)); if (mode == 2) return mix(c0, c1, smoothstep(-7.0, 7.5, vPt.z + abs(vPt.x) * .35));
        return mix(mix(c0, c1, t.x), c2, t.y);
      }
      vec2 cut(vec2 t) { vec2 w = clamp(fwidth(t) * .7, .02, .5); return smoothstep(.5 - w, .5 + w, t); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 pUv = vec2(vPt.x + (vPt.x < 0.0 ? 1.0 : -1.0) * (vPt.y - .6), vPt.z) / 24.0, pT = cut(texture2D(pMap, pUv).rg), qT = cut(texture2D(qMap, pUv).rg);
        if (vPt.w > .5) {
          float d = vPt.z - pEdge + sin(vPt.x * 3.1 + vPt.y * 2.3) * .35;
          diffuseColor.rgb = d < 0.0 ? coat(pCol[0], pCol[1], pCol[2], pCol[3], pCol[4], pT, pMode) : coat(qCol[0], qCol[1], qCol[2], qCol[3], qCol[4], qT, qMode);
          if (d < 0.0 && d > -1.1) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, .97, .9), .75 * (1.0 + d / 1.1));   // the wet edge of the spray
        }`)
      .replace('#include <opaque_fragment>', `
        #if NUM_HEMI_LIGHTS > 0
        if (pSky > 0.0 && vPt.w > .5) { vec3 pR = reflect(-normalize(vViewPosition), normal), pU = hemisphereLights[0].direction; float pH = dot(pR, pU); vec3 pE = mix(hemisphereLights[0].groundColor * .5, hemisphereLights[0].skyColor, smoothstep(-.12, .2, pH)) * (.55 + .75 * smoothstep(.0, .06, pH) * (1.0 - smoothstep(.06, .5, pH))); outgoingLight = mix(outgoingLight, pE * diffuseColor.rgb * .5 + outgoingLight * .35, pSky); }
        #endif
        #include <opaque_fragment>`);
  };
  apply(id, last[id] || factory(id)); return mat;
}
const last = {}, wet = {};
// Takes effect on the next frame, on the jet outside and on the wings seen from its seat. spray = the new coat runs from nose to tail.
export function apply(id, x, spray) {
  const u = uniforms(id), F = FINISH[x.f]; if (!last[id]) spray = false; last[id] = x;
  if (spray) { u.pCol.value.forEach((c, i) => u.qCol.value[i].copy(c)); u.qMap.value = u.pMap.value; u.qMode.value = u.pMode.value; u.pEdge.value = -13; wet[id] = true; }
  x.c.forEach((h, i) => u.pCol.value[i].set(h)); u.pMap.value = texture(x.p); u.pMode.value = PATTERNS[x.p].mode || 0; u.pSky.value = F[3]; u.qMap.value ||= u.pMap.value; for (const m of mats[id] || []) { m.shininess = F[1]; m.specular.set(F[2]); }
}
export function dry(dt) { for (const id in wet) { const e = U[id].pEdge; if ((e.value += dt * 46) > 14) { e.value = 99; delete wet[id]; } } }

// ---- small pictures for the buttons: a jet from above, wearing the paint
const OUT = [[0, -48], [4, -34], [7, -20], [11, -12], [40, 14], [40, 22], [13, 20], [11, 30], [23, 41], [23, 46], [7, 43], [0, 45]], rgbOf = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function thumb(cv, x) {
  const w = cv.width, h = cv.height, g = cv.getContext('2d'), im = g.createImageData(w, h), d = im.data, c = x.c.map(rgbOf), P = PATTERNS[x.p], src = DRAW[x.p] ? picture(x.p).getContext('2d').getImageData(0, 0, N, N).data : null, k = N * .92 / 24 * 20 / h;
  for (let j = 0, i = 0; j < h; j++) for (let q = 0; q < w; q++, i += 4) { let o = c[0]; const X = q - w / 2, Y = j - h / 2; if (P.mode === 1) o = Math.abs(X) + Math.abs(Y) * .1 < h * .13 || Y > h * .18 ? c[0] : c[1]; else if (P.mode === 2) { const t = Math.max(0, Math.min(1, j / h * 1.15 - .1)); o = c[0].map((v, m) => v + (c[1][m] - v) * t); } else if (src) { const m = ((((Y * k) | 0) + N * 4) % N * N + (((X * k) | 0) + N * 4) % N) * 4; if (src[m + 1] > 127) o = c[2]; else if (src[m] > 127) o = c[1]; } d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); const s = h / 100; g.setTransform(s, 0, 0, s, w / 2, h / 2); const path = () => { g.beginPath(); OUT.forEach(([a, b]) => g.lineTo(a, b)); [...OUT].reverse().forEach(([a, b]) => g.lineTo(-a, b)); g.closePath(); };
  g.fillStyle = x.c[4]; g.beginPath(); g.moveTo(0, -48); g.lineTo(4, -34); g.lineTo(-4, -34); g.fill(); g.fillStyle = x.c[3]; for (const m of [1, -1]) { g.beginPath(); g.moveTo(m * 34, 8.5); g.lineTo(m * 40, 14); g.lineTo(m * 40, 22); g.lineTo(m * 34, 21.5); g.fill(); g.fillRect(m * 9 - 1.4, 26, 2.8, 15); }
  g.fillStyle = '#1b2a4a'; g.beginPath(); g.ellipse(0, -21, 3, 8, 0, 0, TAU); g.fill(); g.globalCompositeOperation = 'destination-in'; path(); g.fill(); g.globalCompositeOperation = 'source-over'; g.lineWidth = 2.5; g.strokeStyle = '#120c22b0'; path(); g.stroke(); return cv;
}
