import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import { ExamData } from '../data/examData';
import {
  getDayNightDiagramSvgString,
  getFlashcardSvgString,
  svgToPngBytes,
} from '../components/ExamIllustrations';

const BORDER_THIN = {
  style: BorderStyle.SINGLE,
  size: 6,
  color: '334155',
};

const BORDER_NONE = {
  style: BorderStyle.NONE,
  size: 0,
  color: 'FFFFFF',
};

const TABLE_BORDERS = {
  top: BORDER_THIN,
  bottom: BORDER_THIN,
  left: BORDER_THIN,
  right: BORDER_THIN,
  insideHorizontal: BORDER_THIN,
  insideVertical: BORDER_THIN,
};

function faRun(text: string, opts?: { bold?: boolean; size?: number; color?: string }) {
  return new TextRun({
    text,
    bold: opts?.bold ?? false,
    size: opts?.size ?? 22,
    color: opts?.color ?? '0F172A',
    font: 'Tahoma',
    rightToLeft: true,
  });
}

function enRun(text: string, opts?: { bold?: boolean; size?: number; color?: string }) {
  return new TextRun({
    text,
    bold: opts?.bold ?? false,
    size: opts?.size ?? 22,
    color: opts?.color ?? '0F172A',
    font: 'Calibri',
    rightToLeft: false,
  });
}

function faPara(
  children: TextRun[],
  opts?: {
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spacingBefore?: number;
    spacingAfter?: number;
  }
) {
  return new Paragraph({
    bidirectional: true,
    alignment: opts?.alignment ?? AlignmentType.LEFT,
    spacing: {
      before: opts?.spacingBefore ?? 40,
      after: opts?.spacingAfter ?? 60,
      line: 300,
    },
    children,
  });
}

function enPara(
  children: TextRun[],
  opts?: {
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spacingBefore?: number;
    spacingAfter?: number;
  }
) {
  return new Paragraph({
    bidirectional: false,
    alignment: opts?.alignment ?? AlignmentType.LEFT,
    spacing: {
      before: opts?.spacingBefore ?? 40,
      after: opts?.spacingAfter ?? 60,
      line: 300,
    },
    children,
  });
}

function makeQuestionRow(num: string, contentChildren: (Paragraph | Table)[]) {
  return new TableRow({
    cantSplit: true,
    children: [
      new TableCell({
        width: { size: 7, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.TOP,
        margins: { top: 100, bottom: 100, left: 80, right: 80 },
        children: [
          faPara([faRun(num, { bold: true, size: 22 })], {
            alignment: AlignmentType.CENTER,
            spacingBefore: 20,
            spacingAfter: 20,
          }),
        ],
      }),
      new TableCell({
        width: { size: 93, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.TOP,
        margins: { top: 100, bottom: 120, left: 140, right: 140 },
        children: contentChildren,
      }),
    ],
  });
}

export async function downloadExamDocx(data: ExamData, includeAnswers = false): Promise<void> {
  const [iranPng, shoppingPng, relativesPng, studyPng, dayNightPng] = await Promise.all([
    svgToPngBytes(getFlashcardSvgString('iran'), 140, 100),
    svgToPngBytes(getFlashcardSvgString('shopping'), 140, 100),
    svgToPngBytes(getFlashcardSvgString('relatives'), 140, 100),
    svgToPngBytes(getFlashcardSvgString('study'), 140, 100),
    svgToPngBytes(getDayNightDiagramSvgString(), 300, 220),
  ]);

  const cardImages: Record<string, Uint8Array> = {
    iran: iranPng,
    shopping: shoppingPng,
    relatives: relativesPng,
    study: studyPng,
  };

  // Header table (RTL)
  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 34, type: WidthType.PERCENTAGE },
            margins: { top: 100, bottom: 100, left: 120, right: 120 },
            children: [
              faPara([faRun(data.header.subject, { bold: true, size: 20 })], { spacingAfter: 40 }),
              faPara([faRun(data.header.grade, { bold: true, size: 20 })], { spacingAfter: 40 }),
              faPara([faRun(data.header.term, { bold: true, size: 20 })], { spacingAfter: 20 }),
            ],
          }),
          new TableCell({
            width: { size: 33, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 100, bottom: 100, left: 120, right: 120 },
            children: [
              faPara([faRun(data.header.bismillah, { bold: true, size: 22 })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 80,
              }),
              faPara([faRun(data.header.organization, { bold: true, size: 20 })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 20,
              }),
            ],
          }),
          new TableCell({
            width: { size: 33, type: WidthType.PERCENTAGE },
            margins: { top: 100, bottom: 100, left: 120, right: 120 },
            children: [
              faPara([faRun(`${data.header.studentNameLabel} .....................`, { bold: true, size: 20 })], {
                spacingAfter: 40,
              }),
              faPara([faRun(`${data.header.classLabel} .....................`, { bold: true, size: 20 })], {
                spacingAfter: 40,
              }),
              faPara([faRun(data.header.pageCountLabel, { bold: true, size: 20 })], { spacingAfter: 20 }),
            ],
          }),
        ],
      }),
    ],
  });

  // Q1 Flashcards inner table (LTR visual order matching original exam)
  const q1FlashcardsTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        children: data.q1.cards.map(
          (card) =>
            new TableCell({
              width: { size: 25, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 80, bottom: 80, left: 60, right: 60 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 20, after: 60 },
                  children: [
                    new ImageRun({
                      type: 'png',
                      data: cardImages[card.id],
                      transformation: { width: 96, height: 68 },
                    }),
                  ],
                }),
                enPara([enRun(card.options[0], { bold: true, size: 20 })], {
                  alignment: AlignmentType.CENTER,
                  spacingBefore: 20,
                  spacingAfter: 20,
                }),
                enPara([enRun(card.options[1], { bold: true, size: 20 })], {
                  alignment: AlignmentType.CENTER,
                  spacingBefore: 0,
                  spacingAfter: 20,
                }),
              ],
            })
        ),
      }),
    ],
  });

  // Q2 Nationality table
  const q2Table = new Table({
    width: { size: 96, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        children: data.q2.suffixes.map(
          (suffix) =>
            new TableCell({
              width: { size: 25, type: WidthType.PERCENTAGE },
              shading: { fill: 'F1F5F9', type: ShadingType.CLEAR, color: 'auto' },
              margins: { top: 60, bottom: 60, left: 60, right: 60 },
              children: [
                enPara([enRun(suffix, { bold: true, size: 22 })], {
                  alignment: AlignmentType.CENTER,
                  spacingBefore: 10,
                  spacingAfter: 10,
                }),
              ],
            })
        ),
      }),
      new TableRow({
        children: data.q2.suffixes.map(
          () =>
            new TableCell({
              width: { size: 25, type: WidthType.PERCENTAGE },
              margins: { top: 80, bottom: 80, left: 60, right: 60 },
              children: [
                enPara([enRun('........................', { size: 20 })], {
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 60,
                }),
                enPara([enRun('........................', { size: 20 })], {
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 10,
                }),
              ],
            })
        ),
      }),
    ],
  });

  // Q3 Matching boxes table
  const q3Table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: BORDER_NONE,
      bottom: BORDER_NONE,
      left: BORDER_NONE,
      right: BORDER_NONE,
      insideHorizontal: BORDER_NONE,
      insideVertical: BORDER_NONE,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 48, type: WidthType.PERCENTAGE },
            borders: TABLE_BORDERS,
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: data.q3.data.questions.map((q) =>
              enPara([enRun(`${q.num}. ${q.text}`, { size: 21 })], { spacingBefore: 20, spacingAfter: 30 })
            ),
          }),
          new TableCell({
            width: { size: 4, type: WidthType.PERCENTAGE },
            borders: { top: BORDER_NONE, bottom: BORDER_NONE, left: BORDER_NONE, right: BORDER_NONE },
            children: [new Paragraph({ text: '' })],
          }),
          new TableCell({
            width: { size: 48, type: WidthType.PERCENTAGE },
            borders: TABLE_BORDERS,
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: data.q3.data.answers.map((a) =>
              enPara([enRun(`${a.letter}) ${a.text}`, { size: 21 })], { spacingBefore: 20, spacingAfter: 30 })
            ),
          }),
        ],
      }),
    ],
  });

  // Q5 Translation boxes table
  const q5Table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        children: data.q5.items.map(
          (item) =>
            new TableCell({
              width: { size: 25, type: WidthType.PERCENTAGE },
              margins: { top: 80, bottom: 80, left: 60, right: 60 },
              children:
                item.missingSide === 'english'
                  ? [
                      faPara([faRun(item.persian, { bold: true, size: 20 })], {
                        alignment: AlignmentType.CENTER,
                        spacingAfter: 50,
                      }),
                      enPara([enRun('.....................', { size: 20 })], {
                        alignment: AlignmentType.CENTER,
                        spacingAfter: 10,
                      }),
                    ]
                  : [
                      faPara([faRun('.....................', { size: 20 })], {
                        alignment: AlignmentType.CENTER,
                        spacingAfter: 50,
                      }),
                      enPara([enRun(item.english, { bold: true, size: 20 })], {
                        alignment: AlignmentType.CENTER,
                        spacingAfter: 10,
                      }),
                    ],
            })
        ),
      }),
    ],
  });

  // Page 1 questions table
  const page1Table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      makeQuestionRow(data.q1.number, [
        faPara([faRun(`${data.q1.prompt} (${data.q1.score})`, { bold: true, size: 21 })], { spacingAfter: 80 }),
        q1FlashcardsTable,
      ]),
      makeQuestionRow(data.q2.number, [
        faPara([faRun(`${data.q2.prompt} (${data.q2.score})`, { bold: true, size: 21 })], { spacingAfter: 80 }),
        enPara([enRun(data.q2.countries.join(' / '), { bold: true, size: 21 })], {
          alignment: AlignmentType.CENTER,
          spacingAfter: 80,
        }),
        q2Table,
      ]),
      makeQuestionRow(data.q3.number, [
        faPara([faRun(`${data.q3.prompt} (${data.q3.score})`, { bold: true, size: 21 })], { spacingAfter: 80 }),
        q3Table,
      ]),
      makeQuestionRow(data.q4.number, [
        faPara([faRun(`${data.q4.prompt} (${data.q4.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        ...data.q4.items.map((item) =>
          enPara([enRun(`${item.letter}) ${item.words.join('  –  ')}`, { bold: true, size: 21 })], {
            spacingBefore: 20,
            spacingAfter: 30,
          })
        ),
      ]),
      makeQuestionRow(data.q5.number, [
        faPara([faRun(`${data.q5.prompt} (${data.q5.score})`, { bold: true, size: 21 })], { spacingAfter: 80 }),
        q5Table,
      ]),
      makeQuestionRow(data.q6.number, [
        faPara([faRun(`${data.q6.prompt} (${data.q6.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        faPara(
          [
            enRun(`${data.q6.incompleteWord}   `, { bold: true, size: 22 }),
            faRun(`(${data.q6.meaning})`, { bold: true, size: 21 }),
          ],
          { spacingAfter: 60 }
        ),
        enPara(
          [enRun(data.q6.options.map((o) => `${o.label}) ${o.letters}`).join('        '), { bold: true, size: 21 })],
          { spacingAfter: 20 }
        ),
      ]),
    ],
  });

  // Q8 Personal Info Card Table
  const q8Table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        children: data.q8.fields.map(
          (field) =>
            new TableCell({
              width: { size: 12.5, type: WidthType.PERCENTAGE },
              shading: { fill: 'F1F5F9', type: ShadingType.CLEAR, color: 'auto' },
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: 60, bottom: 60, left: 40, right: 40 },
              children: [
                enPara([enRun(field, { bold: true, size: 18 })], {
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 10,
                }),
              ],
            })
        ),
      }),
      new TableRow({
        children: data.q8.fields.map(
          () =>
            new TableCell({
              width: { size: 12.5, type: WidthType.PERCENTAGE },
              margins: { top: 100, bottom: 100, left: 40, right: 40 },
              children: [
                enPara([enRun('.............', { size: 18 })], {
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 10,
                }),
              ],
            })
        ),
      }),
    ],
  });

  // Q9 Diagram + Blanks Table
  const q9Table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: BORDER_NONE,
      bottom: BORDER_NONE,
      left: BORDER_NONE,
      right: BORDER_NONE,
      insideHorizontal: BORDER_NONE,
      insideVertical: BORDER_NONE,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 55, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new ImageRun({
                    type: 'png',
                    data: dayNightPng,
                    transformation: { width: 210, height: 154 },
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 45, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            children: data.q9.letters.map((letter) =>
              enPara([enRun(`${letter}: ................................`, { bold: true, size: 22 })], {
                spacingBefore: 40,
                spacingAfter: 60,
              })
            ),
          }),
        ],
      }),
    ],
  });

  // Page 2 table
  const page2Table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 2,
            shading: { fill: 'F8FAFC', type: ShadingType.CLEAR, color: 'auto' },
            margins: { top: 60, bottom: 60, left: 80, right: 80 },
            children: [
              faPara([faRun(data.header.secondPageTitle, { bold: true, size: 21 })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 10,
              }),
            ],
          }),
        ],
      }),
      makeQuestionRow(data.q7.number, [
        faPara([faRun(`${data.q7.prompt} (${data.q7.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        ...data.q7.items.map((item) =>
          enPara(
            [
              enRun(`${item.before}   `, { size: 21 }),
              enRun(`(${item.options.join(' – ')})`, { bold: true, size: 21 }),
            ],
            { spacingBefore: 20, spacingAfter: 30 }
          )
        ),
      ]),
      makeQuestionRow(data.q8.number, [
        faPara([faRun(`${data.q8.prompt} (${data.q8.score})`, { bold: true, size: 21 })], { spacingAfter: 80 }),
        q8Table,
      ]),
      makeQuestionRow(data.q9.number, [
        faPara([faRun(`${data.q9.prompt} (${data.q9.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        q9Table,
      ]),
      makeQuestionRow(data.q10.number, [
        faPara([faRun(`${data.q10.prompt} (${data.q10.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        ...data.q10.items.flatMap((item) => [
          enPara([enRun(`${item.num}. ${item.question}`, { bold: true, size: 21 })], {
            spacingBefore: 30,
            spacingAfter: 10,
          }),
          enPara(
            [enRun(item.options.map((o) => `${o.label}) ${o.text}`).join('        '), { size: 20 })],
            { spacingBefore: 0, spacingAfter: 40 }
          ),
        ]),
      ]),
      makeQuestionRow(data.q11.number, [
        faPara([faRun(`${data.q11.prompt} (${data.q11.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        enPara([enRun(data.q11.wordBank.join('  –  '), { bold: true, size: 21 })], {
          alignment: AlignmentType.CENTER,
          spacingAfter: 80,
        }),
        enPara(
          [
            enRun(
              'My name is Jack William. I am originally from ………………. But now I live in England. I go to the office every weekday. In the afternoons I go …………….. . On Thursday evenings I ………….. TV. On Friday morning I …………….. a mountain.',
              { size: 21 }
            ),
          ],
          { spacingAfter: 100 }
        ),
        enPara([enRun(data.header.footerGreeting, { bold: true, size: 24 })], {
          alignment: AlignmentType.LEFT,
          spacingBefore: 60,
          spacingAfter: 20,
        }),
      ]),
    ],
  });

  const sectionsChildren: (Paragraph | Table)[] = [
    headerTable,
    new Paragraph({ spacing: { before: 80, after: 80 }, children: [] }),
    page1Table,
    new Paragraph({ children: [new PageBreak()] }),
    page2Table,
  ];

  if (includeAnswers) {
    sectionsChildren.push(
      new Paragraph({ children: [new PageBreak()] }),
      faPara([faRun('پاسخ‌نامه پیشنهادی آزمون زبان انگلیسی پایه هشتم', { bold: true, size: 26 })], {
        alignment: AlignmentType.CENTER,
        spacingAfter: 120,
      }),
      faPara([
        faRun('سوال ۱: ', { bold: true }),
        enRun(data.q1.cards.map((c, i) => `${i + 1}) ${c.correctOption}`).join('   |   ')),
      ]),
      faPara([
        faRun('سوال ۲: ', { bold: true }),
        enRun(
          data.q2.suffixes.map((s) => `${s}: ${data.q2.answers[s].join(', ')}`).join('   |   ')
        ),
      ]),
      faPara([faRun('سوال ۳: ', { bold: true }), enRun(data.q3.data.answerKey.join('   |   '))]),
      faPara([
        faRun('سوال ۴: ', { bold: true }),
        enRun(data.q4.items.map((item) => `${item.letter}) ${item.answer}`).join('   |   ')),
      ]),
      faPara([
        faRun('سوال ۵: ', { bold: true }),
        faRun(data.q5.items.map((item, i) => `${i + 1}) ${item.answer}`).join('   |   ')),
      ]),
      faPara([faRun('سوال ۶: ', { bold: true }), enRun(data.q6.answer)]),
      faPara([
        faRun('سوال ۷: ', { bold: true }),
        enRun(data.q7.items.map((item, i) => `${i + 1}) ${item.answer}`).join('   |   ')),
      ]),
      faPara([faRun('سوال ۸: ', { bold: true }), faRun('تکمیل بر اساس مشخصات فردی دانش‌آموز')]),
      faPara([
        faRun('سوال ۹: ', { bold: true }),
        enRun(data.q9.letters.map((l) => `${l}: ${data.q9.answers[l]}`).join('   |   ')),
      ]),
      faPara([
        faRun('سوال ۱۰: ', { bold: true }),
        enRun(data.q10.items.map((item) => `${item.num}) ${item.answer}`).join('   |   ')),
      ]),
      faPara([faRun('سوال ۱۱: ', { bold: true }), enRun(data.q11.answers.join('  –  '))])
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 720,
              bottom: 720,
              left: 720,
              right: 720,
            },
          },
        },
        children: sectionsChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = includeAnswers
    ? 'azmoon-english-8-with-answers.docx'
    : 'azmoon-english-8.docx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
