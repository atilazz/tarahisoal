import { ExamHeaderConfig, ExamQuestion } from '../types/examBuilder';
import {
  clampSpacingOffset,
  getExamDensityMetrics,
  resolveGraderRowMode,
  resolveHeaderRepeatMode,
  resolveOptionLayout,
  resolveQuestionImageLayout,
  splitTextWithInlineTables,
} from './mixedTextHelpers';

import { stripRichMarkup } from './richTextMath';

export interface PaginatedQuestionEntry {
  question: ExamQuestion;
  globalIndex: number;
}

export interface PaginatedExamPage {
  pageNumber: number; // 1-indexed
  showSchoolHeader: boolean;
  showTitleRow: boolean;
  showFooterRow: boolean;
  items: PaginatedQuestionEntry[];
}

// Calibrated directly against real Microsoft Word A4 portrait output:
// 297mm height - 1.0cm top/bottom margins = 277mm = 15704 twips ≈ 1047px at 96dpi
// 210mm width - 1.2cm left/right margins = 186mm usable; 89% question column ≈ 165.5mm ≈ 626px
const A4_CONTENT_HEIGHT_PX = 1047;
const SCHOOL_HEADER_WITH_GRADER_PX = 148;
const SCHOOL_HEADER_NO_GRADER_PX = 104;
const TITLE_ROW_HEIGHT_PX = 22;
const FOOTER_ROW_HEIGHT_PX = 24;

function visualLineLength(line: string): number {
  const cleaned = stripRichMarkup(line)
    .replace(/\\(?:frac|dfrac|tfrac|sqrt|ce|mathrm|text|mathbf|left|right|cdot|times|rightarrow|rightleftharpoons|circ|Delta|alpha|beta|gamma|theta|pi|sin|cos|tan|log|ln)\b/g, 'x')
    .replace(/[{}^_\\]/g, '')
    .trim();
  return cleaned.length;
}

function estimateTextBlockHeightPx(text: string, charsPerLine: number, lineHeightPx: number, extraPx = 1): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  let totalH = 0;
  for (const part of splitTextWithInlineTables(trimmed)) {
    if (part.type === 'table' && part.spec) {
      totalH += part.spec.rows * 22 + 6;
    } else if (part.text) {
      let wrappedLines = 0;
      for (const line of part.text.split('\n')) {
        if (!line.trim()) continue;
        const vLen = visualLineLength(line);
        wrappedLines += Math.max(1, Math.ceil(vLen / charsPerLine));
      }
      totalH += wrappedLines * lineHeightPx;
    }
  }
  return totalH > 0 ? totalH + extraPx : 0;
}

export function estimateQuestionHeightPx(
  q: ExamQuestion,
  showInlineKey = false,
  header?: Partial<ExamHeaderConfig> | null
): number {
  const dm = getExamDensityMetrics(header?.examDensity);
  const qOff = clampSpacingOffset(header?.questionLineSpacing);
  const oOff = clampSpacingOffset(header?.optionLineSpacing);
  const cOff = clampSpacingOffset(header?.codeLineSpacing);
  // Word B Mitra 11.5pt with auto spacing renders ~16.2px per line; Courier New 10pt renders ~14.5px
  const qLinePx = 16.2 * ((dm.baseLineHeight + qOff) / 1.24);
  const cLinePx = 14.5 * ((dm.baseCodeLineHeight + cOff) / 1.3);
  const oLinePx = 16.2 * ((dm.baseOptionLineHeight + oOff) / 1.22);

  let h = Math.round(dm.cellPadYPt * 2.1 + 3);

  // B Mitra 11.5pt fits ~106 chars on a 165.5mm Word cell line; Courier New 10pt fits ~82
  h += estimateTextBlockHeightPx(q.prompt || '', 106, qLinePx, Math.max(0, dm.sectionGapPx - 1));
  h += estimateTextBlockHeightPx(q.codeBlock || '', 82, cLinePx, dm.sectionGapPx);

  const imgs = q.images ?? [];
  const imgLayout = resolveQuestionImageLayout(q);
  const hasBesideText =
    imgs.length > 0 &&
    imgLayout === 'stack' &&
    q.afterImagesPosition === 'beside' &&
    Boolean((q.afterImagesText || '').trim());

  let imgBlockH = 0;
  if (imgs.length > 0) {
    if (imgLayout === 'row' && imgs.length > 1) {
      const perRow = Math.min(4, imgs.length);
      const colMaxW = Math.floor(540 / perRow);
      for (let i = 0; i < imgs.length; i += perRow) {
        const chunk = imgs.slice(i, i + perRow);
        let rowMaxH = 0;
        for (const img of chunk) {
          const w = Math.min(colMaxW, Math.max(40, img.width || colMaxW));
          const aspect =
            img.naturalWidth && img.naturalHeight && img.naturalWidth > 0
              ? img.naturalHeight / img.naturalWidth
              : 0.68;
          const captionH = img.caption?.trim() ? 16 : 0;
          rowMaxH = Math.max(rowMaxH, Math.round(w * aspect) + captionH + 6);
        }
        imgBlockH += rowMaxH + 3;
      }
    } else if (imgLayout === 'free') {
      let maxBottom = 130;
      for (const img of imgs) {
        const w = Math.min(540, Math.max(40, img.width || 150));
        const aspect =
          img.naturalWidth && img.naturalHeight && img.naturalWidth > 0
            ? img.naturalHeight / img.naturalWidth
            : 0.68;
        const bottom = (img.offsetY ?? 0) + Math.round(w * aspect) + (img.caption?.trim() ? 16 : 6);
        if (bottom > maxBottom) maxBottom = bottom;
      }
      imgBlockH += maxBottom + 6;
    } else {
      for (const img of imgs) {
        const w = Math.min(540, Math.max(40, img.width || 220));
        const aspect =
          img.naturalWidth && img.naturalHeight && img.naturalWidth > 0
            ? img.naturalHeight / img.naturalWidth
            : 0.65;
        const captionH = img.caption?.trim() ? 16 : 0;
        imgBlockH += Math.round(w * aspect) + captionH + 6;
      }
    }
  }

  const afterTextH = estimateTextBlockHeightPx(q.afterImagesText || '', hasBesideText ? 52 : 106, 16, 1);
  if (hasBesideText) {
    h += Math.max(imgBlockH, afterTextH);
  } else {
    h += imgBlockH + afterTextH;
  }

  const tables = q.tables ?? [];
  for (const tbl of tables) {
    const rowCount = Array.isArray(tbl.cells) ? tbl.cells.length : tbl.rows || 1;
    h += rowCount * 21 + 6;
  }

  if (q.matching?.enabled) {
    const mRows = Math.max(q.matching.rightItems?.length || 0, q.matching.leftItems?.length || 0);
    h += mRows * 21 + (q.matching.showTitles ? 20 : 4);
  }

  if (q.optionStyle && q.optionStyle !== 'none') {
    if (q.optionStyle === 'tf_fa' || q.optionStyle === 'tf_en') {
      // True/False option boxes are intentionally hidden on exam sheets.
    } else {
      const opts: [string, string, string, string] = Array.isArray(q.options)
        ? [q.options[0] || '', q.options[1] || '', q.options[2] || '', q.options[3] || '']
        : ['', '', '', ''];
      const optImgSlots = new Set<string>(
        (q.images || [])
          .filter((im) => im.slot && im.slot.startsWith('opt'))
          .map((im) => im.slot as string)
      );
      const visibleIdxs = [0, 1, 2, 3].filter(
        (idx) => (opts[idx] || '').trim() !== '' || optImgSlots.has(`opt${idx}`)
      );
      if (visibleIdxs.length > 0) {
        const layout = resolveOptionLayout(q.optionLayout, opts);
        const visibleOpts = visibleIdxs.map((idx) => opts[idx] || '');
        const hasFracMath = visibleOpts.some((o) => /\\d?frac|\\sqrt/.test(o));
        const mathBoost = hasFracMath ? 7 : 0;
        if (layout === 'row') {
          h += (showInlineKey ? 24 : 18) + mathBoost + dm.optionGapPx + Math.round(oOff * 6);
        } else if (layout === 'grid') {
          let gridH = 0;
          for (let k = 0; k < visibleOpts.length; k += 2) {
            const rMax = Math.max(
              visualLineLength(visibleOpts[k] || ''),
              visualLineLength(visibleOpts[k + 1] || '')
            );
            gridH += Math.max(1, Math.ceil(rMax / 50)) * (oLinePx + (hasFracMath ? 3 : 0));
          }
          h += gridH + dm.optionGapPx + (showInlineKey ? 10 : 2);
        } else {
          let totalOptLines = 0;
          for (const opt of visibleOpts) {
            totalOptLines += Math.max(1, Math.ceil(visualLineLength(opt) / 98));
          }
          h += totalOptLines * (oLinePx + (hasFracMath ? 2 : 0)) + dm.optionGapPx * 2 + (showInlineKey ? 10 : 2);
        }
      }
    }
  }

  if (showInlineKey && q.answer) {
    const hasMcqAns = q.answer.correctOption !== undefined && q.answer.correctOption !== null;
    const ansText = (q.answer.answerText || '').trim();
    const blanksText = (q.answer.blankAnswers || []).filter((b) => (b || '').trim()).join(' | ');
    const noteText = (q.answer.answerNote || '').trim();
    const combinedBox = [ansText, blanksText, noteText].filter(Boolean).join(' ');
    if (combinedBox) {
      h += 12 + estimateTextBlockHeightPx(combinedBox, 96, 15.5, 4);
    } else if (hasMcqAns) {
      h += 24;
    }
  }

  if (q.blankLines > 0) {
    const isDottedTpl =
      header?.headerTemplate === 'formal_double_frame' ||
      header?.headerTemplate === 'formal_side_student' ||
      header?.headerTemplate === 'classic_circle_num' ||
      header?.headerTemplate === 'modern_rounded_card' ||
      header?.headerTemplate === 'academic_double_rule' ||
      header?.headerTemplate === 'minimal_dashed_box' ||
      header?.headerTemplate === 'timeline_modern';
    h += q.blankLines * (isDottedTpl ? 16 : 11);
  }

  return Math.max(28, Math.round(h));
}

export function getPageVisibility(
  header: ExamHeaderConfig,
  pageNumber: number
): { showSchoolHeader: boolean; showTitleRow: boolean } {
  const showHeaderBase = header.showHeader !== false && header.headerTemplate !== 'none';
  const repeatTitleEvery = header.repeatTitleOnEveryPage !== false;
  const repeatMode = resolveHeaderRepeatMode(header);
  const isFirst = pageNumber === 1;
  const isOdd = pageNumber % 2 === 1;

  const showSchoolHeader =
    showHeaderBase &&
    (repeatMode === 'all' ? true : repeatMode === 'odd' ? isOdd : isFirst);
  const showTitleRow = repeatTitleEvery
    ? true
    : repeatMode === 'all'
      ? true
      : repeatMode === 'odd'
        ? isOdd
        : isFirst;

  return { showSchoolHeader, showTitleRow };
}

export function paginateExamQuestions(
  header: ExamHeaderConfig,
  questions: ExamQuestion[],
  showInlineKey = false
): PaginatedExamPage[] {
  const isHighschoolTpl = header.headerTemplate === 'highschool';
  const hasGraderRow = resolveGraderRowMode(header) !== 'none';
  const schoolHeaderHeight = hasGraderRow
    ? isHighschoolTpl
      ? 172
      : SCHOOL_HEADER_WITH_GRADER_PX
    : isHighschoolTpl
      ? 128
      : SCHOOL_HEADER_NO_GRADER_PX;

  if (questions.length === 0) {
    const vis = getPageVisibility(header, 1);
    return [
      {
        pageNumber: 1,
        showSchoolHeader: vis.showSchoolHeader,
        showTitleRow: vis.showTitleRow,
        showFooterRow: true,
        items: [],
      },
    ];
  }

  const pages: PaginatedExamPage[] = [];
  let currentPageNum = 1;

  const makeEmptyPage = (pageNumber: number): { page: PaginatedExamPage; used: number } => {
    const vis = getPageVisibility(header, pageNumber);
    let used = 0;
    if (vis.showSchoolHeader) used += schoolHeaderHeight;
    if (vis.showTitleRow) used += TITLE_ROW_HEIGHT_PX;
    return {
      page: {
        pageNumber,
        showSchoolHeader: vis.showSchoolHeader,
        showTitleRow: vis.showTitleRow,
        showFooterRow: false,
        items: [],
      },
      used,
    };
  };

  let active = makeEmptyPage(currentPageNum);

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const qHeight = estimateQuestionHeightPx(q, showInlineKey, header);
    const isLast = i === questions.length - 1;
    const neededForThis = qHeight + (isLast ? FOOTER_ROW_HEIGHT_PX : 0);

    if (active.page.items.length > 0 && active.used + neededForThis > A4_CONTENT_HEIGHT_PX) {
      pages.push(active.page);
      currentPageNum += 1;
      active = makeEmptyPage(currentPageNum);
    }

    active.page.items.push({ question: q, globalIndex: i });
    active.used += qHeight;
  }

  active.page.showFooterRow = true;
  pages.push(active.page);

  return pages;
}
