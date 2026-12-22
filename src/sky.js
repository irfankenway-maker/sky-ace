import * as THREE from 'three';

// Where the sun sits in the sky. World lighting uses a higher angle so canyon floors still catch light.
export const SUN = new THREE.Vector3(0.32, 0.105, -1).normalize();
export const LIGHT = new THREE.Vector3(0.62, 0.5, -0.72).normalize();

const v3 = (v) => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;

export const SKY_GLSL = /* glsl */ `
vec3 saSkyBase(vec3 d){
  float h = clamp(d.y, 0.0, 1.0);
  float az = dot(normalize(d.xz + 1e-5), normalize(${v3(SUN)}.xz)) * 0.5 + 0.5;
  float a2 = az * az;
  vec3 horizon = mix(vec3(0.62,0.42,0.60), vec3(1.0,0.72,0.38), a2);
  vec3 low     = mix(vec3(0.52,0.36,0.60), vec3(0.96,0.45,0.35), a2);
  vec3 mid     = mix(vec3(0.32,0.27,0.53), vec3(0.62,0.29,0.50), a2);
  vec3 top     = vec3(0.13,0.13,0.34);
  vec3 c = mix(horizon, low, smoothstep(0.0, 0.13, h));
  c = mix(c, mid, smoothstep(0.08, 0.36, h));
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
    gl_FragColor.rgb = mix(gl_FragColor.rgb, saSkyBase(vec3(fd.x, max(fd.y, 0.0), fd.z)), fogFactor);
  #endif`;
}

export function makeSky() {
  const geo = new THREE.IcosahedronGeometry(1, 4);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { t: { value: 0 } },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `
      varying vec3 vD; uniform float t;
      ${SKY_GLSL}
      float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ return ns(p)*0.55 + ns(p*2.1+7.0)*0.28 + ns(p*4.3+3.0)*0.17; }
      void main(){
        vec3 d = normalize(vD);
        vec3 c = saSkyBase(d);
        vec3 S = ${v3(SUN)};
        float sd = dot(d, S);
        float ang = acos(clamp(sd, -1.0, 1.0));
        // painted cirrus, lit from beneath by the sun
        vec2 uv = d.xz / (max(d.y, 0.0) + 0.16);
        float cl = fbm(uv * vec2(0.9, 2.6) + vec2(t*0.004, 0.0));
        float band = smoothstep(0.50, 0.74, cl) * smoothstep(0.02, 0.14, d.y) * (1.0 - smoothstep(0.45, 0.9, d.y));
        vec3 lit = mix(vec3(0.62,0.20,0.32), vec3(1.0,0.50,0.22), smoothstep(-0.4, 1.0, sd));
        c = mix(c, lit, band * 0.6);
        // stars
        vec2 su = d.xz / (d.y + 0.35) * 60.0;
        float st = step(0.985, hash(floor(su))) * (1.0 - smoothstep(0.05, 0.3, length(fract(su)-0.5)));
        c += st * smoothstep(0.42, 0.85, d.y) * (1.0 - band) * 0.7;
        // sun: disc and layered glow
        c += vec3(1.0,0.42,0.12) * exp(-ang*5.0) * 0.55;
        c += vec3(1.0,0.66,0.30) * exp(-ang*17.0) * 0.8;
        c = mix(c, vec3(1.0,0.93,0.72), 1.0 - smoothstep(0.052, 0.056, ang));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}
