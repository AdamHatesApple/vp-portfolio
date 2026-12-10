"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DAILY, todayIndex } from "./daily";

/**
 * A real place, captured as a Gaussian splat (e.g. with a phone scanning app), shown as the
 * /bible opening. It looks like a photograph until the pointer moves and the view turns with it.
 * A press makes the place come apart into drifting light from the point that was touched, and
 * today's verse appears; a second press brings the place back.
 *
 * Rendering: Spark (World Labs, MIT) on three.js. The dissolve is a Spark `dyno` object modifier.
 */

export type RealSpaceProps = {
  /** URL of a .spz / .ply / .splat / .sog file */
  src: string;
  /** Many capture apps write y-down files; flip them upright. */
  flip?: boolean;
  /** How far the view may turn with the pointer, in radians. Captures fall apart past their edges. */
  sway?: number;
};

export default function RealSpaceHero({ src, flip = true, sway = 0.12 }: RealSpaceProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "gone" | "error">("loading");
  const [progress, setProgress] = useState(0);
  const [idx, setIdx] = useState<number | null>(null);
  const goneRef = useRef(false);

  useEffect(() => setIdx(todayIndex()), []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      const { SparkRenderer, SplatMesh, dyno } = await import("@sparkjsdev/spark");
      if (disposed) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const renderer = new THREE.WebGLRenderer({ antialias: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.setClearColor(0x050403, 1);
      host.appendChild(renderer.domElement);
      renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 1.6s ease;";

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(50, 1, 0.01, 1000);
      scene.add(new SparkRenderer({ renderer }));

      // the dissolve: 0 = the place as captured, 1 = all of it gone to light
      const uT = dyno.dynoFloat(0);
      const uO = dyno.dynoVec3(new THREE.Vector3());
      const uR = dyno.dynoFloat(1);
      const dissolve = new dyno.Dyno({
        inTypes: { gsplat: dyno.Gsplat, t: "float", o: "vec3", r: "float" },
        outTypes: { gsplat: dyno.Gsplat },
        globals: () => [
          dyno.unindent(/* glsl */ `
            vec3 rsHash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
          `),
        ],
        statements: ({ inputs, outputs }) =>
          dyno.unindentLines(/* glsl */ `
            ${outputs.gsplat} = ${inputs.gsplat};
            vec3 c = ${inputs.gsplat}.center;
            vec3 h = rsHash(c * 7.31);
            float delay = length(c - ${inputs.o}) / ${inputs.r} + h.x * 0.25;
            float k = clamp(${inputs.t} * 2.2 - delay, 0.0, 1.0);
            k = k * k * (3.0 - 2.0 * k);
            vec3 away = normalize(c - ${inputs.o} + 1e-4);
            ${outputs.gsplat}.center = c + (away * 0.25 + (h - 0.5) * 0.9 + vec3(0.0, 1.2, 0.0) * k) * k * ${inputs.r};
            ${outputs.gsplat}.scales = ${inputs.gsplat}.scales * mix(1.0, 0.18, k);
            ${outputs.gsplat}.rgba.rgb = mix(${inputs.gsplat}.rgba.rgb, vec3(1.0, 0.82, 0.52) * 1.6, smoothstep(0.0, 0.5, k) * 0.85);
            ${outputs.gsplat}.rgba.a = ${inputs.gsplat}.rgba.a * (1.0 - smoothstep(0.55, 1.0, k));
          `),
      });

      let ready = false;
      const target = new THREE.Vector3();
      let dist = 1;
      const mesh = new SplatMesh({
        url: src,
        onProgress: (e) => e.total && setProgress(e.loaded / e.total),
        objectModifier: dyno.dynoBlock({ gsplat: dyno.Gsplat }, { gsplat: dyno.Gsplat }, ({ gsplat }) => ({
          gsplat: dissolve.apply({ gsplat, t: uT, o: uO, r: uR }).gsplat,
        })),
      });
      if (flip) mesh.quaternion.set(1, 0, 0, 0);
      scene.add(mesh);
      mesh.initialized
        .then(() => {
          if (disposed) return;
          // frame the capture: look at the middle of its splat centres from in front
          const box = mesh.getBoundingBox(true);
          const size = box.getSize(new THREE.Vector3());
          box.getCenter(target);
          target.applyQuaternion(mesh.quaternion);
          dist = Math.max(size.x, size.y) * 0.9;
          uR.value = Math.max(size.x, size.y, size.z) * 0.6;
          ready = true;
          setState("ready");
          renderer.domElement.style.opacity = "1";
        })
        .catch(() => setState("error"));

      const resize = () => {
        const { width, height } = host.getBoundingClientRect();
        renderer.setSize(width, height, false);
        camera.aspect = width / Math.max(height, 1);
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(host);

      // pointer → a small turn of the view (and the spot a press dissolves from)
      const look = { x: 0, y: 0, tx: 0, ty: 0 };
      const ray = new THREE.Raycaster();
      const onMove = (e: PointerEvent) => {
        const r = host.getBoundingClientRect();
        look.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
        look.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
      };
      let goal = 0;
      const onDown = (e: PointerEvent) => {
        if (!ready) return;
        onMove(e);
        if (!goneRef.current) {
          // dissolve from the touched point; fall back to the middle of the scene
          ray.setFromCamera(new THREE.Vector2(look.tx, -look.ty), camera);
          const hits = ray.intersectObject(mesh, false);
          const p = hits[0]?.point ?? target.clone();
          uO.value.copy(mesh.worldToLocal(p.clone()));
        }
        goneRef.current = !goneRef.current;
        goal = goneRef.current ? 1 : 0;
        setState(goneRef.current ? "gone" : "ready");
      };
      host.addEventListener("pointermove", onMove);
      host.addEventListener("pointerdown", onDown);

      const clock = new THREE.Clock();
      let raf = 0;
      const tick = () => {
        raf = requestAnimationFrame(tick);
        const dt = Math.min(clock.getDelta(), 0.1);
        const t = clock.elapsedTime;
        const ease = Math.min(dt * 3, 1);
        look.x += (look.tx - look.x) * ease;
        look.y += (look.ty - look.y) * ease;
        // a slow breath so it reads as a place, not a still
        const breathe = reduced ? 0 : Math.sin(t * 0.25) * 0.15;
        const yaw = (look.x * 1 + breathe) * sway;
        const pitch = look.y * sway * 0.5;
        camera.position.set(target.x + Math.sin(yaw) * dist, target.y + Math.sin(pitch) * dist * 0.6, target.z + Math.cos(yaw) * dist);
        camera.lookAt(target);
        const prev = uT.value;
        uT.value += (goal - uT.value) * Math.min(dt * (goal ? 0.45 : 0.8), 1);
        if (Math.abs(uT.value - prev) > 1e-5) mesh.updateVersion();
        renderer.render(scene, camera);
      };
      tick();

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        host.removeEventListener("pointermove", onMove);
        host.removeEventListener("pointerdown", onDown);
        mesh.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, [src, flip, sway]);

  const v = idx === null ? null : DAILY[idx];
  return (
    <section data-tone="ink" className="relative h-[100svh] min-h-[600px] overflow-hidden bg-[#050403]" aria-label="A real place">
      <div ref={hostRef} className="absolute inset-0 cursor-pointer" aria-hidden />

      {state === "loading" && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-[11px] uppercase tracking-[0.35em] text-paper/50">
          {Math.round(progress * 100)}%
        </div>
      )}
      {state === "error" && (
        <div className="absolute inset-0 grid place-items-center px-6 text-center text-sm text-paper/70">The scene could not be loaded.</div>
      )}

      <p
        className={`pointer-events-none absolute inset-x-0 bottom-[8svh] text-center text-[11px] uppercase tracking-[0.35em] text-paper/60 transition-opacity duration-1000 ${state === "ready" ? "opacity-100 delay-[2500ms]" : "opacity-0"}`}
      >
        Touch · <span lang="ko">눌러 보세요</span>
      </p>

      <div
        className={`absolute inset-x-0 top-1/2 z-10 -translate-y-1/2 px-6 text-center transition-all duration-1000 sm:px-10 ${state === "gone" ? "opacity-100 delay-[1500ms]" : "pointer-events-none opacity-0"}`}
      >
        {v && (
          <div className="mx-auto max-w-2xl">
            <p className="label justify-center !text-paper/60">
              Word for today · <span lang="ko">오늘의 말씀</span>
            </p>
            <p
              lang={v.lang}
              dir={v.lang === "hbo" ? "rtl" : "ltr"}
              className="mt-5 text-2xl text-gold sm:text-4xl"
              style={{ fontFamily: v.lang === "hbo" ? "var(--font-hebrew), serif" : "var(--font-greek-serif), serif" }}
            >
              {v.orig}
            </p>
            <p className="mt-4 font-serif text-lg italic leading-snug text-paper sm:text-2xl">{v.kjv}</p>
            <p lang="ko" className="mt-3 text-sm leading-7 text-paper/70">
              {v.ko}
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3 text-xs">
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
