import {
  DEFAULT_STUDENT_ANSWER_SHEET_CONFIG,
  ExamHeaderConfig,
  ExamQuestion,
  OpticalBubbleStyle,
  OpticalColorTheme,
  OpticalSubjectSection,
  StudentAnswerSheetConfig,
  resolveEnglishFont,
  resolvePersianFont,
} from '../types/examBuilder';
import { escapeHtml, toPersianDigits } from './mixedTextHelpers';
import { detectBlankCount } from './answerKeyHelpers';
import { APP_FAVICON_DATA_URI } from './faviconAsset';
import { buildHeaderTableHtml } from '../components/StandardExamSheet';

export interface OpticalPalette {
  id: OpticalColorTheme;
  label: string;
  primary: string;
  border: string;
  bubbleBorder: string;
  bubbleText: string;
  headerBg: string;
  headerText: string;
  swatchHex: string;
}

export const OPTICAL_PALETTES: Record<OpticalColorTheme, OpticalPalette> = {
  blue: {
    id: 'blue',
    label: 'آبی (کنکوری)',
    primary: '#0088cc',
    border: '#0095d9',
    bubbleBorder: '#009fe3',
    bubbleText: '#0088cc',
    headerBg: '#ffffff',
    headerText: '#111111',
    swatchHex: '#0088cc',
  },
  red: {
    id: 'red',
    label: 'قرمز (سنجش)',
    primary: '#dc2626',
    border: '#dc2626',
    bubbleBorder: '#e11d48',
    bubbleText: '#dc2626',
    headerBg: '#ffffff',
    headerText: '#111111',
    swatchHex: '#dc2626',
  },
  black: {
    id: 'black',
    label: 'مشکی (سیاه‌وسفید)',
    primary: '#111111',
    border: '#111111',
    bubbleBorder: '#222222',
    bubbleText: '#111111',
    headerBg: '#ffffff',
    headerText: '#000000',
    swatchHex: '#111111',
  },
};

export interface OpticalPresetTemplate {
  id: string;
  label: string;
  presetMode: 'regular_test' | 'konkoor_multi';
  questionCount?: number;
  startNumber?: number;
  columnsPerBox?: 4 | 5;
  subjects?: OpticalSubjectSection[];
}

export const OPTICAL_QUICK_PRESETS: OpticalPresetTemplate[] = [
  {
    id: 'konkoor_phys_chem',
    label: 'کنکور (فیزیک ۱۵۶–۲۰۰، شیمی ۲۰۱–۲۳۵)',
    presetMode: 'konkoor_multi',
    subjects: [
      { id: 'pk-1', name: 'فیزیک', startNum: 156, endNum: 200, columns: 5 },
      { id: 'pk-2', name: 'شیمی', startNum: 201, endNum: 235, columns: 4 },
    ],
  },
  {
    id: 'konkoor_tajrobi',
    label: 'کنکور تجربی (زیست، فیزیک، شیمی، ریاضی)',
    presetMode: 'konkoor_multi',
    subjects: [
      { id: 'tj-1', name: 'زیست‌شناسی', startNum: 1, endNum: 45, columns: 5 },
      { id: 'tj-2', name: 'فیزیک', startNum: 46, endNum: 75, columns: 5 },
      { id: 'tj-3', name: 'شیمی', startNum: 76, endNum: 110, columns: 4 },
      { id: 'tj-4', name: 'ریاضیات', startNum: 111, endNum: 140, columns: 5 },
    ],
  },
  {
    id: 'konkoor_riazi',
    label: 'کنکور ریاضی (حسابان، هندسه، فیزیک، شیمی)',
    presetMode: 'konkoor_multi',
    subjects: [
      { id: 'rz-1', name: 'ریاضیات (حسابان و هندسه)', startNum: 1, endNum: 40, columns: 5 },
      { id: 'rz-2', name: 'فیزیک', startNum: 41, endNum: 75, columns: 5 },
      { id: 'rz-3', name: 'شیمی', startNum: 76, endNum: 105, columns: 5 },
    ],
  },
  {
    id: 'regular_40',
    label: 'آزمون تستی ۴۰ سوالی (۱ تا ۴۰)',
    presetMode: 'regular_test',
    questionCount: 40,
    startNumber: 1,
    columnsPerBox: 4,
  },
  {
    id: 'regular_50',
    label: 'آزمون تستی ۵۰ سوالی (۱ تا ۵۰)',
    presetMode: 'regular_test',
    questionCount: 50,
    startNumber: 1,
    columnsPerBox: 5,
  },
  {
    id: 'regular_100',
    label: 'آزمون جامع ۱۰۰ سوالی (۱ تا ۱۰۰)',
    presetMode: 'regular_test',
    questionCount: 100,
    startNumber: 1,
    columnsPerBox: 5,
  },
];

export function resolveStudentAnswerSheetConfig(
  header: ExamHeaderConfig
): StudentAnswerSheetConfig {
  const raw = header.studentAnswerSheetConfig;
  if (!raw) return { ...DEFAULT_STUDENT_ANSWER_SHEET_CONFIG };

  const mode = raw.mode === 'optical_mcq' ? 'optical_mcq' : 'descriptive';
  const headerMode =
    raw.headerMode === 'exam_header' ||
    raw.headerMode === 'logo_exam' ||
    raw.headerMode === 'compact' ||
    raw.headerMode === 'none'
      ? raw.headerMode
      : 'logo_exam';
  const opticalPreset =
    raw.opticalPreset === 'exam_auto' ||
    raw.opticalPreset === 'regular_test' ||
    raw.opticalPreset === 'konkoor_multi'
      ? raw.opticalPreset
      : 'konkoor_multi';
  const opticalColor: OpticalColorTheme =
    raw.opticalColor === 'red' || raw.opticalColor === 'black' ? raw.opticalColor : 'blue';
  const opticalBubbleStyle: OpticalBubbleStyle =
    raw.opticalBubbleStyle === 'letters_fa' || raw.opticalBubbleStyle === 'letters_en'
      ? raw.opticalBubbleStyle
      : 'numbers_fa';

  const subjects =
    Array.isArray(raw.opticalSubjects) && raw.opticalSubjects.length > 0
      ? raw.opticalSubjects.map((s, idx) => ({
          id: s.id || `subj-${idx + 1}`,
          name: (s.name || `درس ${toPersianDigits(idx + 1)}`).trim(),
          startNum: Math.max(1, Math.min(999, Math.floor(Number(s.startNum) || 1))),
          endNum: Math.max(
            Math.max(1, Math.min(999, Math.floor(Number(s.startNum) || 1))),
            Math.min(1000, Math.floor(Number(s.endNum) || 20))
          ),
          columns: (s.columns === 4 ? 4 : 5) as 4 | 5,
        }))
      : DEFAULT_STUDENT_ANSWER_SHEET_CONFIG.opticalSubjects;

  return {
    mode,
    sheetTitle:
      typeof raw.sheetTitle === 'string' && raw.sheetTitle.trim()
        ? raw.sheetTitle
        : DEFAULT_STUDENT_ANSWER_SHEET_CONFIG.sheetTitle,
    headerMode,
    showScores: raw.showScores !== false,
    showFooterPageNum: raw.showFooterPageNum !== false,
    opticalPreset,
    opticalColor,
    opticalBubbleStyle,
    opticalQuestionCount: Math.max(1, Math.min(300, Math.floor(Number(raw.opticalQuestionCount) || 40))),
    opticalStartNumber: Math.max(1, Math.min(900, Math.floor(Number(raw.opticalStartNumber) || 1))),
    opticalRowsPerColumn: Math.max(5, Math.min(20, Math.floor(Number(raw.opticalRowsPerColumn) || 10))),
    opticalColumnsPerBox: raw.opticalColumnsPerBox === 4 ? 4 : 5,
    opticalShowGuide: raw.opticalShowGuide !== false,
    opticalShowTimingMarks: raw.opticalShowTimingMarks !== false,
    opticalSubjectTitle: typeof raw.opticalSubjectTitle === 'string' ? raw.opticalSubjectTitle : '',
    opticalSubjects: subjects,
  };
}

export function getOpticalBubbleLabels(style: OpticalBubbleStyle): [string, string, string, string] {
  if (style === 'letters_fa') return ['الف', 'ب', 'ج', 'د'];
  if (style === 'letters_en') return ['a', 'b', 'c', 'd'];
  return ['۱', '۲', '۳', '۴'];
}

export interface ResolvedOpticalBox {
  id: string;
  name: string;
  startNum: number;
  endNum: number;
  columns: number;
  rowsPerCol: number;
  questionNumbers: number[];
  /** Column-major chunks: each inner array is one vertical column of question numbers */
  columnChunks: number[][];
}

export function resolveOpticalSubjectBoxes(
  header: ExamHeaderConfig,
  questions: ExamQuestion[],
  config: StudentAnswerSheetConfig
): ResolvedOpticalBox[] {
  const rowsPerCol = Math.max(5, Math.min(20, config.opticalRowsPerColumn || 10));
  const rawSections: Array<{
    id: string;
    name: string;
    startNum: number;
    endNum: number;
    columns: 4 | 5;
  }> = [];

  if (config.opticalPreset === 'exam_auto') {
    const count = Math.max(1, questions.length || 20);
    const cols: 4 | 5 = count <= 40 ? 4 : config.opticalColumnsPerBox;
    rawSections.push({
      id: 'exam-auto',
      name: (config.opticalSubjectTitle || header.courseName || 'پاسخ‌نامه تستی آزمون').trim(),
      startNum: config.opticalStartNumber || 1,
      endNum: (config.opticalStartNumber || 1) + count - 1,
      columns: cols,
    });
  } else if (config.opticalPreset === 'regular_test') {
    const start = Math.max(1, config.opticalStartNumber || 1);
    const count = Math.max(1, Math.min(300, config.opticalQuestionCount || 40));
    rawSections.push({
      id: 'regular-test',
      name: (config.opticalSubjectTitle || header.courseName || 'پاسخ‌نامه سوالات تستی').trim(),
      startNum: start,
      endNum: start + count - 1,
      columns: config.opticalColumnsPerBox,
    });
  } else {
    for (const s of config.opticalSubjects) {
      const start = Math.max(1, s.startNum);
      const end = Math.max(start, Math.min(start + 199, s.endNum));
      rawSections.push({
        id: s.id,
        name: s.name || 'درس',
        startNum: start,
        endNum: end,
        columns: s.columns === 4 ? 4 : 5,
      });
    }
  }

  return rawSections.map((sec) => {
    const nums: number[] = [];
    for (let n = sec.startNum; n <= sec.endNum; n++) nums.push(n);

    // Split into column-major chunks of `rowsPerCol`, keeping box columns balanced
    const totalColsNeeded = Math.max(1, Math.ceil(nums.length / rowsPerCol));
    const displayCols = Math.max(sec.columns, Math.min(totalColsNeeded, 5));
    // If more questions than `displayCols * rowsPerCol`, increase rowsPerCol gently for this box or wrap into sub-bands
    const effectiveRowsPerCol =
      totalColsNeeded > displayCols ? Math.ceil(nums.length / displayCols) : rowsPerCol;

    const columnChunks: number[][] = [];
    for (let c = 0; c < displayCols; c++) {
      const startIdx = c * effectiveRowsPerCol;
      columnChunks.push(nums.slice(startIdx, startIdx + effectiveRowsPerCol));
    }

    return {
      id: sec.id,
      name: sec.name,
      startNum: sec.startNum,
      endNum: sec.endNum,
      columns: displayCols,
      rowsPerCol: effectiveRowsPerCol,
      questionNumbers: nums,
      columnChunks,
    };
  });
}

export interface DescriptiveAnswerRowLayout {
  num: number;
  question: ExamQuestion;
  kind: 'mcq_inline' | 'dotted_parts' | 'stacked_parts' | 'blank_box';
  /** e.g. ['الف)', 'ب)', 'پ)', 'ت)'] */
  partLabels: string[];
  /** Number of columns for dotted_parts (2..4) */
  dottedCols: number;
  /** Minimum row height in px for writing */
  minHeightPx: number;
}

const PERSIAN_PART_LETTERS = ['الف', 'ب', 'پ', 'ت', 'ث', 'ج', 'چ', 'ح'];

/**
 * Analyzes each exam question to produce a crisp, authentic Iranian exam answer-sheet row
 * (just like official final exam / Mehromah answer sheets with dotted sub-parts or spacious blank boxes).
 */
export function analyzeDescriptiveAnswerRows(
  questions: ExamQuestion[]
): DescriptiveAnswerRowLayout[] {
  return questions.map((q, idx) => {
    const num = idx + 1;
    const promptText = `${q.prompt || ''}\n${q.afterImagesText || ''}`.trim();

    // 1) Multiple-choice question inside a mixed descriptive exam
    if (q.optionStyle !== 'none') {
      const labels =
        q.optionStyle === 'abcd_en' ? ['a', 'b', 'c', 'd'] : ['الف', 'ب', 'ج', 'د'];
      return {
        num,
        question: q,
        kind: 'mcq_inline',
        partLabels: labels,
        dottedCols: 4,
        minHeightPx: 42,
      };
    }

    // 2) Detect explicit Persian sub-parts like "الف)" "ب)" "پ)" "ت)" inside prompt
    const subMatches = promptText.match(/(?:^|[\s\n])(الف|ب|پ|ت|ث|ج|چ|ح)\s*[)\-ـ]/g);
    const uniqueSubCount = subMatches ? Math.min(8, new Set(subMatches.map((m) => m.trim()[0])).size) : 0;

    // 3) Detect blank placeholders (....)
    const blankCount = detectBlankCount(q);

    if (uniqueSubCount >= 2) {
      const labels = PERSIAN_PART_LETTERS.slice(0, uniqueSubCount).map((l) => `${l})`);
      // If prompt also has blanks or short items, use horizontal dotted columns; else stacked sub-part lines
      if (blankCount >= 2 || uniqueSubCount >= 4) {
        const dottedCols = uniqueSubCount >= 4 ? 4 : 2;
        const rowsNeeded = Math.ceil(uniqueSubCount / dottedCols);
        return {
          num,
          question: q,
          kind: 'dotted_parts',
          partLabels: labels,
          dottedCols,
          minHeightPx: Math.max(44, rowsNeeded * 32),
        };
      }
      return {
        num,
        question: q,
        kind: 'stacked_parts',
        partLabels: labels,
        dottedCols: 1,
        minHeightPx: Math.max(58, uniqueSubCount * 28 + (q.blankLines || 0) * 14),
      };
    }

    if (blankCount >= 2) {
      const count = Math.min(8, blankCount);
      const labels = PERSIAN_PART_LETTERS.slice(0, count).map((l) => `${l})`);
      const dottedCols = count >= 4 ? 4 : count === 3 ? 3 : 2;
      const rowsNeeded = Math.ceil(count / dottedCols);
      return {
        num,
        question: q,
        kind: 'dotted_parts',
        partLabels: labels,
        dottedCols,
        minHeightPx: Math.max(44, rowsNeeded * 32),
      };
    }

    // 4) Regular descriptive question: spacious clean writing area
    const lines = Math.max(2, q.blankLines > 0 ? q.blankLines : 2);
    return {
      num,
      question: q,
      kind: 'blank_box',
      partLabels: [],
      dottedCols: 1,
      minHeightPx: Math.min(180, Math.max(46, lines * 24)),
    };
  });
}

/**
 * Crisp inline SVG for the Konkoor optical marking instructions bar (matching Attachment 1).
 */
export function buildOpticalGuideHtml(): string {
  return `<div class="omr-guide">
    <div class="omr-guide-group">
      <span class="omr-guide-lbl">غلط:</span>
      <span class="omr-guide-icons" aria-hidden="true">
        <svg width="17" height="17" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="#fff" stroke="#111" stroke-width="1.6"/><line x1="5.5" y1="5.5" x2="14.5" y2="14.5" stroke="#111" stroke-width="1.8"/><line x1="14.5" y1="5.5" x2="5.5" y2="14.5" stroke="#111" stroke-width="1.8"/></svg>
        <svg width="17" height="17" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="#fff" stroke="#111" stroke-width="1.6"/><path d="M5.5 10.5 L8.8 13.8 L15 6.8" fill="none" stroke="#111" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <svg width="17" height="17" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="#fff" stroke="#111" stroke-width="1.6"/><circle cx="10" cy="10" r="2.6" fill="#111"/></svg>
        <svg width="17" height="17" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="#fff" stroke="#111" stroke-width="1.6"/><path d="M2 10 A8 8 0 0 0 18 10 Z" fill="#111"/></svg>
        <svg width="17" height="17" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="#fff" stroke="#111" stroke-width="1.6"/><path d="M10 2 A8 8 0 0 1 10 18 Z" fill="#111"/></svg>
      </span>
    </div>
    <div class="omr-guide-group">
      <span class="omr-guide-lbl">صحیح:</span>
      <svg width="34" height="22" viewBox="0 0 46 28" aria-hidden="true">
        <rect x="2" y="13" width="18" height="11" rx="5.5" fill="#111"/>
        <path d="M21 15 L33 3 L38 8 L26 20 L19 22 Z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M20 21 L24 19.5 L21.5 17 Z" fill="#111"/>
      </svg>
    </div>
    <span class="omr-guide-note">پاسخ سوالات باید با مداد مشکی نرم و پررنگ در محل مربوطه مطابق نمونه صحیح علامت‌گذاری شود.</span>
  </div>`;
}

/**
 * Generates a self-contained printable A4 HTML+CSS Student Blank Answer Sheet (both Descriptive & Konkoor OMR modes).
 */
export function generateStandaloneStudentAnswerSheetHtml(
  header: ExamHeaderConfig,
  questions: ExamQuestion[],
  config: StudentAnswerSheetConfig
): string {
  const faFont = resolvePersianFont(header.persianFont);
  const enFont = resolveEnglishFont(header.englishFont);
  const palette = OPTICAL_PALETTES[config.opticalColor];
  const sheetTitle = (config.sheetTitle || 'پاسخ‌برگ امتحانی').trim();

  let headerHtml = '';
  if (config.headerMode === 'logo_exam') {
    headerHtml = `<div class="sh-hdr-wrap">${buildHeaderTableHtml(
      { ...header, headerTemplate: 'logo_exam' },
      '۱',
      '۱',
      sheetTitle
    )}</div>`;
  } else if (config.headerMode === 'exam_header') {
    headerHtml = `<div class="sh-hdr-wrap">${buildHeaderTableHtml(
      header,
      '۱',
      '۱',
      sheetTitle
    )}</div>`;
  } else if (config.headerMode === 'compact') {
    headerHtml = `<div class="sh-compact-hdr">
      <div class="sh-compact-top">
        <div class="sh-compact-title">${escapeHtml(toPersianDigits(sheetTitle))}</div>
        <div class="sh-compact-course">${escapeHtml(toPersianDigits(header.courseName || header.examTitleAndYear || ''))}</div>
      </div>
      <div class="sh-compact-grid">
        <div><strong>نام و نام خانوادگی:</strong> ......................................</div>
        <div><strong>شماره داوطلب / صندلی:</strong> ....................</div>
        <div><strong>پایه / کلاس / رشته:</strong> ${escapeHtml(toPersianDigits([header.gradeLevel ? `پایه ${header.gradeLevel.replace(/^پایه\s*/, '')}` : '', header.className ? `کلاس ${header.className.replace(/^کلاس\s*/, '')}` : '', header.fieldOfStudy].filter(Boolean).join(' — ') || '....................'))}</div>
        <div><strong>تاریخ:</strong> <bdi dir="ltr">${escapeHtml(toPersianDigits(header.examDate || '..../../..'))}</bdi></div>
      </div>
    </div>`;
  }

  let mainBodyHtml = '';

  if (config.mode === 'optical_mcq') {
    const boxes = resolveOpticalSubjectBoxes(header, questions, config);
    const bubbleLabels = getOpticalBubbleLabels(config.opticalBubbleStyle);
    const guideHtml = config.opticalShowGuide ? buildOpticalGuideHtml() : '';

    const boxesHtml = boxes
      .map((box) => {
        const colsHtml = box.columnChunks
          .map((colNums) => {
            const rowsHtml = colNums
              .map((n) => {
                const bubblesHtml = bubbleLabels
                  .map((lbl) => `<span class="omr-bub">${escapeHtml(lbl)}</span>`)
                  .join('');
                return `<div class="omr-row">
                  <span class="omr-num">${toPersianDigits(n)}</span>
                  <span class="omr-bubs">${bubblesHtml}</span>
                </div>`;
              })
              .join('');
            return `<div class="omr-col">${rowsHtml}</div>`;
          })
          .join('');

        return `<div class="omr-box" style="--omr-cols:${box.columns};">
          <div class="omr-box-hdr">${escapeHtml(toPersianDigits(box.name))}</div>
          <div class="omr-box-grid" style="grid-template-columns:repeat(${box.columns}, minmax(0, 1fr));">
            ${colsHtml}
          </div>
        </div>`;
      })
      .join('');

    const timingFooterHtml = config.opticalShowTimingMarks
      ? `<div class="omr-timing-row"><span class="omr-timing-mark"></span><span class="omr-timing-mark"></span></div>`
      : '';

    mainBodyHtml = `
      ${guideHtml}
      <div class="omr-boxes-wrap">${boxesHtml}</div>
      ${timingFooterHtml}
    `;
  } else {
    // Descriptive Student Blank Answer Sheet (exact match to Attachments 2 & 3)
    const rows = analyzeDescriptiveAnswerRows(questions);
    const rowsHtml =
      rows.length === 0
        ? `<tr><td colspan="${config.showScores ? 3 : 2}" style="text-align:center;padding:30px;color:#64748b;">هنوز سوالی در آزمون ثبت نشده است.</td></tr>`
        : rows
            .map((row) => {
              let innerHtml = '';
              if (row.kind === 'mcq_inline') {
                innerHtml = `<div class="ds-mcq-row">
                  <span class="ds-mcq-hint">گزینه صحیح را علامت بزنید:</span>
                  <div class="ds-mcq-bubs">${row.partLabels
                    .map((l) => `<span class="ds-mcq-bub">${escapeHtml(l)}</span>`)
                    .join('')}</div>
                </div>`;
              } else if (row.kind === 'dotted_parts') {
                innerHtml = `<div class="ds-dotted-grid" style="grid-template-columns:repeat(${row.dottedCols}, minmax(0, 1fr));">
                  ${row.partLabels
                    .map(
                      (lbl) =>
                        `<div class="ds-dotted-item"><span class="ds-part-lbl">${escapeHtml(lbl)}</span><span class="ds-dots"></span></div>`
                    )
                    .join('')}
                </div>`;
              } else if (row.kind === 'stacked_parts') {
                innerHtml = `<div class="ds-stacked-parts">
                  ${row.partLabels
                    .map(
                      (lbl) =>
                        `<div class="ds-stacked-row"><span class="ds-part-lbl">${escapeHtml(lbl)}</span></div>`
                    )
                    .join('')}
                </div>`;
              } else {
                innerHtml = `<div style="min-height:${row.minHeightPx}px;"></div>`;
              }

              return `<tr class="ds-row">
                <td class="ds-c-num">${toPersianDigits(row.num)}</td>
                <td class="ds-c-body" style="min-height:${row.minHeightPx}px;">${innerHtml}</td>
                ${config.showScores ? `<td class="ds-c-score">${escapeHtml(toPersianDigits(row.question.score || ''))}</td>` : ''}
              </tr>`;
            })
            .join('');

    const footerRowHtml = config.showFooterPageNum
      ? `<tr><td colspan="${config.showScores ? 3 : 2}" class="ds-footer-cell">صفحه ۱ از ۱</td></tr>`
      : '';

    mainBodyHtml = `
      <table class="ds-table">
        <colgroup>
          <col style="width:7%;">
          <col style="width:${config.showScores ? '86%' : '93%'};">
          ${config.showScores ? '<col style="width:7%;">' : ''}
        </colgroup>
        <thead>
          <tr>
            <th>ردیف</th>
            <th>پاسخ‌برگ</th>
            ${config.showScores ? '<th>نمره</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          ${footerRowHtml}
        </tbody>
      </table>
    `;
  }

  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(toPersianDigits(sheetTitle))}</title>
<link rel="icon" type="image/svg+xml" href="${APP_FAVICON_DATA_URI}" />
<style>
  @page { size: A4 portrait; margin: 1.0cm 1.2cm 1.0cm 1.2cm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 16px;
    background: #eef2f7;
    color: #000;
    font-family: ${faFont.cssStack};
    direction: rtl;
  }
  .sh-sheet {
    position: relative;
    width: 210mm;
    min-height: 297mm;
    margin: 0 auto;
    background: #fff;
    padding: 10mm;
    border: 1px solid #cbd5e1;
  }
  .sh-hdr-wrap { margin-bottom: 10px; }
  .sh-hdr-wrap table { width: 100%; border-collapse: collapse; }
  .hdr-table, .hdr-table td { border: 1px solid #000; }
  .hdr-table td { padding: 4px 8px; font-size: 13px; font-weight: bold; }
  .center { text-align: center; }
  .right { text-align: right; }
  .nowrap { white-space: nowrap; }
  .stamp { color: #94a3b8; vertical-align: middle; text-align: center; white-space: pre-line; }
  .grader-cell { padding: 0 !important; }
  .grader-table { width: 100%; border-collapse: collapse; }
  .grader-table td { border: none !important; padding: 5px 10px; width: 25%; font-size: 12px; font-weight: bold; line-height: 1.55; vertical-align: top; }
  .grader-table td.grader-divider { border-left: 1px solid #000 !important; }
  .hs-hdr { border: 1px solid #000; background: #fff; font-size: 13px; font-weight: bold; line-height: 1.45; }
  .hs-top { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px 6px; }
  .hs-seat-col { width: 25%; text-align: center; }
  .hs-seat-box { width: 112px; max-width: 100%; height: 42px; border: 1px solid #000; margin: 4px auto 0; }
  .hs-title-col { width: 50%; text-align: center; line-height: 1.55; padding: 0 4px; }
  .hs-stamp-col { width: 25%; display: flex; justify-content: center; align-items: center; }
  .hs-stamp-box { width: 132px; max-width: 100%; height: 58px; border: 1px solid #000; display: flex; align-items: center; justify-content: center; text-align: center; padding: 4px 8px; white-space: pre-line; }
  .hs-info { padding: 4px 12px 8px; }
  .hs-info-tbl { width: 100%; border-collapse: collapse; }
  .hs-info-tbl td { border: none !important; padding: 2.5px 2px; font-size: 13px; font-weight: bold; vertical-align: top; }
  .hs-grader { border-top: 1px solid #000; display: flex; font-size: 12.5px; }
  .hs-grader-half { width: 50%; padding: 5px 12px; }
  .hs-grader-divider { border-left: 1px solid #000; }
  .hs-grader-row { display: flex; justify-content: space-between; gap: 8px; margin-top: 3px; }
  .hs-grader-row:first-child { margin-top: 0; }
  .hs-grader-row > span { flex: 1; }
  .lg-hdr { border: 1.5px solid #000; background: #fff; color: #000; }
  .lg-top { display: grid; grid-template-columns: 33% 34% 33%; align-items: stretch; padding: 8px 12px 6px; gap: 8px; }
  .lg-col-right { display: flex; flex-direction: column; justify-content: space-between; text-align: right; }
  .lg-brand-row { display: flex; align-items: center; gap: 8px; }
  .lg-logo-img { max-height: 54px; max-width: 68px; object-fit: contain; flex-shrink: 0; }
  .lg-logo-placeholder { width: 46px; height: 46px; border-radius: 50%; border: 1.5px solid #000; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 10px; font-weight: bold; color: #475569; line-height: 1.15; flex-shrink: 0; }
  .lg-brand-texts { min-width: 0; line-height: 1.25; }
  .lg-brand-title { font-size: 15.5px; font-weight: 800; }
  .lg-brand-sub { font-size: 11.5px; font-weight: 700; color: #334155; margin-top: 2px; }
  .lg-field-line { font-size: 12px; font-weight: 700; margin-top: 8px; }
  .lg-col-center { display: flex; flex-direction: column; align-items: center; justify-content: space-between; text-align: center; }
  .lg-basme { font-size: 11.5px; font-weight: 700; }
  .lg-center-mid { margin: 4px 0; }
  .lg-dark-badge { display: inline-block; background: #000; color: #fff; padding: 2px 16px; font-size: 14.5px; font-weight: 800; line-height: 1.35; }
  .lg-sheet-sub { font-size: 15px; font-weight: 800; margin-top: 4px; }
  .lg-pages-line { font-size: 11.5px; font-weight: 700; }
  .lg-col-left { display: flex; flex-direction: column; justify-content: space-between; text-align: right; font-size: 12px; font-weight: 700; padding-right: 12px; }
  .lg-id-box { height: 24px; width: 100%; max-width: 165px; border: 1px solid #000; margin-top: 3px; background: #fff; }
  .lg-student-lines { margin-top: 6px; line-height: 1.45; }
  .lg-strip { width: 100%; border-collapse: collapse; border-top: 1px solid #000; font-size: 12.5px; font-weight: 700; }
  .lg-strip td { padding: 4px 10px; border-left: 1px solid #000; border-bottom: none; border-top: none; border-right: none; }
  .lg-strip td:last-child { border-left: none; }
  .lg-notice { border-top: 1px solid #000; padding: 4px 12px; text-align: center; font-size: 11px; font-weight: 600; }
  .en-inline { font-family: ${enFont.cssStack}; font-size: 12.5px; display: inline-block; padding: 0 2px; }
  .sh-compact-hdr { border: 1.5px solid ${config.mode === 'optical_mcq' ? palette.border : '#000'}; border-radius: 6px; padding: 8px 12px; margin-bottom: 10px; }
  .sh-compact-top { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid ${config.mode === 'optical_mcq' ? palette.border : '#000'}; padding-bottom: 5px; margin-bottom: 6px; }
  .sh-compact-title { font-size: 15px; font-weight: 800; }
  .sh-compact-course { font-size: 13px; font-weight: 700; }
  .sh-compact-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 14px; font-size: 12.5px; }

  /* Descriptive Student Answer Sheet Table */
  .ds-table { width: 100%; border-collapse: collapse; border: 1.5px solid #000; }
  .ds-table th, .ds-table td { border: 1px solid #000; }
  .ds-table thead th { background: #fff; padding: 5px 6px; font-size: 13.5px; font-weight: 800; text-align: center; border-bottom: 2px solid #000; }
  .ds-row { page-break-inside: avoid; break-inside: avoid; }
  .ds-c-num { text-align: center; vertical-align: middle; font-weight: 800; font-size: 13.5px; }
  .ds-c-body { padding: 6px 10px; vertical-align: top; }
  .ds-c-score { text-align: center; vertical-align: middle; font-weight: 700; font-size: 12.5px; }
  .ds-dotted-grid { display: grid; gap: 10px 14px; padding: 4px 0; }
  .ds-dotted-item { display: flex; align-items: baseline; gap: 6px; font-size: 13px; font-weight: 700; }
  .ds-part-lbl { white-space: nowrap; font-weight: 800; }
  .ds-dots { flex: 1; border-bottom: 1px dotted #475569; min-width: 36px; height: 14px; }
  .ds-stacked-parts { display: flex; flex-direction: column; gap: 12px; padding: 2px 0 6px; }
  .ds-stacked-row { min-height: 22px; font-size: 13px; font-weight: 700; }
  .ds-mcq-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 4px 2px; }
  .ds-mcq-hint { font-size: 12px; color: #334155; }
  .ds-mcq-bubs { display: inline-flex; gap: 10px; align-items: center; }
  .ds-mcq-bub { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 22px; border-radius: 999px; border: 1.4px solid #111; font-size: 12px; font-weight: 700; }
  .ds-footer-cell { text-align: center; padding: 5px; font-size: 12px; font-weight: 700; }

  /* Konkoor / Optical MCQ Bubble Sheet */
  .omr-guide { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 12px; margin: 4px 0 10px; font-size: 11.5px; font-weight: 700; color: #111; }
  .omr-guide-group { display: inline-flex; align-items: center; gap: 5px; }
  .omr-guide-icons { display: inline-flex; align-items: center; gap: 3px; }
  .omr-guide-note { font-size: 11px; font-weight: 600; }
  .omr-boxes-wrap { display: flex; flex-direction: column; gap: 14px; align-items: center; }
  .omr-box { width: 100%; border: 1.6px solid ${palette.border}; border-radius: 3px; background: #fff; overflow: hidden; page-break-inside: avoid; break-inside: avoid; }
  .omr-box-hdr { text-align: center; padding: 4px 10px; font-size: 17px; font-weight: 800; color: ${palette.headerText}; border-bottom: 1.5px solid ${palette.border}; background: ${palette.headerBg}; }
  .omr-box-grid { display: grid; direction: rtl; }
  .omr-col { padding: 7px 6px; border-left: 1.2px solid ${palette.border}; display: flex; flex-direction: column; gap: 5px; }
  .omr-col:last-child { border-left: none; }
  .omr-row { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
  .omr-num { min-width: 24px; text-align: left; font-size: 12.5px; font-weight: 800; color: #111; line-height: 1; }
  .omr-bubs { display: inline-flex; align-items: center; gap: 3px; direction: rtl; }
  .omr-bub { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 13px; border-radius: 7px; border: 1.15px solid ${palette.bubbleBorder}; color: ${palette.bubbleText}; font-size: 9.5px; font-weight: 700; line-height: 1; background: #fff; }
  .omr-timing-row { display: flex; justify-content: space-between; align-items: center; margin-top: 10px; padding: 0 12px; }
  .omr-timing-mark { display: inline-block; width: 18px; height: 11px; border-radius: 4px; background: #111; }

  @media print {
    body { background: #fff; padding: 0; }
    .sh-sheet { width: auto; min-height: auto; padding: 0; margin: 0; border: none; }
  }
</style>
</head>
<body>
  <div class="sh-sheet">
    ${headerHtml}
    ${mainBodyHtml}
  </div>
</body>
</html>`;
}
