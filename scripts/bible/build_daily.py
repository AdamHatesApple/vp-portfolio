#!/usr/bin/env python3
"""Build the "Word for today" list.

Source:  data/bible/daily-verses.json   (edit this file to add a verse)
Output:  components/bible/daily.generated.json   (never edit by hand)

Each source entry:
  ref    "Ps 46:1"  book code (as in lib/bible/books.ts) + chapter:verse in the
                    English (KJV) numbering, which is what the reader sees
  src    "46:2"     only when the Hebrew numbering differs: where the verse is
                    in data/bible/wlc
  words  [1, 4]     the phrase shown large: first and last word of the verse,
                    counted from 1, in the repo's own text (WLC / RP2018)
  kjv               the whole verse in the KJV 1769 (public domain)
  ko                the whole verse in Korean, translated from the original
  sky    0-4        optional, only used by BibleToday

The original-language phrase is never typed by hand: it is copied from the
repo's text so it cannot drift from what the reader page shows.

Run:  python3 scripts/bible/build_daily.py
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "data/bible/daily-verses.json"
OUT = ROOT / "components/bible/daily.generated.json"

# Cantillation accents, meteg, rafe, paseq, sof pasuq: reading marks that are
# not part of the words. Vowel points, dagesh, shin/sin dots and maqqef stay.
HEB_DROP = re.compile("[֑-ֽֿ֯׀׃]")
GRC_TRIM = " ,.;·:-’"[:-1]  # trailing punctuation; the elision mark stays


def books():
    text = (ROOT / "lib/bible/books.ts").read_text(encoding="utf-8")
    out = {}
    for m in re.finditer(r'\{ code: "([^"]+)", slug: "([^"]+)", en: "([^"]+)", ko: "([^"]+)".*?testament: "(ot|nt)"', text):
        out[m.group(1)] = {"slug": m.group(2), "en": m.group(3), "ko": m.group(4), "ot": m.group(5) == "ot"}
    return out


def verse_words(code, ot, chapter, verse):
    path = ROOT / "data/bible" / ("wlc" if ot else "rp2018") / f"{code}.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    for v in data["chapters"][chapter - 1]:
        if v["v"] == verse:
            return [w[0] for w in v["w"]]
    raise KeyError(f"{code} {chapter}:{verse} not in {path.name}")


def phrase(words, ot):
    if ot:
        out = ""
        for w in words:
            w = HEB_DROP.sub("", w)
            out += w if w.endswith("־") else w + " "
        return unicodedata.normalize("NFC", out.strip().rstrip("־"))
    return unicodedata.normalize("NFC", " ".join(words).rstrip(GRC_TRIM))


def build():
    bk = books()
    out, seen = [], set()
    for i, e in enumerate(json.loads(SRC.read_text(encoding="utf-8"))):
        code, cv = e["ref"].split(" ")
        if code not in bk:
            sys.exit(f"entry {i + 1}: unknown book code {code!r}")
        if e["ref"] in seen:
            sys.exit(f"entry {i + 1}: {e['ref']} is listed twice")
        seen.add(e["ref"])
        b = bk[code]
        c, v = (int(x) for x in e.get("src", cv).split(":"))
        words = verse_words(code, b["ot"], c, v)
        a, z = e["words"]
        if not (1 <= a <= z <= len(words)):
            sys.exit(f"entry {i + 1}: {e['ref']} has {len(words)} words, got {e['words']}")
        orig = phrase(words[a - 1 : z], b["ot"])
        en = "Psalm" if code == "Ps" else b["en"]
        out.append(
            {
                "lang": "hbo" if b["ot"] else "grc",
                "orig": orig,
                "kjv": e["kjv"],
                "ko": e["ko"],
                "ref": {"en": f"{en} {cv}", "ko": f"{b['ko']} {cv}"},
                "href": f"/bible/{b['slug']}/{c}#v{v}",
                "sky": e.get("sky", 0),
            }
        )
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    ot = sum(1 for x in out if x["lang"] == "hbo")
    print(f"{len(out)} verses ({ot} Hebrew, {len(out) - ot} Greek) -> {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    build()
