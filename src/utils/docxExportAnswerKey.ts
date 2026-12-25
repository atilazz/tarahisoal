import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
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
import {
  AnswerKeyConfig,
  ExamHeaderConfig,
  ExamQuestion,
  resolveEnglishFont,
  resolvePersianFont,
} from '../types/examBuilder';
import {
  computeTotalScore,
  isPrimarilyEnglish,
  splitMixedSegments,
  toPersianDigits,
} from './mixedTextHelpers';
import {
  getOptionLetter,
  getOptionLetters,
  getQuestionSnippet,
  resolveEffectiveAnswerKind,
} from './answerKeyHelpers';
import { buildExamHeaderTableForDocx } from './docxExportStandard';

const BORDER_BLACK = { style: BorderStyle.SINGLE, size: 6, color: '000000' };
const BORDER_SOFT = { style: BorderStyle.SINGLE, size: 4, color: '64748B' };
const TABLE_BORDERS = {
  top: BORDER_BLACK,
  bottom: BORDER_BLACK,
  left: BORDER_BLACK,
  right: BORDER_BLACK,
  insideHorizontal: BORDER_BLACK,
  insideVertical: BORDER_BLACK,
};

// Usable A4 width with 10mm margins = 10772 twips
const PAGE_WIDTH_TWIPS = 10772;

export async function downloadAnswerKeyDocx(
  header: ExamHeaderConfig,
  questions: ExamQuestion[],
  config: AnswerKeyConfig,
  fileBaseName = 'کلید-سوالات'
): Promise<void> {
  const faFontName = resolvePersianFont(header.persianFont).name;
  const enFontName = resolveEnglishFont(header.englishFont).name;

  const faFont = {
    ascii: faFontName,
    hAnsi: faFontName,
    cs: faFontName,
    eastAsia: faFontName,
    hint: 'cs' as const,
  };
  const enFont = {
    ascii: enFontName,
    hAnsi: enFontName,
    cs: enFontName,
    eastAsia: enFontName,
    hint: 'default' as const,
  };

  const faSize = config.compactMode ? 22 : 24;
  const enSize = config.compactMode ? 19 : 21;
  const cellPadY = config.compactMode ? 55 : 85;
  const cellPadX = 95;

  const faRun = (
    text: string,
    opts?: { bold?: boolean; size?: number; color?: string; rightToLeft?: boolean }
  ) =>
    new TextRun({
      text,
      bold: opts?.bold ?? false,
      size: opts?.size ?? faSize,
      color: opts?.color ?? '000000',
      font: faFont,
      rightToLeft: opts?.rightToLeft ?? true,
    });

  const enRun = (text: string, opts?: { bold?: boolean; size?: number; color?: string }) =>
    new TextRun({
      text,
      bold: opts?.bold ?? false,
      size: opts?.size ?? enSize,
      color: opts?.color ?? '000000',
      font: enFont,
      rightToLeft: false,
    });

  const mixedRuns = (text: string, opts?: { bold?: boolean; color?: string }): TextRun[] => {
    if (!text) return [faRun(' ')];
    if (isPrimarilyEnglish(text)) {
      return [enRun(text, { bold: opts?.bold, color: opts?.color })];
    }
    return splitMixedSegments(text).map((seg) =>
      seg.isEnglish
        ? enRun(seg.text, { bold: opts?.bold ?? true, color: opts?.color })
        : faRun(toPersianDigits(seg.text), { bold: opts?.bold, color: opts?.color })
    );
  };

  const rtlPara = (
    children: TextRun[],
    opts?: {
      align?: (typeof AlignmentType)[keyof typeof AlignmentType];
      before?: number;
      after?: number;
      bidi?: boolean;
    }
  ) =>
    new Paragraph({
      bidirectional: opts?.bidi ?? true,
      alignment: opts?.align ?? AlignmentType.RIGHT,
      spacing: {
        before: opts?.before ?? 20,
        after: opts?.after ?? 20,
        line: config.compactMode ? 270 : 300,
      },
      children,
    });

  const docChildren: (Paragraph | Table)[] = [];
  const totalScore = computeTotalScore(questions);
  const titleText = config.title.trim() || 'کلید سوالات آزمون';

  // Header: Full Official Exam Header, Compact Header, or Minimal Bar
  if (config.includeHeader && (config.headerStyle ?? 'full') === 'full') {
    docChildren.push(buildExamHeaderTableForDocx(header, '۱', '۱', titleText));
    const bannerTable = new Table({
      visuallyRightToLeft: true,
      layout: TableLayoutType.FIXED,
      width: { size: PAGE_WIDTH_TWIPS, type: WidthType.DXA },
      borders: TABLE_BORDERS,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: PAGE_WIDTH_TWIPS, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: 'F1F5F9', color: 'auto' },
              margins: { top: 65, bottom: 65, left: 120, right: 120 },
              children: [
                rtlPara(
                  [
                    faRun(toPersianDigits(titleText), { bold: true, size: 26 }),
                    faRun(
                      `   (${toPersianDigits(questions.length)} سوال · جمع بارم: ${totalScore})`,
                      { size: 20, color: '334155' }
                    ),
                  ],
                  { align: AlignmentType.CENTER, before: 0, after: 0 }
                ),
              ],
            }),
          ],
        }),
      ],
    });
    docChildren.push(bannerTable);
    docChildren.push(rtlPara([faRun('')], { before: 40, after: 40 }));
  } else if (config.includeHeader) {
    const colW = Math.floor(PAGE_WIDTH_TWIPS / 2);
    const hdrTable = new Table({
      visuallyRightToLeft: true,
      layout: TableLayoutType.FIXED,
      width: { size: PAGE_WIDTH_TWIPS, type: WidthType.DXA },
      borders: TABLE_BORDERS,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              columnSpan: 2,
              width: { size: PAGE_WIDTH_TWIPS, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: 'F1F5F9', color: 'auto' },
              margins: { top: 80, bottom: 80, left: 120, right: 120 },
              children: [
                rtlPara([faRun(toPersianDigits(titleText), { bold: true, size: 28 })], {
                  align: AlignmentType.CENTER,
                  before: 0,
                  after: 25,
                }),
                ...(header.schoolAndShift || header.examTitleAndYear
                  ? [
                      rtlPara(
                        [
                          faRun(
                            toPersianDigits(
                              [header.schoolAndShift, header.examTitleAndYear]
                                .filter(Boolean)
                                .join(' — ')
                            ),
                            { size: 21, color: '334155' }
                          ),
                        ],
                        { align: AlignmentType.CENTER, before: 0, after: 0 }
                      ),
                    ]
                  : []),
              ],
            }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({
              width: { size: colW, type: WidthType.DXA },
              margins: { top: 55, bottom: 55, left: 110, right: 110 },
              children: [
                rtlPara([
                  faRun('نام درس: ', { bold: true }),
                  ...mixedRuns(header.courseName || '—'),
                ]),
                rtlPara([
                  faRun('دبیر: ', { bold: true }),
                  faRun(toPersianDigits(header.teacherName || '—')),
                ]),
              ],
            }),
            new TableCell({
              width: { size: PAGE_WIDTH_TWIPS - colW, type: WidthType.DXA },
              margins: { top: 55, bottom: 55, left: 110, right: 110 },
              children: [
                rtlPara([
                  faRun('تاریخ آزمون: ', { bold: true }),
                  faRun(toPersianDigits(header.examDate || '—'), { rightToLeft: false }),
                ]),
                rtlPara([
                  faRun('تعداد سوال / بارم کل: ', { bold: true }),
                  faRun(`${toPersianDigits(questions.length)} سوال (${totalScore} نمره)`),
                ]),
              ],
            }),
          ],
        }),
      ],
    });
    docChildren.push(hdrTable);
    docChildren.push(rtlPara([faRun('')], { before: 40, after: 40 }));
  } else {
    docChildren.push(
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.RIGHT,
        border: { bottom: BORDER_BLACK },
        spacing: { before: 0, after: 110 },
        children: [
          faRun(toPersianDigits(titleText), { bold: true, size: 26 }),
          ...(header.courseName
            ? [faRun(' — ', { size: 22 }), ...mixedRuns(header.courseName, { bold: true })]
            : []),
          faRun(
            `   (${toPersianDigits(questions.length)} سوال · جمع بارم: ${totalScore})`,
            { size: 20, color: '475569' }
          ),
        ],
      })
    );
  }

  const indexed = questions.map((q, idx) => ({
    num: idx + 1,
    q,
    kind: resolveEffectiveAnswerKind(q),
  }));

  const buildMcqSection = (items: typeof indexed) => {
    if (items.length === 0) return;

    docChildren.push(
      rtlPara(
        [
          faRun(
            config.mcqStyle === 'bubble' ? 'پاسخبرگ کلیدی سوالات تستی' : 'کلید سوالات تستی',
            { bold: true, size: 24 }
          ),
        ],
        { before: 60, after: 55 }
      )
    );

    if (config.mcqStyle === 'list') {
      const scoreW = config.showScores ? 900 : 0;
      const numW = 780;
      const keyW = 1000;
      const bodyW = PAGE_WIDTH_TWIPS - numW - keyW - scoreW;

      const rows: TableRow[] = [
        new TableRow({
          tableHeader: true,
          children: [
            new TableCell({
              width: { size: numW, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: 'F1F5F9', color: 'auto' },
              margins: { top: cellPadY, bottom: cellPadY, left: 60, right: 60 },
              children: [rtlPara([faRun('ردیف', { bold: true })], { align: AlignmentType.CENTER })],
            }),
            new TableCell({
              width: { size: keyW, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: 'F1F5F9', color: 'auto' },
              margins: { top: cellPadY, bottom: cellPadY, left: 60, right: 60 },
              children: [rtlPara([faRun('گزینه', { bold: true })], { align: AlignmentType.CENTER })],
            }),
            new TableCell({
              width: { size: bodyW, type: WidthType.DXA },
              shading: { type: ShadingType.CLEAR, fill: 'F1F5F9', color: 'auto' },
              margins: { top: cellPadY, bottom: cellPadY, left: cellPadX, right: cellPadX },
              children: [rtlPara([faRun('متن پاسخ صحیح', { bold: true })])],
            }),
            ...(config.showScores
              ? [
                  new TableCell({
                    width: { size: scoreW, type: WidthType.DXA },
                    shading: { type: ShadingType.CLEAR, fill: 'F1F5F9', color: 'auto' },
                    margins: { top: cellPadY, bottom: cellPadY, left: 60, right: 60 },
                    children: [rtlPara([faRun('بارم', { bold: true })], { align: AlignmentType.CENTER })],
                  }),
                ]
              : []),
          ],
        }),
      ];

      for (const { num, q } of items) {
        const idx = q.answer?.correctOption;
        const hasOpt = typeof idx === 'number' && idx >= 0 && idx <= 3;
        const letter = hasOpt ? getOptionLetter(q.optionStyle, idx) : '—';
        const optText = hasOpt ? (q.options[idx] || '').trim() : '';
        const bodyParas: Paragraph[] = [
          rtlPara(optText ? mixedRuns(optText) : [faRun('—', { color: '64748B' })]),
        ];
        if (q.answer?.answerNote?.trim()) {
          bodyParas.push(
            rtlPara([
              faRun('توضیح: ', { bold: true, size: faSize - 2, color: '334155' }),
              ...mixedRuns(q.answer.answerNote.trim(), { color: '334155' }),
            ])
          );
        }

        rows.push(
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: numW, type: WidthType.DXA },
                verticalAlign: VerticalAlign.CENTER,
                margins: { top: cellPadY, bottom: cellPadY, left: 50, right: 50 },
                children: [
                  rtlPara([faRun(toPersianDigits(num), { bold: true })], {
                    align: AlignmentType.CENTER,
                  }),
                ],
              }),
              new TableCell({
                width: { size: keyW, type: WidthType.DXA },
                verticalAlign: VerticalAlign.CENTER,
                shading: { type: ShadingType.CLEAR, fill: 'F8FAFC', color: 'auto' },
                margins: { top: cellPadY, bottom: cellPadY, left: 50, right: 50 },
                children: [
                  rtlPara([faRun(letter, { bold: true })], { align: AlignmentType.CENTER }),
                ],
              }),
              new TableCell({
                width: { size: bodyW, type: WidthType.DXA },
                verticalAlign: VerticalAlign.CENTER,
                margins: { top: cellPadY, bottom: cellPadY, left: cellPadX, right: cellPadX },
                children: bodyParas,
              }),
              ...(config.showScores
                ? [
                    new TableCell({
                      width: { size: scoreW, type: WidthType.DXA },
                      verticalAlign: VerticalAlign.CENTER,
                      margins: { top: cellPadY, bottom: cellPadY, left: 50, right: 50 },
                      children: [
                        rtlPara([faRun(toPersianDigits(q.score || '—'), { bold: true })], {
                          align: AlignmentType.CENTER,
                        }),
                      ],
                    }),
                  ]
                : []),
            ],
          })
        );
      }

      docChildren.push(
        new Table({
          visuallyRightToLeft: true,
          layout: TableLayoutType.FIXED,
          width: { size: PAGE_WIDTH_TWIPS, type: WidthType.DXA },
          borders: TABLE_BORDERS,
          rows,
        })
      );
      return;
    }

    // Compact 'grid' or 'bubble'
    const cols = config.mcqStyle === 'bubble' ? Math.min(config.mcqColumns, 3) : config.mcqColumns;
    const cellW = Math.floor(PAGE_WIDTH_TWIPS / cols);
    const rows: TableRow[] = [];

    for (let i = 0; i < items.length; i += cols) {
      const chunk = items.slice(i, i + cols);
      const cells: TableCell[] = chunk.map(({ num, q }) => {
        const idx = q.answer?.correctOption;
        const hasOpt = typeof idx === 'number' && idx >= 0 && idx <= 3;

        if (config.mcqStyle === 'bubble') {
          const letters = getOptionLetters(q.optionStyle);
          const runs: TextRun[] = [faRun(`${toPersianDigits(num)})  `, { bold: true })];
          letters.forEach((ltr, bi) => {
            const active = hasOpt && idx === bi;
            runs.push(
              faRun(active ? `[● ${ltr}]` : `( ${ltr} )`, {
                bold: active,
                color: active ? '000000' : '64748B',
                size: faSize - 1,
              })
            );
            if (bi < 3) runs.push(faRun('  ', { size: faSize - 2 }));
          });
          if (config.showScores && q.score) {
            runs.push(faRun(`  (${toPersianDigits(q.score)} ن)`, { bold: true, size: faSize - 4, color: '475569' }));
          }
          return new TableCell({
            width: { size: cellW, type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: cellPadY, bottom: cellPadY, left: 70, right: 70 },
            children: [rtlPara(runs, { align: AlignmentType.CENTER })],
          });
        }

        const letter = hasOpt ? getOptionLetter(q.optionStyle, idx) : '—';
        const optText =
          hasOpt && config.showMcqOptionText && q.options[idx]?.trim()
            ? q.options[idx].trim()
            : '';
        const runs: TextRun[] = [
          faRun(`${toPersianDigits(num)}`, { bold: true }),
          faRun('  |  ', { color: '94A3B8' }),
          faRun(letter, { bold: true, size: faSize + 1 }),
        ];
        if (optText) {
          runs.push(faRun(' — ', { color: '64748B' }));
          runs.push(...mixedRuns(optText));
        }
        if (config.showScores && q.score) {
          runs.push(faRun(`  (${toPersianDigits(q.score)} ن)`, { bold: true, size: faSize - 4, color: '475569' }));
        }

        return new TableCell({
          width: { size: cellW, type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: { top: cellPadY, bottom: cellPadY, left: 75, right: 75 },
          children: [
            rtlPara(runs, {
              align: optText ? AlignmentType.RIGHT : AlignmentType.CENTER,
            }),
          ],
        });
      });

      while (cells.length < cols) {
        cells.push(
          new TableCell({
            width: { size: cellW, type: WidthType.DXA },
            margins: { top: cellPadY, bottom: cellPadY, left: 75, right: 75 },
            children: [rtlPara([faRun('')])],
          })
        );
      }

      rows.push(new TableRow({ cantSplit: true, children: cells }));
    }

    docChildren.push(
      new Table({
        visuallyRightToLeft: true,
        layout: TableLayoutType.FIXED,
        width: { size: PAGE_WIDTH_TWIPS, type: WidthType.DXA },
        borders: TABLE_BORDERS,
        rows,
      })
    );

    // Optional concise notes for MCQs if any teacher added them
    const notedMcqs = items.filter((it) => it.q.answer?.answerNote?.trim());
    if (notedMcqs.length > 0) {
      docChildren.push(
        rtlPara([faRun('نکات تکمیلی سوالات تستی:', { bold: true, size: faSize - 1 })], {
          before: 65,
          after: 25,
        })
      );
      notedMcqs.forEach(({ num, q }) => {
        docChildren.push(
          rtlPara([
            faRun(`• سوال ${toPersianDigits(num)}: `, { bold: true, size: faSize - 1 }),
            ...mixedRuns(q.answer?.answerNote?.trim() || '', { color: '334155' }),
          ])
        );
      });
    }
  };

  const buildMainAnswerTable = (items: typeof indexed, sectionHeading?: string) => {
    if (items.length === 0) return;

    if (sectionHeading) {
      docChildren.push(
        rtlPara([faRun(sectionHeading, { bold: true, size: 24 })], {
          before: 100,
          after: 55,
        })
      );
    }

    const scoreW = config.showScores ? 900 : 0;
    const numW = 780;
    const bodyW = PAGE_WIDTH_TWIPS - numW - scoreW;

    const rows: TableRow[] = [
      new TableRow({
        tableHeader: true,
        children: [
          new TableCell({
            width: { size: numW, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: 'F1F5F9', color: 'auto' },
            margins: { top: cellPadY, bottom: cellPadY, left: 55, right: 55 },
            children: [rtlPara([faRun('ردیف', { bold: true })], { align: AlignmentType.CENTER })],
          }),
          new TableCell({
            width: { size: bodyW, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: 'F1F5F9', color: 'auto' },
            margins: { top: cellPadY, bottom: cellPadY, left: cellPadX, right: cellPadX },
            children: [rtlPara([faRun('پاسخ صحیح', { bold: true })])],
          }),
          ...(config.showScores
            ? [
                new TableCell({
                  width: { size: scoreW, type: WidthType.DXA },
                  shading: { type: ShadingType.CLEAR, fill: 'F1F5F9', color: 'auto' },
                  margins: { top: cellPadY, bottom: cellPadY, left: 55, right: 55 },
                  children: [rtlPara([faRun('بارم', { bold: true })], { align: AlignmentType.CENTER })],
                }),
              ]
            : []),
        ],
      }),
    ];

    for (const { num, q, kind } of items) {
      const cellParas: Paragraph[] = [];

      if (config.showQuestionSnippet) {
        cellParas.push(
          rtlPara([faRun(toPersianDigits(getQuestionSnippet(q, 85)), { size: faSize - 3, color: '475569' })], {
            before: 0,
            after: 25,
          })
        );
      }

      if (kind === 'mcq') {
        const idx = q.answer?.correctOption;
        const hasOpt = typeof idx === 'number' && idx >= 0 && idx <= 3;
        const letter = hasOpt ? getOptionLetter(q.optionStyle, idx) : '—';
        const optText =
          hasOpt && config.showMcqOptionText && q.options[idx]?.trim()
            ? q.options[idx].trim()
            : '';
        const runs: TextRun[] = [
          faRun(`گزینه «${letter}»`, { bold: true }),
          ...(optText ? [faRun(' — '), ...mixedRuns(optText)] : []),
        ];
        cellParas.push(rtlPara(runs));
      } else if (kind === 'blanks') {
        const blanks = (q.answer?.blankAnswers ?? []).map((b) => b.trim());
        if (blanks.filter(Boolean).length === 0) {
          cellParas.push(rtlPara([faRun('پاسخ جای خالی ثبت نشده', { color: '64748B' })]));
        } else if (blanks.length === 1) {
          cellParas.push(rtlPara(mixedRuns(blanks[0], { bold: true })));
        } else {
          const runs: TextRun[] = [];
          blanks.forEach((val, bi) => {
            if (bi > 0) runs.push(faRun('    |    ', { color: '94A3B8' }));
            runs.push(faRun(`جای خالی ${toPersianDigits(bi + 1)}: `, { bold: true }));
            runs.push(...mixedRuns(val || '—'));
          });
          cellParas.push(rtlPara(runs));
        }
      } else {
        const text = (q.answer?.answerText ?? '').trim();
        if (!text) {
          cellParas.push(rtlPara([faRun('پاسخ تشریحی ثبت نشده', { color: '64748B' })]));
        } else {
          text.split('\n').forEach((line) => {
            cellParas.push(rtlPara(mixedRuns(line)));
          });
        }
      }

      if (q.answer?.answerNote?.trim()) {
        cellParas.push(
          rtlPara([
            faRun('نکته: ', { bold: true, size: faSize - 2, color: '334155' }),
            ...mixedRuns(q.answer.answerNote.trim(), { color: '334155' }),
          ])
        );
      }

      rows.push(
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: numW, type: WidthType.DXA },
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: cellPadY, bottom: cellPadY, left: 50, right: 50 },
              children: [
                rtlPara([faRun(toPersianDigits(num), { bold: true })], {
                  align: AlignmentType.CENTER,
                }),
              ],
            }),
            new TableCell({
              width: { size: bodyW, type: WidthType.DXA },
              verticalAlign: VerticalAlign.CENTER,
              margins: { top: cellPadY, bottom: cellPadY, left: cellPadX, right: cellPadX },
              children: cellParas,
            }),
            ...(config.showScores
              ? [
                  new TableCell({
                    width: { size: scoreW, type: WidthType.DXA },
                    verticalAlign: VerticalAlign.CENTER,
                    margins: { top: cellPadY, bottom: cellPadY, left: 50, right: 50 },
                    children: [
                      rtlPara([faRun(toPersianDigits(q.score || '—'), { bold: true })], {
                        align: AlignmentType.CENTER,
                      }),
                    ],
                  }),
                ]
              : []),
          ],
        })
      );
    }

    docChildren.push(
      new Table({
        visuallyRightToLeft: true,
        layout: TableLayoutType.FIXED,
        width: { size: PAGE_WIDTH_TWIPS, type: WidthType.DXA },
        borders: {
          top: BORDER_BLACK,
          bottom: BORDER_BLACK,
          left: BORDER_BLACK,
          right: BORDER_BLACK,
          insideHorizontal: BORDER_SOFT,
          insideVertical: BORDER_BLACK,
        },
        rows,
      })
    );
  };

  if (config.groupByType) {
    const mcqs = indexed.filter((item) => item.kind === 'mcq');
    const others = indexed.filter((item) => item.kind !== 'mcq');
    buildMcqSection(mcqs);
    if (others.length > 0) {
      buildMainAnswerTable(others, 'پاسخ سوالات جای خالی و تشریحی');
    }
  } else {
    buildMainAnswerTable(indexed);
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4
            margin: { top: 567, bottom: 567, left: 567, right: 567 }, // 10mm
          },
        },
        children: docChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeBase = fileBaseName.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'answer-key';
  a.href = url;
  a.download = `${safeBase}-کلید-سوالات.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
