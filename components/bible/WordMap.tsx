"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import corpus from "../../data/bible/corpus.json";
import { BOOKS } from "../../lib/bible/books";

/**
 * The word map: every word of the Greek New Testament (140,149 in RP2018) as one
 * point of light on a spiral that runs from Matthew 1:1 at the centre to the
 * end of Revelation at the rim, in canonical order. Small gaps mark books and
 * chapters. Hover a point to see its chapter; click to read it.
 */

type Hit = { book: number; chapter: number; words: number; x: number; y: number };

export const GROUP_COLORS: Record<string, string> = {
  gospels: "#f3d48c",
  history: "#e9a85e",
  paul: "#f6ead0",
  general: "#d6a05a",
  apocalypse: "#e5603f",
};

const TURNS = 6.2;
const R0 = 0.9;
const R1 = 6.2;
const WIDTH = 0.42; // track width
const BOOK_GAP = 600; // in words
const CHAPTER_GAP = 70;

// spiral parameter (0..1) of every chapter's start and end
function layout() {
  let k = 0;
  const ranges: { book: number; chapter: number; a: number; b: number; words: number }[] = [];
  corpus.forEach((b, bi) => {
    if (bi > 0) k += BOOK_GAP;
    b.ch.forEach((n, ci) => {
      if (ci > 0) k += CHAPTER_GAP;
      ranges.push({ book: bi, chapter: ci + 1, a: k, b: k + n, words: n });
      k += n;
    });
  });
  for (const r of ranges) {
    r.a /= k;
    r.b /= k;
  }
  return { ranges, total: k };
}

const vertexShader = /* glsl */ `
  attribute float aS;
  attribute vec3 aOff;
  attribute vec3 aColor;
  attribute float aSeed;
  uniform float uTime;
  uniform float uReveal;
  uniform vec2 uBook;
  uniform vec2 uChap;
  uniform float uPixelRatio;
  uniform float uSize;
  varying vec3 vColor;
  varying float vAlpha;

  const float TAU = 6.28318530718;

  void main() {
    float th = aS * ${TURNS.toFixed(2)} * TAU;
    float r = ${R0.toFixed(2)} + (${R1.toFixed(2)} - ${R0.toFixed(2)}) * aS;
    vec3 p = vec3(cos(th) * (r + aOff.x), aOff.y, sin(th) * (r + aOff.x));
    // a slow breath along the spiral
    p.y += sin(th * 0.5 - uTime * 0.6 + r) * 0.05;

    float inBook = step(uBook.x, aS) * step(aS, uBook.y);
    float inChap = step(uChap.x, aS) * step(aS, uChap.y);
    p.y += inChap * (0.22 + sin(uTime * 3.0 + aSeed * 20.0) * 0.04);

    // the text is written out from Matthew to Revelation; the pen glows
    float shown = step(aS, uReveal);
    float pen = exp(-pow((uReveal - aS) * 140.0, 2.0)) * step(uReveal, 0.999);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float twinkle = 0.75 + 0.25 * sin(uTime * (0.6 + aSeed * 1.8) + aSeed * 40.0);
    float size = uSize * (0.55 + aSeed * 0.7) * (1.0 + inChap * 0.9 + pen * 2.5);
    gl_PointSize = size * uPixelRatio * (8.0 / -mv.z);

    vec3 c = aColor * twinkle;
    c = mix(c, vec3(1.0, 0.93, 0.78), inBook * 0.25);
    c = mix(c, vec3(1.0, 0.97, 0.9) * 1.6, inChap * 0.8);
    c += vec3(1.0, 0.8, 0.5) * pen * 2.0;
    vColor = c;
    float dim = (uBook.y > uBook.x) ? mix(0.45, 1.0, inBook) : 1.0;
    vAlpha = shown * dim * (0.55 + 0.45 * aSeed);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float a = smoothstep(0.5, 0.0, length(d));
    if (a < 0.01) discard;
    gl_FragColor = vec4(vColor * a * vAlpha, 1.0);
  }
`;

export default function WordMap({ className = "" }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [hit, setHit] = useState<Hit | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      if (disposed) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const small = window.matchMedia("(max-width: 768px)").matches;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: "high-performance" });
      } catch {
        return; // no WebGL: the page still works without the map
      }
      const pixelRatio = Math.min(window.devicePixelRatio, small ? 1.5 : 1.75);
      renderer.setPixelRatio(pixelRatio);
      renderer.setClearColor(0x000000, 0);
      host.appendChild(renderer.domElement);
      renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 1.2s ease;";

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);

      // one point per word
      const { ranges, total } = layout();
      const N = corpus.reduce((n, b) => n + b.ch.reduce((a, c) => a + c, 0), 0);
      const aS = new Float32Array(N);
      const aOff = new Float32Array(N * 3);
      const aColor = new Float32Array(N * 3);
      const aSeed = new Float32Array(N);
      const col = new THREE.Color();
      let i = 0;
      let rnd = 1234567;
      const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
      const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;
      for (const r of ranges) {
        col.set(GROUP_COLORS[BOOKS[r.book].group]);
        for (let w = 0; w < r.words; w++, i++) {
          aS[i] = r.a + (r.b - r.a) * ((w + 0.5) / r.words);
          aOff[i * 3] = gauss() * WIDTH * 0.5;
          aOff[i * 3 + 1] = gauss() * 0.06;
          aSeed[i] = rand();
          const v = 0.75 + rand() * 0.35;
          aColor[i * 3] = col.r * v;
          aColor[i * 3 + 1] = col.g * v;
          aColor[i * 3 + 2] = col.b * v;
        }
      }
      void total;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      geometry.setAttribute("aS", new THREE.BufferAttribute(aS, 1));
      geometry.setAttribute("aOff", new THREE.BufferAttribute(aOff, 3));
      geometry.setAttribute("aColor", new THREE.BufferAttribute(aColor, 3));
      geometry.setAttribute("aSeed", new THREE.BufferAttribute(aSeed, 1));
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R1 + 1);

      const uniforms = {
        uTime: { value: 0 },
        uReveal: { value: reduced ? 1 : 0 },
        uBook: { value: new THREE.Vector2(0, -1) },
        uChap: { value: new THREE.Vector2(0, -1) },
        uPixelRatio: { value: pixelRatio },
        uSize: { value: small ? 2.6 : 2.2 },
      };
      const material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const points = new THREE.Points(geometry, material);
      scene.add(points);

      let wide = true;
      const resize = () => {
        const { width, height } = host.getBoundingClientRect();
        renderer.setSize(width, height, false);
        camera.aspect = width / Math.max(height, 1);
        wide = width > 900;
        // keep the spiral clear of the title: to the right on wide screens, up on phones
        if (wide) camera.setViewOffset(width, height, -width * 0.2, 0, width, height);
        else camera.setViewOffset(width, height, 0, height * 0.3, width, height);
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(host);

      // pointer: parallax, and which chapter is under it
      const ndc = new THREE.Vector2(0, 0);
      const look = new THREE.Vector2(0, 0);
      const zero = new THREE.Vector2(0, 0);
      const ray = new THREE.Raycaster();
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const inv = new THREE.Matrix4();
      const hitPoint = new THREE.Vector3();
      let pointerIn = false;
      let hover = -1;

      const pick = (clientX: number, clientY: number) => {
        const rect = host.getBoundingClientRect();
        ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        inv.copy(points.matrixWorld).invert();
        ray.ray.applyMatrix4(inv);
        if (!ray.ray.intersectPlane(plane, hitPoint)) return -1;
        const r = Math.hypot(hitPoint.x, hitPoint.z);
        let ang = Math.atan2(hitPoint.z, hitPoint.x);
        if (ang < 0) ang += Math.PI * 2;
        const sr = (r - R0) / (R1 - R0);
        const m = Math.round(sr * TURNS - ang / (Math.PI * 2));
        const s = (ang / (Math.PI * 2) + m) / TURNS;
        if (s < 0 || s > 1 || Math.abs(s - sr) * (R1 - R0) > WIDTH * 0.9) return -1;
        // nearest chapter
        let best = -1;
        let bestD = Infinity;
        for (let k = 0; k < ranges.length; k++) {
          const c = ranges[k];
          const d = s < c.a ? c.a - s : s > c.b ? s - c.b : 0;
          if (d < bestD) {
            bestD = d;
            best = k;
          }
          if (d === 0) break;
        }
        return bestD < 0.004 ? best : -1;
      };

      const setHover = (k: number, x: number, y: number) => {
        hover = k;
        if (k < 0) {
          uniforms.uBook.value.set(0, -1);
          uniforms.uChap.value.set(0, -1);
          setHit(null);
          host.style.cursor = "";
          return;
        }
        const c = ranges[k];
        const bookRanges = ranges.filter((q) => q.book === c.book);
        uniforms.uBook.value.set(bookRanges[0].a, bookRanges[bookRanges.length - 1].b);
        uniforms.uChap.value.set(c.a, c.b);
        const rect = host.getBoundingClientRect();
        setHit({ book: c.book, chapter: c.chapter, words: c.words, x: x - rect.left, y: y - rect.top });
        host.style.cursor = "pointer";
      };

      const onMove = (e: PointerEvent) => {
        pointerIn = true;
        if (e.pointerType === "touch") return;
        const k = pick(e.clientX, e.clientY);
        if (k !== hover || k >= 0) setHover(k, e.clientX, e.clientY);
      };
      const onLeave = () => {
        pointerIn = false;
        ndc.set(0, 0);
        setHover(-1, 0, 0);
      };
      const onClick = (e: MouseEvent) => {
        const k = pick(e.clientX, e.clientY);
        if (k < 0) return setHover(-1, 0, 0);
        const c = ranges[k];
        // a tap on a phone shows the label first; a second tap on the same chapter opens it
        const isTouch = (e as PointerEvent).pointerType === "touch" || window.matchMedia("(hover: none)").matches;
        if (isTouch && hover !== k) return setHover(k, e.clientX, e.clientY);
        router.push(`/bible/${BOOKS[c.book].slug}/${c.chapter}`);
      };
      host.addEventListener("pointermove", onMove);
      host.addEventListener("pointerleave", onLeave);
      host.addEventListener("click", onClick);

      let visible = true;
      const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
      io.observe(host);

      const clock = new THREE.Clock();
      let raf = 0;
      let spin = 0;
      const tick = () => {
        raf = requestAnimationFrame(tick);
        if (!visible) return;
        const dt = Math.min(clock.getDelta(), 0.05);
        const t = clock.elapsedTime;
        uniforms.uTime.value = t;
        if (!reduced) {
          // the whole text is written out in about 4 s, slowing as it reaches the rim
          uniforms.uReveal.value = Math.min(1, uniforms.uReveal.value + dt * 0.25 * (1.25 - uniforms.uReveal.value));
          if (hover < 0) spin += dt * 0.025;
        }
        if (uniforms.uReveal.value > 0.999) uniforms.uReveal.value = 1;
        points.rotation.y = -spin;

        // scroll away: the spiral tips up and sinks
        const rect = host.getBoundingClientRect();
        const away = Math.min(Math.max(-rect.top / Math.max(rect.height, 1), 0), 1);
        look.lerp(pointerIn ? ndc : zero, 0.04);
        const dist = (wide ? 12.5 : 17) + away * 3;
        const tilt = 0.62 - away * 0.35 + look.y * 0.05;
        camera.position.set(Math.sin(look.x * 0.12) * dist * Math.cos(tilt), Math.sin(tilt) * dist, Math.cos(look.x * 0.12) * dist * Math.cos(tilt));
        camera.lookAt(0, -away * 1.5, 0);
        renderer.render(scene, camera);
      };
      tick();
      requestAnimationFrame(() => (renderer.domElement.style.opacity = "1"));

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        host.removeEventListener("pointermove", onMove);
        host.removeEventListener("pointerleave", onLeave);
        host.removeEventListener("click", onClick);
        geometry.dispose();
        material.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, [router]);

  const b = hit ? BOOKS[hit.book] : null;
  return (
    <div ref={hostRef} className={`absolute inset-0 ${className}`} role="img" aria-label="Map of the 140,149 words of the Greek New Testament on a spiral from Matthew to Revelation">
      {hit && b && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+18px)] whitespace-nowrap rounded-md border border-[color-mix(in_oklab,var(--color-gold)_40%,transparent)] bg-ink/85 px-4 py-2.5 text-paper shadow-[0_20px_50px_rgba(0,0,0,0.5)] backdrop-blur"
          style={{ left: hit.x, top: hit.y }}
        >
          <p lang="grc" className="font-serif text-lg leading-tight" style={{ fontFamily: "var(--font-greek-serif), serif" }}>
            {b.greek} <span className="gold-leaf">{hit.chapter}</span>
          </p>
          <p className="mt-0.5 text-[11px] text-paper/60">
            {b.en} {hit.chapter} · <span lang="ko">{b.ko} {hit.chapter}장</span> · {hit.words.toLocaleString("en")} words
          </p>
        </div>
      )}
    </div>
  );
}
