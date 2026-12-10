"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DAILY, todayIndex } from "./daily";
import { SKY_BRIGHT, SKY_COLORS, pointFragment, pointVertex, sampleText, skyFragment, skyVertex, wrap } from "./film";

/**
 * Word for today: one screen. Points of light gather into the Greek of the day's
 * verse over a painted sky that suits it. A new verse every day; tap the sky or
 * "Another word" to scatter the letters and gather them again.
 */

type Engine = { show: (i: number) => void; burst: () => void };

export default function BibleToday() {
  const hostRef = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const [idx, setIdx] = useState<number | null>(null);
  const [shown, setShown] = useState<number | null>(null); // the verse whose words are on screen
  const today = useRef(0);
  const [date, setDate] = useState("");

  useEffect(() => {
    today.current = todayIndex();
    setIdx(today.current);
    setDate(new Date().toLocaleDateString("ko-KR", { month: "long", day: "numeric" }));
  }, []);

  useEffect(() => {
    if (idx === null) return;
    if (engine.current) engine.current.show(idx);
    // the words below change when the letters are scattered
    const t = window.setTimeout(() => setShown(idx), shown === null ? 0 : 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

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
        return; // no WebGL: the verse is still shown as text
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

      const first = today.current;
      const skyU = {
        uTime: { value: 0 },
        uAspect: { value: rect0.width / rect0.height },
        uA: { value: DAILY[first].sky },
        uB: { value: DAILY[first].sky },
        uM: { value: 0 },
        uNarrow: { value: narrow ? 1 : 0 },
      };
      const sky = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({ vertexShader: skyVertex, fragmentShader: skyFragment, uniforms: skyU, depthWrite: false, depthTest: false }),
      );
      sky.frustumCulled = false;
      scene.add(sky);

      const N = small ? 18000 : 32000;
      let seed = 20261209;
      const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const halfH = Math.tan(THREE.MathUtils.degToRad(20)) * 10;
      const halfW = halfH * camera.aspect;
      const boxW = halfW * 2 * (narrow ? 0.86 : 0.72);
      const cy = narrow ? halfH * 0.36 : halfH * 0.3;
      const targetsFor = (i: number) => {
        const lines = wrap(DAILY[i].orig, narrow ? 14 : 26);
        const boxH = Math.min(lines.length * (narrow ? 0.95 : 0.85), narrow ? 2.6 : 1.9);
        const single = lines.length === 1 && DAILY[i].orig.length < 14;
        return sampleText(lines, family, N, boxW * (single ? 0.9 : 1), boxH * (single ? 1.5 : 1), cy, rand);
      };
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      const t0 = new THREE.BufferAttribute(targetsFor(first), 3);
      const t1 = new THREE.BufferAttribute(new Float32Array(t0.array as Float32Array), 3);
      geometry.setAttribute("t0", t0);
      geometry.setAttribute("t1", t1);
      const seeds = new Float32Array(N * 3);
      for (let i = 0; i < seeds.length; i++) seeds[i] = rand();
      geometry.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30);

      const cols = SKY_COLORS.map((c) => new THREE.Color(c));
      const pointU = {
        uTime: { value: 0 },
        uM: { value: 0 },
        uIntro: { value: reduced ? 1 : 0 },
        uPixelRatio: { value: pixelRatio },
        uPointer: { value: new THREE.Vector2(9, 9) },
        uColA: { value: cols[DAILY[first].sky].clone() },
        uColB: { value: cols[DAILY[first].sky].clone() },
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

      // moving from the words on screen to new ones (or to the same ones again)
      let current = first;
      let moving = false;
      let m = 0;
      const start = (i: number) => {
        if (moving) {
          // finish the move under way at once
          (t0.array as Float32Array).set(t1.array as Float32Array);
          t0.needsUpdate = true;
          skyU.uA.value = skyU.uB.value;
          pointU.uColA.value.copy(pointU.uColB.value);
        }
        (t1.array as Float32Array).set(i === current ? (t0.array as Float32Array) : targetsFor(i));
        t1.needsUpdate = true;
        skyU.uB.value = DAILY[i].sky;
        pointU.uColB.value.copy(cols[DAILY[i].sky]);
        current = i;
        m = 0;
        moving = true;
      };
      engine.current = {
        show: (i) => {
          if (i !== current) start(i);
        },
        burst: () => start(current),
      };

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
      host.addEventListener("pointermove", onMove);
      host.addEventListener("pointerleave", onLeave);

      let visible = true;
      const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
      io.observe(host);

      const clock = new THREE.Clock();
      let raf = 0;
      const tick = () => {
        raf = requestAnimationFrame(tick);
        if (!visible) return;
        const raw = Math.min(clock.getDelta(), 0.25);
        const dt = Math.min(raw, 0.05);
        const t = clock.elapsedTime;
        if (moving) {
          m = Math.min(1, m + raw / (reduced ? 0.4 : 2.4));
          if (m >= 1) {
            (t0.array as Float32Array).set(t1.array as Float32Array);
            t0.needsUpdate = true;
            skyU.uA.value = skyU.uB.value;
            pointU.uColA.value.copy(pointU.uColB.value);
            m = 0;
            moving = false;
          }
        }
        const sm = m * m * (3 - 2 * m);
        skyU.uTime.value = pointU.uTime.value = t;
        skyU.uM.value = skyU.uA.value === skyU.uB.value ? 0 : sm;
        pointU.uM.value = sm;
        if (!reduced) pointU.uIntro.value = Math.min(1, pointU.uIntro.value + raw * 0.35);
        pointU.uPointer.value.copy(pointer);
        if (pointer.x < 5) look.lerp(pointer, 0.03);
        else look.multiplyScalar(0.97);
        camera.position.set(look.x * 0.35 + Math.sin(t * 0.07) * 0.15, look.y * 0.2 + Math.cos(t * 0.05) * 0.08, 10 - Math.sin(sm * Math.PI) * 1.2);
        camera.lookAt(0, 0, 0);
        const bright = SKY_BRIGHT[skyU.uA.value] * (1 - skyU.uM.value) + SKY_BRIGHT[skyU.uB.value] * skyU.uM.value;
        bloom.strength = 0.75 - bright * 0.45;
        bloom.threshold = 0.5 + bright * 0.4;
        composer.render();
      };
      tick();
      requestAnimationFrame(() => (renderer.domElement.style.opacity = "1"));

      cleanup = () => {
        engine.current = null;
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        host.removeEventListener("pointermove", onMove);
        host.removeEventListener("pointerleave", onLeave);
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
  }, []);

  const v = shown === null ? null : DAILY[shown];
  const isToday = shown === today.current;

  return (
    <section data-tone="ink" className="relative h-[100svh] min-h-[600px] overflow-hidden bg-ink" aria-label="Word for today">
      <div ref={hostRef} onClick={() => engine.current?.burst()} className="absolute inset-0 cursor-crosshair" aria-hidden />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-ink/90 via-ink/45 to-transparent" />

      <div className="pointer-events-none absolute inset-x-0 top-[14svh] z-10 text-center">
        <p className="label justify-center !text-paper/60">
          {isToday ? "Word for today" : "A word"} · <span lang="ko">{isToday ? `오늘의 말씀${date ? ` · ${date}` : ""}` : "말씀"}</span>
        </p>
      </div>

      <div className="absolute inset-x-0 bottom-0 z-10 px-6 pb-[8svh] text-center sm:px-10 sm:pb-[10svh]">
        <div className={`mx-auto max-w-2xl transition-all duration-700 ${v ? "opacity-100" : "translate-y-3 opacity-0"}`}>
          {v && (
            <>
              <h1 lang={v.lang} className="sr-only">
                {v.orig}
              </h1>
              <p key={`k${shown}`} className="animate-[fadeUp_0.9s_ease_both] font-serif text-xl italic leading-snug text-paper sm:text-2xl">
                {v.kjv}
              </p>
              <p key={`o${shown}`} lang="ko" className="mt-3 animate-[fadeUp_0.9s_0.1s_ease_both] text-sm leading-7 text-paper/70 sm:text-base">
                {v.ko}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs">
                <span className="font-mono tracking-wider text-gold">
                  {v.ref.en} · <span lang="ko">{v.ref.ko}</span>
                </span>
                <Link href={v.href} className="rounded-full bg-paper px-4 py-2 text-ink transition hover:bg-gold">
                  Read the chapter · 읽기 →
                </Link>
                <button
                  type="button"
                  onClick={() => setIdx((i) => ((i ?? 0) + 1 + Math.floor(Math.random() * (DAILY.length - 1))) % DAILY.length)}
                  className="rounded-full border border-paper/30 px-4 py-2 text-paper transition hover:border-gold hover:text-gold"
                >
                  ↻ Another word · 다른 말씀
                </button>
              </div>
            </>
          )}
        </div>
        <a href="#books" className="mt-8 inline-flex flex-col items-center gap-1 text-[10px] uppercase tracking-[0.3em] text-paper/45 transition hover:text-paper">
          All books · 성경 전체
          <span className="animate-bounce">↓</span>
        </a>
      </div>
    </section>
  );
}
