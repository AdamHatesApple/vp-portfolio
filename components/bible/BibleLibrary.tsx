"use client";

import Link from "next/link";
import { animate, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import corpus from "../../data/bible/corpus.json";
import { BOOK_GROUPS, OT_GROUPS, booksOf } from "../../lib/bible/books";
import SplitReveal from "../motion/SplitReveal";
import SeaHero, { type VerseWording } from "./SeaHero";
import { fillText, two, type SiteText } from "../../sanity/siteTextFields";

const STATS = [
  { id: "Words", n: corpus.ot.words + corpus.nt.words },
  { id: "Verses", n: corpus.ot.verses + corpus.nt.verses },
  { id: "Chapters", n: corpus.ot.chapters + corpus.nt.chapters },
  { id: "Books", n: corpus.ot.books + corpus.nt.books },
] as const;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const TESTAMENTS = [
  { id: "ot" as const, key: "Ot" as const, orig: "תּוֹרָה נְבִיאִים וּכְתוּבִים", groups: OT_GROUPS, font: "var(--font-hebrew)", lang: "hbo" },
  { id: "nt" as const, key: "Nt" as const, orig: "Ἡ Καινὴ Διαθήκη", groups: BOOK_GROUPS, font: "var(--font-greek-serif)", lang: "grc" },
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


/** Library of the 27 books: a typographic index, each book opening into the reader. */
export default function BibleLibrary({ text, verses }: { text: SiteText; verses: VerseWording[] }) {
  const tx = text as Record<string, string>;
  const [last, setLast] = useState<{ href: string; label: string } | null>(null);
  const [tab, setTab] = useState<"ot" | "nt">("ot");
  useEffect(() => {
    try {
      const s = JSON.parse(window.localStorage.getItem("bttb-last-chapter") || "null");
      if (s?.href && s?.label) setLast(s);
    } catch {}
  }, []);

  return (
    <main>
      <SeaHero text={text} verses={verses} />

      <section id="books" data-tone="paper" className="scroll-mt-0 px-6 pt-28 sm:px-10 sm:pt-36" aria-label="Read">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[1.2fr_1fr] lg:items-end">
          <div>
            <p className="label">{text.bibleLabel}</p>
            <SplitReveal as="h2" delay={0.1} text={text.bibleTitle} className="mt-6 font-serif text-[18vw] leading-[0.9] tracking-[-0.02em] sm:text-[11vw] lg:text-[8.5rem]" />
          </div>
          <div className="max-w-md space-y-5">
            <dl className="grid grid-cols-4 gap-4 border-t border-line pt-4">
              {STATS.map((s, k) => (
                <div key={s.id}>
                  <dt className="text-[10px] uppercase tracking-[0.22em] text-muted">
                    {tx[`stat${s.id}`]} <span lang="ko" className="block normal-case tracking-normal">{tx[`stat${s.id}Ko`]}</span>
                  </dt>
                  <dd className="mt-1 font-mono text-sm sm:text-base">
                    <CountUp to={s.n} delay={0.2 + k * 0.15} />
                  </dd>
                </div>
              ))}
            </dl>
            <p className="leading-7 text-muted">
              {text.bibleIntro}
            </p>
            <p lang="ko" className="text-sm leading-7 text-muted">
              {text.bibleIntroKo}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link href={last?.href || "/bible/matthew/1"} className="rounded-full bg-[var(--fg)] px-6 py-3 text-sm text-[var(--bg)] transition hover:bg-rubric hover:text-paper">
                {last ? <>{text.bibleContinue} · {last.label}</> : text.bibleBegin}
              </Link>
              <Link href="/bible/john/1" className="rounded-full border border-line px-6 py-3 text-sm transition hover:border-rubric">
                {text.bibleJohn}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section data-tone="paper" className="px-6 pb-32 pt-20 sm:px-10 sm:pt-28" aria-label="Books of the Bible">
        <div className="mx-auto max-w-7xl">
          <div role="tablist" aria-label="Testament" className="sticky top-16 z-20 -mx-6 flex gap-2 border-b border-line bg-[var(--bg)]/92 px-6 py-3 backdrop-blur sm:-mx-10 sm:px-10">
            {TESTAMENTS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-full px-5 py-2 text-sm transition ${tab === t.id ? "bg-[var(--fg)] text-[var(--bg)]" : "border border-line text-muted hover:text-[var(--fg)]"}`}
              >
                {text[`${t.id}Name`]} · <span lang="ko">{text[`${t.id}NameKo`]}</span> <span className="ml-1 font-mono text-[11px] opacity-60">{corpus[t.id].books}</span>
              </button>
            ))}
          </div>
          {TESTAMENTS.filter((x) => x.id === tab).map((t) => (
            <div key={t.id} className="mt-14 space-y-20">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <p lang={t.lang} dir={t.id === "ot" ? "rtl" : "ltr"} style={{ fontFamily: t.font }} className="text-3xl text-muted sm:text-4xl">
                  {t.orig}
                </p>
                <p className="text-[11px] uppercase tracking-[0.3em] text-muted">{text[`${t.id}Note`]}</p>
              </div>
              {t.groups.map((g, gi) => (
                <div key={g.id} className="grid gap-6 md:grid-cols-[13rem_1fr] md:gap-10">
                  <div className="flex items-baseline justify-between md:block">
                    <p className="font-mono text-xs text-rubric">{fillText(text.numBibleGroup, { n: two(gi + 1) })}</p>
                    <h2 className="mt-2 text-[11px] uppercase tracking-[0.3em] text-muted">
                      {tx[`group${t.key}${cap(g.id)}`]} <span className="ml-2 normal-case tracking-normal">{tx[`group${t.key}${cap(g.id)}Ko`]}</span>
                    </h2>
                  </div>
                  <ul className="border-t border-line">
                    {booksOf(t.id)
                      .filter((b) => b.group === g.id)
                      .map((b) => (
                        <li key={b.code} className="group border-b border-line">
                          <Link href={`/bible/${b.slug}/1`} className="grid grid-cols-[1fr_auto] items-baseline gap-4 py-5 transition-colors sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]">
                            <span lang={t.lang} style={{ fontFamily: t.font }} className="text-2xl transition-colors group-hover:text-rubric sm:text-3xl">
                              {b.orig}
                            </span>
                            <span className="hidden text-sm text-muted sm:block">
                              {b.en} · <span lang="ko">{b.ko}</span>
                            </span>
                            <span className="font-mono text-[11px] text-muted">
                              {b.chapters} {b.chapters === 1 ? text.chapterOne : text.chapterMany}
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
            </div>
          ))}
          <div className="mt-20 space-y-2 text-xs leading-6 text-muted">
            <p>
              {text.bibleCreditHebrew}
            </p>
            <p>
              {text.bibleCreditGreek}
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
