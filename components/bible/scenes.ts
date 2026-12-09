/**
 * The five scenes of the /bible opening. Greek is copied from RP2018
 * (data/bible/rp2018); English is the KJV (public domain), checked verse by verse.
 * Korean is a literal BTTB translation from the Greek.
 */
export type Scene = {
  id: string;
  title: { en: string; ko: string };
  greek: { wide: string[]; narrow: string[] };
  ref: { en: string; ko: string };
  kjv: string;
  ko: string;
  href: string;
  /** what the picture adds that the verse itself does not say */
  picture: string;
};

export const SCENES: Scene[] = [
  {
    id: "beginning",
    title: { en: "The Beginning", ko: "태초" },
    greek: { wide: ["Ἐν ἀρχῇ ἦν ὁ λόγος"], narrow: ["Ἐν ἀρχῇ ἦν", "ὁ λόγος"] },
    ref: { en: "John 1:1", ko: "요한복음 1:1" },
    kjv: "In the beginning was the Word, and the Word was with God, and the Word was God.",
    ko: "태초에 말씀이 계셨다. 그 말씀은 하나님과 함께 계셨고, 그 말씀은 하나님이셨다.",
    href: "/bible/john/1",
    picture: "Light gathering in the dark recalls John 1:4–5.",
  },
  {
    id: "flesh",
    title: { en: "The Word Became Flesh", ko: "말씀이 육신이 되다" },
    greek: { wide: ["Καὶ ὁ λόγος σὰρξ ἐγένετο"], narrow: ["Καὶ ὁ λόγος", "σὰρξ ἐγένετο"] },
    ref: { en: "John 1:14", ko: "요한복음 1:14" },
    kjv: "And the Word was made flesh, and dwelt among us.",
    ko: "그리고 그 말씀이 육신이 되어 우리 가운데 장막을 치셨다.",
    href: "/bible/john/1",
    picture: "The star over the hills is from Matthew 2:9, not John 1.",
  },
  {
    id: "finished",
    title: { en: "It Is Finished", ko: "다 이루었다" },
    greek: { wide: ["Τετέλεσται"], narrow: ["Τετέλεσται"] },
    ref: { en: "John 19:30", ko: "요한복음 19:30" },
    kjv: "When Jesus therefore had received the vinegar, he said, It is finished: and he bowed his head, and gave up the ghost.",
    ko: "예수께서 신 포도주를 받으신 뒤 말씀하셨다. “다 이루었다.” 그리고 머리를 숙이시고 영을 넘겨 주셨다.",
    href: "/bible/john/19",
    picture: "The darkened sky is from Mark 15:33; the two other crosses from Luke 23:33.",
  },
  {
    id: "risen",
    title: { en: "He Is Risen", ko: "살아나셨다" },
    greek: { wide: ["Οὐκ ἔστιν ὧδε· ἠγέρθη γάρ"], narrow: ["Οὐκ ἔστιν ὧδε·", "ἠγέρθη γάρ"] },
    ref: { en: "Matthew 28:6", ko: "마태복음 28:6" },
    kjv: "He is not here: for he is risen, as he said. Come, see the place where the Lord lay.",
    ko: "그는 여기 계시지 않다. 말씀하신 대로 살아나셨기 때문이다. 와서 주께서 누우셨던 곳을 보라.",
    href: "/bible/matthew/28",
    picture: "The stone rolled from the door is from Matthew 28:2. The shape of the tomb is not in the text.",
  },
  {
    id: "new",
    title: { en: "All Things New", ko: "모든 것을 새롭게" },
    greek: { wide: ["Ἰδού, πάντα καινὰ ποιῶ"], narrow: ["Ἰδού,", "πάντα καινὰ ποιῶ"] },
    ref: { en: "Revelation 21:5", ko: "요한계시록 21:5" },
    kjv: "And he that sat upon the throne said, Behold, I make all things new.",
    ko: "보좌에 앉으신 이가 말씀하셨다. “보라, 내가 모든 것을 새롭게 한다.”",
    href: "/bible/revelation/21",
    picture: "RP2018 reads πάντα καινὰ ποιῶ; the critical text has καινὰ ποιῶ πάντα. The meaning is the same.",
  },
];
