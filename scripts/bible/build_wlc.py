"""Build the Old Testament data for /bible from the Open Scriptures Hebrew Bible.

Usage: python3 scripts/bible/build_wlc.py <morphhb dir> <HebrewLexicon dir>
  morphhb:       https://github.com/openscriptures/morphhb (WLC text: public domain; OSHB morphology: CC BY 4.0)
  HebrewLexicon: https://github.com/openscriptures/HebrewLexicon (Strong's Hebrew, corrected by OSHB: CC BY 4.0)
Writes data/bible/wlc/<CODE>.json and data/bible/strongs-hebrew.json.
Each word: [text, [Strong's numbers], morphology code, prefix letters]. Hebrew versification (as in the WLC).
"""
import json, pathlib, re, sys
import xml.etree.ElementTree as ET

NS = {"o": "http://www.bibletechnologies.net/2003/OSIS/namespace"}
O = "{http://www.bibletechnologies.net/2003/OSIS/namespace}"
BOOKS = ["Gen","Exod","Lev","Num","Deut","Josh","Judg","Ruth","1Sam","2Sam","1Kgs","2Kgs","1Chr","2Chr","Ezra","Neh","Esth","Job","Ps","Prov","Eccl","Song","Isa","Jer","Lam","Ezek","Dan","Hos","Joel","Amos","Obad","Jonah","Mic","Nah","Hab","Zeph","Hag","Zech","Mal"]

morph_dir, lex_dir = map(pathlib.Path, sys.argv[1:3])
root = pathlib.Path(__file__).resolve().parents[2] / "data/bible"
(root / "wlc").mkdir(parents=True, exist_ok=True)

def lemma_parts(lemma):
    nums, pre = [], ""
    for part in (lemma or "").split("/"):
        m = re.match(r"\s*(\d+)", part)
        if m:
            nums.append(int(m.group(1)))
        elif part.strip():
            pre += part.strip()
    return nums, pre

total = 0
for code in BOOKS:
    tree = ET.parse(morph_dir / "wlc" / f"{code}.xml")
    chapters = []
    for ch in tree.iter(O + "chapter"):
        verses = []
        para_next = 1
        for v in ch.iter(O + "verse"):
            n = int(v.get("osisID").split(".")[-1])
            words = []
            for el in v:
                tag = el.tag.replace(O, "")
                if tag == "w":
                    text = (el.text or "").replace("/", "")
                    nums, pre = lemma_parts(el.get("lemma"))
                    words.append([text, nums, el.get("morph") or "", pre])
                elif tag == "seg":
                    t = el.get("type")
                    if t in ("x-maqqef", "x-sof-pasuq", "x-paseq") and words:
                        words[-1][0] += (el.text or "")
                    elif t in ("x-pe", "x-samekh", "x-reversednun"):
                        para_next = 1  # an open or closed paragraph ends here
                # notes (qere readings, textual notes) are left out: the written text (ketiv) is shown
            verses.append({"v": n, "p": para_next, "w": words})
            para_next = 0
            total += len(words)
        chapters.append(verses)
    (root / "wlc" / f"{code}.json").write_text(json.dumps({"book": code, "chapters": chapters}, ensure_ascii=False, separators=(",", ":")))

# Strong's Hebrew dictionary
S = "{http://openscriptures.github.com/morphhb/namespace}"
lex = {}
for e in ET.parse(lex_dir / "HebrewStrong.xml").getroot().iter(S + "entry"):
    n = int(e.get("id")[1:])
    w = e.find(S + "w")
    def text(tag):
        el = e.find(S + tag)
        return re.sub(r"\s+", " ", "".join(el.itertext())).strip() if el is not None else ""
    meaning = e.find(S + "meaning")
    defs = [re.sub(r"\s+", " ", "".join(d.itertext())).strip() for d in meaning.iter(S + "def")] if meaning is not None else []
    lex[n] = {
        "lemma": (w.text or "") if w is not None else "",
        "translit": w.get("xlit", "") if w is not None else "",
        "pron": w.get("pron", "") if w is not None else "",
        "pos": w.get("pos", "") if w is not None else "",
        "lang": w.get("{http://www.w3.org/XML/1998/namespace}lang", "") if w is not None else "",
        "def": text("meaning"),
        "first": defs[0] if defs else "",
        "kjv": text("usage"),
        "deriv": text("source"),
    }
(root / "strongs-hebrew.json").write_text(json.dumps(lex, ensure_ascii=False, separators=(",", ":")))
print(total, "words;", len(lex), "lexicon entries")
