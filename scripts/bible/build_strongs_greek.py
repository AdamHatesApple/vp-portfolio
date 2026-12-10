"""
Build data/bible/strongs-greek.json: every entry of Strong's Greek dictionary, so that
cross-references inside definitions ("from G1 and G922") can be opened in the reader.

Sources (cloned outside the repo, read only):
  - Strong's Greek Dictionary (1890), XML e-text by Ulrik Petersen, v1.4:
    "Public Domain -- Copy Freely" (from https://github.com/openscriptures/strongs)
  - Jeffrey Dodson's Greek Lexicon, public domain, for short glosses:
    https://github.com/biblicalhumanities/Dodson-Greek-Lexicon

Usage:
  python3 scripts/bible/build_strongs_greek.py /tmp/strongs/src /tmp/dodson
"""
import csv, json, os, re, sys, xml.etree.ElementTree as ET

STR, DOD = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(__file__), "../../data/bible")
# Slips in the e-text: Hebrew numbers marked as Greek (Greek ends at 5624), and one typo.
# Checked against the entries they point to.
FIX = {
    "G5689": "H5689",  # G25 agapao: "compare" Hebrew agab, to love
    "G5869": "H5869",  # G137 Ainon: Hebrew ayin, a fountain
    "G7343": "H7343",  # G4460 Rahab: Hebrew Rachab
    "G6590": "G5590",  # G3642 oligopsychos: from G3641 (little) and G5590 (psyche)
}
root = ET.parse(os.path.join(STR, "greek/StrongsGreekDictionaryXML_1.4/strongsgreek.xml")).getroot()
def flat(el):
    if el is None:
        return ""
    out = el.text or ""
    for c in el:
        if c.tag == "greek":
            out += c.get("unicode", "")
        elif c.tag == "strongsref":
            ref = ("G" if c.get("language") == "GREEK" else "H") + str(int(c.get("strongs")))
            out += FIX.get(ref, ref)
        elif c.tag == "latin":
            out += (c.text or "")
        elif c.tag == "pronunciation":
            out += c.get("strongs", "")
        out += c.tail or ""
    return re.sub(r"\s+", " ", out).strip()
dodson = {}
for row in csv.reader(open(os.path.join(DOD, "dodson.csv"), encoding="utf-8"), delimiter="\t"):
    if row and row[0].isdigit():
        dodson[int(row[0])] = (row[3].strip(), row[4].strip())
lex = {}
for e in root.iter("entry"):
    n = int(e.get("strongs"))
    g = e.find("greek")
    p = e.find("pronunciation")
    lex[n] = {
        "lemma": g.get("unicode") if g is not None else "",
        "translit": g.get("translit") if g is not None else "",
        "pron": p.get("strongs") if p is not None else "",
        "def": flat(e.find("strongs_def")),
        "deriv": flat(e.find("strongs_derivation")),
        "kjv": re.sub(r"^:--", "", flat(e.find("kjv_def"))).rstrip("."),
        "brief": dodson.get(n, ("", ""))[0],
        "full": dodson.get(n, ("", ""))[1],
    }
json.dump(lex, open(os.path.join(OUT, "strongs-greek.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("strongs", len(lex), "entries")
