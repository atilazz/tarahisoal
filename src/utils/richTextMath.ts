import katex from 'katex';
import {
  escapeHtml,
  formatExamDigits,
  INLINE_CELL_IMAGE_REGEX,
  InlineTableSpec,
  buildTableMergeMap,
  isPrimarilyEnglish,
  normalizeDigitsForSearch,
  parseInlineTableToken,
  serializeInlineTableToken,
  splitMixedSegments,
  splitTextWithInlineTables,
  stripInlineCellImages,
} from './mixedTextHelpers';

export type RichToken =
  | {
      type: 'text';
      text: string;
      bold: boolean;
      underline: boolean;
      isEnglish: boolean;
    }
  | {
      type: 'math';
      latex: string;
      display: boolean;
    }
  | {
      type: 'image';
      dataUrl: string;
      width: number;
    };

/**
 * Checks whether a string contains explicit **bold** markers.
 * When true, non-marked text can drop to regular weight so **bold** words stand out clearly.
 */
export function hasExplicitBoldMarkup(text: string): boolean {
  return /\*\*[^*\n]+?\*\*/.test(text);
}

/**
 * Checks whether a string contains any math formula delimiter ($...$ or $$...$$).
 */
export function hasMathFormula(text: string): boolean {
  return /\$\$[\s\S]+?\$\$|\$[^$\n]+?\$/.test(text);
}

export interface ExtractedFormulaSpan {
  latex: string;
  display: boolean;
  startIndex: number;
  endIndex: number;
  raw: string;
}

/**
 * Extracts $...$ and $$...$$ formula spans outside [[TABLE...]] blocks,
 * matching the exact same filtering logic as parseLineWithoutImages.
 */
export function extractFormulasInText(text: string): ExtractedFormulaSpan[] {
  const s = String(text || '');
  if (!s || !s.includes('$')) return [];

  // Build masked intervals for [[TABLE...]] so table internal cells don't shift non-table indices
  const tableRanges: Array<{ start: number; end: number }> = [];
  if (s.includes('[[TABLE')) {
    for (const part of splitTextWithInlineTables(s)) {
      if (part.type === 'table') {
        tableRanges.push({ start: part.startIndex, end: part.endIndex });
      }
    }
  }
  const inTable = (idx: number) =>
    tableRanges.some((r) => idx >= r.start && idx < r.end);

  const out: ExtractedFormulaSpan[] = [];
  const mathRegex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let m: RegExpExecArray | null;
  while ((m = mathRegex.exec(s)) !== null) {
    if (inTable(m.index)) continue;
    const isDisplay = m[1] !== undefined;
    const rawMath = (isDisplay ? m[1] : m[2]) || '';
    if (!isDisplay) {
      const lineStart = s.lastIndexOf('\n', m.index) + 1;
      const lineEndIdx = s.indexOf('\n', m.index);
      const lineText = s.slice(lineStart, lineEndIdx === -1 ? s.length : lineEndIdx);
      const openInLine = m.index - lineStart;
      if (looksLikePhpSnippetBetweenDollars(rawMath, lineText, openInLine)) {
        continue;
      }
    }
    const trimmed = rawMath.trim();
    if (!trimmed) continue;
    out.push({
      latex: trimmed,
      display: isDisplay,
      startIndex: m.index,
      endIndex: m.index + m[0].length,
      raw: m[0],
    });
  }
  return out;
}

export function findFormulaSpanAtOffset(
  text: string,
  offset: number
): ExtractedFormulaSpan | null {
  const spans = extractFormulasInText(text);
  for (const sp of spans) {
    if (offset >= sp.startIndex && offset <= sp.endIndex) {
      return sp;
    }
  }
  return null;
}

/**
 * Preserves runs of 2+ consecutive spaces for HTML export so poetry verses (بیت شعر)
 * and spaced English phrases never collapse to a single space.
 */
export function preserveSpacesHtml(escapedText: string): string {
  return escapedText
    .replace(/\t/g, '&nbsp;&nbsp;&nbsp;&nbsp;')
    .replace(/ {2,}/g, (spaces) => '&nbsp;'.repeat(spaces.length - 1) + ' ');
}

function splitFormattingTokens(
  raw: string,
  defaultBold: boolean,
  forceEnglish: boolean
): RichToken[] {
  const out: RichToken[] = [];
  // Matches **__x__**, __**x**__, **x**, or __x__
  const fmtRegex =
    /(\*\*__([^*\n_][\s\S]*?)__\*\*|__\*\*([^*\n_][\s\S]*?)\*\*__|\*\*([^*\n]+?)\*\*|__([^_\n]+?)__)/g;

  let lastIdx = 0;
  let m: RegExpExecArray | null;

  const pushPlain = (str: string, bold: boolean, underline: boolean) => {
    if (!str) return;
    if (forceEnglish) {
      out.push({ type: 'text', text: str, bold, underline, isEnglish: true });
      return;
    }
    const segs = splitMixedSegments(str);
    for (const seg of segs) {
      out.push({
        type: 'text',
        text: seg.text,
        bold,
        underline,
        isEnglish: seg.isEnglish,
      });
    }
  };

  while ((m = fmtRegex.exec(raw)) !== null) {
    if (m.index > lastIdx) {
      pushPlain(raw.slice(lastIdx, m.index), defaultBold, false);
    }
    if (m[2] !== undefined) {
      pushPlain(m[2], true, true);
    } else if (m[3] !== undefined) {
      pushPlain(m[3], true, true);
    } else if (m[4] !== undefined) {
      pushPlain(m[4], true, false);
    } else if (m[5] !== undefined) {
      pushPlain(m[5], defaultBold, true);
    }
    lastIdx = fmtRegex.lastIndex;
  }

  if (lastIdx < raw.length) {
    pushPlain(raw.slice(lastIdx), defaultBold, false);
  }

  return out;
}

function parseLineWithoutImages(
  line: string,
  defaultBold: boolean,
  forceEnglish: boolean
): RichToken[] {
  if (!line) return [];
  const tokens: RichToken[] = [];
  // Match $$...$$ first, then $...$ (avoiding PHP variables like $x or $a = 5; only treat $...$ as math when closed on same line and not purely a space boundary)
  const mathRegex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;

  let lastIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = mathRegex.exec(line)) !== null) {
    const isDisplay = m[1] !== undefined;
    const rawMath = (isDisplay ? m[1] : m[2]) || '';

    if (!isDisplay && looksLikePhpSnippetBetweenDollars(rawMath, line, m.index)) {
      continue;
    }

    if (m.index > lastIdx) {
      tokens.push(...splitFormattingTokens(line.slice(lastIdx, m.index), defaultBold, forceEnglish));
    }

    const trimmedLatex = rawMath.trim();
    if (trimmedLatex) {
      tokens.push({
        type: 'math',
        latex: trimmedLatex,
        display: isDisplay,
      });
    }
    lastIdx = mathRegex.lastIndex;
  }

  if (lastIdx < line.length) {
    tokens.push(...splitFormattingTokens(line.slice(lastIdx), defaultBold, forceEnglish));
  }

  return tokens;
}

/**
 * Parses a single line (or inline string) into rich tokens supporting:
 * - {{IMG:width:dataUrl}} inline cell images
 * - $$display math$$ and $inline math$
 * - **bold**, __underline__, **__both__**
 * - Mixed Persian / English runs
 * - Preserved whitespace for poetry & spacing
 */
export function parseRichTextLine(
  line: string,
  options?: { defaultBold?: boolean; forceEnglish?: boolean }
): RichToken[] {
  if (!line) return [];
  const defaultBold = options?.defaultBold ?? false;
  const forceEnglish = options?.forceEnglish ?? false;

  if (!line.includes('{{IMG:')) {
    return parseLineWithoutImages(line, defaultBold, forceEnglish);
  }

  const tokens: RichToken[] = [];
  const imgRegex = new RegExp(INLINE_CELL_IMAGE_REGEX.source, 'g');
  let lastIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = imgRegex.exec(line)) !== null) {
    if (m.index > lastIdx) {
      tokens.push(...parseLineWithoutImages(line.slice(lastIdx, m.index), defaultBold, forceEnglish));
    }
    const width = Math.max(24, Math.min(320, parseInt(m[1], 10) || 90));
    const dataUrl = m[2];
    if (dataUrl.startsWith('data:image/')) {
      tokens.push({ type: 'image', dataUrl, width });
    }
    lastIdx = imgRegex.lastIndex;
  }

  if (lastIdx < line.length) {
    tokens.push(...parseLineWithoutImages(line.slice(lastIdx), defaultBold, forceEnglish));
  }

  return tokens;
}

function looksLikePhpSnippetBetweenDollars(
  inner: string,
  fullLine: string,
  openIndex: number
): boolean {
  // If inside contains PHP semicolon/assignment with trailing identifier right after closing $
  const closeIndex = openIndex + inner.length + 1;
  const charAfterClose = fullLine[closeIndex + 1] || '';
  // e.g. "$x = 5; $y" -> inner is "x = 5; " and charAfterClose is "y" (a variable name starting right after $)
  if (/[A-Za-z_]/.test(charAfterClose) && /[=;,]\s*$/.test(inner)) {
    return true;
  }
  if (/^[A-Za-z_][A-Za-z0-9_]*\s*=.*;\s*$/.test(inner)) {
    return true;
  }
  return false;
}

function normalizeMathAsciiDigits(expr: string): string {
  return expr
    .replace(/([۰-۹٠-٩]+)[/٫]([۰-۹٠-٩]+)/g, (_m, a: string, b: string) => {
      return `${normalizeDigitsForSearch(a)}.${normalizeDigitsForSearch(b)}`;
    })
    .replace(/[۰-۹٠-٩]/g, (d) => normalizeDigitsForSearch(d));
}

function expandCeArgument(body: string): string {
  let s = normalizeMathAsciiDigits(body.trim());
  if (!s) return '';

  // Arrows & hydration dot
  s = s
    .replace(/<-->|<=>|<->/g, ' \\rightleftharpoons ')
    .replace(/-->|->/g, ' \\rightarrow ')
    .replace(/<--|<-/g, ' \\leftarrow ')
    .replace(/\s*\*\s*/g, ' \\cdot ');

  // Normalize unbraced ionic charges e.g. ^2+, ^3-, ^+, ^-, ^\circ
  s = s
    .replace(/\^(\d+[+\-])(?![}])/g, '^{$1}')
    .replace(/\^([+\-])(?![}])/g, '^{$1}')
    .replace(/\^\\circ(?![A-Za-z}])/g, '^{\\circ}');

  // Tokenize braces & existing LaTeX commands so we only convert chemical symbols/counts outside commands
  let out = '';
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '\\') {
      const cmdMatch = s.slice(i).match(/^\\[A-Za-z]+/);
      if (cmdMatch) {
        out += cmdMatch[0];
        i += cmdMatch[0].length;
        continue;
      }
      out += s.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (ch === '^' || ch === '_') {
      if (s[i + 1] === '{') {
        let depth = 0;
        let j = i + 1;
        while (j < s.length) {
          if (s[j] === '{') depth++;
          else if (s[j] === '}') {
            depth--;
            if (depth === 0) {
              j++;
              break;
            }
          }
          j++;
        }
        out += s.slice(i, j);
        i = j;
        continue;
      }
      out += ch;
      i++;
      continue;
    }
    // Phase states: (aq), (s), (l), (g)
    const phaseMatch = s.slice(i).match(/^\((aq|s|l|g)\)/);
    if (phaseMatch) {
      out += `\\text{(${phaseMatch[1]})}`;
      i += phaseMatch[0].length;
      continue;
    }
    // Stoichiometric leading integer coefficient e.g. 2H2 or after space/+/arrow
    if (/[0-9]/.test(ch) && (i === 0 || /[\s+\-=({]/.test(s[i - 1]) || /rightarrow|leftarrow|rightleftharpoons/.test(out.slice(-18)))) {
      const numM = s.slice(i).match(/^\d+(?:\.\d+)?/);
      if (numM) {
        out += numM[0];
        i += numM[0].length;
        continue;
      }
    }
    // Parenthesis closing followed by subscript count e.g. (NH4)2 -> )_{2}
    if (ch === ')' && /[0-9]/.test(s[i + 1] || '')) {
      const cntM = s.slice(i + 1).match(/^\d+/);
      if (cntM) {
        out += `)_{${cntM[0]}}`;
        i += 1 + cntM[0].length;
        continue;
      }
    }
    // Element symbol + optional subscript digits e.g. H2, Mn, Ni, O2
    if (/[A-Za-z]/.test(ch)) {
      const elemM = s.slice(i).match(/^([A-Z][a-z]*|[a-z]+)(\d*)/);
      if (elemM) {
        const sym = elemM[1];
        const sub = elemM[2];
        // Single variable 'e' or 'n' before ^ stays as-is if followed by ^, otherwise mathrm for multi-letter or uppercase
        if (sym === 'e' && s[i + elemM[0].length] === '^') {
          out += 'e';
        } else {
          out += `\\mathrm{${sym}}`;
        }
        if (sub) {
          out += `_{${sub}}`;
        }
        i += elemM[0].length;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Expands mhchem \ce{...} macros into standard KaTeX / Word-OMML LaTeX.
 */
export function expandChemistryMacros(latex: string): string {
  const input = String(latex || '');
  if (!input) return '';
  let normalized = input.replace(/\\degree\b/g, '^\\circ');
  if (!normalized.includes('\\ce')) {
    return normalizeMathAsciiDigits(normalized);
  }
  let out = '';
  let i = 0;
  while (i < normalized.length) {
    if (normalized.startsWith('\\ce', i)) {
      let j = i + 3;
      while (j < normalized.length && /\s/.test(normalized[j])) j++;
      if (normalized[j] === '{') {
        let depth = 0;
        const bodyStart = j + 1;
        let k = j;
        while (k < normalized.length) {
          if (normalized[k] === '{') depth++;
          else if (normalized[k] === '}') {
            depth--;
            if (depth === 0) break;
          }
          k++;
        }
        if (depth === 0) {
          const inner = normalized.slice(bodyStart, k);
          out += expandCeArgument(inner);
          i = k + 1;
          continue;
        }
      }
    }
    out += normalized[i];
    i++;
  }
  return normalizeMathAsciiDigits(out);
}

const STRONG_LATEX_OR_SCRIPT_RE =
  /\\(?:frac|dfrac|tfrac|sqrt|ce|vec|bar|hat|tilde|overline|underline|rightarrow|leftarrow|leftrightarrow|longrightarrow|rightleftharpoons|Rightarrow|Leftarrow|Leftrightarrow|implies|iff|lor|land|lnot|neg|sim|forall|exists|in|notin|subset|subseteq|supset|supseteq|cup|cap|setminus|emptyset|varnothing|times|div|pm|mp|cdot|le|leq|ge|geq|neq|approx|equiv|propto|infty|sum|prod|int|partial|nabla|Delta|alpha|beta|gamma|delta|theta|lambda|mu|pi|rho|sigma|omega|Omega|angle|triangle|perp|parallel|cong|dots|cdots|ldots|vdots|ddots|sin|cos|tan|cot|sec|csc|log|ln|lim|binom|text|mathrm|mathbf|circ|begin|end)\b|[A-Za-z0-9)\]]\^(?:\{[^}\n]+\}|[0-9+\-°]|\\circ\b|[A-Za-z]{1,2}(?![A-Za-z]))|[A-Za-z)\]]_\{[^}\n]+\}/;

function wrapBalancedBareChunk(chunk: string): string {
  if (!chunk || !STRONG_LATEX_OR_SCRIPT_RE.test(chunk)) return chunk;
  // Don't touch URLs or special markup tokens
  if (/https?:\/\/|\[\[(?:TABLE|TF|TF_EN|CENTER|\/CENTER|LEFT|\/LEFT)/i.test(chunk)) {
    return chunk;
  }

  let leading = '';
  let trailing = '';
  let core = chunk;

  const leadSpace = core.match(/^\s+/);
  if (leadSpace) {
    leading += leadSpace[0];
    core = core.slice(leadSpace[0].length);
  }
  const trailSpace = core.match(/\s+$/);
  if (trailSpace) {
    trailing = trailSpace[0] + trailing;
    core = core.slice(0, core.length - trailSpace[0].length);
  }

  // Keep list item prefix like "1) " or "a. " or "۲) " outside math delimiters
  const listPrefix = core.match(/^([0-9۰-۹٠-٩A-Za-z]{1,3}[).\-:]\s+)/);
  if (listPrefix && STRONG_LATEX_OR_SCRIPT_RE.test(core.slice(listPrefix[1].length))) {
    leading += listPrefix[1];
    core = core.slice(listPrefix[1].length);
  }

  // Trim unbalanced outer parentheses / brackets / trailing punctuation
  while (core.length > 0) {
    const first = core[0];
    if (first === '(' || first === '[' || first === '«') {
      const closeCh = first === '(' ? ')' : first === '[' ? ']' : '»';
      let bal = 0;
      for (const c of core) {
        if (c === first) bal++;
        else if (c === closeCh) bal--;
      }
      if (bal > 0) {
        leading += first;
        core = core.slice(1);
        continue;
      }
    }
    break;
  }

  while (core.length > 0) {
    const last = core[core.length - 1];
    if (last === '.' || last === ',' || last === ';' || last === ':' || last === '؟' || last === '?') {
      trailing = last + trailing;
      core = core.slice(0, -1);
      continue;
    }
    if (last === ')' || last === ']' || last === '»') {
      const openCh = last === ')' ? '(' : last === ']' ? '[' : '«';
      let bal = 0;
      for (const c of core) {
        if (c === openCh) bal++;
        else if (c === last) bal--;
      }
      if (bal < 0) {
        trailing = last + trailing;
        core = core.slice(0, -1);
        continue;
      }
    }
    break;
  }

  core = core.trim();
  if (!core || !STRONG_LATEX_OR_SCRIPT_RE.test(core)) {
    return chunk;
  }

  const normalizedCore = normalizeMathAsciiDigits(core);
  return `${leading}$${normalizedCore}$${trailing}`;
}

function autoWrapBareLatexPlainRun(text: string): string {
  if (!text) return '';
  // Convert literal \n (not commands like \neq, \notin, \neg, \nabla) and ChatGPT-style \[...\] / \(...\)
  let s = text
    .replace(/\\n(?![a-zA-Z])/g, '\n')
    .replace(/\\\[([\s\S]+?)\\\]/g, (_m, body: string) => `$$${normalizeMathAsciiDigits(body.trim())}$$`)
    .replace(/\\\(([^\n]+?)\\\)/g, (_m, body: string) => `$${normalizeMathAsciiDigits(body.trim())}$`);

  // Skip already delimited math blocks
  const delimitedParts = s.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);
  return delimitedParts
    .map((part) => {
      if (!part) return '';
      if ((part.startsWith('$$') && part.endsWith('$$')) || (part.startsWith('$') && part.endsWith('$') && part.length > 1)) {
        return part;
      }
      if (!STRONG_LATEX_OR_SCRIPT_RE.test(part)) return part;

      return part
        .split('\n')
        .map((line) => {
          if (!STRONG_LATEX_OR_SCRIPT_RE.test(line)) return line;
          // Preserve special structural markers
          const directiveParts = line.split(/(\[\[(?:TF_EN|TF|CENTER|\/CENTER|LEFT|\/LEFT|RIGHT|\/RIGHT)\]\])/g);
          return directiveParts
            .map((dp) => {
              if (!dp || /^\[\[(?:TF_EN|TF|CENTER|\/CENTER|LEFT|\/LEFT|RIGHT|\/RIGHT)\]\]$/.test(dp)) return dp;
              // Split by Persian/Arabic letter runs (not digits!) so -۰/۲۳ stays with E^\circ
              const segs = dp.split(/([\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC\u06BE\u06C0\u06D5\u200c\u200f؟؛،«»]+)/g);
              return segs
                .map((seg) => {
                  if (!seg || /[\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC\u06BE\u06C0\u06D5؟؛،«»]/.test(seg)) {
                    return seg;
                  }
                  return wrapBalancedBareChunk(seg);
                })
                .join('');
            })
            .join('');
        })
        .join('\n');
    })
    .join('');
}

/**
 * Automatically detects bare/unwrapped LaTeX or chemistry formulas (including inside [[TABLE ...]] cells)
 * and wraps them in $...$ so KaTeX and Word OMML render them cleanly everywhere.
 */
export function autoWrapBareLatex(text: string): string {
  const s = String(text || '').replace(/\\n(?![a-zA-Z])/g, '\n');
  if (!s) return '';
  if (!s.includes('[[TABLE') && !s.includes('{{IMG:')) {
    return autoWrapBareLatexPlainRun(s);
  }
  if (s.includes('[[TABLE')) {
    return splitTextWithInlineTables(s)
      .map((part) => {
        if (part.type === 'table' && part.spec) {
          const nextCells = part.spec.cells.map((row) =>
            row.map((cell) => autoWrapBareLatexPlainRun(cell || ''))
          );
          return serializeInlineTableToken({ ...part.spec, cells: nextCells });
        }
        return autoWrapBareLatex(part.text || '');
      })
      .join('');
  }
  const chunks = s.split(/(\{\{IMG:\d+:[^}\s]+\}\})/g);
  return chunks
    .map((chunk) => {
      if (!chunk) return '';
      if (chunk.startsWith('{{IMG:')) return chunk;
      return autoWrapBareLatexPlainRun(chunk);
    })
    .join('');
}

export function renderKaTeXHtml(latex: string, displayMode = false): string {
  const expanded = expandChemistryMacros(latex);
  try {
    return katex.renderToString(expanded, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
      output: 'html',
    });
  } catch {
    return `<span dir="ltr" style="font-family:'Courier New',monospace;">${escapeHtml(expanded)}</span>`;
  }
}

function renderInlineTableSpecToHtml(spec: InlineTableSpec, useEnglishDigits = false): string {
  const w = spec.widthPercent === 75 || spec.widthPercent === 50 ? spec.widthPercent : 100;
  const isLtrTable = spec.direction === 'ltr';
  const hasOuter = spec.outerBorder !== false;
  const hasInner = spec.innerBorder !== false;
  const alignAttr = spec.align === 'right' ? 'right' : spec.align === 'left' ? 'left' : 'center';
  const marginCss =
    w >= 100
      ? '4pt 0'
      : spec.align === 'center'
        ? '4pt auto'
        : spec.align === 'left'
          ? '4pt auto 4pt 0'
          : '4pt 0 4pt auto';
  const totalCols = Math.max(1, spec.cols || spec.cells[0]?.length || 1);
  const rowCount = spec.cells.length;
  const mergeMap = buildTableMergeMap(rowCount, totalCols, spec.merges);
  const bSolid = '1pt solid #000';
  const rowsHtml = spec.cells
    .map((row, rIdx) => {
      const isHdr = Boolean(spec.headerRow && rIdx === 0);
      const bgStyle = isHdr ? 'background:#f2f2f2;font-weight:700;' : 'background:#ffffff;';
      const colCount = Math.max(totalCols, row.length);
      const tds = Array.from({ length: colCount }, (_, cIdx) => {
        if (mergeMap.isCovered(rIdx, cIdx)) return '';
        const span = mergeMap.originAt(rIdx, cIdx);
        const cell = row[cIdx] ?? '';
        const trimmed = (cell || '').trim();
        const textWithoutImgs = stripInlineCellImages(trimmed);
        const explicitCellAlign =
          spec.cellAlign === 'right' || spec.cellAlign === 'center' || spec.cellAlign === 'left'
            ? spec.cellAlign
            : null;
        const cellAlign = explicitCellAlign || (isLtrTable && !isHdr ? 'left' : 'center');
        const cellIsEn =
          isLtrTable || (textWithoutImgs ? isPrimarilyEnglish(textWithoutImgs) && !hasMathFormula(textWithoutImgs) : false);
        const useEnCellDigits = isLtrTable || cellIsEn || useEnglishDigits || cellAlign === 'left';
        const cellVal = useEnCellDigits ? normalizeDigitsForSearch(trimmed) : trimmed;
        const cellDir = cellIsEn ? 'ltr' : 'rtl';
        const fontCss = cellIsEn ? "font-family:var(--exam-en-font,'Courier New',monospace);" : '';
        const cellHasExplicitBold = /\*\*[^*\n]+\*\*/.test(cellVal);
        const cellHtml = cellVal
          ? (() => {
              const lineOpts = {
                defaultBold: isHdr && !cellHasExplicitBold,
                forceEnglish: cellIsEn,
                useEnglishDigits: useEnCellDigits,
              };
              if (!cellVal.includes('{{IMG:')) {
                return renderRichTextLineOnlyToHtml(cellVal, lineOpts);
              }
              const imgParts: string[] = [];
              const imgRe = new RegExp(INLINE_CELL_IMAGE_REGEX.source, 'g');
              const captionOnly = cellVal
                .replace(imgRe, (full) => {
                  imgParts.push(full);
                  return '';
                })
                .replace(/\s{2,}/g, ' ')
                .trim();
              if (imgParts.length === 0) {
                return renderRichTextLineOnlyToHtml(cellVal, lineOpts);
              }
              const imgsHtml = renderRichTextLineOnlyToHtml(imgParts.join(' '), lineOpts);
              const capHtml = captionOnly ? renderRichTextLineOnlyToHtml(captionOnly, lineOpts) : '';
              return `<div style="text-align:center;">${imgsHtml}</div>${capHtml ? `<div style="margin-top:2pt;">${capHtml}</div>` : ''}`;
            })()
          : '&nbsp;';

        const endR = rIdx + span.rs - 1;
        const endC = cIdx + span.cs - 1;
        const bTop = rIdx === 0 ? (hasOuter ? bSolid : 'none') : hasInner ? bSolid : 'none';
        const bBottom = endR === rowCount - 1 ? (hasOuter ? bSolid : 'none') : hasInner ? bSolid : 'none';
        const isLeftEdge = isLtrTable ? cIdx === 0 : endC === colCount - 1;
        const isRightEdge = isLtrTable ? endC === colCount - 1 : cIdx === 0;
        const bLeft = isLeftEdge ? (hasOuter ? bSolid : 'none') : hasInner ? bSolid : 'none';
        const bRight = isRightEdge ? (hasOuter ? bSolid : 'none') : hasInner ? bSolid : 'none';
        const colW = `${((span.cs / Math.max(1, colCount)) * 100).toFixed(2)}%`;
        const spanAttrs = `${span.cs > 1 ? ` colspan="${span.cs}"` : ''}${span.rs > 1 ? ` rowspan="${span.rs}"` : ''}`;

        return `<td${spanAttrs} dir="${cellDir}" style="width:${colW};border-top:${bTop};border-bottom:${bBottom};border-left:${bLeft};border-right:${bRight};padding:3pt 5pt;text-align:${cellAlign};vertical-align:middle;height:18pt;min-height:18pt;${bgStyle}${fontCss}">${cellHtml}</td>`;
      }).join('');
      return `<tr>${tds}</tr>`;
    })
    .join('');
  const tableBorderCss = hasOuter ? 'border:1pt solid #000;mso-border-alt:solid #000 .75pt;' : 'border:none;mso-border-alt:none;';
  return `<table width="${w}%" align="${alignAttr}" cellspacing="0" cellpadding="0" dir="${isLtrTable ? 'ltr' : 'rtl'}" class="q-inline-tbl" style="width:${w}%;margin:${marginCss};border-collapse:collapse;table-layout:fixed;${tableBorderCss}"><tbody>${rowsHtml}</tbody></table>`;
}

function renderRichTextLineOnlyToHtml(
  line: string,
  options?: { defaultBold?: boolean; forceEnglish?: boolean; useEnglishDigits?: boolean }
): string {
  const tokens = parseRichTextLine(line, options);
  const useEnDig = Boolean(options?.useEnglishDigits);
  return tokens
    .map((tok) => {
      if (tok.type === 'image') {
        return `<img src="${escapeHtml(tok.dataUrl)}" alt="تصویر جدول" style="width:${tok.width}px;max-width:100%;height:auto;display:inline-block;vertical-align:middle;margin:2px;border-radius:3px;" />`;
      }
      if (tok.type === 'math') {
        const html = renderKaTeXHtml(tok.latex, tok.display);
        return tok.display
          ? `<div dir="ltr" class="exam-math-block">${html}</div>`
          : `<span dir="ltr" class="exam-math-inline">${html}</span>`;
      }

      const content = tok.isEnglish
        ? preserveSpacesHtml(escapeHtml(tok.text))
        : preserveSpacesHtml(escapeHtml(formatExamDigits(tok.text, useEnDig)));

      let inner = tok.isEnglish
        ? `<bdi dir="ltr" class="en-inline">${content}</bdi>`
        : content;

      if (tok.underline) {
        inner = `<u style="text-underline-offset:3px;">${inner}</u>`;
      }
      if (tok.bold) {
        inner = `<strong style="font-weight:700;">${inner}</strong>`;
      } else if (options?.defaultBold === false) {
        inner = `<span style="font-weight:400;">${inner}</span>`;
      }
      return inner;
    })
    .join('');
}

export function renderRichTextToHtml(
  line: string,
  options?: { defaultBold?: boolean; forceEnglish?: boolean; useEnglishDigits?: boolean }
): string {
  if (!line || !line.includes('[[TABLE')) {
    return renderRichTextLineOnlyToHtml(line, options);
  }
  const parts = splitTextWithInlineTables(line);
  return parts
    .map((p) => {
      if (p.type === 'table' && p.spec) {
        return renderInlineTableSpecToHtml(p.spec, Boolean(options?.useEnglishDigits));
      }
      return p.text ? renderRichTextLineOnlyToHtml(p.text, options) : '';
    })
    .join('');
}

/**
 * Strips formatting markers to compute plain visual length (e.g. for option auto-layout).
 */
export function stripRichMarkup(text: string): string {
  const withoutTables = text.includes('[[TABLE')
    ? splitTextWithInlineTables(text)
        .map((seg) => (seg.type === 'table' ? ' [جدول] ' : seg.text || ''))
        .join('')
    : text;
  return withoutTables
    .replace(/\[\[(?:TF_EN|TF|CENTER|\/CENTER|LEFT|\/LEFT|RIGHT|\/RIGHT)\]\]/g, ' ')
    .replace(/\{\{IMG:(?:\d+:)?[^}\s]+\}\}/g, ' [تصویر] ')
    .replace(/\$\$?([^$\n]+?)\$\$?/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/__/g, '');
}

const UNICODE_SUP_MAP: Record<string, string> = {
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
  '⁺': '+',
  '⁻': '-',
  '⁼': '=',
  '⁽': '(',
  '⁾': ')',
  'ⁿ': 'n',
  'ⁱ': 'i',
};

const UNICODE_SUB_MAP: Record<string, string> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
  '₊': '+',
  '₋': '-',
  '₌': '=',
  '₍': '(',
  '₎': ')',
  'ₐ': 'a',
  'ₑ': 'e',
  'ₒ': 'o',
  'ₓ': 'x',
  'ₙ': 'n',
};

function mathmlNodeToLatex(node: Node): string {
  if (node.nodeType === 3) {
    return (node.textContent || '').trim();
  }
  if (node.nodeType !== 1) return '';
  const el = node as Element;
  const tag = el.localName.toLowerCase();
  const children = Array.from(el.childNodes).filter(
    (c) => c.nodeType === 1 || (c.nodeType === 3 && (c.textContent || '').trim() !== '')
  );

  switch (tag) {
    case 'math':
    case 'mrow':
    case 'mstyle':
    case 'mpadded':
    case 'semantics':
      if (tag === 'semantics') {
        const annot = Array.from(el.children).find(
          (c) =>
            c.localName.toLowerCase() === 'annotation' &&
            (c.getAttribute('encoding') || '').toLowerCase().includes('tex')
        );
        if (annot?.textContent?.trim()) return annot.textContent.trim();
        return children[0] ? mathmlNodeToLatex(children[0]) : '';
      }
      return children.map(mathmlNodeToLatex).join(' ');
    case 'mi':
    case 'mn':
    case 'mo':
    case 'mtext': {
      const txt = (el.textContent || '').trim();
      if (tag === 'mtext' && txt) return `\\text{${txt}}`;
      return unicodeSymbolsToLatex(txt);
    }
    case 'mfrac': {
      const num = children[0] ? mathmlNodeToLatex(children[0]) : '';
      const den = children[1] ? mathmlNodeToLatex(children[1]) : '';
      return `\\frac{${num}}{${den}}`;
    }
    case 'msqrt':
      return `\\sqrt{${children.map(mathmlNodeToLatex).join(' ')}}`;
    case 'mroot': {
      const base = children[0] ? mathmlNodeToLatex(children[0]) : '';
      const idx = children[1] ? mathmlNodeToLatex(children[1]) : '';
      return `\\sqrt[${idx}]{${base}}`;
    }
    case 'msup': {
      const base = children[0] ? mathmlNodeToLatex(children[0]) : '';
      const sup = children[1] ? mathmlNodeToLatex(children[1]) : '';
      return `{${base}}^{${sup}}`;
    }
    case 'msub': {
      const base = children[0] ? mathmlNodeToLatex(children[0]) : '';
      const sub = children[1] ? mathmlNodeToLatex(children[1]) : '';
      return `{${base}}_{${sub}}`;
    }
    case 'msubsup':
    case 'munderover': {
      const base = children[0] ? mathmlNodeToLatex(children[0]) : '';
      const sub = children[1] ? mathmlNodeToLatex(children[1]) : '';
      const sup = children[2] ? mathmlNodeToLatex(children[2]) : '';
      return `${base}_{${sub}}^{${sup}}`;
    }
    case 'mover': {
      const base = children[0] ? mathmlNodeToLatex(children[0]) : '';
      const over = children[1] ? (children[1].textContent || '').trim() : '';
      if (over === '→' || over === '⃗') return `\\vec{${base}}`;
      if (over === '¯' || over === '‾' || over === '-') return `\\bar{${base}}`;
      if (over === '^' || over === '̂') return `\\hat{${base}}`;
      return `\\overset{${mathmlNodeToLatex(children[1])}}{${base}}`;
    }
    case 'munder': {
      const base = children[0] ? mathmlNodeToLatex(children[0]) : '';
      const under = children[1] ? mathmlNodeToLatex(children[1]) : '';
      return `${base}_{${under}}`;
    }
    case 'mfenced': {
      const open = el.getAttribute('open') ?? '(';
      const close = el.getAttribute('close') ?? ')';
      const sep = el.getAttribute('separators') ?? ',';
      return `\\left${open}${children.map(mathmlNodeToLatex).join(sep)}\\right${close}`;
    }
    case 'mtable': {
      const rows = children.map((row) =>
        Array.from(row.childNodes)
          .filter((c) => c.nodeType === 1)
          .map(mathmlNodeToLatex)
          .join(' & ')
      );
      return `\\begin{pmatrix}${rows.join(' \\\\ ')}\\end{pmatrix}`;
    }
    default:
      return children.map(mathmlNodeToLatex).join(' ');
  }
}

function unicodeSymbolsToLatex(input: string): string {
  let out = input;

  // Convert runs of superscript unicode characters into ^{...}
  out = out.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱ]+/g, (run) => {
    const mapped = Array.from(run)
      .map((ch) => UNICODE_SUP_MAP[ch] ?? ch)
      .join('');
    return `^{${mapped}}`;
  });

  // Convert runs of subscript unicode characters into _{...}
  out = out.replace(/[₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓₙ]+/g, (run) => {
    const mapped = Array.from(run)
      .map((ch) => UNICODE_SUB_MAP[ch] ?? ch)
      .join('');
    return `_{${mapped}}`;
  });

  // Convert √(expr) or √x into \sqrt{...}
  out = out.replace(/√\(([^)]+)\)/g, '\\sqrt{$1}');
  out = out.replace(/√([A-Za-z0-9]+)/g, '\\sqrt{$1}');
  out = out.replace(/√/g, '\\sqrt{}');

  const replacements: [RegExp, string][] = [
    [/½/g, '\\frac{1}{2}'],
    [/⅓/g, '\\frac{1}{3}'],
    [/⅔/g, '\\frac{2}{3}'],
    [/¼/g, '\\frac{1}{4}'],
    [/¾/g, '\\frac{3}{4}'],
    [/±/g, '\\pm '],
    [/×/g, '\\times '],
    [/÷/g, '\\div '],
    [/·/g, '\\cdot '],
    [/≤/g, '\\le '],
    [/≥/g, '\\ge '],
    [/≠/g, '\\neq '],
    [/≈/g, '\\approx '],
    [/≡/g, '\\equiv '],
    [/∞/g, '\\infty '],
    [/⇌/g, '\\rightleftharpoons '],
    [/→/g, '\\rightarrow '],
    [/←/g, '\\leftarrow '],
    [/↔/g, '\\leftrightarrow '],
    [/⇒/g, '\\Rightarrow '],
    [/⇔/g, '\\Leftrightarrow '],
    [/∑/g, '\\sum '],
    [/∫/g, '\\int '],
    [/∏/g, '\\prod '],
    [/∂/g, '\\partial '],
    [/∇/g, '\\nabla '],
    [/∈/g, '\\in '],
    [/∉/g, '\\notin '],
    [/⊂/g, '\\subset '],
    [/⊆/g, '\\subseteq '],
    [/∪/g, '\\cup '],
    [/∩/g, '\\cap '],
    [/∅/g, '\\emptyset '],
    [/∠/g, '\\angle '],
    [/⊥/g, '\\perp '],
    [/∥/g, '\\parallel '],
    [/△/g, '\\triangle '],
    [/°/g, '^\\circ '],
    [/α/g, '\\alpha '],
    [/β/g, '\\beta '],
    [/γ/g, '\\gamma '],
    [/δ/g, '\\delta '],
    [/Δ/g, '\\Delta '],
    [/ε/g, '\\varepsilon '],
    [/θ/g, '\\theta '],
    [/λ/g, '\\lambda '],
    [/μ/g, '\\mu '],
    [/π/g, '\\pi '],
    [/ρ/g, '\\rho '],
    [/σ/g, '\\sigma '],
    [/τ/g, '\\tau '],
    [/φ/g, '\\phi '],
    [/ω/g, '\\omega '],
    [/Ω/g, '\\Omega '],
    [/−/g, '-'],
  ];

  for (const [re, rep] of replacements) {
    out = out.replace(re, rep);
  }

  return out.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Normalizes a formula pasted from Word (MathML / Unicode), ChatGPT/Gemini (\(...\), \[...\]),
 * MathType, Wikipedia, or plain LaTeX into clean LaTeX ready for KaTeX and Word OMML export.
 */
export function normalizePastedFormula(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // 1. Check for MathML (<math ...>...</math>) pasted from Word / MathType / Wikipedia
  if (/<(?:[a-z]+:)?math[\s>]/i.test(trimmed) && typeof DOMParser !== 'undefined') {
    try {
      const cleanedXml = trimmed
        .replace(/<\/?[a-z]+:/gi, (m) => (m.startsWith('</') ? '</' : '<'))
        .replace(/xmlns(:[a-z]+)?="[^"]*"/gi, '');
      const match = cleanedXml.match(/<math[\s\S]*?<\/math>/i);
      if (match) {
        const doc = new DOMParser().parseFromString(match[0], 'text/html');
        const mathEl = doc.querySelector('math');
        if (mathEl) {
          const converted = mathmlNodeToLatex(mathEl).replace(/\s{2,}/g, ' ').trim();
          if (converted) return converted;
        }
      }
    } catch {
      // Fallback to text normalization below
    }
  }

  // 2. Strip outer ChatGPT / LaTeX delimiters: \(...\), \[...\], $$...$$, $...$
  let s = trimmed;
  if (s.startsWith('\\[') && s.endsWith('\\]')) {
    s = s.slice(2, -2).trim();
  } else if (s.startsWith('\\(') && s.endsWith('\\)')) {
    s = s.slice(2, -2).trim();
  } else if (s.startsWith('$$') && s.endsWith('$$')) {
    s = s.slice(2, -2).trim();
  } else if (s.startsWith('$') && s.endsWith('$') && s.length > 2) {
    s = s.slice(1, -1).trim();
  }

  // Convert Persian/Arabic digits inside formula to ASCII digits for proper math typesetting
  s = s
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

  return unicodeSymbolsToLatex(s);
}
