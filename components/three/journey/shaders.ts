const noise = /* glsl */ `
  vec3 hash3(vec3 p) {
    p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
    return fract(sin(p) * 43758.5453123) * 2.0 - 1.0;
  }
  float vnoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(dot(hash3(i), f), dot(hash3(i + vec3(1,0,0)), f - vec3(1,0,0)), u.x),
                   mix(dot(hash3(i + vec3(0,1,0)), f - vec3(0,1,0)), dot(hash3(i + vec3(1,1,0)), f - vec3(1,1,0)), u.x), u.y),
               mix(mix(dot(hash3(i + vec3(0,0,1)), f - vec3(0,0,1)), dot(hash3(i + vec3(1,0,1)), f - vec3(1,0,1)), u.x),
                   mix(dot(hash3(i + vec3(0,1,1)), f - vec3(0,1,1)), dot(hash3(i + vec3(1,1,1)), f - vec3(1,1,1)), u.x), u.y), u.z);
  }
  vec3 flow(vec3 p) {
    return vec3(vnoise(p), vnoise(p + vec3(31.4, 7.1, 3.3)), vnoise(p + vec3(-9.2, 17.8, 41.0)));
  }
`;

export const seaVertex = /* glsl */ `
  uniform float uTime;
  uniform float uTravel;
  uniform float uStorm;
  uniform vec4 uWaves[4];
  uniform float uOmega[4];
  uniform float uPixelRatio;
  uniform mat4 uArkInv;
  attribute float aRand;
  varying float vCrest;
  varying float vFade;
  varying float vRand;
  float waveH(vec2 p) {
    float h = 0.0;
    for (int i = 0; i < 4; i++) {
      vec4 w = uWaves[i];
      h += w.z * uStorm * sin(w.w * dot(w.xy, p + vec2(uTravel, 0.0)) - uOmega[i] * uTime);
    }
    return h;
  }
  void main() {
    vec3 p = position;
    float h = waveH(p.xz);
    p.y += h;
    vCrest = clamp(h / (6.0 * uStorm + 0.001) * 0.5 + 0.5, 0.0, 1.0);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = -mv.z;
    // no water inside the hull
    vec3 local = (uArkInv * modelMatrix * vec4(p, 1.0)).xyz;
    float inHull = step(abs(local.x), 151.0) * step(abs(local.z), 26.0);
    vFade = smoothstep(1500.0, 300.0, dist) * (1.0 - inHull);
    vRand = aRand;
    gl_PointSize = min((1.2 + vCrest * 2.2 + aRand) * (260.0 / dist), 5.0) * uPixelRatio;
  }
`;

export const seaPointFragment = /* glsl */ `
  uniform vec3 uGold;
  uniform vec3 uPaper;
  varying float vCrest;
  varying float vFade;
  varying float vRand;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.05, d);
    if (a < 0.02) discard;
    vec3 col = mix(uGold * 0.55, uPaper, pow(vCrest, 3.0));
    gl_FragColor = vec4(col, a * vFade * (0.25 + 0.75 * pow(vCrest, 1.6)) * (0.6 + 0.4 * vRand));
  }
`;

/** Dark water body under the points, so the hull below the waterline is hidden. */
export const seaSurfaceVertex = /* glsl */ `
  uniform float uTime;
  uniform float uTravel;
  uniform float uStorm;
  uniform vec4 uWaves[4];
  uniform float uOmega[4];
  varying vec3 vWorld;
  varying float vH;
  void main() {
    vec3 p = position;
    float h = 0.0;
    for (int i = 0; i < 4; i++) {
      vec4 w = uWaves[i];
      h += w.z * uStorm * sin(w.w * dot(w.xy, p.xz + vec2(uTravel, 0.0)) - uOmega[i] * uTime);
    }
    p.y += h - 0.6;
    vH = h;
    vec4 world = modelMatrix * vec4(p, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
export const seaSurfaceFragment = /* glsl */ `
  uniform vec3 uInk;
  uniform vec3 uGold;
  uniform vec3 uFog;
  uniform vec3 uCamera;
  uniform mat4 uArkInv;
  varying vec3 vWorld;
  varying float vH;
  void main() {
    vec3 local = (uArkInv * vec4(vWorld, 1.0)).xyz;
    if (abs(local.x) < 150.0 && abs(local.z) < 25.0) discard; // the hull keeps the water out
    vec3 col = uInk + uGold * 0.03 * smoothstep(-4.0, 6.0, vH);
    float fog = smoothstep(300.0, 1500.0, length(vWorld - uCamera));
    gl_FragColor = vec4(mix(col, uFog, fog), 1.0);
  }
`;

/** Glowing motes: the living creatures in their stalls, the dove. */
export const moteVertex = /* glsl */ `
  attribute vec4 aRand;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * (0.3 + aRand.x) + aRand.y * 20.0) * 0.6;
    p.z += cos(uTime * (0.25 + aRand.y) + aRand.x * 20.0) * 0.6;
    p.y += sin(uTime * (0.8 + aRand.z * 1.5) + aRand.w * 10.0) * 0.15;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (3.0 + aRand.z * 5.0) * uPixelRatio * (16.0 / -mv.z);
    vAlpha = uOpacity * (0.55 + 0.45 * sin(uTime * (1.0 + aRand.w * 2.0) + aRand.x * 30.0));
  }
`;
export const moteFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    a *= a;
    if (a * vAlpha < 0.01) discard;
    gl_FragColor = vec4(uColor * (1.0 + a), a * vAlpha);
  }
`;

/** A warm glow behind the sculpture, like light through a chapel window. */
export const backdropVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
export const backdropFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uInk;
  uniform vec3 uGlow;
  uniform float uIntensity;
  varying vec2 vUv;
  ${noise}
  void main() {
    vec2 c = vUv - 0.5;
    float r = length(c * vec2(1.0, 1.25));
    float g = exp(-r * r * 9.0) * uIntensity;
    float n = vnoise(vec3(vUv * 3.0, uTime * 0.05)) * 0.5 + 0.5;
    vec3 col = uInk + uGlow * g * (0.75 + 0.5 * n);
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Final grade, plus a chromatic smear and ripple while the shapes change. */
export const finishShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uTrans: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uTrans;
    varying vec2 vUv;
    float rand(vec2 co) { return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 c = vUv - 0.5;
      float edge = dot(c, c);
      vec2 uv = vUv + vec2(sin(vUv.y * 40.0 + uTime * 6.0), cos(vUv.x * 32.0 - uTime * 5.0)) * 0.0025 * uTrans;
      vec2 off = c * (edge * 0.004 + uTrans * 0.014);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + off).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - off).b;
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, col * vec3(0.9, 0.97, 1.06), smoothstep(0.4, 0.0, lum) * 0.5);
      col = mix(col, col * vec3(1.06, 1.0, 0.9), smoothstep(0.4, 1.0, lum) * 0.5);
      col *= mix(1.0, smoothstep(0.9, 0.12, edge * 2.0), 0.6);
      col += (rand(vUv * vec2(1920.0, 1080.0) + fract(uTime * 13.7)) - 0.5) * 0.035;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};
