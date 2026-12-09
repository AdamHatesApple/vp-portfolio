"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ChapterData, Token } from "../../lib/bible/load";

type Props = ChapterData & {
  book: { slug: string; en: string; ko: string; greek: string; chapters: number };
  chapter: number;
  numeral: string;
  prev: { href: string; label: string } | null;
  next: { href: string; label: string } | null;
  source: { text: string; parsing: string; lexicon: string; url: string };
};
type Mode = "read" | "inter";
type Lang = "en" | "ko" | "both";
type Pick = { v: number; i: number };

const greekFont = { fontFamily: "var(--font-greek-serif), serif" } as const;
const strip = (w: string) => w.replace(/[.,·;:’'“”"()\[\]—¶]/g, "");

export default function Reader(props: Props) {
  const { book, chapter, verses, lex, codes, notes } = props;
  const [mode, setMode] = useState<Mode>("read");
  const [lang, setLang] = useState<Lang>("both");
  const [pick, setPick] = useState<Pick | null>(null);
  const [chaptersOpen, setChaptersOpen] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem("bttb-reader");
    if (saved) {
      try {
        const s = JSON.parse(saved);
        if (s.mode === "read" || s.mode === "inter") setMode(s.mode);
        if (s.lang === "en" || s.lang === "ko" || s.lang === "both") setLang(s.lang);
      } catch {}
    }
  }, []);
  useEffect(() => window.localStorage.setItem("bttb-reader", JSON.stringify({ mode, lang })), [mode, lang]);
  useEffect(() => {
    window.localStorage.setItem("bttb-last-chapter", JSON.stringify({ href: `/bible/${book.slug}/${chapter}`, label: `${book.en} ${chapter}` }));
  }, [book.slug, book.en, chapter]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPick(null);
        setChaptersOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const word: Token | null = pick ? verses.find((v) => v.v === pick.v)?.words[pick.i] ?? null : null;
  const focus = word?.s[0];
  const count = useMemo(() => (focus ? verses.reduce((n, v) => n + v.words.filter((w) => w.s.includes(focus)).length, 0) : 0), [focus, verses]);
  const select = useCallback((v: number, i: number) => setPick((p) => (p && p.v === v && p.i === i ? null : { v, i })), []);
  const showEn = lang !== "ko";
  const showKo = lang !== "en";

  return (
    <main data-tone="paper" className="min-h-screen px-5 pb-32 pt-32 sm:px-10 sm:pt-40">
      <div className="mx-auto max-w-7xl">
        <nav className="flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-[0.28em] text-muted" aria-label="Breadcrumb">
          <Link href="/bible" className="transition hover:text-[var(--fg)]">
            The Bible
          </Link>
          <span aria-hidden>/</span>
          <span>{book.en}</span>
        </nav>

        <header className="mt-10 grid gap-8 border-b border-line pb-10 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <h1 lang="grc" style={greekFont} className="text-[13vw] leading-[1] tracking-[-0.01em] sm:text-[8vw] lg:text-[6.5rem]">
              {book.greek} <span className="text-rubric">{props.numeral}</span>
            </h1>
            <p className="mt-4 font-serif text-xl text-muted sm:text-2xl">
              {book.en} {chapter} · {book.ko} {chapter}장
            </p>
          </div>
          <div className="flex items-center gap-2">
            {props.prev ? (
              <Link href={props.prev.href} className="rounded-full border border-line px-4 py-2 text-xs transition hover:border-rubric" aria-label={`Previous: ${props.prev.label}`}>
                ← {props.prev.label}
              </Link>
            ) : null}
            {props.next ? (
              <Link href={props.next.href} className="rounded-full border border-line px-4 py-2 text-xs transition hover:border-rubric" aria-label={`Next: ${props.next.label}`}>
                {props.next.label} →
              </Link>
            ) : null}
          </div>
        </header>

        {/* toolbar */}
        <div className="sticky top-16 z-30 -mx-5 mt-0 border-b border-line bg-[var(--bg)]/92 px-5 py-3 backdrop-blur sm:-mx-10 sm:px-10">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs">
            <Seg value={mode} onChange={setMode} options={[["read", "Reading · 읽기"], ["inter", "Interlinear · 대역"]]} label="View" />
            <Seg value={lang} onChange={setLang} options={[["en", "EN"], ["ko", "한국어"], ["both", "EN + 한"]]} label="Notes language" />
            <div className="relative ml-auto">
              <button type="button" onClick={() => setChaptersOpen((o) => !o)} aria-expanded={chaptersOpen} className="rounded-full border border-line px-4 py-2 transition hover:border-rubric">
                Chapter {chapter} / {book.chapters} ▾
              </button>
              <AnimatePresence>
                {chaptersOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                    className="absolute right-0 top-full z-40 mt-2 grid w-[min(86vw,22rem)] grid-cols-7 gap-1.5 rounded-lg border border-line bg-[var(--bg)] p-3 shadow-[0_20px_60px_rgba(0,0,0,0.18)]"
                  >
                    {Array.from({ length: book.chapters }, (_, k) => k + 1).map((n) => (
                      <Link
                        key={n}
                        href={`/bible/${book.slug}/${n}`}
                        onClick={() => setChaptersOpen(false)}
                        className={`grid h-9 place-items-center rounded-md border text-xs transition ${n === chapter ? "border-rubric bg-rubric text-paper" : "border-line hover:border-rubric"}`}
                      >
                        {n}
                      </Link>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
          <article lang="grc" aria-label={`${book.en} ${chapter}, Greek text`}>
            {mode === "read" ? (
              <ReadingText verses={verses} pick={pick} focus={focus} onPick={select} />
            ) : (
              <Interlinear verses={verses} lex={lex} pick={pick} focus={focus} onPick={select} showEn={showEn} showKo={showKo} />
            )}
            {notes && (
              <section className="mt-16 border-t border-line pt-8" lang="en">
                <p className="label">Translation · 번역</p>
                <ol className="mt-6 space-y-5">
                  {verses.map((v) => {
                    const n = notes.verses[String(v.v)];
                    if (!n) return null;
                    return (
                      <li key={v.v} className="grid grid-cols-[2rem_1fr] gap-3">
                        <span className="pt-1 font-mono text-[11px] text-rubric">{v.v}</span>
                        <div className="space-y-1">
                          {showEn && <p className="font-serif text-lg leading-7">{n.en}</p>}
                          {showKo && <p lang="ko" className="leading-7 text-muted">{n.ko}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ol>
                <p className="mt-6 text-xs leading-6 text-muted">{notes.note}</p>
              </section>
            )}
          </article>

          {/* word study: a column on wide screens, a sheet on phones */}
          <aside className="hidden lg:block">
            <div className="sticky top-36">
              {word ? (
                <WordCard word={word} lex={lex} codes={codes} count={count} showEn={showEn} showKo={showKo} onClose={() => setPick(null)} />
              ) : (
                <div className="border-l border-line pl-6 text-sm leading-7 text-muted">
                  <p className="label">Word study</p>
                  <p className="mt-4">Tap any Greek word to see its dictionary form, its parsing and Strong&apos;s definition.</p>
                  <p lang="ko" className="mt-2">
                    그리스어 단어를 누르면 원형, 품사 분석, Strong 사전 뜻이 나와요.
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>

        <AnimatePresence>
          {word && (
            <motion.div
              key={`${pick?.v}-${pick?.i}`}
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 32, stiffness: 320 }}
              className="fixed inset-x-0 bottom-0 z-50 max-h-[58svh] overflow-y-auto rounded-t-2xl border-t border-line bg-[var(--bg)] p-6 shadow-[0_-20px_60px_rgba(0,0,0,0.25)] lg:hidden"
              role="dialog"
              aria-label="Word study"
            >
              <WordCard word={word} lex={lex} codes={codes} count={count} showEn={showEn} showKo={showKo} onClose={() => setPick(null)} />
            </motion.div>
          )}
        </AnimatePresence>

        <footer className="mt-24 border-t border-line pt-8 text-xs leading-6 text-muted" lang="en">
          <p>{props.source.text}</p>
          <p>{props.source.parsing}</p>
          <p>{props.source.lexicon}</p>
          <p className="mt-2">
            Short glosses and meanings: Jeffrey Dodson, Greek Lexicon of the New Testament (public domain). A gloss gives a word's usual sense and can miss its sense in context. Korean notes marked BTTB are drafts by BTTB.
          </p>
          <a href={props.source.url} className="mt-2 inline-block underline decoration-line underline-offset-4 hover:decoration-rubric" target="_blank" rel="noreferrer">
            Source data
          </a>
        </footer>
      </div>
    </main>
  );
}

function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string][]; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-full border border-line p-0.5">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`rounded-full px-3.5 py-1.5 transition ${value === v ? "bg-[var(--fg)] text-[var(--bg)]" : "text-muted hover:text-[var(--fg)]"}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

type TextProps = { verses: ChapterData["verses"]; pick: Pick | null; focus?: number; onPick: (v: number, i: number) => void };

function wordClass(active: boolean, same: boolean) {
  if (active) return "bg-rubric text-paper";
  if (same) return "underline decoration-gold decoration-2 underline-offset-[6px]";
  return "hover:bg-[color-mix(in_oklab,var(--color-gold)_22%,transparent)]";
}

/** The Greek as a printed page: paragraphs, small red verse numbers. */
function ReadingText({ verses, pick, focus, onPick }: TextProps) {
  const paras: (typeof verses)[] = [];
  verses.forEach((v, k) => {
    if (k === 0 || v.para) paras.push([]);
    paras[paras.length - 1].push(v);
  });
  return (
    <div style={greekFont} className="max-w-[46rem] space-y-6 text-[1.45rem] leading-[2.1] sm:text-[1.6rem]">
      {paras.map((p, k) => (
        <p key={k} className={k === 0 ? "first-letter:float-left first-letter:mr-2 first-letter:font-serif first-letter:text-[4.4em] first-letter:leading-[0.8] first-letter:text-rubric" : ""}>
          {p.map((v) => (
            <span key={v.v} id={`v${v.v}`}>
              <sup className="mr-1 font-sans text-[0.5em] font-medium text-rubric">{v.v}</sup>
              {v.words.map((w, i) => {
                const active = pick?.v === v.v && pick.i === i;
                const same = !active && focus !== undefined && w.s.includes(focus);
                return (
                  <span key={i}>
                    <button type="button" onClick={() => onPick(v.v, i)} className={`rounded-[3px] px-[1px] transition-colors ${wordClass(active, same)}`}>
                      {w.t}
                    </button>{" "}
                  </span>
                );
              })}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}

/** Word under word: Greek, gloss, parsing. */
function Interlinear({ verses, lex, pick, focus, onPick, showEn, showKo }: TextProps & { lex: ChapterData["lex"]; showEn: boolean; showKo: boolean }) {
  return (
    <div className="space-y-10">
      {verses.map((v) => (
        <div key={v.v} id={`v${v.v}`} className="grid grid-cols-[2rem_1fr] gap-3 border-t border-line pt-6">
          <span className="pt-2 font-mono text-[11px] text-rubric">{v.v}</span>
          <div className="flex flex-wrap gap-x-1 gap-y-4">
            {v.words.map((w, i) => {
              const e = lex[w.s[0]];
              const active = pick?.v === v.v && pick.i === i;
              const same = !active && focus !== undefined && w.s.includes(focus);
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => onPick(v.v, i)}
                  className={`flex min-w-[4.5rem] flex-col items-center rounded-md px-2 py-1.5 text-center transition-colors ${active ? "bg-rubric text-paper" : same ? "bg-[color-mix(in_oklab,var(--color-gold)_20%,transparent)]" : "hover:bg-[color-mix(in_oklab,var(--color-gold)_14%,transparent)]"}`}
                >
                  <span style={greekFont} className="text-xl leading-8 sm:text-[1.4rem]">
                    {strip(w.t)}
                  </span>
                  {showEn && e?.gloss && <span className={`max-w-[9rem] truncate text-[11px] ${active ? "text-paper/85" : "text-muted"}`}>{e.gloss}</span>}
                  {showKo && e?.ko && (
                    <span lang="ko" className={`max-w-[9rem] truncate text-[11px] ${active ? "text-paper/85" : "text-muted"}`}>
                      {e.ko}
                    </span>
                  )}
                  <span className={`mt-0.5 font-mono text-[9px] tracking-wider ${active ? "text-paper/75" : "text-gold"}`}>{w.c}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function WordCard({
  word,
  lex,
  codes,
  count,
  showEn,
  showKo,
  onClose,
}: {
  word: Token;
  lex: ChapterData["lex"];
  codes: ChapterData["codes"];
  count: number;
  showEn: boolean;
  showKo: boolean;
  onClose: () => void;
}) {
  const parse = codes[word.c];
  const speak = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "el-GR";
    u.rate = 0.8;
    const voice = window.speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith("el"));
    if (voice) u.voice = voice;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  };
  return (
    <div className="text-sm leading-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p lang="grc" style={greekFont} className="text-4xl leading-tight">
            {strip(word.t)}
          </p>
          <p className="mt-2 font-mono text-[11px] tracking-wider text-gold">{word.c}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close word study" className="rounded-full border border-line px-3 py-1 text-xs transition hover:border-rubric">
          ✕
        </button>
      </div>
      {parse && (
        <div className="mt-5 border-t border-line pt-4">
          <p className="label">Parsing · 품사 분석</p>
          {showEn && <p className="mt-2">{parse.en}</p>}
          {showKo && (
            <p lang="ko" className="text-muted">
              {parse.ko}
            </p>
          )}
        </div>
      )}
      {word.s.map((n) => {
        const e = lex[n];
        if (!e) return null;
        return (
          <div key={n} className="mt-5 border-t border-line pt-4">
            <div className="flex items-baseline justify-between gap-3">
              <p lang="grc" style={greekFont} className="text-2xl">
                {e.lemma}
              </p>
              <span className="font-mono text-[11px] text-muted">G{n}</span>
            </div>
            <p className="text-muted">
              <i>{e.translit}</i>
              {e.pron ? ` · ${e.pron}` : ""}
              <button type="button" onClick={() => speak(e.lemma)} className="ml-3 text-xs text-rubric hover:underline" title="Uses your browser's modern Greek voice, not a reconstruction of Koine pronunciation">
                ▶ listen
              </button>
            </p>
            {e.bttb && (
              <div className="mt-3 rounded-md bg-[color-mix(in_oklab,var(--color-gold)_12%,transparent)] p-3">
                <p className="text-[10px] uppercase tracking-[0.24em] text-rubric">BTTB note · 해설</p>
                {showKo && <p lang="ko">{e.bttb.meaningKo}</p>}
                {showEn && <p>{e.bttb.meaningEn}</p>}
                {showKo && e.bttb.originKo && (
                  <p lang="ko" className="mt-1 text-muted">
                    {e.bttb.originKo}
                  </p>
                )}
                {showEn && e.bttb.originEn && <p className="mt-1 text-muted">{e.bttb.originEn}</p>}
              </div>
            )}
            {e.full && (
              <p className="mt-3 font-serif text-lg leading-7">{e.full}</p>
            )}
            <p className="mt-3">
              <span className="text-[10px] uppercase tracking-[0.24em] text-muted">Strong · </span>
              {e.def}
            </p>
            {e.kjv && (
              <p className="mt-1 text-muted">
                <span className="text-[10px] uppercase tracking-[0.24em]">KJV · </span>
                {e.kjv}
              </p>
            )}
            {e.deriv && <p className="mt-1 text-xs text-muted">{e.deriv}</p>}
          </div>
        );
      })}
      <p className="mt-5 border-t border-line pt-4 text-xs text-muted">
        {count} {count === 1 ? "time" : "times"} in this chapter · 이 장에서 {count}번
      </p>
    </div>
  );
}
