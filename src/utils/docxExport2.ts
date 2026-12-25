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
import { Exam2Data } from '../data/exam2Data';
import { svgToPngBytes } from '../components/ExamIllustrations';
import { Exam2SvgId, getExam2SvgString } from '../components/Exam2Illustrations';

const BORDER_THIN = {
  style: BorderStyle.SINGLE,
  size: 6,
  color: '334155',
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

function makePageTitleRow(title: string) {
  return new TableRow({
    children: [
      new TableCell({
        columnSpan: 2,
        shading: { fill: 'F8FAFC', type: ShadingType.CLEAR, color: 'auto' },
        margins: { top: 60, bottom: 60, left: 80, right: 80 },
        children: [
          faPara([faRun(title, { bold: true, size: 21 })], {
            alignment: AlignmentType.CENTER,
            spacingAfter: 10,
          }),
        ],
      }),
    ],
  });
}

export async function downloadExam2Docx(data: Exam2Data, includeAnswers = false): Promise<void> {
  const [packPng, upsetPng, passportPng, funnyPng, trainPng, kindPng] = await Promise.all([
    svgToPngBytes(getExam2SvgString('q1_pack'), 160, 110),
    svgToPngBytes(getExam2SvgString('q1_upset'), 160, 110),
    svgToPngBytes(getExam2SvgString('q1_passport'), 160, 110),
    svgToPngBytes(getExam2SvgString('q1_funny'), 160, 110),
    svgToPngBytes(getExam2SvgString('q3_train'), 220, 110),
    svgToPngBytes(getExam2SvgString('q3_kind'), 220, 110),
  ]);

  const imagesMap: Record<Exam2SvgId, Uint8Array> = {
    q1_pack: packPng,
    q1_upset: upsetPng,
    q1_passport: passportPng,
    q1_funny: funnyPng,
    q3_train: trainPng,
    q3_kind: kindPng,
  };

  // Header Table (RTL)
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
              faPara([faRun('نوبت: اول', { bold: true, size: 20 })], { spacingAfter: 20 }),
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

  // Q1 Flashcard table with embedded PNG illustrations
  const q1Table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        children: data.q1.cards.map(
          (card) =>
            new TableCell({
              width: { size: 25, type: WidthType.PERCENTAGE },
              margins: { top: 80, bottom: 80, left: 60, right: 60 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 20, after: 60 },
                  children: [
                    new ImageRun({
                      type: 'png',
                      data: imagesMap[card.svgId],
                      transformation: { width: 96, height: 66 },
                    }),
                  ],
                }),
                ...card.options.map((opt) =>
                  enPara([enRun(opt, { bold: true, size: 19 })], {
                    alignment: AlignmentType.CENTER,
                    spacingBefore: 10,
                    spacingAfter: 15,
                  })
                ),
              ],
            })
        ),
      }),
    ],
  });

  // Q2 Personality Table
  const q2Table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 20, type: WidthType.PERCENTAGE },
            shading: { fill: 'F1F5F9', type: ShadingType.CLEAR, color: 'auto' },
            margins: { top: 60, bottom: 60, left: 60, right: 60 },
            children: [enPara([enRun('Positive (+)', { bold: true, size: 20 })], { alignment: AlignmentType.CENTER })],
          }),
          ...data.q2.positiveRow.map(
            (cell) =>
              new TableCell({
                width: { size: 20, type: WidthType.PERCENTAGE },
                margins: { top: 60, bottom: 60, left: 60, right: 60 },
                children: [enPara([enRun(cell, { size: 20 })], { alignment: AlignmentType.CENTER })],
              })
          ),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            width: { size: 20, type: WidthType.PERCENTAGE },
            shading: { fill: 'F1F5F9', type: ShadingType.CLEAR, color: 'auto' },
            margins: { top: 60, bottom: 60, left: 60, right: 60 },
            children: [enPara([enRun('Negative (-)', { bold: true, size: 20 })], { alignment: AlignmentType.CENTER })],
          }),
          ...data.q2.negativeRow.map(
            (cell) =>
              new TableCell({
                width: { size: 20, type: WidthType.PERCENTAGE },
                margins: { top: 60, bottom: 60, left: 60, right: 60 },
                children: [enPara([enRun(cell, { size: 20 })], { alignment: AlignmentType.CENTER })],
              })
          ),
        ],
      }),
    ],
  });

  // Q3 Image Questions Table with embedded PNG illustrations
  const q3Table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        children: data.q3.items.map(
          (item) =>
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              margins: { top: 80, bottom: 80, left: 100, right: 100 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 20, after: 60 },
                  children: [
                    new ImageRun({
                      type: 'png',
                      data: imagesMap[item.svgId],
                      transformation: { width: 140, height: 70 },
                    }),
                  ],
                }),
                enPara([enRun(`${item.num}. ${item.question}`, { bold: true, size: 20 })], { spacingAfter: 40 }),
                enPara([enRun('....................................................', { size: 20 })], { spacingAfter: 10 }),
              ],
            })
        ),
      }),
    ],
  });

  // Page 1 Table
  const page1Table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      makeQuestionRow(data.q1.number, [
        faPara([faRun(`${data.q1.prompt} (${data.q1.score})`, { bold: true, size: 21 })], { spacingAfter: 80 }),
        q1Table,
      ]),
      makeQuestionRow(data.q2.number, [
        faPara([faRun(`${data.q2.prompt} (${data.q2.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        ...(data.q2.wordBank.trim()
          ? [
              enPara([enRun(data.q2.wordBank.trim(), { bold: true, size: 20 })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 60,
              }),
            ]
          : []),
        q2Table,
      ]),
      makeQuestionRow(data.q3.number, [
        faPara([faRun(`${data.q3.prompt} (${data.q3.score})`, { bold: true, size: 21 })], { spacingAfter: 80 }),
        q3Table,
      ]),
      makeQuestionRow(data.q4.number, [
        faPara([faRun(`${data.q4.prompt} (${data.q4.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        ...data.q4.items.map((item) =>
          enPara([enRun(`${item.letter}) ${item.words.join(' – ')}`, { bold: true, size: 21 })], {
            spacingBefore: 20,
            spacingAfter: 30,
          })
        ),
      ]),
      makeQuestionRow(data.q5.number, [
        faPara([faRun(`${data.q5.prompt} (${data.q5.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        ...data.q5.items.map((item) =>
          enPara([enRun(`${item.letter}) ${item.text}`, { size: 20 })], {
            spacingBefore: 15,
            spacingAfter: 25,
          })
        ),
      ]),
    ],
  });

  // Page 2 Table
  const page2Table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      makePageTitleRow(data.header.page2Title),
      makeQuestionRow(data.q6.number, [
        faPara([faRun(`${data.q6.prompt} (${data.q6.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        ...(data.q6.wordBank.trim()
          ? [
              enPara([enRun(data.q6.wordBank.trim(), { bold: true, size: 20 })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 60,
              }),
            ]
          : []),
        ...data.q6.items.map((item) =>
          enPara([enRun(`${item.num}. ${item.text}`, { size: 20 })], {
            spacingBefore: 15,
            spacingAfter: 25,
          })
        ),
      ]),
      makeQuestionRow(data.q7.number, [
        faPara([faRun(`${data.q7.prompt} (${data.q7.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        enPara(
          [
            enRun(
              data.q7.items.map((item) => `${item.num}. ${item.word}  ≠  ……………………`).join('          '),
              { bold: true, size: 21 }
            ),
          ],
          { spacingAfter: 20 }
        ),
      ]),
      makeQuestionRow(data.q8.number, [
        faPara([faRun(`${data.q8.prompt} (${data.q8.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        ...data.q8.items.flatMap((item) => [
          enPara([enRun(`${item.num}) ${item.question}`, { bold: true, size: 20 })], {
            spacingBefore: 30,
            spacingAfter: 10,
          }),
          enPara(
            [enRun(item.options.map((o) => `${o.label}) ${o.text}`).join('      '), { size: 20 })],
            { spacingBefore: 0, spacingAfter: 35 }
          ),
        ]),
      ]),
      makeQuestionRow(data.q9.number, [
        faPara([faRun(`${data.q9.prompt} (${data.q9.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        ...data.q9.items.flatMap((item) => [
          enPara([enRun(`${item.num}) ${item.scrambled}`, { bold: true, size: 20 })], {
            spacingBefore: 25,
            spacingAfter: 20,
          }),
          enPara(
            [enRun('……………………………………………………………………………………………………….', { size: 20 })],
            { spacingBefore: 0, spacingAfter: 40 }
          ),
        ]),
      ]),
      makeQuestionRow(data.q10.number, [
        faPara([faRun(`${data.q10.prompt} (${data.q10.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        enPara(
          [
            enRun(
              `1. ${data.q10.items[0].before} ……....… ${data.q10.items[0].after}          2. ${data.q10.items[1].before} ……....… ${data.q10.items[1].after}`,
              { size: 20 }
            ),
          ],
          { spacingAfter: 30 }
        ),
        enPara(
          [
            enRun(
              `3. ${data.q10.items[2].before} ……....… ${data.q10.items[2].after}          4. ${data.q10.items[3].before} ……....… ${data.q10.items[3].after}`,
              { size: 20 }
            ),
          ],
          { spacingAfter: 20 }
        ),
      ]),
    ],
  });

  // Page 3 Table
  const q11Sentences = data.q11.sentencesText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const page3Table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      makePageTitleRow(data.header.page3Title),
      makeQuestionRow(data.q11.number, [
        faPara([faRun(`${data.q11.prompt} (${data.q11.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        ...q11Sentences.map((s) => enPara([enRun(s, { size: 21 })], { spacingAfter: 40 })),
      ]),
      makeQuestionRow(data.q12.number, [
        faPara([faRun(`${data.q12.prompt} (${data.q12.score})`, { bold: true, size: 21 })], { spacingAfter: 60 }),
        enPara([enRun(data.q12.passage, { size: 20 })], { spacingAfter: 80 }),
        faPara([faRun(data.q12.tfPrompt, { bold: true, size: 20 })], { spacingAfter: 40 }),
        ...data.q12.tfItems.map((item) =>
          enPara([enRun(`${item.num}) ${item.statement}   ( …… )`, { size: 20 })], { spacingAfter: 25 })
        ),
        faPara([faRun(data.q12.qaPrompt, { bold: true, size: 20 })], { spacingBefore: 40, spacingAfter: 40 }),
        ...data.q12.qaItems.flatMap((item) => [
          enPara([enRun(`${item.num}) ${item.question}`, { bold: true, size: 20 })], { spacingAfter: 20 }),
          enPara([enRun('…………………………………………………………………………………… .', { size: 20 })], {
            spacingAfter: 40,
          }),
        ]),
      ]),
    ],
  });

  const children: (Paragraph | Table)[] = [
    headerTable,
    new Paragraph({ spacing: { before: 80, after: 80 }, children: [] }),
    page1Table,
    new Paragraph({ children: [new PageBreak()] }),
    page2Table,
    new Paragraph({ children: [new PageBreak()] }),
    page3Table,
  ];

  if (includeAnswers) {
    children.push(
      new Paragraph({ children: [new PageBreak()] }),
      faPara([faRun('پاسخ‌نامه پیشنهادی آزمون زبان انگلیسی پایه نهم', { bold: true, size: 26 })], {
        alignment: AlignmentType.CENTER,
        spacingAfter: 120,
      }),
      faPara([
        faRun('سوال ۱: ', { bold: true }),
        enRun(data.q1.cards.map((c) => `${c.id}) ${c.answer}`).join('   |   ')),
      ]),
      faPara([faRun('سوال ۲: ', { bold: true }), enRun(data.q2.answers)]),
      faPara([
        faRun('سوال ۳: ', { bold: true }),
        enRun(data.q3.items.map((i) => `${i.num}) ${i.answer}`).join('   |   ')),
      ]),
      faPara([
        faRun('سوال ۴: ', { bold: true }),
        enRun(data.q4.items.map((item) => `${item.letter}) ${item.answer}`).join('   |   ')),
      ]),
      faPara([
        faRun('سوال ۵: ', { bold: true }),
        enRun(data.q5.items.map((item) => `${item.letter}) ${item.answer}`).join('   |   ')),
      ]),
      faPara([
        faRun('سوال ۶: ', { bold: true }),
        enRun(data.q6.items.map((item) => `${item.num}) ${item.answer}`).join('   |   ')),
      ]),
      faPara([
        faRun('سوال ۷: ', { bold: true }),
        enRun(data.q7.items.map((item) => `${item.num}) ${item.answer}`).join('   |   ')),
      ]),
      faPara([
        faRun('سوال ۸: ', { bold: true }),
        enRun(data.q8.items.map((item) => `${item.num}) ${item.answer}`).join('   |   ')),
      ]),
      faPara([
        faRun('سوال ۹: ', { bold: true }),
        enRun(data.q9.items.map((item) => `${item.num}) ${item.answer}`).join('   |   ')),
      ]),
      faPara([
        faRun('سوال ۱۰: ', { bold: true }),
        enRun(data.q10.items.map((item) => `${item.num}) ${item.answer}`).join('   |   ')),
      ]),
      faPara([faRun('سوال ۱۱: ', { bold: true }), faRun(data.q11.answers)]),
      faPara([
        faRun('سوال ۱۲: ', { bold: true }),
        enRun(
          [
            ...data.q12.tfItems.map((i) => `${i.num}) ${i.answer}`),
            ...data.q12.qaItems.map((i) => `${i.num}) ${i.answer}`),
          ].join('   |   ')
        ),
      ])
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
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = includeAnswers
    ? 'azmoon-english-9-with-answers.docx'
    : 'azmoon-english-9.docx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
