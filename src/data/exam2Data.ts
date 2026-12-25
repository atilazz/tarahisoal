import { Exam2SvgId } from '../components/Exam2Illustrations';

export interface Exam2Data {
  header: {
    bismillah: string;
    organization: string;
    subject: string;
    grade: string;
    studentNameLabel: string;
    classLabel: string;
    pageCountLabel: string;
    page2Title: string;
    page3Title: string;
  };
  q1: {
    number: string;
    prompt: string;
    score: string;
    cards: {
      id: number;
      svgId: Exam2SvgId;
      label: string;
      options: [string, string, string];
      answer: string;
    }[];
  };
  q2: {
    number: string;
    prompt: string;
    score: string;
    wordBank: string;
    positiveRow: string[];
    negativeRow: string[];
    answers: string;
  };
  q3: {
    number: string;
    prompt: string;
    score: string;
    items: { num: number; svgId: Exam2SvgId; question: string; answer: string }[];
  };
  q4: {
    number: string;
    prompt: string;
    score: string;
    items: { letter: string; words: string[]; answer: string }[];
  };
  q5: {
    number: string;
    prompt: string;
    score: string;
    items: { letter: string; text: string; answer: string }[];
  };
  q6: {
    number: string;
    prompt: string;
    score: string;
    wordBank: string;
    items: { num: number; text: string; answer: string }[];
  };
  q7: {
    number: string;
    prompt: string;
    score: string;
    items: { num: number; word: string; answer: string }[];
  };
  q8: {
    number: string;
    prompt: string;
    score: string;
    items: {
      num: number;
      question: string;
      options: { label: string; text: string }[];
      answer: string;
    }[];
  };
  q9: {
    number: string;
    prompt: string;
    score: string;
    items: { num: number; scrambled: string; answer: string }[];
  };
  q10: {
    number: string;
    prompt: string;
    score: string;
    items: { num: number; before: string; after: string; answer: string }[];
  };
  q11: {
    number: string;
    prompt: string;
    score: string;
    sentencesText: string;
    answers: string;
  };
  q12: {
    number: string;
    prompt: string;
    score: string;
    passage: string;
    tfPrompt: string;
    tfItems: { num: number; statement: string; answer: string }[];
    qaPrompt: string;
    qaItems: { num: number; question: string; answer: string }[];
  };
}

export const INITIAL_EXAM2_DATA: Exam2Data = {
  header: {
    bismillah: 'بسمه تعالی',
    organization: 'آزمون نوبت اول زبان انگلیسی',
    subject: 'درس: زبان انگلیسی',
    grade: 'پایه: نهم',
    studentNameLabel: 'نام و نام خانوادگی:',
    classLabel: 'کلاس:',
    pageCountLabel: 'تعداد صفحه: ۳ صفحه',
    page2Title: 'صفحه دوم',
    page3Title: 'صفحه سوم',
  },
  q1: {
    number: '۱',
    prompt: 'کلمه مناسب هر فلش کارت کدام است؟',
    score: '۲',
    cards: [
      {
        id: 1,
        svgId: 'q1_pack',
        label: 'چمدان بستن برای سفر',
        options: ['buy a ticket', 'fill out the form', 'pack for a trip'],
        answer: 'pack for a trip',
      },
      {
        id: 2,
        svgId: 'q1_upset',
        label: 'پسر ناراحت و غمگین',
        options: ['rude', 'clever', 'upset'],
        answer: 'upset',
      },
      {
        id: 3,
        svgId: 'q1_passport',
        label: 'کنترل گذرنامه',
        options: ['Check the passport', 'Exchange money', 'Pay toll'],
        answer: 'Check the passport',
      },
      {
        id: 4,
        svgId: 'q1_funny',
        label: 'شخصیت شوخ و خنده‌دار',
        options: ['funny', 'friendly', 'cruel'],
        answer: 'funny',
      },
    ],
  },
  q2: {
    number: '۲',
    prompt: 'جاهای خالی را با توجه به صفات شخصیتی داده شده کامل کنید.',
    score: '۲',
    wordBank: 'polite  –  rude  –  clever  –  selfish',
    positiveRow: ['kind', '…………………………', 'hard-working', '…………………………'],
    negativeRow: ['…………………………', 'talkative', '…………………………', 'careless'],
    answers: 'Positive (+): polite, clever  |  Negative (-): rude, selfish',
  },
  q3: {
    number: '۳',
    prompt: 'با توجه به تصاویر به سوالات پاسخ دهید.',
    score: '۲',
    items: [
      {
        num: 1,
        svgId: 'q3_train',
        question: 'How is Paul travelling?',
        answer: 'He is travelling by train.',
      },
      {
        num: 2,
        svgId: 'q3_kind',
        question: "What's your friend like?",
        answer: 'He is kind and helpful.',
      },
    ],
  },
  q4: {
    number: '۴',
    prompt: 'کلمه ناهماهنگ را علامت بزنید.',
    score: '۱',
    items: [
      {
        letter: 'A',
        words: ['kind', 'angry', 'patient', 'clever', 'lazy'],
        answer: 'angry',
      },
      {
        letter: 'B',
        words: ['ticket', 'map', 'hotel', 'rude', 'passport'],
        answer: 'rude',
      },
    ],
  },
  q5: {
    number: '۵',
    prompt: 'پاسخ مناسب را انتخاب کنید.',
    score: '۱/۵',
    items: [
      {
        letter: 'a',
        text: 'My classmate is not talkative. He is a ………. boy. (quiet – selfish – brave)',
        answer: 'quiet',
      },
      {
        letter: 'b',
        text: 'He is buying a ………….. to Mashhad. (gift – ticket – passport)',
        answer: 'ticket',
      },
      {
        letter: 'c',
        text: 'They are ……………… here for a week. (traveling – staying – changing)',
        answer: 'staying',
      },
      {
        letter: 'd',
        text: "My brother's (ride – riding) a bicycle in this picture.",
        answer: 'riding',
      },
      {
        letter: 'e',
        text: 'There (is – are) many cars in this picture.',
        answer: 'are',
      },
      {
        letter: 'f',
        text: 'We are ………………… money at the airport. (exchanging – buying – filling)',
        answer: 'exchanging',
      },
    ],
  },
  q6: {
    number: '۶',
    prompt: 'جاهای خالی را با لغات داده شده کامل کنید.',
    score: '۲',
    wordBank: 'polite  –  exchange  –  setting  –  boarding  –  careful  –  checking  –  cooking  –  reading',
    items: [
      { num: 1, text: "My brother isn't a rude boy. He's …………………… .", answer: 'polite' },
      { num: 2, text: "I don't have enough dollars. I need to …………………… money.", answer: 'exchange' },
      { num: 3, text: "Nasrin always helps her mom. She's …………………… the table now.", answer: 'setting' },
      { num: 4, text: "Now they're …………………… the plane at the airport.", answer: 'boarding' },
      { num: 5, text: "I'm not a …………………… person. I usually forget important things.", answer: 'careful' },
      { num: 6, text: 'That German tourist is …………………… the map now.', answer: 'checking' },
      { num: 7, text: 'My mother is …………………… the New Year meal.', answer: 'cooking' },
      { num: 8, text: 'My grandfather is …………………… poems of Hafez now.', answer: 'reading' },
    ],
  },
  q7: {
    number: '۷',
    prompt: 'برای هر کدام از کلمات زیر یک متضاد بنویسید.',
    score: '۰/۵',
    items: [
      { num: 1, word: 'take off', answer: 'land' },
      { num: 2, word: 'check in', answer: 'check out' },
    ],
  },
  q8: {
    number: '۸',
    prompt: 'گزینه صحیح را انتخاب کنید.',
    score: '۲',
    items: [
      {
        num: 1,
        question: 'There is a red table in the kitchen. The ……………… are red too.',
        options: [
          { label: 'a', text: "table's legs" },
          { label: 'b', text: 'table of the legs' },
          { label: 'c', text: 'legs of the table' },
          { label: 'd', text: 'color of the chair' },
        ],
        answer: 'c) legs of the table',
      },
      {
        num: 2,
        question: 'The plane ……………………… .',
        options: [
          { label: 'a', text: 'are landing' },
          { label: 'b', text: 'land' },
          { label: 'c', text: "doesn't takes off" },
          { label: 'd', text: 'is taking off' },
        ],
        answer: 'd) is taking off',
      },
      {
        num: 3,
        question: 'We are at the hotel. My father is ……………….. out the reservation form.',
        options: [
          { label: 'a', text: 'filling' },
          { label: 'b', text: 'checking' },
          { label: 'c', text: 'booking' },
          { label: 'd', text: 'talking' },
        ],
        answer: 'a) filling',
      },
      {
        num: 4,
        question: 'What ……………………. tonight?',
        options: [
          { label: 'a', text: 'you do' },
          { label: 'b', text: 'are you doing' },
          { label: 'c', text: 'he is doing' },
          { label: 'd', text: 'he doing' },
        ],
        answer: 'b) are you doing',
      },
    ],
  },
  q9: {
    number: '۹',
    prompt: 'با کلمات درهم ریخته زیر جمله بسازید.',
    score: '۲',
    items: [
      {
        num: 1,
        scrambled: 'are / they / interested / in / travelling / around the world / .',
        answer: 'They are interested in travelling around the world.',
      },
      {
        num: 2,
        scrambled: 'form / my father / a reservation / filling out / is / ?',
        answer: 'Is my father filling out a reservation form?',
      },
    ],
  },
  q10: {
    number: '۱۰',
    prompt: 'جاهای خالی را با رابطه مالکیت کامل کنید.',
    score: '۱',
    items: [
      { num: 1, before: 'Kate', after: 'scarf', answer: "Kate's scarf" },
      { num: 2, before: 'The door', after: 'the room.', answer: 'The door of the room.' },
      { num: 3, before: 'Teacher', after: 'office', answer: "Teacher's office" },
      { num: 4, before: 'The wheels', after: 'the car', answer: 'The wheels of the car' },
    ],
  },
  q11: {
    number: '۱۱',
    prompt: 'آهنگ جملات (افتان و خیزان) زیر را مشخص کنید.',
    score: '۲',
    sentencesText:
      '1. Is your brother hard-working? (………)\n2. Where is he travelling? (………)\n3. Are they checking the passports? (………)\n4. What is your friend like? (………)',
    answers: '1) خیزان (Rising ↗)  |  2) افتان (Falling ↘)  |  3) خیزان (Rising ↗)  |  4) افتان (Falling ↘)',
  },
  q12: {
    number: '۱۲',
    prompt: 'متن زیر را با دقت بخوانید و به سوالات پاسخ دهید.',
    score: '۲',
    passage:
      "I'm Yilmaz. I'm from Turkey but I'm living in Japan now. I work in a library on weekdays. I'm a student at a university in Tokyo. It's the capital city. I have some Japanese friends here. They are very kind and polite. We play football on weekends.",
    tfPrompt: 'جملات درست را با T و جملات غلط را با F مشخص کنید.',
    tfItems: [
      { num: 1, statement: 'He is not Japanese.', answer: 'T' },
      { num: 2, statement: 'He works at a university.', answer: 'F' },
    ],
    qaPrompt: 'به سوالات پاسخ کامل دهید.',
    qaItems: [
      {
        num: 3,
        question: 'Is he living in Turkey now?',
        answer: 'No, he is living in Japan now.',
      },
      {
        num: 4,
        question: 'What are his friends like?',
        answer: 'They are very kind and polite.',
      },
    ],
  },
};

export function generateExam2CleanText(data: Exam2Data, includeAnswers = false): string {
  const lines: string[] = [
    data.header.bismillah,
    `${data.header.organization} | ${data.header.grade}`,
    `${data.header.studentNameLabel} ........................  ${data.header.classLabel} ............  ${data.header.pageCountLabel}`,
    '============================================================',
    '',
    `سوال ${data.q1.number}) ${data.q1.prompt} (${data.q1.score} نمره)`,
    ...data.q1.cards.map(
      (c) =>
        `  فلش‌کارت ${c.id} (${c.label}): ${c.options.join(' / ')}${includeAnswers ? `  [پاسخ: ${c.answer}]` : ''}`
    ),
    '',
    `سوال ${data.q2.number}) ${data.q2.prompt} (${data.q2.score} نمره)`,
    ...(data.q2.wordBank.trim() ? [`  کلمات: ${data.q2.wordBank.trim()}`] : []),
    `  Positive (+): ${data.q2.positiveRow.join('  |  ')}`,
    `  Negative (-): ${data.q2.negativeRow.join('  |  ')}`,
    ...(includeAnswers ? [`  [پاسخ]: ${data.q2.answers}`] : []),
    '',
    `سوال ${data.q3.number}) ${data.q3.prompt} (${data.q3.score} نمره)`,
    ...data.q3.items.flatMap((item) => [
      `  ${item.num}. ${item.question}`,
      `     ${includeAnswers ? `[پاسخ: ${item.answer}]` : '..............................................'}`,
    ]),
    '',
    `سوال ${data.q4.number}) ${data.q4.prompt} (${data.q4.score} نمره)`,
    ...data.q4.items.map(
      (item) =>
        `  ${item.letter}) ${item.words.join(' – ')}${includeAnswers ? `  [پاسخ: ${item.answer}]` : ''}`
    ),
    '',
    `سوال ${data.q5.number}) ${data.q5.prompt} (${data.q5.score} نمره)`,
    ...data.q5.items.map(
      (item) =>
        `  ${item.letter}) ${item.text}${includeAnswers ? `  [پاسخ: ${item.answer}]` : ''}`
    ),
    '',
    '------------------------ صفحه دوم ------------------------',
    '',
    `سوال ${data.q6.number}) ${data.q6.prompt} (${data.q6.score} نمره)`,
    ...(data.q6.wordBank.trim() ? [`  کلمات داده شده: ${data.q6.wordBank.trim()}`] : []),
    ...data.q6.items.map(
      (item) =>
        `  ${item.num}. ${item.text}${includeAnswers ? `  [پاسخ: ${item.answer}]` : ''}`
    ),
    '',
    `سوال ${data.q7.number}) ${data.q7.prompt} (${data.q7.score} نمره)`,
    ...data.q7.items.map(
      (item) =>
        `  ${item.num}. ${item.word} ≠ ……………………${includeAnswers ? `  [پاسخ: ${item.answer}]` : ''}`
    ),
    '',
    `سوال ${data.q8.number}) ${data.q8.prompt} (${data.q8.score} نمره)`,
    ...data.q8.items.flatMap((item) => [
      `  ${item.num}) ${item.question}`,
      `     ${item.options.map((o) => `${o.label}) ${o.text}`).join('    ')}${includeAnswers ? `  [پاسخ: ${item.answer}]` : ''}`,
    ]),
    '',
    `سوال ${data.q9.number}) ${data.q9.prompt} (${data.q9.score} نمره)`,
    ...data.q9.items.flatMap((item) => [
      `  ${item.num}) ${item.scrambled}`,
      `     ${includeAnswers ? `[پاسخ: ${item.answer}]` : '…………………………………………………………………………………….'}`,
    ]),
    '',
    `سوال ${data.q10.number}) ${data.q10.prompt} (${data.q10.score} نمره)`,
    ...data.q10.items.map(
      (item) =>
        `  ${item.num}. ${item.before} ……....… ${item.after}${includeAnswers ? `  [پاسخ: ${item.answer}]` : ''}`
    ),
    '',
    '------------------------ صفحه سوم ------------------------',
    '',
    `سوال ${data.q11.number}) ${data.q11.prompt} (${data.q11.score} نمره)`,
    ...data.q11.sentencesText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => `  ${l}`),
    ...(includeAnswers ? [`  [پاسخ]: ${data.q11.answers}`] : []),
    '',
    `سوال ${data.q12.number}) ${data.q12.prompt} (${data.q12.score} نمره)`,
    `  ${data.q12.passage}`,
    `  ${data.q12.tfPrompt}`,
    ...data.q12.tfItems.map(
      (item) =>
        `    ${item.num}) ${item.statement}${includeAnswers ? `  [${item.answer}]` : ''}`
    ),
    `  ${data.q12.qaPrompt}`,
    ...data.q12.qaItems.flatMap((item) => [
      `    ${item.num}) ${item.question}`,
      `       ${includeAnswers ? `[پاسخ: ${item.answer}]` : '……………………………………………………………….. .'}`,
    ]),
  ];

  return lines.join('\n');
}
