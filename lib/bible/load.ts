import { readFile } from "node:fs/promises";
import path from "node:path";
import { lemmaDictionary } from "../../data/lexicon/lemmas";
import type { Book } from "./books";
// note: the BTTB note for the article (G3588) was written for one verse, so it is not shown elsewhere
import { parseRobinson } from "./robinson";

/** One word as stored: [surface form with punctuation, Strong's number(s), Robinson parsing code]. */
type RawToken = [string, number | number[], string];
type RawVerse = { v: number; p: 0 | 1; w: RawToken[] };
type StrongsEntry = { lemma: string; translit: string; pron: string; def: string; deriv: string; kjv: string; brief: string; full: string };

export type Token = { t: string; s: number[]; c: string };
export type Verse = { v: number; para: boolean; words: Token[] };
export type LexEntry = StrongsEntry & {
  gloss: string; // short English gloss for the interlinear line
  ko?: string; // BTTB Korean meaning, where written
  bttb?: { meaningEn: string; meaningKo: string; originEn: string; originKo: string };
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

export async function loadChapter(book: Book, chapter: number): Promise<ChapterData | null> {
  const data = await json<{ chapters: RawVerse[][] }>(`rp2018/${book.code}.json`);
  const raw = data.chapters[chapter - 1];
  if (!raw) return null;
  const strongs = await json<Record<string, StrongsEntry>>("strongs-greek.json");
  const verses: Verse[] = raw
    .filter((v) => v.w.length)
    .map((v) => ({ v: v.v, para: v.p === 1, words: v.w.map(([t, s, c]) => ({ t, s: Array.isArray(s) ? s : [s], c })) }));
  const lex: Record<number, LexEntry> = {};
  const codes: ChapterData["codes"] = {};
  for (const v of verses)
    for (const w of v.words) {
      if (!codes[w.c]) {
        const p = parseRobinson(w.c);
        codes[w.c] = { en: p.en, ko: p.ko };
      }
      for (const n of w.s) {
        if (lex[n] || !strongs[n]) continue;
        const e = strongs[n];
        const b = bttbFor(e.lemma);
        lex[n] = { ...e, gloss: shortGloss(e, n), ko: shortKo(n, b?.meaningKo), bttb: b && n !== 3588 ? { meaningEn: b.meaningEn, meaningKo: b.meaningKo, originEn: b.originEn, originKo: clean(b.originKo) } : undefined };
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
