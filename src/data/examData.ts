export interface ExamHeader {
  bismillah: string;
  organization: string;
  subject: string;
  grade: string;
  term: string;
  studentNameLabel: string;
  classLabel: string;
  pageCountLabel: string;
  secondPageTitle: string;
  footerGreeting: string;
}

export interface FlashcardItem {
  id: 'iran' | 'shopping' | 'relatives' | 'study';
  label: string;
  options: [string, string];
  correctOption: string;
}

export interface MatchingQuestion {
  questions: { num: number; text: string }[];
  answers: { letter: string; text: string }[];
  answerKey: string[];
}

export interface OddOneOutItem {
  letter: string;
  words: string[];
  answer: string;
}

export interface TranslationArrowItem {
  id: number;
  persian: string;
  english: string;
  missingSide: 'english' | 'persian';
  answer: string;
}

export interface ChoiceSentenceItem {
  id: number;
  before: string;
  after: string;
  options: [string, string, string];
  answer: string;
}

export interface DialogueChoiceItem {
  num: number;
  question: string;
  options: { label: string; text: string }[];
  answer: string;
}

export interface ExamData {
  header: ExamHeader;
  q1: {
    number: string;
    prompt: string;
    score: string;
    cards: FlashcardItem[];
  };
  q2: {
    number: string;
    prompt: string;
    score: string;
    countries: string[];
    suffixes: string[];
    answers: Record<string, string[]>;
  };
  q3: {
    number: string;
    prompt: string;
    score: string;
    data: MatchingQuestion;
  };
  q4: {
    number: string;
    prompt: string;
    score: string;
    items: OddOneOutItem[];
  };
  q5: {
    number: string;
    prompt: string;
    score: string;
    items: TranslationArrowItem[];
  };
  q6: {
    number: string;
    prompt: string;
    score: string;
    incompleteWord: string;
    meaning: string;
    options: { label: string; letters: string }[];
    answer: string;
  };
  q7: {
    number: string;
    prompt: string;
    score: string;
    items: ChoiceSentenceItem[];
  };
  q8: {
    number: string;
    prompt: string;
    score: string;
    fields: string[];
  };
  q9: {
    number: string;
    prompt: string;
    score: string;
    letters: string[];
    answers: Record<string, string>;
  };
  q10: {
    number: string;
    prompt: string;
    score: string;
    items: DialogueChoiceItem[];
  };
  q11: {
    number: string;
    prompt: string;
    score: string;
    wordBank: string[];
    paragraphParts: string[];
    answers: string[];
  };
}

export const INITIAL_EXAM_DATA: ExamData = {
  header: {
    bismillah: 'بسمه تعالی',
    organization: 'آموزش و پرورش شهرستان الیگودرز',
    subject: 'آزمون درس: زبان انگلیسی',
    grade: 'پایه: هشتم',
    term: 'نوبت عصر: آذر ماه ۱۴۰۱',
    studentNameLabel: 'نام و نام خانوادگی:',
    classLabel: 'کلاس:',
    pageCountLabel: 'تعداد صفحه: دو ۲',
    secondPageTitle: 'صفحه دوم',
    footerGreeting: 'GOOD LUCK',
  },
  q1: {
    number: '۱',
    prompt: 'کلمه مناسب هر فلش کارت کدام است؟',
    score: '۲',
    cards: [
      {
        id: 'iran',
        label: 'نقشه ایران',
        options: ['Iran', 'Iranian'],
        correctOption: 'Iran',
      },
      {
        id: 'shopping',
        label: 'چرخ خرید',
        options: ['play sports', 'go shopping'],
        correctOption: 'go shopping',
      },
      {
        id: 'relatives',
        label: 'دیدار اقوام',
        options: ['Visit relatives', 'Climb mountain'],
        correctOption: 'Visit relatives',
      },
      {
        id: 'study',
        label: 'مطالعه درس',
        options: ['relax', 'study lesson'],
        correctOption: 'study lesson',
      },
    ],
  },
  q2: {
    number: '۲',
    prompt: 'ملیت مربوط به هر کشور را بسازید و در ستون مناسب آن قرار دهید.',
    score: '۲',
    countries: ['Italy', 'Japan', 'Brazil', 'China', 'Spain', 'Iraq', 'England', 'Pakistan'],
    suffixes: ['-ian', '-ish', '-ese', '-i'],
    answers: {
      '-ian': ['Italian', 'Brazilian'],
      '-ish': ['Spanish', 'English'],
      '-ese': ['Japanese', 'Chinese'],
      '-i': ['Iraqi', 'Pakistani'],
    },
  },
  q3: {
    number: '۳',
    prompt: 'هر پاسخ را به سوال مربوط به آن وصل کنید.',
    score: '۲',
    data: {
      questions: [
        { num: 1, text: 'Is he from Spain?' },
        { num: 2, text: 'When do you go to library?' },
        { num: 3, text: 'Where are they from?' },
        { num: 4, text: 'What do you do every morning?' },
      ],
      answers: [
        { letter: 'a', text: 'I go to school.' },
        { letter: 'b', text: "They're from England." },
        { letter: 'c', text: 'On Monday afternoons.' },
        { letter: 'd', text: 'Yes, he is.' },
      ],
      answerKey: ['1 → d', '2 → c', '3 → b', '4 → a'],
    },
  },
  q4: {
    number: '۴',
    prompt: 'کلمه ناهماهنگ را علامت بزنید؟',
    score: '۱',
    items: [
      {
        letter: 'A',
        words: ['African', 'Asian', 'America', 'European'],
        answer: 'America',
      },
      {
        letter: 'B',
        words: ['go shopping', 'play sports', 'relax', 'Friday'],
        answer: 'Friday',
      },
    ],
  },
  q5: {
    number: '۵',
    prompt: 'معادل انگلیسی و فارسی کلمات داده شده را بنویسید؟',
    score: '۲',
    items: [
      {
        id: 1,
        persian: 'رفتن به باشگاه',
        english: '',
        missingSide: 'english',
        answer: 'go to the gym',
      },
      {
        id: 2,
        persian: '',
        english: 'Sunset',
        missingSide: 'persian',
        answer: 'غروب آفتاب',
      },
      {
        id: 3,
        persian: 'یکشنبه بعدازظهر',
        english: '',
        missingSide: 'english',
        answer: 'Sunday afternoon',
      },
      {
        id: 4,
        persian: '',
        english: 'Weekend',
        missingSide: 'persian',
        answer: 'آخر هفته',
      },
    ],
  },
  q6: {
    number: '۶',
    prompt: 'کلمه ناقص روبرو با حروف کدام گزینه کامل می‌شود؟',
    score: '۱',
    incompleteWord: 'b - - - tiful',
    meaning: 'زیبا',
    options: [
      { label: 'a', letters: 'e, u, a' },
      { label: 'b', letters: 'a, u, e' },
      { label: 'c', letters: 'e, a, u' },
      { label: 'd', letters: 'u, a, e' },
    ],
    answer: 'c) e, a, u (beautiful)',
  },
  q7: {
    number: '۷',
    prompt: 'با توجه به جملات گزینه صحیح را علامت بزنید.',
    score: '۲',
    items: [
      {
        id: 1,
        before: 'Mary is ………………… .',
        after: '',
        options: ['Spain', 'French', 'Brazil'],
        answer: 'French',
      },
      {
        id: 2,
        before: 'I …………… at home and relax.',
        after: '',
        options: ['stay', 'visit', 'play'],
        answer: 'stay',
      },
      {
        id: 3,
        before: 'Lucia lives in ………………… now.',
        after: '',
        options: ['Iranian', 'Canadian', 'Italy'],
        answer: 'Italy',
      },
      {
        id: 4,
        before: 'I practice climbing a ……………… as a sport.',
        after: '',
        options: ['lessons', 'mountain', 'shopping'],
        answer: 'mountain',
      },
    ],
  },
  q8: {
    number: '۸',
    prompt: 'اطلاعات شخصی خود را در کارت زیر وارد کنید.',
    score: '۲',
    fields: [
      'Full name',
      'age',
      'job',
      'city',
      'country',
      'nationality',
      'Birthday',
      'E-mail address',
    ],
  },
  q9: {
    number: '۹',
    prompt: 'با توجه به تصویر جاهای خالی را کامل کنید.',
    score: '۲',
    letters: ['A', 'B', 'C', 'D'],
    answers: {
      A: 'Sunset / Evening',
      B: 'Sunrise / Morning',
      C: 'Noon',
      D: 'Afternoon',
    },
  },
  q10: {
    number: '۱۰',
    prompt: 'گزینه صحیح را علامت بزنید.',
    score: '۲',
    items: [
      {
        num: 1,
        question: 'A: What days do you play sports?    B: ………………………….',
        options: [
          { label: 'a', text: 'In the mornings' },
          { label: 'b', text: 'At 9:00 a.m.' },
          { label: 'c', text: 'On Tuesdays' },
        ],
        answer: 'c) On Tuesdays',
      },
      {
        num: 2,
        question: 'A: What do you do in the afternoons?    B: …………………………….',
        options: [
          { label: 'a', text: 'Get some rest' },
          { label: 'b', text: 'I have a new car' },
          { label: 'c', text: 'Every Friday' },
        ],
        answer: 'a) Get some rest',
      },
      {
        num: 3,
        question: "A: Are you Chinese?    B: No, I'm ……………………….",
        options: [
          { label: 'a', text: 'Chinese' },
          { label: 'b', text: 'a student' },
          { label: 'c', text: 'British' },
        ],
        answer: 'c) British',
      },
      {
        num: 4,
        question: "A: Where are you from?    B: I'm from ……………….",
        options: [
          { label: 'a', text: 'Country' },
          { label: 'b', text: 'Turkish' },
          { label: 'c', text: 'Canada' },
        ],
        answer: 'c) Canada',
      },
    ],
  },
  q11: {
    number: '۱۱',
    prompt: 'متن زیر را با استفاده از کلمات داده شده کامل کنید.',
    score: '۲',
    wordBank: ['Watch', 'shopping', 'Spain', 'Climb'],
    paragraphParts: [
      'My name is Jack William. I am originally from ',
      ' but now I live in England. I go to the office every weekday. In the afternoons I go ',
      '. On Thursday evenings I ',
      ' TV. On Friday morning I ',
      ' a mountain.',
    ],
    answers: ['Spain', 'shopping', 'Watch', 'Climb'],
  },
};

export function generateCleanText(data: ExamData, includeAnswers = false): string {
  const lines: string[] = [
    data.header.bismillah,
    data.header.organization,
    `${data.header.subject} | ${data.header.grade} | ${data.header.term}`,
    `${data.header.studentNameLabel} ........................  ${data.header.classLabel} ............  ${data.header.pageCountLabel}`,
    '============================================================',
    '',
    `سوال ${data.q1.number}) ${data.q1.prompt} (${data.q1.score} نمره)`,
    ...data.q1.cards.map(
      (c, i) => `  تصویر ${i + 1} (${c.label}): ${c.options[0]} / ${c.options[1]}${includeAnswers ? `  [پاسخ: ${c.correctOption}]` : ''}`
    ),
    '',
    `سوال ${data.q2.number}) ${data.q2.prompt} (${data.q2.score} نمره)`,
    `  کلمات: ${data.q2.countries.join(' / ')}`,
    `  ستون‌ها: ${data.q2.suffixes.join('  |  ')}`,
    ...(includeAnswers
      ? data.q2.suffixes.map((s) => `  [پاسخ ${s}]: ${data.q2.answers[s].join('، ')}`)
      : []),
    '',
    `سوال ${data.q3.number}) ${data.q3.prompt} (${data.q3.score} نمره)`,
    '  ستون اول (سوال‌ها):',
    ...data.q3.data.questions.map((q) => `    ${q.num}. ${q.text}`),
    '  ستون دوم (پاسخ‌ها):',
    ...data.q3.data.answers.map((a) => `    ${a.letter}) ${a.text}`),
    ...(includeAnswers ? [`  [پاسخ]: ${data.q3.data.answerKey.join(' | ')}`] : []),
    '',
    `سوال ${data.q4.number}) ${data.q4.prompt} (${data.q4.score} نمره)`,
    ...data.q4.items.map(
      (item) => `  ${item.letter}) ${item.words.join(' – ')}${includeAnswers ? `  [پاسخ: ${item.answer}]` : ''}`
    ),
    '',
    `سوال ${data.q5.number}) ${data.q5.prompt} (${data.q5.score} نمره)`,
    ...data.q5.items.map((item, idx) =>
      item.missingSide === 'english'
        ? `  ${idx + 1}. ${item.persian} ← ......................${includeAnswers ? `  [پاسخ: ${item.answer}]` : ''}`
        : `  ${idx + 1}. ${item.english} ← ......................${includeAnswers ? `  [پاسخ: ${item.answer}]` : ''}`
    ),
    '',
    `سوال ${data.q6.number}) ${data.q6.prompt} (${data.q6.score} نمره)`,
    `  ${data.q6.incompleteWord} (${data.q6.meaning})`,
    `  ${data.q6.options.map((o) => `${o.label}) ${o.letters}`).join('    ')}${includeAnswers ? `  [پاسخ: ${data.q6.answer}]` : ''}`,
    '',
    '------------------------ صفحه دوم ------------------------',
    '',
    `سوال ${data.q7.number}) ${data.q7.prompt} (${data.q7.score} نمره)`,
    ...data.q7.items.map(
      (item, idx) =>
        `  ${idx + 1}. ${item.before} (${item.options.join(' – ')})${includeAnswers ? `  [پاسخ: ${item.answer}]` : ''}`
    ),
    '',
    `سوال ${data.q8.number}) ${data.q8.prompt} (${data.q8.score} نمره)`,
    `  ${data.q8.fields.join('  |  ')}`,
    '',
    `سوال ${data.q9.number}) ${data.q9.prompt} (${data.q9.score} نمره)`,
    '  (تصویر چرخه شبانه‌روز: Day / Night به همراه خورشید و هلال ماه)',
    ...data.q9.letters.map(
      (l) => `  ${l}: ......................${includeAnswers ? `  [پاسخ: ${data.q9.answers[l]}]` : ''}`
    ),
    '',
    `سوال ${data.q10.number}) ${data.q10.prompt} (${data.q10.score} نمره)`,
    ...data.q10.items.flatMap((item) => [
      `  ${item.num}. ${item.question}`,
      `     ${item.options.map((o) => `${o.label}) ${o.text}`).join('    ')}${includeAnswers ? `  [پاسخ: ${item.answer}]` : ''}`,
    ]),
    '',
    `سوال ${data.q11.number}) ${data.q11.prompt} (${data.q11.score} نمره)`,
    `  کلمات: ${data.q11.wordBank.join(' – ')}`,
    `  My name is Jack William. I am originally from ………………. But now I live in England. I go to the office every weekday. In the afternoons I go …………….. . On Thursday evenings I ………….. TV. On Friday morning I …………….. a mountain.`,
    ...(includeAnswers ? [`  [پاسخ‌ها به ترتیب]: ${data.q11.answers.join(' ، ')}`] : []),
    '',
    data.header.footerGreeting,
  ];

  return lines.join('\n');
}
