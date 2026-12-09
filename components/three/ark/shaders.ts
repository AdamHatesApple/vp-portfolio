/** GLSL for the flood scene. */

export const WAVE_COUNT = 8;

const noise = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.0; a *= 0.5; }
    return s;
  }
`;

export const oceanVertex = /* glsl */ `
  uniform float uTime;
  uniform float uStorm;
  uniform vec4 uWaves[${WAVE_COUNT}];
  uniform float uOmega[${WAVE_COUNT}];
  uniform vec2 uOrigin;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vHeight;
  varying float vJacobian;

  void main() {
    vec3 p = vec3(position.x + uOrigin.x, 0.0, -position.y + uOrigin.y);
    vec3 disp = vec3(0.0);
    vec3 tangent = vec3(1.0, 0.0, 0.0);
    vec3 binormal = vec3(0.0, 0.0, 1.0);
    float jxx = 1.0, jzz = 1.0, jxz = 0.0;
    for (int i = 0; i < ${WAVE_COUNT}; i++) {
      vec2 d = uWaves[i].xy;
      float a = uWaves[i].z * uStorm;
      float k = uWaves[i].w;
      float f = k * dot(d, p.xz) - uOmega[i] * uTime;
      float q = 0.72 / (k * a * ${WAVE_COUNT}.0 + 1e-4);
      q = min(q, 1.0);
      float s = sin(f), c = cos(f);
      disp.x += q * a * d.x * c;
      disp.z += q * a * d.y * c;
      disp.y += a * s;
      float wa = k * a;
      tangent += vec3(-q * d.x * d.x * wa * s, d.x * wa * c, -q * d.x * d.y * wa * s);
      binormal += vec3(-q * d.x * d.y * wa * s, d.y * wa * c, -q * d.y * d.y * wa * s);
      jxx -= q * d.x * d.x * wa * s;
      jzz -= q * d.y * d.y * wa * s;
      jxz -= q * d.x * d.y * wa * s;
    }
    vec3 world = p + disp;
    vWorld = world;
    vNormal = normalize(cross(binormal, tangent));
    vHeight = disp.y;
    // Jacobian < 1 where the surface folds: that is where waves break and foam forms
    vJacobian = jxx * jzz - jxz * jxz;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

export const oceanFragment = /* glsl */ `
  uniform vec3 uCamera;
  uniform float uTime;
  uniform float uFlash;
  uniform vec3 uFlashPos;
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uFoam;
  uniform vec3 uFog;
  uniform vec3 uHorizon;
  uniform vec2 uWind;
  uniform vec3 uLampPos;
  uniform float uLamp;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vHeight;
  varying float vJacobian;
  ${noise}

  void main() {
    vec3 v = normalize(uCamera - vWorld);
    float dist = length(uCamera - vWorld);

    // fine ripples from wind, fading with distance
    vec2 wp = vWorld.xz * 0.06 + uWind * uTime * 0.6;
    float e = 0.35;
    float n0 = fbm(wp + uTime * 0.25);
    float nx = fbm(wp + vec2(e, 0.0) + uTime * 0.25);
    float nz = fbm(wp + vec2(0.0, e) + uTime * 0.25);
    float detail = (0.9 + length(uWind) * 0.6) * exp(-dist * 0.0012);
    vec3 n = normalize(vNormal + vec3(n0 - nx, 0.0, n0 - nz) * detail * 2.2);

    float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);

    // reflected sky: dark overcast, brightened by lightning near the strike
    vec3 r = reflect(-v, n);
    float up = clamp(r.y, 0.0, 1.0);
    vec3 sky = mix(uHorizon, uFog * 0.7, pow(up, 0.5));
    float flashNear = exp(-length(vWorld.xz - uFlashPos.xz) * 0.0007);
    sky += vec3(0.75, 0.78, 0.95) * uFlash * (0.4 + 1.6 * flashNear);

    // body colour with light passing through thin wave crests (subsurface look)
    vec3 water = mix(uDeep, uShallow, smoothstep(-6.0, 14.0, vHeight));
    float sss = pow(max(dot(v, -normalize(vec3(n.x, 0.25, n.z))), 0.0), 3.0) * smoothstep(0.0, 16.0, vHeight);
    water += vec3(0.05, 0.12, 0.11) * sss * 2.2;

    vec3 col = mix(water, sky, fres);

    // foam where the surface folds, broken up by noise, streaked by wind
    float foamNoise = fbm(vWorld.xz * 0.09 + uWind * uTime * 0.8 + n0 * 2.0);
    float fold = smoothstep(0.75, 0.25, vJacobian);
    float foam = fold * smoothstep(0.35, 0.65, foamNoise + fold * 0.3);
    foam += smoothstep(0.62, 0.8, fbm(vWorld.xz * 0.025 + uTime * 0.03)) * 0.18 * smoothstep(5.0, 15.0, vHeight);
    col = mix(col, uFoam * (0.55 + 0.8 * uFlash), clamp(foam, 0.0, 0.9));

    // specular glints from the lightning
    vec3 l = normalize(uFlashPos - vWorld);
    vec3 h = normalize(l + v);
    col += vec3(1.0, 0.97, 0.9) * pow(max(dot(n, h), 0.0), 220.0) * uFlash * 6.0;

    // warm lamp light from the ark's opening reflected on nearby water
    float lampD = length(uLampPos - vWorld);
    col += vec3(1.0, 0.55, 0.22) * uLamp * 0.35 * fres * exp(-lampD * 0.045);

    // atmospheric perspective into rain and spray
    float fog = 1.0 - exp(-pow(dist * 0.0009, 1.35));
    col = mix(col, uHorizon * (1.0 + uFlash * 1.5), fog);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p;
  }
`;

export const skyFragment = /* glsl */ `
  uniform float uTime;
  uniform float uFlash;
  uniform vec3 uFlashDir;
  uniform float uCloudFlash;
  uniform vec3 uCloudFlashDir;
  uniform vec2 uWind;
  uniform vec3 uHorizon;
  uniform vec3 uTop;
  varying vec3 vDir;
  ${noise}

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec2 uv = d.xz / max(d.y + 0.12, 0.04);
    vec2 drift = uWind * uTime * 0.03 + vec2(uTime * 0.012, 0.004 * uTime);
    float base = fbm(uv * 0.45 + drift);
    float detail = fbm(uv * 1.6 - drift * 1.7 + base);
    float clouds = base * 0.7 + detail * 0.45;
    vec3 col = mix(uHorizon, uTop, smoothstep(-0.02, 0.45, h));
    // heavy, layered storm clouds
    float density = smoothstep(0.35, 0.85, clouds);
    col = mix(col, col * 0.35, density);
    col += vec3(0.08, 0.09, 0.11) * smoothstep(0.55, 0.9, detail) * (1.0 - density) ;

    // lightning: the whole sky glows, most around the strike; clouds light from within
    float nearStrike = pow(max(dot(d, normalize(uFlashDir)), 0.0), 18.0);
    float lit = (0.25 + 0.75 * smoothstep(0.3, 0.8, clouds));
    col += vec3(0.8, 0.82, 1.0) * uFlash * lit * (0.35 + 2.2 * nearStrike);
    float inner = pow(max(dot(d, normalize(uCloudFlashDir)), 0.0), 40.0);
    col += vec3(0.7, 0.72, 0.95) * uCloudFlash * inner * smoothstep(0.4, 0.8, clouds) * 2.5;

    // rain haze at the horizon
    col = mix(col, uHorizon * 1.15, smoothstep(0.12, -0.02, h));
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const rainVertex = /* glsl */ `
  attribute vec3 aBase;
  attribute float aEnd;
  attribute float aLen;
  uniform float uTime;
  uniform vec2 uWind;
  uniform vec3 uCenter;
  varying float vEnd;
  varying float vDepth;
  void main() {
    float span = 520.0;
    float y = mod(aBase.y - uTime * 380.0, span) - span * 0.3;
    vec3 vel = normalize(vec3(uWind.x * 2.4, -1.0, uWind.y * 2.4));
    vec3 p = vec3(aBase.x, y, aBase.z) + vec3(uCenter.x, 0.0, uCenter.z);
    p -= vel * aEnd * aLen;
    vEnd = aEnd;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

export const rainFragment = /* glsl */ `
  uniform float uFlash;
  varying float vEnd;
  varying float vDepth;
  void main() {
    float a = (1.0 - vEnd) * (0.16 + 0.6 * uFlash) * smoothstep(1500.0, 60.0, vDepth);
    gl_FragColor = vec4(vec3(0.72, 0.76, 0.84) * (1.0 + uFlash * 2.0), a);
  }
`;

export const sprayVertex = /* glsl */ `
  attribute float aLife;
  attribute float aSize;
  uniform float uPixelRatio;
  varying float vLife;
  void main() {
    vLife = aLife;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * (420.0 / -mv.z) * (0.4 + aLife);
    gl_Position = projectionMatrix * mv;
  }
`;

export const sprayFragment = /* glsl */ `
  uniform float uFlash;
  varying float vLife;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float a = pow(smoothstep(0.5, 0.0, d), 1.6) * vLife * vLife * 0.12;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vec3(0.82, 0.84, 0.88) * (0.7 + uFlash * 2.0), a);
  }
`;

/** Final look: subtle chromatic fringe, split-tone grade, vignette and animated grain. */
export const gradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uFlash: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uFlash;
    varying vec2 vUv;
    float rand(vec2 co) { return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 c = vUv - 0.5;
      float edge = dot(c, c);
      vec2 off = c * edge * 0.012;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - off).b;
      // split tone: cool shadows, faintly warm highlights
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, col * vec3(0.86, 0.97, 1.08), smoothstep(0.5, 0.0, lum) * 0.6);
      col = mix(col, col * vec3(1.06, 1.0, 0.92), smoothstep(0.45, 1.0, lum) * 0.5);
      // contrast
      col = (col - 0.5) * 1.08 + 0.5;
      // vignette
      col *= mix(1.0, smoothstep(0.85, 0.15, edge * 2.2), 0.55 - uFlash * 0.25);
      // grain
      float g = rand(vUv * vec2(1920.0, 1080.0) + fract(uTime * 13.7)) - 0.5;
      col += g * 0.045;
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};
