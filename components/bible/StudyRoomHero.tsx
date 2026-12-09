"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DAILY, todayIndex } from "./daily";

/**
 * /bible opening, "study room" version: a cinematic still or looping clip of a rainy-night
 * library. The pointer tilts the room a little, as if you were looking around it. A press turns
 * the lamp-lit Bible into gold light that spreads through the room, the room fades into it, and
 * today's verse appears. A second press brings the room back.
 */

export type StudyRoomProps = {
  /** still image, also the poster while the clip loads */
  image: string;
  /** optional looping clip (mp4/webm), muted */
  video?: string;
  /** where the open Bible sits in the image, as fractions of its width and height */
  focus?: { x: number; y: number };
  /** pixel size of the image, to place the focus under object-cover */
  size?: { w: number; h: number };
};

type Mote = { x: number; y: number; vx: number; vy: number; r: number; life: number; age: number; tw: number };

export default function StudyRoomHero({ image, video, focus = { x: 0.345, y: 0.665 }, size = { w: 1493, h: 640 } }: StudyRoomProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gone, setGone] = useState(false);
  const [hint, setHint] = useState(false);
  const [idx, setIdx] = useState<number | null>(null);
  const goneRef = useRef(false);

  useEffect(() => {
    // today's verse depends on the visitor's clock, so pick it after hydration
    const a = setTimeout(() => setIdx(todayIndex()), 0);
    const b = setTimeout(() => setHint(true), 2500);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    const room = roomRef.current;
    const glow = glowRef.current;
    const canvas = canvasRef.current;
    if (!host || !room || !glow || !canvas) return;
    const ctx = canvas.getContext("2d")!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 1;
    let H = 1;
    let dpr = 1;
    // where the Bible lands on screen once the image is cropped to cover the section
    const origin = { x: 0, y: 0 };
    const SCALE = 1.08;
    const OX = Math.min(Math.max(focus.x * 0.9, 0), 1); // room is drawn a little larger so the tilt never shows an edge
    const resize = () => {
      const r = host.getBoundingClientRect();
      W = r.width;
      H = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      const s = Math.max(W / size.w, H / size.h);
      const ox = (W - size.w * s) * focusPos(W, size.w * s);
      const oy = (H - size.h * s) / 2;
      // then the room's own scale about its transform origin (50% 55%)
      origin.x = W * 0.5 + (ox + focus.x * size.w * s - W * 0.5) * SCALE;
      origin.y = H * 0.55 + (oy + focus.y * size.h * s - H * 0.55) * SCALE;
      glow.style.setProperty("--fx", `${origin.x}px`);
      glow.style.setProperty("--fy", `${origin.y}px`);
    };
    // object-position: keep the desk in view on narrow screens
    const focusPos = (w: number, iw: number) => (w >= iw - 0.5 ? 0.5 : OX);
    room.style.setProperty("--ox", `${OX * 100}%`);
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const look = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      look.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      look.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    };

    const motes: Mote[] = [];
    let level = 0; // 0 room, 1 all light
    let goal = 0;
    let spawnUntil = 0;
    const spawn = (n: number, now: number) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 15 + Math.random() * 70;
        motes.push({
          x: origin.x + (Math.random() - 0.5) * 140,
          y: origin.y + (Math.random() - 0.5) * 24,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp * 0.5 - 25 - Math.random() * 40,
          r: 0.35 + Math.random() * 1.0,
          life: 2.2 + Math.random() * 2.6,
          age: 0,
          tw: Math.random() * 6.28 + now,
        });
      }
    };

    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("a")) return;
      goneRef.current = !goneRef.current;
      goal = goneRef.current ? 1 : 0;
      setGone(goneRef.current);
      if (goneRef.current) spawnUntil = performance.now() + 1800;
    };
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerdown", onDown);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now / 1000;

      // tilt: the room turns a little toward the pointer, with a slow breath when idle
      const ease = Math.min(dt * 2.2, 1);
      look.x += (look.tx - look.x) * ease;
      look.y += (look.ty - look.y) * ease;
      const bx = reduced ? 0 : Math.sin(t * 0.21) * 0.25;
      const by = reduced ? 0 : Math.sin(t * 0.17 + 1) * 0.2;
      const lx = look.x + bx;
      const ly = look.y + by;

      level += (goal - level) * Math.min(dt * (goal ? 0.55 : 0.9), 1);
      const L = level;
      room.style.transform = `perspective(1400px) rotateY(${lx * 1.6}deg) rotateX(${-ly * 1.1}deg) translate3d(${-lx * 1.2}%, ${-ly * 0.8}%, 0) scale(${SCALE + L * 0.06})`;
      room.style.filter = `brightness(${1 + L * 0.9}) sepia(${L * 0.6}) saturate(${1 + L * 0.4}) blur(${L * 6}px)`;
      room.style.opacity = String(1 - smooth(0.35, 1, L) * 0.85);
      glow.style.opacity = String(smooth(0, 0.6, L));
      glow.style.setProperty("--gr", `${20 + L * 140}vmax`);

      // gold motes rising from the open Bible
      if (goal === 1 && now < spawnUntil && !reduced) spawn(Math.ceil(dt * 200), t);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        m.age += dt;
        if (m.age > m.life || (goal === 0 && m.age > 0.6 && Math.random() < dt * 3)) {
          motes.splice(i, 1);
          continue;
        }
        m.vx *= 1 - dt * 0.6;
        m.vy = m.vy * (1 - dt * 0.6) - dt * 12;
        m.x += m.vx * dt + Math.sin(t * 0.8 + m.tw) * dt * 8;
        m.y += m.vy * dt;
        const f = Math.min(m.age / 0.4, 1) * (1 - smooth(0.6, 1, m.age / m.life));
        const a = f * (0.35 + 0.3 * Math.sin(t * 3 + m.tw));
        const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 6);
        g.addColorStop(0, `rgba(255,236,190,${a})`);
        g.addColorStop(0.25, `rgba(240,190,110,${a * 0.5})`);
        g.addColorStop(1, "rgba(200,140,60,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r * 6, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerdown", onDown);
    };
  }, [focus.x, focus.y, size.w, size.h]);

  const v = idx === null ? null : DAILY[idx];
  return (
    <section data-tone="ink" className="relative h-[100svh] min-h-[560px] overflow-hidden bg-[#070504]" aria-label="A quiet study on a rainy night">
      <div ref={hostRef} className="absolute inset-0 cursor-pointer select-none" aria-hidden>
        <div ref={roomRef} className="absolute inset-0 will-change-transform" style={{ transformOrigin: "50% 55%" }}>
          {video ? (
            <video
              className="h-full w-full object-cover"
              style={{ objectPosition: "var(--ox) 50%" }}
              src={video}
              poster={image}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="h-full w-full object-cover" style={{ objectPosition: "var(--ox) 50%" }} src={image} alt="" draggable={false} />
          )}
          {/* a soft vignette, as a lens would give */}
          <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at 45% 55%, transparent 55%, rgba(0,0,0,0.55) 100%)" }} />
        </div>
        <div
          ref={glowRef}
          className="pointer-events-none absolute inset-0 opacity-0"
          style={{
            background:
              "radial-gradient(circle var(--gr, 20vmax) at var(--fx, 35%) var(--fy, 66%), rgba(255,226,170,0.95) 0%, rgba(214,160,80,0.75) 30%, rgba(120,80,30,0.55) 60%, rgba(20,12,6,0.9) 100%)",
            mixBlendMode: "normal",
          }}
        />
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      </div>

      <p
        className={`pointer-events-none absolute inset-x-0 bottom-[7svh] text-center text-[11px] uppercase tracking-[0.35em] text-paper/60 transition-opacity duration-1000 ${hint && !gone ? "opacity-100" : "opacity-0"}`}
      >
        Touch · <span lang="ko">눌러 보세요</span>
      </p>

      <div
        className={`absolute inset-x-0 top-1/2 z-10 -translate-y-1/2 px-6 text-center transition-all duration-1000 sm:px-10 ${gone ? "opacity-100 delay-[1600ms]" : "pointer-events-none opacity-0"}`}
      >
        {v && (
          <div className="mx-auto max-w-2xl [text-shadow:0_1px_18px_rgba(40,20,0,0.55)]">
            <p className="label justify-center !text-ink/70">
              Word for today · <span lang="ko">오늘의 말씀</span>
            </p>
            <p
              lang={v.lang}
              dir={v.lang === "hbo" ? "rtl" : "ltr"}
              className="mt-5 text-2xl text-[#3a2208] sm:text-4xl"
              style={{ fontFamily: v.lang === "hbo" ? "var(--font-hebrew), serif" : "var(--font-greek-serif), serif" }}
            >
              {v.orig}
            </p>
            <p className="mt-4 font-serif text-lg italic leading-snug text-[#1e1206] sm:text-2xl">{v.kjv}</p>
            <p lang="ko" className="mt-3 text-sm leading-7 text-[#2a1a0a]/80">
              {v.ko}
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3 text-xs">
              <span className="font-mono tracking-wider text-[#5a3510]">
                {v.ref.en} · <span lang="ko">{v.ref.ko}</span>
              </span>
              <Link href={v.href} className="rounded-full bg-ink px-4 py-2 text-paper transition hover:bg-[#3a2208]">
                Read · 읽기 →
              </Link>
              <a href="#books" className="rounded-full border border-ink/40 px-4 py-2 text-ink transition hover:border-ink">
                All 66 books · 성경 전체 ↓
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function smooth(a: number, b: number, x: number) {
  const k = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return k * k * (3 - 2 * k);
}
