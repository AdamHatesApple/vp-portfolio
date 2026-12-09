/** The 27 books of the Greek New Testament, in the order of the Robinson-Pierpont edition. */
export type Book = {
  code: string; // file code in data/bible/rp2018
  slug: string; // URL segment
  en: string;
  ko: string;
  orig: string; // title in the original language
  group: string;
  chapters: number;
  testament: "ot" | "nt";
};

export const BOOK_GROUPS = [
  { id: "gospels", en: "The Gospels", ko: "복음서" },
  { id: "history", en: "History", ko: "역사서" },
  { id: "paul", en: "Pauline Letters", ko: "바울 서신" },
  { id: "general", en: "General Letters", ko: "공동 서신" },
  { id: "apocalypse", en: "Apocalypse", ko: "예언서" },
] as const;

export const BOOKS: Book[] = [
  { code: "MAT", slug: "matthew", en: "Matthew", ko: "마태복음", orig: "Κατὰ Ματθαῖον", group: "gospels", chapters: 28, testament: "nt" },
  { code: "MAR", slug: "mark", en: "Mark", ko: "마가복음", orig: "Κατὰ Μᾶρκον", group: "gospels", chapters: 16, testament: "nt" },
  { code: "LUK", slug: "luke", en: "Luke", ko: "누가복음", orig: "Κατὰ Λουκᾶν", group: "gospels", chapters: 24, testament: "nt" },
  { code: "JOH", slug: "john", en: "John", ko: "요한복음", orig: "Κατὰ Ἰωάννην", group: "gospels", chapters: 21, testament: "nt" },
  { code: "ACT", slug: "acts", en: "Acts", ko: "사도행전", orig: "Πράξεις Ἀποστόλων", group: "history", chapters: 28, testament: "nt" },
  { code: "ROM", slug: "romans", en: "Romans", ko: "로마서", orig: "Πρὸς Ῥωμαίους", group: "paul", chapters: 16, testament: "nt" },
  { code: "1CO", slug: "1-corinthians", en: "1 Corinthians", ko: "고린도전서", orig: "Πρὸς Κορινθίους Αʹ", group: "paul", chapters: 16, testament: "nt" },
  { code: "2CO", slug: "2-corinthians", en: "2 Corinthians", ko: "고린도후서", orig: "Πρὸς Κορινθίους Βʹ", group: "paul", chapters: 13, testament: "nt" },
  { code: "GAL", slug: "galatians", en: "Galatians", ko: "갈라디아서", orig: "Πρὸς Γαλάτας", group: "paul", chapters: 6, testament: "nt" },
  { code: "EPH", slug: "ephesians", en: "Ephesians", ko: "에베소서", orig: "Πρὸς Ἐφεσίους", group: "paul", chapters: 6, testament: "nt" },
  { code: "PHP", slug: "philippians", en: "Philippians", ko: "빌립보서", orig: "Πρὸς Φιλιππησίους", group: "paul", chapters: 4, testament: "nt" },
  { code: "COL", slug: "colossians", en: "Colossians", ko: "골로새서", orig: "Πρὸς Κολοσσαεῖς", group: "paul", chapters: 4, testament: "nt" },
  { code: "1TH", slug: "1-thessalonians", en: "1 Thessalonians", ko: "데살로니가전서", orig: "Πρὸς Θεσσαλονικεῖς Αʹ", group: "paul", chapters: 5, testament: "nt" },
  { code: "2TH", slug: "2-thessalonians", en: "2 Thessalonians", ko: "데살로니가후서", orig: "Πρὸς Θεσσαλονικεῖς Βʹ", group: "paul", chapters: 3, testament: "nt" },
  { code: "1TI", slug: "1-timothy", en: "1 Timothy", ko: "디모데전서", orig: "Πρὸς Τιμόθεον Αʹ", group: "paul", chapters: 6, testament: "nt" },
  { code: "2TI", slug: "2-timothy", en: "2 Timothy", ko: "디모데후서", orig: "Πρὸς Τιμόθεον Βʹ", group: "paul", chapters: 4, testament: "nt" },
  { code: "TIT", slug: "titus", en: "Titus", ko: "디도서", orig: "Πρὸς Τίτον", group: "paul", chapters: 3, testament: "nt" },
  { code: "PHM", slug: "philemon", en: "Philemon", ko: "빌레몬서", orig: "Πρὸς Φιλήμονα", group: "paul", chapters: 1, testament: "nt" },
  { code: "HEB", slug: "hebrews", en: "Hebrews", ko: "히브리서", orig: "Πρὸς Ἑβραίους", group: "general", chapters: 13, testament: "nt" },
  { code: "JAM", slug: "james", en: "James", ko: "야고보서", orig: "Ἰακώβου", group: "general", chapters: 5, testament: "nt" },
  { code: "1PE", slug: "1-peter", en: "1 Peter", ko: "베드로전서", orig: "Πέτρου Αʹ", group: "general", chapters: 5, testament: "nt" },
  { code: "2PE", slug: "2-peter", en: "2 Peter", ko: "베드로후서", orig: "Πέτρου Βʹ", group: "general", chapters: 3, testament: "nt" },
  { code: "1JO", slug: "1-john", en: "1 John", ko: "요한일서", orig: "Ἰωάννου Αʹ", group: "general", chapters: 5, testament: "nt" },
  { code: "2JO", slug: "2-john", en: "2 John", ko: "요한이서", orig: "Ἰωάννου Βʹ", group: "general", chapters: 1, testament: "nt" },
  { code: "3JO", slug: "3-john", en: "3 John", ko: "요한삼서", orig: "Ἰωάννου Γʹ", group: "general", chapters: 1, testament: "nt" },
  { code: "JUD", slug: "jude", en: "Jude", ko: "유다서", orig: "Ἰούδα", group: "general", chapters: 1, testament: "nt" },
  { code: "REV", slug: "revelation", en: "Revelation", ko: "요한계시록", orig: "Ἀποκάλυψις Ἰωάννου", group: "apocalypse", chapters: 22, testament: "nt" },
];

/** The 39 books of the Hebrew Bible, in the order of English and Korean Bibles; chapters as in the WLC. */
export const OT_BOOKS: Book[] = [
  { code: "Gen", slug: "genesis", en: "Genesis", ko: "창세기", orig: "בְּרֵאשִׁית", group: "law", chapters: 50, testament: "ot" },
  { code: "Exod", slug: "exodus", en: "Exodus", ko: "출애굽기", orig: "שְׁמוֹת", group: "law", chapters: 40, testament: "ot" },
  { code: "Lev", slug: "leviticus", en: "Leviticus", ko: "레위기", orig: "וַיִּקְרָא", group: "law", chapters: 27, testament: "ot" },
  { code: "Num", slug: "numbers", en: "Numbers", ko: "민수기", orig: "בְּמִדְבַּר", group: "law", chapters: 36, testament: "ot" },
  { code: "Deut", slug: "deuteronomy", en: "Deuteronomy", ko: "신명기", orig: "דְּבָרִים", group: "law", chapters: 34, testament: "ot" },
  { code: "Josh", slug: "joshua", en: "Joshua", ko: "여호수아", orig: "יְהוֹשֻׁעַ", group: "history", chapters: 24, testament: "ot" },
  { code: "Judg", slug: "judges", en: "Judges", ko: "사사기", orig: "שׁוֹפְטִים", group: "history", chapters: 21, testament: "ot" },
  { code: "Ruth", slug: "ruth", en: "Ruth", ko: "룻기", orig: "רוּת", group: "history", chapters: 4, testament: "ot" },
  { code: "1Sam", slug: "1-samuel", en: "1 Samuel", ko: "사무엘상", orig: "שְׁמוּאֵל א׳", group: "history", chapters: 31, testament: "ot" },
  { code: "2Sam", slug: "2-samuel", en: "2 Samuel", ko: "사무엘하", orig: "שְׁמוּאֵל ב׳", group: "history", chapters: 24, testament: "ot" },
  { code: "1Kgs", slug: "1-kings", en: "1 Kings", ko: "열왕기상", orig: "מְלָכִים א׳", group: "history", chapters: 22, testament: "ot" },
  { code: "2Kgs", slug: "2-kings", en: "2 Kings", ko: "열왕기하", orig: "מְלָכִים ב׳", group: "history", chapters: 25, testament: "ot" },
  { code: "1Chr", slug: "1-chronicles", en: "1 Chronicles", ko: "역대상", orig: "דִּבְרֵי הַיָּמִים א׳", group: "history", chapters: 29, testament: "ot" },
  { code: "2Chr", slug: "2-chronicles", en: "2 Chronicles", ko: "역대하", orig: "דִּבְרֵי הַיָּמִים ב׳", group: "history", chapters: 36, testament: "ot" },
  { code: "Ezra", slug: "ezra", en: "Ezra", ko: "에스라", orig: "עֶזְרָא", group: "history", chapters: 10, testament: "ot" },
  { code: "Neh", slug: "nehemiah", en: "Nehemiah", ko: "느헤미야", orig: "נְחֶמְיָה", group: "history", chapters: 13, testament: "ot" },
  { code: "Esth", slug: "esther", en: "Esther", ko: "에스더", orig: "אֶסְתֵּר", group: "history", chapters: 10, testament: "ot" },
  { code: "Job", slug: "job", en: "Job", ko: "욥기", orig: "אִיּוֹב", group: "wisdom", chapters: 42, testament: "ot" },
  { code: "Ps", slug: "psalms", en: "Psalms", ko: "시편", orig: "תְּהִלִּים", group: "wisdom", chapters: 150, testament: "ot" },
  { code: "Prov", slug: "proverbs", en: "Proverbs", ko: "잠언", orig: "מִשְׁלֵי", group: "wisdom", chapters: 31, testament: "ot" },
  { code: "Eccl", slug: "ecclesiastes", en: "Ecclesiastes", ko: "전도서", orig: "קֹהֶלֶת", group: "wisdom", chapters: 12, testament: "ot" },
  { code: "Song", slug: "song-of-songs", en: "Song of Songs", ko: "아가", orig: "שִׁיר הַשִּׁירִים", group: "wisdom", chapters: 8, testament: "ot" },
  { code: "Isa", slug: "isaiah", en: "Isaiah", ko: "이사야", orig: "יְשַׁעְיָהוּ", group: "prophets", chapters: 66, testament: "ot" },
  { code: "Jer", slug: "jeremiah", en: "Jeremiah", ko: "예레미야", orig: "יִרְמְיָהוּ", group: "prophets", chapters: 52, testament: "ot" },
  { code: "Lam", slug: "lamentations", en: "Lamentations", ko: "예레미야애가", orig: "אֵיכָה", group: "prophets", chapters: 5, testament: "ot" },
  { code: "Ezek", slug: "ezekiel", en: "Ezekiel", ko: "에스겔", orig: "יְחֶזְקֵאל", group: "prophets", chapters: 48, testament: "ot" },
  { code: "Dan", slug: "daniel", en: "Daniel", ko: "다니엘", orig: "דָּנִיֵּאל", group: "prophets", chapters: 12, testament: "ot" },
  { code: "Hos", slug: "hosea", en: "Hosea", ko: "호세아", orig: "הוֹשֵׁעַ", group: "twelve", chapters: 14, testament: "ot" },
  { code: "Joel", slug: "joel", en: "Joel", ko: "요엘", orig: "יוֹאֵל", group: "twelve", chapters: 4, testament: "ot" },
  { code: "Amos", slug: "amos", en: "Amos", ko: "아모스", orig: "עָמוֹס", group: "twelve", chapters: 9, testament: "ot" },
  { code: "Obad", slug: "obadiah", en: "Obadiah", ko: "오바댜", orig: "עֹבַדְיָה", group: "twelve", chapters: 1, testament: "ot" },
  { code: "Jonah", slug: "jonah", en: "Jonah", ko: "요나", orig: "יוֹנָה", group: "twelve", chapters: 4, testament: "ot" },
  { code: "Mic", slug: "micah", en: "Micah", ko: "미가", orig: "מִיכָה", group: "twelve", chapters: 7, testament: "ot" },
  { code: "Nah", slug: "nahum", en: "Nahum", ko: "나훔", orig: "נַחוּם", group: "twelve", chapters: 3, testament: "ot" },
  { code: "Hab", slug: "habakkuk", en: "Habakkuk", ko: "하박국", orig: "חֲבַקּוּק", group: "twelve", chapters: 3, testament: "ot" },
  { code: "Zeph", slug: "zephaniah", en: "Zephaniah", ko: "스바냐", orig: "צְפַנְיָה", group: "twelve", chapters: 3, testament: "ot" },
  { code: "Hag", slug: "haggai", en: "Haggai", ko: "학개", orig: "חַגַּי", group: "twelve", chapters: 2, testament: "ot" },
  { code: "Zech", slug: "zechariah", en: "Zechariah", ko: "스가랴", orig: "זְכַרְיָה", group: "twelve", chapters: 14, testament: "ot" },
  { code: "Mal", slug: "malachi", en: "Malachi", ko: "말라기", orig: "מַלְאָכִי", group: "twelve", chapters: 3, testament: "ot" },
];

export const OT_GROUPS = [
  { id: "law", en: "The Law", ko: "율법서" },
  { id: "history", en: "History", ko: "역사서" },
  { id: "wisdom", en: "Wisdom and Poetry", ko: "시가서" },
  { id: "prophets", en: "Major Prophets", ko: "대선지서" },
  { id: "twelve", en: "The Twelve", ko: "소선지서" },
] as const;

export const ALL_BOOKS: Book[] = [...OT_BOOKS, ...BOOKS];
export const booksOf = (t: "ot" | "nt") => (t === "ot" ? OT_BOOKS : BOOKS);
export const bookBySlug = (slug: string) => ALL_BOOKS.find((b) => b.slug === slug);

/** Hebrew numeral for a chapter (1–150), e.g. 1 → א׳, 15 → ט״ו, 119 → קי״ט. */
export function hebrewNumeral(n: number) {
  const H = ["", "ק"];
  const T = ["", "י", "כ", "ל", "מ", "נ", "ס", "ע", "פ", "צ"];
  const U = ["", "א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט"];
  const rest = n % 100;
  let s = H[Math.floor(n / 100)] ?? "";
  if (rest === 15) s += "טו";
  else if (rest === 16) s += "טז";
  else s += T[Math.floor(rest / 10)] + U[rest % 10];
  return s.length === 1 ? `${s}׳` : `${s.slice(0, -1)}״${s.slice(-1)}`;
}

/** Greek numeral for a chapter (1–28), e.g. 1 → Αʹ, 14 → ΙΔʹ. */
export function greekNumeral(n: number) {
  const tens = ["", "Ι", "Κ"][Math.floor(n / 10)] ?? "";
  const ones = ["", "Α", "Β", "Γ", "Δ", "Ε", "Ϛ", "Ζ", "Η", "Θ"][n % 10];
  return `${tens}${ones}ʹ`;
}

export const OT_SOURCE_NOTE = {
  text: "The Westminster Leningrad Codex (WLC 4.20), as edited in the Open Scriptures Hebrew Bible. The WLC is in the public domain. Hebrew versification.",
  parsing: "Lemmas and morphology: Open Scriptures Hebrew Bible (OSHB), CC BY 4.0.",
  lexicon: "Lexicon: James Strong, Hebrew and Chaldee Dictionary (1890), as corrected in the OSHB Hebrew Lexicon, CC BY 4.0.",
  url: "https://github.com/openscriptures/morphhb",
};

export const SOURCE_NOTE = {
  text: "The New Testament in the Original Greek: Byzantine Textform 2018, edited by Maurice A. Robinson and William G. Pierpont (with the 2023 adjustments). Released to the public domain by the editors.",
  parsing: "Parsing and Strong's numbers: Maurice A. Robinson.",
  lexicon: "Lexicon: James Strong, Dictionary of the Greek Words (1890), XML e-text by Ulrik Petersen; Jeffrey Dodson, Greek Lexicon. Both public domain.",
  url: "https://github.com/byztxt/byzantine-majority-text",
};
