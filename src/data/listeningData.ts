export interface ListeningData {
  title: string;
  q1: {
    originalNum: string;
    prompt: string;
    score: string;
    people: string[];
    traits: string[];
  };
  q2: {
    originalNum: string;
    prompt: string;
    score: string;
    statements: string[];
  };
  q3: {
    originalNum: string;
    prompt: string;
    score: string;
    questions: string[];
  };
  q4: {
    originalNum: string;
    prompt: string;
    score: string;
    headers: [string, string];
    rowValues: [string, string];
  };
}

export const INITIAL_LISTENING_DATA: ListeningData = {
  title: 'Listening',
  q1: {
    originalNum: '1',
    prompt: 'ویژگی مناسب هر فرد را پیدا کنید.',
    score: '1/25',
    people: [
      '1- My brother (     )',
      '2- Mr. Hayati (     )',
      '3- Katayoon (     )',
      '4- My father (     )',
      '5- Mrs. Sedaghat (     )',
    ],
    traits: [
      'a. selfish',
      'b. hard-working',
      'c. kind',
      'd. careless',
      'e. serious',
    ],
  },
  q2: {
    originalNum: '2',
    prompt:
      'میترا در حال معرفی معلم خود می‌باشد. با توجه به حرف‌های او در مقابل جمله درست True و در مقابل جمله نادرست False بگذارید.',
    score: '1',
    statements: [
      'a. Mrs. Rahimi is her math teacher. (     )',
      "b. Math teacher isn't impatient. (     )",
      'c. Her teacher is hard-working. (     )',
      "d. Mitra's teacher is a little kind. (     )",
    ],
  },
  q3: {
    originalNum: '3',
    prompt: 'به فایل صوتی گوش کنید و به سوالات زیر پاسخ کامل دهید.',
    score: '2',
    questions: [
      '1- How do you like it in Iran? .................................................................................',
      '2- What are Iranians like? .....................................................................................',
    ],
  },
  q4: {
    originalNum: '4',
    prompt: 'به مکالمه گوش کنید و جاهای خالی جدول زیر را با کلمات مناسب کامل کنید.',
    score: '0/75',
    headers: ['Name', 'personality'],
    rowValues: [
      '.......................',
      'Great, ........................... , ...........................',
    ],
  },
};

export function generateListeningCleanText(
  data: ListeningData,
  includeQ2 = false,
  renumberSequentially = false
): string {
  const n1 = '1';
  const n2 = '2';
  const n3 = includeQ2 ? '3' : renumberSequentially ? '2' : '3';
  const n4 = includeQ2 ? '4' : renumberSequentially ? '3' : '4';

  const lines: string[] = [
    data.title,
    '============================================================',
    '',
    `${n1}- ${data.q1.prompt} (${data.q1.score})`,
    ...data.q1.people.map((person, idx) => `  ${person}          ${data.q1.traits[idx]}`),
    '',
  ];

  if (includeQ2) {
    lines.push(
      `${n2}- ${data.q2.prompt} (${data.q2.score})`,
      ...data.q2.statements.map((s) => `  ${s}`),
      ''
    );
  }

  lines.push(
    `${n3}- ${data.q3.prompt} (${data.q3.score})`,
    ...data.q3.questions.map((q) => `  ${q}`),
    '',
    `${n4}- ${data.q4.prompt} (${data.q4.score})`,
    `  | ${data.q4.headers[0]} | ${data.q4.headers[1]} |`,
    `  | ${data.q4.rowValues[0]} | ${data.q4.rowValues[1]} |`
  );

  return lines.join('\n');
}
