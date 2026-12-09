"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BOOKS, BOOK_GROUPS } from "../../lib/bible/books";
import SplitReveal from "../motion/SplitReveal";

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
    <main data-tone="paper">
      <section className="px-6 pb-16 pt-40 sm:px-10 sm:pb-24 sm:pt-52">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[1.3fr_1fr] lg:items-end">
          <div>
            <p className="label">Ad fontes · Greek New Testament</p>
            <SplitReveal as="h1" onView={false} delay={0.1} text="The Bible" className="mt-6 font-serif text-[18vw] leading-[0.9] tracking-[-0.02em] sm:text-[11vw] lg:text-[9rem]" />
          </div>
          <div className="max-w-md space-y-5">
            <p className="font-serif text-2xl leading-snug sm:text-3xl">Read the text. Examine the words. Follow the evidence.</p>
            <p className="leading-7 text-muted">
              All twenty-seven books in the Byzantine Majority Text (Robinson-Pierpont 2018). Tap any word for its dictionary form, its parsing and Strong&apos;s definition.
            </p>
            <p lang="ko" className="text-sm leading-7 text-muted">
              신약 27권 전체를 다수사본 본문으로 읽습니다. 단어를 누르면 원형, 품사 분석, 사전 뜻이 나옵니다.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href={last?.href || "/bible/matthew/1"} className="rounded-full bg-[var(--fg)] px-6 py-3 text-sm text-[var(--bg)] transition hover:bg-rubric hover:text-paper">
                {last ? `Continue · ${last.label}` : "Begin · Matthew 1"}
              </Link>
              <Link href="/bible/john/1" className="rounded-full border border-line px-6 py-3 text-sm transition hover:border-rubric">
                Ἐν ἀρχῇ ἦν ὁ λόγος · John 1
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="px-6 pb-32 sm:px-10" aria-label="Books of the New Testament">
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
