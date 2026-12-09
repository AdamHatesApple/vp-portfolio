/**
 * The Flood: a storm-driven ocean, storm sky, rain, spray and lightning, all real-time.
 * Units are cubits (1 cubit ≈ 45 cm). The waves are Gerstner waves; the ark's motion
 * reads the same waves through `waterHeight`, so the hull rides the sea it sits in.
 */
type Three = typeof import("three");
type V3 = import("three").Vector3;

export const G = 9.81 / 0.45; // gravity in cubits / s²

/** [direction (deg; 180 = toward −x, into the bow), wavelength, amplitude at full storm] */
const WAVE_TABLE: Array<[number, number, number]> = [
  [180, 300, 6.2],
  [166, 214, 4.4],
  [196, 158, 3.1],
  [148, 112, 2.0],
  [212, 82, 1.4],
  [174, 56, 0.95],
  [130, 39, 0.62],
  [226, 27, 0.42],
  [186, 19, 0.28],
  [158, 13, 0.18],
];
export const WAVE_COUNT = WAVE_TABLE.length;

export function waveSet() {
  return WAVE_TABLE.map(([deg, len, a], i) => {
    const r = (deg * Math.PI) / 180;
    const k = (2 * Math.PI) / len;
    return { dx: Math.cos(r), dz: Math.sin(r), a, k, w: Math.sqrt(G * k), ph: i * 1.7 };
  });
}

const noise = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = m * p; a *= 0.5; }
    return s;
  }
`;

const waveUniforms = /* glsl */ `
  uniform float uTime;
  uniform float uTravel;
  uniform float uStorm;
  uniform vec4 uWaves[${WAVE_COUNT}];   // dir.x, dir.z, amplitude, k
  uniform vec2 uOmega[${WAVE_COUNT}];   // omega, phase
`;

export const oceanVertex = /* glsl */ `
  ${waveUniforms}
  uniform vec3 uCamera;
  uniform float uDrop;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vHeight;
  varying float vFold;
  void main() {
    vec4 base = modelMatrix * vec4(position, 1.0);
    vec2 p = base.xz;
    float dist = length(p - uCamera.xz);
    vec3 disp = vec3(0.0);
    vec3 n = vec3(0.0, 1.0, 0.0);
    float jxx = 1.0, jzz = 1.0, jxz = 0.0;
    float steep = 0.55 + 0.35 * uStorm;
    for (int i = 0; i < ${WAVE_COUNT}; i++) {
      vec4 w = uWaves[i];
      float k = w.w;
      // short waves fade with distance (their detail is carried by the normal map)
      float fade = smoothstep(9.0 / k * 6.0 + 120.0, 9.0 / k, dist);
      float a = w.z * uStorm * fade;
      vec2 d = w.xy;
      float th = k * dot(d, p + vec2(uTravel, 0.0)) - uOmega[i].x * uTime + uOmega[i].y;
      float q = steep / (k * max(w.z * uStorm, 0.001) * ${WAVE_COUNT}.0);
      q = min(q, 1.0) * fade;
      float s = sin(th), c = cos(th);
      disp.x += q * a * d.x * c;
      disp.z += q * a * d.y * c;
      disp.y += a * s;
      float wa = k * a;
      n.x -= d.x * wa * c;
      n.z -= d.y * wa * c;
      n.y -= q * wa * s;
      jxx -= q * d.x * d.x * wa * s;
      jzz -= q * d.y * d.y * wa * s;
      jxz -= q * d.x * d.y * wa * s;
    }
    vec3 world = vec3(p.x, base.y - uDrop, p.y) + disp;
    vWorld = world;
    vNormal = normalize(n);
    vHeight = disp.y;
    vFold = jxx * jzz - jxz * jxz; // < 1 where the surface folds over: breaking crests
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

export const oceanFragment = /* glsl */ `
  uniform float uTime;
  uniform float uStorm;
  uniform vec3 uCamera;
  uniform float uFlash;
  uniform vec3 uFlashDir;
  uniform vec3 uSkyLow;
  uniform vec3 uSkyHigh;
  uniform vec3 uGlow;
  uniform vec3 uHaze;
  uniform float uDay;
  uniform vec3 uSunDir;
  uniform mat4 uArkInv;
  uniform float uHull[80];
  uniform vec2 uHullRange;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vHeight;
  varying float vFold;
  ${noise}
  float hullW(float x) {
    float f = (x - uHullRange.x) / (uHullRange.y - uHullRange.x) * 79.0;
    if (f < 0.0 || f > 79.0) return -1.0;
    int i = int(floor(f));
    return mix(uHull[i], uHull[min(i + 1, 79)], fract(f));
  }
  void main() {
    // the hull keeps the sea out
    vec3 local = (uArkInv * vec4(vWorld, 1.0)).xyz;
    if (abs(local.z) < hullW(local.x) - 0.25 && local.y < 40.0) discard;

    vec3 toCam = uCamera - vWorld;
    float dist = length(toCam);
    vec3 v = toCam / dist;

    // wind ripples and chop: two scrolling layers, stretched along the wind
    // stretched across the wind (wind blows toward −x), so the chop reads as wind-driven
    vec2 wp = vWorld.xz * vec2(0.09, 0.2);
    float t = uTime;
    float e = 0.15;
    vec2 o1 = vec2(t * 0.6, t * 0.07), o2 = vec2(t * 0.9, -t * 0.2);
    float h0 = fbm(wp + o1) + 0.6 * fbm(wp * 3.1 + o2);
    float hx = fbm(wp + vec2(e, 0.0) + o1) + 0.6 * fbm((wp + vec2(e, 0.0)) * 3.1 + o2);
    float hz = fbm(wp + vec2(0.0, e) + o1) + 0.6 * fbm((wp + vec2(0.0, e)) * 3.1 + o2);
    float detail = (0.35 + 0.9 * uStorm) * exp(-dist * 0.0022);
    vec3 n = normalize(vNormal + vec3(h0 - hx, 0.0, h0 - hz) * detail * 1.6);

    float fres = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);

    // reflected sky; lightning lights the whole sky and most toward the strike
    vec3 r = reflect(-v, n);
    float up = clamp(r.y, 0.0, 1.0);
    vec3 sky = mix(uSkyLow, uSkyHigh, pow(up, 0.6));
    sky += uGlow * pow(1.0 - up, 6.0) * 0.6 * (1.0 - uStorm);
    sky += vec3(0.62, 0.68, 0.9) * uFlash * (0.1 + 0.9 * pow(max(dot(r, uFlashDir), 0.0), 10.0));

    // body: near black; light passes through the thin tops of steep waves
    vec3 deep = mix(vec3(0.003, 0.010, 0.013), vec3(0.012, 0.05, 0.075), uDay);
    vec3 scatter = mix(vec3(0.008, 0.032, 0.034), vec3(0.02, 0.09, 0.1), uDay);
    float crest = smoothstep(-2.0, 12.0, vHeight);
    vec3 water = deep + scatter * crest * crest * (0.35 + 0.65 * pow(max(dot(v, vec3(-n.x, 0.2, -n.z)), 0.0), 2.0));
    water += scatter * uFlash * 1.5 * crest;
    vec3 col = mix(water, sky, fres);

    // foam: breaking crests where the surface folds, streaked by the wind, plus old foam patches
    float fold = smoothstep(0.9, 0.35, vFold) * uStorm;
    float streak = fbm(vWorld.xz * vec2(0.012, 0.06) + vec2(t * 0.05, 0.0));
    float cells = fbm(vWorld.xz * vec2(0.08, 0.14) + vec2(t * 0.3, t * 0.04) + h0 * 1.2);
    float lace = smoothstep(0.42, 0.6, cells) * (1.0 - smoothstep(0.6, 0.75, cells));
    float foam = fold * smoothstep(0.35, 0.62, cells + fold * 0.3);
    foam += uStorm * smoothstep(0.66, 0.8, streak) * lace * 0.35;
    foam += uStorm * smoothstep(9.0, 16.0, vHeight) * smoothstep(0.45, 0.7, cells) * 0.4;
    foam = clamp(foam, 0.0, 1.0) * exp(-dist * 0.0009);
    vec3 foamCol = vec3(0.16, 0.175, 0.185) * (0.7 + 0.3 * up) + vec3(0.7, 0.75, 0.9) * uFlash * 0.8;
    col = mix(col, foamCol, foam * 0.8);

    // glints where lightning catches the water
    vec3 hv = normalize(uFlashDir + v);
    col += vec3(1.0, 0.98, 0.94) * pow(max(dot(n, hv), 0.0), 300.0) * uFlash * 1.2;
    // sun glitter once the sky clears
    col += vec3(1.0, 0.93, 0.8) * pow(max(dot(n, normalize(uSunDir + v)), 0.0), 400.0) * uDay * 3.0;

    // spray and rain thicken toward the horizon
    float haze = 1.0 - exp(-pow(dist * (0.00055 + 0.0006 * uStorm) * (1.0 - 0.6 * uDay), 1.25));
    col = mix(col, uHaze * (1.0 + uFlash * 1.2), haze);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position.z = gl_Position.w;
  }
`;

export const skyFragment = /* glsl */ `
  uniform float uTime;
  uniform float uStorm;
  uniform float uFlash;
  uniform vec3 uFlashDir;
  uniform float uCloudFlash;
  uniform vec3 uCloudFlashDir;
  uniform vec3 uSkyLow;
  uniform vec3 uSkyHigh;
  uniform vec3 uGlow;
  uniform vec3 uHaze;
  uniform float uDay;
  uniform vec3 uSunDir;
  uniform float uRainbow;
  varying vec3 vDir;
  // rough spectral colour for t: 0 violet – 1 red
  vec3 spectrum(float t) {
    float h = (1.0 - t) * 0.78;
    vec3 c = clamp(abs(fract(h + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
    return c * smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.85, t);
  }
  ${noise}
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec2 uv = d.xz / max(h + 0.1, 0.03);
    vec2 drift = vec2(-uTime * (0.012 + 0.03 * uStorm), uTime * 0.004);
    float base = fbm(uv * 0.35 + drift);
    float billow = fbm(uv * 1.1 + drift * 1.8 + base * 1.4);
    float scud = fbm(uv * 2.6 + drift * 4.0);
    float clouds = base * 0.65 + billow * 0.45;
    // after the Flood: a bank of cumulus gathers round the sun, so it shines from behind cloud
    float sd = max(dot(d, uSunDir), 0.0);
    clouds += (fbm(uv * 4.3 + drift * 3.0 + billow) - 0.5) * 0.2 * uDay; // torn, wind-eroded edges
    float cover = mix(mix(0.25, 0.95, uStorm), 0.1 + 0.62 * pow(sd, 5.0), uDay);
    float density = smoothstep(0.75 - cover * 0.45, 1.0 - cover * 0.35, clouds);

    vec3 col = mix(uSkyLow, uSkyHigh, smoothstep(-0.02, 0.5, h));
    // where the clouds part (as the storm passes), warm light breaks through
    col += uGlow * (1.0 - density) * (0.25 + 0.75 * smoothstep(0.35, 0.0, h)) * (1.0 - uStorm * 0.85) * (1.0 - uDay * 0.85);
    // heavy, layered undersides; torn scud racing low
    vec3 cloudCol = mix(uSkyLow * 0.55, uSkyHigh * 1.25, smoothstep(0.45, 0.95, billow));
    // fair-weather cumulus: sunlit tops, soft grey bellies
    float sunSide = 0.5 + 0.5 * dot(normalize(vec3(d.x, 0.0, d.z) + 1e-4), normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + 1e-4));
    vec3 dayCloud = mix(vec3(0.62, 0.66, 0.72), vec3(1.05, 1.0, 0.94), smoothstep(0.4, 0.95, billow) * (0.6 + 0.4 * sunSide));
    // toward the sun the clouds are backlit: grey-blue cores, thin edges blazing (a silver lining)
    float back = pow(sd, 3.0);
    dayCloud = mix(dayCloud, vec3(0.42, 0.45, 0.53) * (0.8 + 0.4 * billow), back * smoothstep(0.35, 0.95, density));
    dayCloud += vec3(1.9, 1.55, 1.05) * pow(sd, 10.0) * (1.0 - smoothstep(0.08, 0.6, density)) * 1.4;
    cloudCol = mix(cloudCol, dayCloud, uDay);
    col = mix(col, cloudCol, density * mix(1.0, 0.85, uDay));
    col = mix(col, uSkyLow * 0.4, smoothstep(0.6, 0.85, scud) * uStorm * smoothstep(0.35, 0.02, h) * 0.7);

    // lightning: the cloud deck lights from within, brightest at the strike
    float near = pow(max(dot(d, uFlashDir), 0.0), 12.0);
    float lit = 0.3 + 0.7 * smoothstep(0.4, 0.85, clouds);
    col += vec3(0.68, 0.72, 1.0) * uFlash * lit * (0.3 + 2.6 * near);
    float inner = pow(max(dot(d, uCloudFlashDir), 0.0), 30.0);
    col += vec3(0.6, 0.64, 0.95) * uCloudFlash * inner * smoothstep(0.45, 0.85, billow) * 3.0;

    // rain curtains hanging from the cloud base
    float shafts = smoothstep(0.45, 0.8, fbm(vec2(atan(d.z, d.x) * 9.0 + uTime * 0.05, 0.5)));
    col = mix(col, uHaze * (1.0 + uFlash * 2.0), shafts * uStorm * smoothstep(0.22, 0.0, h) * 0.55);
    // after the Flood: the sun, the last rain moving off, the bow in the cloud (Gen 9:13)
    if (uDay > 0.001) {
      float sunVis = 1.0 - smoothstep(0.3, 0.75, density);
      col += vec3(1.0, 0.86, 0.62) * (pow(sd, 8.0) * 0.12 + pow(sd, 80.0) * 0.45 * (0.3 + 0.7 * sunVis) + pow(sd, 2500.0) * 40.0 * sunVis) * uDay;
      // shafts of light fanning out from behind the cloud (crepuscular rays)
      vec3 sx = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.0)));
      vec3 sy = cross(sx, uSunDir);
      float sang = atan(dot(d, sy), dot(d, sx));
      float shafts2 = smoothstep(0.42, 0.9, fbm(vec2(sang * 9.0, uTime * 0.025))) * smoothstep(0.55, 0.0, fbm(vec2(sang * 3.0 + 5.0, 1.0)) - 0.2);
      col += vec3(1.0, 0.84, 0.55) * shafts2 * pow(sd, 4.0) * (1.0 - pow(sd, 400.0)) * (1.0 - density * 0.6) * 0.55 * uDay;
      vec3 anti = -uSunDir;
      float ca = dot(d, anti);
      // the departing storm: grey rain behind the bow, low in the sky opposite the sun
      float away = smoothstep(0.2, 0.9, dot(normalize(vec3(d.x, 0.0, d.z) + 1e-4), normalize(vec3(anti.x, 0.0, anti.z))));
      float rainWall = away * smoothstep(0.55, 0.0, h) * (0.55 + 0.45 * fbm(vec2(atan(d.z, d.x) * 6.0, h * 3.0) + uTime * 0.01));
      col = mix(col, vec3(0.34, 0.38, 0.45), rainWall * uDay * 0.55);
      // rays from the sun's side, converging on the antisolar point (anticrepuscular rays)
      vec3 ax = normalize(cross(anti, vec3(0.0, 1.0, 0.0)));
      vec3 ay = cross(ax, anti);
      float ang = atan(dot(d, ay), dot(d, ax));
      float rays = smoothstep(0.45, 0.85, fbm(vec2(ang * 7.0, uTime * 0.02)));
      col += vec3(1.0, 0.9, 0.7) * rays * 0.035 * uDay * smoothstep(-0.2, 0.6, ca) * smoothstep(-0.02, 0.25, h);
      // rainbow: primary 40.6°–42.4°, secondary 50°–53.5° (colours reversed), dark band between
      float th = degrees(acos(clamp(ca, -1.0, 1.0)));
      float vis = uRainbow * smoothstep(-0.01, 0.06, h) * (0.55 + 0.45 * rainWall / max(away, 0.3));
      vec3 bow1 = spectrum((th - 40.2) / 2.6);
      vec3 bow2 = spectrum(1.0 - (th - 50.0) / 3.8) * 0.3;
      col *= 1.0 - vis * 0.12 * smoothstep(42.0, 43.0, th) * smoothstep(50.5, 49.5, th);
      col *= 1.0 + vis * 0.1 * smoothstep(40.0, 30.0, th) * smoothstep(5.0, 25.0, th);
      col += (bow1 + bow2) * vis * 0.32;
    }
    col = mix(col, uHaze * (1.0 + uFlash * 1.5), smoothstep(0.08, -0.03, h));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const rainVertex = /* glsl */ `
  attribute vec3 aBase;
  attribute float aEnd;
  attribute float aBright;
  uniform float uTime;
  uniform vec3 uWind;
  uniform vec3 uCenter;
  uniform vec3 uBox;
  varying float vEnd;
  varying float vDepth;
  varying float vBright;
  void main() {
    vBright = aBright;
    vec3 vel = vec3(uWind.x, -55.0, uWind.z);
    vec3 p = aBase + vel * uTime;
    p = mod(p - uCenter + uBox * 0.5, uBox) - uBox * 0.5 + uCenter;
    p -= normalize(vel) * aEnd * 2.8;
    vEnd = aEnd;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const rainFragment = /* glsl */ `
  uniform float uOpacity;
  uniform float uFlash;
  varying float vEnd;
  varying float vDepth;
  varying float vBright;
  void main() {
    float a = (1.0 - vEnd) * vBright * uOpacity * (0.12 + 0.6 * uFlash) * smoothstep(1.0, 6.0, vDepth) * smoothstep(140.0, 30.0, vDepth);
    gl_FragColor = vec4(vec3(0.7, 0.75, 0.82) * (1.0 + uFlash * 2.5), a);
  }
`;

const sprayVertex = /* glsl */ `
  attribute float aLife;
  attribute float aSize;
  attribute float aSeed;
  uniform float uPixelRatio;
  uniform float uViewport;
  varying float vLife;
  varying float vSeed;
  void main() {
    vLife = aLife;
    vSeed = aSeed;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = min(aSize * (1.6 - aLife * 0.6) * uViewport / -mv.z, 512.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const sprayFragment = /* glsl */ `
  uniform float uFlash;
  uniform float uOpacity;
  varying float vLife;
  varying float vSeed;
  ${noise}
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float n = fbm(gl_PointCoord * 2.2 + vSeed * 17.0 + vLife * 0.6);
    float a = pow(smoothstep(0.5, 0.0, d), 1.6) * smoothstep(0.25, 0.75, n + 0.25 - d * 0.3) * vLife * uOpacity;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vec3(0.42, 0.46, 0.5) * (0.7 + n * 0.4 + uFlash * 0.8), a * 0.12);
  }
`;

/** Branching lightning bolt (midpoint displacement) as a list of polylines. */
function boltPaths(THREE: Three, from: V3, to: V3) {
  const paths: V3[][] = [];
  const grow = (a: V3, b: V3, depth: number, spread: number) => {
    let pts = [a.clone(), b.clone()];
    let off = a.distanceTo(b) * spread;
    for (let gen = 0; gen < 7; gen++) {
      const next: V3[] = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const mid = pts[i].clone().lerp(pts[i + 1], 0.5);
        mid.x += (Math.random() - 0.5) * off;
        mid.z += (Math.random() - 0.5) * off * 0.6;
        mid.y += (Math.random() - 0.5) * off * 0.25;
        next.push(pts[i], mid);
      }
      next.push(pts[pts.length - 1]);
      pts = next;
      off *= 0.55;
    }
    paths.push(pts);
    if (depth > 0) {
      const branches = 2 + Math.floor(Math.random() * 3);
      for (let k = 0; k < branches; k++) {
        const start = pts[Math.floor(pts.length * (0.15 + Math.random() * 0.5))];
        const dir = b.clone().sub(a).normalize();
        const end = start.clone().add(
          new THREE.Vector3(dir.x + (Math.random() - 0.5) * 1.4, dir.y * 0.6, dir.z + (Math.random() - 0.5) * 0.6)
            .normalize()
            .multiplyScalar(a.distanceTo(b) * (0.15 + Math.random() * 0.25)),
        );
        grow(start, end, depth - 1, 0.25);
      }
    }
  };
  grow(from, to, 2, 0.2);
  return paths;
}

export type StormFrame = {
  time: number;
  dt: number;
  storm: number; // 0 calm (after the Flood) – 1 raging
  outside: number; // 0 inside the ark – 1 out on the sea
  drop: number; // the sea sinks away for the cutaway diagram
  camera: import("three").PerspectiveCamera;
  arkMatrix: import("three").Matrix4;
  day?: number; // 0 storm light – 1 clear sky after the Flood
  rainbow?: number;
};

export function createStorm(
  THREE: Three,
  scene: import("three").Scene,
  opts: { small: boolean; pixelRatio: number; hull: number[]; hullRange: [number, number] },
) {
  const waves = waveSet();
  const skyLow = new THREE.Color("#1a1d22");
  const skyHigh = new THREE.Color("#0b0c0f");
  const glow = new THREE.Color("#8a6a3c");
  const haze = new THREE.Color("#1c1f24");
  const dayLow = new THREE.Color("#a9c8e2");
  const dayHigh = new THREE.Color("#1d55a6");
  const dayHaze = new THREE.Color("#a8bfd2");
  const dayGlow = new THREE.Color("#c99a5a");

  const shared = {
    uTime: { value: 0 },
    uTravel: { value: 0 },
    uStorm: { value: 1 },
    uWaves: { value: waves.map((w) => new THREE.Vector4(w.dx, w.dz, w.a, w.k)) },
    uOmega: { value: waves.map((w) => new THREE.Vector2(w.w, w.ph)) },
    uFlash: { value: 0 },
    uFlashDir: { value: new THREE.Vector3(0.3, 0.5, 0.8).normalize() },
    uCloudFlash: { value: 0 },
    uCloudFlashDir: { value: new THREE.Vector3(-0.4, 0.4, 0.8).normalize() },
    uSkyLow: { value: skyLow.clone() },
    uSkyHigh: { value: skyHigh.clone() },
    uGlow: { value: glow.clone() },
    uHaze: { value: haze.clone() },
    uDay: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.68, 0.174, -0.712).normalize() },
    uRainbow: { value: 0 },
  };

  // --- Ocean: a grid dense near the camera, coarse toward the horizon -----
  const N = opts.small ? 220 : 360;
  const R = 3200;
  const a = 0.05;
  const map = (u: number) => R * (a * u + (1 - a) * u * u * u);
  const step = map(2 / N) - map(0);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array((N + 1) * (N + 1) * 3);
  for (let i = 0, k = 0; i <= N; i++)
    for (let j = 0; j <= N; j++, k++) {
      pos[k * 3] = map((i / N) * 2 - 1);
      pos[k * 3 + 2] = map((j / N) * 2 - 1);
    }
  const idx: number[] = [];
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const p0 = i * (N + 1) + j;
      idx.push(p0, p0 + 1, p0 + N + 1, p0 + 1, p0 + N + 2, p0 + N + 1);
    }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const oceanU = {
    ...shared,
    uCamera: { value: new THREE.Vector3() },
    uDrop: { value: 0 },
    uArkInv: { value: new THREE.Matrix4() },
    uHull: { value: opts.hull },
    uHullRange: { value: new THREE.Vector2(...opts.hullRange) },
  };
  const ocean = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: oceanU, vertexShader: oceanVertex, fragmentShader: oceanFragment }));
  ocean.frustumCulled = false;
  scene.add(ocean);

  // --- Sky ---------------------------------------------------------------
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(6000, 48, 24),
    new THREE.ShaderMaterial({ uniforms: shared, vertexShader: skyVertex, fragmentShader: skyFragment, side: THREE.BackSide, depthWrite: false, fog: false }),
  );
  scene.add(sky);

  // --- Rain around the camera ------------------------------------------------
  const DROPS = opts.small ? 2500 : 6000;
  const box = new THREE.Vector3(160, 90, 160);
  const rBase = new Float32Array(DROPS * 6);
  const rEnd = new Float32Array(DROPS * 2);
  const rBright = new Float32Array(DROPS * 2);
  for (let i = 0; i < DROPS; i++) {
    const x = (Math.random() - 0.5) * box.x;
    const y = (Math.random() - 0.5) * box.y;
    const z = (Math.random() - 0.5) * box.z;
    rBase.set([x, y, z, x, y, z], i * 6);
    rEnd[i * 2 + 1] = 1;
    rBright[i * 2] = rBright[i * 2 + 1] = 0.25 + Math.random() * Math.random() * 1.2;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DROPS * 6), 3));
  rainGeo.setAttribute("aBase", new THREE.BufferAttribute(rBase, 3));
  rainGeo.setAttribute("aEnd", new THREE.BufferAttribute(rEnd, 1));
  rainGeo.setAttribute("aBright", new THREE.BufferAttribute(rBright, 1));
  const rainU = {
    uTime: { value: 0 },
    uWind: { value: new THREE.Vector3(-26, 0, 6) },
    uCenter: { value: new THREE.Vector3() },
    uBox: { value: box },
    uOpacity: { value: 1 },
    uFlash: shared.uFlash,
  };
  const rain = new THREE.LineSegments(
    rainGeo,
    new THREE.ShaderMaterial({ uniforms: rainU, vertexShader: rainVertex, fragmentShader: rainFragment, transparent: true, depthWrite: false }),
  );
  rain.frustumCulled = false;
  scene.add(rain);

  // --- Spray: torn off the crests and thrown up where the bow meets the sea --
  const SPRAY = opts.small ? 700 : 1800;
  const sPos = new Float32Array(SPRAY * 3);
  const sVel = new Float32Array(SPRAY * 3);
  const sLife = new Float32Array(SPRAY);
  const sSize = new Float32Array(SPRAY);
  const sSeed = new Float32Array(SPRAY);
  for (let i = 0; i < SPRAY; i++) sSeed[i] = Math.random();
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
  sprayGeo.setAttribute("aLife", new THREE.BufferAttribute(sLife, 1));
  sprayGeo.setAttribute("aSize", new THREE.BufferAttribute(sSize, 1));
  sprayGeo.setAttribute("aSeed", new THREE.BufferAttribute(sSeed, 1));
  const sprayU = { uPixelRatio: { value: opts.pixelRatio }, uViewport: { value: 800 }, uFlash: shared.uFlash, uOpacity: { value: 1 } };
  const spray = new THREE.Points(
    sprayGeo,
    new THREE.ShaderMaterial({ uniforms: sprayU, vertexShader: sprayVertex, fragmentShader: sprayFragment, transparent: true, depthWrite: false }),
  );
  spray.frustumCulled = false;
  scene.add(spray);
  let cursor = 0;
  const emit = (x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number) => {
    const i = cursor;
    cursor = (cursor + 1) % SPRAY;
    sPos.set([x, y, z], i * 3);
    sVel.set([vx, vy, vz], i * 3);
    sLife[i] = 1;
    sSize[i] = size;
  };

  // --- Lightning -------------------------------------------------------------
  const boltGroup = new THREE.Group();
  scene.add(boltGroup);
  const boltCore = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 7, 9), transparent: true, opacity: 0, depthWrite: false, fog: false });
  const boltHalo = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.95, 1.7), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const flashLight = new THREE.DirectionalLight("#dfe5ff", 0);
  scene.add(flashLight);
  scene.add(flashLight.target);
  const clearBolt = () => {
    boltGroup.children.forEach((c) => (c as import("three").Mesh).geometry.dispose());
    boltGroup.clear();
  };
  let flash = 0;
  let cloudFlash = 0;
  let nextStrike = 3;
  let nextCloud = 0.8;
  let lastCam: import("three").PerspectiveCamera | null = null;
  const strike = () => {
    const cam = lastCam;
    if (!cam) return;
    clearBolt();
    // somewhere ahead of the camera, far out on the sea
    const fwd = new THREE.Vector3();
    cam.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    const side = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const target = cam.position
      .clone()
      .addScaledVector(fwd, 900 + Math.random() * 1400)
      .addScaledVector(side, (Math.random() - 0.5) * 1600)
      .setY(0);
    const from = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 500, 1200 + Math.random() * 400, (Math.random() - 0.5) * 300));
    boltPaths(THREE, from, target).forEach((pts, i) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const radius = i === 0 ? 2.4 : 1.0;
      boltGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 2, radius, 4, false), boltCore));
      boltGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length, radius * 6, 6, false), boltHalo));
    });
    flash = 1;
    shared.uFlashDir.value.copy(from.clone().lerp(target, 0.35).sub(cam.position).normalize());
    flashLight.position.copy(from);
    flashLight.target.position.copy(cam.position);
  };

  // --- Per-frame ------------------------------------------------------------
  let travel = 0;
  const tmp = new THREE.Vector3();
  const local = new THREE.Vector3();
  const waterHeight = (x: number, z: number, t: number) => {
    let h = 0;
    const s = shared.uStorm.value;
    for (const w of waves) h += w.a * s * Math.sin(w.k * (w.dx * (x + travel) + w.dz * z) - w.w * t + w.ph);
    return h;
  };

  const update = (f: StormFrame) => {
    const { time, dt, storm, outside, camera } = f;
    lastCam = camera;
    travel += dt * 12; // the ark drives on into the waves
    shared.uTime.value = time;
    shared.uTravel.value = travel;
    shared.uStorm.value = storm;

    // weather: storm sky, or the clearing after the Flood
    const s = storm;
    shared.uSkyLow.value.copy(skyLow).lerp(new THREE.Color("#4a4640"), 1 - s);
    shared.uSkyHigh.value.copy(skyHigh).lerp(new THREE.Color("#1d2230"), 1 - s);
    shared.uHaze.value.copy(haze).lerp(new THREE.Color("#3a3833"), 1 - s);
    shared.uGlow.value.copy(glow).multiplyScalar(0.3 + (1 - s) * 1.4);
    const day = f.day ?? 0;
    shared.uDay.value = day;
    shared.uRainbow.value = f.rainbow ?? 0;
    if (day > 0) {
      shared.uSkyLow.value.lerp(dayLow, day);
      shared.uSkyHigh.value.lerp(dayHigh, day);
      shared.uHaze.value.lerp(dayHaze, day);
      shared.uGlow.value.lerp(dayGlow, day);
    }

    // lightning: often in the storm, never after it
    if (storm > 0.45 && outside > 0.2) {
      nextStrike -= dt;
      nextCloud -= dt;
      if (nextStrike <= 0) {
        strike();
        nextStrike = 4 + Math.random() * 6 * (1.6 - storm);
      }
      if (nextCloud <= 0) {
        cloudFlash = 0.6 + Math.random() * 0.6;
        shared.uCloudFlashDir.value.set(Math.random() - 0.5, 0.2 + Math.random() * 0.4, Math.random() - 0.5).normalize();
        nextCloud = 0.6 + Math.random() * 2.2;
      }
    }
    flash = Math.max(0, flash - dt * 1.6);
    cloudFlash = Math.max(0, cloudFlash - dt * 3.5);
    const flicker = flash > 0 ? flash * (0.5 + 0.5 * Math.abs(Math.sin(time * 53) * Math.sin(time * 17))) : 0;
    shared.uFlash.value = flicker * outside;
    shared.uCloudFlash.value = cloudFlash * outside;
    boltCore.opacity = (flash > 0.55 ? 1 : flash * 1.6) * outside;
    boltHalo.opacity = flicker * 0.45 * outside;
    if (flash <= 0 && boltGroup.children.length) clearBolt();
    flashLight.intensity = flicker * 3.5 * outside;

    // ocean follows the camera in steps of its finest cell, so it doesn't swim
    ocean.position.set(Math.round(camera.position.x / step) * step, 0, Math.round(camera.position.z / step) * step);
    oceanU.uCamera.value.copy(camera.position);
    oceanU.uDrop.value = f.drop;
    oceanU.uArkInv.value.copy(f.arkMatrix).invert();
    sky.position.copy(camera.position);

    // rain
    rainU.uTime.value = time;
    rainU.uCenter.value.copy(camera.position);
    rainU.uOpacity.value = outside * (0.25 + 0.75 * storm) * (1 - day);
    rain.visible = rainU.uOpacity.value > 0.01;

    // spray from the bow where it slams into the waves, and spindrift off the crests
    if (storm > 0.3 && outside > 0.1) {
      const m = f.arkMatrix;
      for (let k = 0; k < 5; k++) {
        const bx = 95 + Math.random() * 60;
        const sideZ = (Math.random() < 0.5 ? -1 : 1) * (Math.max(0, 1 - Math.pow((bx - 96) / 60, 2)) * 25 + 1);
        tmp.set(bx, 13, sideZ).applyMatrix4(m);
        const wh = waterHeight(tmp.x, tmp.z, time) - f.drop;
        if (tmp.y < wh + 3 && Math.random() < storm) {
          local.set(Math.sign(sideZ) * 0.4, 1, 0);
          emit(tmp.x, wh + 1, tmp.z, -14 + Math.random() * 8, 14 + Math.random() * 22 * storm, sideZ * 0.5 + (Math.random() - 0.5) * 10, 18 + Math.random() * 30);
        }
      }
      const n = Math.floor(storm * (opts.small ? 3 : 7));
      for (let k = 0; k < n; k++) {
        const ang = Math.random() * Math.PI * 2;
        const rr = 40 + Math.random() * 500;
        const x = camera.position.x + Math.cos(ang) * rr;
        const z = camera.position.z + Math.sin(ang) * rr;
        const h = waterHeight(x, z, time);
        if (h > 6 * storm) emit(x, h - f.drop, z, -22 - Math.random() * 18, 4 + Math.random() * 8, 4 + Math.random() * 4, 14 + Math.random() * 24);
      }
    }
    for (let i = 0; i < SPRAY; i++) {
      if (sLife[i] <= 0) continue;
      sVel[i * 3 + 1] -= 30 * dt;
      sVel[i * 3] += (-20 - sVel[i * 3]) * dt * 0.8; // wind drag
      sPos[i * 3] += sVel[i * 3] * dt;
      sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt;
      sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
      sLife[i] = Math.max(0, sLife[i] - dt * 0.4);
    }
    sprayGeo.attributes.position.needsUpdate = true;
    sprayGeo.attributes.aLife.needsUpdate = true;
    sprayGeo.attributes.aSize.needsUpdate = true;
    sprayU.uOpacity.value = outside;
    sprayU.uViewport.value = (window.innerHeight / (2 * Math.tan((camera.fov * Math.PI) / 360))) * opts.pixelRatio * 0.22;
  };

  const dispose = () => {
    clearBolt();
    [geo, rainGeo, sprayGeo].forEach((g) => g.dispose());
    boltCore.dispose();
    boltHalo.dispose();
  };

  return { update, strike, waterHeight, dispose, flashLight, uniforms: shared };
}
