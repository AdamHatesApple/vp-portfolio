/**
 * Decode Maurice A. Robinson's parsing codes (as used in the Robinson-Pierpont
 * Greek New Testament) into readable English and Korean.
 * Code tables follow Robinson's PARSING.COD and DECLINE.COD (7 June 2009):
 * https://github.com/byztxt/robinson-documentation
 */

type Pair = [en: string, ko: string];
export type Parsed = { pos: Pair; parts: Pair[]; en: string; ko: string };

const POS: Record<string, Pair> = {
  N: ["Noun", "명사"],
  A: ["Adjective", "형용사"],
  R: ["Relative pronoun", "관계대명사"],
  C: ["Reciprocal pronoun", "상호대명사"],
  D: ["Demonstrative pronoun", "지시대명사"],
  T: ["Article", "관사"],
  K: ["Correlative pronoun", "상관대명사"],
  I: ["Interrogative pronoun", "의문대명사"],
  X: ["Indefinite pronoun", "부정대명사"],
  Q: ["Correlative or interrogative pronoun", "상관·의문대명사"],
  F: ["Reflexive pronoun", "재귀대명사"],
  S: ["Possessive adjective", "소유형용사"],
  P: ["Personal pronoun", "인칭대명사"],
  V: ["Verb", "동사"],
};
const UNDECLINED: Record<string, Pair> = {
  ADV: ["Adverb", "부사"],
  CONJ: ["Conjunction", "접속사"],
  COND: ["Conditional particle", "조건 불변화사"],
  PRT: ["Particle", "불변화사"],
  PREP: ["Preposition", "전치사"],
  INJ: ["Interjection", "감탄사"],
  ARAM: ["Aramaic word (indeclinable)", "아람어 음역어(불변)"],
  HEB: ["Hebrew word (indeclinable)", "히브리어 음역어(불변)"],
  "N-PRI": ["Proper noun (indeclinable)", "고유명사(불변)"],
  "A-NUI": ["Numeral (indeclinable)", "수사(불변)"],
  "N-LI": ["Letter (indeclinable)", "문자(불변)"],
  "N-OI": ["Noun (indeclinable)", "명사(불변)"],
};
const CASE: Record<string, Pair> = {
  N: ["nominative", "주격"],
  V: ["vocative", "호격"],
  G: ["genitive", "속격"],
  D: ["dative", "여격"],
  A: ["accusative", "대격"],
};
const NUM: Record<string, Pair> = { S: ["singular", "단수"], P: ["plural", "복수"] };
const GEN: Record<string, Pair> = { M: ["masculine", "남성"], F: ["feminine", "여성"], N: ["neuter", "중성"] };
const PERSON: Record<string, Pair> = { "1": ["first person", "1인칭"], "2": ["second person", "2인칭"], "3": ["third person", "3인칭"] };
const TENSE: Record<string, Pair> = {
  P: ["present", "현재"],
  I: ["imperfect", "미완료"],
  F: ["future", "미래"],
  A: ["aorist", "부정과거"],
  R: ["perfect", "완료"],
  L: ["pluperfect", "과거완료"],
};
const VOICE: Record<string, Pair> = {
  A: ["active", "능동"],
  M: ["middle", "중간"],
  P: ["passive", "수동"],
  E: ["middle or passive", "중간 또는 수동"],
  D: ["middle deponent", "중간 디포넌트"],
  O: ["passive deponent", "수동 디포넌트"],
  N: ["middle or passive deponent", "중간·수동 디포넌트"],
  Q: ["impersonal active", "비인칭 능동"],
  X: ["no voice stated", "태 표시 없음"],
};
const MOOD: Record<string, Pair> = {
  I: ["indicative", "직설법"],
  S: ["subjunctive", "가정법"],
  O: ["optative", "희구법"],
  M: ["imperative", "명령법"],
  N: ["infinitive", "부정사"],
  P: ["participle", "분사"],
  R: ["imperative participle", "명령적 분사"],
};
const SUFFIX: Record<string, Pair> = {
  S: ["superlative", "최상급"],
  C: ["comparative", "비교급"],
  ABB: ["abbreviated", "약어"],
  I: ["interrogative", "의문"],
  N: ["negative", "부정"],
  K: ["crasis with καί or the article", "καί·관사와 축약"],
  ATT: ["Attic form", "앗티카형"],
  ARAM: ["Aramaic", "아람어"],
  HEB: ["Hebrew", "히브리어"],
  LI: ["letter", "문자"],
  NUI: ["indeclinable numeral", "불변 수사"],
  PRI: ["indeclinable proper noun", "불변 고유명사"],
  OI: ["indeclinable", "불변"],
};

const join = (parts: Pair[], i: 0 | 1, sep: string) => parts.map((p) => p[i]).join(sep);

export function parseRobinson(code: string): Parsed {
  const unknown: Pair = [code, code];
  if (UNDECLINED[code]) return done(UNDECLINED[code], []);
  const segs = code.split("-");
  const head = segs[0];
  // undeclined word with a suffix, e.g. PRT-N (negative particle), ADV-I, CONJ-N
  if (UNDECLINED[head]) {
    return done(UNDECLINED[head], segs.slice(1).map((s) => SUFFIX[s] ?? [s, s]));
  }
  const pos = POS[head];
  if (!pos) return done(unknown, []);
  const parts: Pair[] = [];
  let rest = segs.slice(1);

  if (head === "V") {
    // tense-voice-mood, e.g. PAI, 2AAI
    let tvm = rest[0] ?? "";
    let second = false;
    if (tvm.startsWith("2")) {
      second = true;
      tvm = tvm.slice(1);
    }
    const t = TENSE[tvm[0]];
    if (t) parts.push(second ? [`second ${t[0]}`, `제2${t[1]}`] : t);
    if (VOICE[tvm[1]]) parts.push(VOICE[tvm[1]]);
    if (MOOD[tvm[2]]) parts.push(MOOD[tvm[2]]);
    rest = rest.slice(1);
    const pn = rest[0];
    if (pn && /^[123][SP]$/.test(pn)) {
      parts.push(PERSON[pn[0]], NUM[pn[1]]);
      rest = rest.slice(1);
    } else if (pn && /^[NGDAV][SP][MFN]$/.test(pn)) {
      parts.push(CASE[pn[0]], NUM[pn[1]], GEN[pn[2]]);
      rest = rest.slice(1);
    }
  } else {
    // declined forms: [person][(number for possessives)]case-number-gender
    let body = rest[0] ?? "";
    if (head === "F" || head === "P" || head === "S") {
      if (/^[123]/.test(body)) {
        parts.push(PERSON[body[0]]);
        body = body.slice(1);
      }
      if (head === "S" && /^[SP]/.test(body) && body.length === 4) {
        parts.push([`possessor ${NUM[body[0]][0]}`, `소유자 ${NUM[body[0]][1]}`]);
        body = body.slice(1);
      }
    }
    if (CASE[body[0]]) parts.push(CASE[body[0]]);
    if (NUM[body[1]]) parts.push(NUM[body[1]]);
    if (body[2] && GEN[body[2]]) parts.push(GEN[body[2]]);
    rest = rest.slice(1);
  }
  for (const s of rest) parts.push(SUFFIX[s] ?? [s, s]);
  return done(pos, parts);
}

function done(pos: Pair, parts: Pair[]): Parsed {
  return {
    pos,
    parts,
    en: [pos[0], join(parts, 0, " ")].filter(Boolean).join(" · "),
    ko: [pos[1], join(parts, 1, " ")].filter(Boolean).join(" · "),
  };
}
