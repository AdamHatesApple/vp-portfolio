import { readFile } from "node:fs/promises";
import path from "node:path";
import { lemmaDictionary } from "../../data/lexicon/lemmas";
import { booksOf, type Book } from "./books";
import { parseOshb } from "./oshb";
// note: the BTTB note for the article (G3588) was written for one verse, so it is not shown elsewhere
import { parseRobinson } from "./robinson";

/** One word as stored: [surface form with punctuation, Strong's number(s), Robinson parsing code]. */
type RawToken = [string, number | number[], string, string?];
type RawVerse = { v: number; p: 0 | 1; w: RawToken[] };
type StrongsEntry = { lemma: string; translit: string; pron: string; def: string; deriv: string; kjv: string; brief: string; full: string };

export type Token = { t: string; s: number[]; c: string };
export type Verse = { v: number; para: boolean; words: Token[] };
export type LexEntry = StrongsEntry & {
  gloss: string; // short English gloss for the interlinear line
  ko?: string; // BTTB Korean meaning, where written
  bttb?: { meaningEn: string; meaningKo: string; originEn: string; originKo: string };
  dist: number[]; // occurrences in each book of the same testament, in canonical order
};
export type ChapterData = {
  verses: Verse[];
  lex: Record<number, LexEntry>;
  codes: Record<string, { en: string; ko: string }>;
  notes?: { note: string; verses: Record<string, { en: string; ko: string; src: string }> } | null;
};

const ROOT = path.join(process.cwd(), "data/bible");
const cache = new Map<string, unknown>();
async function json<T>(file: string): Promise<T> {
  if (!cache.has(file)) cache.set(file, JSON.parse(await readFile(path.join(ROOT, file), "utf8")));
  return cache.get(file) as T;
}

const bare = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
let bttbIndex: Map<string, (typeof lemmaDictionary)[string]> | null = null;
function bttbFor(lemma: string) {
  if (!bttbIndex) bttbIndex = new Map(Object.entries(lemmaDictionary).map(([k, v]) => [bare(k), v]));
  return bttbIndex.get(bare(lemma));
}

/** A short gloss from Dodson's brief definition, e.g. "a word" or "come into being". */
// where Dodson's first sense is not the word's usual NT sense
const GLOSS_FIX: Record<number, string> = { 1510: "be", 746: "beginning" };
function shortGloss(e: StrongsEntry, n: number) {
  if (GLOSS_FIX[n]) return GLOSS_FIX[n];
  const first = ((e.brief || e.def || "").split(/[,;]/)[0] ?? "").replace(/\([^)]*\)/g, "").trim();
  return first.replace(/^I /, "").replace(/^(a|an) /, "");
}
// placeholder sentences left in some draft entries; they carry no information about the word
const PLACEHOLDER = /(noun|verb|adjective|adverb|preposition|particle|conjunction|pronoun|numeral)에 해당합니다|구분하여 검토해야 합니다/;
const clean = (t?: string) => (t && !PLACEHOLDER.test(t) ? t : "");
/** First sense of a BTTB Korean meaning; the article gets a neutral gloss (its BTTB note is written for one verse). */
function shortKo(n: number, ko?: string) {
  if (n === 3588) return "그 (관사)";
  return ko ? ko.split(/[,;(]/)[0].trim() : undefined;
}

const dir = (b: Book) => (b.testament === "ot" ? "wlc" : "rp2018");

/** Occurrences of each Strong's number in each book, counted once per testament. */
const distIndex: Partial<Record<"ot" | "nt", Map<number, number[]>>> = {};
async function distribution(t: "ot" | "nt") {
  if (distIndex[t]) return distIndex[t]!;
  const books = booksOf(t);
  const idx = new Map<number, number[]>();
  for (const [bi, b] of books.entries()) {
    const d = await json<{ chapters: RawVerse[][] }>(`${dir(b)}/${b.code}.json`);
    for (const ch of d.chapters)
      for (const v of ch)
        for (const [, s] of v.w)
          for (const n of Array.isArray(s) ? s : [s]) {
            let row = idx.get(n);
            if (!row) idx.set(n, (row = new Array(books.length).fill(0)));
            row[bi]++;
          }
  }
  distIndex[t] = idx;
  return idx;
}

type HebrewEntry = { lemma: string; translit: string; pron: string; pos: string; lang: string; def: string; first: string; kjv: string; deriv: string };
let hebrewCache: Record<string, StrongsEntry & { first: string }> | null = null;
/** Strong's Hebrew in the same shape as the Greek entries. */
function hebrewLexicon(raw: Record<string, HebrewEntry>) {
  if (!hebrewCache)
    hebrewCache = Object.fromEntries(
      Object.entries(raw).map(([k, e]) => [k, { lemma: e.lemma, translit: e.translit, pron: e.pron, def: e.def, deriv: e.deriv, kjv: e.kjv, brief: "", full: "", first: e.first }]),
    );
  return hebrewCache;
}
// where Strong's first defined sense is not the word's usual sense in the Hebrew Bible
const HEBREW_GLOSS_FIX: Record<number, string> = { 430: "God", 3068: "the LORD (YHWH)", 853: "(object marker)", 834: "who, which", 3588: "that, for", 413: "to, toward", 5921: "on, over", 1961: "be, become" };
function hebrewGloss(e: StrongsEntry & { first?: string }, n: number) {
  if (HEBREW_GLOSS_FIX[n]) return HEBREW_GLOSS_FIX[n];
  if (e.first) return e.first;
  return ((e.kjv || "").split(/[,;.]/)[0] ?? "").replace(/[×+]/g, "").replace(/\([^)]*\)/g, "").trim();
}

/** One lexicon entry in the shape the reader shows. */
function entry(ot: boolean, n: number, e: StrongsEntry & { first?: string }, dist: Map<number, number[]>): LexEntry {
  const b = ot ? undefined : bttbFor(e.lemma);
  return { ...e, gloss: ot ? hebrewGloss(e, n) : shortGloss(e, n), ko: shortKo(n, b?.meaningKo), bttb: b && n !== 3588 ? { meaningEn: b.meaningEn, meaningKo: b.meaningKo, originEn: b.originEn, originKo: clean(b.originKo) } : undefined, dist: dist.get(n) ?? [] };
}

export type LookupEntry = LexEntry & { code: string; testament: "ot" | "nt" };
/** A single Strong's entry by its code ("H4872", "G3475"), for cross-references inside definitions. */
export async function loadEntry(code: string): Promise<LookupEntry | null> {
  const m = /^([GH])(\d{1,4})$/.exec(code.toUpperCase());
  if (!m) return null;
  const ot = m[1] === "H";
  const n = Number(m[2]);
  const strongs = ot ? hebrewLexicon(await json<Record<string, HebrewEntry>>("strongs-hebrew.json")) : await json<Record<string, StrongsEntry>>("strongs-greek.json");
  const e = strongs[n];
  if (!e) return null;
  const t = ot ? "ot" : "nt";
  return { ...entry(ot, n, e, await distribution(t)), code: `${m[1]}${n}`, testament: t };
}

export async function loadChapter(book: Book, chapter: number): Promise<ChapterData | null> {
  const ot = book.testament === "ot";
  const data = await json<{ chapters: RawVerse[][] }>(`${dir(book)}/${book.code}.json`);
  const raw = data.chapters[chapter - 1];
  if (!raw) return null;
  const strongs = ot ? hebrewLexicon(await json<Record<string, HebrewEntry>>("strongs-hebrew.json")) : await json<Record<string, StrongsEntry>>("strongs-greek.json");
  const dist = await distribution(book.testament);
  const verses: Verse[] = raw
    .filter((v) => v.w.length)
    .map((v) => ({ v: v.v, para: v.p === 1, words: v.w.map(([t, s, c]) => ({ t, s: Array.isArray(s) ? s : [s], c })) }));
  const lex: Record<number, LexEntry> = {};
  const codes: ChapterData["codes"] = {};
  for (const v of verses)
    for (const w of v.words) {
      if (!codes[w.c]) {
        const p = ot ? parseOshb(w.c) : parseRobinson(w.c);
        codes[w.c] = { en: p.en, ko: p.ko };
      }
      for (const n of w.s) {
        if (lex[n] || !strongs[n]) continue;
        lex[n] = entry(ot, n, strongs[n], dist);
      }
    }
  let notes: ChapterData["notes"] = null;
  try {
    notes = await json(`notes/${book.code}-${chapter}.json`);
  } catch {
    notes = null;
  }
  return { verses, lex, codes, notes };
}
