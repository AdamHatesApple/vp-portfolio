/** Shaders and text sampling for the /bible hero: a painted sky and letters of light. */

export const skyVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const skyFragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uAspect;
  uniform float uA;
  uniform float uB;
  uniform float uM;
  uniform float uNarrow;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
    return v;
  }
  float stars(vec2 uv, float scale, float amount) {
    vec2 g = uv * scale;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float h = hash(id);
    vec2 o = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
    float d = length(f - o * 0.7);
    float tw = 0.6 + 0.4 * sin(uTime * (1.0 + h * 3.0) + h * 30.0);
    return step(1.0 - amount, h) * smoothstep(0.06, 0.0, d) * tw;
  }
  // a hill or ridge: true below the line
  float below(float y, float line, float soft) { return smoothstep(line + soft, line - soft, y); }
  float box(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }

  // I. the beginning: darkness, and a light starting in it
  vec3 sBeginning(vec2 p) {
    float r = length(p - vec2(0.0, 0.15));
    float dust = fbm(p * 2.2 + vec2(uTime * 0.01, -uTime * 0.015));
    vec3 c = vec3(0.012, 0.010, 0.008);
    c += vec3(0.9, 0.62, 0.3) * exp(-r * 3.2) * (0.07 + 0.02 * sin(uTime * 0.7));
    c += vec3(0.25, 0.17, 0.09) * pow(dust, 3.0) * exp(-r * 1.2) * 0.35;
    c += vec3(0.8, 0.7, 0.5) * stars(p, 90.0, 0.04) * 0.25;
    return c;
  }

  // II. a night over hills, one star standing over them
  vec3 sFlesh(vec2 p) {
    vec3 c = mix(vec3(0.035, 0.055, 0.11), vec3(0.006, 0.01, 0.03), smoothstep(-0.4, 1.0, p.y));
    c += vec3(0.75, 0.82, 1.0) * stars(p, 70.0, 0.08) * 0.8;
    c += vec3(0.6, 0.7, 1.0) * stars(p + 3.0, 160.0, 0.12) * 0.35;
    c += vec3(0.1, 0.12, 0.2) * pow(fbm(p * 1.4 + 4.0), 2.0) * 0.6; // milky haze
    vec2 s = uNarrow > 0.5 ? vec2(0.28, 0.84) : vec2(uAspect * 0.62, 0.55);
    vec2 d = p - s;
    float star = exp(-length(d) * 38.0) * 3.0 + exp(-length(d) * 6.0) * 0.22;
    star += exp(-abs(d.x) * 220.0) * exp(-abs(d.y) * 3.5) * 0.9 + exp(-abs(d.y) * 220.0) * exp(-abs(d.x) * 5.0) * 0.6;
    c += vec3(1.0, 0.92, 0.78) * star;
    float ridge = -0.5 + (fbm(vec2(p.x * 1.3, 2.0)) - 0.5) * 0.35 + 0.05 * sin(p.x * 2.0);
    float near = -0.72 + (fbm(vec2(p.x * 2.4 + 9.0, 1.0)) - 0.5) * 0.25;
    float far = below(p.y, ridge, 0.004);
    c = mix(c, vec3(0.012, 0.016, 0.03) + vec3(0.05, 0.05, 0.08) * exp(-length(d) * 1.5), far);
    // lamps in a small town
    vec2 g = vec2(p.x * 40.0, p.y * 60.0);
    float lamp = step(0.985, hash(floor(g))) * smoothstep(0.5, 0.0, length(fract(g) - 0.5)) * step(abs(p.x - 0.25), 0.35) * below(p.y, ridge - 0.02, 0.01) * (1.0 - below(p.y, near + 0.03, 0.01));
    c += vec3(1.0, 0.65, 0.3) * lamp * 0.7;
    c = mix(c, vec3(0.004, 0.006, 0.012), below(p.y, near, 0.004));
    return c;
  }

  // III. three crosses on a hill under a darkened sky
  vec3 sFinished(vec2 p) {
    float cl = fbm(p * vec2(1.4, 2.6) + vec2(uTime * 0.02, 0.0));
    vec3 c = mix(vec3(0.16, 0.035, 0.02), vec3(0.03, 0.008, 0.006), smoothstep(-0.6, 0.9, p.y));
    c = mix(c, vec3(0.012, 0.004, 0.003), smoothstep(0.45, 0.8, cl));
    c += vec3(0.5, 0.12, 0.05) * exp(-abs(p.y + 0.42) * 6.0) * 0.35; // a low band of light at the horizon
    float hill = -0.78 + 0.34 * exp(-p.x * p.x * 2.2) + (fbm(vec2(p.x * 3.0, 5.0)) - 0.5) * 0.05;
    float top = -0.78 + 0.34;
    float cross = 1.0;
    cross = min(cross, box(p, vec2(0.0, top + 0.22), vec2(0.016, 0.24)));
    cross = min(cross, box(p, vec2(0.0, top + 0.33), vec2(0.13, 0.014)));
    for (int k = -1; k <= 1; k += 2) {
      float x = float(k) * (uNarrow > 0.5 ? 0.32 : 0.5);
      float base = -0.78 + 0.34 * exp(-x * x * 2.2);
      cross = min(cross, box(p, vec2(x, base + 0.15), vec2(0.011, 0.16)));
      cross = min(cross, box(p, vec2(x, base + 0.22), vec2(0.085, 0.01)));
    }
    float sil = max(below(p.y, hill, 0.003), smoothstep(0.003, 0.0, cross));
    c += vec3(0.6, 0.18, 0.08) * smoothstep(0.08, 0.0, cross) * 0.25 * (1.0 - sil); // rim
    c = mix(c, vec3(0.006, 0.003, 0.002), sil);
    return c;
  }

  // IV. dawn at the open tomb: the stone rolled away, light from the door
  vec3 sRisen(vec2 p) {
    vec3 c = mix(vec3(0.5, 0.28, 0.15), vec3(0.025, 0.04, 0.09), smoothstep(-0.25, 0.8, p.y));
    c += vec3(1.0, 0.7, 0.45) * exp(-abs(p.y + 0.1) * 6.0) * 0.18;
    vec2 door = vec2(uNarrow > 0.5 ? 0.12 : 0.34, -0.12);
    float rock = below(p.y, 0.32 + (fbm(vec2(p.x * 2.0, 3.0)) - 0.5) * 0.25 - 0.25 * smoothstep(0.2, 1.4, abs(p.x - door.x)), 0.004);
    vec3 stone = vec3(0.07, 0.055, 0.045) * (0.6 + 0.8 * fbm(p * 6.0));
    c = mix(c, stone, rock);
    vec2 d = p - door;
    float hole = smoothstep(0.004, -0.004, length(d * vec2(1.0, 0.85)) - 0.2);
    c = mix(c, vec3(1.0, 0.9, 0.72) * 1.3, hole);
    // rays out of the door
    float ang = atan(d.y, d.x);
    float rays = pow(noise(vec2(ang * 9.0, uTime * 0.15)), 3.0);
    c += vec3(1.0, 0.82, 0.55) * rays * exp(-length(d) * 2.2) * 0.4 * (1.0 - hole);
    c += vec3(1.0, 0.85, 0.6) * exp(-length(d) * 4.0) * 0.25;
    // the stone, rolled to one side
    vec2 sc = door + vec2(uNarrow > 0.5 ? -0.42 : -0.52, -0.05);
    float sd = length((p - sc) * vec2(1.0, 1.05)) - 0.24;
    float disc = smoothstep(0.004, -0.004, sd);
    vec3 sCol = vec3(0.035, 0.028, 0.022) * (0.7 + 0.6 * fbm((p - sc) * 9.0));
    sCol += vec3(1.0, 0.75, 0.45) * smoothstep(0.03, 0.0, abs(sd + 0.01)) * step(0.0, (p - sc).x) * 0.6;
    c = mix(c, sCol, disc);
    c = mix(c, vec3(0.05, 0.04, 0.03), below(p.y, -0.7, 0.01));
    return c;
  }

  // V. all things new: a sunrise that fills the sky
  vec3 sNew(vec2 p) {
    vec2 s = vec2(0.0, -0.32);
    vec2 d = p - s;
    vec3 c = mix(vec3(1.0, 0.86, 0.6), vec3(0.42, 0.62, 0.9), smoothstep(-0.3, 1.0, p.y));
    float ang = atan(d.y, d.x);
    c += vec3(1.0, 0.9, 0.7) * pow(noise(vec2(ang * 12.0, uTime * 0.1)), 4.0) * exp(-length(d) * 1.2) * 0.6;
    c += vec3(1.0, 0.95, 0.85) * exp(-length(d) * 3.0) * 0.6;
    float mist = fbm(p * vec2(1.5, 5.0) + vec2(uTime * 0.03, 0.0));
    c = mix(c, vec3(1.0, 0.93, 0.82), smoothstep(-0.45, -0.75, p.y) * 0.8 + mist * 0.15);
    return c * 0.4;
  }

  vec3 scene(float id, vec2 p) {
    if (id < 0.5) return sBeginning(p);
    if (id < 1.5) return sFlesh(p);
    if (id < 2.5) return sFinished(p);
    if (id < 3.5) return sRisen(p);
    return sNew(p);
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    p.x *= uAspect;
    vec3 a = scene(uA, p);
    vec3 col = a;
    if (uM > 0.0) {
      // between scenes the picture dissolves through darkness, in a soft noisy wipe
      vec3 b = scene(uB, p);
      float w = smoothstep(uM - 0.25, uM + 0.25, fbm(p * 1.6 + 3.0) * 0.6 + vUv.y * 0.4 + (uM - 0.5) * 0.5 + 0.0);
      col = mix(b, a, w) * (1.0 - 0.75 * sin(uM * 3.14159));
    }
    // vignette
    col *= 1.0 - 0.45 * pow(length(vUv - 0.5) * 1.3, 2.0);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const pointVertex = /* glsl */ `
  attribute vec3 t0;
  attribute vec3 t1;
  attribute vec3 aSeed;
  uniform float uTime;
  uniform float uM;
  uniform float uIntro;
  uniform float uPixelRatio;
  uniform vec2 uPointer;
  uniform vec3 uColA;
  uniform vec3 uColB;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // each point leaves at its own moment, so the words come apart like ash
    float lm = clamp((uM - aSeed.x * 0.35) / 0.65, 0.0, 1.0);
    lm = lm * lm * (3.0 - 2.0 * lm);
    vec3 p = mix(t0, t1, lm);
    float lift = sin(lm * 3.14159);
    vec3 drift = (aSeed - 0.5) * vec3(7.0, 4.0, 5.0);
    drift.y += 1.5;
    p += drift * lift;
    // the opening: from scattered dust to the words
    float it = clamp((uIntro - aSeed.y * 0.5) / 0.5, 0.0, 1.0);
    it = it * it * (3.0 - 2.0 * it);
    p = mix((aSeed - 0.5) * vec3(16.0, 9.0, 8.0), p, it);
    p += vec3(sin(uTime * 0.7 + aSeed.z * 30.0), cos(uTime * 0.6 + aSeed.x * 30.0), sin(uTime * 0.5 + aSeed.y * 20.0)) * 0.012;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    // the pointer stirs the points near it
    vec2 ndc = gl_Position.xy / gl_Position.w;
    float near = exp(-pow(length(ndc - uPointer) * 7.0, 2.0));
    gl_Position.xy += normalize(ndc - uPointer + 1e-4) * near * 0.03 * gl_Position.w;

    float twinkle = 0.7 + 0.3 * sin(uTime * (1.0 + aSeed.z * 2.5) + aSeed.x * 50.0);
    gl_PointSize = (1.1 + aSeed.z * 1.8) * uPixelRatio * (10.0 / -mv.z) * (1.0 + lift * 0.6 + near * 1.5);
    vColor = mix(uColA, uColB, lm) * twinkle + near * 0.4;
    vAlpha = it * (0.55 + 0.45 * aSeed.y);
  }
`;

export const pointFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    if (a < 0.01) discard;
    gl_FragColor = vec4(vColor * a * vAlpha, 1.0);
  }
`;

/** colour of the letters for each sky */
export const SKY_COLORS = ["#ffd9a0", "#e8eeff", "#ff9a6a", "#fff3dc", "#fffaf0"];
/** how bright each sky is, so the glow can be turned down */
export const SKY_BRIGHT = [0, 0, 0, 0.6, 1];

/** Points on the filled pixels of the Greek lines, fitted into a box of world units. */
export function sampleText(lines: string[], family: string, count: number, maxW: number, maxH: number, cy: number, rand: () => number) {
  const W = 2400;
  const lineH = 300;
  const H = lineH * lines.length + 120;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let size = 230;
  ctx.font = `${size}px ${family}`;
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  if (widest > W * 0.94) size *= (W * 0.94) / widest;
  ctx.font = `${size}px ${family}`;
  lines.forEach((l, k) => ctx.fillText(l, W / 2, 60 + lineH * (k + 0.5)));
  const data = ctx.getImageData(0, 0, W, H).data;
  const px: number[] = [];
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let y = 0; y < H; y += 2)
    for (let x = 0; x < W; x += 2)
      if (data[(y * W + x) * 4 + 3] > 140) {
        px.push(x, y);
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  const bw = Math.max(x1 - x0, 1);
  const bh = Math.max(y1 - y0, 1);
  const s = Math.min(maxW / bw, maxH / bh);
  const out = new Float32Array(count * 3);
  const total = px.length / 2;
  for (let i = 0; i < count; i++) {
    if (!total || rand() < 0.14) {
      // a share of points stays as dust around the words
      out[i * 3] = (rand() - 0.5) * maxW * 1.6;
      out[i * 3 + 1] = cy + (rand() - 0.5) * 6;
      out[i * 3 + 2] = (rand() - 0.5) * 6 - 1;
      continue;
    }
    const k = Math.floor(rand() * total);
    out[i * 3] = (px[k * 2] - (x0 + x1) / 2) * s + (rand() - 0.5) * s * 2;
    out[i * 3 + 1] = -(px[k * 2 + 1] - (y0 + y1) / 2) * s + cy + (rand() - 0.5) * s * 2;
    out[i * 3 + 2] = (rand() - 0.5) * 0.08;
  }
  return out;
}


/** Break a phrase into lines of about `max` characters, at spaces. */
export function wrap(text: string, max: number) {
  const lines: string[] = [];
  let line = "";
  for (const w of text.split(" ")) {
    if (line && (line + " " + w).length > max) {
      lines.push(line);
      line = w;
    } else line = line ? line + " " + w : w;
  }
  if (line) lines.push(line);
  return lines;
}
