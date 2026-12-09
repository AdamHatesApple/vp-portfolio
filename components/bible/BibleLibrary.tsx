"use client";

import Link from "next/link";
import { animate, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import corpus from "../../data/bible/corpus.json";
import { BOOKS, BOOK_GROUPS } from "../../lib/bible/books";
import SplitReveal from "../motion/SplitReveal";
import WordMap, { GROUP_COLORS } from "./WordMap";

const STATS = [
  { en: "Words", ko: "단어", n: corpus.reduce((a, b) => a + b.ch.reduce((x, y) => x + y, 0), 0) },
  { en: "Verses", ko: "절", n: corpus.reduce((a, b) => a + b.verses, 0) },
  { en: "Chapters", ko: "장", n: corpus.reduce((a, b) => a + b.ch.length, 0) },
  { en: "Books", ko: "권", n: corpus.length },
];

function CountUp({ to, delay = 0 }: { to: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => {
    if (!inView || !ref.current) return;
    const el = ref.current;
    const c = animate(0, to, { duration: 2.2, delay, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => (el.textContent = Math.round(v).toLocaleString("en")) });
    return () => c.stop();
  }, [inView, to, delay]);
  return <span ref={ref}>0</span>;
}

const greekFont = { fontFamily: "var(--font-greek-serif), serif" } as const;

/** Library of the 27 books: a typographic index, each book opening into the reader. */
export default function BibleLibrary() {
  const [last, setLast] = useState<{ href: string; label: string } | null>(null);
  useEffect(() => {
    try {
      const s = JSON.parse(window.localStorage.getItem("bttb-last-chapter") || "null");
      if (s?.href && s?.label) setLast(s);
    } catch {}
  }, []);

  return (
    <main>
      <section data-tone="ink" className="relative h-[100svh] min-h-[640px] overflow-hidden" aria-label="The Bible">
        <WordMap />
        {/* on phones the map sits above the text; this keeps the text readable */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[68%] bg-gradient-to-t from-ink via-ink/85 to-transparent lg:hidden" />
        <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-6 pb-14 sm:px-10 sm:pb-20">
          <div className="max-w-xl">
            <p className="label">Ad fontes · Greek New Testament</p>
            <SplitReveal as="h1" onView={false} delay={0.1} text="The Bible" className="mt-6 font-serif text-[20vw] leading-[0.9] tracking-[-0.02em] sm:text-[11vw] lg:text-[8.5rem]" />
            <dl className="mt-6 grid max-w-md grid-cols-4 gap-4 border-t border-line pt-4">
              {STATS.map((s, k) => (
                <div key={s.en}>
                  <dt className="text-[10px] uppercase tracking-[0.22em] text-muted">
                    {s.en} <span lang="ko" className="block normal-case tracking-normal">{s.ko}</span>
                  </dt>
                  <dd className="mt-1 font-mono text-sm sm:text-base">
                    <CountUp to={s.n} delay={0.4 + k * 0.15} />
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 hidden max-w-md text-sm leading-7 text-muted sm:block">
              Every point of light is one word of the Byzantine Textform, from Matthew 1:1 at the centre to the last word of Revelation at the rim. Hover to find a chapter; click to read it.
            </p>
            <p lang="ko" className="mt-1 max-w-md text-sm leading-7 text-muted">
              빛 한 점이 신약 그리스어 본문의 단어 하나예요. 가운데 마태복음 1:1에서 바깥 끝 요한계시록 마지막 단어까지 순서대로 놓였어요. 점 위에 올리면 장이 보이고, 누르면 그 장을 읽어요.
            </p>
            <div className="pointer-events-auto mt-6 flex flex-wrap gap-3">
              <Link href={last?.href || "/bible/matthew/1"} className="rounded-full bg-[var(--fg)] px-6 py-3 text-sm text-[var(--bg)] transition hover:bg-rubric hover:text-paper">
                {last ? `Continue · ${last.label}` : "Begin · Matthew 1"}
              </Link>
              <Link href="/bible/john/1" className="rounded-full border border-line px-6 py-3 text-sm transition hover:border-gold">
                <span lang="grc" style={greekFont}>Ἐν ἀρχῇ ἦν ὁ λόγος</span> · John 1
              </Link>
            </div>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-[10px] uppercase tracking-[0.22em] text-muted lg:absolute lg:bottom-20 lg:right-10 lg:mt-0 lg:flex-col lg:items-end" aria-label="Colour key">
            {BOOK_GROUPS.map((g) => (
              <li key={g.id} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: GROUP_COLORS[g.id], boxShadow: `0 0 10px ${GROUP_COLORS[g.id]}` }} />
                {g.en} <span lang="ko" className="normal-case tracking-normal">{g.ko}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section data-tone="paper" className="px-6 pb-32 pt-24 sm:px-10 sm:pt-32" aria-label="Books of the New Testament">
        <div className="mx-auto max-w-7xl space-y-20">
          {BOOK_GROUPS.map((g, gi) => (
            <div key={g.id} className="reveal grid gap-6 md:grid-cols-[13rem_1fr] md:gap-10">
              <div className="flex items-baseline justify-between md:block">
                <p className="font-mono text-xs text-rubric">{String(gi + 1).padStart(2, "0")}</p>
                <h2 className="mt-2 text-[11px] uppercase tracking-[0.3em] text-muted">
                  {g.en} <span className="ml-2 normal-case tracking-normal">{g.ko}</span>
                </h2>
              </div>
              <ul className="border-t border-line">
                {BOOKS.filter((b) => b.group === g.id).map((b) => (
                  <li key={b.code} className="group border-b border-line">
                    <Link href={`/bible/${b.slug}/1`} className="grid grid-cols-[1fr_auto] items-baseline gap-4 py-5 transition-colors sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]">
                      <span lang="grc" style={greekFont} className="text-2xl transition-colors group-hover:text-rubric sm:text-3xl">
                        {b.greek}
                      </span>
                      <span className="hidden text-sm text-muted sm:block">
                        {b.en} · <span lang="ko">{b.ko}</span>
                      </span>
                      <span className="font-mono text-[11px] text-muted">
                        {b.chapters} {b.chapters === 1 ? "chapter" : "ch."}
                        <span className="ml-3 inline-block transition-transform group-hover:translate-x-1">→</span>
                      </span>
                      <span className="col-span-2 -mt-3 text-xs text-muted sm:hidden">
                        {b.en} · <span lang="ko">{b.ko}</span>
                      </span>
                    </Link>
                    {b.chapters > 1 && (
                      <div className="hidden flex-wrap gap-1 pb-5 group-hover:flex group-focus-within:flex">
                        {Array.from({ length: b.chapters }, (_, k) => k + 1).map((n) => (
                          <Link key={n} href={`/bible/${b.slug}/${n}`} className="grid h-8 w-8 place-items-center rounded border border-line text-[11px] transition hover:border-rubric hover:bg-rubric hover:text-paper">
                            {n}
                          </Link>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="text-xs leading-6 text-muted">
            Greek text: The New Testament in the Original Greek: Byzantine Textform 2018, edited by Maurice A. Robinson and William G. Pierpont, released to the public domain. Parsing by Maurice A. Robinson; definitions from Strong&apos;s Dictionary of the Greek Words (1890).
          </p>
        </div>
      </section>
    </main>
  );
}
