/** The 27 books of the Greek New Testament, in the order of the Robinson-Pierpont edition. */
export type Book = {
  code: string; // file code in data/bible/rp2018
  slug: string; // URL segment
  en: string;
  ko: string;
  greek: string;
  group: string;
  chapters: number;
};

export const BOOK_GROUPS = [
  { id: "gospels", en: "The Gospels", ko: "복음서" },
  { id: "history", en: "History", ko: "역사서" },
  { id: "paul", en: "Pauline Letters", ko: "바울 서신" },
  { id: "general", en: "General Letters", ko: "공동 서신" },
  { id: "apocalypse", en: "Apocalypse", ko: "예언서" },
] as const;

export const BOOKS: Book[] = [
  { code: "MAT", slug: "matthew", en: "Matthew", ko: "마태복음", greek: "Κατὰ Ματθαῖον", group: "gospels", chapters: 28 },
  { code: "MAR", slug: "mark", en: "Mark", ko: "마가복음", greek: "Κατὰ Μᾶρκον", group: "gospels", chapters: 16 },
  { code: "LUK", slug: "luke", en: "Luke", ko: "누가복음", greek: "Κατὰ Λουκᾶν", group: "gospels", chapters: 24 },
  { code: "JOH", slug: "john", en: "John", ko: "요한복음", greek: "Κατὰ Ἰωάννην", group: "gospels", chapters: 21 },
  { code: "ACT", slug: "acts", en: "Acts", ko: "사도행전", greek: "Πράξεις Ἀποστόλων", group: "history", chapters: 28 },
  { code: "ROM", slug: "romans", en: "Romans", ko: "로마서", greek: "Πρὸς Ῥωμαίους", group: "paul", chapters: 16 },
  { code: "1CO", slug: "1-corinthians", en: "1 Corinthians", ko: "고린도전서", greek: "Πρὸς Κορινθίους Αʹ", group: "paul", chapters: 16 },
  { code: "2CO", slug: "2-corinthians", en: "2 Corinthians", ko: "고린도후서", greek: "Πρὸς Κορινθίους Βʹ", group: "paul", chapters: 13 },
  { code: "GAL", slug: "galatians", en: "Galatians", ko: "갈라디아서", greek: "Πρὸς Γαλάτας", group: "paul", chapters: 6 },
  { code: "EPH", slug: "ephesians", en: "Ephesians", ko: "에베소서", greek: "Πρὸς Ἐφεσίους", group: "paul", chapters: 6 },
  { code: "PHP", slug: "philippians", en: "Philippians", ko: "빌립보서", greek: "Πρὸς Φιλιππησίους", group: "paul", chapters: 4 },
  { code: "COL", slug: "colossians", en: "Colossians", ko: "골로새서", greek: "Πρὸς Κολοσσαεῖς", group: "paul", chapters: 4 },
  { code: "1TH", slug: "1-thessalonians", en: "1 Thessalonians", ko: "데살로니가전서", greek: "Πρὸς Θεσσαλονικεῖς Αʹ", group: "paul", chapters: 5 },
  { code: "2TH", slug: "2-thessalonians", en: "2 Thessalonians", ko: "데살로니가후서", greek: "Πρὸς Θεσσαλονικεῖς Βʹ", group: "paul", chapters: 3 },
  { code: "1TI", slug: "1-timothy", en: "1 Timothy", ko: "디모데전서", greek: "Πρὸς Τιμόθεον Αʹ", group: "paul", chapters: 6 },
  { code: "2TI", slug: "2-timothy", en: "2 Timothy", ko: "디모데후서", greek: "Πρὸς Τιμόθεον Βʹ", group: "paul", chapters: 4 },
  { code: "TIT", slug: "titus", en: "Titus", ko: "디도서", greek: "Πρὸς Τίτον", group: "paul", chapters: 3 },
  { code: "PHM", slug: "philemon", en: "Philemon", ko: "빌레몬서", greek: "Πρὸς Φιλήμονα", group: "paul", chapters: 1 },
  { code: "HEB", slug: "hebrews", en: "Hebrews", ko: "히브리서", greek: "Πρὸς Ἑβραίους", group: "general", chapters: 13 },
  { code: "JAM", slug: "james", en: "James", ko: "야고보서", greek: "Ἰακώβου", group: "general", chapters: 5 },
  { code: "1PE", slug: "1-peter", en: "1 Peter", ko: "베드로전서", greek: "Πέτρου Αʹ", group: "general", chapters: 5 },
  { code: "2PE", slug: "2-peter", en: "2 Peter", ko: "베드로후서", greek: "Πέτρου Βʹ", group: "general", chapters: 3 },
  { code: "1JO", slug: "1-john", en: "1 John", ko: "요한일서", greek: "Ἰωάννου Αʹ", group: "general", chapters: 5 },
  { code: "2JO", slug: "2-john", en: "2 John", ko: "요한이서", greek: "Ἰωάννου Βʹ", group: "general", chapters: 1 },
  { code: "3JO", slug: "3-john", en: "3 John", ko: "요한삼서", greek: "Ἰωάννου Γʹ", group: "general", chapters: 1 },
  { code: "JUD", slug: "jude", en: "Jude", ko: "유다서", greek: "Ἰούδα", group: "general", chapters: 1 },
  { code: "REV", slug: "revelation", en: "Revelation", ko: "요한계시록", greek: "Ἀποκάλυψις Ἰωάννου", group: "apocalypse", chapters: 22 },
];

export const bookBySlug = (slug: string) => BOOKS.find((b) => b.slug === slug);

/** Greek numeral for a chapter (1–28), e.g. 1 → Αʹ, 14 → ΙΔʹ. */
export function greekNumeral(n: number) {
  const tens = ["", "Ι", "Κ"][Math.floor(n / 10)] ?? "";
  const ones = ["", "Α", "Β", "Γ", "Δ", "Ε", "Ϛ", "Ζ", "Η", "Θ"][n % 10];
  return `${tens}${ones}ʹ`;
}

export const SOURCE_NOTE = {
  text: "The New Testament in the Original Greek: Byzantine Textform 2018, edited by Maurice A. Robinson and William G. Pierpont (with the 2023 adjustments). Released to the public domain by the editors.",
  parsing: "Parsing and Strong's numbers: Maurice A. Robinson.",
  lexicon: "Lexicon: James Strong, Dictionary of the Greek Words (1890), XML e-text by Ulrik Petersen; Jeffrey Dodson, Greek Lexicon. Both public domain.",
  url: "https://github.com/byztxt/byzantine-majority-text",
};
