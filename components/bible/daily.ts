/**
 * Word for today: one verse a day, in a shuffled order.
 *
 * The list is data/bible/daily-verses.json. To add a verse, add one entry there
 * and run `python3 scripts/bible/build_daily.py`, which writes
 * daily.generated.json: the phrase in the original language is copied from the
 * repo's own text (WLC for Hebrew, RP2018 for Greek), English is the whole
 * verse in the KJV (public domain), Korean is a literal BTTB translation of
 * the whole verse from the original.
 * sky: 0 dark and gold · 1 night and star · 2 darkened sky, crosses · 3 dawn, open tomb · 4 sunrise
 */
import data from "./daily.generated.json";

export type Verse = {
  /** hbo: Biblical Hebrew (right to left) · grc: Greek */
  lang: "hbo" | "grc";
  /** The phrase in the original language. */
  orig: string;
  kjv: string;
  ko: string;
  ref: { en: string; ko: string };
  href: string;
  sky: 0 | 1 | 2 | 3 | 4;
};

export const DAILY = data as Verse[];

/** The order of one pass through the list: a shuffle that depends only on the pass number. */
function order(pass: number) {
  let s = (pass + 1) * 0x9e3779b9;
  const rand = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const idx = DAILY.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

/**
 * Index of today's verse, by the reader's own calendar day. Everyone sees the
 * same verse on the same day, the order looks random, and no verse comes back
 * until every other one has had its day.
 */
export function todayIndex(date = new Date()) {
  const day = Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
  const n = DAILY.length;
  return order(Math.floor(day / n))[((day % n) + n) % n];
}
