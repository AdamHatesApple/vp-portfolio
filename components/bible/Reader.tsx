"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { booksOf } from "../../lib/bible/books";
import type { ChapterData, LexEntry, LookupEntry, Token } from "../../lib/bible/load";
import SplitReveal from "../motion/SplitReveal";
import { useLens } from "./useLens";
import { SITE_TEXT_DEFAULTS, fillText, type SiteText } from "../../sanity/siteTextFields";

type Props = ChapterData & {
  book: { slug: string; en: string; ko: string; orig: string; chapters: number; index: number; testament: "ot" | "nt" };
  chapter: number;
  numeral: string;
  prev: { href: string; label: string } | null;
  next: { href: string; label: string } | null;
  source: { text: string; parsing: string; lexicon: string; url: string };
  text: SiteText;
};
type Mode = "read" | "inter";
type Lang = "en" | "ko" | "both";
type Pick = { v: number; i: number };

/** The original-language font is set per page (Greek or Hebrew) through a CSS variable. */
const greekFont = { fontFamily: "var(--orig-font), serif" } as const;
const strip = (w: string) => w.replace(/[.,·;:’'“”"()\[\]—¶׃]/g, "");
/** Which testament the page shows: Hebrew is read right to left. */
const Orig = createContext<{ ot: boolean; lang: string; dir: "ltr" | "rtl"; text: SiteText }>({ ot: false, lang: "grc", dir: "ltr", text: SITE_TEXT_DEFAULTS });
/** Puts a number in the {n} places of a wording. */
const fill = (template: string, n: number | string) => template.replaceAll("{n}", String(n));

export default function Reader(props: Props) {
  const { book, chapter, verses, lex, codes, notes, text } = props;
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
  // every place the chosen word's lemma appears in this chapter, in reading order
  const occ = useMemo(() => {
    if (!focus) return [] as Pick[];
    const out: Pick[] = [];
    for (const v of verses) v.words.forEach((w, i) => w.s.includes(focus) && out.push({ v: v.v, i }));
    return out;
  }, [focus, verses]);
  const count = occ.length;
  const at = pick ? occ.findIndex((o) => o.v === pick.v && o.i === pick.i) : -1;
  const step = useCallback(
    (dir: 1 | -1) => {
      if (!occ.length) return;
      const o = occ[(at + dir + occ.length) % occ.length];
      setPick(o);
      document.getElementById(`w-${o.v}-${o.i}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    },
    [occ, at],
  );
  const select = useCallback((v: number, i: number) => setPick((p) => (p && p.v === v && p.i === i ? null : { v, i })), []);
  const ot = book.testament === "ot";
  const orig = useMemo(() => ({ ot, lang: ot ? "hbo" : "grc", dir: (ot ? "rtl" : "ltr") as "ltr" | "rtl", text }), [ot, text]);
  const showEn = lang !== "ko";
  const textRef = useRef<HTMLElement>(null);
  useLens(textRef, [book.slug, chapter, mode, lang]);
  const showKo = lang !== "en";

  return (
    <Orig.Provider value={orig}>
    <main data-tone="paper" className="relative min-h-screen px-5 pb-32 pt-32 sm:px-10 sm:pt-40" style={{ ["--orig-font" as string]: ot ? "var(--font-hebrew)" : "var(--font-greek-serif)" }}>
      <div aria-hidden className="vellum pointer-events-none fixed inset-0 -z-10" />
      <div className="mx-auto max-w-7xl">
        <nav className="flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-[0.28em] text-muted" aria-label="Breadcrumb">
          <Link href="/bible" className="transition hover:text-[var(--fg)]">
            {text.readerBack}
          </Link>
          <span aria-hidden>/</span>
          <span>{book.en}</span>
        </nav>

        <header className="mt-10 grid gap-8 border-b border-line pb-10 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <h1 lang={orig.lang} dir={orig.dir} style={greekFont} className="text-[13vw] leading-[1] tracking-[-0.01em] sm:text-[8vw] lg:text-[6.5rem]">
              <SplitReveal key={`${book.slug}-${chapter}`} as="span" onView={false} text={book.orig} />{" "}
              <motion.span key={`n-${chapter}`} initial={{ opacity: 0, filter: "blur(8px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} transition={{ delay: 0.35, duration: 0.9 }} className="gold-leaf inline-block">
                {props.numeral}
              </motion.span>
            </h1>
            <p className="mt-4 font-serif text-xl text-muted sm:text-2xl">
              {book.en} {chapter} · {book.ko} {chapter}{text.readerChapterKo}
            </p>
            {book.chapters > 1 && book.chapters <= 50 && (
              <nav aria-label="Chapters" className="mt-6 flex max-w-2xl flex-wrap gap-x-1 gap-y-1 font-mono text-[11px]">
                {Array.from({ length: book.chapters }, (_, k) => k + 1).map((n) => (
                  <Link
                    key={n}
                    href={`/bible/${book.slug}/${n}`}
                    aria-current={n === chapter ? "page" : undefined}
                    className={`relative grid h-7 min-w-7 place-items-center px-1 transition-colors ${n === chapter ? "text-rubric after:absolute after:inset-x-1 after:bottom-0 after:h-px after:bg-rubric" : "text-muted hover:text-[var(--fg)]"}`}
                  >
                    {n}
                  </Link>
                ))}
              </nav>
            )}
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
            <Seg value={mode} onChange={setMode} options={[["read", text.readerModeRead], ["inter", text.readerModeInter]]} label="View" />
            <Seg value={lang} onChange={setLang} options={[["en", text.readerLangEn], ["ko", text.readerLangKo], ["both", text.readerLangBoth]]} label="Notes language" />
            <div className="relative ml-auto">
              <button type="button" onClick={() => setChaptersOpen((o) => !o)} aria-expanded={chaptersOpen} className="rounded-full border border-line px-4 py-2 transition hover:border-rubric">
                {text.readerChapter} {fillText(text.numReaderChapter, { n: chapter, total: book.chapters })} ▾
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
          <motion.article ref={textRef} key={`${book.slug}-${chapter}-${mode}`} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }} lang={orig.lang} dir={orig.dir} aria-label={`${book.en} ${chapter}, ${ot ? "Hebrew" : "Greek"} text`}>
            {mode === "read" ? (
              <ReadingText verses={verses} pick={pick} focus={focus} onPick={select} />
            ) : (
              <Interlinear verses={verses} lex={lex} pick={pick} focus={focus} onPick={select} showEn={showEn} showKo={showKo} />
            )}
            {notes && (
              <section className="mt-16 border-t border-line pt-8" lang="en" dir="ltr">
                <p className="label">{text.readerTranslation}</p>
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
          </motion.article>

          {/* word study: a column on wide screens, a sheet on phones */}
          <aside className="hidden lg:block">
            <div className="sticky top-36">
              {word ? (
                <WordCard key={`${pick?.v}-${pick?.i}`} word={word} lex={lex} codes={codes} count={count} at={at} onStep={step} bookIndex={book.index} showEn={showEn} showKo={showKo} onClose={() => setPick(null)} />
              ) : (
                <div className="border-l border-line pl-6 text-sm leading-7 text-muted">
                  <p className="label">{text.readerWordStudy}</p>
                  <p className="mt-4">{ot ? text.readerHintHebrew : text.readerHintGreek}</p>
                  <p lang="ko" className="mt-2">
                    {ot ? text.readerHintHebrewKo : text.readerHintGreekKo}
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
              <WordCard word={word} lex={lex} codes={codes} count={count} at={at} onStep={step} bookIndex={book.index} showEn={showEn} showKo={showKo} onClose={() => setPick(null)} />
            </motion.div>
          )}
        </AnimatePresence>

        <footer className="mt-24 border-t border-line pt-8 text-xs leading-6 text-muted" lang="en">
          <p>{props.source.text}</p>
          <p>{props.source.parsing}</p>
          <p>{props.source.lexicon}</p>
          <p className="mt-2">
            {text.readerGlossNote}
          </p>
          <a href={props.source.url} className="mt-2 inline-block underline decoration-line underline-offset-4 hover:decoration-rubric" target="_blank" rel="noreferrer">
            {text.readerSourceLink}
          </a>
        </footer>
      </div>
    </main>
    </Orig.Provider>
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
  if (active) return "bg-rubric text-paper shadow-[0_6px_24px_-6px_rgba(179,54,31,0.6)]";
  if (same) return "lemma-glow";
  return "hover:bg-[color-mix(in_oklab,var(--color-gold)_22%,transparent)]";
}

/** The Greek as a printed page: paragraphs, small red verse numbers. */
function ReadingText({ verses, pick, focus, onPick }: TextProps) {
  const { ot } = useContext(Orig);
  const paras: (typeof verses)[] = [];
  verses.forEach((v, k) => {
    if (k === 0 || v.para) paras.push([]);
    paras[paras.length - 1].push(v);
  });
  return (
    <div style={greekFont} className={`max-w-[46rem] space-y-6 ${ot ? "text-[1.7rem] leading-[2.2] sm:text-[1.95rem]" : "text-[1.45rem] leading-[2.1] sm:text-[1.6rem]"}`}>
      {paras.map((p, k) => (
        <p key={k}>
          {p.map((v) => (
            <span key={v.v} id={`v${v.v}`}>
              {!ot && k === 0 && v === p[0] ? null : <sup className="mr-1 font-sans text-[0.5em] font-medium text-rubric">{v.v}</sup>}
              {v.words.map((w, i) => {
                const active = pick?.v === v.v && pick.i === i;
                const same = !active && focus !== undefined && w.s.includes(focus);
                // the chapter opens with an illuminated initial, as in a manuscript
                const first = !ot && k === 0 && v === p[0] && i === 0;
                const chars = Array.from(w.t.normalize("NFC"));
                return (
                  <span key={i}>
                    {first && <Initial letter={chars[0]} />}
                    <button data-lens data-marked={active || same ? "1" : undefined} id={`w-${v.v}-${i}`} type="button" aria-label={first ? w.t : undefined} onClick={() => onPick(v.v, i)} className={`relative inline-block rounded-[3px] px-[2px] py-[0.08em] leading-[1.3] transition-[color,background-color,transform,box-shadow] duration-200 ease-out will-change-transform ${wordClass(active, same)}`}>
                      {first ? chars.slice(1).join("") : w.t}
                    </button>{w.t.endsWith("־") ? "" : " "}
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
                  data-lens
                  id={`w-${v.v}-${i}`}
                  type="button"
                  onClick={() => onPick(v.v, i)}
                  className={`relative flex min-w-[4.5rem] flex-col items-center rounded-md px-2 py-1.5 text-center transition-[color,background-color,transform] duration-300 ease-out ${active ? "bg-rubric text-paper" : same ? "bg-[color-mix(in_oklab,var(--color-gold)_20%,transparent)]" : "hover:bg-[color-mix(in_oklab,var(--color-gold)_14%,transparent)]"}`}
                >
                  <span style={greekFont} className="text-xl leading-8 sm:text-[1.4rem]">
                    {strip(w.t)}
                  </span>
                  {showEn && e?.gloss && <span dir="ltr" className={`max-w-[9rem] truncate text-[11px] ${active ? "text-paper/85" : "text-muted"}`}>{e.gloss}</span>}
                  {showKo && e?.ko && (
                    <span lang="ko" dir="ltr" className={`max-w-[9rem] truncate text-[11px] ${active ? "text-paper/85" : "text-muted"}`}>
                      {e.ko}
                    </span>
                  )}
                  <span dir="ltr" className={`mt-0.5 font-mono text-[9px] tracking-wider ${active ? "text-paper/75" : "text-gold"}`}>{w.c}</span>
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
  at,
  onStep,
  bookIndex,
  showEn,
  showKo,
  onClose,
}: {
  word: Token;
  lex: ChapterData["lex"];
  codes: ChapterData["codes"];
  count: number;
  at: number;
  onStep: (dir: 1 | -1) => void;
  bookIndex: number;
  showEn: boolean;
  showKo: boolean;
  onClose: () => void;
}) {
  const { ot, lang, text } = useContext(Orig);
  const parse = codes[word.c];
  // dictionary entries opened from Strong's numbers inside a definition, newest last
  const [trail, setTrail] = useState<string[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const toTop = () => {
    const sheet = root.current?.parentElement;
    if (sheet && sheet.scrollHeight > sheet.clientHeight) sheet.scrollTo({ top: 0 });
    else root.current?.scrollIntoView({ block: "nearest" });
  };
  const open = (code: string) => {
    setTrail((t) => [...t, code]);
    toTop();
  };
  const back = () => {
    setTrail((t) => t.slice(0, -1));
    toTop();
  };
  if (trail.length) {
    const prev = trail[trail.length - 2];
    return (
      <div ref={root} className="text-sm leading-7">
        <div className="flex items-center justify-between gap-4">
          <button type="button" onClick={back} aria-label="Back" className="flex items-center gap-2 rounded-full border border-line px-3 py-1 text-xs transition hover:border-rubric hover:text-rubric">
            <span aria-hidden>←</span>
            {prev ? (
              <span className="font-mono text-[11px]">{prev}</span>
            ) : (
              <span lang={lang} style={greekFont} className="text-base leading-none">
                {strip(word.t)}
              </span>
            )}
          </button>
          <button type="button" onClick={onClose} aria-label="Close word study" className="rounded-full border border-line px-3 py-1 text-xs transition hover:border-rubric">
            ✕
          </button>
        </div>
        {trail.length > 1 && (
          <p className="mt-3 font-mono text-[10px] tracking-wider text-muted">
            {trail.slice(0, -1).join(" → ")} → <span className="text-rubric">{trail[trail.length - 1]}</span>
          </p>
        )}
        <Lookup key={trail[trail.length - 1]} code={trail[trail.length - 1]} current={bookIndex} pageOt={ot} showEn={showEn} showKo={showKo} onOpen={open} />
      </div>
    );
  }
  return (
    <div ref={root} className="text-sm leading-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p lang={lang} style={greekFont} className="text-4xl leading-tight">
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
          <p className="label">{text.readerParsing}</p>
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
        return <EntryBody key={n} code={`${ot ? "H" : "G"}${n}`} e={e} hebrew={ot} current={bookIndex} showEn={showEn} showKo={showKo} onOpen={open} />;
      })}
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4 text-xs text-muted">
        <p>
          {count > 1 && at >= 0 ? `${at + 1} / ` : ""}
          {fill(count === 1 ? text.readerCountOne : text.readerCountMany, count)}
        </p>
        {count > 1 && (
          <div className="flex gap-1">
            <button type="button" onClick={() => onStep(-1)} aria-label="Previous occurrence" className="grid h-8 w-8 place-items-center rounded-full border border-line transition hover:border-rubric hover:text-rubric">
              ↑
            </button>
            <button type="button" onClick={() => onStep(1)} aria-label="Next occurrence" className="grid h-8 w-8 place-items-center rounded-full border border-line transition hover:border-rubric hover:text-rubric">
              ↓
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Reads a word aloud with the browser's own Hebrew or Greek voice. */
function speak(lemma: string, hebrew: boolean) {
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(lemma);
  u.lang = hebrew ? "he-IL" : "el-GR";
  u.rate = 0.8;
  const voice = window.speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith(hebrew ? "he" : "el"));
  if (voice) u.voice = voice;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

// Strong's numbering: Greek runs to G5624, Hebrew to H8674
const MAX = { G: 5624, H: 8674 } as const;
/** Dictionary text with every Strong's number ("H4872", "G922") turned into a link to that entry. */
function Refs({ s, onOpen }: { s: string; onOpen: (code: string) => void }) {
  const parts = s.split(/\b([GH]\d{1,4})\b/);
  return (
    <>
      {parts.map((p, i) => {
        if (i % 2 === 0) return p;
        const n = Number(p.slice(1));
        if (!n || n > MAX[p[0] as "G" | "H"]) return p;
        return (
          <button
            key={i}
            type="button"
            onClick={() => onOpen(p)}
            className="-mx-0.5 rounded px-0.5 font-mono text-[0.92em] text-rubric underline decoration-rubric/40 decoration-dotted underline-offset-4 transition hover:bg-[color-mix(in_oklab,var(--color-rubric)_10%,transparent)] hover:decoration-solid"
          >
            {p}
          </button>
        );
      })}
    </>
  );
}

/** One Strong's entry: headword, pronunciation, definitions with linked cross-references, and where it occurs. */
function EntryBody({ code, e, hebrew, current, showEn, showKo, onOpen, first = false }: { code: string; e: LexEntry; hebrew: boolean; current: number; showEn: boolean; showKo: boolean; onOpen: (code: string) => void; first?: boolean }) {
  const { text } = useContext(Orig);
  const font = { fontFamily: hebrew ? "var(--font-hebrew), serif" : "var(--font-greek-serif), serif" };
  return (
    <div className={first ? "mt-5" : "mt-5 border-t border-line pt-4"}>
      <div className="flex items-baseline justify-between gap-3">
        <p lang={hebrew ? "hbo" : "grc"} dir={hebrew ? "rtl" : "ltr"} style={font} className={first ? "text-4xl leading-tight" : "text-2xl"}>
          {e.lemma}
        </p>
        <span className="font-mono text-[11px] text-muted">{code}</span>
      </div>
      <p className="text-muted">
        <i>{e.translit}</i>
        {e.pron ? ` · ${e.pron}` : ""}
        <button type="button" onClick={() => speak(e.lemma, hebrew)} className="ml-3 text-xs text-rubric hover:underline" title={hebrew ? text.readerListenNoteHebrew : text.readerListenNoteGreek}>
          ▶ {text.readerListen}
        </button>
      </p>
      {e.bttb && (
        <div className="mt-3 rounded-md bg-[color-mix(in_oklab,var(--color-gold)_12%,transparent)] p-3">
          <p className="text-[10px] uppercase tracking-[0.24em] text-rubric">{text.readerBttbNote}</p>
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
        <p className="mt-3 font-serif text-lg leading-7">
          <Refs s={e.full} onOpen={onOpen} />
        </p>
      )}
      {e.def && (
        <p className="mt-3">
          <span className="text-[10px] uppercase tracking-[0.24em] text-muted">{text.readerStrong} · </span>
          <Refs s={e.def} onOpen={onOpen} />
        </p>
      )}
      {e.kjv && (
        <p className="mt-1 text-muted">
          <span className="text-[10px] uppercase tracking-[0.24em]">{text.readerKjv} · </span>
          <Refs s={e.kjv} onOpen={onOpen} />
        </p>
      )}
      {e.deriv && (
        <p className="mt-1 text-xs text-muted">
          <Refs s={e.deriv} onOpen={onOpen} />
        </p>
      )}
      {e.dist.some((c) => c > 0) && <Distribution dist={e.dist} current={current} ot={hebrew} />}
    </div>
  );
}

/** Entries fetched once per visit, shared by the column and the sheet. */
const lookups = new Map<string, Promise<LookupEntry | null>>();
function fetchEntry(code: string) {
  if (!lookups.has(code))
    lookups.set(
      code,
      fetch(`/api/strongs/${code}`)
        .then((r) => (r.ok ? (r.json() as Promise<LookupEntry>) : null))
        .catch(() => {
          lookups.delete(code);
          return null;
        }),
    );
  return lookups.get(code)!;
}

/** A dictionary entry opened from a cross-reference, in the same style as the word's own entry. */
function Lookup({ code, current, pageOt, showEn, showKo, onOpen }: { code: string; current: number; pageOt: boolean; showEn: boolean; showKo: boolean; onOpen: (code: string) => void }) {
  const { text } = useContext(Orig);
  const [state, setState] = useState<{ entry: LookupEntry | null; done: boolean }>({ entry: null, done: false });
  useEffect(() => {
    let live = true;
    fetchEntry(code).then((entry) => live && setState({ entry, done: true }));
    return () => {
      live = false;
    };
  }, [code]);
  if (!state.done)
    return (
      <div aria-busy className="mt-5 animate-pulse space-y-3">
        <div className="h-9 w-1/3 rounded bg-[color-mix(in_oklab,var(--fg)_10%,transparent)]" />
        <div className="h-3 w-2/3 rounded bg-[color-mix(in_oklab,var(--fg)_8%,transparent)]" />
        <div className="h-3 w-full rounded bg-[color-mix(in_oklab,var(--fg)_8%,transparent)]" />
        <div className="h-3 w-5/6 rounded bg-[color-mix(in_oklab,var(--fg)_8%,transparent)]" />
      </div>
    );
  if (!state.entry) return <p className="mt-5 text-muted">{text.readerLookupError}</p>;
  const e = state.entry;
  const hebrew = e.testament === "ot";
  // the bars mark this page's book only when the entry is from the same testament
  return <EntryBody code={e.code} e={e} hebrew={hebrew} current={hebrew === pageOt ? current : -1} showEn={showEn} showKo={showKo} onOpen={onOpen} first />;
}

/** Gold-leaf initial on a rubric panel, the size of two lines of text. */
function Initial({ letter }: { letter: string }) {
  return (
    <span aria-hidden className="initial float-left mr-4 mt-[0.35em] select-none">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" fill="none">
        <rect x="1.5" y="1.5" width="97" height="97" stroke="url(#leaf)" strokeWidth="1.5" />
        <rect x="6" y="6" width="88" height="88" stroke="url(#leaf)" strokeWidth="0.6" />
        {[
          [6, 6, 0],
          [94, 6, 90],
          [94, 94, 180],
          [6, 94, 270],
        ].map(([x, y, r]) => (
          <g key={r} transform={`translate(${x} ${y}) rotate(${r})`}>
            <path d="M0 0 C 6 1, 9 4, 10 10 C 4 9, 1 6, 0 0 Z" fill="url(#leaf)" opacity="0.9" />
          </g>
        ))}
        <defs>
          <linearGradient id="leaf" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f3dc9a" />
            <stop offset="0.45" stopColor="#b8893c" />
            <stop offset="0.7" stopColor="#f6e6b0" />
            <stop offset="1" stopColor="#9a7230" />
          </linearGradient>
        </defs>
      </svg>
      <span lang="grc" style={greekFont} className="gold-leaf relative grid h-full w-full place-items-center pb-[0.06em]">
        {letter}
      </span>
    </span>
  );
}

/** How often a lemma occurs in each of the 27 books, with this book marked. */
function Distribution({ dist, current, ot }: { dist: number[]; current: number; ot: boolean }) {
  const { text } = useContext(Orig);
  const BOOKS = booksOf(ot ? "ot" : "nt");
  const max = Math.max(...dist, 1);
  const total = dist.reduce((a, b) => a + b, 0);
  const groups = BOOKS.map((b, i) => (i > 0 && BOOKS[i - 1].group !== b.group ? i : -1)).filter((i) => i > 0);
  return (
    <div className="mt-5">
      <div className="flex items-baseline justify-between">
        <p className="text-[10px] uppercase tracking-[0.24em] text-muted">{ot ? text.readerDistOt : text.readerDistNt}</p>
        <p className="font-mono text-[11px] text-muted">{total.toLocaleString("en")}×</p>
      </div>
      <div className="relative mt-3 flex h-20 items-end gap-[2px]">
        {dist.map((c, i) => (
          <motion.div
            key={i}
            title={`${BOOKS[i].en} · ${BOOKS[i].ko}: ${c}`}
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={{ delay: i * 0.018, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className={`flex-1 origin-bottom rounded-t-[1px] ${groups.includes(i) ? "ml-[3px]" : ""}`}
            style={{
              height: c ? `${Math.max(5, (c / max) * 100)}%` : "1px",
              background: i === current ? "var(--color-rubric)" : "color-mix(in oklab, var(--fg) 24%, transparent)",
            }}
          />
        ))}
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[9px] uppercase tracking-wider text-muted">
        {(ot ? text.readerDistMarksOt : text.readerDistMarksNt).split(",").map((l, k) => (
          <span key={k}>{l.trim()}</span>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">
        {BOOKS[current] ? `${BOOKS[current].en}: ${dist[current]} · ` : ""}
        {fill(ot ? text.readerDistTotalOt : text.readerDistTotalNt, total.toLocaleString("en"))}
      </p>
    </div>
  );
}
