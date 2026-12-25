import {
  AlignmentType,
  BorderStyle,
  Document,
  HeightRule,
  HorizontalPositionRelativeFrom,
  ImageRun,
  LineRuleType,
  Math as DocxMath,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  TextWrappingType,
  UnderlineType,
  VerticalAlign,
  VerticalMergeType,
  VerticalPositionRelativeFrom,
  WidthType,
} from 'docx';
import {
  DEFAULT_ENGLISH_FONT,
  DEFAULT_EXAM_INSTRUCTION,
  DEFAULT_HEADER_NOTICE_TEXT,
  DEFAULT_PERSIAN_FONT,
  ExamHeaderConfig,
  ExamHeaderTemplate,
  ExamQuestion,
  MatchingBlock,
  QuestionImage,
  QuestionTable,
  formatMatchingLabel,
  resolveEnglishFont,
  resolvePersianFont,
} from '../types/examBuilder';
import {
  InlineTableSpec,
  buildTableMergeMap,
  clampSpacingOffset,
  computeTotalScore,
  formatExamDigits,
  getExamDensityMetrics,
  getOptionLabels,
  isDummyHeaderRow,
  isExamPureEnglish,
  isPrimarilyEnglish,
  isTrueFalseStyle,
  normalizeDigitsForSearch,
  parsePromptSpecialLine,
  resolveExamDateDisplay,
  resolveGraderRowMode,
  resolveHeaderRepeatMode,
  resolveOptionLayout,
  resolveQuestionImageLayout,
  resolveQuestionRowLabel,
  splitMixedSegments,
  splitTextWithInlineTables,
  stripInlineCellImages,
  toPersianDigits,
} from './mixedTextHelpers';
import {
  autoWrapBareLatex,
  hasExplicitBoldMarkup,
  hasMathFormula,
  parseRichTextLine,
} from './richTextMath';
import { buildDocxOmmlMath } from './docxMathOmml';
import { prepareImageForDocx } from './imageUploadHelper';
import { paginateExamQuestions } from './examPagination';
import { getModernHeaderMeta, isModernSheetTemplate } from './officialTemplatesHelper';

const BORDER_BLACK = {
  style: BorderStyle.SINGLE,
  size: 6,
  color: '000000',
};

const BORDER_KEY_GREEN = {
  style: BorderStyle.SINGLE,
  size: 6,
  color: '16A34A',
};

const BORDER_KEY_MINT = {
  style: BorderStyle.SINGLE,
  size: 6,
  color: '34D399',
};

const BORDER_NONE = {
  style: BorderStyle.NONE,
  size: 0,
  color: 'auto',
};

const TABLE_BORDERS = {
  top: BORDER_BLACK,
  bottom: BORDER_BLACK,
  left: BORDER_BLACK,
  right: BORDER_BLACK,
  insideHorizontal: BORDER_BLACK,
  insideVertical: BORDER_BLACK,
};

const BORDER_NIL = {
  style: BorderStyle.NIL,
  size: 0,
  color: 'auto',
};

const NO_BORDERS = {
  top: BORDER_NIL,
  bottom: BORDER_NIL,
  left: BORDER_NIL,
  right: BORDER_NIL,
  insideHorizontal: BORDER_NIL,
  insideVertical: BORDER_NIL,
};

const BORDER_DOUBLE = {
  style: BorderStyle.DOUBLE,
  size: 8,
  color: '000000',
};

const BORDER_THICK = {
  style: BorderStyle.SINGLE,
  size: 16,
  color: '111827',
};

const BORDER_DASHED = {
  style: BorderStyle.DASHED,
  size: 6,
  color: '475569',
};

const BORDER_DOTTED = {
  style: BorderStyle.DOTTED,
  size: 4,
  color: '94A3B8',
};

const BORDER_SOFT_GRAY = {
  style: BorderStyle.SINGLE,
  size: 6,
  color: 'CBD5E1',
};

const NO_CELL_BORDERS = {
  top: BORDER_NIL,
  bottom: BORDER_NIL,
  left: BORDER_NIL,
  right: BORDER_NIL,
};

let activePersianFontName: string = DEFAULT_PERSIAN_FONT;
let activeEnglishFontName: string = DEFAULT_ENGLISH_FONT;
let activeUseEnglishDigits = false;
let activeHeaderConfig: ExamHeaderConfig | undefined = undefined;
let activeDensityMetrics = getExamDensityMetrics('normal');
let activeQuestionLineSpacing = 0;
let activeOptionLineSpacing = 0;
let activeCodeLineSpacing = 0;

function calcWordLineVal(baseMultiple: number, extraOffset = 0): number {
  return Math.max(190, Math.round(baseMultiple + extraOffset * 200));
}

function getFaFont() {
  return {
    ascii: activePersianFontName,
    hAnsi: activePersianFontName,
    cs: activePersianFontName,
    eastAsia: activePersianFontName,
    hint: 'cs' as const,
  };
}

function getEnFont() {
  return {
    ascii: activeEnglishFontName,
    hAnsi: activeEnglishFontName,
    cs: activeEnglishFontName,
    eastAsia: activeEnglishFontName,
    hint: 'default' as const,
  };
}

// Usable A4 width with 1.2cm (12mm = 680 twips) left/right margins = 11906 - 2*680 = 10546 twips (18.6 cm)
const USABLE_WIDTH_TWIPS = 10546;
// Unified 11-column grid shared seamlessly by Classic Header (6 cols), 2-Grader Split (4 cols), and Questions Table (5.2% | 89% | 5.8%)
const UNIFIED_COL_WIDTHS = [548, 718, 1370, 317, 1898, 422, 1476, 1161, 737, 1287, 612] as const;
const HEADER_COL_WIDTHS = [1266, 1687, 1898, 1898, 1898, 1899] as const;
const QUESTION_COL_WIDTHS = [548, 9386, 612] as const;
const GRADER_COL_WIDTHS = [2636, 2637, 2637, 2636] as const;
const INNER_BODY_TWIPS = 9216;
const OPT_4_COL_WIDTHS = [2304, 2304, 2304, 2304] as const;
const OPT_2_COL_WIDTHS = [4608, 4608] as const;

function buildTinyTrailingPara(): Paragraph {
  return new Paragraph({
    bidirectional: true,
    spacing: { before: 0, after: 0, line: 2, lineRule: LineRuleType.EXACT },
    children: [new TextRun({ text: '', size: 2 })],
  });
}

function faRun(
  text: string,
  opts?: {
    bold?: boolean;
    underline?: boolean;
    size?: number;
    color?: string;
    rightToLeft?: boolean;
  }
) {
  return new TextRun({
    text,
    bold: opts?.bold ?? false,
    underline: opts?.underline ? { type: UnderlineType.SINGLE } : undefined,
    size: opts?.size ?? 23, // 11.5pt Persian font
    color: opts?.color ?? '000000',
    font: getFaFont(),
    rightToLeft: opts?.rightToLeft ?? true,
  });
}

function enRun(
  text: string,
  opts?: {
    bold?: boolean;
    underline?: boolean;
    size?: number;
    color?: string;
    paraLtr?: boolean;
  }
) {
  let safeText = text;
  if (!opts?.paraLtr && text.trim().length > 0) {
    const trimL = text.trimStart();
    const trimR = text.trimEnd();
    const startsPunct = /^[^A-Za-z0-9\u0600-\u06FF\u200E]/.test(trimL);
    const endsPunct = /[^A-Za-z0-9\u0600-\u06FF\u200E]$/.test(trimR);
    if (startsPunct && !safeText.startsWith('\u200E')) {
      safeText = `\u200E${safeText}`;
    }
    if (endsPunct && !safeText.endsWith('\u200E')) {
      safeText = `${safeText}\u200E`;
    }
  }
  return new TextRun({
    text: safeText,
    bold: opts?.bold ?? false,
    underline: opts?.underline ? { type: UnderlineType.SINGLE } : undefined,
    size: opts?.size ?? 20, // 10pt English/Code font
    color: opts?.color ?? '000000',
    font: getEnFont(),
    rightToLeft: false,
  });
}

function mixedRuns(
  text: string,
  opts?: { bold?: boolean; faSize?: number; enSize?: number }
): TextRun[] {
  const segments = splitMixedSegments(text);
  return segments.map((seg) =>
    seg.isEnglish
      ? enRun(seg.text, { bold: opts?.bold ?? true, size: opts?.enSize ?? 20 })
      : faRun(toPersianDigits(seg.text), {
          bold: opts?.bold ?? false,
          size: opts?.faSize ?? 23,
        })
  );
}

function buildRichParagraphChildren(
  line: string,
  opts?: {
    defaultBold?: boolean;
    forceEnglish?: boolean;
    faSize?: number;
    enSize?: number;
  }
): (TextRun | DocxMath)[] {
  const tokens = parseRichTextLine(line, {
    defaultBold: opts?.defaultBold ?? false,
    forceEnglish: opts?.forceEnglish ?? false,
  });
  if (tokens.length === 0) return [faRun(' ')];

  const out: (TextRun | DocxMath)[] = [];
  for (const tok of tokens) {
    if (tok.type === 'math') {
      out.push(buildDocxOmmlMath(tok.latex));
      continue;
    }
    if (tok.type === 'image') {
      out.push(faRun(' [تصویر] ', { size: opts?.faSize ?? 20 }));
      continue;
    }
    if (tok.isEnglish) {
      out.push(
        enRun(tok.text, {
          bold: tok.bold,
          underline: tok.underline,
          size: opts?.enSize ?? 20,
          paraLtr: opts?.forceEnglish,
        })
      );
    } else {
      out.push(
        faRun(formatExamDigits(tok.text, activeUseEnglishDigits), {
          bold: tok.bold,
          underline: tok.underline,
          size: opts?.faSize ?? 23,
        })
      );
    }
  }
  return out;
}

function faPara(
  children: (TextRun | DocxMath)[],
  opts?: {
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spacingBefore?: number;
    spacingAfter?: number;
    lineMultiple?: number;
    pageBreakBefore?: boolean;
    keepNext?: boolean;
  }
) {
  return new Paragraph({
    bidirectional: true,
    pageBreakBefore: opts?.pageBreakBefore,
    keepNext: opts?.keepNext,
    alignment: opts?.alignment ?? AlignmentType.RIGHT,
    spacing: {
      before: opts?.spacingBefore ?? 0,
      after: opts?.spacingAfter ?? 0,
      line: opts?.lineMultiple ?? calcWordLineVal(activeDensityMetrics.wordLineMultiple, activeQuestionLineSpacing),
      lineRule: LineRuleType.AUTO,
    },
    children,
  });
}

function enPara(
  children: (TextRun | DocxMath)[],
  opts?: {
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spacingBefore?: number;
    spacingAfter?: number;
    lineMultiple?: number;
  }
) {
  return new Paragraph({
    bidirectional: false,
    alignment: opts?.alignment ?? AlignmentType.LEFT,
    spacing: {
      before: opts?.spacingBefore ?? 0,
      after: opts?.spacingAfter ?? 0,
      line: opts?.lineMultiple ?? calcWordLineVal(activeDensityMetrics.wordLineMultiple, activeCodeLineSpacing),
      lineRule: LineRuleType.AUTO,
    },
    children,
  });
}

function wrapLtrLrm(text: string): string {
  return `\u200E${text.replace(/([/\-–])/g, '\u200E$1\u200E')}\u200E`;
}

function buildDateBlock(
  labelPrefix: string,
  rawDate: string,
  opts?: { size?: number; alignment?: (typeof AlignmentType)[keyof typeof AlignmentType]; spacingAfter?: number }
): Paragraph {
  const size = opts?.size ?? 20; // 10pt date font
  const trimmed = rawDate.trim();
  if (!trimmed) {
    return faPara([faRun(labelPrefix, { bold: true, size })], {
      alignment: opts?.alignment ?? AlignmentType.CENTER,
      spacingBefore: 0,
      spacingAfter: opts?.spacingAfter ?? 0,
    });
  }
  return faPara(
    [
      faRun(`${toPersianDigits(labelPrefix.trim())} `, { bold: true, size }),
      faRun(wrapLtrLrm(toPersianDigits(trimmed)), { bold: true, size, rightToLeft: false }),
    ],
    {
      alignment: opts?.alignment ?? AlignmentType.CENTER,
      spacingBefore: 0,
      spacingAfter: opts?.spacingAfter ?? 0,
    }
  );
}

function buildTitleWithYearBlock(rawTitle: string, size = 22): Paragraph {
  const text = toPersianDigits(rawTitle).trim();
  const match = text.match(/^(.*?)([۰-۹]{4}\s*[-–]\s*[۰-۹]{4})(.*)$/);
  if (!match) {
    return faPara([faRun(text, { bold: true, size })], {
      alignment: AlignmentType.CENTER,
      spacingBefore: 0,
      spacingAfter: 0,
    });
  }
  const [, before, yearRange, after] = match;
  const compactYear = yearRange.replace(/\s*([-–])\s*/, '$1');
  const runs: TextRun[] = [];
  if (before.trim()) runs.push(faRun(`${before.trim()} `, { bold: true, size }));
  runs.push(faRun(wrapLtrLrm(compactYear), { bold: true, size, rightToLeft: false }));
  if (after.trim()) runs.push(faRun(` ${after.trim()}`, { bold: true, size }));
  return faPara(runs, {
    alignment: AlignmentType.CENTER,
    spacingBefore: 0,
    spacingAfter: 0,
  });
}

function buildHighschoolHeaderTable(
  header: ExamHeaderConfig,
  pageNumberLabel: string,
  totalPagesLabel: string
): Table {
  const noCellBorder = {
    top: BORDER_NONE,
    bottom: BORDER_NONE,
    left: BORDER_NONE,
    right: BORDER_NONE,
  };
  const shiftVal = header.examShift !== undefined ? header.examShift : 'صبح / عصر';
  const ansVal = header.answerSheetText !== undefined ? header.answerSheetText : 'دارد / ندارد';
  const stampLabel = header.stampText?.trim() || 'مهر دبیرستان';
  const seatLabel = header.seatLabel?.trim() || 'شماره صندلی';
  const gradingDate = (header.gradingDate ?? '').trim();

  const seatBox = new Table({
    width: { size: 1850, type: WidthType.DXA },
    columnWidths: [1850],
    alignment: AlignmentType.CENTER,
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        height: { value: 560, rule: HeightRule.ATLEAST },
        children: [
          new TableCell({
            width: { size: 1850, type: WidthType.DXA },
            margins: { top: 40, bottom: 40, left: 40, right: 40 },
            children: [faPara([faRun('')])],
          }),
        ],
      }),
    ],
  });

  const stampBox = new Table({
    width: { size: 2150, type: WidthType.DXA },
    columnWidths: [2150],
    alignment: AlignmentType.CENTER,
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        height: { value: 780, rule: HeightRule.ATLEAST },
        children: [
          new TableCell({
            width: { size: 2150, type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 45, bottom: 45, left: 50, right: 50 },
            children: stampLabel.split('\n').map((line) =>
              faPara([faRun(toPersianDigits(line), { bold: true, size: 22 })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 10,
              })
            ),
          }),
        ],
      }),
    ],
  });

  const centerTitleBlocks: (Paragraph | Table)[] = [
    faPara([faRun(toPersianDigits(header.provinceOffice), { bold: true, size: 22 })], {
      alignment: AlignmentType.CENTER,
      spacingAfter: 18,
    }),
    faPara([faRun(toPersianDigits(header.districtOffice), { bold: true, size: 22 })], {
      alignment: AlignmentType.CENTER,
      spacingAfter: 18,
    }),
    faPara([faRun(toPersianDigits(header.schoolAndShift), { bold: true, size: 22 })], {
      alignment: AlignmentType.CENTER,
      spacingAfter: 14,
    }),
  ];
  if (header.examTitleAndYear?.trim()) {
    centerTitleBlocks.push(buildTitleWithYearBlock(header.examTitleAndYear, 21));
  }

  const topBandTable = new Table({
    width: { size: 10346, type: WidthType.DXA },
    columnWidths: [2643, 5286, 2643],
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 2643, type: WidthType.DXA },
            borders: noCellBorder,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 20, bottom: 20, left: 30, right: 30 },
            children: [
              faPara([faRun(toPersianDigits(seatLabel), { bold: true, size: 22 })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 35,
              }),
              seatBox,
            ],
          }),
          new TableCell({
            width: { size: 5286, type: WidthType.DXA },
            borders: noCellBorder,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 20, bottom: 20, left: 40, right: 40 },
            children: centerTitleBlocks,
          }),
          new TableCell({
            width: { size: 2643, type: WidthType.DXA },
            borders: noCellBorder,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 20, bottom: 20, left: 30, right: 30 },
            children: [stampBox],
          }),
        ],
      }),
    ],
  });

  const infoRowPad = { top: 24, bottom: 24, left: 30, right: 30 };
  const colW = [3278, 4016, 3278] as const;

  const gradeFieldSubTable = new Table({
    width: { size: 3218, type: WidthType.DXA },
    columnWidths: [1480, 1738],
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 1480, type: WidthType.DXA },
            borders: noCellBorder,
            margins: { top: 0, bottom: 0, left: 10, right: 0 },
            children: [
              faPara([
                faRun(
                  `پایه : ${toPersianDigits(header.gradeLevel ?? '')}${header.className?.trim() ? `  کلاس : ${toPersianDigits(header.className.trim())}` : ''}`,
                  {
                    bold: true,
                    size: 22,
                  }
                ),
              ]),
            ],
          }),
          new TableCell({
            width: { size: 1738, type: WidthType.DXA },
            borders: noCellBorder,
            margins: { top: 0, bottom: 0, left: 0, right: 10 },
            children: [
              faPara([
                faRun(`رشته : ${toPersianDigits(header.fieldOfStudy ?? '')}`, {
                  bold: true,
                  size: 22,
                }),
              ]),
            ],
          }),
        ],
      }),
    ],
  });

  const answerPageSubTable = new Table({
    width: { size: 3218, type: WidthType.DXA },
    columnWidths: [2168, 1050],
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 2168, type: WidthType.DXA },
            borders: noCellBorder,
            margins: { top: 0, bottom: 0, left: 10, right: 0 },
            children: [
              faPara([
                faRun(`پاسخنامه : ${toPersianDigits(ansVal)}`, { bold: true, size: 22 }),
              ]),
            ],
          }),
          new TableCell({
            width: { size: 1050, type: WidthType.DXA },
            borders: noCellBorder,
            margins: { top: 0, bottom: 0, left: 0, right: 10 },
            children: [
              faPara(
                [faRun(`صفحه : ${toPersianDigits(pageNumberLabel)}`, { bold: true, size: 22 })],
                { alignment: AlignmentType.LEFT }
              ),
            ],
          }),
        ],
      }),
    ],
  });

  const infoGridTable = new Table({
    width: { size: 10346, type: WidthType.DXA },
    columnWidths: [...colW],
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: colW[0], type: WidthType.DXA },
            borders: noCellBorder,
            margins: infoRowPad,
            children: [faPara([faRun('نام و نام خانوادگی :', { bold: true, size: 22 })])],
          }),
          new TableCell({
            width: { size: colW[1], type: WidthType.DXA },
            borders: noCellBorder,
            margins: infoRowPad,
            children: [
              faPara(
                [
                  faRun('نام درس : ', { bold: true, size: 22 }),
                  ...mixedRuns(header.courseName, { bold: true, faSize: 22, enSize: 20 }),
                ],
                { alignment: AlignmentType.CENTER }
              ),
            ],
          }),
          new TableCell({
            width: { size: colW[2], type: WidthType.DXA },
            borders: noCellBorder,
            margins: infoRowPad,
            children: [faPara([faRun('')])],
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: colW[0], type: WidthType.DXA },
            borders: noCellBorder,
            margins: infoRowPad,
            children: [gradeFieldSubTable],
          }),
          new TableCell({
            width: { size: colW[1], type: WidthType.DXA },
            borders: noCellBorder,
            margins: infoRowPad,
            children: [
              buildDateBlock('تاریخ امتحان :', resolveExamDateDisplay(header.examDate), {
                size: 22,
                alignment: AlignmentType.CENTER,
              }),
            ],
          }),
          new TableCell({
            width: { size: colW[2], type: WidthType.DXA },
            borders: noCellBorder,
            margins: infoRowPad,
            children: [
              faPara([
                faRun(`مدت امتحان : ${toPersianDigits(header.duration)}`, {
                  bold: true,
                  size: 22,
                }),
              ]),
            ],
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: colW[0], type: WidthType.DXA },
            borders: noCellBorder,
            margins: infoRowPad,
            children: [
              faPara([faRun(`نوبت : ${toPersianDigits(shiftVal)}`, { bold: true, size: 22 })]),
            ],
          }),
          new TableCell({
            width: { size: colW[1], type: WidthType.DXA },
            borders: noCellBorder,
            margins: infoRowPad,
            children: [
              faPara(
                [
                  faRun(`ساعت شروع امتحان : ${toPersianDigits(header.startTime)}`, {
                    bold: true,
                    size: 22,
                  }),
                ],
                { alignment: AlignmentType.CENTER }
              ),
            ],
          }),
          new TableCell({
            width: { size: colW[2], type: WidthType.DXA },
            borders: noCellBorder,
            margins: infoRowPad,
            children: [
              faPara([
                faRun(`دبیر درس : ${toPersianDigits(header.teacherName)}`, {
                  bold: true,
                  size: 22,
                }),
              ]),
            ],
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: colW[0], type: WidthType.DXA },
            borders: noCellBorder,
            margins: infoRowPad,
            children: [
              faPara([
                faRun(`طراح سوال : ${toPersianDigits(header.questionDesigner ?? '')}`, {
                  bold: true,
                  size: 22,
                }),
              ]),
            ],
          }),
          new TableCell({
            width: { size: colW[1], type: WidthType.DXA },
            borders: noCellBorder,
            margins: infoRowPad,
            children: [
              faPara(
                [
                  faRun(`تعداد صفحه : ${toPersianDigits(totalPagesLabel)}`, {
                    bold: true,
                    size: 22,
                  }),
                ],
                { alignment: AlignmentType.CENTER }
              ),
            ],
          }),
          new TableCell({
            width: { size: colW[2], type: WidthType.DXA },
            borders: noCellBorder,
            margins: infoRowPad,
            children: [answerPageSubTable],
          }),
        ],
      }),
    ],
  });

  const outerRows: TableRow[] = [
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          width: { size: 10546, type: WidthType.DXA },
          margins: { top: 55, bottom: 55, left: 100, right: 100 },
          children: [
            topBandTable,
            new Paragraph({
              bidirectional: true,
              spacing: { before: 25, after: 15, line: 40, lineRule: LineRuleType.EXACT },
              children: [new TextRun({ text: '', size: 2 })],
            }),
            infoGridTable,
          ],
        }),
      ],
    }),
  ];

  const hsGraderMode = resolveGraderRowMode(header);
  if (hsGraderMode === 'single') {
    const singleHalfW = Math.floor(10546 / 2);
    const hsSingleGraderTable = new Table({
      width: { size: 10546, type: WidthType.DXA },
      columnWidths: [singleHalfW, 10546 - singleHalfW],
      visuallyRightToLeft: true,
      layout: TableLayoutType.FIXED,
      borders: NO_BORDERS,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: singleHalfW, type: WidthType.DXA },
              borders: noCellBorder,
              margins: { top: 45, bottom: 45, left: 60, right: 60 },
              children: [
                faPara([faRun('نمره با عدد :', { bold: true, size: 22 })], {
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 16,
                }),
                faPara([faRun('نام مصحح :', { bold: true, size: 22 })], {
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 8,
                }),
              ],
            }),
            new TableCell({
              width: { size: 10546 - singleHalfW, type: WidthType.DXA },
              borders: noCellBorder,
              margins: { top: 45, bottom: 45, left: 60, right: 60 },
              children: [
                faPara([faRun('نمره با حروف :', { bold: true, size: 22 })], {
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 16,
                }),
                buildDateBlock('تاریخ و امضاء :', gradingDate, {
                  size: 22,
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 8,
                }),
              ],
            }),
          ],
        }),
      ],
    });
    outerRows.push(
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 10546, type: WidthType.DXA },
            borders: {
              top: BORDER_BLACK,
              bottom: BORDER_NONE,
              left: BORDER_NONE,
              right: BORDER_NONE,
            },
            margins: { top: 0, bottom: 0, left: 0, right: 0 },
            children: [hsSingleGraderTable, buildTinyTrailingPara()],
          }),
        ],
      })
    );
  } else if (hsGraderMode === 'double') {
    const hsGraderTable = new Table({
      width: { size: 10546, type: WidthType.DXA },
      columnWidths: [...GRADER_COL_WIDTHS],
      visuallyRightToLeft: true,
      layout: TableLayoutType.FIXED,
      borders: NO_BORDERS,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: GRADER_COL_WIDTHS[0], type: WidthType.DXA },
              borders: noCellBorder,
              margins: { top: 45, bottom: 45, left: 50, right: 90 },
              children: [
                faPara([faRun('نمره با عدد :', { bold: true, size: 22 })], { spacingAfter: 16 }),
                faPara([faRun('مصحح :', { bold: true, size: 22 })], { spacingAfter: 8 }),
              ],
            }),
            new TableCell({
              width: { size: GRADER_COL_WIDTHS[1], type: WidthType.DXA },
              borders: {
                top: BORDER_NONE,
                bottom: BORDER_NONE,
                right: BORDER_NONE,
                left: BORDER_BLACK,
              },
              margins: { top: 45, bottom: 45, left: 80, right: 50 },
              children: [
                faPara([faRun('نمره با حروف :', { bold: true, size: 22 })], { spacingAfter: 16 }),
                buildDateBlock('تاریخ و امضاء :', gradingDate, {
                  size: 22,
                  alignment: AlignmentType.RIGHT,
                  spacingAfter: 8,
                }),
              ],
            }),
            new TableCell({
              width: { size: GRADER_COL_WIDTHS[2], type: WidthType.DXA },
              borders: {
                top: BORDER_NONE,
                bottom: BORDER_NONE,
                right: BORDER_BLACK,
                left: BORDER_NONE,
              },
              margins: { top: 45, bottom: 45, left: 50, right: 90 },
              children: [
                faPara([faRun('نمره با عدد :', { bold: true, size: 22 })], { spacingAfter: 16 }),
                faPara([faRun('تصحیح دوم :', { bold: true, size: 22 })], { spacingAfter: 8 }),
              ],
            }),
            new TableCell({
              width: { size: GRADER_COL_WIDTHS[3], type: WidthType.DXA },
              borders: noCellBorder,
              margins: { top: 45, bottom: 45, left: 80, right: 50 },
              children: [
                faPara([faRun('نمره با حروف :', { bold: true, size: 22 })], { spacingAfter: 16 }),
                buildDateBlock('تاریخ و امضاء :', gradingDate, {
                  size: 22,
                  alignment: AlignmentType.RIGHT,
                  spacingAfter: 8,
                }),
              ],
            }),
          ],
        }),
      ],
    });

    outerRows.push(
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 10546, type: WidthType.DXA },
            margins: { top: 0, bottom: 0, left: 0, right: 0 },
            children: [hsGraderTable],
          }),
        ],
      })
    );
  }

  return new Table({
    width: { size: 10546, type: WidthType.DXA },
    columnWidths: [10546],
    alignment: AlignmentType.CENTER,
    indent: { size: 0, type: WidthType.DXA },
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: outerRows,
  });
}

function decodeLogoDataUrlSync(
  dataUrl?: string
): { bytes: Uint8Array; type: 'png' | 'jpg' | 'gif' } | null {
  if (!dataUrl) return null;
  const m = dataUrl.match(/^data:image\/(png|jpeg|jpg|gif);base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!m) return null;
  try {
    const rawType = m[1].toLowerCase();
    const type: 'png' | 'jpg' | 'gif' = rawType === 'jpeg' ? 'jpg' : (rawType as 'png' | 'jpg' | 'gif');
    const binary = atob(m[2].replace(/\s+/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return { bytes, type };
  } catch {
    return null;
  }
}

function buildLogoExamHeaderTable(
  header: ExamHeaderConfig,
  totalPagesLabel: string,
  sheetTitleOverride?: string
): Table {
  const noCellBorder = {
    top: BORDER_NONE,
    bottom: BORDER_NONE,
    left: BORDER_NONE,
    right: BORDER_NONE,
  };
  const brandTitle = (header.logoBrandTitle || header.schoolAndShift || 'نام مدرسه / آموزشگاه').trim();
  const brandSub = (header.logoBrandSubtitle || header.districtOffice || '').trim();
  const badgeText = (header.examBadgeText || header.examTitleAndYear || 'امتحان شماره ۱').trim();
  const sheetSubtitle = (sheetTitleOverride || 'برگه سوالات امتحانی').trim();
  const noticeText =
    header.headerNoticeText !== undefined ? header.headerNoticeText : DEFAULT_HEADER_NOTICE_TEXT;
  const fieldLabel = (header.fieldOfStudy || '').trim();
  const gradeLabel = (header.gradeLevel || '').trim().replace(/^پایه\s*/, '');
  const classLabel = (header.className || '').trim().replace(/^کلاس\s*/, '');
  const gradeClassCombo = [
    gradeLabel ? `پایه ${toPersianDigits(gradeLabel)}` : '',
    classLabel ? `کلاس ${toPersianDigits(classLabel)}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const logoDecoded = decodeLogoDataUrlSync(header.logoDataUrl);
  const rightChildren: Paragraph[] = [];
  if (logoDecoded) {
    rightChildren.push(
      faPara(
        [
          new ImageRun({
            data: logoDecoded.bytes,
            type: logoDecoded.type,
            transformation: { width: 52, height: 52 },
          }) as unknown as TextRun,
        ],
        { spacingAfter: 30 }
      )
    );
  }
  rightChildren.push(faPara([faRun(toPersianDigits(brandTitle), { bold: true, size: 26 })], { spacingAfter: 20 }));
  if (brandSub) {
    rightChildren.push(
      faPara([faRun(toPersianDigits(brandSub), { bold: true, size: 20, color: '334155' })], { spacingAfter: 40 })
    );
  }
  rightChildren.push(
    faPara(
      [
        faRun(
          fieldLabel ? `رشته: ${toPersianDigits(fieldLabel)}` : 'رشته:',
          { bold: true, size: 21 }
        ),
      ],
      { spacingAfter: 10 }
    )
  );

  const darkBadgeTable = new Table({
    width: { size: 3000, type: WidthType.DXA },
    columnWidths: [3000],
    alignment: AlignmentType.CENTER,
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 3000, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: '000000', color: 'auto' },
            margins: { top: 45, bottom: 45, left: 100, right: 100 },
            children: [
              faPara([faRun(toPersianDigits(badgeText), { bold: true, size: 25, color: 'FFFFFF' })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 0,
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const idBoxTable = new Table({
    width: { size: 2500, type: WidthType.DXA },
    columnWidths: [2500],
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        height: { value: 340, rule: HeightRule.EXACT },
        children: [
          new TableCell({
            width: { size: 2500, type: WidthType.DXA },
            children: [faPara([faRun('')], { spacingAfter: 0 })],
          }),
        ],
      }),
    ],
  });

  const topInnerTable = new Table({
    width: { size: 10546, type: WidthType.DXA },
    columnWidths: [3555, 3662, 3555],
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 3555, type: WidthType.DXA },
            borders: noCellBorder,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 70, bottom: 70, left: 80, right: 110 },
            children: rightChildren,
          }),
          new TableCell({
            width: { size: 3662, type: WidthType.DXA },
            borders: noCellBorder,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 70, bottom: 70, left: 60, right: 60 },
            children: [
              faPara([faRun('باسمه تعالی', { bold: true, size: 21 })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 50,
              }),
              darkBadgeTable,
              faPara([faRun(toPersianDigits(sheetSubtitle), { bold: true, size: 26 })], {
                alignment: AlignmentType.CENTER,
                spacingBefore: 50,
                spacingAfter: 50,
              }),
              faPara([faRun(`تعداد صفحه: ${toPersianDigits(totalPagesLabel)}`, { bold: true, size: 20 })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 0,
              }),
            ],
          }),
          new TableCell({
            width: { size: 3555, type: WidthType.DXA },
            borders: noCellBorder,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 70, bottom: 70, left: 100, right: 120 },
            children: [
              faPara([faRun('شماره داوطلب:', { bold: true, size: 21 })], { spacingAfter: 35 }),
              idBoxTable,
              faPara([faRun(`${toPersianDigits(header.seatLabel || 'شماره صندلی')}:`, { bold: true, size: 21 })], {
                spacingBefore: 45,
                spacingAfter: 18,
              }),
              faPara([faRun('نام:', { bold: true, size: 21 })], { spacingAfter: 18 }),
              faPara([faRun('نام خانوادگی:', { bold: true, size: 21 })], { spacingAfter: 0 }),
            ],
          }),
        ],
      }),
    ],
  });

  const stripTable = new Table({
    width: { size: 10546, type: WidthType.DXA },
    columnWidths: [2585, 3017, 2585, 2585],
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: {
      top: BORDER_NONE,
      bottom: BORDER_NONE,
      left: BORDER_NONE,
      right: BORDER_NONE,
      insideHorizontal: BORDER_NONE,
      insideVertical: BORDER_BLACK,
    },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 2585, type: WidthType.DXA },
            margins: { top: 50, bottom: 50, left: 80, right: 100 },
            children: [
              buildDateBlock('تاریخ آزمون:', header.examDate || '', {
                size: 22,
                alignment: AlignmentType.RIGHT,
              }),
            ],
          }),
          new TableCell({
            width: { size: 3017, type: WidthType.DXA },
            margins: { top: 50, bottom: 50, left: 80, right: 80 },
            children: [
              faPara(mixedRuns(header.courseName || '', { bold: true, faSize: 22 }), {
                alignment: AlignmentType.CENTER,
              }),
            ],
          }),
          new TableCell({
            width: { size: 2585, type: WidthType.DXA },
            margins: { top: 50, bottom: 50, left: 80, right: 80 },
            children: [
              faPara(
                [
                  faRun(
                    gradeClassCombo ? gradeClassCombo : 'پایه:',
                    { bold: true, size: 22 }
                  ),
                ],
                { alignment: AlignmentType.CENTER }
              ),
            ],
          }),
          new TableCell({
            width: { size: 2585, type: WidthType.DXA },
            margins: { top: 50, bottom: 50, left: 80, right: 100 },
            children: [
              faPara([faRun(`ساعت شروع: ${toPersianDigits(header.startTime || '')}`, { bold: true, size: 22 })]),
            ],
          }),
        ],
      }),
    ],
  });

  const outerRows: TableRow[] = [
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          width: { size: 10546, type: WidthType.DXA },
          margins: { top: 0, bottom: 0, left: 0, right: 0 },
          children: [topInnerTable],
        }),
      ],
    }),
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          width: { size: 10546, type: WidthType.DXA },
          margins: { top: 0, bottom: 0, left: 0, right: 0 },
          children: [stripTable],
        }),
      ],
    }),
  ];

  if (noticeText.trim()) {
    outerRows.push(
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 10546, type: WidthType.DXA },
            margins: { top: 45, bottom: 45, left: 100, right: 100 },
            children: [
              faPara([faRun(toPersianDigits(noticeText), { bold: false, size: 19 })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 0,
              }),
            ],
          }),
        ],
      })
    );
  }

  return new Table({
    width: { size: 10546, type: WidthType.DXA },
    columnWidths: [10546],
    alignment: AlignmentType.CENTER,
    indent: { size: 0, type: WidthType.DXA },
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: outerRows,
  });
}

function buildMetaGridCell(label: string, value: string, width: number, fill?: string): TableCell {
  const children: (TextRun | DocxMath)[] = [
    faRun(`${label}: `, { bold: true, size: 20 }),
    ...mixedRuns(value || '—', { bold: false, faSize: 20, enSize: 18 }),
  ];
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    borders: NO_CELL_BORDERS,
    shading: fill ? { type: ShadingType.CLEAR, fill, color: 'auto' } : undefined,
    margins: { top: 28, bottom: 28, left: 60, right: 60 },
    verticalAlign: VerticalAlign.CENTER,
    children: [faPara(children, { spacingBefore: 4, spacingAfter: 4 })],
  });
}

function buildModernHeaderTableForDocx(
  header: ExamHeaderConfig,
  pageNumberLabel: string,
  totalPagesLabel: string,
  questionCount?: number,
  totalScoreLabel?: string,
  sheetTitleOverride?: string
): Table {
  const tpl = header.headerTemplate || 'formal_double_frame';
  const meta = getModernHeaderMeta(
    header,
    pageNumberLabel,
    totalPagesLabel,
    questionCount ?? 0,
    totalScoreLabel ?? ''
  );
  const titleText = sheetTitleOverride ? sheetTitleOverride : meta.examTitle;
  const instructionText =
    header.examInstruction !== undefined ? header.examInstruction : DEFAULT_EXAM_INSTRUCTION;

  const studentLinePara = faPara(
    [
      faRun('نام و نام خانوادگی: ', { bold: true, size: 20 }),
      faRun('..............................   ', { size: 20, color: '475569' }),
      faRun('کد دانش‌آموز / دانشجو: ', { bold: true, size: 20 }),
      faRun('..................   ', { size: 20, color: '475569' }),
      faRun('کلاس / گروه: ', { bold: true, size: 20 }),
      faRun(meta.classLabel ? toPersianDigits(meta.classLabel) : '..................', {
        size: 20,
        color: meta.classLabel ? '000000' : '475569',
      }),
    ],
    { alignment: AlignmentType.RIGHT, spacingBefore: 16, spacingAfter: 16 }
  );

  // 1) formal_side_student: 68% right title+meta | 32% left vertical student box
  if (tpl === 'formal_side_student') {
    const rightW = 7325;
    const leftW = 3447;
    const halfRight = Math.floor((rightW - 180) / 2);
    const meta2Col = new Table({
      width: { size: rightW - 180, type: WidthType.DXA },
      columnWidths: [halfRight, rightW - 180 - halfRight],
      visuallyRightToLeft: true,
      layout: TableLayoutType.FIXED,
      borders: NO_BORDERS,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            buildMetaGridCell('درس', meta.courseName, halfRight),
            buildMetaGridCell('تاریخ', meta.examDate, rightW - 180 - halfRight),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            buildMetaGridCell('مدرس', meta.teacherName, halfRight),
            buildMetaGridCell('مدت', meta.duration, rightW - 180 - halfRight),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            buildMetaGridCell('سال تحصیلی', meta.academicYear, halfRight),
            buildMetaGridCell('نمره کل', meta.totalScore, rightW - 180 - halfRight),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            buildMetaGridCell('تعداد سؤال', meta.questionCount, halfRight),
            buildMetaGridCell('تعداد صفحات', meta.totalPages, rightW - 180 - halfRight),
          ],
        }),
      ],
    });

    const rows: TableRow[] = [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: rightW, type: WidthType.DXA },
            margins: { top: 60, bottom: 60, left: 90, right: 90 },
            children: [
              faPara([faRun('به‌نام خدا', { bold: false, size: 19, color: '334155' })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 16,
              }),
              ...(meta.orgName
                ? [
                    faPara([faRun(toPersianDigits(meta.orgName), { bold: false, size: 20, color: '334155' })], {
                      alignment: AlignmentType.CENTER,
                      spacingAfter: 18,
                    }),
                  ]
                : []),
              faPara([faRun(toPersianDigits(titleText), { bold: true, size: 26 })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 45,
              }),
              meta2Col,
            ],
          }),
          new TableCell({
            width: { size: leftW, type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            shading: { type: ShadingType.CLEAR, fill: 'F8FAFC', color: 'auto' },
            margins: { top: 70, bottom: 70, left: 90, right: 90 },
            children: [
              faPara([faRun('نام و نام خانوادگی:', { bold: true, size: 20 })], { spacingAfter: 25 }),
              faPara([faRun('........................................', { size: 18, color: '94A3B8' })], {
                spacingAfter: 55,
              }),
              faPara([faRun('کد دانش‌آموز / دانشجو:', { bold: true, size: 20 })], { spacingAfter: 25 }),
              faPara([faRun('........................................', { size: 18, color: '94A3B8' })], {
                spacingAfter: 55,
              }),
              faPara([faRun('کلاس / گروه:', { bold: true, size: 20 })], { spacingAfter: 25 }),
              faPara(
                [
                  faRun(
                    meta.classLabel ? toPersianDigits(meta.classLabel) : '........................................',
                    { size: 18, color: meta.classLabel ? '000000' : '94A3B8' }
                  ),
                ],
                { spacingAfter: 10 }
              ),
            ],
          }),
        ],
      }),
    ];

    if (instructionText.trim()) {
      rows.push(
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              columnSpan: 2,
              width: { size: 10546, type: WidthType.DXA },
              margins: { top: 45, bottom: 45, left: 100, right: 100 },
              children: [
                faPara([faRun(toPersianDigits(instructionText), { size: 19, color: '334155' })], {
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 0,
                }),
              ],
            }),
          ],
        })
      );
    }

    return new Table({
      width: { size: 10546, type: WidthType.DXA },
      columnWidths: [rightW, leftW],
      alignment: AlignmentType.CENTER,
      visuallyRightToLeft: true,
      layout: TableLayoutType.FIXED,
      borders: TABLE_BORDERS,
      rows,
    });
  }

  // 2) academic_double_rule: double top rule, 4-col metadata, no side borders
  if (tpl === 'academic_double_rule') {
    const col4 = [2693, 2693, 2693, 2693];
    const meta4 = new Table({
      width: { size: 10546, type: WidthType.DXA },
      columnWidths: col4,
      visuallyRightToLeft: true,
      layout: TableLayoutType.FIXED,
      borders: {
        top: BORDER_NONE,
        bottom: BORDER_NONE,
        left: BORDER_NONE,
        right: BORDER_NONE,
        insideHorizontal: BORDER_SOFT_GRAY,
        insideVertical: BORDER_NONE,
      },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            buildMetaGridCell('درس', meta.courseName, col4[0]),
            buildMetaGridCell('مدرس', meta.teacherName, col4[1]),
            buildMetaGridCell('تاریخ', meta.examDate, col4[2]),
            buildMetaGridCell('مدت', meta.duration, col4[3]),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            buildMetaGridCell('سال تحصیلی', meta.academicYear, col4[0]),
            buildMetaGridCell('نمره کل', meta.totalScore, col4[1]),
            buildMetaGridCell('تعداد سؤال', meta.questionCount, col4[2]),
            buildMetaGridCell('تعداد صفحات', meta.totalPages, col4[3]),
          ],
        }),
      ],
    });

    const rows: TableRow[] = [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 10546, type: WidthType.DXA },
            borders: { top: BORDER_DOUBLE, bottom: BORDER_BLACK, left: BORDER_NONE, right: BORDER_NONE },
            margins: { top: 70, bottom: 70, left: 60, right: 60 },
            children: [
              faPara([faRun('به‌نام خدا', { size: 19, color: '334155' })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 16,
              }),
              ...(meta.orgName
                ? [
                    faPara([faRun(toPersianDigits(meta.orgName), { size: 20, color: '334155' })], {
                      alignment: AlignmentType.CENTER,
                      spacingAfter: 16,
                    }),
                  ]
                : []),
              faPara([faRun(toPersianDigits(titleText), { bold: true, size: 28 })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 10,
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 10546, type: WidthType.DXA },
            borders: { top: BORDER_NONE, bottom: BORDER_BLACK, left: BORDER_NONE, right: BORDER_NONE },
            margins: { top: 20, bottom: 20, left: 20, right: 20 },
            children: [meta4],
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 10546, type: WidthType.DXA },
            borders: { top: BORDER_NONE, bottom: BORDER_SOFT_GRAY, left: BORDER_NONE, right: BORDER_NONE },
            margins: { top: 35, bottom: 35, left: 60, right: 60 },
            children: [studentLinePara],
          }),
        ],
      }),
    ];

    if (instructionText.trim()) {
      rows.push(
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 10546, type: WidthType.DXA },
              borders: { top: BORDER_NONE, bottom: BORDER_BLACK, left: BORDER_NONE, right: BORDER_NONE },
              margins: { top: 35, bottom: 45, left: 60, right: 60 },
              children: [
                faPara([faRun(toPersianDigits(instructionText), { size: 19, color: '334155' })], {
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 0,
                }),
              ],
            }),
          ],
        })
      );
    }

    return new Table({
      width: { size: 10546, type: WidthType.DXA },
      columnWidths: [10546],
      alignment: AlignmentType.CENTER,
      visuallyRightToLeft: true,
      layout: TableLayoutType.FIXED,
      borders: NO_BORDERS,
      rows,
    });
  }

  // 3) minimal_dashed_box: bold right-aligned header + thick rule + dashed student box
  if (tpl === 'minimal_dashed_box') {
    const col4 = [2693, 2693, 2693, 2693];
    const meta4 = new Table({
      width: { size: 10546, type: WidthType.DXA },
      columnWidths: col4,
      visuallyRightToLeft: true,
      layout: TableLayoutType.FIXED,
      borders: NO_BORDERS,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            buildMetaGridCell('درس', meta.courseName, col4[0]),
            buildMetaGridCell('مدرس', meta.teacherName, col4[1]),
            buildMetaGridCell('تاریخ', meta.examDate, col4[2]),
            buildMetaGridCell('مدت', meta.duration, col4[3]),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            buildMetaGridCell('سال تحصیلی', meta.academicYear, col4[0]),
            buildMetaGridCell('نمره کل', meta.totalScore, col4[1]),
            buildMetaGridCell('تعداد سؤال', meta.questionCount, col4[2]),
            buildMetaGridCell('صفحات', meta.totalPages, col4[3]),
          ],
        }),
      ],
    });

    const dashedStudentBox = new Table({
      width: { size: 10546, type: WidthType.DXA },
      columnWidths: [10546],
      visuallyRightToLeft: true,
      layout: TableLayoutType.FIXED,
      borders: {
        top: BORDER_DASHED,
        bottom: BORDER_DASHED,
        left: BORDER_DASHED,
        right: BORDER_DASHED,
        insideHorizontal: BORDER_NONE,
        insideVertical: BORDER_NONE,
      },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 10546, type: WidthType.DXA },
              margins: { top: 45, bottom: 45, left: 90, right: 90 },
              children: [studentLinePara],
            }),
          ],
        }),
      ],
    });

    const rows: TableRow[] = [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 10546, type: WidthType.DXA },
            borders: { top: BORDER_NONE, bottom: BORDER_THICK, left: BORDER_NONE, right: BORDER_NONE },
            margins: { top: 30, bottom: 60, left: 40, right: 40 },
            children: [
              faPara([faRun('به‌نام خدا', { size: 19, color: '64748B' })], {
                alignment: AlignmentType.LEFT,
                spacingAfter: 10,
              }),
              ...(meta.orgName
                ? [
                    faPara([faRun(toPersianDigits(meta.orgName), { size: 20, color: '475569' })], {
                      alignment: AlignmentType.RIGHT,
                      spacingAfter: 12,
                    }),
                  ]
                : []),
              faPara([faRun(toPersianDigits(titleText), { bold: true, size: 28 })], {
                alignment: AlignmentType.RIGHT,
                spacingAfter: 10,
              }),
            ],
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 10546, type: WidthType.DXA },
            borders: NO_CELL_BORDERS,
            margins: { top: 35, bottom: 35, left: 0, right: 0 },
            children: [meta4],
          }),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 10546, type: WidthType.DXA },
            borders: NO_CELL_BORDERS,
            margins: { top: 20, bottom: 35, left: 0, right: 0 },
            children: [dashedStudentBox],
          }),
        ],
      }),
    ];

    if (instructionText.trim()) {
      rows.push(
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 10546, type: WidthType.DXA },
              borders: NO_CELL_BORDERS,
              margins: { top: 20, bottom: 20, left: 40, right: 40 },
              children: [
                faPara([faRun(toPersianDigits(instructionText), { size: 19, color: '475569' })], {
                  alignment: AlignmentType.RIGHT,
                  spacingAfter: 0,
                }),
              ],
            }),
          ],
        })
      );
    }

    return new Table({
      width: { size: 10546, type: WidthType.DXA },
      columnWidths: [10546],
      alignment: AlignmentType.CENTER,
      visuallyRightToLeft: true,
      layout: TableLayoutType.FIXED,
      borders: NO_BORDERS,
      rows,
    });
  }

  // 4) timeline_modern: thick right vertical black rail + dot
  if (tpl === 'timeline_modern') {
    const col3 = [3460, 3460, 3460];
    const meta3 = new Table({
      width: { size: 10380, type: WidthType.DXA },
      columnWidths: col3,
      visuallyRightToLeft: true,
      layout: TableLayoutType.FIXED,
      borders: NO_BORDERS,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            buildMetaGridCell('درس', meta.courseName, col3[0]),
            buildMetaGridCell('مدرس', meta.teacherName, col3[1]),
            buildMetaGridCell('تاریخ', meta.examDate, col3[2]),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            buildMetaGridCell('مدت', meta.duration, col3[0]),
            buildMetaGridCell('نمره کل', meta.totalScore, col3[1]),
            buildMetaGridCell('تعداد سؤال', meta.questionCount, col3[2]),
          ],
        }),
      ],
    });

    return new Table({
      width: { size: 10546, type: WidthType.DXA },
      columnWidths: [10546],
      alignment: AlignmentType.CENTER,
      visuallyRightToLeft: true,
      layout: TableLayoutType.FIXED,
      borders: NO_BORDERS,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 10546, type: WidthType.DXA },
              borders: {
                top: BORDER_NONE,
                bottom: BORDER_SOFT_GRAY,
                left: BORDER_NONE,
                right: BORDER_THICK,
              },
              margins: { top: 45, bottom: 55, left: 60, right: 160 },
              children: [
                faPara(
                  [
                    faRun('●  ', { bold: true, size: 22 }),
                    faRun(toPersianDigits(titleText), { bold: true, size: 27 }),
                    ...(meta.orgName
                      ? [faRun(`   —   ${toPersianDigits(meta.orgName)}`, { size: 20, color: '475569' })]
                      : []),
                  ],
                  { alignment: AlignmentType.RIGHT, spacingAfter: 25 }
                ),
                meta3,
                studentLinePara,
                ...(instructionText.trim()
                  ? [
                      faPara([faRun(toPersianDigits(instructionText), { size: 19, color: '475569' })], {
                        alignment: AlignmentType.RIGHT,
                        spacingBefore: 16,
                        spacingAfter: 0,
                      }),
                    ]
                  : []),
              ],
            }),
          ],
        }),
      ],
    });
  }

  // 5) formal_double_frame, classic_circle_num, modern_rounded_card (boxed 3x3 metadata headers)
  const isDouble = tpl === 'formal_double_frame';
  const isModernCard = tpl === 'modern_rounded_card';
  const col3 = [3510, 3510, 3512];
  const metaShade = isModernCard ? 'F3F4F6' : undefined;

  const meta3x3 = new Table({
    width: { size: 10306, type: WidthType.DXA },
    columnWidths: col3,
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          buildMetaGridCell('درس', meta.courseName, col3[0], metaShade),
          buildMetaGridCell('مدرس', meta.teacherName, col3[1], metaShade),
          buildMetaGridCell('تاریخ', meta.examDate, col3[2], metaShade),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          buildMetaGridCell('مدت', meta.duration, col3[0], metaShade),
          buildMetaGridCell('شروع', meta.startTime, col3[1], metaShade),
          buildMetaGridCell('سال تحصیلی', meta.academicYear, col3[2], metaShade),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          buildMetaGridCell('تعداد سؤال', meta.questionCount, col3[0], metaShade),
          buildMetaGridCell('نمره کل', meta.totalScore, col3[1], metaShade),
          buildMetaGridCell('تعداد صفحات', meta.totalPages, col3[2], metaShade),
        ],
      }),
    ],
  });

  const outerBorder = isDouble ? BORDER_DOUBLE : isModernCard ? BORDER_SOFT_GRAY : BORDER_BLACK;
  const innerRowBorder = isModernCard ? BORDER_SOFT_GRAY : BORDER_BLACK;

  const rows: TableRow[] = [
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          width: { size: 10546, type: WidthType.DXA },
          margins: { top: 65, bottom: 65, left: 100, right: 100 },
          children: [
            faPara([faRun('به‌نام خدا', { size: 19, color: '334155' })], {
              alignment: AlignmentType.CENTER,
              spacingAfter: 16,
            }),
            ...(meta.orgName
              ? [
                  faPara([faRun(toPersianDigits(meta.orgName), { size: 20, color: '334155' })], {
                    alignment: AlignmentType.CENTER,
                    spacingAfter: 18,
                  }),
                ]
              : []),
            faPara([faRun(toPersianDigits(titleText), { bold: true, size: 27 })], {
              alignment: AlignmentType.CENTER,
              spacingAfter: 10,
            }),
          ],
        }),
      ],
    }),
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          width: { size: 10546, type: WidthType.DXA },
          shading: metaShade ? { type: ShadingType.CLEAR, fill: metaShade, color: 'auto' } : undefined,
          margins: { top: 40, bottom: 40, left: 100, right: 100 },
          children: [meta3x3],
        }),
      ],
    }),
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          width: { size: 10546, type: WidthType.DXA },
          margins: { top: 45, bottom: 45, left: 100, right: 100 },
          children: [studentLinePara],
        }),
      ],
    }),
  ];

  if (instructionText.trim()) {
    rows.push(
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 10546, type: WidthType.DXA },
            margins: { top: 45, bottom: 45, left: 100, right: 100 },
            children: [
              faPara([faRun(toPersianDigits(instructionText), { size: 19, color: '334155' })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 0,
              }),
            ],
          }),
        ],
      })
    );
  }

  return new Table({
    width: { size: 10546, type: WidthType.DXA },
    columnWidths: [10546],
    alignment: AlignmentType.CENTER,
    indent: { size: 0, type: WidthType.DXA },
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: {
      top: outerBorder,
      bottom: outerBorder,
      left: outerBorder,
      right: outerBorder,
      insideHorizontal: innerRowBorder,
      insideVertical: BORDER_NONE,
    },
    rows,
  });
}

export function buildExamHeaderTableForDocx(
  header: ExamHeaderConfig,
  pageNumberLabel = '۱',
  totalPagesLabel = '۱',
  sheetTitleOverride?: string,
  questionCount?: number,
  totalScoreLabel?: string
): Table {
  activePersianFontName = resolvePersianFont(header.persianFont).name;
  activeEnglishFontName = resolveEnglishFont(header.englishFont).name;
  return buildHeaderTable(
    header,
    pageNumberLabel,
    totalPagesLabel,
    sheetTitleOverride,
    questionCount,
    totalScoreLabel
  );
}

function buildClassicUnifiedHeaderRows(
  header: ExamHeaderConfig,
  pageNumberLabel: string,
  totalPagesLabel: string
): TableRow[] {
  const cellPad = { top: 40, bottom: 40, left: 60, right: 60 }; // 2pt top/bottom
  const graderPad = { top: 40, bottom: 40, left: 65, right: 65 }; // 2pt top/bottom
  const gradeFieldText = toPersianDigits(
    [
      header.gradeLevel?.trim() || '',
      header.className?.trim()
        ? `کلاس ${header.className.trim().replace(/^کلاس\s*/, '')}`
        : '',
      header.fieldOfStudy?.trim() || '',
    ]
      .filter(Boolean)
      .join(' - ')
  );

  const rows: TableRow[] = [
    // Row 1: نام | [empty] | اداره کل | شماره صندلی | مهر دبیرستان (rowSpan 4)
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          columnSpan: 2,
          width: { size: HEADER_COL_WIDTHS[0], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [faPara([faRun('نام :', { bold: true, size: 22 })])],
        }),
        new TableCell({
          columnSpan: 2,
          width: { size: HEADER_COL_WIDTHS[1], type: WidthType.DXA },
          margins: cellPad,
          children: [faPara([faRun('', { size: 22 })])],
        }),
        new TableCell({
          columnSpan: 3,
          width: { size: HEADER_COL_WIDTHS[2] + HEADER_COL_WIDTHS[3], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [
            faPara([faRun(toPersianDigits(header.provinceOffice), { bold: true, size: 22 })], {
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
        new TableCell({
          columnSpan: 2,
          width: { size: HEADER_COL_WIDTHS[4], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [
            faPara([faRun(toPersianDigits(header.seatLabel), { bold: true, size: 22 })], {
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
        new TableCell({
          columnSpan: 2,
          rowSpan: 4,
          width: { size: HEADER_COL_WIDTHS[5], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: header.stampText.split('\n').map((line) =>
            faPara([faRun(line, { bold: true, size: 22, color: '94A3B8' })], {
              alignment: AlignmentType.CENTER,
            })
          ),
        }),
      ],
    }),
    // Row 2: نام خانوادگی | [empty] | مدیریت | [seat box rowSpan 2]
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          columnSpan: 2,
          width: { size: HEADER_COL_WIDTHS[0], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [faPara([faRun('نام خانوادگی:', { bold: true, size: 22 })])],
        }),
        new TableCell({
          columnSpan: 2,
          width: { size: HEADER_COL_WIDTHS[1], type: WidthType.DXA },
          margins: cellPad,
          children: [faPara([faRun('', { size: 22 })])],
        }),
        new TableCell({
          columnSpan: 3,
          width: { size: HEADER_COL_WIDTHS[2] + HEADER_COL_WIDTHS[3], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [
            faPara([faRun(toPersianDigits(header.districtOffice), { bold: true, size: 22 })], {
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
        new TableCell({
          columnSpan: 2,
          rowSpan: 2,
          width: { size: HEADER_COL_WIDTHS[4], type: WidthType.DXA },
          margins: cellPad,
          children: [faPara([faRun('', { size: 22 })])],
        }),
      ],
    }),
    // Row 3: پایه و رشته | value | هنرستان/دبیرستان
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          columnSpan: 2,
          width: { size: HEADER_COL_WIDTHS[0], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [faPara([faRun('پایه و رشته :', { bold: true, size: 22 })])],
        }),
        new TableCell({
          columnSpan: 2,
          width: { size: HEADER_COL_WIDTHS[1], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [
            faPara([faRun(gradeFieldText, { bold: true, size: 22 })], {
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
        new TableCell({
          columnSpan: 3,
          width: { size: HEADER_COL_WIDTHS[2] + HEADER_COL_WIDTHS[3], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [
            faPara([faRun(toPersianDigits(header.schoolAndShift), { bold: true, size: 22 })], {
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
      ],
    }),
    // Row 4: نام درس | course | امتحانات نوبت | تاریخ (10pt)
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          columnSpan: 2,
          width: { size: HEADER_COL_WIDTHS[0], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [faPara([faRun('نام درس:', { bold: true, size: 22 })])],
        }),
        new TableCell({
          columnSpan: 2,
          width: { size: HEADER_COL_WIDTHS[1], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [
            faPara(mixedRuns(header.courseName, { bold: true, faSize: 22, enSize: 20 }), {
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
        new TableCell({
          columnSpan: 3,
          width: { size: HEADER_COL_WIDTHS[2] + HEADER_COL_WIDTHS[3], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [buildTitleWithYearBlock(header.examTitleAndYear, 22)],
        }),
        new TableCell({
          columnSpan: 2,
          width: { size: HEADER_COL_WIDTHS[4], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [
            buildDateBlock('تاریخ :', resolveExamDateDisplay(header.examDate), {
              size: 20, // 10pt date font
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
      ],
    }),
    // Row 5: نام دبیر | teacher | ساعت شروع | مدت امتحان | تعداد صفحه | صفحه
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          columnSpan: 2,
          width: { size: HEADER_COL_WIDTHS[0], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [faPara([faRun('نام دبیر:', { bold: true, size: 22 })])],
        }),
        new TableCell({
          columnSpan: 2,
          width: { size: HEADER_COL_WIDTHS[1], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [
            faPara([faRun(toPersianDigits(header.teacherName), { bold: true, size: 22 })], {
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
        new TableCell({
          columnSpan: 1,
          width: { size: HEADER_COL_WIDTHS[2], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [
            faPara([faRun(`ساعت شروع : ${toPersianDigits(header.startTime)}`, { bold: true, size: 22 })], {
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
        new TableCell({
          columnSpan: 2,
          width: { size: HEADER_COL_WIDTHS[3], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [
            faPara([faRun(`مدت امتحان: ${toPersianDigits(header.duration)}`, { bold: true, size: 22 })], {
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
        new TableCell({
          columnSpan: 2,
          width: { size: HEADER_COL_WIDTHS[4], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [
            faPara([faRun(`تعداد صفحه : ${toPersianDigits(totalPagesLabel)}`, { bold: true, size: 22 })], {
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
        new TableCell({
          columnSpan: 2,
          width: { size: HEADER_COL_WIDTHS[5], type: WidthType.DXA },
          verticalAlign: VerticalAlign.CENTER,
          margins: cellPad,
          children: [
            faPara([faRun(`صفحه: ${toPersianDigits(pageNumberLabel)}`, { bold: true, size: 22 })], {
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
      ],
    }),
  ];

  // Row 6: Grader Row (double / single / none)
  const classicGraderMode = resolveGraderRowMode(header);
  if (classicGraderMode === 'single') {
    const innerFullW = 10416;
    const singleInnerTbl = new Table({
      width: { size: innerFullW, type: WidthType.DXA },
      columnWidths: [1800, 3408, 3408, 1800],
      indent: { size: 0, type: WidthType.DXA },
      visuallyRightToLeft: true,
      layout: TableLayoutType.FIXED,
      borders: NO_BORDERS,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: 1800, type: WidthType.DXA },
              borders: NO_CELL_BORDERS,
              children: [faPara([faRun(' ')], { spacingAfter: 0 })],
            }),
            new TableCell({
              width: { size: 3408, type: WidthType.DXA },
              borders: NO_CELL_BORDERS,
              margins: { top: 0, bottom: 0, left: 20, right: 20 },
              children: [
                faPara([faRun('نام مصحح :', { bold: true, size: 22 })], {
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 20,
                }),
                faPara([faRun('تاریخ و امضاء:', { bold: true, size: 22 })], {
                  alignment: AlignmentType.CENTER,
                }),
              ],
            }),
            new TableCell({
              width: { size: 3408, type: WidthType.DXA },
              borders: NO_CELL_BORDERS,
              margins: { top: 0, bottom: 0, left: 20, right: 20 },
              children: [
                faPara([faRun('نمره با عدد:', { bold: true, size: 22 })], {
                  alignment: AlignmentType.CENTER,
                  spacingAfter: 20,
                }),
                faPara([faRun('نمره با حروف:', { bold: true, size: 22 })], {
                  alignment: AlignmentType.CENTER,
                }),
              ],
            }),
            new TableCell({
              width: { size: 1800, type: WidthType.DXA },
              borders: NO_CELL_BORDERS,
              children: [faPara([faRun(' ')], { spacingAfter: 0 })],
            }),
          ],
        }),
      ],
    });
    rows.push(
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            columnSpan: 11,
            width: { size: 10546, type: WidthType.DXA },
            margins: graderPad,
            children: [singleInnerTbl, buildTinyTrailingPara()],
          }),
        ],
      })
    );
  } else if (classicGraderMode === 'double') {
    const halfW = 5273; // exact 50% of 10546
    const innerHalfW = 5143; // 5273 - 65 - 65
    const buildGraderHalfInnerTable = () =>
      new Table({
        width: { size: innerHalfW, type: WidthType.DXA },
        columnWidths: [2572, 2571],
        indent: { size: 0, type: WidthType.DXA },
        visuallyRightToLeft: true,
        layout: TableLayoutType.FIXED,
        borders: NO_BORDERS,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 2572, type: WidthType.DXA },
                borders: NO_CELL_BORDERS,
                margins: { top: 0, bottom: 0, left: 20, right: 0 },
                children: [
                  faPara([faRun('نام مصحح :', { bold: true, size: 22 })], { spacingAfter: 20 }),
                  faPara([faRun('تاریخ و امضاء:', { bold: true, size: 22 })]),
                ],
              }),
              new TableCell({
                width: { size: 2571, type: WidthType.DXA },
                borders: NO_CELL_BORDERS,
                margins: { top: 0, bottom: 0, left: 0, right: 20 },
                children: [
                  faPara([faRun('نمره با عدد:', { bold: true, size: 22 })], { spacingAfter: 20 }),
                  faPara([faRun('نمره با حروف:', { bold: true, size: 22 })]),
                ],
              }),
            ],
          }),
        ],
      });

    rows.push(
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            columnSpan: 6,
            width: { size: halfW, type: WidthType.DXA },
            margins: graderPad,
            children: [buildGraderHalfInnerTable(), buildTinyTrailingPara()],
          }),
          new TableCell({
            columnSpan: 5,
            width: { size: halfW, type: WidthType.DXA },
            margins: graderPad,
            children: [buildGraderHalfInnerTable(), buildTinyTrailingPara()],
          }),
        ],
      })
    );
  }

  return rows;
}

function buildHeaderTable(
  header: ExamHeaderConfig,
  pageNumberLabel: string,
  totalPagesLabel: string,
  sheetTitleOverride?: string,
  questionCount?: number,
  totalScoreLabel?: string
): Table {
  if (isModernSheetTemplate(header.headerTemplate)) {
    return buildModernHeaderTableForDocx(
      header,
      pageNumberLabel,
      totalPagesLabel,
      questionCount,
      totalScoreLabel,
      sheetTitleOverride
    );
  }
  if (header.headerTemplate === 'logo_exam') {
    return buildLogoExamHeaderTable(header, totalPagesLabel, sheetTitleOverride);
  }
  if (header.headerTemplate === 'highschool') {
    return buildHighschoolHeaderTable(header, pageNumberLabel, totalPagesLabel);
  }

  return new Table({
    width: { size: USABLE_WIDTH_TWIPS, type: WidthType.DXA },
    columnWidths: [...UNIFIED_COL_WIDTHS],
    alignment: AlignmentType.CENTER,
    indent: { size: 0, type: WidthType.DXA },
    visuallyRightToLeft: true,
    layout: TableLayoutType.FIXED,
    borders: TABLE_BORDERS,
    rows: buildClassicUnifiedHeaderRows(header, pageNumberLabel, totalPagesLabel),
  });
}

function buildTitleRow(
  questionsColTitle: string,
  repeatAsTableHeader: boolean,
  scoreColLabel = 'نمره',
  unifiedSpan = false
): TableRow {
  return new TableRow({
    tableHeader: repeatAsTableHeader,
    cantSplit: true,
    children: [
      new TableCell({
        columnSpan: unifiedSpan ? 1 : undefined,
        width: { size: QUESTION_COL_WIDTHS[0], type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        shading: { fill: 'F8FAFC', type: ShadingType.CLEAR, color: 'auto' },
        margins: { top: 60, bottom: 60, left: 30, right: 30 }, // 3pt top/bottom
        children: [
          faPara([faRun('ردیف', { bold: true, size: 22 })], {
            alignment: AlignmentType.CENTER,
          }),
        ],
      }),
      new TableCell({
        columnSpan: unifiedSpan ? 9 : undefined,
        width: { size: QUESTION_COL_WIDTHS[1], type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        shading: { fill: 'F8FAFC', type: ShadingType.CLEAR, color: 'auto' },
        margins: { top: 60, bottom: 60, left: 85, right: 85 }, // 3pt top/bottom
        children: [
          faPara(mixedRuns(questionsColTitle, { bold: true, faSize: 22, enSize: 20 }), {
            alignment: AlignmentType.CENTER,
          }),
        ],
      }),
      new TableCell({
        columnSpan: unifiedSpan ? 1 : undefined,
        width: { size: QUESTION_COL_WIDTHS[2], type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        shading: { fill: 'F8FAFC', type: ShadingType.CLEAR, color: 'auto' },
        margins: { top: 60, bottom: 60, left: 30, right: 30 }, // 3pt top/bottom
        children: [
          faPara([faRun(scoreColLabel, { bold: true, size: 22 })], {
            alignment: AlignmentType.CENTER,
          }),
        ],
      }),
    ],
  });
}

function buildFooterRow(
  footerMessage: string,
  totalScore: string,
  isHighschoolTpl = false,
  unifiedSpan = false
): TableRow {
  const middleChildren: (Paragraph | Table)[] = isHighschoolTpl
    ? [
        new Table({
          width: { size: QUESTION_COL_WIDTHS[1] - 170, type: WidthType.DXA },
          columnWidths: [QUESTION_COL_WIDTHS[1] - 1570, 1400],
          visuallyRightToLeft: true,
          layout: TableLayoutType.FIXED,
          borders: NO_BORDERS,
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: QUESTION_COL_WIDTHS[1] - 1570, type: WidthType.DXA },
                  borders: NO_CELL_BORDERS,
                  margins: { top: 0, bottom: 0, left: 20, right: 20 },
                  children: [
                    faPara([faRun(toPersianDigits(footerMessage), { bold: true, size: 23 })], {
                      alignment: AlignmentType.CENTER,
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: 1400, type: WidthType.DXA },
                  borders: NO_CELL_BORDERS,
                  margins: { top: 0, bottom: 0, left: 10, right: 20 },
                  children: [
                    faPara([faRun('جمع بارم :', { bold: true, size: 23 })], {
                      alignment: AlignmentType.LEFT,
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        buildTinyTrailingPara(),
      ]
    : [
        faPara([faRun(toPersianDigits(footerMessage), { bold: true, size: 23 })], {
          alignment: AlignmentType.CENTER,
        }),
      ];

  return new TableRow({
    cantSplit: true,
    children: [
      new TableCell({
        columnSpan: unifiedSpan ? 1 : undefined,
        width: { size: QUESTION_COL_WIDTHS[0], type: WidthType.DXA },
        margins: { top: 60, bottom: 60, left: 30, right: 30 }, // 3pt top/bottom
        children: [faPara([faRun('', { size: 23 })])],
      }),
      new TableCell({
        columnSpan: unifiedSpan ? 9 : undefined,
        width: { size: QUESTION_COL_WIDTHS[1], type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        margins: { top: 60, bottom: 60, left: 85, right: 85 }, // 3pt top/bottom
        children: middleChildren,
      }),
      new TableCell({
        columnSpan: unifiedSpan ? 1 : undefined,
        width: { size: QUESTION_COL_WIDTHS[2], type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        margins: { top: 60, bottom: 60, left: 30, right: 30 }, // 3pt top/bottom
        children: [
          faPara([faRun(totalScore, { bold: true, size: 23 })], {
            alignment: AlignmentType.CENTER,
          }),
        ],
      }),
    ],
  });
}

function buildCaptionParagraph(
  caption: string,
  alignment: (typeof AlignmentType)[keyof typeof AlignmentType],
  captionAlign?: 'auto' | 'right' | 'center' | 'left'
): Paragraph {
  const trimmed = caption.trim();
  const explicitAlign =
    captionAlign === 'right' || captionAlign === 'center' || captionAlign === 'left'
      ? captionAlign
      : null;
  const autoIsEn =
    (isPrimarilyEnglish(trimmed) || /^[0-9.\s_\-:()]+$/.test(trimmed)) && !hasMathFormula(trimmed);
  const useEnCaption = explicitAlign === 'left' || (!explicitAlign && autoIsEn);
  const targetAlign =
    explicitAlign === 'right'
      ? AlignmentType.RIGHT
      : explicitAlign === 'center'
        ? AlignmentType.CENTER
        : explicitAlign === 'left'
          ? AlignmentType.LEFT
          : useEnCaption
            ? AlignmentType.LEFT
            : alignment;

  if (useEnCaption) {
    const enNormalized = trimmed.replace(/[۰-۹٠-٩]/g, (ch) => {
      const fa = '۰۱۲۳۴۵۶۷۸۹';
      const ar = '٠١٢٣٤٥٦٧٨٩';
      const fi = fa.indexOf(ch);
      if (fi >= 0) return String(fi);
      const ai = ar.indexOf(ch);
      return ai >= 0 ? String(ai) : ch;
    });
    return enPara(
      buildRichParagraphChildren(enNormalized, { defaultBold: false, forceEnglish: true, enSize: 18 }),
      {
        alignment: targetAlign,
        spacingBefore: 20,
        spacingAfter: 20,
      }
    );
  }
  return faPara(
    buildRichParagraphChildren(trimmed, {
      defaultBold: false,
      faSize: 19,
      enSize: 18,
    }),
    {
      alignment: targetAlign,
      spacingBefore: 20,
      spacingAfter: 20,
    }
  );
}

async function buildAfterTextParagraphs(afterText: string): Promise<(Paragraph | Table)[]> {
  const blocks: (Paragraph | Table)[] = [];
  for (const line of afterText.split('\n')) {
    if (!line.trim()) {
      blocks.push(new Paragraph({ spacing: { before: 20, after: 20 }, children: [] }));
      continue;
    }
    if (line.includes('[[TABLE')) {
      for (const part of splitTextWithInlineTables(line)) {
        if (part.type === 'table' && part.spec) {
          blocks.push(await buildSingleDocxTableFromSpec(part.spec, INNER_BODY_TWIPS));
          blocks.push(buildTinyTrailingPara());
        } else if (part.text && part.text.trim()) {
          const pIsEn = isPrimarilyEnglish(part.text);
          blocks.push(
            pIsEn
              ? enPara(
                  buildRichParagraphChildren(part.text, { defaultBold: false, forceEnglish: !hasMathFormula(part.text), enSize: 20 }),
                  { spacingBefore: 12, spacingAfter: 14 }
                )
              : faPara(
                  buildRichParagraphChildren(part.text, { defaultBold: false, faSize: 23, enSize: 20 }),
                  { spacingBefore: 12, spacingAfter: 16 }
                )
          );
        }
      }
      continue;
    }
    const lineIsEn = isPrimarilyEnglish(line);
    const lineHasBold = hasExplicitBoldMarkup(line);
    if (lineIsEn && !hasMathFormula(line) && !lineHasBold) {
      blocks.push(
        enPara(
          buildRichParagraphChildren(line, { defaultBold: false, forceEnglish: true, enSize: 20 }),
          { spacingBefore: 12, spacingAfter: 14 }
        )
      );
    } else if (lineIsEn) {
      blocks.push(
        enPara(
          buildRichParagraphChildren(line, { defaultBold: false, forceEnglish: false, enSize: 20 }),
          { spacingBefore: 12, spacingAfter: 14 }
        )
      );
    } else {
      blocks.push(
        faPara(
          buildRichParagraphChildren(line, { defaultBold: false, faSize: 23, enSize: 20 }),
          { spacingBefore: 12, spacingAfter: 16 }
        )
      );
    }
  }
  return blocks;
}

async function buildCellRichParagraph(
  cellVal: string,
  opts: { isHeader: boolean; isLtrTable: boolean; cellIsEn: boolean; cellAlign: (typeof AlignmentType)[keyof typeof AlignmentType]; maxCellPx: number }
): Promise<Paragraph> {
  const { isHeader, cellIsEn, cellAlign, maxCellPx } = opts;
  const tokens = parseRichTextLine(cellVal, {
    defaultBold: isHeader && !hasExplicitBoldMarkup(cellVal),
    forceEnglish: cellIsEn,
  });
  if (tokens.length === 0) {
    return faPara([faRun('\u00A0', { size: 22 })], {
      alignment: cellAlign,
      spacingBefore: 14,
      spacingAfter: 14,
    });
  }

  const imageTokens = tokens.filter((t) => t.type === 'image');
  const nonImageTokens = tokens.filter((t) => t.type !== 'image');
  const orderedTokens = imageTokens.length > 0 ? [...imageTokens, ...nonImageTokens] : tokens;

  const children: (TextRun | DocxMath | ImageRun)[] = [];
  let insertedBreakAfterImgs = false;
  for (const tok of orderedTokens) {
    if (tok.type === 'image') {
      try {
        const prepared = await prepareImageForDocx({ dataUrl: tok.dataUrl });
        const renderedW = Math.min(maxCellPx, Math.max(24, tok.width));
        const aspect = prepared.naturalWidth > 0 ? prepared.naturalHeight / prepared.naturalWidth : 0.7;
        const renderedH = Math.max(18, Math.round(renderedW * aspect));
        children.push(
          new ImageRun({
            type: prepared.type,
            data: prepared.bytes,
            transformation: { width: renderedW, height: renderedH },
          })
        );
      } catch {
        // ignore unreadable inline cell image
      }
      continue;
    }
    if (imageTokens.length > 0 && !insertedBreakAfterImgs) {
      if (tok.type !== 'text' || tok.text.trim() !== '') {
        children.push(new TextRun({ text: '', break: 1 }));
        insertedBreakAfterImgs = true;
      } else {
        continue;
      }
    }
    if (tok.type === 'math') {
      children.push(buildDocxOmmlMath(tok.latex));
      continue;
    }
    if (tok.isEnglish) {
      children.push(
        enRun(tok.text, {
          bold: tok.bold,
          underline: tok.underline,
          size: 19,
          paraLtr: cellIsEn,
        })
      );
    } else {
      children.push(
        faRun(formatExamDigits(tok.text, activeUseEnglishDigits), {
          bold: tok.bold,
          underline: tok.underline,
          size: 22,
        })
      );
    }
  }

  return new Paragraph({
    bidirectional: !cellIsEn,
    alignment: cellAlign,
    spacing: {
      before: 14,
      after: 14,
      line: calcWordLineVal(activeDensityMetrics.wordLineMultiple, activeQuestionLineSpacing),
      lineRule: LineRuleType.AUTO,
    },
    children: children.length > 0 ? children : [faRun('\u00A0', { size: 22 })],
  });
}

async function buildSingleDocxTableFromSpec(
  spec: Pick<InlineTableSpec, 'cells' | 'cols' | 'widthPercent' | 'align' | 'headerRow' | 'direction' | 'cellAlign' | 'outerBorder' | 'innerBorder' | 'merges'>,
  containerTwips = INNER_BODY_TWIPS
): Promise<Table> {
  const cols = Math.max(1, spec.cells[0]?.length || spec.cols || 1);
  const pct = Math.min(100, Math.max(25, spec.widthPercent || 100));
  const isLtrTable = spec.direction === 'ltr';
  const hasOuter = spec.outerBorder !== false;
  const hasInner = spec.innerBorder !== false;
  const explicitCa =
    spec.cellAlign === 'right' || spec.cellAlign === 'center' || spec.cellAlign === 'left'
      ? spec.cellAlign
      : null;
  const totalTwips = Math.max(1400, Math.round((containerTwips * pct) / 100));
  const baseColW = Math.floor(totalTwips / cols);
  const colWidths = Array.from({ length: cols }, (_, i) =>
    i === cols - 1 ? totalTwips - baseColW * (cols - 1) : baseColW
  );
  const dropDummyHdr = !spec.headerRow && spec.cells.length > 1 && isDummyHeaderRow(spec.cells[0]);
  const effectiveCells = dropDummyHdr ? spec.cells.slice(1) : spec.cells;
  const effectiveMerges = dropDummyHdr
    ? (spec.merges ?? [])
        .map((m) => {
          if (m.r === 0 && m.rs <= 1) return null;
          if (m.r === 0) return { ...m, r: 0, rs: m.rs - 1 };
          return { ...m, r: m.r - 1 };
        })
        .filter((m): m is NonNullable<typeof m> => m !== null)
    : spec.merges;
  const mergeMap = buildTableMergeMap(effectiveCells.length, cols, effectiveMerges);
  const tblAlign =
    spec.align === 'right'
      ? AlignmentType.RIGHT
      : spec.align === 'left'
        ? AlignmentType.LEFT
        : AlignmentType.CENTER;

  const borders = {
    top: hasOuter ? BORDER_BLACK : BORDER_NIL,
    bottom: hasOuter ? BORDER_BLACK : BORDER_NIL,
    left: hasOuter ? BORDER_BLACK : BORDER_NIL,
    right: hasOuter ? BORDER_BLACK : BORDER_NIL,
    insideHorizontal: hasInner ? BORDER_BLACK : BORDER_NIL,
    insideVertical: hasInner ? BORDER_BLACK : BORDER_NIL,
  };

  const rows: TableRow[] = [];
  for (let rIdx = 0; rIdx < effectiveCells.length; rIdx++) {
    const row = effectiveCells[rIdx];
    const isHeader = Boolean(spec.headerRow && rIdx === 0);
    const cellNodes: TableCell[] = [];
    for (let cIdx = 0; cIdx < cols; cIdx++) {
      const owner = mergeMap.findOwner(rIdx, cIdx);
      if (owner && cIdx !== owner.c) {
        // Horizontal continuation inside a merged cell is represented by columnSpan on owner.c
        continue;
      }
      const isVContinue = Boolean(owner && rIdx > owner.r && cIdx === owner.c);
      const colSpan = owner ? owner.cs : 1;
      const isVRestart = Boolean(owner && rIdx === owner.r && owner.rs > 1);
      let spanWidth = 0;
      for (let k = cIdx; k < Math.min(cols, cIdx + colSpan); k++) {
        spanWidth += colWidths[k];
      }
      if (isVContinue) {
        cellNodes.push(
          new TableCell({
            width: { size: spanWidth, type: WidthType.DXA },
            columnSpan: colSpan > 1 ? colSpan : undefined,
            verticalMerge: VerticalMergeType.CONTINUE,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 0, bottom: 0, left: 45, right: 45 },
            children: [new Paragraph({ text: '', spacing: { before: 0, after: 0 } })],
          })
        );
        continue;
      }

      const rawCellVal = row[cIdx] ?? '';
      const useEnDigitsCell = isLtrTable || explicitCa === 'left';
      const cellVal = useEnDigitsCell ? normalizeDigitsForSearch(rawCellVal) : rawCellVal;
      const textOnly = stripInlineCellImages(cellVal);
      const cellIsEn = isLtrTable || (isPrimarilyEnglish(textOnly) && !hasMathFormula(textOnly));
      const resolvedCa = explicitCa || (isLtrTable && !isHeader ? 'left' : 'center');
      const cellAlign =
        resolvedCa === 'right'
          ? AlignmentType.RIGHT
          : resolvedCa === 'left'
            ? AlignmentType.LEFT
            : AlignmentType.CENTER;
      const maxCellPx = Math.max(40, Math.round(spanWidth / 15) - 12);
      const para = await buildCellRichParagraph(cellVal, {
        isHeader,
        isLtrTable,
        cellIsEn,
        cellAlign,
        maxCellPx,
      });

      cellNodes.push(
        new TableCell({
          width: { size: spanWidth, type: WidthType.DXA },
          columnSpan: colSpan > 1 ? colSpan : undefined,
          verticalMerge: isVRestart ? VerticalMergeType.RESTART : undefined,
          verticalAlign: VerticalAlign.CENTER,
          shading: isHeader
            ? { fill: 'F2F2F2', type: ShadingType.CLEAR, color: 'auto' }
            : undefined,
          margins: { top: 36, bottom: 36, left: 45, right: 45 },
          children: [para],
        })
      );
    }
    rows.push(
      new TableRow({
        cantSplit: true,
        height: { value: 360, rule: HeightRule.ATLEAST },
        children: cellNodes,
      })
    );
  }

  return new Table({
    width: { size: totalTwips, type: WidthType.DXA },
    columnWidths: colWidths,
    alignment: tblAlign,
    visuallyRightToLeft: !isLtrTable,
    layout: TableLayoutType.FIXED,
    borders,
    rows,
  });
}

async function buildQuestionEmbeddedTables(tables?: QuestionTable[]): Promise<Table[]> {
  if (!tables || tables.length === 0) return [];
  const out: Table[] = [];

  for (const tbl of tables) {
    if (!tbl.cells || tbl.cells.length === 0) continue;
    out.push(await buildSingleDocxTableFromSpec(tbl, INNER_BODY_TWIPS));
  }
  return out;
}

async function buildTightAlignedImageBlock(
  img: QuestionImage,
  maxWidthPx: number,
  containerTwips: number,
  forcedAlign?: (typeof AlignmentType)[keyof typeof AlignmentType]
): Promise<Paragraph | Table | null> {
  try {
    const prepared = await prepareImageForDocx(img);
    const renderedW = Math.min(maxWidthPx, Math.max(40, Math.round(img.width || 240)));
    const aspect =
      prepared.naturalWidth > 0 ? prepared.naturalHeight / prepared.naturalWidth : 0.7;
    const renderedH = Math.max(20, Math.round(renderedW * aspect));
    const align =
      forcedAlign ??
      (img.align === 'right'
        ? AlignmentType.RIGHT
        : img.align === 'left'
          ? AlignmentType.LEFT
          : AlignmentType.CENTER);

    const hasCap = Boolean(img.caption && img.caption.trim());
    const imgPara = new Paragraph({
      alignment: hasCap ? AlignmentType.CENTER : align,
      spacing: { before: 35, after: hasCap ? 15 : 35 },
      children: [
        new ImageRun({
          type: prepared.type,
          data: prepared.bytes,
          transformation: {
            width: renderedW,
            height: renderedH,
          },
        }),
      ],
    });

    if (!hasCap) {
      return imgPara;
    }

    // Wrap image + caption inside a tight borderless box of the exact image width so the caption
    // is ALWAYS centered strictly underneath its own image even when the image is right/left aligned!
    const boxTwips = Math.min(containerTwips, Math.max(1200, renderedW * 15 + 120));
    return new Table({
      width: { size: boxTwips, type: WidthType.DXA },
      columnWidths: [boxTwips],
      alignment: align,
      visuallyRightToLeft: true,
      layout: TableLayoutType.FIXED,
      borders: NO_BORDERS,
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: boxTwips, type: WidthType.DXA },
              borders: NO_CELL_BORDERS,
              margins: { top: 0, bottom: 10, left: 20, right: 20 },
              children: [imgPara, buildCaptionParagraph(img.caption || '', AlignmentType.CENTER, img.captionAlign)],
            }),
          ],
        }),
      ],
    });
  } catch {
    return null;
  }
}

function buildMatchingDocxTable(matching?: MatchingBlock | null): Table | null {
  if (!matching || !matching.enabled) return null;
  const rightItems = matching.rightItems ?? [];
  const leftItems = matching.leftItems ?? [];
  const rowCount = Math.max(rightItems.length, leftItems.length);
  if (rowCount === 0) return null;

  const autoIsLtr = [...rightItems, ...leftItems].some((t) => isPrimarilyEnglish(t || ''));
  const isLtr =
    matching.direction === 'ltr'
      ? true
      : matching.direction === 'rtl'
        ? false
        : autoIsLtr;

  const rawWp = Number(matching.widthPercent);
  const wp =
    rawWp === 35 || rawWp === 50 || rawWp === 75 || rawWp === 100 || rawWp === 0 ? rawWp : 0;
  // Compact fit defaults to ~74% of INNER_BODY_TWIPS unless user selects 35/50/75/100
  const effectivePct = wp === 0 ? 74 : wp;
  const tblTotalW = Math.max(3600, Math.round((INNER_BODY_TWIPS * effectivePct) / 100));
  const alignVal =
    matching.align === 'left' || matching.align === 'center' || matching.align === 'right'
      ? matching.align
      : isLtr
        ? 'left'
        : 'right';
  const tblAlign =
    alignVal === 'center'
      ? AlignmentType.CENTER
      : alignVal === 'left'
        ? AlignmentType.LEFT
        : AlignmentType.RIGHT;

  const hasOuter = matching.outerBorder === true;
  const hasInner = matching.innerBorder === true;
  const innerCellBorders = hasInner
    ? { top: BORDER_BLACK, bottom: BORDER_BLACK, left: BORDER_BLACK, right: BORDER_BLACK }
    : NO_CELL_BORDERS;
  const tblBorders = {
    top: hasOuter ? BORDER_BLACK : BORDER_NIL,
    bottom: hasOuter ? BORDER_BLACK : BORDER_NIL,
    left: hasOuter ? BORDER_BLACK : BORDER_NIL,
    right: hasOuter ? BORDER_BLACK : BORDER_NIL,
    insideHorizontal: hasInner ? BORDER_BLACK : BORDER_NIL,
    insideVertical: hasInner ? BORDER_BLACK : BORDER_NIL,
  };

  // 5 columns: Col1 Text | Col1 Dot | Compact Gap | Col2 Dot | Col2 Text
  const dotW = 320;
  const gapW = Math.min(920, Math.max(640, Math.round(tblTotalW * 0.12)));
  const colTextW = Math.max(1200, Math.floor((tblTotalW - dotW * 2 - gapW) / 2));
  const colW = [colTextW, dotW, tblTotalW - colTextW * 2 - dotW * 2, dotW, colTextW];
  const rows: TableRow[] = [];

  const textAlign = isLtr ? AlignmentType.LEFT : AlignmentType.RIGHT;

  if (matching.showTitles === true) {
    const titleBorder = hasInner
      ? { top: BORDER_BLACK, bottom: BORDER_BLACK, left: BORDER_BLACK, right: BORDER_BLACK }
      : {
          top: BORDER_NONE,
          left: BORDER_NONE,
          right: BORDER_NONE,
          bottom: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' },
        };
    rows.push(
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            columnSpan: 2,
            width: { size: colW[0] + colW[1], type: WidthType.DXA },
            borders: titleBorder,
            shading: hasInner ? { type: ShadingType.CLEAR, fill: 'F8FAFC', color: 'auto' } : undefined,
            margins: { top: 30, bottom: 40, left: 50, right: 50 },
            children: [
              faPara(
                [
                  faRun(
                    formatExamDigits(
                      matching.rightTitle || (isLtr ? 'A' : 'ستون اول'),
                      activeUseEnglishDigits || isLtr
                    ),
                    { bold: true, size: 22 }
                  ),
                ],
                { alignment: hasInner ? AlignmentType.CENTER : textAlign, spacingAfter: 0 }
              ),
            ],
          }),
          new TableCell({
            width: { size: colW[2], type: WidthType.DXA },
            borders: innerCellBorders,
            shading: hasInner ? { type: ShadingType.CLEAR, fill: 'F8FAFC', color: 'auto' } : undefined,
            children: [faPara([faRun(' ')], { spacingAfter: 0 })],
          }),
          new TableCell({
            columnSpan: 2,
            width: { size: colW[3] + colW[4], type: WidthType.DXA },
            borders: titleBorder,
            shading: hasInner ? { type: ShadingType.CLEAR, fill: 'F8FAFC', color: 'auto' } : undefined,
            margins: { top: 30, bottom: 40, left: 50, right: 50 },
            children: [
              faPara(
                [
                  faRun(
                    formatExamDigits(
                      matching.leftTitle || (isLtr ? 'B' : 'ستون دوم'),
                      activeUseEnglishDigits || isLtr
                    ),
                    { bold: true, size: 22 }
                  ),
                ],
                { alignment: hasInner ? AlignmentType.CENTER : textAlign, spacingAfter: 0 }
              ),
            ],
          }),
        ],
      })
    );
  }

  for (let i = 0; i < rowCount; i++) {
    const rText = rightItems[i];
    const lText = leftItems[i];
    const rLabel =
      rText !== undefined
        ? formatExamDigits(
            formatMatchingLabel(matching.rightStyle, i),
            activeUseEnglishDigits || isLtr
          )
        : '';
    const lLabel =
      lText !== undefined
        ? formatExamDigits(
            formatMatchingLabel(matching.leftStyle, i),
            activeUseEnglishDigits || isLtr
          )
        : '';

    const buildItemPara = (label: string, text: string) => {
      const isEn = isLtr || (isPrimarilyEnglish(text) && !hasMathFormula(text));
      const runs = buildRichParagraphChildren(text, {
        defaultBold: false,
        forceEnglish: isEn,
        faSize: 22,
        enSize: 20,
      });
      const prefixRuns = label
        ? [isEn ? enRun(`${label} `, { bold: true, size: 20 }) : faRun(`${label} `, { bold: true, size: 22 })]
        : [];
      return new Paragraph({
        bidirectional: !isEn,
        alignment: isEn ? AlignmentType.LEFT : AlignmentType.RIGHT,
        spacing: { before: 14, after: 14 },
        children: [...prefixRuns, ...runs],
      });
    };

    const dotRightBorder = hasInner
      ? { top: BORDER_BLACK, bottom: BORDER_BLACK, left: BORDER_BLACK, right: BORDER_NIL }
      : NO_CELL_BORDERS;
    const textRightBorder = hasInner
      ? { top: BORDER_BLACK, bottom: BORDER_BLACK, left: BORDER_NIL, right: BORDER_BLACK }
      : NO_CELL_BORDERS;
    const dotLeftBorder = hasInner
      ? { top: BORDER_BLACK, bottom: BORDER_BLACK, left: BORDER_NIL, right: BORDER_BLACK }
      : NO_CELL_BORDERS;
    const textLeftBorder = hasInner
      ? { top: BORDER_BLACK, bottom: BORDER_BLACK, left: BORDER_BLACK, right: BORDER_NIL }
      : NO_CELL_BORDERS;

    rows.push(
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: colW[0], type: WidthType.DXA },
            borders: textRightBorder,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 26, bottom: 26, left: 30, right: 45 },
            children: [rText !== undefined ? buildItemPara(rLabel, rText) : faPara([faRun(' ')])],
          }),
          new TableCell({
            width: { size: colW[1], type: WidthType.DXA },
            borders: dotRightBorder,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 26, bottom: 26, left: 8, right: 8 },
            children: [
              faPara([faRun(rText !== undefined ? '●' : ' ', { bold: true, size: 20 })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 0,
              }),
            ],
          }),
          new TableCell({
            width: { size: colW[2], type: WidthType.DXA },
            borders: innerCellBorders,
            children: [faPara([faRun(' ')], { spacingAfter: 0 })],
          }),
          new TableCell({
            width: { size: colW[3], type: WidthType.DXA },
            borders: dotLeftBorder,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 26, bottom: 26, left: 8, right: 8 },
            children: [
              faPara([faRun(lText !== undefined ? '●' : ' ', { bold: true, size: 20 })], {
                alignment: AlignmentType.CENTER,
                spacingAfter: 0,
              }),
            ],
          }),
          new TableCell({
            width: { size: colW[4], type: WidthType.DXA },
            borders: textLeftBorder,
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 26, bottom: 26, left: 45, right: 30 },
            children: [lText !== undefined ? buildItemPara(lLabel, lText) : faPara([faRun(' ')])],
          }),
        ],
      })
    );
  }

  return new Table({
    width: { size: tblTotalW, type: WidthType.DXA },
    columnWidths: colW,
    alignment: tblAlign,
    visuallyRightToLeft: !isLtr,
    layout: TableLayoutType.FIXED,
    borders: tblBorders,
    rows,
  });
}

async function buildQuestionImagesAndAfterBlocks(
  q: ExamQuestion,
  promptIsEn: boolean
): Promise<(Paragraph | Table)[]> {
  const imgs = (q.images ?? []).filter((im) => !im.slot || im.slot === 'question');
  const hasAfterText = Boolean(q.afterImagesText && q.afterImagesText.trim());
  if (imgs.length === 0) {
    return hasAfterText ? await buildAfterTextParagraphs(q.afterImagesText || '') : [];
  }

  const layout = resolveQuestionImageLayout(q);
  const blocks: (Paragraph | Table)[] = [];

  // Special case: Vertical stack with afterImagesText positioned BESIDE the stacked images
  if (layout === 'stack' && q.afterImagesPosition === 'beside' && hasAfterText) {
    const maxImgPx = Math.min(
      320,
      Math.max(80, ...imgs.map((im) => Math.round(im.width || 160)))
    );
    const imgColTwips = Math.min(
      Math.floor(INNER_BODY_TWIPS * 0.5),
      Math.max(2000, maxImgPx * 15 + 220)
    );
    const txtColTwips = INNER_BODY_TWIPS - imgColTwips;

    const imgCellChildren: (Paragraph | Table)[] = [];
    for (const img of imgs) {
      const blk = await buildTightAlignedImageBlock(
        img,
        maxImgPx,
        imgColTwips - 80,
        AlignmentType.CENTER
      );
      if (blk) imgCellChildren.push(blk);
    }
    if (imgCellChildren.length === 0) imgCellChildren.push(faPara([faRun(' ')]));

    const txtCellChildren = await buildAfterTextParagraphs(q.afterImagesText || '');
    if (txtCellChildren.length === 0) txtCellChildren.push(faPara([faRun(' ')]));

    blocks.push(
      new Table({
        width: { size: INNER_BODY_TWIPS, type: WidthType.DXA },
        columnWidths: [imgColTwips, txtColTwips],
        visuallyRightToLeft: true,
        layout: TableLayoutType.FIXED,
        borders: NO_BORDERS,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: imgColTwips, type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                borders: NO_CELL_BORDERS,
                margins: { top: 20, bottom: 20, left: 60, right: 20 },
                children: imgCellChildren,
              }),
              new TableCell({
                width: { size: txtColTwips, type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                borders: NO_CELL_BORDERS,
                margins: { top: 20, bottom: 20, left: 20, right: 60 },
                children: txtCellChildren,
              }),
            ],
          }),
        ],
      })
    );
    return blocks;
  }

  // Row (2+ images) or Free layout
  if ((layout === 'row' && imgs.length > 1) || layout === 'free') {
    let rowsOfImages: QuestionImage[][] = [];
    if (layout === 'free') {
      const sorted = [...imgs].sort((a, b) => {
        const yDiff = (a.offsetY ?? 0) - (b.offsetY ?? 0);
        if (Math.abs(yDiff) > 50) return yDiff;
        return (a.offsetX ?? 0) - (b.offsetX ?? 0);
      });
      for (const img of sorted) {
        const lastRow = rowsOfImages[rowsOfImages.length - 1];
        if (
          lastRow &&
          lastRow.length < 4 &&
          Math.abs((img.offsetY ?? 0) - (lastRow[0].offsetY ?? 0)) <= 50
        ) {
          lastRow.push(img);
        } else {
          rowsOfImages.push([img]);
        }
      }
    } else {
      const perRow = Math.min(4, imgs.length);
      for (let i = 0; i < imgs.length; i += perRow) {
        rowsOfImages.push(imgs.slice(i, i + perRow));
      }
    }

    for (const chunk of rowsOfImages) {
      const cols = chunk.length;
      const colTwips = Math.floor(INNER_BODY_TWIPS / cols);
      const colWidths = Array.from({ length: cols }, (_, idx) =>
        idx === cols - 1 ? INNER_BODY_TWIPS - colTwips * (cols - 1) : colTwips
      );
      const maxImgPxInCol = Math.max(60, Math.floor(540 / cols) - 10);

      const cells: TableCell[] = [];
      for (let cIdx = 0; cIdx < cols; cIdx++) {
        const img = chunk[cIdx];
        const cellChildren: Paragraph[] = [];
        try {
          const prepared = await prepareImageForDocx(img);
          const requestedW = img.width ? Math.round(img.width) : maxImgPxInCol;
          const renderedW = Math.min(maxImgPxInCol, Math.max(40, requestedW));
          const aspect =
            prepared.naturalWidth > 0 ? prepared.naturalHeight / prepared.naturalWidth : 0.7;
          const renderedH = Math.max(20, Math.round(renderedW * aspect));

          cellChildren.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 30, after: 20 },
              children: [
                new ImageRun({
                  type: prepared.type,
                  data: prepared.bytes,
                  transformation: {
                    width: renderedW,
                    height: renderedH,
                  },
                }),
              ],
            })
          );
        } catch {
          // skip unreadable image
        }

        if (img.caption && img.caption.trim()) {
          cellChildren.push(buildCaptionParagraph(img.caption, AlignmentType.CENTER, img.captionAlign));
        }

        if (cellChildren.length === 0) {
          cellChildren.push(faPara([faRun(' ')]));
        }

        cells.push(
          new TableCell({
            width: { size: colWidths[cIdx], type: WidthType.DXA },
            verticalAlign: VerticalAlign.BOTTOM,
            borders: NO_CELL_BORDERS,
            margins: { top: 20, bottom: 20, left: 40, right: 40 },
            children: cellChildren,
          })
        );
      }

      blocks.push(
        new Table({
          width: { size: INNER_BODY_TWIPS, type: WidthType.DXA },
          columnWidths: colWidths,
          visuallyRightToLeft: layout === 'free' ? false : !promptIsEn,
          layout: TableLayoutType.FIXED,
          borders: NO_BORDERS,
          rows: [new TableRow({ cantSplit: true, children: cells })],
        })
      );
    }
  } else {
    // Stacked vertical mode OR single image (honors img.align right/center/left with tightly centered caption!)
    for (const img of imgs) {
      const blk = await buildTightAlignedImageBlock(img, 540, INNER_BODY_TWIPS);
      if (blk) blocks.push(blk);
    }
  }

  if (hasAfterText) {
    blocks.push(...(await buildAfterTextParagraphs(q.afterImagesText || '')));
  }

  return blocks;
}

async function buildQuestionContentChildren(
  q: ExamQuestion,
  opts?: { blankLineMode?: 'empty' | 'dotted' | 'box' }
): Promise<(Paragraph | Table)[]> {
  const contentChildren: (Paragraph | Table)[] = [];
  const promptIsEn = isPrimarilyEnglish(q.prompt);

  if (q.prompt.trim()) {
    const promptHasBold = hasExplicitBoldMarkup(q.prompt);
    const wrappedWholePrompt = autoWrapBareLatex(q.prompt);
    const promptUseEn = promptIsEn && !hasMathFormula(wrappedWholePrompt);
    const promptLines = q.prompt.split('\n');
    const hasOptionsFollowing = q.optionStyle !== 'none' && !isTrueFalseStyle(q.optionStyle);
    for (let lineIdx = 0; lineIdx < promptLines.length; lineIdx++) {
      const rawLine = promptLines[lineIdx];
      const special = parsePromptSpecialLine(rawLine);
      const line = autoWrapBareLatex(special.text);
      const isLastLine = lineIdx === promptLines.length - 1;
      const afterGap = isLastLine && hasOptionsFollowing && !q.codeBlock.trim() ? 24 : 0; // 1.2pt gap before options

      if (special.tfKind === 'fa' || special.tfKind === 'en') {
        const isEnTf = special.tfKind === 'en';
        contentChildren.push(
          isEnTf
            ? enPara(
                buildRichParagraphChildren(line, {
                  defaultBold: false,
                  forceEnglish: !hasMathFormula(line),
                  faSize: 23,
                  enSize: 20,
                }),
                { spacingBefore: 10, spacingAfter: afterGap }
              )
            : faPara(
                buildRichParagraphChildren(line, {
                  defaultBold: !promptHasBold,
                  forceEnglish: false,
                  faSize: 23,
                  enSize: 20,
                }),
                { spacingBefore: 10, spacingAfter: afterGap }
              )
        );
      } else if (special.align === 'center') {
        contentChildren.push(
          faPara(
            buildRichParagraphChildren(line, {
              defaultBold: true,
              forceEnglish: false,
              faSize: 23,
              enSize: 20,
            }),
            {
              alignment: AlignmentType.CENTER,
              spacingBefore: 10,
              spacingAfter: afterGap,
            }
          )
        );
      } else if (special.align === 'left' || promptIsEn) {
        contentChildren.push(
          enPara(
            buildRichParagraphChildren(line, {
              defaultBold: special.align === 'left' ? false : !promptHasBold,
              forceEnglish: special.align === 'left' ? !hasMathFormula(line) : promptUseEn,
              faSize: 23,
              enSize: 20,
            }),
            {
              spacingBefore: 0,
              spacingAfter: afterGap,
            }
          )
        );
      } else if (line.includes('[[TABLE')) {
        for (const part of splitTextWithInlineTables(line)) {
          if (part.type === 'table' && part.spec) {
            contentChildren.push(await buildSingleDocxTableFromSpec(part.spec, INNER_BODY_TWIPS));
            contentChildren.push(buildTinyTrailingPara());
          } else if (part.text && part.text.trim()) {
            contentChildren.push(
              faPara(
                buildRichParagraphChildren(autoWrapBareLatex(part.text), {
                  defaultBold: !promptHasBold,
                  forceEnglish: false,
                  faSize: 23,
                  enSize: 20,
                }),
                {
                  spacingBefore: 0,
                  spacingAfter: afterGap,
                }
              )
            );
          }
        }
      } else {
        contentChildren.push(
          faPara(
            buildRichParagraphChildren(line, {
              defaultBold: !promptHasBold,
              forceEnglish: false,
              faSize: 23,
              enSize: 20,
            }),
            {
              spacingBefore: 0,
              spacingAfter: afterGap,
            }
          )
        );
      }
    }
  }

  if (q.codeBlock.trim()) {
    const codeLines = q.codeBlock.split('\n');
    const hasOptionsFollowing = q.optionStyle !== 'none' && !isTrueFalseStyle(q.optionStyle);
    for (let lineIdx = 0; lineIdx < codeLines.length; lineIdx++) {
      const line = codeLines[lineIdx];
      const isLastLine = lineIdx === codeLines.length - 1;
      const lineAfter = isLastLine && hasOptionsFollowing ? 24 : 0;
      if (line.includes('[[TABLE')) {
        for (const part of splitTextWithInlineTables(line)) {
          if (part.type === 'table' && part.spec) {
            contentChildren.push(await buildSingleDocxTableFromSpec(part.spec, INNER_BODY_TWIPS));
            contentChildren.push(buildTinyTrailingPara());
          } else if (part.text && part.text.trim()) {
            const wrappedPart = autoWrapBareLatex(part.text);
            contentChildren.push(
              hasMathFormula(wrappedPart)
                ? enPara(
                    buildRichParagraphChildren(wrappedPart, {
                      forceEnglish: true,
                      enSize: 20,
                      faSize: 22,
                    }),
                    { spacingBefore: 0, spacingAfter: lineAfter }
                  )
                : enPara([enRun(part.text, { size: 20 })], {
                    spacingBefore: 0,
                    spacingAfter: lineAfter,
                  })
            );
          }
        }
      } else {
        const wrappedCodeLine = autoWrapBareLatex(line);
        contentChildren.push(
          hasMathFormula(wrappedCodeLine)
            ? enPara(
                buildRichParagraphChildren(wrappedCodeLine, {
                  forceEnglish: true,
                  enSize: 20,
                  faSize: 22,
                }),
                { spacingBefore: 0, spacingAfter: lineAfter }
              )
            : enPara([enRun(line || ' ', { size: 20 })], {
                spacingBefore: 0,
                spacingAfter: lineAfter,
              })
        );
      }
    }
  }

  // Per-Question Images + Optional Text Below/Beside Images
  const mediaBlocks = await buildQuestionImagesAndAfterBlocks(q, promptIsEn);
  contentChildren.push(...mediaBlocks);

  // Matching / Connecting Columns Block
  const matchingTbl = buildMatchingDocxTable(q.matching);
  if (matchingTbl) {
    contentChildren.push(matchingTbl);
    contentChildren.push(
      new Paragraph({
        spacing: { before: 10, after: 10, line: 40, lineRule: LineRuleType.EXACT },
        children: [],
      })
    );
  }

  // Embedded Question Tables
  const tableBlocks = await buildQuestionEmbeddedTables(q.tables);
  if (tableBlocks.length > 0) {
    tableBlocks.forEach((tbl) => {
      contentChildren.push(tbl);
      contentChildren.push(
        new Paragraph({
          spacing: { before: 10, after: 10, line: 40, lineRule: LineRuleType.EXACT },
          children: [],
        })
      );
    });
  }

  const isTrueFalse = isTrueFalseStyle(q.optionStyle);
  if (isTrueFalse) {
    // True/False option boxes are intentionally hidden on exam sheets.
  } else if (q.optionStyle !== 'none') {
    const labels = getOptionLabels(q.optionStyle);
    const optSlots: ('opt0' | 'opt1' | 'opt2' | 'opt3')[] = ['opt0', 'opt1', 'opt2', 'opt3'];
    const optImages = optSlots.map((slot) => (q.images ?? []).find((im) => im.slot === slot) || null);
    const visibleOptIndices = [0, 1, 2, 3].filter(
      (i) => (q.options[i] ?? '').trim().length > 0 || Boolean(optImages[i])
    );
    if (visibleOptIndices.length > 0) {
      const hasOptImg = visibleOptIndices.some((i) => Boolean(optImages[i]));
      const visibleTuple: [string, string, string, string] = [
        q.options[0] || '',
        q.options[1] || '',
        q.options[2] || '',
        q.options[3] || '',
      ];
      let layout = resolveOptionLayout(q.optionLayout, visibleTuple);
      if (hasOptImg && q.optionLayout === 'auto' && layout === 'row') {
        layout = 'grid';
      }
      if (visibleOptIndices.length === 1) {
        layout = 'stack';
      }
      const isEnOptions = q.optionStyle === 'abcd_en';
      const maxOptImgPx = layout === 'row' ? 110 : layout === 'grid' ? 185 : 260;
      const rowColCount = visibleOptIndices.length;
      const rowBaseW = Math.floor(INNER_BODY_TWIPS / Math.max(1, rowColCount));
      const rowColWidths =
        rowColCount === 4
          ? [...OPT_4_COL_WIDTHS]
          : Array.from({ length: rowColCount }, (_, pos) =>
              pos === rowColCount - 1 ? INNER_BODY_TWIPS - rowBaseW * (rowColCount - 1) : rowBaseW
            );

      const buildOptionCellChildren = async (optIdx: number): Promise<(Paragraph | Table)[]> => {
        const opt = q.options[optIdx] || '';
        const optIsEn = isPrimarilyEnglish(opt) && !hasMathFormula(opt);
        const isCorrectChoice = activeShowInlineKey && q.answer?.correctOption === optIdx;
        const rowPos = visibleOptIndices.indexOf(optIdx);
        const maxOptTwips =
          layout === 'row'
            ? (rowColWidths[rowPos] ?? OPT_4_COL_WIDTHS[0]) - 80
            : layout === 'grid'
              ? OPT_2_COL_WIDTHS[Math.max(0, rowPos) % 2] - 100
              : INNER_BODY_TWIPS - 100;

      const out: (Paragraph | Table)[] = [];
      if (opt.includes('[[TABLE')) {
        const parts = splitTextWithInlineTables(opt);
        let labelEmitted = false;
        for (const p of parts) {
          if (p.type === 'table' && p.spec) {
            if (!labelEmitted) {
              out.push(
                isEnOptions
                  ? enPara([enRun(`${labels[optIdx]}`, { bold: true, size: 20, color: isCorrectChoice ? '14532D' : undefined })], { spacingBefore: 0, spacingAfter: 10 })
                  : faPara([faRun(`${labels[optIdx]}`, { bold: true, size: 23, color: isCorrectChoice ? '14532D' : undefined })], { spacingBefore: 0, spacingAfter: 10 })
              );
              labelEmitted = true;
            }
            out.push(await buildSingleDocxTableFromSpec(p.spec, maxOptTwips));
            out.push(buildTinyTrailingPara());
          } else if (p.text && p.text.trim()) {
            const cRuns = buildRichParagraphChildren(p.text, {
              defaultBold: isCorrectChoice,
              forceEnglish: isPrimarilyEnglish(p.text) && !hasMathFormula(p.text),
              faSize: 23,
              enSize: 20,
            });
            const prefixRuns = !labelEmitted
              ? [
                  isEnOptions
                    ? enRun(`${labels[optIdx]} `, { bold: true, size: 20, color: isCorrectChoice ? '14532D' : undefined })
                    : faRun(`${labels[optIdx]} `, { bold: true, size: 23, color: isCorrectChoice ? '14532D' : undefined }),
                ]
              : [];
            labelEmitted = true;
            out.push(
              isEnOptions
                ? enPara([...prefixRuns, ...cRuns], { spacingBefore: 0, spacingAfter: 0 })
                : faPara([...prefixRuns, ...cRuns], { spacingBefore: 0, spacingAfter: 0 })
            );
          }
        }
      } else {
        const optChildren = opt.trim()
          ? buildRichParagraphChildren(opt, {
              defaultBold: isCorrectChoice,
              forceEnglish: optIsEn,
              faSize: 23,
              enSize: 20,
            })
          : [];
        const textPara = isEnOptions
          ? enPara(
              [
                enRun(`${labels[optIdx]} `, {
                  bold: true,
                  size: 20,
                  color: isCorrectChoice ? '14532D' : undefined,
                }),
                ...optChildren,
              ],
              {
                spacingBefore: 0,
                spacingAfter: 0,
              }
            )
          : faPara(
              [
                faRun(`${labels[optIdx]} `, {
                  bold: true,
                  size: 23,
                  color: isCorrectChoice ? '14532D' : undefined,
                }),
                ...optChildren,
              ],
              {
                spacingBefore: 0,
                spacingAfter: 0,
              }
            );
        out.push(textPara);
      }
      const optImg = optImages[optIdx];
      if (optImg) {
        try {
          const prepared = await prepareImageForDocx(optImg);
          const renderedW = Math.min(maxOptImgPx, Math.max(48, Math.round(optImg.width || maxOptImgPx)));
          const aspect =
            prepared.naturalWidth > 0 ? prepared.naturalHeight / prepared.naturalWidth : 0.7;
          const renderedH = Math.max(24, Math.round(renderedW * aspect));
          out.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 20, after: 20 },
              children: [
                new ImageRun({
                  type: prepared.type,
                  data: prepared.bytes,
                  transformation: { width: renderedW, height: renderedH },
                }),
              ],
            })
          );
        } catch {
          // ignore unreadable option image
        }
      }
      return out;
    };

    const optBlocksMap: Record<number, (Paragraph | Table)[]> = {};
    await Promise.all(
      visibleOptIndices.map(async (optIdx) => {
        optBlocksMap[optIdx] = await buildOptionCellChildren(optIdx);
      })
    );

    const optCellBorders = (optIdx: number) =>
      activeShowInlineKey && q.answer?.correctOption === optIdx
        ? {
            top: BORDER_KEY_GREEN,
            bottom: BORDER_KEY_GREEN,
            left: BORDER_KEY_GREEN,
            right: BORDER_KEY_GREEN,
          }
        : NO_CELL_BORDERS;
    const optCellShading = (optIdx: number) =>
      activeShowInlineKey && q.answer?.correctOption === optIdx
        ? { type: ShadingType.CLEAR, fill: 'DCFCE7', color: 'auto' }
        : undefined;

    if (layout === 'row') {
      contentChildren.push(
        new Table({
          width: { size: INNER_BODY_TWIPS, type: WidthType.DXA },
          columnWidths: rowColWidths,
          visuallyRightToLeft: !isEnOptions,
          layout: TableLayoutType.FIXED,
          borders: NO_BORDERS,
          rows: [
            new TableRow({
              cantSplit: true,
              children: visibleOptIndices.map(
                (optIdx, pos) =>
                  new TableCell({
                    width: { size: rowColWidths[pos], type: WidthType.DXA },
                    borders: optCellBorders(optIdx),
                    shading: optCellShading(optIdx),
                    margins: { top: 12, bottom: 12, left: 30, right: 30 },
                    children: optBlocksMap[optIdx],
                  })
              ),
            }),
          ],
        })
      );
    } else if (layout === 'grid') {
      const gridRows: TableRow[] = [];
      for (let gi = 0; gi < visibleOptIndices.length; gi += 2) {
        const pair = visibleOptIndices.slice(gi, gi + 2);
        const topMargin = gi === 0 ? 12 : 24;
        if (pair.length === 2) {
          gridRows.push(
            new TableRow({
              cantSplit: true,
              children: pair.map(
                (optIdx, pos) =>
                  new TableCell({
                    width: { size: OPT_2_COL_WIDTHS[pos], type: WidthType.DXA },
                    borders: optCellBorders(optIdx),
                    shading: optCellShading(optIdx),
                    margins: { top: topMargin, bottom: 12, left: 40, right: 40 },
                    children: optBlocksMap[optIdx],
                  })
              ),
            })
          );
        } else {
          const singleIdx = pair[0];
          gridRows.push(
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: OPT_2_COL_WIDTHS[0], type: WidthType.DXA },
                  borders: optCellBorders(singleIdx),
                  shading: optCellShading(singleIdx),
                  margins: { top: topMargin, bottom: 12, left: 40, right: 40 },
                  children: optBlocksMap[singleIdx],
                }),
                new TableCell({
                  width: { size: OPT_2_COL_WIDTHS[1], type: WidthType.DXA },
                  borders: NO_CELL_BORDERS,
                  margins: { top: topMargin, bottom: 12, left: 40, right: 40 },
                  children: [new Paragraph({ spacing: { before: 0, after: 0 }, children: [] })],
                }),
              ],
            })
          );
        }
      }
      contentChildren.push(
        new Table({
          width: { size: INNER_BODY_TWIPS, type: WidthType.DXA },
          columnWidths: [...OPT_2_COL_WIDTHS],
          visuallyRightToLeft: !isEnOptions,
          layout: TableLayoutType.FIXED,
          borders: NO_BORDERS,
          rows: gridRows,
        })
      );
    } else {
      visibleOptIndices.forEach((optIdx) => {
        if (activeShowInlineKey && q.answer?.correctOption === optIdx) {
          contentChildren.push(
            new Table({
              width: { size: INNER_BODY_TWIPS, type: WidthType.DXA },
              columnWidths: [INNER_BODY_TWIPS],
              visuallyRightToLeft: !isEnOptions,
              layout: TableLayoutType.FIXED,
              borders: NO_BORDERS,
              rows: [
                new TableRow({
                  cantSplit: true,
                  children: [
                    new TableCell({
                      width: { size: INNER_BODY_TWIPS, type: WidthType.DXA },
                      borders: optCellBorders(optIdx),
                      shading: optCellShading(optIdx),
                      margins: { top: 15, bottom: 15, left: 55, right: 55 },
                      children: optBlocksMap[optIdx],
                    }),
                  ],
                }),
              ],
            })
          );
        } else {
          contentChildren.push(...optBlocksMap[optIdx]);
        }
      });
    }
    }
  }

  // Inline answer key box (پاسخ کلیدی) when showInlineKey is active
  if (activeShowInlineKey && q.answer) {
    let keyBoxText = '';
    if (q.optionStyle !== 'none') {
      keyBoxText = (q.answer.answerNote ?? '').trim();
    } else {
      const blanks = (q.answer.blankAnswers ?? []).map((b) => b.trim()).filter(Boolean);
      const desc = (q.answer.answerText ?? '').trim();
      const note = (q.answer.answerNote ?? '').trim();
      const isBlanks = q.answer.kind === 'blanks' || (q.answer.kind !== 'descriptive' && blanks.length > 0);
      if (isBlanks && blanks.length > 0) {
        const joined =
          blanks.length === 1
            ? blanks[0]
            : blanks.map((b, i) => `(${toPersianDigits(i + 1)}) ${b}`).join('   |   ');
        keyBoxText = note ? `${joined}\nتوضیح: ${note}` : joined;
      } else if (desc && note) {
        keyBoxText = `${desc}\nتوضیح: ${note}`;
      } else {
        keyBoxText = desc || note;
      }
    }
    if (keyBoxText) {
      const labelTitle = q.optionStyle !== 'none' ? 'نکته کلیدی: ' : 'پاسخ کلیدی: ';
      const keyLines = keyBoxText.split('\n');
      const keyParas: (Paragraph | Table)[] = [];
      for (let lineIdx = 0; lineIdx < keyLines.length; lineIdx++) {
        const line = keyLines[lineIdx];
        if (line.includes('[[TABLE')) {
          let prefixUsed = lineIdx !== 0;
          for (const part of splitTextWithInlineTables(line)) {
            if (part.type === 'table' && part.spec) {
              if (!prefixUsed) {
                keyParas.push(faPara([faRun(labelTitle, { bold: true, size: 22, color: '065F46' })], { spacingBefore: 10, spacingAfter: 10 }));
                prefixUsed = true;
              }
              keyParas.push(await buildSingleDocxTableFromSpec(part.spec, INNER_BODY_TWIPS - 260));
              keyParas.push(buildTinyTrailingPara());
            } else if (part.text && part.text.trim()) {
              keyParas.push(
                faPara(
                  [
                    ...(!prefixUsed ? [faRun(labelTitle, { bold: true, size: 22, color: '065F46' })] : []),
                    ...buildRichParagraphChildren(part.text, { defaultBold: false, faSize: 22, enSize: 19 }),
                  ],
                  { spacingBefore: 15, spacingAfter: 15 }
                )
              );
              prefixUsed = true;
            }
          }
        } else {
          keyParas.push(
            faPara(
              [
                ...(lineIdx === 0 ? [faRun(labelTitle, { bold: true, size: 22, color: '065F46' })] : []),
                ...buildRichParagraphChildren(line, {
                  defaultBold: false,
                  faSize: 22,
                  enSize: 19,
                }),
              ],
              { spacingBefore: 15, spacingAfter: 15 }
            )
          );
        }
      }
      contentChildren.push(
        new Table({
          width: { size: INNER_BODY_TWIPS - 40, type: WidthType.DXA },
          columnWidths: [INNER_BODY_TWIPS - 40],
          alignment: AlignmentType.CENTER,
          visuallyRightToLeft: true,
          layout: TableLayoutType.FIXED,
          borders: {
            top: BORDER_KEY_MINT,
            bottom: BORDER_KEY_MINT,
            left: BORDER_KEY_MINT,
            right: BORDER_KEY_MINT,
            insideHorizontal: BORDER_NONE,
            insideVertical: BORDER_NONE,
          },
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: INNER_BODY_TWIPS - 40, type: WidthType.DXA },
                  shading: { type: ShadingType.CLEAR, fill: 'ECFDF5', color: 'auto' },
                  margins: { top: 45, bottom: 45, left: 85, right: 85 },
                  children: keyParas,
                }),
              ],
            }),
          ],
        })
      );
    }
  }

  const blankMode = opts?.blankLineMode ?? 'empty';
  if (q.blankLines > 0) {
    if (blankMode === 'box') {
      const boxParas: Paragraph[] = Array.from({ length: q.blankLines }, () =>
        new Paragraph({
          spacing: { before: 110, after: 110 },
          children: [new TextRun({ text: ' ', size: 16 })],
        })
      );
      contentChildren.push(
        new Table({
          width: { size: INNER_BODY_TWIPS - 100, type: WidthType.DXA },
          columnWidths: [INNER_BODY_TWIPS - 100],
          alignment: AlignmentType.CENTER,
          visuallyRightToLeft: true,
          layout: TableLayoutType.FIXED,
          borders: {
            top: BORDER_SOFT_GRAY,
            bottom: BORDER_SOFT_GRAY,
            left: BORDER_SOFT_GRAY,
            right: BORDER_SOFT_GRAY,
            insideHorizontal: BORDER_NONE,
            insideVertical: BORDER_NONE,
          },
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: INNER_BODY_TWIPS - 100, type: WidthType.DXA },
                  margins: { top: 45, bottom: 45, left: 80, right: 80 },
                  children: boxParas,
                }),
              ],
            }),
          ],
        })
      );
    } else if (blankMode === 'dotted') {
      for (let b = 0; b < q.blankLines; b++) {
        contentChildren.push(
          new Paragraph({
            bidirectional: true,
            spacing: { before: 150, after: 40 },
            border: { bottom: BORDER_DOTTED },
            children: [new TextRun({ text: ' ', size: 12 })],
          })
        );
      }
    } else {
      for (let b = 0; b < q.blankLines; b++) {
        contentChildren.push(new Paragraph({ spacing: { before: 70, after: 70 }, children: [] }));
      }
    }
  }

  if (contentChildren.length === 0) {
    contentChildren.push(faPara([faRun(' ')]));
  }

  if (contentChildren.length > 0 && contentChildren[contentChildren.length - 1] instanceof Table) {
    contentChildren.push(buildTinyTrailingPara());
  }

  return contentChildren;
}

async function buildQuestionRow(
  q: ExamQuestion,
  globalIdx: number,
  opts?: { blankLineMode?: 'empty' | 'dotted' | 'box'; shadeRowCol?: string; unifiedSpan?: boolean }
): Promise<TableRow> {
  const contentChildren = await buildQuestionContentChildren(q, {
    blankLineMode: opts?.blankLineMode,
  });
  const unifiedSpan = Boolean(opts?.unifiedSpan);

  const cellM = activeDensityMetrics.wordCellMarginTwips;
  return new TableRow({
    cantSplit: true,
    children: [
      new TableCell({
        columnSpan: unifiedSpan ? 1 : undefined,
        width: { size: QUESTION_COL_WIDTHS[0], type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        shading: opts?.shadeRowCol
          ? { type: ShadingType.CLEAR, fill: opts.shadeRowCol, color: 'auto' }
          : undefined,
        margins: { top: cellM, bottom: cellM, left: 30, right: 30 },
        children: [
          faPara([faRun(resolveQuestionRowLabel(q, globalIdx, activeHeaderConfig, activeUseEnglishDigits), { bold: true, size: 23 })], {
            alignment: AlignmentType.CENTER,
          }),
        ],
      }),
      new TableCell({
        columnSpan: unifiedSpan ? 9 : undefined,
        width: { size: QUESTION_COL_WIDTHS[1], type: WidthType.DXA },
        verticalAlign: VerticalAlign.TOP,
        margins: { top: cellM + 10, bottom: cellM + 10, left: 85, right: 85 },
        children: contentChildren,
      }),
      new TableCell({
        columnSpan: unifiedSpan ? 1 : undefined,
        width: { size: QUESTION_COL_WIDTHS[2], type: WidthType.DXA },
        verticalAlign: VerticalAlign.CENTER,
        margins: { top: cellM, bottom: cellM, left: 30, right: 30 },
        children: [
          faPara([faRun(formatExamDigits(q.score, activeUseEnglishDigits), { bold: true, size: 23 })], {
            alignment: AlignmentType.CENTER,
          }),
        ],
      }),
    ],
  });
}

async function buildModernNonTableQuestionsForDocx(
  tpl: ExamHeaderTemplate,
  questions: ExamQuestion[],
  footerMessage: string,
  totalScore: string
): Promise<(Paragraph | Table)[]> {
  const out: (Paragraph | Table)[] = [];
  const blankMode: 'dotted' | 'box' = tpl === 'minimal_dashed_box' ? 'box' : 'dotted';

  for (let idx = 0; idx < questions.length; idx++) {
    const q = questions[idx];
    const bodyChildren = await buildQuestionContentChildren(q, { blankLineMode: blankMode });
    const numFa = formatExamDigits(idx + 1, activeUseEnglishDigits);
    const scoreFa = formatExamDigits(q.score, activeUseEnglishDigits);

    if (tpl === 'modern_rounded_card') {
      const cardHeader = new Table({
        width: { size: 10306, type: WidthType.DXA },
        columnWidths: [860, 8272, 1400],
        visuallyRightToLeft: true,
        layout: TableLayoutType.FIXED,
        borders: NO_BORDERS,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 860, type: WidthType.DXA },
                borders: NO_CELL_BORDERS,
                verticalAlign: VerticalAlign.TOP,
                margins: { top: 20, bottom: 20, left: 30, right: 20 },
                children: [
                  new Table({
                    width: { size: 520, type: WidthType.DXA },
                    columnWidths: [520],
                    alignment: AlignmentType.CENTER,
                    layout: TableLayoutType.FIXED,
                    borders: NO_BORDERS,
                    rows: [
                      new TableRow({
                        cantSplit: true,
                        children: [
                          new TableCell({
                            width: { size: 520, type: WidthType.DXA },
                            shading: { type: ShadingType.CLEAR, fill: '111827', color: 'auto' },
                            margins: { top: 35, bottom: 35, left: 30, right: 30 },
                            children: [
                              faPara([faRun(numFa, { bold: true, size: 22, color: 'FFFFFF' })], {
                                alignment: AlignmentType.CENTER,
                                spacingAfter: 0,
                              }),
                            ],
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 8272, type: WidthType.DXA },
                borders: NO_CELL_BORDERS,
                verticalAlign: VerticalAlign.TOP,
                margins: { top: 15, bottom: 15, left: 60, right: 60 },
                children: bodyChildren,
              }),
              new TableCell({
                width: { size: 1400, type: WidthType.DXA },
                borders: NO_CELL_BORDERS,
                verticalAlign: VerticalAlign.TOP,
                margins: { top: 20, bottom: 20, left: 20, right: 30 },
                children: [
                  new Table({
                    width: { size: 1220, type: WidthType.DXA },
                    columnWidths: [1220],
                    alignment: AlignmentType.CENTER,
                    layout: TableLayoutType.FIXED,
                    borders: {
                      top: BORDER_SOFT_GRAY,
                      bottom: BORDER_SOFT_GRAY,
                      left: BORDER_SOFT_GRAY,
                      right: BORDER_SOFT_GRAY,
                      insideHorizontal: BORDER_NONE,
                      insideVertical: BORDER_NONE,
                    },
                    rows: [
                      new TableRow({
                        cantSplit: true,
                        children: [
                          new TableCell({
                            width: { size: 1220, type: WidthType.DXA },
                            shading: { type: ShadingType.CLEAR, fill: 'F8FAFC', color: 'auto' },
                            margins: { top: 35, bottom: 35, left: 30, right: 30 },
                            children: [
                              faPara([faRun(`${scoreFa} نمره`, { bold: true, size: 19 })], {
                                alignment: AlignmentType.CENTER,
                                spacingAfter: 0,
                              }),
                            ],
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      });

      out.push(
        new Table({
          width: { size: 10546, type: WidthType.DXA },
          columnWidths: [10546],
          alignment: AlignmentType.CENTER,
          visuallyRightToLeft: true,
          layout: TableLayoutType.FIXED,
          borders: {
            top: BORDER_SOFT_GRAY,
            bottom: BORDER_SOFT_GRAY,
            left: BORDER_SOFT_GRAY,
            right: BORDER_SOFT_GRAY,
            insideHorizontal: BORDER_NONE,
            insideVertical: BORDER_NONE,
          },
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: 10546, type: WidthType.DXA },
                  margins: { top: 60, bottom: 60, left: 90, right: 90 },
                  children: [cardHeader],
                }),
              ],
            }),
          ],
        }),
        new Paragraph({
          spacing: { before: 45, after: 45, line: 40, lineRule: LineRuleType.EXACT },
          children: [],
        })
      );
      continue;
    }

    if (tpl === 'minimal_dashed_box') {
      out.push(
        new Table({
          width: { size: 10546, type: WidthType.DXA },
          columnWidths: [9172, 1600],
          alignment: AlignmentType.CENTER,
          visuallyRightToLeft: true,
          layout: TableLayoutType.FIXED,
          borders: NO_BORDERS,
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: 9172, type: WidthType.DXA },
                  borders: NO_CELL_BORDERS,
                  margins: { top: 40, bottom: 20, left: 40, right: 40 },
                  children: [
                    faPara([faRun(`سؤال ${numFa}`, { bold: true, size: 22 })], {
                      alignment: AlignmentType.RIGHT,
                      spacingAfter: 20,
                    }),
                  ],
                }),
                new TableCell({
                  width: { size: 1600, type: WidthType.DXA },
                  borders: NO_CELL_BORDERS,
                  margins: { top: 40, bottom: 20, left: 40, right: 40 },
                  children: [
                    faPara([faRun(`${scoreFa} نمره`, { bold: true, size: 20, color: '475569' })], {
                      alignment: AlignmentType.LEFT,
                      spacingAfter: 20,
                    }),
                  ],
                }),
              ],
            }),
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  columnSpan: 2,
                  width: { size: 10546, type: WidthType.DXA },
                  borders: {
                    top: BORDER_NONE,
                    bottom: BORDER_SOFT_GRAY,
                    left: BORDER_NONE,
                    right: BORDER_NONE,
                  },
                  margins: { top: 10, bottom: 80, left: 40, right: 40 },
                  children: bodyChildren,
                }),
              ],
            }),
          ],
        })
      );
      continue;
    }

    if (tpl === 'timeline_modern') {
      out.push(
        new Table({
          width: { size: 10546, type: WidthType.DXA },
          columnWidths: [9272, 1500],
          alignment: AlignmentType.CENTER,
          visuallyRightToLeft: true,
          layout: TableLayoutType.FIXED,
          borders: NO_BORDERS,
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                new TableCell({
                  width: { size: 9272, type: WidthType.DXA },
                  borders: {
                    top: BORDER_NONE,
                    bottom: BORDER_SOFT_GRAY,
                    left: BORDER_NONE,
                    right: BORDER_THICK,
                  },
                  margins: { top: 55, bottom: 75, left: 60, right: 160 },
                  children: [
                    faPara([faRun(`●  سؤال ${numFa}`, { bold: true, size: 22 })], {
                      alignment: AlignmentType.RIGHT,
                      spacingAfter: 25,
                    }),
                    ...bodyChildren,
                  ],
                }),
                new TableCell({
                  width: { size: 1500, type: WidthType.DXA },
                  verticalAlign: VerticalAlign.TOP,
                  borders: {
                    top: BORDER_NONE,
                    bottom: BORDER_SOFT_GRAY,
                    left: BORDER_NONE,
                    right: BORDER_NONE,
                  },
                  margins: { top: 55, bottom: 75, left: 40, right: 40 },
                  children: [
                    faPara([faRun(`${scoreFa} نمره`, { bold: true, size: 20 })], {
                      alignment: AlignmentType.CENTER,
                      spacingAfter: 0,
                    }),
                  ],
                }),
              ],
            }),
          ],
        })
      );
      continue;
    }

    // classic_circle_num & academic_double_rule
    const isAcademic = tpl === 'academic_double_rule';
    out.push(
      new Table({
        width: { size: 10546, type: WidthType.DXA },
        columnWidths: [820, 8652, 1300],
        alignment: AlignmentType.CENTER,
        visuallyRightToLeft: true,
        layout: TableLayoutType.FIXED,
        borders: NO_BORDERS,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 820, type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                borders: {
                  top: BORDER_NONE,
                  bottom: BORDER_SOFT_GRAY,
                  left: BORDER_NONE,
                  right: BORDER_NONE,
                },
                margins: { top: 55, bottom: 65, left: 20, right: 20 },
                children: [
                  faPara([faRun(isAcademic ? `${numFa}.` : `(${numFa})`, { bold: true, size: 23 })], {
                    alignment: AlignmentType.CENTER,
                  }),
                ],
              }),
              new TableCell({
                width: { size: 8652, type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                borders: {
                  top: BORDER_NONE,
                  bottom: BORDER_SOFT_GRAY,
                  left: BORDER_NONE,
                  right: BORDER_NONE,
                },
                margins: { top: 55, bottom: 65, left: 80, right: 60 },
                children: bodyChildren,
              }),
              new TableCell({
                width: { size: 1300, type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                borders: {
                  top: BORDER_NONE,
                  bottom: BORDER_SOFT_GRAY,
                  left: BORDER_NONE,
                  right: isAcademic ? BORDER_BLACK : BORDER_NONE,
                },
                margins: { top: 55, bottom: 65, left: 40, right: 60 },
                children: [
                  faPara([faRun('بارم', { bold: false, size: 18, color: '475569' })], {
                    alignment: AlignmentType.CENTER,
                    spacingAfter: 10,
                  }),
                  faPara([faRun(scoreFa, { bold: true, size: 22 })], {
                    alignment: AlignmentType.CENTER,
                    spacingAfter: 0,
                  }),
                ],
              }),
            ],
          }),
        ],
      })
    );
  }

  out.push(
    faPara(
      [
        faRun(toPersianDigits(footerMessage || 'موفق و پیروز باشید'), { bold: true, size: 22 }),
        faRun(`   —   جمع بارم: ${toPersianDigits(totalScore)}`, { bold: true, size: 21, color: '334155' }),
      ],
      { alignment: AlignmentType.CENTER, spacingBefore: 120, spacingAfter: 40 }
    )
  );

  return out;
}

function buildPairPageBreak(): Paragraph {
  return new Paragraph({
    bidirectional: true,
    pageBreakBefore: true,
    keepNext: true,
    spacing: { before: 0, after: 0, line: 20, lineRule: LineRuleType.EXACT },
    children: [new TextRun({ text: '\u00A0', size: 2 })],
  });
}

let activeShowInlineKey = false;

export async function downloadStandardExamDocx(
  header: ExamHeaderConfig,
  questions: ExamQuestion[],
  showInlineKey = false
): Promise<void> {
  activePersianFontName = resolvePersianFont(header.persianFont).name;
  activeEnglishFontName = resolveEnglishFont(header.englishFont).name;
  activeUseEnglishDigits = isExamPureEnglish(questions, header);
  activeHeaderConfig = header;
  activeDensityMetrics = getExamDensityMetrics(header.examDensity);
  activeQuestionLineSpacing = clampSpacingOffset(header.questionLineSpacing);
  activeOptionLineSpacing = clampSpacingOffset(header.optionLineSpacing);
  activeCodeLineSpacing = clampSpacingOffset(header.codeLineSpacing);
  activeShowInlineKey = Boolean(showInlineKey);
  try {
  const totalScore = computeTotalScore(questions, activeUseEnglishDigits);
  const showHeader = header.showHeader !== false && header.headerTemplate !== 'none';
  const repeatTitleEvery = header.repeatTitleOnEveryPage !== false;
  const repeatMode = resolveHeaderRepeatMode(header);
  const questionsColTitle = (header.questionsColumnTitle ?? '').trim() || 'سوالات';
  const legacyPageImages = header.pageImages ?? [];

  const floatingImageRuns: ImageRun[] = [];
  for (const img of legacyPageImages) {
    try {
      const prepared = await prepareImageForDocx(img);
      const renderedW = Math.min(640, Math.max(50, Math.round(img.width)));
      const aspect =
        prepared.naturalWidth > 0 ? prepared.naturalHeight / prepared.naturalWidth : 0.75;
      const renderedH = Math.max(20, Math.round(renderedW * aspect));
      const xEmu = Math.round((Math.min(95, Math.max(0, img.x)) / 100) * 7559055);
      const yEmu = Math.round(Math.max(0, img.y) * 9525);

      floatingImageRuns.push(
        new ImageRun({
          type: prepared.type,
          data: prepared.bytes,
          transformation: {
            width: renderedW,
            height: renderedH,
          },
          floating: {
            horizontalPosition: {
              relative: HorizontalPositionRelativeFrom.PAGE,
              offset: xEmu,
            },
            verticalPosition: {
              relative: VerticalPositionRelativeFrom.PAGE,
              offset: yEmu,
            },
            allowOverlap: true,
            behindDocument: false,
            wrap: {
              type: TextWrappingType.NONE,
            },
          },
        })
      );
    } catch {
      // Skip unreadable image gracefully
    }
  }

  // Exact A4 portrait margins: Top/Bottom 1.0cm (567), Right/Left 1.2cm (680), Header/Footer 0.5cm (283) => 10546 twips usable width
  const basePageProps = {
    size: {
      width: 11906, // A4 210mm
      height: 16838, // A4 297mm
    },
    margin: {
      top: 567, // 1.0cm (10mm)
      bottom: 567, // 1.0cm (10mm)
      left: 680, // 1.2cm (12mm)
      right: 680, // 1.2cm (12mm)
      header: 283, // 0.5cm (5mm)
      footer: 283, // 0.5cm (5mm)
    },
  };

  const sectionChildren: (Paragraph | Table)[] = [];
  if (floatingImageRuns.length > 0) {
    sectionChildren.push(
      new Paragraph({
        spacing: { before: 0, after: 0, line: 20, lineRule: LineRuleType.EXACT },
        children: floatingImageRuns,
      })
    );
  }

  const tpl = header.headerTemplate || 'classic';
  const isClassicTpl = tpl === 'classic';
  const isModernTpl = isModernSheetTemplate(tpl);
  const isModernTableTpl = tpl === 'formal_double_frame' || tpl === 'formal_side_student';
  const isHighschoolTpl = tpl === 'highschool';
  const scoreColLabel = isHighschoolTpl || isModernTableTpl ? 'بارم' : 'نمره';
  const effectiveQuestionsColTitle = isModernTableTpl ? 'سؤال / پاسخ' : questionsColTitle;
  const pages = paginateExamQuestions(header, questions);
  const needsAllPageHeaderSplit = !isModernTpl && repeatMode === 'all' && showHeader && pages.length > 1;
  const needsOddPageHeaderSplit = !isModernTpl && repeatMode === 'odd' && showHeader && pages.length > 2;

  if (isModernTpl && !isModernTableTpl) {
    const totalPagesLabel =
      pages.length > 1 ? String(pages.length) : header.totalPages || '1';
    if (showHeader) {
      sectionChildren.push(
        buildHeaderTable(
          header,
          header.pageNumber || '1',
          totalPagesLabel,
          undefined,
          questions.length,
          totalScore
        ),
        new Paragraph({
          spacing: { before: 40, after: 40, line: 40, lineRule: LineRuleType.EXACT },
          children: [],
        })
      );
    }
    const modernBlocks = await buildModernNonTableQuestionsForDocx(
      tpl,
      questions,
      header.footerMessage,
      totalScore
    );
    sectionChildren.push(...modernBlocks);
  } else if (needsAllPageHeaderSplit || needsOddPageHeaderSplit) {
    const totalPagesLabel = String(pages.length);
    const step = needsAllPageHeaderSplit ? 1 : 2;
    for (let pairStart = 0; pairStart < pages.length; pairStart += step) {
      const oddPage = pages[pairStart];
      const evenPage = step === 2 ? (pages[pairStart + 1] ?? null) : null;

      if (pairStart > 0) {
        sectionChildren.push(buildPairPageBreak());
      }

      if (isClassicTpl && oddPage.showSchoolHeader) {
        const unifiedRows: TableRow[] = buildClassicUnifiedHeaderRows(
          header,
          String(oddPage.pageNumber),
          totalPagesLabel
        );
        if (oddPage.showTitleRow || (evenPage && evenPage.showTitleRow)) {
          unifiedRows.push(buildTitleRow(effectiveQuestionsColTitle, false, scoreColLabel, true));
        }
        for (const entry of oddPage.items) {
          unifiedRows.push(await buildQuestionRow(entry.question, entry.globalIndex, { unifiedSpan: true }));
        }
        if (evenPage) {
          for (const entry of evenPage.items) {
            unifiedRows.push(await buildQuestionRow(entry.question, entry.globalIndex, { unifiedSpan: true }));
          }
        }
        if (oddPage.showFooterRow || (evenPage && evenPage.showFooterRow)) {
          unifiedRows.push(buildFooterRow(header.footerMessage, totalScore, false, true));
        }
        sectionChildren.push(
          new Table({
            width: { size: USABLE_WIDTH_TWIPS, type: WidthType.DXA },
            columnWidths: [...UNIFIED_COL_WIDTHS],
            alignment: AlignmentType.CENTER,
            indent: { size: 0, type: WidthType.DXA },
            visuallyRightToLeft: true,
            layout: TableLayoutType.FIXED,
            borders: TABLE_BORDERS,
            rows: unifiedRows,
          })
        );
      } else {
        if (oddPage.showSchoolHeader) {
          sectionChildren.push(
            buildHeaderTable(
              header,
              String(oddPage.pageNumber),
              totalPagesLabel,
              undefined,
              questions.length,
              totalScore
            )
          );
        }

        const tableRows: TableRow[] = [];
        if (oddPage.showTitleRow || (evenPage && evenPage.showTitleRow)) {
          tableRows.push(buildTitleRow(effectiveQuestionsColTitle, repeatTitleEvery, scoreColLabel));
        }

        for (const entry of oddPage.items) {
          tableRows.push(await buildQuestionRow(entry.question, entry.globalIndex));
        }
        if (evenPage) {
          for (const entry of evenPage.items) {
            tableRows.push(await buildQuestionRow(entry.question, entry.globalIndex));
          }
        }

        if (oddPage.showFooterRow || (evenPage && evenPage.showFooterRow)) {
          tableRows.push(buildFooterRow(header.footerMessage, totalScore, isHighschoolTpl));
        }

        if (tableRows.length > 0) {
          sectionChildren.push(
            new Table({
              width: { size: USABLE_WIDTH_TWIPS, type: WidthType.DXA },
              columnWidths: [...QUESTION_COL_WIDTHS],
              alignment: AlignmentType.CENTER,
              indent: { size: 0, type: WidthType.DXA },
              visuallyRightToLeft: true,
              layout: TableLayoutType.FIXED,
              borders: TABLE_BORDERS,
              rows: tableRows,
            })
          );
        }
      }
    }
  } else {
    const totalPagesLabel =
      pages.length > 1 ? String(pages.length) : header.totalPages || '1';
    if (tpl === 'formal_double_frame') {
      sectionChildren.push(
        faPara(
          [
            faRun(
              `صفحه ${toPersianDigits(header.pageNumber || '1')} از ${toPersianDigits(totalPagesLabel)}`,
              { size: 19, color: '334155' }
            ),
          ],
          { alignment: AlignmentType.LEFT, spacingBefore: 0, spacingAfter: 35 }
        )
      );
    }

    if (isClassicTpl && showHeader) {
      // Single unified non-floating 11-column table combining Classic Header + 2-Grader Split + Questions + Footer with ZERO gap
      const unifiedRows: TableRow[] = [
        ...buildClassicUnifiedHeaderRows(header, header.pageNumber || '1', totalPagesLabel),
        buildTitleRow(effectiveQuestionsColTitle, false, scoreColLabel, true),
      ];
      for (let idx = 0; idx < questions.length; idx++) {
        unifiedRows.push(await buildQuestionRow(questions[idx], idx, { unifiedSpan: true }));
      }
      unifiedRows.push(buildFooterRow(header.footerMessage, totalScore, false, true));

      sectionChildren.push(
        new Table({
          width: { size: USABLE_WIDTH_TWIPS, type: WidthType.DXA },
          columnWidths: [...UNIFIED_COL_WIDTHS],
          alignment: AlignmentType.CENTER,
          indent: { size: 0, type: WidthType.DXA },
          visuallyRightToLeft: true,
          layout: TableLayoutType.FIXED,
          borders: TABLE_BORDERS,
          rows: unifiedRows,
        })
      );
    } else {
      if (showHeader) {
        sectionChildren.push(
          buildHeaderTable(
            header,
            header.pageNumber || '1',
            totalPagesLabel,
            undefined,
            questions.length,
            totalScore
          )
        );
      }

      const rowOpts = isModernTableTpl
        ? {
            blankLineMode: 'dotted' as const,
            shadeRowCol: tpl === 'formal_side_student' ? 'F1F5F9' : undefined,
          }
        : undefined;

      const questionRows: TableRow[] = [
        buildTitleRow(effectiveQuestionsColTitle, repeatTitleEvery, scoreColLabel),
      ];
      for (let idx = 0; idx < questions.length; idx++) {
        questionRows.push(await buildQuestionRow(questions[idx], idx, rowOpts));
      }
      questionRows.push(
        buildFooterRow(header.footerMessage, totalScore, isHighschoolTpl || isModernTableTpl)
      );

      const qTableBorders =
        tpl === 'formal_double_frame'
          ? {
              top: BORDER_DOUBLE,
              bottom: BORDER_DOUBLE,
              left: BORDER_DOUBLE,
              right: BORDER_DOUBLE,
              insideHorizontal: BORDER_BLACK,
              insideVertical: BORDER_BLACK,
            }
          : TABLE_BORDERS;

      sectionChildren.push(
        new Table({
          width: { size: USABLE_WIDTH_TWIPS, type: WidthType.DXA },
          columnWidths: [...QUESTION_COL_WIDTHS],
          alignment: AlignmentType.CENTER,
          indent: { size: 0, type: WidthType.DXA },
          visuallyRightToLeft: true,
          layout: TableLayoutType.FIXED,
          borders: qTableBorders,
          rows: questionRows,
        })
      );
    }
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: getFaFont(),
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: basePageProps,
        },
        children: sectionChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = activeShowInlineKey ? 'azmoon-standard-with-key.docx' : 'azmoon-standard.docx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  } finally {
    activePersianFontName = DEFAULT_PERSIAN_FONT;
    activeEnglishFontName = DEFAULT_ENGLISH_FONT;
    activeShowInlineKey = false;
  }
}
