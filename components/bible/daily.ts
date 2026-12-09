/**
 * Word for today: 31 verses, one a day. Greek is a phrase copied from RP2018
 * (data/bible/rp2018); English is the whole verse in the KJV (public domain);
 * Korean is a literal BTTB translation of the whole verse from the Greek.
 * sky: 0 dark and gold · 1 night and star · 2 darkened sky, crosses · 3 dawn, open tomb · 4 sunrise
 */
export type Verse = { greek: string; kjv: string; ko: string; ref: { en: string; ko: string }; href: string; sky: 0 | 1 | 2 | 3 | 4 };

export const DAILY: Verse[] = [
  {
    "greek": "Ἐν ἀρχῇ ἦν ὁ λόγος",
    "kjv": "In the beginning was the Word, and the Word was with God, and the Word was God.",
    "ko": "태초에 말씀이 계셨다. 그 말씀은 하나님과 함께 계셨고, 그 말씀은 하나님이셨다.",
    "ref": {
      "en": "John 1:1",
      "ko": "요한복음 1:1"
    },
    "href": "/bible/john/1#v1",
    "sky": 0
  },
  {
    "greek": "τὸ φῶς ἐν τῇ σκοτίᾳ φαίνει",
    "kjv": "And the light shineth in darkness; and the darkness comprehended it not.",
    "ko": "그 빛이 어둠 속에서 비치고 있고, 어둠은 그 빛을 붙잡지 못하였다.",
    "ref": {
      "en": "John 1:5",
      "ko": "요한복음 1:5"
    },
    "href": "/bible/john/1#v5",
    "sky": 0
  },
  {
    "greek": "ὁ λόγος σὰρξ ἐγένετο",
    "kjv": "And the Word was made flesh, and dwelt among us, (and we beheld his glory, the glory as of the only begotten of the Father,) full of grace and truth.",
    "ko": "말씀이 육신이 되어 우리 가운데 장막을 치셨다. 우리가 그의 영광을 보았으니, 아버지께로부터 온 독생자의 영광이요, 은혜와 진리가 충만하였다.",
    "ref": {
      "en": "John 1:14",
      "ko": "요한복음 1:14"
    },
    "href": "/bible/john/1#v14",
    "sky": 1
  },
  {
    "greek": "Οὕτως γὰρ ἠγάπησεν ὁ θεὸς τὸν κόσμον",
    "kjv": "For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.",
    "ko": "하나님이 세상을 이처럼 사랑하셔서 독생자를 주셨으니, 그를 믿는 사람은 누구든지 멸망하지 않고 영원한 생명을 얻게 하려는 것이다.",
    "ref": {
      "en": "John 3:16",
      "ko": "요한복음 3:16"
    },
    "href": "/bible/john/3#v16",
    "sky": 1
  },
  {
    "greek": "Ἐγώ εἰμι τὸ φῶς τοῦ κόσμου",
    "kjv": "Then spake Jesus again unto them, saying, I am the light of the world: he that followeth me shall not walk in darkness, but shall have the light of life.",
    "ko": "예수께서 다시 그들에게 말씀하셨다. “나는 세상의 빛이다. 나를 따르는 사람은 어둠 속에 다니지 않고 생명의 빛을 얻을 것이다.”",
    "ref": {
      "en": "John 8:12",
      "ko": "요한복음 8:12"
    },
    "href": "/bible/john/8#v12",
    "sky": 0
  },
  {
    "greek": "ἡ ἀλήθεια ἐλευθερώσει ὑμᾶς",
    "kjv": "And ye shall know the truth, and the truth shall make you free.",
    "ko": "너희가 진리를 알게 될 것이고, 진리가 너희를 자유롭게 할 것이다.",
    "ref": {
      "en": "John 8:32",
      "ko": "요한복음 8:32"
    },
    "href": "/bible/john/8#v32",
    "sky": 4
  },
  {
    "greek": "Ἐγώ εἰμι ἡ ἀνάστασις καὶ ἡ ζωή",
    "kjv": "Jesus said unto her, I am the resurrection, and the life: he that believeth in me, though he were dead, yet shall he live:",
    "ko": "예수께서 그 여자에게 말씀하셨다. “나는 부활이요 생명이다. 나를 믿는 사람은 죽어도 살 것이다.”",
    "ref": {
      "en": "John 11:25",
      "ko": "요한복음 11:25"
    },
    "href": "/bible/john/11#v25",
    "sky": 3
  },
  {
    "greek": "Ἐγώ εἰμι ἡ ὁδὸς καὶ ἡ ἀλήθεια καὶ ἡ ζωή",
    "kjv": "Jesus saith unto him, I am the way, the truth, and the life: no man cometh unto the Father, but by me.",
    "ko": "예수께서 그에게 말씀하셨다. “나는 길이요 진리요 생명이다. 나를 거치지 않고는 아무도 아버지께로 오지 못한다.”",
    "ref": {
      "en": "John 14:6",
      "ko": "요한복음 14:6"
    },
    "href": "/bible/john/14#v6",
    "sky": 4
  },
  {
    "greek": "Τετέλεσται",
    "kjv": "When Jesus therefore had received the vinegar, he said, It is finished: and he bowed his head, and gave up the ghost.",
    "ko": "예수께서 신 포도주를 받으신 뒤 말씀하셨다. “다 이루었다.” 그리고 머리를 숙이시고 영을 넘겨 주셨다.",
    "ref": {
      "en": "John 19:30",
      "ko": "요한복음 19:30"
    },
    "href": "/bible/john/19#v30",
    "sky": 2
  },
  {
    "greek": "Μακάριοι οἱ πτωχοὶ τῷ πνεύματι",
    "kjv": "Blessed are the poor in spirit: for theirs is the kingdom of heaven.",
    "ko": "심령이 가난한 사람은 복이 있다. 하늘나라가 그들의 것이기 때문이다.",
    "ref": {
      "en": "Matthew 5:3",
      "ko": "마태복음 5:3"
    },
    "href": "/bible/matthew/5#v3",
    "sky": 4
  },
  {
    "greek": "Δεῦτε πρός με",
    "kjv": "Come unto me, all ye that labour and are heavy laden, and I will give you rest.",
    "ko": "수고하고 무거운 짐을 진 사람들아, 모두 내게로 오라. 내가 너희를 쉬게 하겠다.",
    "ref": {
      "en": "Matthew 11:28",
      "ko": "마태복음 11:28"
    },
    "href": "/bible/matthew/11#v28",
    "sky": 1
  },
  {
    "greek": "Οὐκ ἔστιν ὧδε· ἠγέρθη γάρ",
    "kjv": "He is not here: for he is risen, as he said. Come, see the place where the Lord lay.",
    "ko": "그는 여기 계시지 않다. 말씀하신 대로 살아나셨기 때문이다. 와서 주께서 누우셨던 곳을 보라.",
    "ref": {
      "en": "Matthew 28:6",
      "ko": "마태복음 28:6"
    },
    "href": "/bible/matthew/28#v6",
    "sky": 3
  },
  {
    "greek": "ἤγγικεν ἡ βασιλεία τοῦ θεοῦ",
    "kjv": "And saying, The time is fulfilled, and the kingdom of God is at hand: repent ye, and believe the gospel.",
    "ko": "말씀하셨다. “때가 찼고 하나님의 나라가 가까이 왔다. 회개하고 복음을 믿으라.”",
    "ref": {
      "en": "Mark 1:15",
      "ko": "마가복음 1:15"
    },
    "href": "/bible/mark/1#v15",
    "sky": 4
  },
  {
    "greek": "ἐτέχθη ὑμῖν σήμερον σωτήρ",
    "kjv": "For unto you is born this day in the city of David a Saviour, which is Christ the Lord.",
    "ko": "오늘 다윗의 동네에서 너희를 위해 구주가 나셨으니, 그분은 그리스도 주시다.",
    "ref": {
      "en": "Luke 2:11",
      "ko": "누가복음 2:11"
    },
    "href": "/bible/luke/2#v11",
    "sky": 1
  },
  {
    "greek": "ζητῆσαι καὶ σῶσαι τὸ ἀπολωλός",
    "kjv": "For the Son of man is come to seek and to save that which was lost.",
    "ko": "인자는 잃어버린 사람을 찾아 구원하려고 왔다.",
    "ref": {
      "en": "Luke 19:10",
      "ko": "누가복음 19:10"
    },
    "href": "/bible/luke/19#v10",
    "sky": 1
  },
  {
    "greek": "Ὁ δὲ δίκαιος ἐκ πίστεως ζήσεται",
    "kjv": "For therein is the righteousness of God revealed from faith to faith: as it is written, The just shall live by faith.",
    "ko": "복음에는 하나님의 의가 나타나 믿음에서 믿음으로 이른다. 기록된 대로, “의인은 믿음으로 살 것이다.”",
    "ref": {
      "en": "Romans 1:17",
      "ko": "로마서 1:17"
    },
    "href": "/bible/romans/1#v17",
    "sky": 4
  },
  {
    "greek": "πάντες γὰρ ἥμαρτον",
    "kjv": "For all have sinned, and come short of the glory of God;",
    "ko": "모든 사람이 죄를 지어서 하나님의 영광에 이르지 못하였다.",
    "ref": {
      "en": "Romans 3:23",
      "ko": "로마서 3:23"
    },
    "href": "/bible/romans/3#v23",
    "sky": 2
  },
  {
    "greek": "χριστὸς ὑπὲρ ἡμῶν ἀπέθανεν",
    "kjv": "But God commendeth his love toward us, in that, while we were yet sinners, Christ died for us.",
    "ko": "우리가 아직 죄인이었을 때 그리스도께서 우리를 위해 죽으셨다. 이로써 하나님께서 우리를 향한 자기 사랑을 확증하셨다.",
    "ref": {
      "en": "Romans 5:8",
      "ko": "로마서 5:8"
    },
    "href": "/bible/romans/5#v8",
    "sky": 2
  },
  {
    "greek": "Οὐδὲν ἄρα νῦν κατάκριμα",
    "kjv": "There is therefore now no condemnation to them which are in Christ Jesus, who walk not after the flesh, but after the Spirit.",
    "ko": "그러므로 이제 그리스도 예수 안에 있는 사람들, 곧 육신을 따르지 않고 영을 따라 행하는 사람들에게는 정죄가 없다.",
    "ref": {
      "en": "Romans 8:1",
      "ko": "로마서 8:1"
    },
    "href": "/bible/romans/8#v1",
    "sky": 3
  },
  {
    "greek": "τοῖς ἀγαπῶσιν τὸν θεὸν πάντα συνεργεῖ εἰς ἀγαθόν",
    "kjv": "And we know that all things work together for good to them that love God, to them who are the called according to his purpose.",
    "ko": "우리가 알거니와, 하나님을 사랑하는 사람들, 곧 그의 뜻대로 부르심을 받은 사람들에게는 모든 것이 함께 작용하여 선을 이룬다.",
    "ref": {
      "en": "Romans 8:28",
      "ko": "로마서 8:28"
    },
    "href": "/bible/romans/8#v28",
    "sky": 4
  },
  {
    "greek": "μείζων δὲ τούτων ἡ ἀγάπη",
    "kjv": "And now abideth faith, hope, charity, these three; but the greatest of these is charity.",
    "ko": "그러므로 믿음, 소망, 사랑, 이 세 가지는 항상 있다. 그중에 가장 큰 것은 사랑이다.",
    "ref": {
      "en": "1 Corinthians 13:13",
      "ko": "고린도전서 13:13"
    },
    "href": "/bible/1-corinthians/13#v13",
    "sky": 4
  },
  {
    "greek": "Ποῦ σου, Θάνατε, τὸ κέντρον",
    "kjv": "O death, where is thy sting? O grave, where is thy victory?",
    "ko": "사망아, 너의 쏘는 것이 어디 있느냐? 음부야, 너의 승리가 어디 있느냐?",
    "ref": {
      "en": "1 Corinthians 15:55",
      "ko": "고린도전서 15:55"
    },
    "href": "/bible/1-corinthians/15#v55",
    "sky": 3
  },
  {
    "greek": "καινὴ κτίσις",
    "kjv": "Therefore if any man be in Christ, he is a new creature: old things are passed away; behold, all things are become new.",
    "ko": "그러므로 누구든지 그리스도 안에 있으면 새로운 피조물이다. 옛것은 지나갔다. 보라, 모든 것이 새롭게 되었다.",
    "ref": {
      "en": "2 Corinthians 5:17",
      "ko": "고린도후서 5:17"
    },
    "href": "/bible/2-corinthians/5#v17",
    "sky": 4
  },
  {
    "greek": "ζῶ δέ, οὐκέτι ἐγώ",
    "kjv": "I am crucified with Christ: nevertheless I live; yet not I, but Christ liveth in me: and the life which I now live in the flesh I live by the faith of the Son of God, who loved me, and gave himself for me.",
    "ko": "나는 그리스도와 함께 십자가에 못 박혔다. 이제는 내가 사는 것이 아니라 그리스도께서 내 안에 사신다. 지금 내가 육신 안에서 사는 삶은 나를 사랑하셔서 나를 위해 자기 자신을 내주신 하나님의 아들을 믿는 믿음으로 사는 것이다.",
    "ref": {
      "en": "Galatians 2:20",
      "ko": "갈라디아서 2:20"
    },
    "href": "/bible/galatians/2#v20",
    "sky": 2
  },
  {
    "greek": "τῇ γὰρ χάριτί ἐστε σεσῳσμένοι",
    "kjv": "For by grace are ye saved through faith; and that not of yourselves: it is the gift of God:",
    "ko": "너희는 은혜로 말미암아 믿음을 통하여 구원을 받았다. 이것은 너희에게서 난 것이 아니라 하나님의 선물이다.",
    "ref": {
      "en": "Ephesians 2:8",
      "ko": "에베소서 2:8"
    },
    "href": "/bible/ephesians/2#v8",
    "sky": 4
  },
  {
    "greek": "Πάντα ἰσχύω",
    "kjv": "I can do all things through Christ which strengtheneth me.",
    "ko": "나에게 능력을 주시는 그리스도 안에서 나는 모든 것을 할 수 있다.",
    "ref": {
      "en": "Philippians 4:13",
      "ko": "빌립보서 4:13"
    },
    "href": "/bible/philippians/4#v13",
    "sky": 4
  },
  {
    "greek": "Ἔστιν δὲ πίστις ἐλπιζομένων ὑπόστασις",
    "kjv": "Now faith is the substance of things hoped for, the evidence of things not seen.",
    "ko": "믿음은 바라는 것들의 실상이요, 보이지 않는 것들의 증거다.",
    "ref": {
      "en": "Hebrews 11:1",
      "ko": "히브리서 11:1"
    },
    "href": "/bible/hebrews/11#v1",
    "sky": 1
  },
  {
    "greek": "Ἰησοῦς χριστὸς χθὲς καὶ σήμερον ὁ αὐτός",
    "kjv": "Jesus Christ the same yesterday, and to day, and for ever.",
    "ko": "예수 그리스도는 어제나 오늘이나 영원히 동일하시다.",
    "ref": {
      "en": "Hebrews 13:8",
      "ko": "히브리서 13:8"
    },
    "href": "/bible/hebrews/13#v8",
    "sky": 0
  },
  {
    "greek": "ὁ θεὸς ἀγάπη ἐστίν",
    "kjv": "He that loveth not knoweth not God; for God is love.",
    "ko": "사랑하지 않는 사람은 하나님을 알지 못한다. 하나님은 사랑이시기 때문이다.",
    "ref": {
      "en": "1 John 4:8",
      "ko": "요한일서 4:8"
    },
    "href": "/bible/1-john/4#v8",
    "sky": 0
  },
  {
    "greek": "Ἰδού, πάντα καινὰ ποιῶ",
    "kjv": "And he that sat upon the throne said, Behold, I make all things new. And he said unto me, Write: for these words are true and faithful.",
    "ko": "보좌에 앉으신 이가 말씀하셨다. “보라, 내가 모든 것을 새롭게 한다.” 또 말씀하셨다. “기록하라. 이 말들은 참되고 믿을 만하다.”",
    "ref": {
      "en": "Revelation 21:5",
      "ko": "요한계시록 21:5"
    },
    "href": "/bible/revelation/21#v5",
    "sky": 4
  },
  {
    "greek": "Ναί, ἔρχομαι ταχύ",
    "kjv": "He which testifieth these things saith, Surely I come quickly. Amen. Even so, come, Lord Jesus.",
    "ko": "이 일들을 증언하시는 이가 말씀하신다. “그렇다. 내가 속히 오겠다.” 아멘. 주 예수여, 오십시오.",
    "ref": {
      "en": "Revelation 22:20",
      "ko": "요한계시록 22:20"
    },
    "href": "/bible/revelation/22#v20",
    "sky": 3
  }
];

/** Index of today's verse, by the reader's own calendar day. */
export function todayIndex(date = new Date()) {
  const day = Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
  return ((day % DAILY.length) + DAILY.length) % DAILY.length;
}
