"""Build the Old Testament data for /bible from the Open Scriptures Hebrew Bible.

Usage: python3 scripts/bible/build_wlc.py <morphhb dir>
  morphhb:       https://github.com/openscriptures/morphhb (WLC text: public domain; OSHB morphology: CC BY 4.0)
Writes data/bible/wlc/<CODE>.json (the lexicon: build_strongs_hebrew.py).
Each word: [text, [Strong's numbers], morphology code, prefix letters]. Hebrew versification (as in the WLC).
"""
import json, pathlib, re, sys
import xml.etree.ElementTree as ET

NS = {"o": "http://www.bibletechnologies.net/2003/OSIS/namespace"}
O = "{http://www.bibletechnologies.net/2003/OSIS/namespace}"
BOOKS = ["Gen","Exod","Lev","Num","Deut","Josh","Judg","Ruth","1Sam","2Sam","1Kgs","2Kgs","1Chr","2Chr","Ezra","Neh","Esth","Job","Ps","Prov","Eccl","Song","Isa","Jer","Lam","Ezek","Dan","Hos","Joel","Amos","Obad","Jonah","Mic","Nah","Hab","Zeph","Hag","Zech","Mal"]

morph_dir = pathlib.Path(sys.argv[1])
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

print(total, "words")
# The Strong's Hebrew dictionary is built by build_strongs_hebrew.py.
