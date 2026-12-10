"""Build data/bible/strongs-hebrew.json from the Open Scriptures Strong's Hebrew dictionary.

Usage: python3 scripts/bible/build_strongs_hebrew.py <HebrewLexicon dir>
  HebrewLexicon: https://github.com/openscriptures/HebrewLexicon (Strong's Hebrew, corrected by OSHB: CC BY 4.0)

Cross-references (<w src="H376">376</w>) are written as "H376", as in the Greek dictionary,
so the reader can turn them into links. Editorial <note>s about transliteration fixes are left out.
"""
import json, pathlib, re, sys
import xml.etree.ElementTree as ET

lex_dir = pathlib.Path(sys.argv[1])
root = pathlib.Path(__file__).resolve().parents[2] / "data/bible"
S = "{http://openscriptures.github.com/morphhb/namespace}"


def flat(el):
    """Text of an element, with Strong's cross-references as H/G numbers and notes left out."""
    out = el.text or ""
    for c in el:
        if c.tag == S + "note":
            pass
        elif c.tag == S + "w" and c.get("src"):
            out += c.get("src")
        else:
            out += flat(c)
        out += c.tail or ""
    return out


def text(el):
    return re.sub(r"\s+", " ", flat(el)).strip() if el is not None else ""


lex = {}
for e in ET.parse(lex_dir / "HebrewStrong.xml").getroot().iter(S + "entry"):
    n = int(e.get("id")[1:])
    w = e.find(S + "w")
    meaning = e.find(S + "meaning")
    defs = [text(d) for d in meaning.iter(S + "def")] if meaning is not None else []
    lex[n] = {
        "lemma": (w.text or "") if w is not None else "",
        "translit": w.get("xlit", "") if w is not None else "",
        "pron": w.get("pron", "") if w is not None else "",
        "pos": w.get("pos", "") if w is not None else "",
        "lang": w.get("{http://www.w3.org/XML/1998/namespace}lang", "") if w is not None else "",
        "def": text(meaning),
        "first": defs[0] if defs else "",
        "kjv": text(e.find(S + "usage")),
        "deriv": text(e.find(S + "source")),
    }
(root / "strongs-hebrew.json").write_text(json.dumps(lex, ensure_ascii=False, separators=(",", ":")))
print(len(lex), "lexicon entries")
