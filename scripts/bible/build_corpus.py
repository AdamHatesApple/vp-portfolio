"""Word, verse and chapter counts for /bible.
Usage: python3 scripts/bible/build_corpus.py  (reads data/bible/rp2018 and data/bible/wlc; writes data/bible/corpus.json)"""
import json, pathlib
root = pathlib.Path(__file__).resolve().parents[2] / "data/bible"
def count(folder):
    words = verses = chapters = books = 0
    for f in sorted((root / folder).glob("*.json")):
        d = json.loads(f.read_text())
        books += 1
        chapters += len(d["chapters"])
        verses += sum(len(ch) for ch in d["chapters"])
        words += sum(len(v["w"]) for ch in d["chapters"] for v in ch)
    return {"words": words, "verses": verses, "chapters": chapters, "books": books}
out = {"ot": count("wlc"), "nt": count("rp2018")}
(root / "corpus.json").write_text(json.dumps(out))
print(out)
