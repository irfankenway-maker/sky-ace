import * as THREE from 'three';

// One palette per kind of sky, in sRGB: horizon/low/mid away from and towards the sun, then zenith.
// The palette number travels in the red channel of the fog colour, so every fogged material follows along.
export const SKIES = [
  { sun: [.32, .105, -1], light: [.62, .5, -.72], cols: [[.62,.42,.60],[1,.72,.38],[.52,.36,.60],[.96,.45,.35],[.32,.27,.53],[.62,.29,.50],[.13,.13,.34]], cloud: [[.62,.20,.32],[1,.50,.22]], glow: [1,.5,.18], stars: .7, size: .052,
    sunL: ['#ffc48a', 3.1], hemi: ['#a99ae0', '#c4614a', 1.9], fill: ['#ffb0a0', 1], puff: ['#fff0e6', '#8a4a63', .55], veil: '#f3c9bd', fog: .00027 },
  { sun: [-.45, .42, -1], light: [-.5, .75, -.5], cols: [[.72,.88,.90],[1,.95,.80],[.52,.79,.88],[.68,.86,.88],[.25,.58,.82],[.34,.64,.84],[.08,.32,.66]], cloud: [[.95,.97,1],[1,.97,.90]], glow: [1,.85,.55], stars: 0, size: .036,
    sunL: ['#fff2d4', 3.3], hemi: ['#9fd4f2', '#5f9a90', 2], fill: ['#cfe8ff', .7], puff: ['#ffffff', '#7fa6bd', .5], veil: '#eef7fa', fog: .00022 },
  { sun: [.5, .07, -1], light: [.6, .5, -.62], cols: [[.62,.72,.86],[1,.83,.74],[.55,.62,.85],[.95,.68,.74],[.34,.44,.74],[.58,.52,.76],[.12,.20,.46]], cloud: [[.70,.68,.88],[1,.72,.66]], glow: [1,.62,.42], stars: .5, size: .046,
    sunL: ['#ffd9c2', 3], hemi: ['#a9c0f0', '#8f86b8', 2.1], fill: ['#cdd6ff', .8], puff: ['#f6f4ff', '#7a76a8', .5], veil: '#dfe4f5', fog: .00028 },
  { sun: [.35, .34, -1], light: [.45, .72, -.55], cols: [[.16,.24,.42],[.28,.42,.60],[.12,.18,.38],[.19,.30,.52],[.07,.11,.28],[.10,.17,.38],[.03,.04,.14]], cloud: [[.12,.18,.36],[.34,.50,.70]], glow: [.35,.50,.75], stars: 1.4, size: .030,
    sunL: ['#b4ccff', 2.3], hemi: ['#5a78c0', '#3a3f70', 1.9], fill: ['#8fa8ff', .8], puff: ['#a9bbe6', '#27335e', .5], veil: '#6f83b4', fog: .00030 },
  { sun: [-.4, .06, -1], light: [-.5, .5, -.7], cols: [[.36,.26,.48],[1,.52,.40],[.26,.20,.44],[.78,.30,.46],[.13,.12,.32],[.34,.17,.42],[.04,.05,.17]], cloud: [[.30,.14,.34],[.98,.40,.36]], glow: [1,.38,.25], stars: 1, size: .05,
    sunL: ['#ffa98a', 2.5], hemi: ['#7a78d0', '#7a3f70', 1.9], fill: ['#9a90ff', .9], puff: ['#e6c4d8', '#54315e', .5], veil: '#b58aa6', fog: .00026 },
];
for (const s of SKIES) { s.SUN = new THREE.Vector3(...s.sun).normalize(); s.LIGHT = new THREE.Vector3(...s.light).normalize(); }
export const setFogSky = (fog, i) => { fog.color.r = i + .5; fog.density = SKIES[i].fog; };

const g3 = (a) => `vec3(${a.map((x) => x.toFixed(4)).join(',')})`;
const pick = (type, f) => SKIES.map((s, i) => (i < SKIES.length - 1 ? `P < ${i + 1}.0 ? ${f(s)} : ` : f(s))).join('');
export const SKY_GLSL = /* glsl */ `
vec3 saSun(float P){ return ${pick('vec3', (s) => g3(s.SUN.toArray()))}; }
vec3 saSkyBase(vec3 d, float P){
  float h = clamp(d.y, 0.0, 1.0);
  float az = dot(normalize(d.xz + 1e-5), normalize(saSun(P).xz)) * 0.5 + 0.5;
  float a2 = az * az;
  vec3 h0, h1, l0, l1, m0, m1, top;
  ${SKIES.map((s, i) => `${i ? 'else ' : ''}${i < SKIES.length - 1 ? `if (P < ${i + 1}.0) ` : ''}{ h0=${g3(s.cols[0])}; h1=${g3(s.cols[1])}; l0=${g3(s.cols[2])}; l1=${g3(s.cols[3])}; m0=${g3(s.cols[4])}; m1=${g3(s.cols[5])}; top=${g3(s.cols[6])}; }`).join('\n  ')}
  vec3 c = mix(mix(h0, h1, a2), mix(l0, l1, a2), smoothstep(0.0, 0.13, h));
  c = mix(c, mix(m0, m1, a2), smoothstep(0.08, 0.36, h));
  c = mix(c, top, smoothstep(0.26, 0.85, h));
  return pow(c, vec3(2.2));
}
`;

// Fog takes the colour of the sky behind it, so terrain melts into the sunset in every direction.
export function installFog() {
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
    gl_FragColor.rgb = mix(gl_FragColor.rgb, saSkyBase(vec3(fd.x, max(fd.y, 0.0), fd.z), fogColor.r), fogFactor);
  #endif`;
}

export function makeSky() {
  const geo = new THREE.IcosahedronGeometry(1, 4);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { t: { value: 0 }, P: { value: .5 }, cA: { value: new THREE.Vector3() }, cB: { value: new THREE.Vector3() }, gl: { value: new THREE.Vector3() }, st: { value: 1 }, sz: { value: .05 } },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `
      varying vec3 vD; uniform float t, P, st, sz; uniform vec3 cA, cB, gl;
      ${SKY_GLSL}
      float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ return ns(p)*0.55 + ns(p*2.1+7.0)*0.28 + ns(p*4.3+3.0)*0.17; }
      void main(){
        vec3 d = normalize(vD);
        vec3 c = saSkyBase(d, P);
        vec3 S = saSun(P);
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
        // sun: disc and layered glow
        c += gl * exp(-ang*5.0) * 0.55;
        c += (gl*0.8+vec3(0.2,0.2,0.1)) * exp(-ang*17.0) * 0.8;
        c = mix(c, vec3(1.0,0.93,0.72), 1.0 - smoothstep(sz, sz*1.08, ang));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.setSky = (i) => { const s = SKIES[i], u = mat.uniforms; u.P.value = i + .5; u.cA.value.set(...s.cloud[0]); u.cB.value.set(...s.cloud[1]); u.gl.value.set(...s.glow); u.st.value = s.stars; u.sz.value = s.size; };
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}
