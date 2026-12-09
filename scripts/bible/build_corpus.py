"""Word counts per book and chapter, for the word map on /bible.
Usage: python3 scripts/bible/build_corpus.py  (reads data/bible/rp2018, writes data/bible/corpus.json)"""
import json, pathlib
root = pathlib.Path(__file__).resolve().parents[2] / "data/bible"
order = ["MAT","MAR","LUK","JOH","ACT","ROM","1CO","2CO","GAL","EPH","PHP","COL","1TH","2TH","1TI","2TI","TIT","PHM","HEB","JAM","1PE","2PE","1JO","2JO","3JO","JUD","REV"]
out = []
for code in order:
    d = json.loads((root / "rp2018" / f"{code}.json").read_text())
    out.append({"code": code, "ch": [sum(len(v["w"]) for v in ch) for ch in d["chapters"]], "verses": sum(len(ch) for ch in d["chapters"])})
(root / "corpus.json").write_text(json.dumps(out, separators=(",", ":")))
print(sum(sum(b["ch"]) for b in out), "words;", sum(b["verses"] for b in out), "verses")
