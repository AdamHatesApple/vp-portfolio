"use client";

import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { ArkJourneySectionData } from "../../sanity/lib/site";
import ArkJourney from "../three/journey/ArkJourney";
import { createStormAudio, type StormAudio } from "../three/journey/stormAudio";
import { OUTRO, STOP_IDS, type StopId } from "../three/journey/stops";
import Button from "../site/Button";
import SplitReveal from "../motion/SplitReveal";
import { fillText, two } from "../../sanity/siteTextFields";

const ease = [0.16, 1, 0.3, 1] as const;

/**
 * Scroll story through Noah's Ark. The 3D scene stays pinned while each
 * chapter scrolls past; the camera moves to that chapter's stop.
 */
export default function ArkJourneySection({ data, notInText, counter, sound }: { data: ArkJourneySectionData; notInText: string; counter: string; sound: { on: string; off: string } }) {
  const chapters = (data.chapters || []).filter((c) => c?.title);
  const stops = chapters.map((c) => (STOP_IDS.includes(c.stop as StopId) ? (c.stop as StopId) : "sail"));
  const ref = useRef<HTMLElement>(null);
  const progress = useRef(0);
  // ending on Ararat: the scroll runs on while the camera pulls back and the wordmark comes up
  const finale = stops.length > 0 && stops[stops.length - 1] === "ararat";
  const extra = finale ? OUTRO : 0;
  const span = Math.max(chapters.length - 1, 0) + extra;
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  // the storm is heard from the visitor's first press on; the button turns it off and on
  const audio = useRef<StormAudio | null>(null);
  // browsers play nothing before the first press, so the button reads "off" until then
  const [playing, setPlaying] = useState(false);
  const wasPlaying = useRef(false);
  useEffect(() => {
    const a = createStormAudio();
    audio.current = a;
    const off = a.onMuted(() => setPlaying(a.started && !a.muted));
    return () => {
      off();
      a.dispose();
      audio.current = null;
    };
  }, []);
  // as the next (light) section rises over the scene the sound fades out, and comes back on the way up
  useEffect(() => {
    const onScroll = () => {
      const el = ref.current;
      if (!el) return;
      const left = el.getBoundingClientRect().bottom / window.innerHeight; // 1 = the scene fills the screen, 0 = gone
      audio.current?.setPresence(Math.min(Math.max((left - 0.2) / 0.75, 0), 1));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);
  const markRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  // set straight on the elements (scroll-linked animations in Motion can be offloaded to
  // ScrollTimeline, which did not track this sticky layout)
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    progress.current = v * span;
    if (!finale) return;
    const past = progress.current - (chapters.length - 1);
    const ramp = (a: number, b: number) => Math.min(Math.max((past - a) / (b - a), 0), 1);
    if (markRef.current) {
      markRef.current.style.opacity = String(ramp(1.2, 1.7));
      markRef.current.style.transform = `translateY(${(1 - ramp(1.2, 2.0)) * 40}px)`;
    }
    if (shadeRef.current) shadeRef.current.style.opacity = String(1 - ramp(0, 0.45));
  });
  const finaleTitle = data.finaleTitle || "BTTB MOVEMENT";

  if (!chapters.length) return null;
  const total = String(chapters.length).padStart(2, "0");

  return (
    <section ref={ref} data-tone="ink" className="relative" style={{ height: `${(chapters.length + extra) * 100}svh` }}>
      <div className="sticky top-0 h-[100svh] overflow-hidden bg-ink">
        <ArkJourney stops={stops} progress={progress} audio={audio} className="absolute inset-0" />
        {/* keeps the text column readable */}
        <div ref={shadeRef} className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(11,11,13,0.82)_0%,rgba(11,11,13,0.45)_38%,transparent_62%)] max-md:bg-[linear-gradient(0deg,rgba(11,11,13,0.9)_0%,rgba(11,11,13,0.5)_45%,transparent_70%)]" />
        {finale && (
          <div
            ref={markRef}
            style={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-start px-6 pt-[16svh] text-center will-change-transform md:justify-center md:pt-0"
          >
            <p className="font-serif text-[13vw] leading-[0.9] tracking-[0.04em] text-ink/90 sm:text-[9vw] lg:text-[8vw]">
              {finaleTitle}
            </p>
            {data.finaleText && (
              <p className="mt-6 text-[11px] uppercase tracking-[0.5em] text-ink/70 sm:text-xs">{data.finaleText}</p>
            )}
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink to-transparent" />
      </div>

      <div className="pointer-events-none absolute inset-0">
        {chapters.map((c, i) => (
          <article
            key={c._key}
            className="flex h-[100svh] items-end px-6 pb-16 pt-28 sm:px-10 md:items-center md:pb-0"
            aria-label={c.title || undefined}
          >
            <motion.div
              className="pointer-events-auto mx-auto w-full max-w-7xl"
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ amount: 0.55 }}
              transition={{ duration: 1.1, ease }}
            >
              <div className="max-w-xl">
                <p className="label flex items-center gap-3">
                  <span className="font-mono text-gold">
                    {fillText(counter, { n: two(i + 1), total })}
                  </span>
                  {c.eyebrow && <span>{c.eyebrow}</span>}
                </p>
                {i === 0 ? (
                  <SplitReveal
                    as="h1"
                    onView={false}
                    delay={0.4}
                    text={c.title || ""}
                    className="mt-6 font-serif text-[11vw] leading-[0.98] tracking-[-0.02em] sm:text-[6.4vw] lg:text-[5.2vw]"
                  />
                ) : (
                  <h2 className="mt-6 font-serif text-[9vw] leading-[1] tracking-[-0.015em] sm:text-[5vw] lg:text-[3.8vw]">{c.title}</h2>
                )}
                {c.body && <p className="mt-6 max-w-lg text-base leading-8 text-muted sm:text-lg">{c.body}</p>}
                {c.verse?.text && (
                  <figure className="mt-8 max-w-md border-l border-rubric pl-5">
                    <blockquote className="font-serif text-lg italic leading-7">“{c.verse.text}”</blockquote>
                    {c.verse.reference && (
                      <figcaption className="mt-3 text-[10px] uppercase tracking-[0.3em] text-gold">{c.verse.reference}</figcaption>
                    )}
                  </figure>
                )}
                {c.note && (
                  <p className="mt-6 max-w-md text-xs leading-6 text-muted/80">
                    <span className="mr-2 font-mono uppercase tracking-[0.2em] text-gold/80">{notInText}</span>
                    {c.note}
                  </p>
                )}
                {!!c.buttons?.length && (
                  <div className="mt-8 flex flex-wrap gap-3">
                    {c.buttons.map((b, k) =>
                      b?.href && b.label ? (
                        <Button key={b.href + k} href={b.href} variant={k === 0 ? "solid" : "ghost"}>
                          {b.label}
                        </Button>
                      ) : null,
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </article>
        ))}
      </div>
      {/* the sound button rides above the text, so words passing under it never take the press */}
      <div className="pointer-events-none absolute inset-0 z-30">
        <div className="sticky top-0 h-[100svh]">
            <button
              type="button"
              aria-pressed={playing}
              // the same press also wakes the sound (a listener on the window), so note the state before it does
              onPointerDown={() => (wasPlaying.current = playing)}
              onKeyDown={() => (wasPlaying.current = playing)}
              onClick={() => audio.current?.setMuted(wasPlaying.current)}
              className={`pointer-events-auto absolute bottom-8 right-6 flex items-center gap-3 rounded-full border px-5 py-3 text-[11px] uppercase tracking-[0.28em] backdrop-blur-sm transition-colors sm:right-10 sm:text-xs ${
                playing ? "border-gold/60 bg-ink/40 text-paper hover:border-gold" : "border-paper/40 bg-ink/40 text-paper/80 hover:border-gold hover:text-paper"
              }`}
            >
              <svg aria-hidden viewBox="0 0 24 24" className={`h-4 w-4 ${playing ? "text-gold" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" />
                {playing ? (
                  <>
                    <path d="M15.5 9a4.2 4.2 0 0 1 0 6" />
                    <path d="M18 6.5a7.8 7.8 0 0 1 0 11" />
                  </>
                ) : (
                  <path d="M16 9.5l5 5m0-5l-5 5" />
                )}
              </svg>
              {playing ? sound.on : sound.off}
            </button>
        </div>
      </div>
    </section>
  );
}
