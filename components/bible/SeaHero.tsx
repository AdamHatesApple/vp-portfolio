"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DAILY, todayIndex } from "./daily";

/**
 * The /bible opening: a sea made of the Hebrew letters of Exodus 14:21–22.
 * Move over it and the letters part around the pointer; press (or tap) and the
 * whole sea divides into two walls of letters with dry ground between them
 * (Ex 14:22), and the day's verse appears at the end of the path.
 */

// Exodus 14:21–22 (WLC), consonants only so each letter reads at small size
const SOURCE =
  "ויט משה את ידו על הים ויולך יהוה את הים ברוח קדים עזה כל הלילה וישם את הים לחרבה ויבקעו המים ויבאו בני ישראל בתוך הים ביבשה והמים להם חמה מימינם ומשמאלם";
const GLYPHS = Array.from(new Set(SOURCE.replace(/\s/g, "").split("")));
const GRID = 8;
const CELL = 96;

const vertexShader = /* glsl */ `
  attribute vec2 aBase;
  attribute float aGlyph;
  attribute float aSeed;
  uniform float uTime;
  uniform float uCx;
  uniform float uW;
  uniform float uH;
  uniform float uFront;
  uniform float uHover;
  uniform float uHx;
  uniform float uPixelRatio;
  varying float vGlyph;
  varying float vAlpha;
  varying vec3 vColor;

  float wave(vec2 p, float t) {
    return 0.32 * sin(p.x * 0.33 + t * 1.1 + p.y * 0.21)
         + 0.22 * sin(p.y * 0.52 - t * 1.35)
         + 0.1 * sin((p.x + p.y) * 1.3 + t * 2.1);
  }

  void main() {
    vec2 b = aBase;
    float y = wave(b, uTime);
    float x = b.x;

    // pressed: the sea divides from the shore outward to the horizon
    float open = smoothstep(uFront - 6.0, uFront + 6.0, b.y) * uW;
    float a = abs(b.x - uCx);
    float s = sign(b.x - uCx + 1e-4);
    float wall = 0.0;
    if (open > 0.01 && a < open) {
      float k = 1.0 - a / open;           // 1 at the centre line, 0 at the edge
      x = uCx + s * (open + k * open * 0.22);
      wall = pow(k, 0.75);
      y = wall * uH * (open / max(uW, 0.01)) + wave(b, uTime) * 0.25 + aSeed * 0.4 * wall;
    } else if (open > 0.01) {
      y += uH * 0.12 * smoothstep(open * 2.4, open, a) * (open / max(uW, 0.01));
    }

    // hover: the letters near the pointer lift and part a little
    float ha = abs(b.x - uHx);
    float hz = smoothstep(18.0, 0.0, -b.y + 4.0) ;
    float hk = uHover * smoothstep(3.2, 0.0, ha) * (1.0 - step(0.01, open));
    x += sign(b.x - uHx) * hk * 1.4;
    y += hk * 1.6 * hz;

    vec4 mv = modelViewMatrix * vec4(x, y, b.y, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (26.0 + aSeed * 8.0) * uPixelRatio * (1.0 / -mv.z) * 9.0;

    vGlyph = aGlyph;
    float far = smoothstep(-150.0, -40.0, b.y);
    vAlpha = mix(0.15, 1.0, far) * (0.55 + 0.45 * aSeed);
    float crest = clamp(y * 0.35, 0.0, 1.0);
    vec3 deep = vec3(0.12, 0.34, 0.42);
    vec3 foam = vec3(0.86, 0.95, 1.0);
    vColor = mix(deep, foam, max(crest, wall * 0.85)) * (0.8 + 0.4 * hk);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uAtlas;
  varying float vGlyph;
  varying float vAlpha;
  varying vec3 vColor;
  void main() {
    float g = floor(vGlyph + 0.5);
    vec2 cell = vec2(mod(g, ${GRID}.0), floor(g / ${GRID}.0));
    vec2 uv = (cell + vec2(gl_PointCoord.x, gl_PointCoord.y)) / ${GRID}.0;
    float a = texture2D(uAtlas, uv).a;
    if (a < 0.05) discard;
    gl_FragColor = vec4(vColor * a * vAlpha, 1.0);
  }
`;

// the dry ground between the walls, and the light at the end of the path
const groundVertex = /* glsl */ `
  varying vec2 vP;
  void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const groundFragment = /* glsl */ `
  uniform float uCx;
  uniform float uW;
  uniform float uFront;
  uniform float uTime;
  varying vec2 vP;
  void main() {
    float open = smoothstep(uFront - 6.0, uFront + 6.0, vP.y) * uW;
    float inside = smoothstep(open, open * 0.6, abs(vP.x - uCx)) * step(0.01, open);
    float far = smoothstep(10.0, -140.0, vP.y);
    vec3 sand = vec3(0.32, 0.25, 0.17) * (0.5 + 0.5 * far);
    vec3 light = vec3(1.0, 0.82, 0.5) * pow(far, 3.0) * 1.6;
    float ripple = 0.08 * sin(vP.y * 2.0 + sin(vP.x * 3.0));
    vec3 c = (sand + light) * (0.85 + ripple);
    gl_FragColor = vec4(c * inside, inside);
  }
`;

function buildAtlas(family: string) {
  const c = document.createElement("canvas");
  c.width = c.height = GRID * CELL;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${CELL * 0.72}px ${family}`;
  GLYPHS.forEach((g, i) => ctx.fillText(g, (i % GRID) * CELL + CELL / 2, Math.floor(i / GRID) * CELL + CELL / 2 + CELL * 0.04));
  return c;
}

export default function SeaHero() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState(false);
  const [idx, setIdx] = useState<number | null>(null);
  const openRef = useRef(false);

  useEffect(() => setIdx(todayIndex()), []);

  useEffect(() => {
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
      const family = getComputedStyle(document.body).getPropertyValue("--font-hebrew").trim() || "serif";
      try {
        await document.fonts.load(`70px ${family}`, "אבג");
      } catch {
        /* fall back */
      }
      if (disposed) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
      } catch {
        return;
      }
      const rect0 = host.getBoundingClientRect();
      const small = rect0.width < 768;
      const pixelRatio = Math.min(window.devicePixelRatio, small ? 1.5 : 1.75);
      renderer.setPixelRatio(pixelRatio);
      renderer.setClearColor(0x03080c, 1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      host.appendChild(renderer.domElement);
      renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 1.4s ease;touch-action:pan-y;";

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0x03080c, 40, 150);
      const camera = new THREE.PerspectiveCamera(small ? 62 : 50, rect0.width / rect0.height, 0.1, 400);
      camera.position.set(0, 5.2, 14);

      // the sea of letters
      const step = small ? 0.62 : 0.46;
      const xs = small ? 22 : 42;
      const base: number[] = [];
      const glyph: number[] = [];
      const seed: number[] = [];
      const letters = SOURCE.replace(/\s/g, "");
      let li = 0;
      for (let z = 10; z > -150; z -= step * (z < -40 ? 1.6 : 1))
        for (let x = -xs; x <= xs; x += step * (z < -40 ? 1.6 : 1)) {
          base.push(x + (Math.random() - 0.5) * step * 0.5, z + (Math.random() - 0.5) * step * 0.5);
          glyph.push(GLYPHS.indexOf(letters[li++ % letters.length]));
          seed.push(Math.random());
        }
      const N = seed.length;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      geometry.setAttribute("aBase", new THREE.BufferAttribute(new Float32Array(base), 2));
      geometry.setAttribute("aGlyph", new THREE.BufferAttribute(new Float32Array(glyph), 1));
      geometry.setAttribute("aSeed", new THREE.BufferAttribute(new Float32Array(seed), 1));
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -70), 200);
      const atlas = new THREE.CanvasTexture(buildAtlas(family));
      atlas.flipY = false;
      const u = {
        uTime: { value: 0 },
        uCx: { value: 0 },
        uW: { value: 0 },
        uH: { value: small ? 7 : 9 },
        uFront: { value: 20 },
        uHover: { value: 0 },
        uHx: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uAtlas: { value: atlas },
      };
      const points = new THREE.Points(
        geometry,
        new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      scene.add(points);

      const groundU = { uCx: u.uCx, uW: u.uW, uFront: u.uFront, uTime: u.uTime };
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(120, 170, 1, 1).rotateX(-Math.PI / 2).translate(0, -0.9, -70),
        new THREE.ShaderMaterial({ vertexShader: groundVertex, fragmentShader: groundFragment, uniforms: groundU, transparent: true, depthWrite: false }),
      );
      scene.add(ground);

      // a few stars over the sea
      const starGeo = new THREE.BufferGeometry();
      const sp: number[] = [];
      for (let i = 0; i < 900; i++) sp.push((Math.random() - 0.5) * 400, 8 + Math.random() * 120, -160 - Math.random() * 60);
      starGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(sp), 3));
      scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0x9fb8c8, size: 0.6, sizeAttenuation: true, fog: false, transparent: true, opacity: 0.7 })));

      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(rect0.width, rect0.height), 0.65, 0.5, 0.35);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());

      const resize = () => {
        const { width, height } = host.getBoundingClientRect();
        renderer.setSize(width, height, false);
        composer.setSize(width, height);
        camera.aspect = width / Math.max(height, 1);
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(host);

      // pointer → a point on the sea
      const ray = new THREE.Raycaster();
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const hit = new THREE.Vector3();
      const ndc = new THREE.Vector2();
      let hx = 0;
      let hoverOn = false;
      const toSea = (cx: number, cy: number) => {
        const r = host.getBoundingClientRect();
        ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        if (ray.ray.intersectPlane(plane, hit)) hx = THREE.MathUtils.clamp(hit.x, -xs + 4, xs - 4);
      };
      const onMove = (e: PointerEvent) => {
        hoverOn = true;
        toSea(e.clientX, e.clientY);
      };
      const onLeave = () => (hoverOn = false);
      let target = { cx: 0, w: 0, front: 20 };
      const divide = (e?: PointerEvent) => {
        if (e) toSea(e.clientX, e.clientY);
        if (openRef.current) return;
        openRef.current = true;
        target = { cx: small ? 0 : hx * 0.4, w: small ? 3.4 : 5.5, front: -170 };
        setOpened(true);
      };
      host.addEventListener("pointermove", onMove);
      host.addEventListener("pointerleave", onLeave);
      host.addEventListener("pointerdown", divide);
      // the sea divides on its own if the visitor only watches
      const auto = window.setTimeout(() => divide(), reduced ? 0 : 9000);

      let visible = true;
      const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting));
      io.observe(host);

      const clock = new THREE.Clock();
      let raf = 0;
      const tick = () => {
        raf = requestAnimationFrame(tick);
        if (!visible) return;
        const raw = Math.min(clock.getDelta(), 0.25);
        const t = clock.elapsedTime;
        u.uTime.value = reduced ? 0 : t;
        u.uHover.value += ((hoverOn && !openRef.current ? 1 : 0) - u.uHover.value) * Math.min(raw * 4, 1);
        u.uHx.value += (hx - u.uHx.value) * Math.min(raw * 6, 1);
        u.uCx.value += (target.cx - u.uCx.value) * Math.min(raw * 1.5, 1);
        u.uW.value += (target.w - u.uW.value) * Math.min(raw * 1.2, 1);
        // the division runs from the shore to the horizon in about four seconds
        u.uFront.value += (target.front - u.uFront.value) * Math.min(raw * 0.55, 1);
        // the camera walks a little way in once the way is open
        const go = THREE.MathUtils.clamp((20 - u.uFront.value) / 190, 0, 1);
        camera.position.set(u.uCx.value * go + ndc.x * 0.6 * (1 - go), 5.2 - go * 1.6, 14 - go * 10);
        camera.lookAt(u.uCx.value * go, 0.4 + go * 1.2, -40);
        composer.render();
      };
      tick();
      requestAnimationFrame(() => (renderer.domElement.style.opacity = "1"));

      cleanup = () => {
        window.clearTimeout(auto);
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        host.removeEventListener("pointermove", onMove);
        host.removeEventListener("pointerleave", onLeave);
        host.removeEventListener("pointerdown", divide);
        geometry.dispose();
        starGeo.dispose();
        atlas.dispose();
        (points.material as import("three").Material).dispose();
        ground.geometry.dispose();
        (ground.material as import("three").Material).dispose();
        composer.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  const v = idx === null ? null : DAILY[idx];
  return (
    <section data-tone="ink" className="relative h-[100svh] min-h-[600px] overflow-hidden bg-[#03080c]" aria-label="The waters divided">
      <div ref={hostRef} className="absolute inset-0 cursor-pointer" aria-hidden />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#03080c] via-[#03080c]/60 to-transparent" />

      {/* before: the invitation */}
      <div className={`pointer-events-none absolute inset-x-0 top-[15svh] z-10 px-6 text-center transition-all duration-1000 ${opened ? "-translate-y-4 opacity-0" : "opacity-100"}`}>
        <p lang="hbo" dir="rtl" className="text-3xl text-paper/90 sm:text-5xl" style={{ fontFamily: "var(--font-hebrew), serif" }}>
          וַיִּבָּקְעוּ הַמָּיִם
        </p>
        <p className="mt-4 font-serif text-lg italic text-paper/70 sm:text-xl">and the waters were divided · Exodus 14:21</p>
        <p className="mt-8 text-[11px] uppercase tracking-[0.35em] text-paper/50">
          Touch the sea · <span lang="ko">바다를 눌러 보세요</span>
        </p>
      </div>

      {/* after: the way through, and today's word at the end of it */}
      <div className={`absolute inset-x-0 bottom-0 z-10 px-6 pb-[9svh] text-center transition-all delay-[1800ms] duration-1000 sm:px-10 ${opened ? "opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}>
        {v && (
          <div className="mx-auto max-w-2xl">
            <p className="label justify-center !text-paper/60">
              Word for today · <span lang="ko">오늘의 말씀</span>
            </p>
            <p lang="grc" className="mt-5 text-2xl text-gold sm:text-3xl" style={{ fontFamily: "var(--font-greek-serif), serif" }}>
              {v.greek}
            </p>
            <p className="mt-3 font-serif text-lg italic leading-snug text-paper sm:text-xl">{v.kjv}</p>
            <p lang="ko" className="mt-2 text-sm leading-7 text-paper/70">
              {v.ko}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs">
              <span className="font-mono tracking-wider text-gold">
                {v.ref.en} · <span lang="ko">{v.ref.ko}</span>
              </span>
              <Link href={v.href} className="rounded-full bg-paper px-4 py-2 text-ink transition hover:bg-gold">
                Read · 읽기 →
              </Link>
              <a href="#books" className="rounded-full border border-paper/30 px-4 py-2 text-paper transition hover:border-gold hover:text-gold">
                All 66 books · 성경 전체 ↓
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
