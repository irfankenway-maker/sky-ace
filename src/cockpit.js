// The view from the pilot's seat. Each jet has its own cockpit, laid out like the real one: which displays and dials it has, where they sit,
// a centre stick or a side stick, and an open bubble or a canopy bow. Metres, with the pilot's eye at the origin and forward along -Z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { colorize, loft, both, makeJet } from './models.js';

const MARK = '#ffe14d';   // the target you are aiming at, as on the main display
const TAU = Math.PI * 2, INK = '#101218', SW = '#c9ced6', clamp = (x, a, b) => Math.max(a, Math.min(b, x)), damp = (x, t, k, dt) => x + (t - x) * (1 - Math.exp(-k * dt));
const m4 = new THREE.Matrix4(), e0 = new THREE.Euler(), q0 = new THREE.Quaternion(), v0 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
const FONT = (s, w = 700) => `${w} ${s}px "Saira Extra Condensed",sans-serif`;

// scr = a display [page, x, y, width, height]. dial = a round gauge [kind, x, y, radius]. adi = the attitude ball. pad = a keypad [x, y, w, h, columns, rows].
// Panel positions run from the top centre of the panel. mono = one-colour green displays. eye = where the pilot sits on the airframe.
const COCKPITS = {
  // F-16C: no frame in front at all, two displays either side of the flight instruments, side stick on the right, a wide head-up display
  f16: { eye: [-4.2, 1.62], pt: 0.33, W: .39, sill: -.27, wall: '#6a717c', panel: '#4c525c', side: true, hud: [.17, .135], ped: .24, scr: [['radar', -.232, -.165, .15, .15], ['stores', .232, -.165, .15, .15], ['rwr', -.155, -.045, .062, .062], ['ufc', .15, -.04, .085, .042]], pads: [[0, -.035, .15, .062, 5, 3]],
    dials: [['ias', -.092, -.135, .036], ['alt', .092, -.135, .036], ['hsi', 0, -.262, .05], ['aoa', -.09, -.215, .027], ['vvi', .09, -.215, .027], ['oil', .352, -.055, .026], ['noz', .352, -.115, .026], ['rpm', .352, -.175, .026], ['ftit', .352, -.235, .026], ['fuel', .3, -.305, .034], ['g', -.352, -.1, .026], ['clock', -.352, -.17, .024]], adi: [0, -.145, .05] },
  // F/A-18E: three displays, a touch panel under the head-up display and the engine display low on the left
  f18: { eye: [-4.9, 1.55], pt: 0.17, W: .4, sill: -.24, wall: '#5a616b', panel: '#3b4048', bow: 1, hud: [.14, .14], ped: .22, scr: [['stores', -.205, -.13, .165, .165], ['radar', .205, -.13, .165, .165], ['ufc', 0, -.07, .125, .095], ['map', 0, -.265, .175, .175], ['engine', -.2, -.292, .115, .1], ['rwr', .335, -.3, .062, .062]], pads: [[0, -.15, .12, .022, 6, 1]],
    dials: [['ias', .17, -.335, .027], ['alt', .235, -.335, .027], ['vvi', .235, -.265, .025], ['g', -.335, -.06, .024], ['clock', -.335, -.12, .024]], adi: [.17, -.265, .03] },
  // A-10C: grey, busy and square, with two rows of engine gauges and a framed windscreen
  a10: { eye: [-5.3, 1.75], pt: 0.34, W: .43, sill: -.25, wall: '#6d746c', panel: '#51574f', bow: 1.2, posts: true, hud: [.14, .13], ped: .3, mono: false, scr: [['map', -.31, -.17, .145, .145], ['stores', .335, -.17, .14, .14], ['rwr', -.31, -.05, .062, .062]], pads: [[0, -.035, .16, .055, 6, 2]],
    dials: [['ias', -.1, -.13, .036], ['alt', .1, -.13, .036], ['aoa', -.1, -.215, .03], ['vvi', .1, -.215, .03], ['hsi', 0, -.262, .052], ['g', -.175, -.13, .026], ['clock', -.175, -.215, .026], ['ftit', .172, -.075, .022], ['ftit', .222, -.075, .022], ['rpm', .172, -.127, .022], ['rpm', .222, -.127, .022], ['oil', .172, -.179, .022], ['oil', .222, -.179, .022], ['noz', .172, -.231, .022], ['noz', .222, -.231, .022], ['ff', .172, -.283, .022], ['ff', .222, -.283, .022], ['fuel', .32, -.3, .036]], adi: [0, -.145, .05] },
  // F-14D: two displays stacked in the middle, engine tapes at the left knee, a flat windscreen between two posts
  f14: { eye: [-6, 1.72], pt: 0.186, W: .41, sill: -.24, wall: '#5c6167', panel: '#3a3d42', bow: 1, posts: true, hud: [.15, .13], ped: .24, mono: true, scr: [['att', 0, -.1, .165, .155], ['map', 0, -.275, .165, .165], ['radar', .2, -.14, .15, .15], ['tapes', -.2, -.25, .1, .15], ['rwr', .335, -.07, .075, .075]], pads: [[0, -.012, .16, .018, 6, 1]],
    dials: [['alt', -.13, -.065, .036], ['ias', -.21, -.065, .036], ['vvi', -.29, -.07, .028], ['sweep', -.31, -.14, .03], ['aoa', -.13, -.14, .025], ['fuel', .335, -.165, .034], ['hsi', .2, -.27, .04], ['clock', .335, -.25, .025], ['g', -.31, -.215, .026]], adi: [.285, -.31, .03] },
  // F-15C: a small green radar scope top left, weapons display under it, round threat scope top right over two columns of engine gauges
  f15: { eye: [-6.1, 1.78], pt: 0.34, W: .43, sill: -.25, wall: '#7a818a', panel: '#565c64', bow: 1.3, hud: [.15, .15], twin: true, ped: .26, scr: [['radar', -.275, -.095, .14, .14, 1], ['stores', -.275, -.262, .135, .135], ['rwr', .262, -.075, .1, .1, 1]], pads: [[0, -.035, .19, .058, 6, 3]],
    dials: [['ias', -.115, -.115, .038], ['alt', .115, -.115, .038], ['aoa', -.115, -.198, .031], ['vvi', .115, -.198, .031], ['g', -.115, -.272, .027], ['clock', .115, -.272, .027], ['hsi', 0, -.272, .054], ['rpm', .2, -.165, .024], ['rpm', .256, -.165, .024], ['ftit', .2, -.22, .024], ['ftit', .256, -.22, .024], ['ff', .2, -.275, .024], ['ff', .256, -.275, .024], ['noz', .2, -.33, .024], ['noz', .256, -.33, .024], ['fuel', .345, -.17, .036], ['hyd', .345, -.255, .026], ['oil', .345, -.32, .026]], adi: [0, -.145, .056] },
  // Su-35S: two very large displays side by side, a small standby display between the knees, a centre stick
  su35: { clean: 1, eye: [-6.1, 1.75], pt: 0.28, W: .43, sill: -.25, wall: '#59636b', panel: '#33383f', bow: 1.1, hud: [.19, .15], ped: .26, irst: true, scr: [['map', -.165, -.155, .31, .235], ['engine', .165, -.155, .31, .235], ['att', 0, -.335, .1, .085]], pads: [[0, -.018, .22, .028, 8, 1], [-.36, -.13, .045, .13, 2, 5], [.36, -.13, .045, .13, 2, 5]], dials: [['clock', -.13, -.33, .024], ['g', .13, -.33, .024]] },
  // Su-37: four displays in a T, a side stick, and a seat that leans back
  su37: { clean: 1, eye: [-6.1, 1.75], pt: 0.225, W: .43, sill: -.25, wall: '#5e7078', panel: '#43535b', bow: 1.1, side: true, hud: [.18, .15], twin: true, ped: .24, irst: true, scr: [['radar', -.215, -.13, .175, .175], ['att', 0, -.13, .175, .175], ['stores', .215, -.13, .175, .175], ['map', 0, -.32, .175, .175]], pads: [[0, -.018, .2, .026, 7, 1]],
    dials: [['ias', -.17, -.285, .031], ['alt', -.17, -.355, .031], ['vvi', .17, -.285, .031], ['aoa', .17, -.355, .031], ['rpm', .25, -.29, .026], ['rpm', .31, -.29, .026], ['clock', -.25, -.29, .026], ['g', -.31, -.29, .026], ['fuel', .345, -.07, .028], ['ftit', -.345, -.07, .028]] },
  // F-22A: one large centre display, three more around it, two small ones up front, no round dials, no canopy bow
  f22: { clean: 1, eye: [-5, 1.6], pt: 0.325, W: .43, sill: -.25, wall: '#51565e', panel: '#343840', side: true, hud: [.17, .13], ped: .24, gold: true, scr: [['map', 0, -.215, .215, .215], ['radar', -.225, -.195, .17, .17], ['stores', .225, -.195, .17, .17], ['engine', 0, -.41, .165, .165], ['ufc', -.135, -.05, .1, .075], ['rwr', .135, -.05, .1, .075]], pads: [[0, -.05, .15, .07, 5, 4]], dials: [] },
  // F-35A: one touch screen 20 inches wide across the whole panel, a small standby display under it, a side stick, almost no switches.
  // There is no head-up display: the real jet draws its symbols inside the pilot's helmet. The canopy bow sits well forward.
  f35: { clean: 2, eye: [-4.15, 1.5], pt: 0.298, W: .43, sill: -.25, wall: '#50565f', panel: '#2b2e35', bow: 1.35, plain: true, side: true, hud: null, ped: .2, gold: true, scr: [['wideL', -.155, -.142, .31, .238], ['wideR', .155, -.142, .31, .238], ['att', 0, -.35, .1, .085]], pads: [], dials: [] },
};
// kind: [label, lowest, highest, start angle, sweep, colour of the last part, numbers shown]
const FACES = {
  ias: ['KNOTS', 0, 14, -2.6, 5.2, '', 7, 100], alt: ['ALT', 0, 10, 0, TAU, '', 10, 1], vvi: ['CLIMB', -6, 6, -1.571 - 2.6, 5.2, '', 6, 1], aoa: ['AOA', 0, 30, -2.4, 4.8, '#ff5a4a', 3, 1], rpm: ['RPM', 0, 110, -2.3, 4.6, '#ff5a4a', 5, 1], ftit: ['TEMP', 2, 12, -2.3, 4.6, '#ff5a4a', 5, 1], ff: ['FLOW', 0, 8, -2.3, 4.6, '', 4, 1], oil: ['OIL', 0, 100, -2.3, 4.6, '', 5, 1], noz: ['NOZ', 0, 100, -2.3, 4.6, '', 5, 1], hyd: ['HYD', 0, 4, -2.3, 4.6, '', 4, 1], fuel: ['FUEL', 0, 13, -2.4, 4.8, '', 6, 1], g: ['G', -2, 10, -2.4, 4.8, '#ff5a4a', 6, 1], clock: ['', 0, 12, 0, TAU, '', 12, 1], sweep: ['WINGS', 20, 68, -2, 4, '', 4, 1], hsi: ['', 0, 36, 0, TAU, '', 12, 1],
};
const CELL = 200, NAMES = [...Object.keys(FACES), 'needle', 'short', 'fixed']; let atlas;
function faces() {   // every dial face and needle on one picture
  if (atlas) return atlas; const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
  NAMES.forEach((k, i) => {
    x.save(); x.translate((i % 5) * CELL + 100, ((i / 5) | 0) * CELL + 100); const F = FACES[k];
    if (k === 'needle' || k === 'short') { const s = k === 'short' ? .62 : 1; x.fillStyle = '#f6f1e6'; x.beginPath(); x.moveTo(-5, 22); x.lineTo(5, 22); x.lineTo(5 * (s < 1 ? 1.6 : 1), -30); x.lineTo(0, -78 * s); x.lineTo(-5 * (s < 1 ? 1.6 : 1), -30); x.closePath(); x.fill(); x.fillStyle = '#2a2d34'; x.beginPath(); x.arc(0, 0, 10, 0, TAU); x.fill(); }
    else if (k === 'fixed') { x.strokeStyle = '#ffc24a'; x.lineWidth = 6; x.beginPath(); x.moveTo(0, -92); x.lineTo(0, -62); x.moveTo(0, -26); x.lineTo(0, 26); x.moveTo(-24, -4); x.lineTo(24, -4); x.moveTo(-11, 20); x.lineTo(11, 20); x.stroke(); }
    else {
      x.beginPath(); x.arc(0, 0, 97, 0, TAU); x.fillStyle = '#0d0f14'; x.fill(); x.strokeStyle = '#f2efe6'; x.fillStyle = '#f2efe6'; x.textAlign = 'center'; x.textBaseline = 'middle'; const [name, lo, hi, a0, sw, red, nums, div] = F;
      if (red) { x.strokeStyle = red; x.lineWidth = 8; x.beginPath(); x.arc(0, 0, 90, a0 - Math.PI / 2 + sw * .86, a0 - Math.PI / 2 + sw); x.stroke(); x.strokeStyle = '#f2efe6'; }
      const n = nums * (k === 'hsi' ? 6 : nums > 8 ? 5 : 4); for (let j = 0; j <= n; j++) { const a = a0 + sw * j / n, big = j % (n / nums) === 0; x.lineWidth = big ? 5 : 2.5; x.beginPath(); x.moveTo(Math.sin(a) * 93, -Math.cos(a) * 93); x.lineTo(Math.sin(a) * (big ? 78 : 85), -Math.cos(a) * (big ? 78 : 85)); x.stroke(); }
      x.font = FONT(nums > 8 ? 27 : 30, 800); for (let j = 0; j <= nums - (sw > 6 ? 1 : 0); j++) { const a = a0 + sw * j / nums, v = lo + (hi - lo) * j / nums, t = k === 'hsi' ? ['N', 3, 6, 'E', 12, 15, 'S', 21, 24, 'W', 30, 33][j] : k === 'clock' ? j || 12 : Math.round(Math.abs(v)); if (nums > 8 && k === 'clock' && j % 3) continue; x.save(); x.translate(Math.sin(a) * 60, -Math.cos(a) * 60); if (k === 'hsi') x.rotate(a); x.fillText(t, 0, 0); x.restore(); }
      x.font = FONT(21, 600); x.fillStyle = '#aeb4bd'; x.fillText(name, 0, 42);
    } x.restore();
  });
  atlas = new THREE.CanvasTexture(c); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 4; return atlas;
}
const uvOf = (k) => { const i = NAMES.indexOf(k), u = (i % 5) * CELL / 1024, v = 1 - ((i / 5) | 0) * CELL / 1024, s = CELL / 1024; return [u, v - s, u + s, v]; };

// ---- small building blocks
const box = (x, y, z, w, h, d, hex, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx || ry || rz) g.applyMatrix4(m4.makeRotationFromEuler(e0.set(rx, ry, rz))); return colorize(g.translate(x, y, z), hex); };
const cyl = (x, y, z, r, d, hex, n = 12, r2 = r) => colorize(new THREE.CylinderGeometry(r2, r, d, n).rotateX(Math.PI / 2).translate(x, y, z + d / 2), hex);
const ring = (x, y, z, r, k, d, hex, n = 14) => colorize(new THREE.LatheGeometry([new THREE.Vector2(r, 0), new THREE.Vector2(r + k, 0), new THREE.Vector2(r + k * .8, d), new THREE.Vector2(r, d * .75), new THREE.Vector2(r, 0)], n).rotateX(Math.PI / 2).translate(x, y, z), hex);
const beam = (a, b, w, d, hex) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = new THREE.BoxGeometry(w, d, L * 1.04); q0.setFromUnitVectors(v0.set(0, 0, 1), B.clone().sub(A).normalize()); g.applyMatrix4(m4.compose(A.add(B).multiplyScalar(.5), q0, one)); return colorize(g, hex); };
const quadG = (pts, hex) => colorize((() => { const g = new THREE.BufferGeometry(), [a, b, c, d] = pts; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]), 3)); return g; })(), hex);
const sleeve = (a, b, r1, r2, hex) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = loft([{ z: 0, y: 0, w: r1, h: r1 }, { z: L * .5, y: 0, w: (r1 + r2) * .53, h: (r1 + r2) * .53 }, { z: L, y: 0, w: r2, h: r2 }], hex, 8); q0.setFromUnitVectors(v0.set(0, 0, 1), B.clone().sub(A).normalize()); return g.applyMatrix4(m4.compose(A, q0, one)); };
const glove = (x, y, z, s = 1) => [loft([{ z: -.045, y: 0, w: .026, h: .034 }, { z: 0, y: .002, w: .036, h: .042 }, { z: .05, y: -.004, w: .03, h: .032 }], '#4b5142', 7).translate(x, y, z), ...[-.026, -.009, .009, .026].map((k) => box(x - s * .02, y + k, z - .043, .05, .014, .02, '#5a614f', 0, s * .3)), box(x + s * -.026, y + .044, z - .012, .018, .018, .05, '#5a614f', .4)];

function build(kind) {
  const K = COCKPITS[kind], g = new THREE.Group(), W = K.W, P = [], H = .47, mat = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 22, specular: '#3a3d46', emissive: '#22242e', emissiveIntensity: .8, side: THREE.DoubleSide, fog: false });
  const T = new THREE.Matrix4().compose(new THREE.Vector3(0, -.185, -.74), new THREE.Quaternion().setFromEuler(new THREE.Euler(-.2, 0, 0)), one);
  // ---- instrument panel, in its own flat space
  const inst = []; inst.push(box(0, -H / 2, -.015, W * 2, H, .03, K.panel), box(0, -K.pt - .18, .02, K.ped, .36, .05, K.panel));
  for (const s of [-1, 1]) inst.push(box(s * (W - .012), -H / 2, .004, .012, H, .012, K.wall));
  const Z = (x, y) => (Math.abs(x) < K.ped / 2 && y < -K.pt ? .045 : 0), scr = [];
  K.scr.forEach(([page, x, y, w, h, mono]) => {
    const z = Z(x, y), round = page === 'rwr' && w === h, wide = page.startsWith('wide'), dep = .016; if (wide) inst.push(box(x + Math.sign(x) * .004, y, z + dep / 2 - .001, w + .008, h + .018, dep, '#14161b')); else if (round) inst.push(cyl(x, y, z, w / 2, .012, INK, 18), ring(x, y, z, w * .43, w * .1, .02, '#23262d', 18)); else {
      inst.push(box(x, y, z + dep / 2, w, h, dep, '#1d2026'), box(x, y + h * .485, z + dep, w * .98, h * .03, .006, '#2c3038'), box(x, y - h * .485, z + dep, w * .98, h * .03, .006, '#2c3038'));
      const n = page === 'ufc' ? 0 : w > .25 ? 7 : 5, b = Math.min(w, h) * .055; for (let i = 0; i < n; i++) { const t = (i + 1) / (n + 1) - .5; for (const s of [-1, 1]) inst.push(box(x + t * w * .92, y + s * h * .455, z + dep + .002, b, b, .005, '#8d949e'), box(x + s * w * .46, y + t * h * .92, z + dep + .002, b, b, .005, '#8d949e')); }
    }
    const iw = wide ? w : round ? w * .86 : page === 'ufc' ? w * .92 : w * .84, ih = wide ? h : round ? h * .86 : page === 'ufc' ? h * .9 : h - w * .16, res = page === 'ufc' ? 160 : 256, c = document.createElement('canvas'); c.width = Math.round(res * Math.max(1, iw / ih)); c.height = Math.round(res * Math.max(1, ih / iw)); const top = wide ? 520 : 340; if (c.width > top || wide) { c.height = Math.round(c.height * top / c.width); c.width = top; }
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.generateMipmaps = false; tx.minFilter = THREE.LinearFilter; const m = new THREE.Mesh(round ? new THREE.CircleGeometry(iw / 2, 24) : new THREE.PlaneGeometry(iw, ih), new THREE.MeshBasicMaterial({ map: tx, fog: false })); m.position.set(x, y, z + dep + (round ? -.002 : .001)); scr.push({ page, x: c.getContext('2d'), w: c.width, h: c.height, tx, m, mono: mono || K.mono, round });
  });
  for (const [x, y, w, h, nx, ny] of K.pads) { const z = Z(x, y) + (y > -.06 && w > .1 ? .03 : .008); inst.push(box(x, y, z / 2 + .004, w, h, z + .008, '#2a2d34')); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) inst.push(box(x + ((i + .5) / nx - .5) * w * .92, y + ((j + .5) / ny - .5) * h * .88, z + .012, w / nx * .68, h / ny * .62, .008, (i + j * 3) % 7 === 3 ? '#d8a23a' : '#767d88')); }
  // dials: faces and needles share one mesh, and the shader turns each needle
  const quads = [], pins = []; let id = 1;
  for (const [k, x, y, r] of K.dials) { const z = Z(x, y); inst.push(ring(x, y, z, r * .97, r * .14, .012, '#1b1e24')); quads.push([k, x, y, z + .005, r, k === 'hsi' ? id : 0]); if (k === 'hsi') { quads.push(['fixed', x, y, z + .0065, r, 0]); pins.push([k, id++]); } else { quads.push([k === 'fuel' ? 'short' : 'needle', x, y, z + .0068, r, id]); pins.push([k, id++, x]); if (k === 'alt' || k === 'clock') { quads.push(['short', x, y, z + .006, r, id]); pins.push([k + '2', id++]); } } }
  const pg = new THREE.BufferGeometry(), pos = [], uv = [], piv = [], ids = []; for (const [k, x, y, z, r, i] of quads) { const [u0, v0, u1, v1] = uvOf(k); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(a * r, b * r, z); uv.push(a < 0 ? u0 : u1, b < 0 ? v0 : v1); piv.push(x, y); ids.push(i); } }
  const ang = new Float32Array(32); let needles = null;
  if (quads.length) {
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); pg.setAttribute('piv', new THREE.Float32BufferAttribute(piv, 2)); pg.setAttribute('num', new THREE.Float32BufferAttribute(ids, 1));
    needles = new THREE.Mesh(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: faces() }, ang: { value: ang }, lit: { value: 1 } }, vertexShader: 'attribute vec2 piv; attribute float num; uniform float ang[32]; varying vec2 vU; void main(){ float a = num > .5 ? ang[int(num + .5)] : 0.0, c = cos(a), s = sin(a); vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(vec2(c*position.x + s*position.y, -s*position.x + c*position.y) + piv, position.z, 1.0); }', fragmentShader: 'uniform sampler2D map; uniform float lit; varying vec2 vU; void main(){ vec4 c = texture2D(map, vU); if (c.a < .02) discard; gl_FragColor = vec4(c.rgb * lit, c.a);\n#include <colorspace_fragment>\n}' })); needles.renderOrder = 3; needles.frustumCulled = false; needles.applyMatrix4(T); g.add(needles);
  }
  // the attitude ball: blue sky, brown ground, turning for real behind its little aircraft symbol
  let ball = null; if (K.adi) {
    const [x, y, r] = K.adi, z = Z(x, y); inst.push(box(x, y, z + .004, r * 2.35, r * 2.35, .012, '#1b1e24'), ring(x, y, z + .008, r * .96, r * .16, .016, '#2b2f37', 18), box(x - r * .55, y, z + .026, r * .5, r * .07, .003, '#ffb02e'), box(x + r * .55, y, z + .026, r * .5, r * .07, .003, '#ffb02e'), box(x, y, z + .026, r * .1, r * .1, .003, '#ffb02e'));
    const s = new THREE.SphereGeometry(r * .97, 20, 16).toNonIndexed(), n = s.attributes.position, co = new Float32Array(n.count * 3), A = new THREE.Color('#4f9fe0'), B = new THREE.Color('#94501f'), L = new THREE.Color('#fff6e0'); for (let i = 0; i < n.count; i += 3) { const yy = (n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) / 3, c = yy > 0 ? A : B; for (let k = 0; k < 3; k++) co.set([c.r, c.g, c.b], (i + k) * 3); } s.deleteAttribute('uv'); s.setAttribute('color', new THREE.BufferAttribute(co, 3));
    const bars = [0, 20, 40, -20, -40].map((d) => { const a = d * Math.PI / 180, R = r * .985, q = new THREE.TorusGeometry(R * Math.cos(a), r * (d ? .012 : .03), 4, d ? 40 : 28, d ? .7 : TAU).rotateZ(d ? Math.PI / 2 - .35 : 0).rotateX(Math.PI / 2).translate(0, R * Math.sin(a), 0).toNonIndexed(); q.deleteAttribute('uv'); q.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: q.attributes.position.count }, () => [L.r, L.g, L.b]).flat(), 3)); return q; });
    ball = new THREE.Mesh(mergeGeometries([s, ...bars]), new THREE.MeshPhongMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: .12, shininess: 60, specular: '#555555', fog: false })); const flat = new THREE.Group(); flat.applyMatrix4(new THREE.Matrix4().multiplyMatrices(T, m4.compose(v0.set(x, y, z + .004), q0.identity(), new THREE.Vector3(1, 1, .3)))); flat.add(ball); g.add(flat);
  }
  // switches, screws and lights that fill the panel
  const free = (x, y) => ![...K.scr.map(([, a, b, w, h]) => [a, b, w / 2, h / 2]), ...K.dials.map(([, a, b, r]) => [a, b, r * 1.15, r * 1.15]), ...K.pads.map(([a, b, w, h]) => [a, b, w / 2, h / 2]), ...(K.adi ? [[K.adi[0], K.adi[1], K.adi[2] * 1.2, K.adi[2] * 1.2]] : [])].some(([a, b, w, h]) => Math.abs(x - a) < w + .012 && Math.abs(y - b) < h + .012);
  for (let y = -.03, n = 0; y > -H + .02; y -= .03) for (let x = -W + .035; x < W - .03; x += .032, n++) if (free(x, y) && !(K.clean && (n * 7) % 5 > (K.clean > 1 ? -1 : 1))) { const z = Z(x, y); if (n % 3 === 0) inst.push(cyl(x, y, z, .0075, .012, INK, 8, .006), box(x, y + .003, z + .013, .002, .007, .002, SW)); else if (n % 3 === 1) inst.push(box(x, y, z + .002, .014, .02, .004, INK), box(x, y + .003, z + .01, .004, .005, .016, SW, -.6)); else inst.push(box(x, y, z + .002, .018, .008, .004, INK)); }
  const panel = mergeGeometries(inst); panel.applyMatrix4(T); P.push(panel); for (const s of scr) { s.m.updateMatrix(); s.m.applyMatrix4(T); g.add(s.m); }

  // ---- glare shield: a dark hood over the panel, highest in the middle
  const zf = -1.02, zb = -.685, hood = '#24262d', xs = [-W - .02, -W * .62, -.13, .13, W * .62, W + .02], ys = [-.196, -.18, -.163, -.163, -.18, -.196]; for (let i = 0; i < 5; i++) P.push(quadG([[xs[i], ys[i], zb], [xs[i + 1], ys[i + 1], zb], [xs[i + 1] * .8, ys[i + 1] - .03, zf], [xs[i] * .8, ys[i] - .03, zf]], i === 2 ? '#1f2127' : hood), quadG([[xs[i], ys[i], zb], [xs[i + 1], ys[i + 1], zb], [xs[i + 1], ys[i + 1] - .022, zb - .004], [xs[i], ys[i] - .022, zb - .004]], '#33363f'));
  // ---- head-up display: projector, posts and one or two sloping glass plates
  const [hw, hh] = K.hud || [.17, 0], glassMat = new THREE.MeshPhongMaterial({ color: '#1b3527', specular: '#cfeedd', shininess: 90, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), glass = [], zh = -.8, y0 = -.082;
  if (K.hud) P.push(box(0, -.168, zh + .03, hw * .8, .05, .16, '#2b2e36'), box(0, -.142, zh + .02, hw * .5, .008, .09, '#0c1410')); if (K.hud) for (const s of [-1, 1]) P.push(beam([s * hw / 2, -.175, zh + .06], [s * hw / 2, y0 + hh * .7, zh + .012], .006, .016, '#30343c'), beam([s * hw / 2, -.16, zh - .03], [s * hw / 2, y0 + hh, zh + .055], .006, .014, '#30343c'));
  const plate = (dz, k) => { const q = new THREE.PlaneGeometry(hw, hh * k).rotateX(.5).translate(0, y0 + hh * k * .46, zh + dz); q.deleteAttribute('uv'); return q; }; if (K.hud) glass.push(plate(0, 1)); if (K.twin) { glass.push(plate(.06, .8)); P.push(beam([-hw / 2, y0 + hh * .93, zh + .04], [hw / 2, y0 + hh * .93, zh + .04], .005, .006, '#30343c')); }
  if (K.irst) P.push(loft([{ z: -1.5, y: -.21, w: .02, h: .02 }, { z: -1.44, y: -.2, w: .055, h: .055 }, { z: -1.34, y: -.22, w: .05, h: .05 }], '#1b2a4a', 8, .16));   // the infrared ball ahead of a Flanker's windscreen

  // ---- walls, sills, side consoles, floor
  const sy = K.sill, wall = K.wall; for (const s of [-1, 1]) {
    P.push(quadG([[s * W, sy, -.74], [s * W, sy, .75], [s * W * .96, -.95, .75], [s * W * .96, -.95, -.74]], wall), box(s * (W + .02), sy + .012, 0, .05, .03, 1.55, '#2d3038'), quadG([[s * (W + .045), sy + .02, .78], [s * (W + .045), sy + .02, -.78], [s * (W + .3), sy - .55, -.78], [s * (W + .3), sy - .55, .78]], '#23262e'), box(s * (W - .085), -.52, -.12, .17, .08, .98, '#3a3e47'), quadG([[s * (W - .17), -.48, -.62], [s * (W - .17), -.48, .37], [s * (W - .17), -.95, .37], [s * (W - .17), -.95, -.62]], '#2a2d35'));
    for (let i = 0; i < 7; i++) { const z = -.5 + i * .12, x = s * (W - .085); P.push(box(x, -.477, z, .15, .008, .108, i % 2 ? '#2b2f37' : '#454b56')); for (let k = 0; k < 4; k++) { const X = x + (k - 1.5) * .036; if ((i + k) % 3) P.push(box(X, -.464, z - .02, .006, .022, .006, SW, .5), box(X, -.471, z + .028, .018, .006, .012, (i * k) % 5 === 1 ? '#d8a23a' : INK)); else P.push(colorize(new THREE.CylinderGeometry(.011, .013, .018, 8).translate(X, -.465, z), INK)); } }
    for (let i = 0; i < 4; i++) P.push(box(s * (W - .006), sy - .07, -.5 + i * .16, .01, .06, .1, i % 2 ? '#2f333b' : '#8f969f'), box(s * (W - .014), sy - .07, -.5 + i * .16, .008, .012, .05, i === 1 ? '#f2c230' : INK));
  }
  P.push(box(0, -1, -.1, 1.1, .05, 1.8, '#1c1e24'), quadG([[-W, -.6, -.72], [W, -.6, -.72], [W, -1, -.95], [-W, -1, -.95]], '#17191e'));
  // seat and headrest, low enough to look back over
  P.push(box(0, -.48, .34, .4, .8, .1, '#4a4f3e', .3), box(0, -.09, .5, .18, .12, .09, '#2f3239', .2), box(-.105, -.12, .51, .02, .22, .06, '#6b707a', .2), box(.105, -.12, .51, .02, .22, .06, '#6b707a', .2), box(0, -.02, .53, .2, .03, .06, '#23262d'), box(-.05, -.025, .495, .05, .016, .01, '#f2c230'), box(.05, -.025, .495, .05, .016, .01, '#f2c230'));
  // legs in a flight suit
  for (const s of [-1, 1]) P.push(sleeve([s * .1, -.72, .1], [s * .13, -.6, -.4], .085, .07, '#5a614a'), sleeve([s * .13, -.6, -.4], [s * .11, -.95, -.6], .065, .05, '#4f5541'), box(s * .12, -.55, -.3, .1, .012, .14, '#e9e4d2', -.22));

  // ---- canopy frame. An arch in front of the pilot with mirrors, or a clean bubble
  const FR = '#3a3e47'; if (K.bow) {
    const k = .018 * K.bow, a = [[W + .02, sy, -.62], [W * 1.12, .03, -.6], [W * 1.02, .3, -.56], [W * .58, .47, -.5], [0, .53, -.48]]; for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) P.push(beam([s * a[i][0], ...a[i].slice(1)], [s * a[i + 1][0], ...a[i + 1].slice(1)], k, k * 1.25, FR)); if (!K.plain) P.push(box(s * W * .86, .345, -.52, .06, .036, .012, '#23262d', .2, s * -.35, s * -.5), box(s * W * .86, .344, -.511, .052, .028, .004, '#a9c4de', .2, s * -.35, s * -.5), box(s * (W * 1.12 - .01), .03, -.58, .012, .05, .022, '#d8dbe0')); } if (!K.plain) P.push(box(0, .49, -.46, .12, .04, .015, '#23262d', .3), box(0, .489, -.451, .106, .03, .004, '#a9c4de', .3));
  } else for (const s of [-1, 1]) P.push(beam([s * (W + .02), sy, .5], [s * W * .7, .3, .56], .04, .04, FR), beam([s * W * .7, .3, .56], [0, .42, .58], .04, .04, FR));
  if (K.posts) for (const s of [-1, 1]) P.push(beam([s * .26, -.21, -1.05], [s * .27, .5, -.49], .01, .02, FR));
  // the glass itself only shows as moving glints of light
  const shell = [], R = (z, w, h) => Array.from({ length: 9 }, (_, i) => { const a = Math.PI * i / 8; return [Math.cos(a) * w, sy + .02 + Math.sin(a) * h, z]; }), S = [R(-1.5, .12, .06), R(-1.05, W * .82, .36), R(-.5, W * 1.08, .66), R(.2, W * 1.1, .74), R(.9, W * .8, .5)]; for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) shell.push(quadG([S[i][j], S[i][j + 1], S[i + 1][j + 1], S[i + 1][j]], '#ffffff'));
  const canopy = new THREE.Mesh(mergeGeometries(shell), new THREE.MeshPhongMaterial({ color: K.gold ? '#2a1a06' : '#05070a', specular: K.gold ? '#c08a40' : '#8a94a2', shininess: 26, flatShading: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); canopy.renderOrder = 5;
  const plates = new THREE.Mesh(glass.length ? mergeGeometries(glass) : new THREE.BufferGeometry(), glassMat); plates.visible = !!glass.length; plates.renderOrder = 4;

  // ---- stick and throttle move with your input, and the pilot's hands move with them
  const stick = new THREE.Group(), sx = K.side ? W - .1 : 0, base = K.side ? [sx, -.46, -.3] : [0, -.68, -.36], top = K.side ? .1 : .27; stick.position.set(...base);
  const grip = [cyl(0, 0, 0, .012, .001, INK), colorize(new THREE.CylinderGeometry(.03, .042, .04, 8).translate(0, .01, 0), '#1c1e24'), sleeve([0, 0, 0], [0, top, 0], .013, .013, '#6b707a'), sleeve([0, top - .06, 0], [0, top + .075, -.012], .021, .024, '#15171c'), box(0, top + .085, -.014, .042, .026, .04, '#15171c', -.3), box(-.01, top + .1, -.008, .01, .008, .01, '#e04038'), box(.012, top + .1, -.012, .01, .012, .01, SW), ...glove(.004, top + .005, .004, 1), sleeve([.004, top + .004, .05], [K.side ? -.06 : .19, top - .1, .34], .034, .052, '#5a614a')];
  stick.add(new THREE.Mesh(mergeGeometries(grip), mat));
  const thr = new THREE.Group(); thr.position.set(-(W - .095), -.46, -.2); thr.add(new THREE.Mesh(mergeGeometries([box(0, .03, 0, .018, .07, .022, '#6b707a'), box(0, .072, 0, .07, .045, .075, '#15171c'), box(.022, .1, .01, .012, .012, .012, '#e04038'), box(-.02, .098, -.02, .01, .012, .01, SW), ...glove(-.005, .088, .004, -1), sleeve([-.004, .088, .05], [.03, .02, .36], .034, .052, '#5a614a')]), mat));
  g.add(new THREE.Mesh(mergeGeometries(P), mat), stick, thr, plates, canopy);
  // two warning lights on the brow: a missile, and heavy damage
  const lamps = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.034, .012, .008), new THREE.MeshBasicMaterial({ color: '#3a1518', fog: false })); m.position.set(s * (hw * .5 + .05), -.176, -.679); g.add(m); return m; });

  const wrap = new THREE.Group(), jet = makeJet(kind, kind, true); jet.traverse((o) => { if (o.material) o.material.fog = false; }); for (const o of [...jet.userData.flames, ...jet.userData.glows]) o.visible = false; jet.position.set(0, -K.eye[1], -K.eye[0]); wrap.add(jet, g);
  // outside first, then a fresh depth buffer, then the inside, so the airframe never pokes through the floor
  g.traverse((o) => { if (o.isMesh) o.renderOrder += 10; }); g.children.find((o) => o.isMesh && o.material === mat).renderOrder = 9; g.children.find((o) => o.isMesh && o.material === mat).onBeforeRender = (r) => r.clearDepth();
  return { K, wrap, g, jet, stick, thr, scr, ball, ang, pins, needles, lamps, mat, eye: new THREE.Vector3(0, K.eye[1], K.eye[0]) };
}

// ---- what the displays show
const PAL = { bg: '#04100c', line: '#4fd884', text: '#a4ffc0', foe: '#ff5a4a', must: '#ffb52e', ally: '#6fb8ff', dim: '#1f5a3c', sky: '#2f6fb0', land: '#6a4428' }, GREEN = { bg: '#04130a', line: '#58e07a', text: '#8dffa4', foe: '#c8ffd0', must: '#c8ffd0', ally: '#58e07a', dim: '#1d5a30', sky: '#0b2a16', land: '#0a1c0e' };
const PAGES = {
  radar(x, w, h, g, c) {   // what the nose radar sees: distance upwards, bearing sideways
    const p = g.p; x.strokeStyle = c.dim; x.lineWidth = 2; for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(w * i / 4, 0); x.lineTo(w * i / 4, h); x.moveTo(0, h * i / 4); x.lineTo(w, h * i / 4); x.stroke(); }
    const s = (Math.sin(g.t * 1.9) * .5 + .5) * w; x.strokeStyle = c.line; x.globalAlpha = .55; x.beginPath(); x.moveTo(s, 0); x.lineTo(s, h); x.stroke(); x.globalAlpha = 1;
    for (const d of g.drones) { const dx = d.pos.x - p.pos.x, dz = d.pos.z - p.pos.z, D = Math.hypot(dx, dz); let a = Math.atan2(-dx, -dz) - p.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) > 1.05 || D > 2600) continue; const X = w / 2 - a / 1.05 * w * .48, Y = h - D / 2600 * h * .95 - 8; x.fillStyle = d.must ? c.must : c.foe; x.fillRect(X - 7, Y - 5, 14, 10); if (d === g.target) { x.strokeStyle = MARK; x.lineWidth = 5; x.strokeRect(X - 14, Y - 12, 28, 24); } }
    label(x, c, 'TRK', 8, 24); label(x, c, '80', w - 8, 24, 'right'); if (g.locked) { x.fillStyle = c.foe; x.font = FONT(30, 800); x.textAlign = 'center'; x.fillText('LOCK', w / 2, h - 12); }
  },
  map(x, w, h, g, c) {   // everything around you, nose up
    const p = g.p, cx = w / 2, cy = h * .6, S = h * .52 / 1500, co = Math.cos(p.yaw), si = Math.sin(p.yaw), at = (o) => { const dx = o.x - p.pos.x, dz = o.z - p.pos.z; return [cx + (dx * co - dz * si) * S, cy + (dx * si + dz * co) * S]; };
    x.strokeStyle = c.dim; x.lineWidth = 2; for (const r of [500, 1000, 1500]) { x.beginPath(); x.arc(cx, cy, r * S, 0, TAU); x.stroke(); } x.fillStyle = c.text; x.font = FONT(22); x.textAlign = 'center'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + p.yaw, r = 1500 * S - 14; x.fillText(['N', 3, 6, 'E', 12, 15, 'S', 21, 24, 'W', 30, 33][i], cx + Math.sin(a) * r, cy - Math.cos(a) * r + 7); }
    for (const o of g.G?.points || []) if (!o.done) { const [X, Y] = at(o.pos); x.strokeStyle = c.must; x.lineWidth = 3; x.beginPath(); x.arc(X, Y, 7, 0, TAU); x.stroke(); } for (const f of g.friend?.hp > 0 ? [...g.allies, g.friend] : g.allies) if (f.obj.visible) { const [X, Y] = at(f.pos); tri(x, X, Y, 8, c.ally, p.yaw - f.yaw); } for (const d of g.drones) { const [X, Y] = at(d.pos); x.fillStyle = d.must ? c.must : c.foe; if (d.T.site || d.T.part) x.fillRect(X - 6, Y - 6, 12, 12); else tri(x, X, Y, 10, x.fillStyle, p.yaw - d.yaw); if (d === g.target) { x.strokeStyle = MARK; x.lineWidth = 4; x.beginPath(); x.arc(X, Y, 16, 0, TAU); x.stroke(); } }
    if (g.inc) { const [X, Y] = at(g.inc.p); x.strokeStyle = '#ff3040'; x.lineWidth = 4; x.beginPath(); x.moveTo(cx, cy); x.lineTo(X, Y); x.stroke(); } tri(x, cx, cy, 12, c.text, 0);
  },
  stores(x, w, h, g, c) {   // weapons left, and where the airframe is hurt
    const k = g.hull / g.hullMax, hurt = k > .6 ? c.line : k > .3 ? c.must : c.foe; x.strokeStyle = hurt; x.lineWidth = 4; x.lineJoin = 'round'; x.beginPath(); const cx = w / 2, T = h * .16, B = h * .74; for (const s of [1, -1]) { x.moveTo(cx, T); x.lineTo(cx + s * 13, T + 40); x.lineTo(cx + s * 16, h * .4); x.lineTo(cx + s * w * .3, h * .56); x.lineTo(cx + s * w * .3, h * .61); x.lineTo(cx + s * 17, h * .6); x.lineTo(cx + s * 15, B - 18); x.lineTo(cx + s * 38, B); x.lineTo(cx, B); } x.stroke();
    g.rails.forEach((r, i) => { const X = cx + (i - (g.rails.length - 1) / 2) * w * .46 / (g.rails.length - 1); x.fillStyle = r >= 1 ? c.text : c.dim; x.fillRect(X - 5, h * .48 - 22 * r, 10, 44 * Math.max(.15, r)); }); x.textAlign = 'left'; x.font = FONT(26); x.fillStyle = c.text; x.fillText(`MSL ${g.msl}`, 8, h - 34); x.fillText('GUN', 8, h - 8); x.textAlign = 'right'; x.fillStyle = g.sp ? c.must : c.dim; x.fillText(`${g.W.name} ${g.sp}`, w - 8, h - 34); x.fillStyle = hurt; x.fillText(`${Math.round(k * 100)}%`, w - 8, h - 8); label(x, c, 'STORES', 8, 24);
  },
  engine(x, w, h, g, c, S) {
    const v = S.v, wide = w > h * 1.15; label(x, c, 'ENG', 8, 24); const bars = [['RPM', v.rpm / 110], ['TEMP', v.temp / 12], ['FLOW', v.flow / 8], ['FUEL', v.fuel / 13]]; bars.forEach(([t, k], i) => { const W = (wide ? w * .55 : w) / 4, X = (i + .5) * W, H = h * .62; x.fillStyle = c.dim; x.fillRect(X - W * .22, 36, W * .44, H); x.fillStyle = (t === 'FUEL' ? k < .35 : k > .93) ? c.foe : c.line; x.fillRect(X - W * .22, 36 + H * (1 - k), W * .44, H * k); x.fillStyle = c.text; x.textAlign = 'center'; x.font = FONT(24); x.fillText(t, X, h - 22); });
    if (wide) { x.save(); x.translate(w * .55, 0); x.beginPath(); x.rect(0, 0, w * .45, h); x.clip(); PAGES.stores(x, w * .45, h, g, c); x.restore(); }
  },
  tapes(x, w, h, g, c, S) { const v = S.v; ['RPM', 'EGT', 'FF'].forEach((t, i) => { for (const s of [0, 1]) { const X = w * (.1 + i * .31 + s * .11), k = clamp([v.rpm / 110, v.temp / 12, v.flow / 8][i] + (s ? .012 : 0), 0, 1); x.fillStyle = '#16181d'; x.fillRect(X, 14, w * .085, h * .8); x.fillStyle = '#f2efe6'; x.fillRect(X, 14 + h * .8 * (1 - k), w * .085, h * .8 * k); } x.fillStyle = '#f2efe6'; x.font = FONT(24); x.textAlign = 'center'; x.fillText(t, w * (.2 + i * .31), h - 10); }); },
  att(x, w, h, g, c) {
    const p = g.p, k = h / 1.5; x.save(); x.translate(w / 2, h / 2); x.rotate(p.roll); x.translate(0, p.pitch * k); x.fillStyle = c.sky; x.fillRect(-w * 2, -h * 4, w * 4, h * 4); x.fillStyle = c.land; x.fillRect(-w * 2, 0, w * 4, h * 4); x.strokeStyle = c.text; x.lineWidth = 3; x.beginPath(); x.moveTo(-w, 0); x.lineTo(w, 0); x.stroke(); x.lineWidth = 2; for (let d = -80; d <= 80; d += 20) if (d) { const y = -d * Math.PI / 180 * k; x.beginPath(); x.moveTo(-34, y); x.lineTo(34, y); x.stroke(); } x.restore(); x.strokeStyle = '#ffc24a'; x.lineWidth = 5; x.beginPath(); x.moveTo(w * .28, h / 2); x.lineTo(w * .42, h / 2); x.lineTo(w / 2, h * .56); x.lineTo(w * .58, h / 2); x.lineTo(w * .72, h / 2); x.stroke();
  },
  rwr(x, w, h, g, c) {   // who is looking at you, by direction
    const p = g.p, cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2; x.strokeStyle = c.dim; x.lineWidth = 3; for (const r of [.4, .8]) { x.beginPath(); x.arc(cx, cy, R * r, 0, TAU); x.stroke(); } x.beginPath(); x.moveTo(cx - 12, cy); x.lineTo(cx + 12, cy); x.moveTo(cx, cy - 12); x.lineTo(cx, cy + 12); x.stroke(); x.font = FONT(38, 800); x.textAlign = 'center';
    const put = (o, t, col, r) => { const a = Math.atan2(-(o.x - p.pos.x), -(o.z - p.pos.z)) - p.yaw; x.fillStyle = col; x.fillText(t, cx - Math.sin(a) * R * r, cy - Math.cos(a) * R * r + 13); }; for (const d of g.drones) if (d.T.msl && d.dist < 1500) put(d.pos, d.type === 'sam' ? '6' : d.type === 'ship' ? 'N' : d.type === 'mig29' ? '29' : d.type === 'su57' ? '57' : '27', c.text, d.dist < 700 ? .5 : .78); if (g.inc && Math.sin(g.t * 20) > -.4) put(g.inc.p, 'M', '#ff3040', .3);
  },
  // the two halves of the F-35's wide screen: a status strip on top, then windows
  wideL(x, w, h, g, c, S) {
    const t = 50; pane(x, 0, t, w, h - t, c, () => PAGES.map(x, w, h - t, g, c, S)); strip(x, w, t, c); x.font = FONT(30, 800); x.textAlign = 'left'; x.fillStyle = c.text; x.fillText(`${Math.round(80 + g.boosting * 70 - g.braking * 40)}%`, 12, 36); x.fillStyle = c.dim; x.fillRect(84, 14, 130, 22); x.fillStyle = c.line; x.fillRect(84, 14, 130 * clamp((80 + g.boosting * 70 - g.braking * 40) / 150, 0, 1), 22);
    x.fillStyle = c.text; x.fillText('FUEL', 236, 36); x.fillStyle = c.dim; x.fillRect(298, 14, 130, 22); x.fillStyle = S.v.fuel < 4.5 ? c.foe : c.line; x.fillRect(298, 14, 130 * S.v.fuel / 13, 22); x.textAlign = 'right'; x.fillStyle = c.must; x.fillText(`${(g.time / 60) | 0}:${String((g.time | 0) % 60).padStart(2, '0')}`, w - 12, 36);
  },
  wideR(x, w, h, g, c, S) {
    const t = 50, a = w / 2, b = Math.round((h - t) * .64); pane(x, 0, t, a, b, c, () => PAGES.radar(x, a, b, g, c, S)); pane(x, a, t, a, b, c, () => PAGES.stores(x, a, b, g, c, S)); pane(x, 0, t + b, a, h - t - b, c, () => PAGES.att(x, a, h - t - b, g, c, S)); pane(x, a, t + b, a, h - t - b, c, () => PAGES.rwr(x, a, h - t - b, g, c, S));
    strip(x, w, t, c); x.font = FONT(30, 800); x.textAlign = 'left'; x.fillStyle = c.line; x.fillText('COMET 1', 12, 36); x.fillStyle = g.incoming ? c.foe : c.dim; x.textAlign = 'center'; x.fillText('MISSILE', w * .44, 36); x.fillStyle = g.hull < g.hullMax * .35 ? c.must : c.dim; x.fillText('DAMAGE', w * .64, 36); x.textAlign = 'right'; x.fillStyle = c.text; x.fillText(g.W.name, w - 12, 36);
  },
  ufc(x, w, h, g, c) { x.font = FONT(h * .24, 800); x.textAlign = 'left'; x.fillStyle = c.text; x.fillText('COMET 1', 8, h * .28); x.fillText(({ attack: 'ATTACK', split: 'FREE', cover: 'COVER', form: 'FORM' })[g.order] || '', 8, h * .6); x.fillStyle = c.must; x.fillText(`${(g.time / 60) | 0}:${String((g.time | 0) % 60).padStart(2, '0')}`, 8, h * .92); x.textAlign = 'right'; x.fillStyle = c.line; x.fillText('251.0', w - 8, h * .28); x.fillText(g.W.name, w - 8, h * .92); },
};
function pane(x, X, Y, w, h, c, fn) { x.save(); x.translate(X, Y); x.beginPath(); x.rect(0, 0, w, h); x.clip(); fn(); x.strokeStyle = '#3d6f8f'; x.lineWidth = 4; x.strokeRect(0, 0, w, h); x.restore(); }
function strip(x, w, h, c) { x.fillStyle = '#0c1c26'; x.fillRect(0, 0, w, h); x.fillStyle = '#3d6f8f'; x.fillRect(0, h - 3, w, 3); }
function label(x, c, t, X, Y, al = 'left') { x.font = FONT(22); x.fillStyle = c.line; x.textAlign = al; x.fillText(t, X, Y); }
function tri(x, X, Y, s, col, a) { x.save(); x.translate(X, Y); x.rotate(a); x.fillStyle = col; x.beginPath(); x.moveTo(0, -s); x.lineTo(s * .75, s); x.lineTo(0, s * .5); x.lineTo(-s * .75, s); x.closePath(); x.fill(); x.restore(); }

export class Cockpit {
  constructor() { this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 2, .03, 80); this.sun = new THREE.DirectionalLight(); this.hemi = new THREE.HemisphereLight(); this.fill = new THREE.DirectionalLight(); this.scene.add(this.sun, this.hemi, this.fill); this.made = {}; this.v = { rpm: 80, temp: 6, flow: 2, fuel: 12, vs: 0, y: 0 }; this.n = 0; this.on = false; }
  eye(kind) { return this.get(kind).eye; }
  get(kind) { if (!this.made[kind]) { const c = this.made[kind] = build(kind); c.wrap.visible = false; this.scene.add(c.wrap); } return this.made[kind]; }
  light(sun, hemi, fill, night) { for (const [a, b, k] of [[this.sun, sun, .8], [this.hemi, hemi, .75], [this.fill, fill, .8]]) { a.color.copy(b.color); a.intensity = b.intensity * k; a.position.copy(b.position); if (b.groundColor) a.groundColor.copy(b.groundColor); } this.night = night; }
  // Loads the pictures and shaders of a cockpit before the flight, so turning the view on never stutters.
  warm(kind, renderer, g) { const c = this.get(kind), was = this.on; this.show(kind); for (const s of c.scr) this.paint(s, g); renderer.compile(this.scene, this.cam); if (!was) this.hide(); }
  show(kind) { for (const k in this.made) this.made[k].wrap.visible = k === kind; this.cur = this.get(kind); this.cur.wrap.visible = true; this.on = true; }
  hide() { this.on = false; }
  paint(s, g) { const c = s.mono ? GREEN : PAL; s.x.setTransform(1, 0, 0, 1, 0, 0); s.x.globalAlpha = 1; s.x.fillStyle = s.page === 'tapes' ? '#0d0f14' : c.bg; s.x.fillRect(0, 0, s.w, s.h); PAGES[s.page](s.x, s.w, s.h, g, c, this); s.tx.needsUpdate = true; }
  update(g, cam, input, dt) {
    if (!this.on || !this.cur) return; const C = this.cur, p = g.p, v = this.v, c2 = this.cam;
    c2.fov = cam.fov; c2.aspect = cam.aspect; c2.updateProjectionMatrix(); c2.quaternion.copy(cam.quaternion); c2.position.copy(g.head || v0.set(0, 0, 0)).applyQuaternion(p.q); C.wrap.quaternion.copy(p.q);
    // the readings follow the flight with the lag of real instruments
    if (dt > 0) { v.vs = damp(v.vs, (p.pos.y - v.y) / dt / 25, 4, dt); v.y = p.pos.y; } v.rpm = damp(v.rpm, 82 + g.boosting * 22 - g.braking * 26, 1.6, dt); v.temp = damp(v.temp, 7 + g.boosting * 3.6 - g.braking * 2, 1.2, dt); v.flow = damp(v.flow, 2.4 + g.boosting * 5 - g.braking * 1.6, 2, dt); v.fuel = 12.4 * (.25 + .75 * clamp(g.time / g.timeMax, 0, 1)); const jit = Math.sin(g.t * 31) * .25;
    const val = { ias: clamp(p.speed * 6 / 1.852 / 100, 0, 14), alt: (p.pos.y * 6 / 1000 * 3.28) % 10, vvi: clamp(v.vs, -6, 6), aoa: clamp(4 + Math.abs(g.g - 1) * 2.4, 0, 30), rpm: v.rpm + jit, ftit: v.temp + jit * .1, ff: v.flow, oil: 58 + jit * 3, noz: 20 + g.boosting * 70, hyd: 3 + jit * .05, fuel: v.fuel, g: clamp(g.g, -2, 10), sweep: 20 + clamp((p.speed - 140) / 120, 0, 1) * 48 };
    for (const [k, i, x] of C.pins) { const F = FACES[k]; C.ang[i] = k === 'hsi' ? p.yaw : k === 'alt2' ? val.alt * 10 % 10 / 10 * TAU : k === 'clock' ? g.t % 60 / 60 * TAU : k === 'clock2' ? .7 : F[3] + F[4] * clamp((val[k] - F[1]) / (F[2] - F[1]), 0, 1) + (x > .24 ? .03 : 0); }
    if (C.needles) C.needles.material.uniforms.lit.value = this.night > .4 ? .92 : 1; if (C.ball) { C.ball.quaternion.setFromAxisAngle(v0.set(0, 0, 1), -p.roll).multiply(q0.setFromAxisAngle(v0.set(1, 0, 0), p.pitch)); }
    C.stick.rotation.set(input.y * .17, 0, -input.x * .22); C.thr.position.z = damp(C.thr.position.z, -.2 - g.boosting * .12 + g.braking * .1, 12, dt); const u = C.jet.userData; if (u.swing) { const w = clamp((p.speed - 140) / 120, 0, 1) * .72; u.swing[0].rotation.y = -w; u.swing[1].rotation.y = w; } 
    const f = Math.sin(g.t * 18) > 0; C.lamps[0].material.color.set(g.incoming && f ? '#ff3a30' : '#3a1518'); C.lamps[1].material.color.set(g.hull < g.hullMax * .35 && f ? '#ffb02e' : '#38290f');
    if (++this.n % 3 === 0) { const s = C.scr[(this.n / 3 | 0) % C.scr.length]; this.paint(s, g); }   // one display at a time, about ten times a second between them
  }
}
