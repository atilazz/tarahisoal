import {
  ExamDensityPreset,
  ExamHeaderConfig,
  ExamQuestion,
  getCurrentPersianDateString,
  GraderRowMode,
  HeaderRepeatMode,
  OptionLayout,
  OptionStyle,
  TableMergeSpan,
} from '../types/examBuilder';

export interface TextSegment {
  text: string;
  isEnglish: boolean;
}

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input)
    .replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)])
    .replace(/[٠-٩]/g, (d) => PERSIAN_DIGITS['٠١٢٣٤٥٦٧٨٩'.indexOf(d)]);
}

/**
 * Converts standalone/Persian-context numbers (e.g. "آزمون پودمان 2 طراحی سایت 1405-1406")
 * to Persian digits ("آزمون پودمان ۲ طراحی سایت ۱۴۰۵-۱۴۰۶") while keeping digits attached
 * directly to English/Latin words (e.g. HTML5, CSS3, ES6, PHP8) untouched.
 */
export function formatPersianTitleDigits(input: string | number): string {
  const str = String(input ?? '');
  if (!str) return '';
  return str.replace(/[A-Za-z][A-Za-z0-9_]*|[0-9]+|[٠-٩]+/g, (token) => {
    if (/^[A-Za-z]/.test(token)) return token;
    return toPersianDigits(token);
  });
}

export function normalizeDigitsForSearch(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function toEnglishDigits(input: string | number): string {
  return normalizeDigitsForSearch(String(input ?? ''));
}

export function formatExamDigits(input: string | number, useEnglishDigits = false): string {
  return useEnglishDigits ? toEnglishDigits(input) : toPersianDigits(input);
}

/**
 * Determines whether digits inside an exam should stay English (ASCII 0-9) instead of Persian.
 * - 'english': always English digits
 * - 'persian': always Persian digits
 * - 'auto' (default): automatically uses English digits when the exam's questions contain Latin letters
 *   and zero Persian/Arabic letters (i.e. pure English exams).
 */
export function isExamPureEnglish(
  questions: ExamQuestion[],
  header?: Partial<ExamHeaderConfig> | null
): boolean {
  if (header?.digitMode === 'english') return true;
  if (header?.digitMode === 'persian') return false;
  let latinCount = 0;
  let persianCount = 0;
  for (const q of questions) {
    const chunks: string[] = [q.prompt || '', q.afterImagesText || ''];
    if (q.optionStyle && q.optionStyle !== 'none') {
      if (q.optionStyle === 'tf_en') latinCount += 4;
      else if (q.optionStyle === 'tf_fa') persianCount += 4;
      else {
        for (const o of q.options || []) chunks.push(o || '');
      }
    }
    if (q.matching?.enabled) {
      for (const it of q.matching.rightItems || []) chunks.push(it || '');
      for (const it of q.matching.leftItems || []) chunks.push(it || '');
    }
    for (const chunk of chunks) {
      const cleaned = splitTextWithInlineTables(chunk)
        .filter((seg) => seg.type === 'text')
        .map((seg) => seg.text || '')
        .join(' ')
        .replace(/\{\{IMG:(?:\d+:)?[^}\s]+\}\}/g, ' ')
        .replace(/\$\$?[^$\n]+\$\$?/g, ' ');
      persianCount += (cleaned.match(/[\u0600-\u06FF]/g) || []).length;
      latinCount += (cleaned.match(/[A-Za-z]/g) || []).length;
    }
  }
  return latinCount >= 6 && persianCount === 0;
}

export interface ExamDensityMetrics {
  preset: ExamDensityPreset;
  label: string;
  cellPadYPt: number;
  baseLineHeight: number;
  baseCodeLineHeight: number;
  baseOptionLineHeight: number;
  sectionGapPx: number;
  optionGapPx: number;
  wordCellMarginTwips: number;
  wordLineMultiple: number;
  wordAfterTwips: number;
  paginationScale: number;
}

export function getExamDensityMetrics(density?: ExamDensityPreset | string | null): ExamDensityMetrics {
  if (density === 'compact') {
    return {
      preset: 'compact',
      label: 'فشرده',
      cellPadYPt: 2.2,
      baseLineHeight: 1.12,
      baseCodeLineHeight: 1.15,
      baseOptionLineHeight: 1.12,
      sectionGapPx: 2,
      optionGapPx: 2,
      wordCellMarginTwips: 48,
      wordLineMultiple: 220,
      wordAfterTwips: 24,
      paginationScale: 0.86,
    };
  }
  if (density === 'spacious') {
    return {
      preset: 'spacious',
      label: 'زیاد',
      cellPadYPt: 8.5,
      baseLineHeight: 1.48,
      baseCodeLineHeight: 1.5,
      baseOptionLineHeight: 1.44,
      sectionGapPx: 11,
      optionGapPx: 10,
      wordCellMarginTwips: 165,
      wordLineMultiple: 312,
      wordAfterTwips: 115,
      paginationScale: 1.24,
    };
  }
  return {
    preset: 'normal',
    label: 'نرمال',
    cellPadYPt: 4.5,
    baseLineHeight: 1.24,
    baseCodeLineHeight: 1.3,
    baseOptionLineHeight: 1.22,
    sectionGapPx: 5,
    optionGapPx: 5,
    wordCellMarginTwips: 90,
    wordLineMultiple: 252,
    wordAfterTwips: 55,
    paginationScale: 1.0,
  };
}

export function clampSpacingOffset(val?: number | null): number {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n)) return 0;
  return Math.round(Math.max(-0.3, Math.min(2.5, n)) * 10) / 10;
}

export function parsePersianInt(
  input: string | number,
  fallback: number,
  min?: number,
  max?: number
): number {
  const normalized = normalizeDigitsForSearch(String(input)).replace(/[^\d-]/g, '');
  const parsed = parseInt(normalized, 10);
  let val = Number.isNaN(parsed) ? fallback : parsed;
  if (typeof min === 'number') val = Math.max(min, val);
  if (typeof max === 'number') val = Math.min(max, val);
  return val;
}

/**
 * Strips any trailing closing brackets (`)`, `]`, `}`) or unmatched quotes (`"`, `'`)
 * that do not have a matching opener inside the English/code token, so Persian parentheticals
 * such as `وب (World Wide Web)` or `سئو (SEO)` keep both `(` and `)` in the RTL run.
 * Balanced code expressions like `ksort()`, `arr[0]`, `input[type="text"]`, and
 * `Top Level Domain (TLD)` remain completely intact inside the LTR run.
 */
function splitUnmatchedTrailingClosers(token: string): { core: string; trailing: string } {
  if (/^<[^>]+>$/.test(token) || /^\/\*[\s\S]*\*\/$/.test(token)) {
    return { core: token, trailing: '' };
  }

  let core = token;
  let trailing = '';

  while (core.length > 0) {
    const lastChar = core[core.length - 1];
    if (lastChar === ')' || lastChar === ']' || lastChar === '}') {
      const openChar = lastChar === ')' ? '(' : lastChar === ']' ? '[' : '{';
      let depth = 0;
      for (let i = 0; i < core.length - 1; i++) {
        if (core[i] === openChar) depth++;
        else if (core[i] === lastChar && depth > 0) depth--;
      }
      if (depth === 0) {
        core = core.slice(0, -1);
        trailing = lastChar + trailing;
        continue;
      }
    } else if (lastChar === '(' || lastChar === '[' || lastChar === '{') {
      core = core.slice(0, -1);
      trailing = lastChar + trailing;
      continue;
    } else if (lastChar === '"' || lastChar === "'") {
      let count = 0;
      for (let i = 0; i < core.length; i++) {
        if (core[i] === lastChar) count++;
      }
      if (count % 2 === 1 && core[0] !== lastChar) {
        core = core.slice(0, -1);
        trailing = lastChar + trailing;
        continue;
      }
    }
    break;
  }

  const trimmedCore = core.replace(/\s+$/, '');
  const innerTrailSpace = core.slice(trimmedCore.length);
  return { core: trimmedCore, trailing: innerTrailSpace + trailing };
}

/**
 * Splits mixed Persian/English text into clean runs so Persian renders in B Mitra (RTL)
 * and English/code tokens render in Courier New (LTR) without reversing brackets or operators.
 */
export function splitMixedSegments(text: string): TextSegment[] {
  if (!text) return [];
  // Match continuous LTR tokens: HTML comments/tags (incl. <!DOCTYPE html>), CSS comments,
  // $-prefixed code expressions (including $_12=45;), Latin words/code expressions, and CSS pseudo-classes (:hover).
  const tokenRegex =
    /(<!--[^>\n]*-->|<\/?!?[A-Za-z][^>\n]*>|\/\*[^*\n]*\*\/|(?:[$][A-Za-z0-9_]+|[A-Za-z])[A-Za-z0-9_'".,:;+\-*/%=<>!&|()[\]{}$ ]*[A-Za-z0-9_'"();\]}]|[$][A-Za-z0-9_]+|:[A-Za-z][A-Za-z0-9_-]*|[A-Za-z]+)/g;

  const segments: TextSegment[] = [];
  const pushSegment = (segText: string, isEnglish: boolean) => {
    if (!segText) return;
    const prev = segments[segments.length - 1];
    if (prev && prev.isEnglish === isEnglish) {
      prev.text += segText;
    } else {
      segments.push({ text: segText, isEnglish });
    }
  };

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      pushSegment(text.slice(lastIndex, match.index), false);
    }
    const matchedText = match[0];
    const trimmed = matchedText.replace(/\s+$/, '');
    const trailingSpaces = matchedText.slice(trimmed.length);
    if (trimmed) {
      const { core, trailing } = splitUnmatchedTrailingClosers(trimmed);
      if (core) {
        pushSegment(core, true);
      }
      if (trailing) {
        pushSegment(trailing, false);
      }
    }
    if (trailingSpaces) {
      pushSegment(trailingSpaces, false);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    pushSegment(text.slice(lastIndex), false);
  }

  return segments;
}

export function isPrimarilyEnglish(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;
  const persianCount = (clean.match(/[\u0600-\u06FF]/g) || []).length;
  if (persianCount > 0) return false;
  const latinCount = (clean.match(/[A-Za-z]/g) || []).length;
  if (latinCount > 0) return true;
  // Treat pure ASCII code expressions without Latin letters (e.g. "$_12=45;", "$12 = 0;", "[1, 2]") as English/LTR
  return /[$_{}[\];"'=]/.test(clean);
}

export function isTrueFalseStyle(style?: OptionStyle | string): boolean {
  return style === 'tf_fa' || style === 'tf_en';
}

export function getTrueFalseChoices(style: OptionStyle): [string, string] {
  return style === 'tf_en' ? ['True', 'False'] : ['درست', 'نادرست'];
}

export function getOptionLabels(style: OptionStyle): [string, string, string, string] {
  if (style === 'abcd_en') {
    return ['a)', 'b)', 'c)', 'd)'];
  }
  if (style === 'tf_fa') {
    return ['درست', 'نادرست', '', ''];
  }
  if (style === 'tf_en') {
    return ['True', 'False', '', ''];
  }
  return ['الف)', 'ب)', 'ج)', 'د)'];
}

export function resolveOptionLayout(
  layout: OptionLayout,
  options: [string, string, string, string]
): 'row' | 'grid' | 'stack' {
  if (layout !== 'auto') return layout;
  if (options.some((o) => o.includes('\n'))) return 'stack';
  const maxLen = Math.max(
    ...options.map((o) =>
      o
        .replace(/\{\{IMG:\d+:[^}\s]+\}\}/g, ' [تصویر] ')
        .replace(/\$\$?([^$\n]+?)\$\$?/g, '$1')
        .replace(/\*\*/g, '')
        .replace(/__/g, '')
        .trim().length
    )
  );
  if (maxLen <= 20) return 'row';
  if (maxLen <= 68) return 'grid';
  return 'stack';
}

export function resolveQuestionImageLayout(
  q: Pick<ExamQuestion, 'images' | 'imageLayout'>
): 'row' | 'stack' | 'free' {
  if (q.imageLayout === 'row' || q.imageLayout === 'stack' || q.imageLayout === 'free') {
    return q.imageLayout;
  }
  return (q.images?.length ?? 0) >= 2 ? 'row' : 'stack';
}

export function computeTotalScore(questions: ExamQuestion[], useEnglishDigits = false): string {
  let total = 0;
  let hasValid = false;
  for (const q of questions) {
    const normalized = normalizeDigitsForSearch(q.score.trim()).replace(/[٫/]/g, '.');
    const num = parseFloat(normalized);
    if (!Number.isNaN(num)) {
      total += num;
      hasValid = true;
    }
  }
  if (!hasValid) return useEnglishDigits ? '0' : '۰';
  const rounded = Math.round(total * 100) / 100;
  return useEnglishDigits ? String(rounded) : toPersianDigits(String(rounded).replace('.', '/'));
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function resolveHeaderRepeatMode(
  header?: Partial<ExamHeaderConfig> | null
): HeaderRepeatMode {
  if (!header) return 'first';
  if (
    header.headerRepeatMode === 'first' ||
    header.headerRepeatMode === 'all' ||
    header.headerRepeatMode === 'odd'
  ) {
    return header.headerRepeatMode;
  }
  if (header.repeatHeaderOnPages) return 'all';
  if (header.repeatHeaderAndTitleOnOddPages === true) return 'odd';
  return 'first';
}

export function resolveGraderRowMode(
  header?: Partial<ExamHeaderConfig> | null
): GraderRowMode {
  if (!header) return 'double';
  if (
    header.graderRowMode === 'double' ||
    header.graderRowMode === 'single' ||
    header.graderRowMode === 'none'
  ) {
    return header.graderRowMode;
  }
  return header.showGraderRow === false ? 'none' : 'double';
}

/**
 * Resolves the displayed exam date: if empty or ends with a slash (legacy incomplete prefix like "۱۴۰۵/۰۹/"),
 * automatically fills in today's Jalali (Shamsi) date in Persian digits.
 */
export function resolveExamDateDisplay(examDate?: string | null): string {
  const trimmed = String(examDate ?? '').trim();
  if (!trimmed || /\/$/.test(trimmed)) {
    return getCurrentPersianDateString();
  }
  return trimmed;
}

export interface InlineTableSpec {
  rows: number;
  cols: number;
  widthPercent: number;
  align: 'center' | 'right' | 'left';
  headerRow: boolean;
  direction?: 'rtl' | 'ltr';
  cellAlign?: 'right' | 'center' | 'left';
  outerBorder?: boolean;
  innerBorder?: boolean;
  merges?: TableMergeSpan[];
  cells: string[][];
}

export function normalizeTableMerges(
  merges: TableMergeSpan[] | undefined | null,
  rowCount: number,
  colCount: number
): TableMergeSpan[] {
  if (!Array.isArray(merges) || merges.length === 0 || rowCount <= 0 || colCount <= 0) {
    return [];
  }
  const occupied = new Set<string>();
  const clean: TableMergeSpan[] = [];
  for (const m of merges) {
    if (!m || typeof m !== 'object') continue;
    const r = Math.floor(Number(m.r));
    const c = Math.floor(Number(m.c));
    if (!Number.isFinite(r) || !Number.isFinite(c) || r < 0 || c < 0 || r >= rowCount || c >= colCount) {
      continue;
    }
    const rs = Math.max(1, Math.min(rowCount - r, Math.floor(Number(m.rs) || 1)));
    const cs = Math.max(1, Math.min(colCount - c, Math.floor(Number(m.cs) || 1)));
    if (rs <= 1 && cs <= 1) continue;
    let overlaps = false;
    for (let rr = r; rr < r + rs && !overlaps; rr++) {
      for (let cc = c; cc < c + cs; cc++) {
        if (occupied.has(`${rr}:${cc}`)) {
          overlaps = true;
          break;
        }
      }
    }
    if (overlaps) continue;
    for (let rr = r; rr < r + rs; rr++) {
      for (let cc = c; cc < c + cs; cc++) {
        occupied.add(`${rr}:${cc}`);
      }
    }
    clean.push({ r, c, rs, cs });
  }
  return clean;
}

export function buildTableMergeMap(
  rowCount: number,
  colCount: number,
  merges?: TableMergeSpan[] | null
): {
  validMerges: TableMergeSpan[];
  originAt: (r: number, c: number) => { rs: number; cs: number };
  isCovered: (r: number, c: number) => boolean;
  findOwner: (r: number, c: number) => TableMergeSpan | null;
} {
  const validMerges = normalizeTableMerges(merges, rowCount, colCount);
  const originMap = new Map<string, { rs: number; cs: number }>();
  const ownerMap = new Map<string, TableMergeSpan>();
  const coveredSet = new Set<string>();
  for (const m of validMerges) {
    originMap.set(`${m.r}:${m.c}`, { rs: m.rs, cs: m.cs });
    for (let rr = m.r; rr < m.r + m.rs; rr++) {
      for (let cc = m.c; cc < m.c + m.cs; cc++) {
        const key = `${rr}:${cc}`;
        ownerMap.set(key, m);
        if (rr !== m.r || cc !== m.c) coveredSet.add(key);
      }
    }
  }
  return {
    validMerges,
    originAt: (r, c) => originMap.get(`${r}:${c}`) || { rs: 1, cs: 1 },
    isCovered: (r, c) => coveredSet.has(`${r}:${c}`),
    findOwner: (r, c) => ownerMap.get(`${r}:${c}`) || null,
  };
}

export function serializeTableMergesParam(merges?: TableMergeSpan[] | null): string {
  if (!Array.isArray(merges) || merges.length === 0) return '';
  return merges
    .filter((m) => m && (m.rs > 1 || m.cs > 1))
    .map((m) => `${m.r},${m.c},${m.rs},${m.cs}`)
    .join(';');
}

export function parseTableMergesParam(raw: string | undefined | null): TableMergeSpan[] {
  const s = String(raw ?? '').trim();
  if (!s) return [];
  const out: TableMergeSpan[] = [];
  for (const chunk of s.split(';')) {
    const parts = chunk.trim().split(',').map((x) => parseInt(x.trim(), 10));
    if (parts.length === 4 && parts.every((n) => Number.isFinite(n))) {
      const [r, c, rs, cs] = parts;
      if (r >= 0 && c >= 0 && (rs > 1 || cs > 1)) {
        out.push({ r, c, rs: Math.max(1, rs), cs: Math.max(1, cs) });
      }
    }
  }
  return out;
}

export const INLINE_TABLE_REGEX = /\[\[TABLE(?:\s+[^\]]*)?\|[\s\S]*?\]\]/g;
export const INLINE_CELL_IMAGE_REGEX = /\{\{IMG:(\d+):(data:image\/[^}\s]+)\}\}/g;

export function buildInlineCellImageToken(dataUrl: string, widthPx = 90): string {
  const safeW = Math.max(24, Math.min(320, Math.round(widthPx) || 90));
  return `{{IMG:${safeW}:${dataUrl}}}`;
}

export function stripInlineCellImages(text: string): string {
  return String(text ?? '').replace(INLINE_CELL_IMAGE_REGEX, ' ').trim();
}

function escapeInlineTableCell(cell: string): string {
  const cleaned = String(cell ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '¦')
    .replace(/\]\]/g, '］］')
    .trim();
  // Always emit at least a single space for empty cells so adjacent empty cells never
  // create "|||" or "||||" and collide with the "||" row delimiter.
  return cleaned === '' ? ' ' : cleaned;
}

function unescapeInlineTableCell(cell: string): string {
  const bsToken = '\u0001BS\u0001';
  return String(cell ?? '')
    .replace(/\\\\/g, bsToken)
    .replace(/\\n(?![A-Za-z])/g, '\n')
    .replace(/\\p(?![A-Za-z])/g, '|')
    .replace(/\\b(?![A-Za-z])/g, ']')
    .replaceAll(bsToken, '\\')
    .replace(/¦/g, '|')
    .replace(/］］/g, ']]');
}

export function serializeInlineTableToken(spec: InlineTableSpec): string {
  const w = spec.widthPercent === 75 || spec.widthPercent === 50 || spec.widthPercent === 35 ? spec.widthPercent : 100;
  const align = spec.align === 'right' || spec.align === 'left' ? spec.align : 'center';
  const hdr = spec.headerRow ? 1 : 0;
  const dir = spec.direction === 'ltr' ? 'ltr' : 'rtl';
  const ca =
    spec.cellAlign === 'right' || spec.cellAlign === 'center' || spec.cellAlign === 'left'
      ? spec.cellAlign
      : dir === 'ltr'
        ? 'left'
        : 'center';
  const ob = spec.outerBorder === false ? 0 : 1;
  const ib = spec.innerBorder === false ? 0 : 1;
  const rowCount = (spec.cells || []).length;
  const colCount = Math.max(1, ...(spec.cells || []).map((r) => r.length));
  const cleanMerges = normalizeTableMerges(spec.merges, rowCount, colCount);
  const mergesParam = serializeTableMergesParam(cleanMerges);
  const mergesPart = mergesParam ? ` merges=${mergesParam}` : '';
  const rowStrings = (spec.cells || []).map((row) =>
    row.map((cell) => escapeInlineTableCell(cell)).join('|')
  );
  return `[[TABLE w=${w} align=${align} hdr=${hdr} dir=${dir} ca=${ca} ob=${ob} ib=${ib}${mergesPart}|${rowStrings.join('||')}]]`;
}

export function unwrapTableCellAlignTags(cell: string): string {
  return String(cell ?? '')
    .replace(/\[\[\/?(?:LEFT|RIGHT|CENTER)\]\]/gi, '')
    .trim();
}

export function findInlineTableEnd(src: string, startIdx: number): number {
  if (!src || src.slice(startIdx, startIdx + 7) !== '[[TABLE') return -1;
  const pipeIdx = src.indexOf('|', startIdx + 7);
  if (pipeIdx === -1) return -1;
  let pos = pipeIdx + 1;
  const n = src.length;
  while (pos < n) {
    const closeIdx = src.indexOf(']]', pos);
    if (closeIdx === -1) return -1;
    const openIdx = src.lastIndexOf('[[', closeIdx);
    if (openIdx > pipeIdx) {
      const tagCandidate = src.slice(openIdx, closeIdx + 2);
      if (/^\[\[(?:\/?(?:LEFT|RIGHT|CENTER|TF_EN|TF))\]\]$/i.test(tagCandidate)) {
        pos = closeIdx + 2;
        continue;
      }
    }
    return closeIdx + 2;
  }
  return -1;
}

export function parseInlineTableToken(token: string): InlineTableSpec | null {
  if (!token || !token.startsWith('[[TABLE') || !token.endsWith(']]')) return null;
  const inner = token.slice(2, -2); // "TABLE ...|..."
  const firstPipe = inner.indexOf('|');
  if (firstPipe < 0) return null;
  const metaPart = inner.slice(0, firstPipe).trim();
  const bodyPart = inner.slice(firstPipe + 1);

  let widthPercent = 100;
  let align: 'center' | 'right' | 'left' = 'center';
  let headerRow = true;
  let direction: 'rtl' | 'ltr' = 'rtl';
  let cellAlign: 'right' | 'center' | 'left' | undefined;
  let outerBorder = true;
  let innerBorder = true;

  const wMatch = metaPart.match(/\bw=(\d+)/);
  if (wMatch) {
    const parsedW = parseInt(wMatch[1], 10);
    if (parsedW === 35 || parsedW === 50 || parsedW === 75 || parsedW === 100) widthPercent = parsedW;
  }
  const alignMatch = metaPart.match(/\balign=(center|right|left)/);
  if (alignMatch) {
    align = alignMatch[1] as 'center' | 'right' | 'left';
  }
  const hdrMatch = metaPart.match(/\bhdr=([01])/);
  if (hdrMatch) {
    headerRow = hdrMatch[1] === '1';
  }
  const dirMatch = metaPart.match(/\bdir=(rtl|ltr)/);
  if (dirMatch) {
    direction = dirMatch[1] as 'rtl' | 'ltr';
  }
  const caMatch = metaPart.match(/\bca=(right|center|left)/);
  if (caMatch) {
    cellAlign = caMatch[1] as 'right' | 'center' | 'left';
  }
  const obMatch = metaPart.match(/\bob=([01])/);
  if (obMatch) {
    outerBorder = obMatch[1] === '1';
  }
  const ibMatch = metaPart.match(/\bib=([01])/);
  if (ibMatch) {
    innerBorder = ibMatch[1] === '1';
  }
  const mgMatch = metaPart.match(/\b(?:merges|mg)=([0-9,;]+)/);
  const parsedMergesRaw = mgMatch ? parseTableMergesParam(mgMatch[1]) : [];

  const rawRows = bodyPart.split('||');
  const parsedRows = rawRows.map((rStr) =>
    rStr.split('|').map((cStr) => unwrapTableCellAlignTags(unescapeInlineTableCell(cStr)))
  );
  const cols = Math.max(1, ...parsedRows.map((r) => r.length));
  const normalizedCells = parsedRows.map((r) =>
    Array.from({ length: cols }, (_, ci) => r[ci] ?? '')
  );
  const merges = normalizeTableMerges(parsedMergesRaw, normalizedCells.length, cols);
  return {
    rows: normalizedCells.length,
    cols,
    widthPercent,
    align,
    headerRow,
    direction,
    cellAlign: cellAlign || (direction === 'ltr' ? 'left' : 'center'),
    outerBorder,
    innerBorder,
    merges: merges.length > 0 ? merges : undefined,
    cells: normalizedCells,
  };
}

export interface TextOrInlineTablePart {
  type: 'text' | 'table';
  text?: string;
  raw?: string;
  spec?: InlineTableSpec;
  startIndex: number;
  endIndex: number;
}

export function splitTextWithInlineTables(input: string): TextOrInlineTablePart[] {
  const src = String(input ?? '');
  if (!src) return [];
  if (!src.includes('[[TABLE')) {
    return [{ type: 'text', text: src, startIndex: 0, endIndex: src.length }];
  }
  const parts: TextOrInlineTablePart[] = [];
  let cursor = 0;
  let lastTextStart = 0;
  while (cursor < src.length) {
    const startIdx = src.indexOf('[[TABLE', cursor);
    if (startIdx === -1) break;
    const chAfter = src[startIdx + 7];
    if (chAfter && chAfter !== ' ' && chAfter !== '|' && chAfter !== '\t') {
      cursor = startIdx + 7;
      continue;
    }
    const endIdx = findInlineTableEnd(src, startIdx);
    if (endIdx === -1) {
      cursor = startIdx + 7;
      continue;
    }
    const raw = src.slice(startIdx, endIdx);
    const spec = parseInlineTableToken(raw);
    if (spec) {
      if (startIdx > lastTextStart) {
        parts.push({
          type: 'text',
          text: src.slice(lastTextStart, startIdx),
          startIndex: lastTextStart,
          endIndex: startIdx,
        });
      }
      parts.push({
        type: 'table',
        raw,
        spec,
        startIndex: startIdx,
        endIndex: endIdx,
      });
      lastTextStart = endIdx;
      cursor = endIdx;
    } else {
      cursor = startIdx + 7;
    }
  }
  if (lastTextStart < src.length) {
    parts.push({
      type: 'text',
      text: src.slice(lastTextStart),
      startIndex: lastTextStart,
      endIndex: src.length,
    });
  }
  return parts;
}

export function findInlineTablesInText(
  input: string
): Array<{ index: number; raw: string; spec: InlineTableSpec; startIndex: number; endIndex: number }> {
  const parts = splitTextWithInlineTables(input);
  const found: Array<{
    index: number;
    raw: string;
    spec: InlineTableSpec;
    startIndex: number;
    endIndex: number;
  }> = [];
  let idx = 0;
  for (const p of parts) {
    if (p.type === 'table' && p.raw && p.spec) {
      found.push({
        index: idx++,
        raw: p.raw,
        spec: p.spec,
        startIndex: p.startIndex,
        endIndex: p.endIndex,
      });
    }
  }
  return found;
}

export const PERSIAN_ROW_LETTERS = [
  'الف', 'ب', 'پ', 'ت', 'ث', 'ج', 'چ', 'ح', 'خ', 'د', 'ذ', 'ر',
  'ز', 'ژ', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق',
  'ک', 'گ', 'ل', 'م', 'ن', 'و', 'ه', 'ی',
];

export function getPersianRowLetter(index: number): string {
  if (index >= 0 && index < PERSIAN_ROW_LETTERS.length) {
    return PERSIAN_ROW_LETTERS[index];
  }
  return toPersianDigits(index + 1);
}

export function resolveQuestionRowLabel(
  q: Pick<ExamQuestion, 'rowLabel'>,
  globalIndex: number,
  header?: Pick<ExamHeaderConfig, 'rowNumbering'> | null,
  useEnglishDigits = false
): string {
  const custom = typeof q.rowLabel === 'string' ? q.rowLabel.trim() : '';
  if (custom) {
    return formatExamDigits(custom, useEnglishDigits);
  }
  if (header?.rowNumbering === 'letters_fa') {
    return getPersianRowLetter(globalIndex);
  }
  return formatExamDigits(globalIndex + 1, useEnglishDigits);
}

export function formatCleanScoreNumber(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  if (Number.isInteger(rounded)) return String(rounded);
  return String(rounded).replace('.', '/');
}

/**
 * Rebalances awkward fractional scores (like 0.38, 0.375, 0.13, 0.63, 0.33, 0.67)
 * into clean 0.25-step multiples (0.25, 0.5, 0.75, 1, ...) while keeping the exam total consistent.
 */
export function rebalanceQuarterScores(rawScores: Array<number | string>): string[] {
  const nums = rawScores.map((raw) => {
    if (typeof raw === 'number') return Number.isFinite(raw) ? Math.max(0, raw) : 1;
    const en = normalizeDigitsForSearch(String(raw ?? '').trim())
      .replace(/[٫/]/g, '.')
      .replace(/[^\d.]/g, '');
    const v = parseFloat(en);
    return Number.isFinite(v) ? Math.max(0, v) : 1;
  });
  if (nums.length === 0) return [];

  const isCleanScore = (v: number): boolean => {
    if (v <= 0) return true;
    // Quarter-point multiples (0.25, 0.5, 0.75, 1, ...)
    if (Math.abs(v * 4 - Math.round(v * 4)) < 0.002) return true;
    // Clean single-decimal values like 0.2, 0.4, 0.6, 0.8 (only if not 0.38 etc.)
    if (Math.abs(v * 10 - Math.round(v * 10)) < 0.002) return true;
    return false;
  };

  const awkwardIdx: number[] = [];
  let awkwardSum = 0;
  nums.forEach((v, idx) => {
    if (!isCleanScore(v)) {
      awkwardIdx.push(idx);
      awkwardSum += v;
    }
  });

  if (awkwardIdx.length > 0) {
    // Target sum snapped to nearest 0.25 (min 0.25 * count)
    const targetQuarters = Math.max(
      awkwardIdx.length,
      Math.round(awkwardSum * 4)
    );
    const floors = awkwardIdx.map((idx) => Math.max(1, Math.floor(nums[idx] * 4)));
    let currentSum = floors.reduce((a, b) => a + b, 0);

    // Distribute remaining quarters to items with largest fractional remainder upward
    const remainders = awkwardIdx.map((idx, pos) => ({
      pos,
      rem: nums[idx] * 4 - floors[pos],
    }));
    while (currentSum < targetQuarters) {
      remainders.sort((a, b) => b.rem - a.rem);
      const best = remainders[0];
      floors[best.pos] += 1;
      best.rem -= 1;
      currentSum += 1;
    }
    while (currentSum > targetQuarters) {
      const reducible = remainders.filter((r) => floors[r.pos] > 1);
      if (reducible.length === 0) break;
      reducible.sort((a, b) => a.rem - b.rem);
      const best = reducible[0];
      floors[best.pos] -= 1;
      best.rem += 1;
      currentSum -= 1;
    }
    awkwardIdx.forEach((idx, pos) => {
      nums[idx] = floors[pos] / 4;
    });
  }

  return nums.map((n) => toPersianDigits(formatCleanScoreNumber(n)));
}

export interface ParsedPromptSpecialLine {
  align: 'default' | 'center' | 'left' | 'right';
  tfKind: 'none' | 'fa' | 'en';
  text: string;
}

export function isMathOnlyLine(line: string): boolean {
  const trimmed = String(line ?? '').trim();
  if (!trimmed || trimmed.includes('[[TABLE') || trimmed.includes('{{IMG:')) return false;
  if (!trimmed.includes('$')) return false;
  const stripped = trimmed
    .replace(/\[\[(?:TF_EN|TF|CENTER|\/CENTER|LEFT|\/LEFT|RIGHT|\/RIGHT)\]\]/g, '')
    .replace(/\$\$[\s\S]+?\$\$/g, '')
    .replace(/\$[^$\n]+?\$/g, '')
    .replace(/\*\*|__/g, '')
    .replace(/[\s.,;:()[\]{}\-–—+=*/\\^_<>|!?؟؛،«»]+/g, '');
  if (!stripped) return true;
  // Pure math-only line must not contain Persian/Arabic letters outside $...$
  if (/[\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC\u06BE\u06C0\u06D5]/.test(stripped)) {
    return false;
  }
  return !/[a-zA-Z]/.test(stripped);
}

export function parsePromptSpecialLine(line: string): ParsedPromptSpecialLine {
  let text = line;
  let align: 'default' | 'center' | 'left' | 'right' = 'default';
  let tfKind: 'none' | 'fa' | 'en' = 'none';

  const trimmed = text.trim();
  if (/^\[\[CENTER\]\]([\s\S]*)\[\[\/CENTER\]\]$/i.test(trimmed)) {
    align = 'center';
    text = trimmed.replace(/^\[\[CENTER\]\]/i, '').replace(/\[\[\/CENTER\]\]$/i, '').trim();
  } else if (/^\[\[CENTER\]\]([\s\S]*)$/i.test(trimmed)) {
    align = 'center';
    text = trimmed.replace(/^\[\[CENTER\]\]/i, '').replace(/\[\[\/CENTER\]\]/gi, '').trim();
  } else if (/^\[\[RIGHT\]\]([\s\S]*)\[\[\/RIGHT\]\]$/i.test(trimmed)) {
    align = 'right';
    text = trimmed.replace(/^\[\[RIGHT\]\]/i, '').replace(/\[\[\/RIGHT\]\]$/i, '').trim();
  } else if (/^\[\[LEFT\]\]([\s\S]*)\[\[\/LEFT\]\]$/i.test(trimmed)) {
    align = 'left';
    text = trimmed.replace(/^\[\[LEFT\]\]/i, '').replace(/\[\[\/LEFT\]\]$/i, '').trim();
  } else if (/^ادامه پشت صفحه\s*[←<-]*$/.test(trimmed)) {
    align = 'left';
  }
  text = text.replace(/\[\[\/?(?:CENTER|RIGHT|LEFT)\]\]/gi, '');

  if (/\[\[TF_EN\]\]\s*$/i.test(text)) {
    tfKind = 'en';
    text = text.replace(/\s*\[\[TF_EN\]\]\s*$/i, '');
  } else if (/\[\[TF\]\]\s*$/i.test(text)) {
    tfKind = 'fa';
    text = text.replace(/\s*\[\[TF\]\]\s*$/i, '');
  }

  return { align, tfKind, text };
}

export function isDummyHeaderRow(row: string[] | undefined | null): boolean {
  if (!Array.isArray(row) || row.length === 0) return false;
  let matchedCount = 0;
  for (const cell of row) {
    const t = String(cell || '').replace(/\*\*|__/g, '').trim();
    if (!t) continue;
    if (/^(?:ستون|Column)\s*[\d۰-۹]+$/i.test(t)) {
      matchedCount++;
    } else {
      return false;
    }
  }
  return matchedCount > 0;
}



