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
  uniform float uTravel;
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

    // the hull parts the sea: white water hugging the sides, a bow wave spreading in two arms
    // (about the Kelvin angle, 19.5°), and a churned wake behind the stern
    {
      float bowX = uHullRange.y, sternX = uHullRange.x;
      float hw = hullW(local.x);
      float sideD = max(abs(local.z) - max(hw, 0.0), 0.0);
      float aft = clamp((bowX - local.x) / (bowX - sternX), 0.0, 1.0);
      vec2 wq = vec2(vWorld.x + uTravel, vWorld.z);
      float n1 = fbm(wq * 0.16 + vec2(t * 0.5, t * 0.1));
      float n2 = fbm(wq * 0.55 - vec2(t * 1.1, 0.0));
      float band = hw > 0.0 ? exp(-sideD / mix(10.0, 4.0, aft)) * mix(1.2, 0.6, aft) : 0.0;
      float behind = max(bowX - local.x, 0.0);
      float armZ = behind * 0.354 + 3.0;
      float arm = exp(-pow((abs(local.z) - armZ) / (2.5 + behind * 0.05), 2.0))
        * smoothstep(bowX + 6.0, bowX - 6.0, local.x) * exp(-behind * 0.005);
      float wakeLen = max(sternX - local.x, 0.0);
      float wake = step(local.x, sternX) * exp(-pow(local.z / (8.0 + wakeLen * 0.22), 2.0)) * exp(-wakeLen * 0.007);
      // where a wave stands up the hull, the white water is thickest
      float slam = smoothstep(4.0, 12.0, vHeight) * band;
      float part = (band + arm * 0.8 + wake * 0.75 + slam) * uStorm;
      float lacy = smoothstep(0.3, 0.75, n1 + n2 * 0.55 + part * 0.35 - 0.25);
      float wf = clamp(part * lacy * 1.5, 0.0, 1.0) * exp(-dist * 0.0007);
      col = mix(col, foamCol * 1.3, wf * 0.92);
    }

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

const WATERLINE = 13; // cubits above the keel, as in blender/build_ark.py

// Spray is water, not smoke. A hit throws a white sheet of water (kind 2) that tears into
// droplets (kind 0) and leaves a drifting mist (kind 1). Sheets and drops are drawn as
// motion-blurred streaks; everything scatters the moonlight forward, so spray seen against the
// moon glows and spray seen with the moon behind you is dim, as real spray does.
const sprayVertex = /* glsl */ `
  attribute vec3 aVel;
  attribute float aLife;
  attribute float aSize;
  attribute float aSeed;
  attribute float aKind;
  uniform float uViewport;
  uniform vec2 uRes;
  uniform vec3 uMoonDir;
  varying float vLife;
  varying float vSeed;
  varying float vKind;
  varying vec2 vDir;
  varying float vRad;
  varying float vPx;
  varying float vScatter;
  void main() {
    vLife = aLife;
    vSeed = aSeed;
    vKind = aKind;
    vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
    vScatter = 0.35 + 2.2 * pow(max(dot(normalize(wp - cameraPosition), uMoonDir), 0.0), 5.0);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec4 c0 = projectionMatrix * mv;
    float grow = aKind > 1.5 ? (1.0 + (1.0 - aLife) * 0.8) : aKind > 0.5 ? (1.0 + (1.0 - aLife) * 1.8) : 1.0; // sheets spread as they tear
    float r = aSize * grow * uViewport / max(-mv.z, 0.5);
    float expo = aKind > 1.5 ? 0.03 : aKind > 0.5 ? 0.6 : 0.012;
    vec4 c1 = projectionMatrix * modelViewMatrix * vec4(position - aVel * expo, 1.0);
    vec2 n0 = c0.xy / c0.w, n1 = c1.xy / max(c1.w, 0.001);
    vec2 d = (n1 - n0) * 0.5 * uRes;
    float len = min(length(d), 160.0);
    d = len > 0.001 ? normalize(d) * len : vec2(0.0);
    float rp = max(r, 0.7);
    float size = 2.0 * rp + len + 2.0;
    gl_PointSize = min(size, 384.0);
    vec2 mid = (n0 + n0 + d / (0.5 * uRes)) * 0.5;
    gl_Position = vec4(mid * c0.w, c0.z, c0.w);
    vDir = vec2(d.x, -d.y) / size * 0.5; // gl_PointCoord runs downward
    vRad = rp / size;
    vPx = r;
  }
`;
const sprayFragment = /* glsl */ `
  uniform float uFlash;
  uniform float uOpacity;
  varying float vLife;
  varying float vSeed;
  varying float vKind;
  varying vec2 vDir;
  varying float vRad;
  varying float vPx;
  varying float vScatter;
  ${noise}
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    vec3 lit = vec3(0.36, 0.4, 0.45) * (vScatter + uFlash * 3.0);
    // distance to the streak (a capsule from head to tail)
    float h = clamp(dot(p + vDir, 2.0 * vDir) / max(dot(2.0 * vDir, 2.0 * vDir), 1e-5), 0.0, 1.0);
    vec2 q = p + vDir - 2.0 * vDir * h;
    float dist = length(q) / vRad;
    float a;
    if (vKind > 0.5 && vKind < 1.5) {
      // mist: fine spray blown flat by the wind; grainy (a haze of drops), not a smooth puff
      float grain = hash(floor(gl_FragCoord.xy * 0.7) + floor(vSeed * 97.0));
      float soft = exp(-dist * dist * 2.2);
      float m = soft * (0.35 + 0.65 * grain) * smoothstep(0.0, 0.3, vLife) * vLife * uOpacity * 0.09;
      if (m < 0.003) discard;
      gl_FragColor = vec4(lit * 0.95, m);
      return;
    }
    if (vKind > 1.5) {
      // sheet: dense white water whose edges fray as it tears apart
      // a clump of white water: a lumpy, rounded outline with foamy mottling, no streaks
      vec2 c = q / vRad;
      float ang = atan(c.y, c.x);
      float lump = vnoise(vec2(ang * 1.6 + vSeed * 50.0, vSeed * 9.0)) * 0.45 + vnoise(vec2(ang * 4.0, vSeed * 21.0)) * 0.2;
      float edge = (0.62 + lump) * (0.75 + 0.25 * vLife);
      float body = smoothstep(edge, edge - 0.3, length(c));
      float foam = vnoise(c * 3.2 + vSeed * 17.0);
      a = body * mix(0.35, 0.95, foam * foam) * smoothstep(0.0, 0.6, vLife);
      float shade = 0.8 + 0.35 * clamp(-c.y * 0.6 + 0.3, 0.0, 1.0); // lit from above
      gl_FragColor = vec4(lit * shade * (0.85 + 0.3 * foam), a * uOpacity * 0.7);
      if (gl_FragColor.a < 0.01) discard;
      return;
    } else {
      // droplets: tiny and faint, so together they read as a fine rain of spray, not grains
      a = smoothstep(1.0, 0.6, dist) * smoothstep(0.0, 0.3, vLife) * 0.7;
      a *= min(1.0, vPx / 0.7);
    }
    a *= uOpacity;
    if (a < 0.01) discard;
    gl_FragColor = vec4(lit * (1.0 + (1.0 - h) * 0.3), a * 0.7);
  }
`;

// Mist is its own system: soft round clouds of fine spray that hang, swell and drift downwind,
// unlike the drops, which fly on hard ballistic arcs.
const mistVertex = /* glsl */ `
  attribute float aLife;
  attribute float aSize;
  attribute float aSeed;
  attribute float aLow;
  uniform float uViewport;
  uniform vec3 uMoonDir;
  varying float vLife;
  varying float vSeed;
  varying float vScatter;
  varying float vLow;
  void main() {
    vLife = aLife;
    vSeed = aSeed;
    vLow = aLow;
    vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
    vScatter = 0.35 + 2.0 * pow(max(dot(normalize(wp - cameraPosition), uMoonDir), 0.0), 4.0);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float swell = 1.0 + (1.0 - aLife) * (aLow > 0.5 ? 0.8 : 3.0);
    gl_PointSize = min(aSize * swell * uViewport / max(-mv.z, 0.5) * 2.0, 600.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const mistFragment = /* glsl */ `
  uniform float uFlash;
  uniform float uOpacity;
  varying float vLife;
  varying float vSeed;
  varying float vScatter;
  varying float vLow;
  ${noise}
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    if (vLow > 0.5) p.y *= 2.2; // low mist lies flat on the water
    // each puff is shaped by warped noise, so its outline is torn and wispy, never a circle
    float ang = vSeed * 6.2832;
    vec2 q = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * p * 2.4;
    float drift = (1.0 - vLife) * 0.9;
    vec2 w = vec2(fbm(q * 1.3 + vSeed * 19.0 + drift), fbm(q * 1.3 + vSeed * 7.0 + 5.2 - drift));
    float d = fbm(q * 1.9 + w * 2.0 + vSeed * 3.0);
    float r2 = dot(p, p) * 4.0;
    float mask = clamp(1.0 - r2, 0.0, 1.0);
    if (mask <= 0.0) discard;
    float body = smoothstep(0.42, 0.85, d + mask * 0.55 - 0.25) * mask;
    body *= 0.7 + 0.5 * vnoise(q * 4.5 - w + drift * 2.0); // fine inner texture
    float life = smoothstep(1.0, 0.8, vLife) * vLife; // fades in as it forms, then thins out
    float a = body * life * uOpacity * (vLow > 0.5 ? 0.38 : 0.05);
    if (a < 0.002) discard;
    vec3 tint = vLow > 0.5 ? vec3(0.5, 0.53, 0.56) : vec3(0.34, 0.38, 0.44);
    gl_FragColor = vec4(tint * (vScatter + uFlash * 3.0), a);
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
  opts: { small: boolean; pixelRatio: number; hull: number[]; hullRange: [number, number]; onStrike?: () => void },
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

  // --- Spray: thrown up wherever a wave meets the hull, and torn off the crests by the wind --
  const SPRAY = opts.small ? 5000 : 14000;
  const sPos = new Float32Array(SPRAY * 3);
  const sVel = new Float32Array(SPRAY * 3);
  const sLife = new Float32Array(SPRAY);
  const sFade = new Float32Array(SPRAY);
  const sSize = new Float32Array(SPRAY);
  const sSeed = new Float32Array(SPRAY);
  const sKind = new Float32Array(SPRAY);
  const sLand = new Uint8Array(SPRAY);
  for (let i = 0; i < SPRAY; i++) sSeed[i] = Math.random();
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
  sprayGeo.setAttribute("aVel", new THREE.BufferAttribute(sVel, 3));
  sprayGeo.setAttribute("aLife", new THREE.BufferAttribute(sLife, 1));
  sprayGeo.setAttribute("aSize", new THREE.BufferAttribute(sSize, 1));
  sprayGeo.setAttribute("aSeed", new THREE.BufferAttribute(sSeed, 1));
  sprayGeo.setAttribute("aKind", new THREE.BufferAttribute(sKind, 1));
  const sprayU = {
    uViewport: { value: 800 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uFlash: shared.uFlash,
    uMoonDir: { value: new THREE.Vector3(500, 420, 650).normalize() }, // the moon light in ArkJourney
    uOpacity: { value: 1 },
  };
  const spray = new THREE.Points(
    sprayGeo,
    new THREE.ShaderMaterial({ uniforms: sprayU, vertexShader: sprayVertex, fragmentShader: sprayFragment, transparent: true, depthWrite: false }),
  );
  spray.frustumCulled = false;
  scene.add(spray);
  const MIST = opts.small ? 500 : 1400;
  const mPos = new Float32Array(MIST * 3);
  const mVel = new Float32Array(MIST * 3);
  const mLife = new Float32Array(MIST);
  const mFade = new Float32Array(MIST);
  const mSize = new Float32Array(MIST);
  const mSeed = new Float32Array(MIST);
  const mLow = new Float32Array(MIST);
  for (let i = 0; i < MIST; i++) mSeed[i] = Math.random();
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute("position", new THREE.BufferAttribute(mPos, 3));
  mistGeo.setAttribute("aLife", new THREE.BufferAttribute(mLife, 1));
  mistGeo.setAttribute("aSize", new THREE.BufferAttribute(mSize, 1));
  mistGeo.setAttribute("aSeed", new THREE.BufferAttribute(mSeed, 1));
  mistGeo.setAttribute("aLow", new THREE.BufferAttribute(mLow, 1));
  const mistU = { uViewport: sprayU.uViewport, uMoonDir: sprayU.uMoonDir, uFlash: shared.uFlash, uOpacity: sprayU.uOpacity };
  const mist = new THREE.Points(
    mistGeo,
    new THREE.ShaderMaterial({ uniforms: mistU, vertexShader: mistVertex, fragmentShader: mistFragment, transparent: true, depthWrite: false }),
  );
  mist.frustumCulled = false;
  scene.add(mist);
  let mCursor = 0;
  const emitMist = (x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, low = 0) => {
    let i = mCursor, tries = 0;
    while (mLife[i] > 0 && tries++ < 32) i = (i + 1) % MIST;
    if (mLife[i] > 0) return;
    mCursor = (i + 1) % MIST;
    mPos.set([x, y, z], i * 3);
    mVel.set([vx, vy, vz], i * 3);
    mLife[i] = 1;
    mFade[i] = 1 / life;
    mSize[i] = size;
    mLow[i] = low;
  };
  let cursor = 0;
  let frame = 0;
  const emit = (x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, kind = 0) => {
    // take a free slot; never recycle a drop that is still flying (it would vanish in mid-air)
    let i = cursor, tries = 0;
    while (sLife[i] > 0 && tries++ < 48) i = (i + 1) % SPRAY;
    if (sLife[i] > 0) return;
    cursor = (i + 1) % SPRAY;
    sPos.set([x, y, z], i * 3);
    sVel.set([vx, vy, vz], i * 3);
    sLife[i] = 1;
    sFade[i] = 1 / life;
    sSize[i] = size;
    sKind[i] = kind;
    sLand[i] = 0;
  };
  /** A burst of water: a sheet of drops thrown along (nx, nz) and up, with a little mist. */
  const burst = (x: number, y: number, z: number, nx: number, nz: number, up: number, out: number, count: number, bx: number, bz: number) => {
    const tx = -nz, tz = nx; // along the hull
    // a few sheets: the white body of the splash, thrown together so they merge into a curtain
    const sheets = Math.max(1, Math.round(count / 2));
    const spread = (Math.random() - 0.5) * 0.6;
    for (let k = 0; k < sheets; k++) {
      const o = out * (0.6 + Math.random() * 0.5);
      const along = (spread + (Math.random() - 0.5) * 0.4) * out;
      emit(
        x + tx * (Math.random() - 0.5) * 4, y + Math.random() * 0.5, z + tz * (Math.random() - 0.5) * 4,
        nx * o + tx * along + bx, up * (0.6 + Math.random() * 0.5), nz * o + tz * along + bz,
        0.08 + 0.18 * Math.random(), 2.2 + Math.random() * 0.8, 2,
      );
    }
    // droplets torn from the sheets: many, small, sizes skewed toward the fine end
    for (let k = 0; k < count * 5; k++) {
      const o = out * (0.3 + Math.random() * 1.0);
      const along = (spread + (Math.random() - 0.5) * 0.9) * out;
      const r = Math.random();
      emit(
        x + tx * (Math.random() - 0.5) * 5, y + Math.random(), z + tz * (Math.random() - 0.5) * 5,
        nx * o + tx * along + bx, up * (0.3 + Math.random() * 0.9), nz * o + tz * along + bz,
        0.025 + 0.09 * r, 3.5 + Math.random() * 1.5,
      );
    }
    // low mist: denser, hugs the water where it broke, then thins away
    for (let k = 0; k < 2; k++) {
      emitMist(
        x + nx * (1 + Math.random() * 4) + tx * (Math.random() - 0.5) * 8, y + 1.5 + Math.random() * 2.5, z + nz * (1 + Math.random() * 4) + tz * (Math.random() - 0.5) * 8,
        nx * out * 0.35 + bx * 0.4, 0, nz * out * 0.35 + bz * 0.4,
        3.5 + Math.random() * 3, 1.8 + Math.random() * 1.2, 1,
      );
    }
    // high mist: big and faint, rises out of the break and is carried off by the wind
    for (let k = 0; k < 2; k++) {
      emitMist(
        x + nx * (1 + Math.random() * 3) + tx * (Math.random() - 0.5) * 6, y + 1 + Math.random() * 2, z + nz * (1 + Math.random() * 3) + tz * (Math.random() - 0.5) * 6,
        nx * out * 0.25 + bx * 0.3, 2.5 + Math.random() * 2.5, nz * out * 0.25 + bz * 0.3,
        5.5 + Math.random() * 5, 3 + Math.random() * 2,
      );
    }
  };
  const hullW = (x: number) => {
    const [x0, x1] = opts.hullRange;
    const f = ((x - x0) / (x1 - x0)) * (opts.hull.length - 1);
    if (f < 0 || f > opts.hull.length - 1) return 0;
    const i = Math.floor(f);
    const j = Math.min(i + 1, opts.hull.length - 1);
    return opts.hull[i] + (opts.hull[j] - opts.hull[i]) * (f - i);
  };
  // points round the hull at the waterline, each remembering where the sea was last frame
  const RING = opts.small ? 48 : 96;
  const ring = Array.from({ length: RING }, (_, i) => {
    const [x0, x1] = opts.hullRange;
    const half = RING / 2;
    const side = i < half ? 1 : -1;
    const t = (i % half + 0.5) / half;
    const x = x0 + (x1 - x0) * t;
    return { x, side, rel: 0, init: false, jit: 0, span: (x1 - x0) / half };
  });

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
    opts.onStrike?.();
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

    // spray: wherever a wave climbs the hull fast, on every side; and spindrift off the crests
    if (storm > 0.3 && outside > 0.1 && dt > 0) {
      const m = f.arkMatrix;
      const e = m.elements;
      const back = { x: -e[0] * 10, z: -e[2] * 10 };
      {
        const bl = Math.hypot(e[0], e[2]) || 1;
        back.x /= bl;
        back.z /= bl;
      }
      for (const pt of ring) {
        const w = hullW(pt.x);
        if (w < 0.5) continue;
        tmp.set(pt.x + pt.jit, WATERLINE, pt.side * (hullW(pt.x + pt.jit) + 0.4)).applyMatrix4(m);
        const wh = waterHeight(tmp.x, tmp.z, time) - f.drop;
        const rel = wh - tmp.y; // how far the sea stands up the hull here
        const climb = pt.init ? (rel - pt.rel) / dt : 0;
        pt.rel = rel;
        pt.init = true;
        // the bow drives into the sea, so it throws the most
        const bow = Math.max(0, (pt.x - opts.hullRange[1] * 0.4) / (opts.hullRange[1] * 0.6));
        let hit = Math.max(0, climb) * (0.6 + 1.4 * bow) * (rel > -3 ? 1 : 0);
        pt.jit = (Math.random() - 0.5) * pt.span;
        if (bow > 0.75 && rel > -2 && Math.random() < 0.35 * storm) hit = Math.max(hit, 5 + bow * 4);
        if (hit < 4 || Math.random() > storm * 0.9) continue;
        // outward normal: local ±z, nudged forward toward the bow ends
        local.set(bow * 0.5, 0, pt.side).normalize();
        const nx = e[0] * local.x + e[8] * local.z;
        const nz = e[2] * local.x + e[10] * local.z;
        const nl = Math.hypot(nx, nz) || 1;
        const strength = Math.min(hit, 18) * storm;
        burst(tmp.x, wh, tmp.z, nx / nl, nz / nl, 2 + strength * 0.55, 5 + strength * 0.9, Math.min(10, 2 + Math.floor(strength * 0.7)), back.x, back.z);
      }
      const n = Math.floor(storm * (opts.small ? 3 : 7));
      for (let k = 0; k < n; k++) {
        const ang = Math.random() * Math.PI * 2;
        const rr = 30 + Math.random() * 420;
        const x = camera.position.x + Math.cos(ang) * rr;
        const z = camera.position.z + Math.sin(ang) * rr;
        const h = waterHeight(x, z, time);
        if (h > 6 * storm) burst(x, h - f.drop, z, -1, 0, 1 + Math.random() * 2.5, 9 + Math.random() * 8, 4, 0, 0);
      }
    }
    frame++;
    for (let i = 0; i < SPRAY; i++) {
      if (sLife[i] <= 0) continue;
      const mist = sKind[i] > 0.5 && sKind[i] < 1.5;
      const sheet = sKind[i] > 1.5;
      if (sLand[i]) {
        // landed: rides the surface and fades out
        sVel[i * 3] *= 1 - dt * 3;
        sVel[i * 3 + 2] *= 1 - dt * 3;
        sVel[i * 3 + 1] = 0;
      } else sVel[i * 3 + 1] -= (mist ? 3 : sheet ? 18 : 22) * dt; // gravity (1 cubit ≈ 0.45 m)
      sVel[i * 3] += (-20 - sVel[i * 3]) * dt * (mist ? 1.5 : 0.35); // the wind drags it toward −x
      sPos[i * 3] += sVel[i * 3] * dt;
      sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt;
      sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
      sLife[i] = Math.max(0, sLife[i] - dt * sFade[i]);
      if (!mist && !sLand[i] && sVel[i * 3 + 1] < 0 && (i & 3) === (frame & 3)) {
        const wl = waterHeight(sPos[i * 3], sPos[i * 3 + 2], time) - f.drop;
        if (sPos[i * 3 + 1] < wl) {
          sLand[i] = 1;
          sPos[i * 3 + 1] = wl;
          const keep = sheet ? 0.6 : 0.3; // the shader fades over the last part of life
          sLife[i] = Math.min(sLife[i], keep);
          sFade[i] = keep / (sheet ? 0.7 : 0.45);
        }
      }
    }
    // mist: light, slow, swirled; drag pulls it to the wind (toward −x) and it barely falls
    for (let i = 0; i < MIST; i++) {
      if (mLife[i] <= 0) continue;
      const sd = mSeed[i] * 50;
      mVel[i * 3] += ((mLow[i] ? -6 : -11) - mVel[i * 3]) * dt * 0.9 + Math.sin(time * 1.3 + sd) * 2.5 * dt;
      mVel[i * 3 + 1] += ((mLow[i] ? -2.5 : 2.2) - mVel[i * 3 + 1]) * dt * (mLow[i] ? 2 : 0.8);
      mVel[i * 3 + 2] += (0 - mVel[i * 3 + 2]) * dt * 0.9 + Math.cos(time * 1.1 + sd) * 2.5 * dt;
      mPos[i * 3] += mVel[i * 3] * dt;
      mPos[i * 3 + 1] += mVel[i * 3 + 1] * dt;
      mPos[i * 3 + 2] += mVel[i * 3 + 2] * dt;
      if (mLow[i] && (i & 3) === (frame & 3)) {
        // heavy mist settles onto the water and rides it
        const floor = waterHeight(mPos[i * 3], mPos[i * 3 + 2], time) - f.drop + 0.6;
        if (mPos[i * 3 + 1] < floor) {
          mPos[i * 3 + 1] = floor;
          mVel[i * 3 + 1] = Math.max(mVel[i * 3 + 1], 0);
        }
      }
      mLife[i] = Math.max(0, mLife[i] - dt * mFade[i]);
    }
    mistGeo.attributes.position.needsUpdate = true;
    mistGeo.attributes.aLife.needsUpdate = true;
    mistGeo.attributes.aSize.needsUpdate = true;
    mistGeo.attributes.aLow.needsUpdate = true;
    sprayGeo.attributes.position.needsUpdate = true;
    sprayGeo.attributes.aLife.needsUpdate = true;
    sprayGeo.attributes.aSize.needsUpdate = true;
    sprayGeo.attributes.aVel.needsUpdate = true;
    sprayGeo.attributes.aKind.needsUpdate = true;
    sprayU.uRes.value.set(window.innerWidth * opts.pixelRatio, window.innerHeight * opts.pixelRatio);
    sprayU.uOpacity.value = outside;
    sprayU.uViewport.value = (window.innerHeight / (2 * Math.tan((camera.fov * Math.PI) / 360))) * opts.pixelRatio;
  };

  const dispose = () => {
    clearBolt();
    [geo, rainGeo, sprayGeo, mistGeo].forEach((g) => g.dispose());
    boltCore.dispose();
    boltHalo.dispose();
  };

  return { update, strike, waterHeight, dispose, flashLight, uniforms: shared };
}
