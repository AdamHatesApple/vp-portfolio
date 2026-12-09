/**
 * Decoder for the morphology codes of the Open Scriptures Hebrew Bible
 * (morphhb/parsing/HebrewMorphologyCodes.html), e.g. "HR/Ncfsa" or "HVqp3ms".
 * The first letter is the language (H Hebrew, A Aramaic); parts are separated by "/".
 */

type T = [string, string]; // [English, Korean]

const POS: Record<string, T> = {
  A: ["adjective", "형용사"],
  C: ["conjunction", "접속사"],
  D: ["adverb", "부사"],
  N: ["noun", "명사"],
  P: ["pronoun", "대명사"],
  R: ["preposition", "전치사"],
  S: ["suffix", "접미사"],
  T: ["particle", "불변화사"],
  V: ["verb", "동사"],
};
const ADJ: Record<string, T> = { a: ["adjective", "형용사"], c: ["cardinal number", "기수"], g: ["gentilic", "족속 형용사"], o: ["ordinal number", "서수"] };
const NOUN: Record<string, T> = { c: ["common noun", "보통명사"], g: ["gentilic noun", "족속 명사"], p: ["proper name", "고유명사"] };
const PRON: Record<string, T> = { d: ["demonstrative pronoun", "지시대명사"], f: ["indefinite pronoun", "부정대명사"], i: ["interrogative pronoun", "의문대명사"], p: ["personal pronoun", "인칭대명사"], r: ["relative pronoun", "관계대명사"] };
const SUFF: Record<string, T> = { d: ["directional he", "방향의 ה"], h: ["paragogic he", "첨가 ה"], n: ["paragogic nun", "첨가 נ"], p: ["pronominal suffix", "대명 접미사"] };
const PART: Record<string, T> = {
  a: ["particle of affirmation", "긍정 불변화사"],
  d: ["definite article", "정관사"],
  e: ["particle of exhortation", "권유 불변화사"],
  i: ["interrogative particle", "의문 불변화사"],
  j: ["interjection", "감탄사"],
  m: ["demonstrative particle", "지시 불변화사"],
  n: ["negative particle", "부정 불변화사"],
  o: ["direct object marker", "목적격 표지"],
  r: ["relative particle", "관계 불변화사"],
};
const STEM_H: Record<string, T> = {
  q: ["Qal", "칼"], N: ["Niphal", "니팔"], p: ["Piel", "피엘"], P: ["Pual", "푸알"], h: ["Hiphil", "히필"], H: ["Hophal", "호팔"], t: ["Hithpael", "히트파엘"],
  o: ["Polel", "포렐"], O: ["Polal", "포랄"], r: ["Hithpolel", "히트포렐"], m: ["Poel", "포엘"], M: ["Poal", "포알"], k: ["Palel", "팔렐"], K: ["Pulal", "풀랄"],
  Q: ["Qal passive", "칼 수동"], l: ["Pilpel", "필펠"], L: ["Polpal", "폴팔"], f: ["Hithpalpel", "히트팔펠"], D: ["Nithpael", "니트파엘"], j: ["Pealal", "페알랄"],
  i: ["Pilel", "필렐"], u: ["Hothpaal", "호트파알"], c: ["Tiphil", "티필"], v: ["Hishtaphel", "히쉬타펠"], w: ["Nithpalel", "니트팔렐"], y: ["Nithpoel", "니트포엘"], z: ["Hithpoel", "히트포엘"],
};
const STEM_A: Record<string, T> = {
  q: ["Peal", "페알"], Q: ["Peil", "페일"], u: ["Hithpeel", "히트페엘"], p: ["Pael", "파엘"], P: ["Ithpaal", "이트파알"], M: ["Hithpaal", "히트파알"], a: ["Aphel", "아펠"],
  h: ["Haphel", "하펠"], s: ["Saphel", "사펠"], e: ["Shaphel", "샤펠"], H: ["Hophal", "호팔"], i: ["Ithpeel", "이트페엘"], t: ["Hishtaphel", "히쉬타펠"], v: ["Ishtaphel", "이쉬타펠"],
  w: ["Hithaphel", "히타펠"], o: ["Polel", "포렐"], z: ["Ithpoel", "이트포엘"], r: ["Hithpolel", "히트포렐"], f: ["Hithpalpel", "히트팔펠"], b: ["Hephal", "헤팔"], c: ["Tiphel", "티펠"],
  m: ["Poel", "포엘"], l: ["Palpel", "팔펠"], L: ["Ithpalpel", "이트팔펠"], O: ["Ithpolel", "이트포렐"], G: ["Ittaphal", "이타팔"],
};
const CONJ: Record<string, T> = {
  p: ["perfect (qatal)", "완료 (카탈)"],
  q: ["sequential perfect (weqatal)", "연속 완료 (웨카탈)"],
  i: ["imperfect (yiqtol)", "미완료 (이크톨)"],
  w: ["sequential imperfect (wayyiqtol)", "연속 미완료 (와이크톨)"],
  h: ["cohortative", "청유형"],
  j: ["jussive", "지시형"],
  v: ["imperative", "명령형"],
  r: ["active participle", "능동 분사"],
  s: ["passive participle", "수동 분사"],
  a: ["infinitive absolute", "부정사 절대형"],
  c: ["infinitive construct", "부정사 연계형"],
};
const PERSON: Record<string, T> = { "1": ["1st person", "1인칭"], "2": ["2nd person", "2인칭"], "3": ["3rd person", "3인칭"] };
const GENDER: Record<string, T> = { b: ["both genders", "양성"], c: ["common", "통성"], f: ["feminine", "여성"], m: ["masculine", "남성"] };
const NUMBER: Record<string, T> = { d: ["dual", "쌍수"], p: ["plural", "복수"], s: ["singular", "단수"] };
const STATE: Record<string, T> = { a: ["absolute", "절대형"], c: ["construct", "연계형"], d: ["determined", "한정형"] };

function get(map: Record<string, T>, ch: string | undefined): T | null {
  return ch && ch !== "x" && map[ch] ? map[ch] : null;
}

function part(p: string, aramaic: boolean): T[] {
  const c = p.split("");
  const out: (T | null)[] = [];
  switch (c[0]) {
    case "A":
      out.push(get(ADJ, c[1]) ?? POS.A, get(GENDER, c[2]), get(NUMBER, c[3]), get(STATE, c[4]));
      break;
    case "N":
      out.push(get(NOUN, c[1]) ?? POS.N, get(GENDER, c[2]), get(NUMBER, c[3]), get(STATE, c[4]));
      break;
    case "P":
      out.push(get(PRON, c[1]) ?? POS.P, get(PERSON, c[2]), get(GENDER, c[3]), get(NUMBER, c[4]));
      break;
    case "S":
      out.push(get(SUFF, c[1]) ?? POS.S, get(PERSON, c[2]), get(GENDER, c[3]), get(NUMBER, c[4]));
      break;
    case "T":
      out.push(get(PART, c[1]) ?? POS.T);
      break;
    case "R":
      out.push(c[1] === "d" ? ["preposition with article", "관사 포함 전치사"] : POS.R);
      break;
    case "V": {
      out.push(POS.V, get(aramaic ? STEM_A : STEM_H, c[1]), get(CONJ, c[2]));
      if (c[2] === "r" || c[2] === "s") out.push(get(GENDER, c[3]), get(NUMBER, c[4]), get(STATE, c[5]));
      else if (c[2] !== "a" && c[2] !== "c") out.push(get(PERSON, c[3]), get(GENDER, c[4]), get(NUMBER, c[5]));
      break;
    }
    default:
      out.push(POS[c[0]] ?? null);
  }
  return out.filter((x): x is T => x !== null);
}

/** e.g. "HR/Ncfsa" → { en: "preposition + common noun · feminine singular absolute", ko: "전치사 + 보통명사 · 여성 단수 절대형" } */
export function parseOshb(code: string): { en: string; ko: string } {
  if (!code) return { en: "", ko: "" };
  const aramaic = code[0] === "A";
  const parts = code.slice(1).split("/").map((p) => part(p, aramaic));
  const en = parts.map((t) => (t.length > 1 ? `${t[0][0]} · ${t.slice(1).map((x) => x[0]).join(" ")}` : t[0]?.[0] ?? "")).join(" + ");
  const ko = parts.map((t) => (t.length > 1 ? `${t[0][1]} · ${t.slice(1).map((x) => x[1]).join(" ")}` : t[0]?.[1] ?? "")).join(" + ");
  return { en: (aramaic ? "Aramaic · " : "") + en, ko: (aramaic ? "아람어 · " : "") + ko };
}
