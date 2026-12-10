"""
Build the Greek New Testament reader data from public-domain sources.

Sources (cloned outside the repo, read only):
  - Robinson-Pierpont 2018 Byzantine Textform, 2023 adjustments, with Robinson's
    parsing and Strong's numbers: https://github.com/byztxt/byzantine-majority-text
    ("All rights to this text are released to everyone"; repository: Unlicense)
  - Strong's Greek Dictionary (1890), XML e-text by Ulrik Petersen, v1.4:
    "Public Domain -- Copy Freely" (from https://github.com/openscriptures/strongs)
  - Jeffrey Dodson's Greek Lexicon, public domain, for short glosses:
    https://github.com/biblicalhumanities/Dodson-Greek-Lexicon

Usage:
  python3 scripts/bible/build_rp2018.py /tmp/byz/src /tmp/strongs/src /tmp/dodson
Writes data/bible/rp2018/<BOOK>.json (the lexicon: build_strongs_greek.py).
"""
import csv, json, os, re, sys, xml.etree.ElementTree as ET

BYZ, STR, DOD = sys.argv[1], sys.argv[2], sys.argv[3]
ED = os.path.join(BYZ, "editions/rp2018-2023/csv")
OUT = os.path.join(os.path.dirname(__file__), "../../data/bible")
BOOKS = ["MAT","MAR","LUK","JOH","ACT","ROM","1CO","2CO","GAL","EPH","PHP","COL","1TH","2TH","1TI","2TI","TIT","PHM","HEB","JAM","1PE","2PE","1JO","2JO","3JO","JUD","REV"]
TOK = re.compile(r"(\S+)((?: \d+)+) \{([^}]+)\}")
os.makedirs(os.path.join(OUT, "rp2018"), exist_ok=True)

used = set()
codes = set()
for b in BOOKS:
    acc = list(csv.DictReader(open(os.path.join(ED, "accented/no-variants", b + ".csv"), encoding="utf-8")))
    par = {(r["chapter"], r["verse"]): r["text"] for r in csv.DictReader(open(os.path.join(ED, "strongs/with-parsing", b + ".csv"), encoding="utf-8"))}
    chapters = {}
    for r in acc:
        ch, v = int(r["chapter"]), int(r["verse"])
        text = r["text"].strip()
        para = text.startswith("¶")
        words = [w for w in text.replace("¶", "").split() if re.search(r"\w", w)]
        tags = TOK.findall(par.get((r["chapter"], r["verse"]), ""))
        if len(words) != len(tags):
            raise SystemExit(f"{b} {ch}:{v} has {len(words)} words but {len(tags)} tags")
        toks = []
        for w, (_, nums, code) in zip(words, tags):
            ns = [int(n) for n in nums.split()]
            used.update(ns)
            codes.add(code)
            toks.append([w, ns[0] if len(ns) == 1 else ns, code])
        chapters.setdefault(ch, []).append({"v": v, "p": 1 if para else 0, "w": toks})
    data = {"book": b, "chapters": [chapters[c] for c in sorted(chapters)]}
    json.dump(data, open(os.path.join(OUT, "rp2018", b + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(b, len(chapters), "chapters")

# The Strong's Greek dictionary is built by build_strongs_greek.py.
json.dump(sorted(codes), open("/tmp/rp-codes.json", "w"))
print("codes", len(codes))
