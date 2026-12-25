import {
  DEFAULT_EXAM_INSTRUCTION,
  ExamHeaderConfig,
  ExamHeaderTemplate,
  MatchingBlock,
  formatMatchingLabel,
} from '../types/examBuilder';
import { escapeHtml, formatExamDigits, isPrimarilyEnglish, toPersianDigits } from './mixedTextHelpers';
import { hasMathFormula, renderRichTextToHtml } from './richTextMath';

export const MODERN_SHEET_TEMPLATES: readonly ExamHeaderTemplate[] = [
  'formal_double_frame',
  'classic_circle_num',
  'modern_rounded_card',
  'academic_double_rule',
  'formal_side_student',
  'minimal_dashed_box',
  'timeline_modern',
];

export function isModernSheetTemplate(tpl?: ExamHeaderTemplate): boolean {
  return Boolean(tpl && MODERN_SHEET_TEMPLATES.includes(tpl));
}

export interface ModernHeaderMeta {
  schoolName: string;
  orgName: string;
  examTitle: string;
  courseName: string;
  teacherName: string;
  examDate: string;
  duration: string;
  startTime: string;
  academicYear: string;
  gradeClass: string;
  classLabel: string;
  questionCount: string;
  totalScore: string;
  totalPages: string;
  pageNumber: string;
  instruction: string;
}

export function extractAcademicYear(examTitleAndYear: string): string {
  const m = examTitleAndYear.match(/([0-9۰-۹]{4}\s*[-–/]\s*[0-9۰-۹]{2,4})/);
  return m ? toPersianDigits(m[1].replace(/\s+/g, '')) : '';
}

export function getModernHeaderMeta(
  header: ExamHeaderConfig,
  pageNumberLabel: string,
  totalPagesLabel: string,
  questionCount?: number,
  totalScoreLabel?: string
): ModernHeaderMeta {
  const schoolName = (header.schoolAndShift || header.logoBrandTitle || header.districtOffice || '').trim();
  const examTitle = (header.examTitleAndYear || header.courseName || 'برگه آزمون').trim();
  const grade = (header.gradeLevel || '').trim();
  const cls = (header.className || '').trim();
  const field = (header.fieldOfStudy || '').trim();
  const gradeClass = [grade, cls, field].filter(Boolean).join(' - ');
  const yearFromTitle = extractAcademicYear(header.examTitleAndYear || '');
  const instruction =
    header.examInstruction !== undefined ? header.examInstruction : DEFAULT_EXAM_INSTRUCTION;

  return {
    schoolName,
    orgName: schoolName,
    examTitle,
    courseName: (header.courseName || '').trim(),
    teacherName: (header.teacherName || '').trim(),
    examDate: (header.examDate || '').trim(),
    duration: (header.duration || '').trim(),
    startTime: (header.startTime || '').trim(),
    academicYear: yearFromTitle || (header.examShift || '').trim() || '۱۴۰۵-۱۴۰۶',
    gradeClass,
    classLabel: gradeClass,
    questionCount: questionCount !== undefined ? toPersianDigits(questionCount) : '—',
    totalScore: totalScoreLabel ? toPersianDigits(totalScoreLabel) : '—',
    totalPages: toPersianDigits(totalPagesLabel || '1'),
    pageNumber: toPersianDigits(pageNumberLabel || '1'),
    instruction: instruction.trim(),
  };
}

function safeDateHtml(rawDate: string): string {
  const trimmed = toPersianDigits(rawDate).trim();
  if (!trimmed) return '—';
  const safe = escapeHtml(trimmed);
  const protectedText = `&#8206;${safe.replace(/([/\-–])/g, '&#8206;$1&#8206;')}&#8206;`;
  return `<bdi dir="ltr" style="display:inline-block;direction:ltr;unicode-bidi:isolate;">${protectedText}</bdi>`;
}

function safeMixed(text: string, fallback = '—'): string {
  const t = text.trim();
  if (!t) return fallback;
  return renderRichTextToHtml(t, { defaultBold: false });
}

export function renderMatchingBlockHtml(
  matching?: MatchingBlock | null,
  useEnglishDigits = false
): string {
  if (!matching || !matching.enabled) return '';
  const rightItems = matching.rightItems || [];
  const leftItems = matching.leftItems || [];
  const rows = Math.max(rightItems.length, leftItems.length);
  if (rows === 0) return '';

  const autoIsLtr = [...rightItems, ...leftItems].some((t) => isPrimarilyEnglish(t || ''));
  const dir: 'rtl' | 'ltr' =
    matching.direction === 'ltr'
      ? 'ltr'
      : matching.direction === 'rtl'
        ? 'rtl'
        : autoIsLtr
          ? 'ltr'
          : 'rtl';
  const isLtr = dir === 'ltr';
  const rawWp = Number(matching.widthPercent);
  const widthPercent =
    rawWp === 35 || rawWp === 50 || rawWp === 75 || rawWp === 100 || rawWp === 0 ? rawWp : 0;
  const align: 'right' | 'center' | 'left' =
    matching.align === 'left' || matching.align === 'center' || matching.align === 'right'
      ? matching.align
      : isLtr
        ? 'left'
        : 'right';

  const tableWidthCss = widthPercent === 0 ? 'auto' : `${widthPercent}%`;
  const minWStyle = widthPercent === 0 ? 'min-width:280px;' : '';
  const tableMarginCss =
    widthPercent === 100
      ? '6px 0'
      : align === 'center'
        ? '6px auto'
        : align === 'left'
          ? '6px auto 6px 0'
          : '6px 0 6px auto';

  const showTitles = matching.showTitles === true;
  const rTitle = (matching.rightTitle || (isLtr ? 'A' : 'ستون اول')).trim();
  const lTitle = (matching.leftTitle || (isLtr ? 'B' : 'ستون دوم')).trim();
  const hasOuter = matching.outerBorder === true;
  const hasInner = matching.innerBorder === true;
  const tblClasses = [
    'q-matching-tbl',
    hasOuter ? 'q-matching-outer' : '',
    hasInner ? 'q-matching-inner' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const outerStyle = hasOuter ? 'border:1.2pt solid #000;' : 'border:none;';
  const cellBorderStyle = hasInner
    ? 'border:1pt solid #000;padding:4pt 7pt;'
    : 'border:none;padding:2.5pt 6pt;';
  const dotCellStyle = hasInner
    ? 'border:1pt solid #000;padding:2pt;width:18px;text-align:center;vertical-align:middle;font-size:11.5px;line-height:1;color:#000;'
    : 'border:none;padding:2pt;width:18px;text-align:center;vertical-align:middle;font-size:11.5px;line-height:1;color:#000;';
  const gapCellStyle = `${hasInner ? 'border:1pt solid #000;' : 'border:none;'}width:${
    widthPercent === 0 ? '48px' : '14%'
  };min-width:40px;`;

  const headerRow =
    showTitles && (rTitle || lTitle)
      ? `<tr class="match-hdr-row"${hasInner ? ' style="background:#f8fafc;"' : ''}>
          <th colspan="2" style="${cellBorderStyle}border-bottom:${hasInner ? '1pt solid #000' : '1pt solid #64748b'};text-align:${hasInner ? 'center' : isLtr ? 'left' : 'right'};font-weight:700;">${rTitle ? escapeHtml(formatExamDigits(rTitle, useEnglishDigits || isLtr)) : ''}</th>
          <th style="${gapCellStyle}"></th>
          <th colspan="2" style="${cellBorderStyle}border-bottom:${hasInner ? '1pt solid #000' : '1pt solid #64748b'};text-align:${hasInner ? 'center' : isLtr ? 'left' : 'right'};font-weight:700;">${lTitle ? escapeHtml(formatExamDigits(lTitle, useEnglishDigits || isLtr)) : ''}</th>
        </tr>`
      : '';

  const bodyRows = Array.from({ length: rows }, (_, i) => {
    const rText = rightItems[i];
    const lText = leftItems[i];
    const rLblText = rText !== undefined ? formatExamDigits(formatMatchingLabel(matching.rightStyle, i), useEnglishDigits || isLtr) : '';
    const lLblText = lText !== undefined ? formatExamDigits(formatMatchingLabel(matching.leftStyle, i), useEnglishDigits || isLtr) : '';

    const rCell =
      rText !== undefined
        ? `<div class="match-item" dir="${isLtr ? 'ltr' : 'rtl'}" style="text-align:${isLtr ? 'left' : 'right'};">
             ${rLblText ? `<span class="match-lbl">${escapeHtml(rLblText)}</span>` : ''}
             <span class="match-txt${isLtr ? ' match-txt-en' : ''}">${renderRichTextToHtml(rText, { defaultBold: false, forceEnglish: isLtr, useEnglishDigits: useEnglishDigits || isLtr })}</span>
           </div>`
        : '';

    const lCell =
      lText !== undefined
        ? `<div class="match-item" dir="${isLtr ? 'ltr' : 'rtl'}" style="text-align:${isLtr ? 'left' : 'right'};">
             ${lLblText ? `<span class="match-lbl">${escapeHtml(lLblText)}</span>` : ''}
             <span class="match-txt${isLtr ? ' match-txt-en' : ''}">${renderRichTextToHtml(lText, { defaultBold: false, forceEnglish: isLtr, useEnglishDigits: useEnglishDigits || isLtr })}</span>
           </div>`
        : '';

    return `<tr>
      <td style="${cellBorderStyle}vertical-align:middle;text-align:${isLtr ? 'left' : 'right'};">${rCell}</td>
      <td style="${dotCellStyle}">${rText !== undefined ? '●' : ''}</td>
      <td style="${gapCellStyle}"></td>
      <td style="${dotCellStyle}">${lText !== undefined ? '●' : ''}</td>
      <td style="${cellBorderStyle}vertical-align:middle;text-align:${isLtr ? 'left' : 'right'};">${lCell}</td>
    </tr>`;
  }).join('');

  return `<div class="q-matching-wrap"><table dir="${dir}" class="${tblClasses}" style="width:${tableWidthCss};${minWStyle}max-width:100%;margin:${tableMarginCss};border-collapse:collapse;${outerStyle}"><tbody>${headerRow}${bodyRows}</tbody></table></div>`;
}

export function renderDottedLinesHtml(count: number, boxed = false): string {
  if (!count || count <= 0) return '';
  if (boxed) {
    const h = Math.max(44, count * 22);
    return `<div class="mt-answer-box" style="min-height:${h}px;"></div>`;
  }
  const lines = Array.from({ length: count }, () => `<div class="mt-dotted-line"></div>`).join('');
  return `<div class="mt-dotted-wrap">${lines}</div>`;
}

export function buildModernHeaderHtml(
  header: ExamHeaderConfig,
  pageNumberLabel: string,
  totalPagesLabel: string,
  questionCount?: number,
  totalScoreLabel?: string
): string {
  const tpl = header.headerTemplate || 'formal_double_frame';
  const m = getModernHeaderMeta(header, pageNumberLabel, totalPagesLabel, questionCount, totalScoreLabel);

  const meta3x3Html = `
    <div class="mt-meta-grid3">
      <div><strong>درس:</strong> ${safeMixed(m.courseName, '')}</div>
      <div><strong>مدرس:</strong> ${escapeHtml(toPersianDigits(m.teacherName || '—'))}</div>
      <div><strong>تاریخ:</strong> ${safeDateHtml(m.examDate)}</div>
      <div><strong>مدت:</strong> ${escapeHtml(toPersianDigits(m.duration || '—'))}</div>
      <div><strong>شروع:</strong> ${escapeHtml(toPersianDigits(m.startTime || '—'))}</div>
      <div><strong>سال تحصیلی:</strong> ${safeDateHtml(m.academicYear)}</div>
      <div><strong>تعداد سؤال:</strong> ${escapeHtml(m.questionCount)}</div>
      <div><strong>نمره کل:</strong> ${escapeHtml(m.totalScore)}</div>
      <div><strong>تعداد صفحات:</strong> ${escapeHtml(m.totalPages)}</div>
    </div>`;

  const studentLineHtml = `
    <div class="mt-student-row">
      <span><strong>نام و نام خانوادگی:</strong> ..........................</span>
      <span><strong>کد دانش‌آموز / دانشجو:</strong> ................</span>
      <span><strong>کلاس / گروه:</strong> ${m.gradeClass ? escapeHtml(toPersianDigits(m.gradeClass)) : ''}</span>
    </div>`;

  const instrHtml = m.instruction
    ? `<div class="mt-instruction">${escapeHtml(toPersianDigits(m.instruction))}</div>`
    : '';

  if (tpl === 'formal_double_frame') {
    return `
      <div class="mt-hdr-fdf">
        <div class="mt-hdr-top center">
          <div class="mt-basme">به نام خدا</div>
          ${m.schoolName ? `<div class="mt-school">${escapeHtml(toPersianDigits(m.schoolName))}</div>` : ''}
          <div class="mt-title">${safeMixed(m.examTitle)}</div>
        </div>
        <div class="mt-fdf-sec">${meta3x3Html}</div>
        <div class="mt-fdf-sec">${studentLineHtml}</div>
        ${instrHtml ? `<div class="mt-fdf-sec mt-fdf-instr">${instrHtml}</div>` : ''}
      </div>`;
  }

  if (tpl === 'classic_circle_num') {
    return `
      <div class="mt-hdr-ccn">
        <div class="mt-hdr-top center">
          <div class="mt-basme">به نام خدا</div>
          ${m.schoolName ? `<div class="mt-school">${escapeHtml(toPersianDigits(m.schoolName))}</div>` : ''}
          <div class="mt-title">${safeMixed(m.examTitle)}</div>
        </div>
        <div class="mt-ccn-sec">${meta3x3Html}</div>
        <div class="mt-ccn-sec">${studentLineHtml}</div>
        ${instrHtml ? `<div class="mt-ccn-sec center">${instrHtml}</div>` : ''}
      </div>`;
  }

  if (tpl === 'modern_rounded_card') {
    return `
      <div class="mt-hdr-mrc">
        <div class="mt-hdr-top center">
          <div class="mt-basme">به نام خدا</div>
          ${m.schoolName ? `<div class="mt-school">${escapeHtml(toPersianDigits(m.schoolName))}</div>` : ''}
          <div class="mt-title">${safeMixed(m.examTitle)}</div>
        </div>
        <div class="mt-mrc-meta">${meta3x3Html}</div>
        <div class="mt-mrc-student">${studentLineHtml}</div>
        ${instrHtml ? `<div class="mt-mrc-instr">${instrHtml}</div>` : ''}
      </div>`;
  }

  if (tpl === 'academic_double_rule') {
    return `
      <div class="mt-hdr-adr">
        <div class="mt-hdr-top center">
          <div class="mt-basme">به نام خدا</div>
          ${m.schoolName ? `<div class="mt-school">${escapeHtml(toPersianDigits(m.schoolName))}</div>` : ''}
          <div class="mt-title">${safeMixed(m.examTitle)}</div>
        </div>
        <div class="mt-adr-meta">
          <span><strong>درس:</strong> ${safeMixed(m.courseName, '')}</span>
          <span><strong>مدرس:</strong> ${escapeHtml(toPersianDigits(m.teacherName || '—'))}</span>
          <span><strong>تاریخ:</strong> ${safeDateHtml(m.examDate)}</span>
          <span><strong>مدت:</strong> ${escapeHtml(toPersianDigits(m.duration || '—'))}</span>
          <span><strong>شروع:</strong> ${escapeHtml(toPersianDigits(m.startTime || '—'))}</span>
          <span><strong>سال:</strong> ${safeDateHtml(m.academicYear)}</span>
          <span><strong>تعداد سؤال:</strong> ${escapeHtml(m.questionCount)}</span>
          <span><strong>نمره کل:</strong> ${escapeHtml(m.totalScore)}</span>
        </div>
        <div class="mt-adr-student">${studentLineHtml}</div>
        ${instrHtml ? `<div class="mt-adr-instr">${instrHtml}</div>` : ''}
      </div>`;
  }

  if (tpl === 'formal_side_student') {
    return `
      <div class="mt-hdr-fss">
        <div class="mt-fss-grid">
          <div class="mt-fss-main">
            <div class="mt-hdr-top center" style="padding:8px 10px 6px;">
              <div class="mt-basme">به نام خدا</div>
              ${m.schoolName ? `<div class="mt-school">${escapeHtml(toPersianDigits(m.schoolName))}</div>` : ''}
              <div class="mt-title">${safeMixed(m.examTitle)}</div>
            </div>
            <div class="mt-fss-meta">${meta3x3Html}</div>
          </div>
          <div class="mt-fss-side">
            <div class="mt-fss-side-title">مشخصات دانش‌آموز / داوطلب</div>
            <div><strong>نام و نام خانوادگی:</strong><div class="mt-side-line"></div></div>
            <div><strong>کد دانش‌آموزی:</strong><div class="mt-side-line"></div></div>
            <div><strong>کلاس / گروه:</strong> ${m.gradeClass ? escapeHtml(toPersianDigits(m.gradeClass)) : '<div class="mt-side-line"></div>'}</div>
            <div><strong>امضاء:</strong></div>
          </div>
        </div>
        ${instrHtml ? `<div class="mt-fss-instr">${instrHtml}</div>` : ''}
      </div>`;
  }

  if (tpl === 'minimal_dashed_box') {
    return `
      <div class="mt-hdr-mdb">
        <div class="mt-mdb-top">
          <div>
            <div class="mt-basme" style="text-align:right;">به نام خدا</div>
            ${m.schoolName ? `<div class="mt-school" style="text-align:right;">${escapeHtml(toPersianDigits(m.schoolName))}</div>` : ''}
            <div class="mt-title" style="text-align:right;">${safeMixed(m.examTitle)}</div>
          </div>
          <div class="mt-mdb-page">صفحه ${escapeHtml(m.pageNumber)} از ${escapeHtml(m.totalPages)}</div>
        </div>
        <div class="mt-mdb-meta">${meta3x3Html}</div>
        <div class="mt-mdb-dashed">${studentLineHtml}</div>
        ${instrHtml ? `<div class="mt-mdb-instr">${instrHtml}</div>` : ''}
      </div>`;
  }

  // timeline_modern
  return `
    <div class="mt-hdr-tml">
      <div class="mt-tml-dot-hdr"></div>
      <div class="mt-tml-hdr-body">
        <div class="mt-basme" style="text-align:right;">به نام خدا</div>
        ${m.schoolName ? `<div class="mt-school" style="text-align:right;">${escapeHtml(toPersianDigits(m.schoolName))}</div>` : ''}
        <div class="mt-title" style="text-align:right;">${safeMixed(m.examTitle)}</div>
        <div class="mt-tml-meta">${meta3x3Html}</div>
        <div class="mt-tml-student">${studentLineHtml}</div>
        ${instrHtml ? `<div class="mt-tml-instr">${instrHtml}</div>` : ''}
      </div>
    </div>`;
}

export const MODERN_TEMPLATES_CSS = `
    /* Matching Columns Block */
    .q-matching-wrap { margin: 6px 0; width: 100%; }
    .q-matching-tbl { border-collapse: collapse; border: none; }
    .q-matching-tbl.q-matching-outer { border: 1.2px solid #000 !important; }
    .q-matching-tbl th, .q-matching-tbl td { border: none; padding: 2.5px 6px; vertical-align: middle; font-size: 13px; }
    .q-matching-tbl.q-matching-inner th, .q-matching-tbl.q-matching-inner td { border: 1px solid #000 !important; padding: 4px 7px; }
    .match-item { display: inline-flex; align-items: baseline; gap: 5px; line-height: 1.45; }
    .match-lbl { font-weight: bold; flex-shrink: 0; }
    .match-txt { white-space: pre-wrap; }
    .match-txt-en { font-size: 12px; font-weight: 600; }
    .opt-img-box { margin-top: 4px; }
    .opt-img-box img { max-width: 100%; height: auto; display: block; border: none; }

    /* Dotted Lines & Answer Box */
    .mt-dotted-wrap { margin-top: 8px; }
    .mt-dotted-line { height: 22px; border-bottom: 1px dotted #64748b; width: 100%; }
    .mt-answer-box { margin-top: 8px; border: 1px solid #94a3b8; border-radius: 8px; width: 100%; background: #fff; }

    /* Shared Modern Header Typography */
    .mt-basme { font-size: 11.5px; font-weight: bold; color: #334155; }
    .mt-school { font-size: 13px; font-weight: bold; color: #1e293b; margin-top: 2px; }
    .mt-title { font-size: 17px; font-weight: 800; color: #000; margin-top: 3px; }
    .mt-meta-grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px 10px; font-size: 12px; line-height: 1.55; }
    .mt-student-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; font-size: 12px; }
    .mt-instruction { font-size: 11.5px; color: #334155; font-weight: 600; }

    /* 1. Formal Double Frame */
    .mt-page-top-num { text-align: left; font-size: 11px; font-weight: bold; margin-bottom: 4px; color: #1e293b; }
    .mt-double-frame-outer { border: 1.5px solid #000; padding: 3px; }
    .mt-double-frame-inner { border: 1px solid #000; }
    .mt-hdr-fdf .mt-hdr-top { padding: 8px 12px 6px; }
    .mt-fdf-sec { border-top: 1px solid #000; padding: 6px 12px; }
    .mt-fdf-instr { text-align: center; padding: 5px 12px; }
    .mt-fdf-qtable { width: 100%; table-layout: fixed; border-collapse: collapse; border-top: 1px solid #000; }
    .mt-fdf-qtable th { background: #f8fafc; border-bottom: 1px solid #000; border-left: 1px solid #000; padding: 5px 6px; font-size: 13px; }
    .mt-fdf-qtable th:last-child, .mt-fdf-qtable td:last-child { border-left: none; }
    .mt-fdf-qtable td { border-left: 1px solid #000; border-bottom: 1px solid #000; }
    .mt-fdf-qtable tr:last-child td { border-bottom: none; }

    /* 2. Classic Circle Num */
    .mt-hdr-ccn { border: 1.5px solid #000; margin-bottom: 12px; }
    .mt-hdr-ccn .mt-hdr-top { padding: 8px 12px 6px; }
    .mt-ccn-sec { border-top: 1px solid #000; padding: 6px 12px; }
    .mt-ccn-row { display: flex; align-items: flex-start; gap: 12px; padding: 10px 4px; border-bottom: 1px solid #cbd5e1; page-break-inside: avoid; break-inside: avoid; }
    .mt-ccn-circle { width: 28px; height: 28px; border-radius: 50%; border: 1.5px solid #000; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 13px; flex-shrink: 0; margin-top: 2px; }
    .mt-ccn-body { flex: 1; min-width: 0; font-size: 13.5px; line-height: 1.6; }
    .mt-ccn-score { width: 46px; border: 1px solid #000; text-align: center; flex-shrink: 0; font-size: 11.5px; }
    .mt-ccn-score-lbl { border-bottom: 1px solid #000; background: #f8fafc; font-weight: bold; padding: 1px 2px; font-size: 10.5px; }
    .mt-ccn-score-val { padding: 3px 2px; font-weight: bold; font-size: 13px; }

    /* 3. Modern Rounded Card */
    .mt-hdr-mrc { border: 1.5px solid #0f172a; border-radius: 14px; overflow: hidden; margin-bottom: 12px; }
    .mt-hdr-mrc .mt-hdr-top { padding: 9px 14px 7px; }
    .mt-mrc-meta { background: #f3f4f6; border-top: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; padding: 7px 14px; }
    .mt-mrc-student { padding: 7px 14px; border-bottom: 1px solid #e2e8f0; }
    .mt-mrc-instr { padding: 5px 14px; text-align: center; background: #fafafa; }
    .mt-mrc-card { border: 1px solid #1e293b; border-radius: 12px; padding: 10px 14px; margin-bottom: 10px; page-break-inside: avoid; break-inside: avoid; }
    .mt-mrc-card-top { display: flex; align-items: flex-start; gap: 10px; }
    .mt-mrc-badge { width: 26px; height: 26px; border-radius: 7px; background: #0f172a; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 13px; flex-shrink: 0; }
    .mt-mrc-score { border: 1px solid #1e293b; border-radius: 7px; padding: 2px 8px; font-size: 11.5px; font-weight: bold; white-space: nowrap; flex-shrink: 0; background: #f8fafc; }

    /* 4. Academic Double Rule */
    .mt-hdr-adr { border-top: 3px double #000; border-bottom: 2px solid #000; padding-top: 8px; margin-bottom: 10px; }
    .mt-adr-meta { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px 8px; font-size: 11.5px; border-top: 1px solid #94a3b8; border-bottom: 1px solid #94a3b8; padding: 6px 4px; margin-top: 8px; }
    .mt-adr-student { padding: 6px 4px; border-bottom: 1px solid #cbd5e1; }
    .mt-adr-instr { padding: 5px 4px; text-align: center; }
    .mt-adr-row { display: flex; align-items: flex-start; gap: 10px; padding: 9px 4px; border-bottom: 1px solid #cbd5e1; page-break-inside: avoid; break-inside: avoid; }
    .mt-adr-num { font-size: 15px; font-weight: 800; min-width: 24px; text-align: right; flex-shrink: 0; }
    .mt-adr-score { border-right: 2px solid #000; padding-right: 8px; min-width: 44px; text-align: center; flex-shrink: 0; }
    .mt-adr-score-lbl { font-size: 10px; color: #475569; font-weight: bold; }
    .mt-adr-score-val { font-size: 13.5px; font-weight: 800; }

    /* 5. Formal Side Student */
    .mt-hdr-fss { border: 1.5px solid #000; }
    .mt-fss-grid { display: grid; grid-template-columns: 68% 32%; }
    .mt-fss-main { border-left: 1.5px solid #000; }
    .mt-fss-meta { border-top: 1px solid #000; padding: 6px 10px; }
    .mt-fss-side { padding: 8px 10px; font-size: 11.5px; display: flex; flex-direction: column; justify-content: space-between; gap: 5px; background: #fafafa; }
    .mt-fss-side-title { font-weight: 800; text-align: center; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; font-size: 11.5px; }
    .mt-side-line { border-bottom: 1px dotted #475569; height: 14px; margin-top: 2px; }
    .mt-fss-instr { border-top: 1px solid #000; padding: 5px 10px; text-align: center; }
    .mt-fss-num-cell { background: #f1f5f9; }

    /* 6. Minimal Dashed Box */
    .mt-hdr-mdb { margin-bottom: 12px; }
    .mt-mdb-top { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2.5px solid #000; padding-bottom: 6px; margin-bottom: 8px; }
    .mt-mdb-page { font-size: 11.5px; font-weight: bold; color: #475569; }
    .mt-mdb-meta { padding: 4px 2px 8px; }
    .mt-mdb-dashed { border: 1.2px dashed #334155; border-radius: 10px; padding: 8px 12px; margin-bottom: 6px; }
    .mt-mdb-instr { font-size: 11.5px; color: #475569; padding-top: 2px; }
    .mt-mdb-item { padding: 10px 2px; border-bottom: 1px solid #e2e8f0; page-break-inside: avoid; break-inside: avoid; }
    .mt-mdb-item-hdr { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
    .mt-mdb-qpill { border: 1.2px solid #000; border-radius: 999px; padding: 1px 11px; font-size: 12px; font-weight: bold; }
    .mt-mdb-score { font-size: 12px; font-weight: bold; color: #1e293b; }

    /* 7. Timeline Modern */
    .mt-tml-wrap { position: relative; border-right: 2px solid #0f172a; padding-right: 18px; margin-right: 12px; }
    .mt-hdr-tml { position: relative; padding-bottom: 12px; border-bottom: 1px solid #cbd5e1; margin-bottom: 10px; }
    .mt-tml-dot-hdr { position: absolute; right: -25px; top: 6px; width: 12px; height: 12px; border-radius: 50%; background: #0f172a; }
    .mt-tml-meta { margin-top: 8px; background: #f8fafc; border-radius: 8px; padding: 6px 10px; }
    .mt-tml-student { margin-top: 7px; padding: 4px 2px; }
    .mt-tml-instr { margin-top: 4px; }
    .mt-tml-item { position: relative; padding: 8px 0 12px; border-bottom: 1px dashed #cbd5e1; page-break-inside: avoid; break-inside: avoid; }
    .mt-tml-node { position: absolute; right: -32px; top: 8px; width: 26px; height: 26px; border-radius: 50%; background: #0f172a; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 12.5px; }
    .mt-tml-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
    .mt-tml-score { border: 1.2px solid #0f172a; border-radius: 999px; padding: 1px 10px; font-size: 11.5px; font-weight: bold; white-space: nowrap; flex-shrink: 0; }
    .mt-modern-ftr { margin-top: 12px; padding-top: 8px; border-top: 1.5px solid #0f172a; display: flex; justify-content: space-between; align-items: center; font-weight: bold; font-size: 13px; }
`;
