"use client";

import Link from "next/link";
import { useMotionValueEvent, useScroll } from "motion/react";
import { useEffect, useRef } from "react";
import { SCENES } from "./scenes";

/**
 * The /bible opening: five scenes of the New Testament, scrolled like a film.
 * In each scene, points of light gather into the Greek of one verse over a
 * painted sky (a full-screen shader); scrolling scatters them and gathers them
 * into the next. The translation and a link to the chapter sit underneath.
 */

const n = SCENES.length;
// how much of each scene's scroll is held still before it moves on
const HOLD = 0.5;

const smooth = (x: number) => x * x * (3 - 2 * x);
function sceneAt(p: number) {
  const a = Math.min(Math.floor(p), n - 1);
  const f = p - a;
  const m = a >= n - 1 ? 0 : smooth(Math.min(Math.max((f - HOLD) / (1 - HOLD), 0), 1));
  return { a, b: Math.min(a + 1, n - 1), m };
}

const skyVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const skyFragment = /* glsl */ `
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
    vec2 s = vec2(0.0, -0.08);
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

const pointVertex = /* glsl */ `
  attribute vec3 t0;
  attribute vec3 t1;
  attribute vec3 t2;
  attribute vec3 t3;
  attribute vec3 t4;
  attribute vec3 aSeed;
  uniform float uTime;
  uniform float uA;
  uniform float uB;
  uniform float uM;
  uniform float uIntro;
  uniform float uPixelRatio;
  uniform vec2 uPointer;
  uniform vec3 uColA;
  uniform vec3 uColB;
  varying vec3 vColor;
  varying float vAlpha;

  vec3 pick(float id) {
    if (id < 0.5) return t0;
    if (id < 1.5) return t1;
    if (id < 2.5) return t2;
    if (id < 3.5) return t3;
    return t4;
  }

  void main() {
    vec3 a = pick(uA);
    vec3 b = pick(uB);
    float m = uM;
    // each point leaves at its own moment, so the words come apart like ash
    float lm = clamp((m - aSeed.x * 0.35) / 0.65, 0.0, 1.0);
    lm = lm * lm * (3.0 - 2.0 * lm);
    vec3 p = mix(a, b, lm);
    float lift = sin(lm * 3.14159);
    vec3 drift = (aSeed - 0.5) * vec3(7.0, 4.0, 5.0);
    drift.y += 1.5;
    p += drift * lift;
    // the opening: from scattered dust to the first words
    float it = clamp((uIntro - aSeed.y * 0.5) / 0.5, 0.0, 1.0);
    it = it * it * (3.0 - 2.0 * it);
    p = mix((aSeed - 0.5) * vec3(16.0, 9.0, 8.0), p, it);
    // breathing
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

const pointFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    if (a < 0.01) discard;
    gl_FragColor = vec4(vColor * a * vAlpha, 1.0);
  }
`;

// colour of the letters in each scene
const COLORS = ["#ffd9a0", "#e8eeff", "#ff9a6a", "#fff3dc", "#fffaf0"];

/** Points on the filled pixels of the Greek lines, fitted into a box of world units. */
function sampleText(lines: string[], family: string, count: number, maxW: number, maxH: number, cy: number, rand: () => number) {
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

export default function BibleFilm() {
  const sectionRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const textRefs = useRef<(HTMLDivElement | null)[]>([]);
  const hintRef = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end end"] });

  const paint = (v: number) => {
    const p = v * (n - 0.001 + 0.6);
    progress.current = Math.min(p, n - 0.001);
    const { a, b, m } = sceneAt(progress.current);
    textRefs.current.forEach((el, i) => {
      if (!el) return;
      const o = i === a ? 1 - Math.min(m * 2.2, 1) : i === b && m > 0 ? Math.max((m - 0.55) / 0.45, 0) : 0;
      el.style.opacity = String(o);
      el.style.transform = `translateY(${(1 - o) * (i === a ? -14 : 14)}px)`;
      el.style.pointerEvents = o > 0.5 ? "auto" : "none";
    });
    if (hintRef.current) hintRef.current.style.opacity = String(Math.max(1 - p * 3, 0));
  };
  useMotionValueEvent(scrollYProgress, "change", paint);

  useEffect(() => {
    paint(scrollYProgress.get());
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const [THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
        import("three"),
        import("three/examples/jsm/postprocessing/EffectComposer.js"),
        import("three/examples/jsm/postprocessing/RenderPass.js"),
        import("three/examples/jsm/postprocessing/UnrealBloomPass.js"),
        import("three/examples/jsm/postprocessing/OutputPass.js"),
      ]);
      const family = getComputedStyle(document.body).getPropertyValue("--font-greek-serif").trim() || "serif";
      try {
        await Promise.all([document.fonts.load(`230px ${family}`, "Ἐν ἀρχῇ ἦν ὁ λόγος"), document.fonts.ready]);
      } catch {
        /* use whatever font is there */
      }
      if (disposed) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
      } catch {
        return; // no WebGL: the text and links below still work
      }
      const rect0 = host.getBoundingClientRect();
      const narrow = rect0.width < rect0.height * 0.9;
      const small = rect0.width < 768;
      const pixelRatio = Math.min(window.devicePixelRatio, small ? 1.5 : 1.75);
      renderer.setPixelRatio(pixelRatio);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      host.appendChild(renderer.domElement);
      renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 1.6s ease;";

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, rect0.width / rect0.height, 0.1, 100);
      camera.position.set(0, 0, 10);

      // sky
      const skyU = {
        uTime: { value: 0 },
        uAspect: { value: rect0.width / rect0.height },
        uA: { value: 0 },
        uB: { value: 0 },
        uM: { value: 0 },
        uNarrow: { value: narrow ? 1 : 0 },
      };
      const sky = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({ vertexShader: skyVertex, fragmentShader: skyFragment, uniforms: skyU, depthWrite: false, depthTest: false }),
      );
      sky.frustumCulled = false;
      sky.renderOrder = -1;
      scene.add(sky);

      // letters of light
      const N = small ? 18000 : 32000;
      let seed = 20261209;
      const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const halfH = Math.tan(THREE.MathUtils.degToRad(20)) * 10;
      const halfW = halfH * camera.aspect;
      const boxW = halfW * 2 * (narrow ? 0.86 : 0.7);
      const boxH = narrow ? 2.2 : 1.6;
      const cy = narrow ? halfH * 0.32 : halfH * 0.28;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      SCENES.forEach((s, i) => {
        const lines = narrow ? s.greek.narrow : s.greek.wide;
        const big = lines.length === 1 && lines[0].length < 12; // a single word fills more of the frame
        geometry.setAttribute(`t${i}`, new THREE.BufferAttribute(sampleText(lines, family, N, boxW * (big ? 1.05 : 1), boxH * (big ? 1.4 : 1), cy, rand), 3));
      });
      const seeds = new Float32Array(N * 3);
      for (let i = 0; i < seeds.length; i++) seeds[i] = rand();
      geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30);

      const cols = COLORS.map((c) => new THREE.Color(c));
      const pointU = {
        uTime: { value: 0 },
        uA: { value: 0 },
        uB: { value: 0 },
        uM: { value: 0 },
        uIntro: { value: reduced ? 1 : 0 },
        uPixelRatio: { value: pixelRatio },
        uPointer: { value: new THREE.Vector2(9, 9) },
        uColA: { value: cols[0].clone() },
        uColB: { value: cols[0].clone() },
      };
      const points = new THREE.Points(
        geometry,
        new THREE.ShaderMaterial({ vertexShader: pointVertex, fragmentShader: pointFragment, uniforms: pointU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      scene.add(points);

      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(rect0.width, rect0.height), 0.7, 0.6, 0.55);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());

      const resize = () => {
        const { width, height } = host.getBoundingClientRect();
        renderer.setSize(width, height, false);
        composer.setSize(width, height);
        camera.aspect = width / Math.max(height, 1);
        camera.updateProjectionMatrix();
        skyU.uAspect.value = camera.aspect;
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(host);

      const pointer = new THREE.Vector2(9, 9);
      const look = new THREE.Vector2();
      const onMove = (e: PointerEvent) => {
        const r = host.getBoundingClientRect();
        pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      };
      const onLeave = () => pointer.set(9, 9);
      window.addEventListener("pointermove", onMove);
      document.addEventListener("pointerleave", onLeave);

      let visible = true;
      const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
      io.observe(host);

      const clock = new THREE.Clock();
      let shown = progress.current;
      let raf = 0;
      const tick = () => {
        raf = requestAnimationFrame(tick);
        if (!visible) return;
        const dt = Math.min(clock.getDelta(), 0.05);
        const t = clock.elapsedTime;
        shown += (progress.current - shown) * (1 - Math.exp(-dt * 4));
        const { a, b, m } = sceneAt(shown);
        skyU.uTime.value = pointU.uTime.value = t;
        skyU.uA.value = pointU.uA.value = a;
        skyU.uB.value = pointU.uB.value = b;
        skyU.uM.value = pointU.uM.value = m;
        pointU.uColA.value.copy(cols[a]);
        pointU.uColB.value.copy(cols[b]);
        if (!reduced) pointU.uIntro.value = Math.min(1, pointU.uIntro.value + dt * 0.32);
        pointU.uPointer.value.copy(pointer);
        // a slow drift of the camera, and a lean toward the pointer
        if (pointer.x < 5) look.lerp(pointer, 0.03);
        else look.multiplyScalar(0.97);
        camera.position.set(look.x * 0.35 + Math.sin(t * 0.07) * 0.15, look.y * 0.2 + Math.cos(t * 0.05) * 0.08, 10 - Math.sin(m * Math.PI) * 1.2);
        camera.lookAt(0, 0, 0);
        // the brightest scenes need less glow
        const bright = [0, 0, 0, 0.6, 1][a] * (1 - m) + [0, 0, 0, 0.6, 1][b] * m;
        bloom.strength = 0.75 - bright * 0.45;
        bloom.threshold = 0.5 + bright * 0.4;
        composer.render();
      };
      tick();
      requestAnimationFrame(() => (renderer.domElement.style.opacity = "1"));

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        window.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerleave", onLeave);
        geometry.dispose();
        (points.material as import("three").Material).dispose();
        (sky.material as import("three").Material).dispose();
        sky.geometry.dispose();
        composer.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section ref={sectionRef} data-tone="ink" className="relative" style={{ height: `${(n + 0.6) * 100}svh` }} aria-label="Five scenes of the New Testament">
      <div className="sticky top-0 h-[100svh] overflow-hidden bg-ink">
        <div ref={hostRef} className="absolute inset-0" aria-hidden />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-[55%] bg-gradient-to-t from-ink/85 via-ink/40 to-transparent" />
        {SCENES.map((s, i) => (
          <div
            key={s.id}
            ref={(el) => {
              textRefs.current[i] = el;
            }}
            className="absolute inset-x-0 bottom-0 z-10 px-6 pb-[9svh] text-center transition-none sm:px-10 sm:pb-[11svh]"
            style={{ opacity: i === 0 ? 1 : 0 }}
          >
            <div className="mx-auto max-w-2xl">
              <p className="text-[10px] uppercase tracking-[0.4em] text-paper/55">
                {["I", "II", "III", "IV", "V"][i]} · {s.title.en} <span lang="ko" className="ml-1 tracking-[0.2em]">{s.title.ko}</span>
              </p>
              {/* the Greek for screen readers; on screen it is drawn in light */}
              <h2 lang="grc" className="sr-only">
                {s.greek.wide.join(" ")}
              </h2>
              <p className="mt-5 font-serif text-xl italic leading-snug text-paper sm:text-2xl">{s.kjv}</p>
              <p lang="ko" className="mt-3 text-sm leading-7 text-paper/70 sm:text-base">
                {s.ko}
              </p>
              <div className="mt-6 flex items-center justify-center gap-4 text-xs">
                <span className="font-mono tracking-wider text-gold">
                  {s.ref.en} · <span lang="ko">{s.ref.ko}</span>
                </span>
                <Link href={s.href} className="rounded-full border border-paper/30 px-4 py-2 text-paper transition hover:border-gold hover:text-gold">
                  Read the chapter · 읽기 →
                </Link>
              </div>
              <p className="mt-4 text-[11px] leading-5 text-paper/40">Not in the text · {s.picture}</p>
            </div>
          </div>
        ))}
        <div ref={hintRef} className="pointer-events-none absolute inset-x-0 top-[13svh] z-10 text-center">
          <p className="label justify-center !text-paper/60">The Bible · Greek New Testament</p>
        </div>
      </div>
    </section>
  );
}
