import * as THREE from 'three';

// One palette per time of day, in sRGB: horizon/low/mid away from and towards the sun, then zenith.
// lamp = sun, sky and bounce light on the ground. night = how many windows are lit. sea = tint of the water.
export const SKIES = [
  { name: 'Sunset', sun: [.32, .105, -1], light: [.62, .5, -.72], cols: [[.62,.42,.60],[1,.72,.38],[.52,.36,.60],[.96,.45,.35],[.32,.27,.53],[.62,.29,.50],[.13,.13,.34]], cloud: [[.62,.20,.32],[1,.50,.22]], glow: [1,.5,.18], stars: .7, size: .052,
    lamp: [[2.05,1.32,.80],[.50,.40,.66],[.30,.13,.10]], night: .45, sea: [.8,.45,.6], sunL: ['#ffc48a', 3.1], hemi: ['#a99ae0', '#c4614a', 1.9], fill: ['#ffb0a0', 1], puff: ['#fff0e6', '#8a4a63', .55], veil: '#f3c9bd', fog: .00027 },
  { name: 'Clear day', sun: [-.45, .42, -1], light: [-.5, .75, -.5], cols: [[.72,.88,.90],[1,.95,.80],[.52,.79,.88],[.68,.86,.88],[.25,.58,.82],[.34,.64,.84],[.08,.32,.66]], cloud: [[.95,.97,1],[1,.97,.90]], glow: [1,.85,.55], stars: 0, size: .036,
    lamp: [[1.55,1.36,1.02],[.40,.56,.70],[.16,.2,.16]], night: 0, sea: [1,1,1], sunL: ['#fff2d4', 3.3], hemi: ['#9fd4f2', '#5f9a90', 2], fill: ['#cfe8ff', .7], puff: ['#ffffff', '#7fa6bd', .5], veil: '#eef7fa', fog: .00022 },
  { name: 'Cold morning', sun: [.5, .07, -1], light: [.6, .5, -.62], cols: [[.62,.72,.86],[1,.83,.74],[.55,.62,.85],[.95,.68,.74],[.34,.44,.74],[.58,.52,.76],[.12,.20,.46]], cloud: [[.70,.68,.88],[1,.72,.66]], glow: [1,.62,.42], stars: .5, size: .046,
    lamp: [[1.3,.98,.86],[.42,.5,.80],[.2,.18,.24]], night: .25, sea: [.9,.8,.95], sunL: ['#ffd9c2', 3], hemi: ['#a9c0f0', '#8f86b8', 2.1], fill: ['#cdd6ff', .8], puff: ['#f6f4ff', '#7a76a8', .5], veil: '#dfe4f5', fog: .00028 },
  { name: 'Moonlight', sun: [.35, .34, -1], light: [.45, .72, -.55], cols: [[.16,.24,.42],[.28,.42,.60],[.12,.18,.38],[.19,.30,.52],[.07,.11,.28],[.10,.17,.38],[.03,.04,.14]], cloud: [[.12,.18,.36],[.34,.50,.70]], glow: [.35,.50,.75], stars: 1.4, size: .030,
    lamp: [[.46,.62,1.0],[.13,.19,.42],[.04,.05,.11]], night: 1, sea: [.12,.14,.2], sunL: ['#b4ccff', 2.3], hemi: ['#5a78c0', '#3a3f70', 1.9], fill: ['#8fa8ff', .8], puff: ['#a9bbe6', '#27335e', .5], veil: '#6f83b4', fog: .00030 },
  { name: 'Dusk', sun: [-.4, .06, -1], light: [-.5, .5, -.7], cols: [[.36,.26,.48],[1,.52,.40],[.26,.20,.44],[.78,.30,.46],[.13,.12,.32],[.34,.17,.42],[.04,.05,.17]], cloud: [[.30,.14,.34],[.98,.40,.36]], glow: [1,.38,.25], stars: 1, size: .05,
    lamp: [[1.1,.6,.55],[.32,.28,.56],[.15,.08,.15]], night: .9, sea: [.25,.14,.25], sunL: ['#ffa98a', 2.5], hemi: ['#7a78d0', '#7a3f70', 1.9], fill: ['#9a90ff', .9], puff: ['#e6c4d8', '#54315e', .5], veil: '#b58aa6', fog: .00026 },
  { name: 'Sunrise', sun: [-.28, .10, -1], light: [-.5, .52, -.7], cols: [[.72,.80,.90],[1,.88,.62],[.66,.76,.90],[1,.78,.60],[.42,.60,.84],[.74,.70,.78],[.18,.36,.68]], cloud: [[.80,.72,.82],[1,.82,.62]], glow: [1,.70,.34], stars: .15, size: .05,
    lamp: [[1.85,1.36,.90],[.44,.52,.74],[.2,.17,.16]], night: .2, sea: [1,.85,.8], sunL: ['#ffdca8', 3.2], hemi: ['#a8c8f0', '#a08a80', 2], fill: ['#ffe0d0', .8], puff: ['#fff6ee', '#a08098', .5], veil: '#fbe6d6', fog: .00031 },
  { name: 'High noon', sun: [.3, .95, -.6], light: [.35, .9, -.35], cols: [[.86,.88,.84],[.92,.92,.86],[.66,.82,.90],[.74,.86,.91],[.30,.60,.88],[.36,.64,.90],[.07,.30,.70]], cloud: [[1,1,1],[1,1,.98]], glow: [1,.93,.75], stars: 0, size: .030,
    lamp: [[1.22,1.12,.94],[.30,.38,.48],[.18,.16,.12]], night: 0, sea: [1.1,1.15,1.1], sunL: ['#fffaf0', 3.5], hemi: ['#a8d4f8', '#a89878', 1.9], fill: ['#e8f0ff', .6], puff: ['#ffffff', '#90b0c8', .5], veil: '#f8faf8', fog: .00019 },
  { name: 'Storm', sun: [.3, .4, -1], light: [.4, .8, -.45], cols: [[.52,.57,.61],[.62,.66,.67],[.40,.45,.51],[.47,.52,.56],[.27,.31,.38],[.31,.36,.42],[.17,.20,.27]], cloud: [[.24,.28,.34],[.46,.50,.54]], glow: [.10,.11,.11], stars: 0, size: 0, wet: true,
    lamp: [[.62,.68,.74],[.46,.52,.60],[.13,.15,.16]], night: .6, sea: [.55,.55,.55], sunL: ['#d4dee6', 1.8], hemi: ['#a0b0c0', '#59625f', 2], fill: ['#b8c8d8', .6], puff: ['#8d98a4', '#3a4450', .5], veil: '#8a949e', fog: .00036 },
  { name: 'Golden hour', sun: [-.62, .2, -1], light: [-.72, .46, -.6], cols: [[.58,.72,.80],[1,.80,.42],[.52,.68,.78],[1,.72,.38],[.28,.50,.70],[.62,.60,.50],[.09,.26,.50]], cloud: [[.72,.66,.62],[1,.76,.40]], glow: [1,.62,.22], stars: 0, size: .046,
    lamp: [[2.05,1.42,.72],[.38,.44,.56],[.24,.17,.1]], night: .2, sea: [.95,.8,.6], sunL: ['#ffd08a', 3.4], hemi: ['#98b8d0', '#a88050', 1.9], fill: ['#ffd8b0', .8], puff: ['#fff4e0', '#a07858', .5], veil: '#f8e2c0', fog: .00025 },
  { name: 'Northern lights', sun: [.5, .30, -1], light: [.5, .7, -.55], cols: [[.10,.24,.30],[.16,.36,.38],[.07,.17,.28],[.10,.27,.33],[.04,.09,.21],[.06,.14,.26],[.02,.03,.10]], cloud: [[.08,.18,.28],[.16,.40,.42]], glow: [.25,.55,.55], stars: 1.6, size: .026, aurora: 1,
    lamp: [[.42,.78,.86],[.12,.24,.38],[.04,.07,.1]], night: 1, sea: [.1,.18,.2], sunL: ['#a8f0e8', 2.2], hemi: ['#4a90a8', '#2a4058', 1.9], fill: ['#80d8d0', .8], puff: ['#90c0cc', '#1f4050', .5], veil: '#5a8f98', fog: .00026 },
];
for (const s of SKIES) { s.SUN = new THREE.Vector3(...s.sun).normalize(); s.LIGHT = new THREE.Vector3(...s.light).normalize(); }
// The current palette, shared by every fogged material: seven colours, then the direction of the sun. A typed array is never copied by three.js.
const NOW = new Float32Array(24);
export const setFogSky = (fog, i) => { const s = SKIES[i]; fog.density = s.fog; s.cols.forEach((c, k) => NOW.set(c, k * 3)); NOW.set(s.SUN.toArray(), 21); };

export const SKY_GLSL = /* glsl */ `
uniform vec3 saC[8];
vec3 saSkyBase(vec3 d){
  float h = clamp(d.y, 0.0, 1.0);
  float az = dot(normalize(d.xz + 1e-5), normalize(saC[7].xz)) * 0.5 + 0.5;
  float a2 = az * az;
  vec3 c = mix(mix(saC[0], saC[1], a2), mix(saC[2], saC[3], a2), smoothstep(0.0, 0.13, h));
  c = mix(c, mix(saC[4], saC[5], a2), smoothstep(0.08, 0.36, h));
  c = mix(c, saC[6], smoothstep(0.26, 0.85, h));
  return pow(c, vec3(2.2));
}
`;

// Fog takes the colour of the sky behind it, so terrain melts into the sunset in every direction.
export function installFog() {
  THREE.UniformsLib.fog.saC = { value: NOW }; for (const s of Object.values(THREE.ShaderLib)) if (s.uniforms?.fogColor) s.uniforms.saC = { value: NOW };
  THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
    varying vec3 vFogDir;
  #endif`;
  THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
    vFogDir = transpose(mat3(viewMatrix)) * mvPosition.xyz;
  #endif`;
  THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
    varying vec3 vFogDir;
    uniform vec3 fogColor;
    uniform float fogDensity;
    ${SKY_GLSL}
  #endif`;
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
    float fogD = length(vFogDir);
    float fogK = fogD * fogDensity;
    float fogFactor = 1.0 - exp(-fogK * fogK);
    vec3 fd = vFogDir / max(fogD, 0.001);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, saSkyBase(vec3(fd.x, max(fd.y, 0.0), fd.z)), fogFactor);
  #endif`;
}

export function makeSky() {
  const geo = new THREE.IcosahedronGeometry(1, 4);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { t: { value: 0 }, saC: { value: NOW }, fl: { value: 0 }, au: { value: 0 }, cA: { value: new THREE.Vector3() }, cB: { value: new THREE.Vector3() }, gl: { value: new THREE.Vector3() }, st: { value: 1 }, sz: { value: .05 } },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `
      varying vec3 vD; uniform float t, st, sz, fl, au; uniform vec3 cA, cB, gl;
      ${SKY_GLSL}
      float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ return ns(p)*0.55 + ns(p*2.1+7.0)*0.28 + ns(p*4.3+3.0)*0.17; }
      void main(){
        vec3 d = normalize(vD);
        vec3 c = saSkyBase(d);
        vec3 S = saC[7];
        float sd = dot(d, S);
        float ang = acos(clamp(sd, -1.0, 1.0));
        // painted cirrus, lit from beneath by the sun
        vec2 uv = d.xz / (max(d.y, 0.0) + 0.16);
        float cl = fbm(uv * vec2(0.9, 2.6) + vec2(t*0.004, 0.0));
        float band = smoothstep(0.50, 0.74, cl) * smoothstep(0.02, 0.14, d.y) * (1.0 - smoothstep(0.45, 0.9, d.y));
        vec3 lit = mix(cA, cB, smoothstep(-0.4, 1.0, sd));
        c = mix(c, lit, band * 0.6);
        // stars
        vec2 su = d.xz / (d.y + 0.35) * 60.0;
        float str = step(0.985, hash(floor(su))) * (1.0 - smoothstep(0.05, 0.3, length(fract(su)-0.5)));
        c += str * smoothstep(0.42 - st*0.2, 0.85, d.y) * (1.0 - band) * st;
        // northern lights: slow curtains with bright lower edges
        if (au > 0.0 && d.y > 0.02) { vec2 q = d.xz / (d.y + 0.25); float a = 0.0; for (int i = 0; i < 2; i++) { float k = float(i); float w = ns(vec2(q.x*0.8 + k*5.0, t*0.05 + k)) * 1.7 - 0.85; float e = q.y + 0.9 + k*1.1 + w; a += smoothstep(-0.05, 0.05, e) * exp(-max(e, 0.0)*2.6) * (0.55 + 0.45*ns(vec2(q.x*7.0 + t*0.2, k))); }
          c += mix(vec3(0.05,0.75,0.40), vec3(0.45,0.20,0.75), smoothstep(0.25, 0.75, d.y)) * a * smoothstep(0.03, 0.22, d.y) * 0.8; }
        // sun: disc and layered glow
        c += gl * exp(-ang*5.0) * 0.55;
        c += (gl*0.8+vec3(0.2,0.2,0.1)) * exp(-ang*17.0) * 0.8;
        c = mix(c, vec3(1.0,0.93,0.72), sz > 0.0 ? 1.0 - smoothstep(sz, sz*1.08, ang) : 0.0);
        c += vec3(0.55,0.62,0.75) * fl * (0.4 + 0.6*band);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.setSky = (i) => { const s = SKIES[i], u = mat.uniforms; u.au.value = s.aurora || 0; u.fl.value = 0; u.cA.value.set(...s.cloud[0]); u.cB.value.set(...s.cloud[1]); u.gl.value.set(...s.glow); u.st.value = s.stars; u.sz.value = s.size; };
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}
