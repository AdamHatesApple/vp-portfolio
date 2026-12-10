"use client";

import { motion, useMotionTemplate, useMotionValue, useScroll, useSpring, useTransform } from "motion/react";
import { useRef } from "react";
import type { HeroSectionData } from "../../sanity/lib/site";
import { sizedImage } from "../../sanity/lib/site";
import SplitReveal from "../motion/SplitReveal";
import ArkStorm from "../three/ArkStorm";
import WordRiver from "../three/WordRiver";
import Button from "../site/Button";
import type { SiteText } from "../../sanity/siteTextFields";

const ease = [0.16, 1, 0.3, 1] as const;

export default function HeroSection({ data, text }: { data: HeroSectionData; text: SiteText }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const titleY = useTransform(scrollYProgress, [0, 1], ["0%", "35%"]);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);
  const logosX = useTransform(scrollYProgress, [0, 1], ["0%", "-25%"]);
  const imageScale = useTransform(scrollYProgress, [0, 1], [1.05, 1.3]);

  // Soft light that follows the pointer
  const mx = useMotionValue(50);
  const my = useMotionValue(40);
  const sx = useSpring(mx, { stiffness: 60, damping: 20 });
  const sy = useSpring(my, { stiffness: 60, damping: 20 });
  const glow = useMotionTemplate`radial-gradient(38rem circle at ${sx}% ${sy}%, rgba(198,162,90,0.18), transparent 60%)`;

  const imageUrl = sizedImage(data.image?.url, 2200);
  // Older documents have no value yet: show the ark by default
  const scene = data.scene || "ark";
  const showScene = scene !== "none";
  const sceneOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0.25]);

  return (
    <section
      ref={ref}
      data-tone="ink"
      className="relative flex min-h-[100svh] flex-col justify-end overflow-hidden px-6 pb-14 pt-32 sm:px-10 sm:pb-20"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mx.set(((e.clientX - r.left) / r.width) * 100);
        my.set(((e.clientY - r.top) / r.height) * 100);
      }}
    >
      {imageUrl && (
        <motion.div className="absolute inset-0 -z-10" style={{ scale: imageScale }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt="" className="h-full w-full object-cover opacity-45" fetchPriority="high" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-ink/20" />
        </motion.div>
      )}
      {showScene && (
        <motion.div className="pointer-events-none absolute inset-0 -z-10" style={{ opacity: sceneOpacity }}>
          {scene === "ark" ? <ArkStorm className="absolute inset-0" /> : <WordRiver className="absolute inset-0" />}
          {/* Keeps the title readable over the moving letters */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_15%_70%,rgba(14,13,11,0.7),transparent_55%)]" />
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-ink to-transparent" />
        </motion.div>
      )}
      <motion.div aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={{ backgroundImage: glow }} />

      {/* Giant Greek words drifting behind the title (only without the 3D scene) */}
      {!showScene && <motion.div
        aria-hidden
        className="pointer-events-none absolute left-0 top-[18%] -z-10 whitespace-nowrap font-serif text-[34vw] leading-none text-transparent [-webkit-text-stroke:1px_rgba(241,235,223,0.09)]"
        style={{ x: logosX }}
      >
        Ἐν ἀρχῇ ἦν ὁ λόγος
      </motion.div>}

      <motion.div className="mx-auto w-full max-w-7xl" style={{ y: titleY, opacity: fade }}>
        {data.eyebrow && (
          <motion.p className="label" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.2 }}>
            {data.eyebrow}
          </motion.p>
        )}

        {data.title && (
          <SplitReveal
            as="h1"
            onView={false}
            delay={0.3}
            text={data.title}
            className="mt-6 max-w-6xl font-serif text-[13vw] leading-[0.95] tracking-[-0.02em] sm:text-[8.5vw] lg:text-[7.2vw]"
          />
        )}

        <div className="mt-12 grid gap-10 border-t border-line pt-8 md:grid-cols-[1fr_auto] md:items-end">
          <div className="space-y-6">
            {data.subtitle && (
              <motion.p
                className="max-w-xl text-base leading-8 text-muted sm:text-lg"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1, ease, delay: 0.9 }}
              >
                {data.subtitle}
              </motion.p>
            )}
            {!!data.buttons?.length && (
              <motion.div
                className="flex flex-wrap gap-3"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1, ease, delay: 1.05 }}
              >
                {data.buttons.map((b, i) =>
                  b?.href && b.label ? (
                    <Button key={b.href + i} href={b.href} variant={i === 0 ? "solid" : "ghost"}>
                      {b.label}
                    </Button>
                  ) : null,
                )}
              </motion.div>
            )}
          </div>

          {data.verse?.text && (
            <motion.figure
              className="max-w-xs border-l border-rubric pl-5"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 1.2, ease, delay: 1.2 }}
            >
              <blockquote className="font-serif text-lg italic leading-7">“{data.verse.text}”</blockquote>
              {data.verse.reference && (
                <figcaption className="mt-3 text-[10px] uppercase tracking-[0.3em] text-gold">{data.verse.reference}</figcaption>
              )}
            </motion.figure>
          )}
        </div>
      </motion.div>

      {scene === "ark" && (
        <motion.p
          aria-hidden
          className="absolute right-6 top-24 hidden max-w-[14rem] text-right text-[10px] uppercase leading-5 tracking-[0.3em] text-muted sm:right-10 md:block"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 2.4, duration: 1.2 }}
        >
          {text.heroHintMove}
          <br />
          {text.heroHintClick}
          <span className="mt-2 block font-serif text-xs normal-case tracking-normal text-gold">{text.heroHintVerse}</span>
        </motion.p>
      )}

      <motion.div
        aria-hidden
        className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[9px] uppercase tracking-[0.4em] text-muted sm:flex"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.8 }}
      >
        {text.heroScroll}
        <span className="relative h-10 w-px overflow-hidden bg-[var(--line)]">
          <motion.span
            className="absolute inset-x-0 top-0 h-1/2 bg-rubric"
            animate={{ y: ["-100%", "200%"] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          />
        </span>
      </motion.div>
    </section>
  );
}
