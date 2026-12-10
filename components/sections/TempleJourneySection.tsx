"use client";

import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { useRef } from "react";
import SplitReveal from "../motion/SplitReveal";
import TempleJourney from "../three/temple/TempleJourney";
import { TEMPLE_STOP_IDS, type TempleStopId } from "../three/temple/stops";
import { fillText, two } from "../../sanity/siteTextFields";

const ease = [0.16, 1, 0.3, 1] as const;

type Chapter = {
  stop: string;
  title: string;
  eyebrow?: string | null;
  lead?: string | null;
  body?: string | null;
  verse?: { text?: string | null; reference?: string | null } | null;
  note?: string | null;
};

const KNOWN = new Set<string>(TEMPLE_STOP_IDS);

/**
 * Scroll story through the Tabernacle: the 3D scene stays pinned while each chapter
 * scrolls past and the camera moves to that chapter's stop. A button that is always in
 * reach skips the whole journey and goes straight to the works below (`skipHref`).
 */
export default function TempleJourneySection({
  skipHref,
  chapters,
  skipLabel,
  skipLabelKo,
  notInText,
  counter,
}: {
  skipHref: string;
  chapters: Chapter[];
  skipLabel: string;
  skipLabelKo: string;
  notInText: string;
  counter: string;
}) {
  // a chapter whose scene the model does not have is left out, so the camera never has nowhere to go
  const list = chapters.filter((c) => KNOWN.has(c.stop));
  const stops = list.map((c) => c.stop as TempleStopId);
  const ref = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => {
    progress.current = v * (list.length - 1);
  });
  const total = String(list.length).padStart(2, "0");

  return (
    <section ref={ref} data-tone="ink" className="relative" style={{ height: `${list.length * 100}svh` }}>
      <div className="sticky top-0 h-[100svh] overflow-hidden bg-ink">
        <TempleJourney stops={stops} progress={progress} className="absolute inset-0" />
        {/* keeps the text column readable */}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(11,11,13,0.8)_0%,rgba(11,11,13,0.42)_36%,transparent_60%)] max-md:bg-[linear-gradient(0deg,rgba(11,11,13,0.92)_0%,rgba(11,11,13,0.55)_48%,transparent_72%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink to-transparent" />
        <a
          href={skipHref}
          className="absolute bottom-5 right-5 z-20 rounded-full border border-paper/35 bg-ink/55 px-5 py-3 text-[11px] uppercase tracking-[0.24em] text-paper backdrop-blur transition hover:border-gold hover:text-gold sm:bottom-8 sm:right-10 max-md:bottom-auto max-md:top-20"
        >
          {skipLabel} <span lang="ko" className="normal-case tracking-normal">· {skipLabelKo}</span> ↓
        </a>
      </div>

      <div className="pointer-events-none absolute inset-0">
        {list.map((c, i) => (
          <article key={`${c.stop}-${i}`} className="flex h-[100svh] items-end px-6 pb-14 pt-28 sm:px-10 md:items-center md:pb-0" aria-label={c.title}>
            <motion.div
              className="mx-auto w-full max-w-7xl"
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
                  <SplitReveal as="h1" onView={false} delay={0.4} text={c.title} className="mt-5 font-serif text-[11vw] leading-[0.98] tracking-[-0.02em] sm:text-[6.4vw] lg:text-[5.2vw]" />
                ) : (
                  <h2 className="mt-5 font-serif text-[8vw] leading-[1] tracking-[-0.015em] sm:text-[4.6vw] lg:text-[3.4vw]">{c.title}</h2>
                )}
                {c.lead && <p className="mt-4 font-serif text-xl italic text-gold sm:text-2xl">{c.lead}</p>}
                {c.body && <p className="mt-4 max-w-lg text-sm leading-7 text-muted sm:text-lg sm:leading-8">{c.body}</p>}
                {c.verse?.text && (
                  <figure className="mt-6 max-w-md border-l border-rubric pl-5 max-md:hidden">
                    <blockquote className="font-serif text-lg italic leading-7">“{c.verse.text}”</blockquote>
                    <figcaption className="mt-3 text-[10px] uppercase tracking-[0.3em] text-gold">{c.verse.reference}</figcaption>
                  </figure>
                )}
                {c.note && (
                  <p className="mt-5 max-w-md text-xs leading-6 text-muted/80">
                    <span className="mr-2 font-mono uppercase tracking-[0.2em] text-gold/80">{notInText}</span>
                    {c.note}
                  </p>
                )}
              </div>
            </motion.div>
          </article>
        ))}
      </div>
    </section>
  );
}
