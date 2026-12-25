import React, { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_HEADER_NOTICE_TEXT,
  ExamHeaderConfig,
  ExamQuestion,
  MatchingBlock,
  PageImage,
  QuestionImage,
  QuestionImageLayout,
  QuestionTable,
  formatMatchingLabel,
  resolveEnglishFont,
  resolvePersianFont,
} from '../types/examBuilder';
import {
  MODERN_TEMPLATES_CSS,
  buildModernHeaderHtml,
  getModernHeaderMeta,
  isModernSheetTemplate,
  renderDottedLinesHtml,
  renderMatchingBlockHtml,
} from '../utils/officialTemplatesHelper';
import {
  InlineTableSpec,
  clampSpacingOffset,
  computeTotalScore,
  escapeHtml,
  formatExamDigits,
  getExamDensityMetrics,
  getOptionLabels,
  isDummyHeaderRow,
  isExamPureEnglish,
  isMathOnlyLine,
  isPrimarilyEnglish,
  isTrueFalseStyle,
  normalizeDigitsForSearch,
  resolveExamDateDisplay,
  resolveGraderRowMode,
  resolveHeaderRepeatMode,
  resolveOptionLayout,
  resolveQuestionImageLayout,
  resolveQuestionRowLabel,
  parsePromptSpecialLine,
  splitMixedSegments,
  splitTextWithInlineTables,
  stripInlineCellImages,
  toPersianDigits,
} from '../utils/mixedTextHelpers';
import {
  autoWrapBareLatex,
  extractFormulasInText,
  hasExplicitBoldMarkup,
  hasMathFormula,
  parseRichTextLine,
  renderKaTeXHtml,
  renderRichTextToHtml,
} from '../utils/richTextMath';
import { paginateExamQuestions } from '../utils/examPagination';
import { isPlaceholderImageDataUrl } from '../utils/imageUploadHelper';
import { APP_FAVICON_DATA_URI } from '../utils/faviconAsset';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Columns,
  GripHorizontal,
  Move,
  RefreshCw,
  Rows,
  Trash2,
  Upload,
} from 'lucide-react';

interface StandardExamSheetProps {
  header: ExamHeaderConfig;
  questions: ExamQuestion[];
  onSelectQuestion?: (id: string) => void;
  selectedQuestionId?: string | null;
  editingQuestionId?: string | null;
  onReorderQuestion?: (fromIndex: number, toIndex: number) => void;
  onDropQuestionImageFile?: (questionId: string, file: File) => void;
  onAddQuestionImageFiles?: (questionId: string, files: FileList | File[]) => void;
  onOpenQuestionImageLibrary?: (questionId: string) => void;
  onUpdateQuestionImage?: (
    questionId: string,
    imageId: string,
    patch: Partial<QuestionImage>
  ) => void;
  onReplaceQuestionImage?: (questionId: string, imageId: string) => void;
  onDeleteQuestionImage?: (questionId: string, imageId: string) => void;
  onReorderQuestionImages?: (questionId: string, fromIndex: number, toIndex: number) => void;
  onUpdateQuestionMeta?: (
    questionId: string,
    patch: Partial<
      Pick<ExamQuestion, 'imageLayout' | 'images' | 'afterImagesText' | 'afterImagesPosition' | 'tables'>
    >
  ) => void;
  onUpdateQuestionTableCell?: (
    questionId: string,
    tableId: string,
    rowIdx: number,
    colIdx: number,
    value: string
  ) => void;
  /** Click directly on an inline [[TABLE ...]] rendered inside the A4 preview to open the table edit modal */
  onEditInlineTable?: (
    questionId: string,
    field: 'prompt' | 'codeBlock' | 'afterImagesText' | 'option' | 'answerText',
    tableIndex: number,
    spec: InlineTableSpec,
    optIdx?: number
  ) => void;
  /** Click directly on a rendered KaTeX formula inside the A4 preview to open and edit it in Formula Studio */
  onEditFormula?: (
    questionId: string,
    field: 'prompt' | 'codeBlock' | 'afterImagesText' | 'option' | 'answerText',
    formulaIndex: number,
    latex: string,
    display: boolean,
    optIdx?: number
  ) => void;
  /** Click handler on a matching block to open the table-style matching editor modal */
  onEditMatching?: (questionId: string) => void;
  /** Optional cleanup handler for any legacy page-level floating images */
  onDeletePageImage?: (id: string) => void;
  /** When true, highlights correct MCQ/TF options and displays model answers directly on the exam sheet */
  showInlineKey?: boolean;
}

function resolveInlineAnswerBoxText(q: ExamQuestion): string | null {
  const ans = q.answer;
  if (!ans) return null;
  if (q.optionStyle !== 'none') {
    const note = (ans.answerNote ?? '').trim();
    return note || null;
  }
  const blanks = (ans.blankAnswers ?? []).map((b) => b.trim()).filter(Boolean);
  const desc = (ans.answerText ?? '').trim();
  const note = (ans.answerNote ?? '').trim();
  const isBlanks = ans.kind === 'blanks' || (ans.kind !== 'descriptive' && blanks.length > 0);
  if (isBlanks && blanks.length > 0) {
    const joined =
      blanks.length === 1
        ? blanks[0]
        : blanks.map((b, i) => `(${toPersianDigits(i + 1)}) ${b}`).join('   |   ');
    return note ? `${joined}\nتوضیح: ${note}` : joined;
  }
  if (desc && note) return `${desc}\nتوضیح: ${note}`;
  return desc || note || null;
}

const MixedText: React.FC<{ text: string }> = ({ text }) => {
  const segments = splitMixedSegments(text);
  return (
    <>
      {segments.map((seg, i) =>
        seg.isEnglish ? (
          <bdi key={i} dir="ltr" className="font-courier text-[10pt] font-semibold inline-block px-0.5">
            {seg.text}
          </bdi>
        ) : (
          <span key={i}>{toPersianDigits(seg.text)}</span>
        )
      )}
    </>
  );
};

const InlineBorderedTableView: React.FC<{
  spec: InlineTableSpec;
  useEnglishDigits?: boolean;
  onClickTable?: () => void;
}> = ({ spec, useEnglishDigits = false, onClickTable }) => {
  const w = spec.widthPercent === 75 || spec.widthPercent === 50 ? spec.widthPercent : 100;
  const isLtrTable = spec.direction === 'ltr';
  const hasOuter = spec.outerBorder !== false;
  const hasInner = spec.innerBorder !== false;
  const marginStyle =
    w >= 100
      ? '4px 0'
      : spec.align === 'center'
        ? '4px auto'
        : spec.align === 'left'
          ? '4px auto 4px 0'
          : '4px 0 4px auto';
  const rowCount = spec.cells.length;
  return (
    <table
      dir={isLtrTable ? 'ltr' : 'rtl'}
      onClick={(e) => {
        if (!onClickTable) return;
        e.stopPropagation();
        onClickTable();
      }}
      title={onClickTable ? 'برای ویرایش این جدول و سلول‌های آن کلیک کنید' : undefined}
      className={`border-collapse my-1 ${
        onClickTable ? 'cursor-pointer hover:ring-2 hover:ring-emerald-500/70 transition-shadow' : ''
      }`}
      style={{
        width: `${w}%`,
        margin: marginStyle,
        border: 'none',
        tableLayout: 'fixed',
      }}
    >
      <tbody>
        {(
          !spec.headerRow && spec.cells.length > 1 && isDummyHeaderRow(spec.cells[0])
            ? spec.cells.slice(1)
            : spec.cells
        ).map((row, rIdx, effRows) => {
          const isHdr = Boolean(spec.headerRow && rIdx === 0);
          const effRowCount = effRows.length;
          const colCount = row.length;
          return (
            <tr key={rIdx} style={{ backgroundColor: isHdr ? '#f2f2f2' : '#ffffff' }}>
              {row.map((cell, cIdx) => {
                const trimmed = (cell || '').trim();
                const textOnly = stripInlineCellImages(trimmed);
                const explicitCa =
                  spec.cellAlign === 'right' || spec.cellAlign === 'center' || spec.cellAlign === 'left'
                    ? spec.cellAlign
                    : null;
                const cellAlign = explicitCa || (isLtrTable && !isHdr ? 'left' : 'center');
                const cellIsEn =
                  isLtrTable || (textOnly ? isPrimarilyEnglish(textOnly) && !hasMathFormula(textOnly) : false);
                const useEnDigits = isLtrTable || cellIsEn || useEnglishDigits || cellAlign === 'left';
                const cellText = useEnDigits ? normalizeDigitsForSearch(trimmed) : trimmed;
                const bTop = rIdx === 0 ? (hasOuter ? '1px solid #000' : 'none') : hasInner ? '1px solid #000' : 'none';
                const bBottom = rIdx === effRowCount - 1 ? (hasOuter ? '1px solid #000' : 'none') : hasInner ? '1px solid #000' : 'none';
                const bStart = cIdx === 0 ? (hasOuter ? '1px solid #000' : 'none') : hasInner ? '1px solid #000' : 'none';
                const bEnd = cIdx === colCount - 1 ? (hasOuter ? '1px solid #000' : 'none') : hasInner ? '1px solid #000' : 'none';
                const bRight = isLtrTable ? bEnd : bStart;
                const bLeft = isLtrTable ? bStart : bEnd;
                return (
                  <td
                    key={cIdx}
                    dir={cellIsEn ? 'ltr' : 'rtl'}
                    style={{
                      borderTop: bTop,
                      borderBottom: bBottom,
                      borderRight: bRight,
                      borderLeft: bLeft,
                      padding: '3px 6px',
                      textAlign: cellAlign,
                      verticalAlign: 'middle',
                      minHeight: '24px',
                      height: '24px',
                      fontFamily: cellIsEn ? 'var(--exam-en-font, "Courier New", monospace)' : undefined,
                    }}
                    className={isHdr ? 'font-bold' : 'font-normal'}
                  >
                    {cellText ? (
                      <RichTextLineOnly
                        text={cellText}
                        defaultBold={isHdr && !hasExplicitBoldMarkup(cellText)}
                        forceEnglish={cellIsEn}
                        useEnglishDigits={useEnDigits}
                      />
                    ) : (
                      '\u00A0'
                    )}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

const RichTextLineOnly: React.FC<{
  text: string;
  defaultBold?: boolean;
  forceEnglish?: boolean;
  useEnglishDigits?: boolean;
  onClickMath?: (mathIdxInText: number, latex: string, display: boolean) => void;
}> = ({ text, defaultBold = false, forceEnglish = false, useEnglishDigits = false, onClickMath }) => {
  const tokens = parseRichTextLine(autoWrapBareLatex(text), { defaultBold, forceEnglish });
  if (tokens.length === 0) return <>{'\u00A0'}</>;
  let mathCounter = 0;
  return (
    <>
      {tokens.map((tok, i) => {
        if (tok.type === 'image') {
          return (
            <img
              key={i}
              src={tok.dataUrl}
              alt="تصویر جدول"
              style={{ width: `${tok.width}px`, maxWidth: '100%', height: 'auto' }}
              className="inline-block align-middle rounded my-0.5 mx-0.5 border-0 shadow-none"
            />
          );
        }

        if (tok.type === 'math') {
          const myMathIdx = mathCounter++;
          const html = renderKaTeXHtml(tok.latex, tok.display);
          const interactiveCls = onClickMath
            ? 'cursor-pointer hover:bg-sky-100/80 hover:ring-1 hover:ring-sky-400 rounded px-0.5 transition-colors print:bg-transparent print:ring-0'
            : '';
          const clickHandlers = onClickMath
            ? {
                onClick: (e: React.MouseEvent) => {
                  e.stopPropagation();
                  onClickMath(myMathIdx, tok.latex, tok.display);
                },
                title: 'کلیک برای ویرایش فرمول در استودیو فرمول',
              }
            : {};
          if (tok.display) {
            return (
              <div
                key={i}
                dir="ltr"
                className={`exam-math-block ${interactiveCls}`}
                {...clickHandlers}
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          }
          return (
            <span
              key={i}
              dir="ltr"
              className={`exam-math-inline ${interactiveCls}`}
              {...clickHandlers}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        const cls = `${tok.bold ? 'font-bold' : 'font-normal'} ${
          tok.underline ? 'underline underline-offset-4' : ''
        }`.trim();

        if (tok.isEnglish) {
          return (
            <bdi
              key={i}
              dir="ltr"
              className={`font-courier text-[10pt] inline-block px-0.5 whitespace-pre-wrap ${cls}`}
            >
              {tok.text}
            </bdi>
          );
        }

        return (
          <span key={i} className={`whitespace-pre-wrap ${cls}`}>
            {formatExamDigits(tok.text, useEnglishDigits)}
          </span>
        );
      })}
    </>
  );
};

const RichText: React.FC<{
  text: string;
  defaultBold?: boolean;
  forceEnglish?: boolean;
  useEnglishDigits?: boolean;
  onClickInlineTable?: (tableIdxInText: number, spec: InlineTableSpec) => void;
  onClickMath?: (mathIdxInText: number, latex: string, display: boolean) => void;
}> = ({
  text,
  defaultBold = false,
  forceEnglish = false,
  useEnglishDigits = false,
  onClickInlineTable,
  onClickMath,
}) => {
  if (!text || !text.includes('[[TABLE')) {
    return (
      <RichTextLineOnly
        text={text}
        defaultBold={defaultBold}
        forceEnglish={forceEnglish}
        useEnglishDigits={useEnglishDigits}
        onClickMath={onClickMath}
      />
    );
  }
  const parts = splitTextWithInlineTables(text);
  let tblCounter = 0;
  let mathRunningIdx = 0;
  return (
    <>
      {parts.map((part, idx) => {
        if (part.type === 'table' && part.spec) {
          const myIdx = tblCounter++;
          const mySpec = part.spec;
          return (
            <InlineBorderedTableView
              key={idx}
              spec={mySpec}
              useEnglishDigits={useEnglishDigits}
              onClickTable={
                onClickInlineTable ? () => onClickInlineTable(myIdx, mySpec) : undefined
              }
            />
          );
        }
        if (!part.text) return null;
        const partMathBase = mathRunningIdx;
        mathRunningIdx += extractFormulasInText(part.text).length;
        return (
          <RichTextLineOnly
            key={idx}
            text={part.text}
            defaultBold={defaultBold}
            forceEnglish={forceEnglish}
            useEnglishDigits={useEnglishDigits}
            onClickMath={
              onClickMath
                ? (localIdx, lx, disp) => onClickMath(partMathBase + localIdx, lx, disp)
                : undefined
            }
          />
        );
      })}
    </>
  );
};

const InlineEditableQuestionTable: React.FC<{
  questionId: string;
  table: QuestionTable;
  onUpdateCell?: (
    questionId: string,
    tableId: string,
    rowIdx: number,
    colIdx: number,
    value: string
  ) => void;
  onEditTableModal?: () => void;
}> = ({ questionId, table, onUpdateCell, onEditTableModal }) => {
  const [activeCell, setActiveCell] = useState<{ r: number; c: number } | null>(null);
  const justifyCls =
    table.align === 'right'
      ? 'justify-start'
      : table.align === 'left'
        ? 'justify-end'
        : 'justify-center';
  const widthPct = Math.min(100, Math.max(25, table.widthPercent || 100));
  const isLtr = table.direction === 'ltr';
  const hasOuter = table.outerBorder !== false;
  const hasInner = table.innerBorder !== false;
  const rowCount = table.cells.length;

  return (
    <div
      className={`group/legacytbl relative flex ${justifyCls} my-1.5`}
      onClick={(e) => {
        if (onUpdateCell || onEditTableModal) e.stopPropagation();
      }}
    >
      {onEditTableModal && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEditTableModal();
          }}
          className="no-print absolute -top-2.5 right-1 z-10 opacity-0 group-hover/legacytbl:opacity-100 focus:opacity-100 transition-opacity px-1.5 py-0.5 rounded bg-sky-700 hover:bg-sky-800 text-white text-[9.5px] font-bold shadow cursor-pointer"
          title="ویرایش ساختار و متن جدول در جدول‌ساز"
        >
          ویرایش در جدول‌ساز
        </button>
      )}
      <table
        dir={isLtr ? 'ltr' : 'rtl'}
        style={{ width: `${widthPct}%`, border: 'none' }}
        className="border-collapse text-[12.5px] leading-snug"
      >
        <tbody>
          {(
            !table.headerRow && table.cells.length > 1 && isDummyHeaderRow(table.cells[0])
              ? table.cells.slice(1)
              : table.cells
          ).map((row, rIdx, effRows) => {
            const isHeader = Boolean(table.headerRow && rIdx === 0);
            const effRowCount = effRows.length;
            const colCount = row.length;
            return (
              <tr key={rIdx} className={isHeader ? 'bg-slate-100/80' : ''}>
                {row.map((cell, cIdx) => {
                  const isEditing =
                    Boolean(onUpdateCell) &&
                    activeCell?.r === rIdx &&
                    activeCell?.c === cIdx;
                  const textOnly = stripInlineCellImages(cell);
                  const cellIsEn = isLtr || (isPrimarilyEnglish(textOnly) && !hasMathFormula(textOnly));
                  const bTop = rIdx === 0 ? (hasOuter ? '1px solid #000' : 'none') : hasInner ? '1px solid #000' : 'none';
                  const bBottom = rIdx === effRowCount - 1 ? (hasOuter ? '1px solid #000' : 'none') : hasInner ? '1px solid #000' : 'none';
                  const bStart = cIdx === 0 ? (hasOuter ? '1px solid #000' : 'none') : hasInner ? '1px solid #000' : 'none';
                  const bEnd = cIdx === colCount - 1 ? (hasOuter ? '1px solid #000' : 'none') : hasInner ? '1px solid #000' : 'none';
                  const bRight = isLtr ? bEnd : bStart;
                  const bLeft = isLtr ? bStart : bEnd;

                  const qTblAlign =
                    table.cellAlign === 'right'
                      ? 'text-right'
                      : table.cellAlign === 'left'
                        ? 'text-left'
                        : 'text-center';

                  return (
                    <td
                      key={cIdx}
                      onClick={(e) => {
                        if (!onUpdateCell) return;
                        e.stopPropagation();
                        setActiveCell({ r: rIdx, c: cIdx });
                      }}
                      title={onUpdateCell ? 'برای ویرایش متن سلول کلیک کنید' : undefined}
                      style={{
                        borderTop: bTop,
                        borderBottom: bBottom,
                        borderRight: bRight,
                        borderLeft: bLeft,
                      }}
                      className={`px-2 py-1 ${qTblAlign} align-middle min-w-[28px] ${
                        isHeader ? 'font-bold' : ''
                      } ${onUpdateCell ? 'cursor-text hover:bg-sky-50/70' : ''}`}
                    >
                      {isEditing && onUpdateCell ? (
                        <input
                          type="text"
                          autoFocus
                          dir="auto"
                          value={cell}
                          onChange={(e) =>
                            onUpdateCell(questionId, table.id, rIdx, cIdx, e.target.value)
                          }
                          onBlur={() => setActiveCell(null)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setActiveCell(null);
                            } else if (e.key === 'Enter') {
                              e.preventDefault();
                              const nextR = rIdx + 1;
                              if (nextR < table.cells.length) {
                                setActiveCell({ r: nextR, c: cIdx });
                              } else {
                                setActiveCell(null);
                              }
                            } else if (e.key === 'Tab') {
                              e.preventDefault();
                              const totalCols = row.length;
                              if (e.shiftKey) {
                                if (cIdx > 0) setActiveCell({ r: rIdx, c: cIdx - 1 });
                                else if (rIdx > 0)
                                  setActiveCell({ r: rIdx - 1, c: totalCols - 1 });
                                else setActiveCell(null);
                              } else {
                                if (cIdx + 1 < totalCols) setActiveCell({ r: rIdx, c: cIdx + 1 });
                                else if (rIdx + 1 < table.cells.length)
                                  setActiveCell({ r: rIdx + 1, c: 0 });
                                else setActiveCell(null);
                              }
                            }
                          }}
                          style={{ fontFamily: "'Vazirmatn', sans-serif" }}
                          className="no-print w-full min-w-[40px] text-center text-[11px] bg-white border border-sky-500 rounded px-1 py-0.5 text-slate-900 focus:outline-none"
                        />
                      ) : cell.trim() ? (
                        <div
                          dir={cellIsEn ? 'ltr' : 'rtl'}
                          className={`whitespace-pre-wrap ${
                            cellIsEn ? 'font-courier text-[12px]' : 'font-bmitra'
                          }`}
                        >
                          <RichText
                            text={cell}
                            defaultBold={isHeader && !hasExplicitBoldMarkup(cell)}
                            forceEnglish={cellIsEn}
                          />
                        </div>
                      ) : (
                        <span className="inline-block min-h-[16px] text-slate-300 no-print text-[10px]">
                          &nbsp;
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

const MatchingBlockView: React.FC<{
  matching?: MatchingBlock | null;
  useEnglishDigits?: boolean;
  onEdit?: () => void;
}> = ({ matching, useEnglishDigits = false, onEdit }) => {
  if (!matching || !matching.enabled) return null;
  const rightItems = matching.rightItems || [];
  const leftItems = matching.leftItems || [];
  const rows = Math.max(rightItems.length, leftItems.length);
  if (rows === 0) return null;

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

  const tableWidthStyle = widthPercent === 0 ? 'auto' : `${widthPercent}%`;
  const tableMarginStyle =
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
  const outerBdr = hasOuter ? '1.5px solid #000' : 'none';
  const cellBdr = hasInner ? '1px solid #000' : 'none';
  const padStyle = hasInner ? '4px 7px' : '2.5px 6px';

  return (
    <div className="my-1.5 overflow-x-auto">
      <table
        dir={dir}
        onClick={(e) => {
          if (!onEdit) return;
          e.stopPropagation();
          onEdit();
        }}
        title={onEdit ? 'برای ویرایش یا حذف جدول وصل‌کردنی کلیک کنید' : undefined}
        style={{
          width: tableWidthStyle,
          minWidth: widthPercent === 0 ? '280px' : undefined,
          maxWidth: '100%',
          margin: tableMarginStyle,
          borderCollapse: 'collapse',
          border: outerBdr,
        }}
        className={`text-[13px] ${
          onEdit
            ? 'cursor-pointer rounded hover:ring-2 hover:ring-teal-500/70 transition-shadow'
            : ''
        }`}
      >
        <tbody>
          {showTitles && (rTitle || lTitle) && (
            <tr className={hasInner ? 'bg-slate-50/90' : ''}>
              <th
                colSpan={2}
                style={{
                  border: cellBdr,
                  borderBottom: hasInner ? '1px solid #000' : '1px solid #64748b',
                  padding: '4px 7px',
                  textAlign: hasInner ? 'center' : isLtr ? 'left' : 'right',
                  fontWeight: 700,
                }}
              >
                {rTitle ? formatExamDigits(rTitle, useEnglishDigits || isLtr) : ''}
              </th>
              <th
                style={{
                  width: widthPercent === 0 ? '48px' : '14%',
                  minWidth: '40px',
                  border: cellBdr,
                }}
              />
              <th
                colSpan={2}
                style={{
                  border: cellBdr,
                  borderBottom: hasInner ? '1px solid #000' : '1px solid #64748b',
                  padding: '4px 7px',
                  textAlign: hasInner ? 'center' : isLtr ? 'left' : 'right',
                  fontWeight: 700,
                }}
              >
                {lTitle ? formatExamDigits(lTitle, useEnglishDigits || isLtr) : ''}
              </th>
            </tr>
          )}
          {Array.from({ length: rows }, (_, i) => {
            const rText = rightItems[i];
            const lText = leftItems[i];
            return (
              <tr key={i}>
                <td
                  style={{
                    border: cellBdr,
                    padding: padStyle,
                    verticalAlign: 'middle',
                    textAlign: isLtr ? 'left' : 'right',
                  }}
                >
                  {rText !== undefined && (
                    <div
                      dir={isLtr ? 'ltr' : 'rtl'}
                      className={`inline-flex items-baseline gap-1.5 ${
                        isLtr ? 'font-courier text-[12px] font-semibold text-left' : 'text-right'
                      }`}
                    >
                      {formatMatchingLabel(matching.rightStyle, i) ? (
                        <span className="font-bold shrink-0">
                          {formatExamDigits(
                            formatMatchingLabel(matching.rightStyle, i),
                            useEnglishDigits || isLtr
                          )}
                        </span>
                      ) : null}
                      <span className="whitespace-pre-wrap">
                        <RichText
                          text={rText}
                          defaultBold={false}
                          forceEnglish={isLtr}
                          useEnglishDigits={useEnglishDigits || isLtr}
                        />
                      </span>
                    </div>
                  )}
                </td>
                <td
                  style={{
                    width: '18px',
                    border: cellBdr,
                    padding: '2px',
                    textAlign: 'center',
                    verticalAlign: 'middle',
                    fontSize: '11.5px',
                    lineHeight: 1,
                    color: '#000',
                  }}
                >
                  {rText !== undefined ? '●' : ''}
                </td>
                <td
                  style={{
                    width: widthPercent === 0 ? '48px' : '14%',
                    minWidth: '40px',
                    border: cellBdr,
                  }}
                />
                <td
                  style={{
                    width: '18px',
                    border: cellBdr,
                    padding: '2px',
                    textAlign: 'center',
                    verticalAlign: 'middle',
                    fontSize: '11.5px',
                    lineHeight: 1,
                    color: '#000',
                  }}
                >
                  {lText !== undefined ? '●' : ''}
                </td>
                <td
                  style={{
                    border: cellBdr,
                    padding: padStyle,
                    verticalAlign: 'middle',
                    textAlign: isLtr ? 'left' : 'right',
                  }}
                >
                  {lText !== undefined && (
                    <div
                      dir={isLtr ? 'ltr' : 'rtl'}
                      className={`inline-flex items-baseline gap-1.5 ${
                        isLtr ? 'font-courier text-[12px] font-semibold text-left' : 'text-right'
                      }`}
                    >
                      {formatMatchingLabel(matching.leftStyle, i) ? (
                        <span className="font-bold shrink-0">
                          {formatExamDigits(
                            formatMatchingLabel(matching.leftStyle, i),
                            useEnglishDigits || isLtr
                          )}
                        </span>
                      ) : null}
                      <span className="whitespace-pre-wrap">
                        <RichText
                          text={lText}
                          defaultBold={false}
                          forceEnglish={isLtr}
                          useEnglishDigits={useEnglishDigits || isLtr}
                        />
                      </span>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

interface SchoolHeaderTableProps {
  header: ExamHeaderConfig;
  pageNumberLabel: string;
  totalPagesLabel: string;
  sheetTitleOverride?: string;
  questionCount?: number;
  totalScoreLabel?: string;
}

function wrapLtrLrmText(text: string): string {
  return `\u200E${text.replace(/([/\-–])/g, '\u200E$1\u200E')}\u200E`;
}

const SafeDateText: React.FC<{ value: string }> = ({ value }) => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return (
    <bdi dir="ltr" className="inline-block" style={{ direction: 'ltr', unicodeBidi: 'isolate' }}>
      {wrapLtrLrmText(toPersianDigits(trimmed))}
    </bdi>
  );
};

const SafeTitleWithYear: React.FC<{ text: string }> = ({ text }) => {
  const faText = toPersianDigits(text);
  const parts = faText.split(/([۰-۹]{4}\s*[-–]\s*[۰-۹]{4})/g);
  if (parts.length <= 1) return <>{faText}</>;
  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (/^[۰-۹]{4}\s*[-–]\s*[۰-۹]{4}$/.test(part)) {
          const compact = part.replace(/\s*([-–])\s*/, '$1');
          return (
            <bdi
              key={idx}
              dir="ltr"
              className="inline-block"
              style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
            >
              {wrapLtrLrmText(compact)}
            </bdi>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
};

function renderSafeDateHtml(rawDate: string): string {
  const trimmed = toPersianDigits(rawDate).trim();
  if (!trimmed) return '';
  const safe = escapeHtml(trimmed);
  const protectedText = `&#8206;${safe.replace(/([/\-–])/g, '&#8206;$1&#8206;')}&#8206;`;
  return `<bdi dir="ltr" style="display:inline-block;direction:ltr;unicode-bidi:isolate;">${protectedText}</bdi>`;
}

function renderSafeExamTitleHtml(rawTitle: string): string {
  const safe = escapeHtml(toPersianDigits(rawTitle));
  return safe.replace(/([۰-۹]{4})\s*([-–])\s*([۰-۹]{4})/g, (_m, y1, dash, y2) => {
    return `<bdi dir="ltr" style="display:inline-block;direction:ltr;unicode-bidi:isolate;">&#8206;${y1}&#8206;${dash}&#8206;${y2}&#8206;</bdi>`;
  });
}

export const SchoolHeaderTable: React.FC<SchoolHeaderTableProps> = ({
  header,
  pageNumberLabel,
  totalPagesLabel,
  sheetTitleOverride,
  questionCount,
  totalScoreLabel,
}) => {
  if (isModernSheetTemplate(header.headerTemplate)) {
    const m = getModernHeaderMeta(
      header,
      pageNumberLabel,
      totalPagesLabel,
      questionCount,
      totalScoreLabel
    );
    const tpl = header.headerTemplate;
    const titleDisplay = sheetTitleOverride ? sheetTitleOverride : m.examTitle;

    const metaGrid3 = (
      <div className="grid grid-cols-3 gap-x-3 gap-y-1 text-[12px] leading-relaxed">
        <div>
          <span className="font-bold">درس: </span>
          <MixedText text={m.courseName || '—'} />
        </div>
        <div>
          <span className="font-bold">مدرس: </span>
          {toPersianDigits(m.teacherName || '—')}
        </div>
        <div>
          <span className="font-bold">تاریخ: </span>
          {m.examDate ? <SafeDateText value={m.examDate} /> : '—'}
        </div>
        <div>
          <span className="font-bold">مدت: </span>
          {toPersianDigits(m.duration || '—')}
        </div>
        <div>
          <span className="font-bold">شروع: </span>
          {toPersianDigits(m.startTime || '—')}
        </div>
        <div>
          <span className="font-bold">سال تحصیلی: </span>
          <SafeDateText value={m.academicYear} />
        </div>
        <div>
          <span className="font-bold">تعداد سؤال: </span>
          {m.questionCount}
        </div>
        <div>
          <span className="font-bold">نمره کل: </span>
          {m.totalScore}
        </div>
        <div>
          <span className="font-bold">تعداد صفحات: </span>
          {m.totalPages}
        </div>
      </div>
    );

    const studentRow = (
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <span>
          <strong className="font-bold">نام و نام خانوادگی:</strong> ..........................
        </span>
        <span>
          <strong className="font-bold">کد دانش‌آموز / دانشجو:</strong> ................
        </span>
        <span>
          <strong className="font-bold">کلاس / گروه:</strong>{' '}
          {m.gradeClass ? toPersianDigits(m.gradeClass) : '..............'}
        </span>
      </div>
    );

    if (tpl === 'formal_double_frame') {
      return (
        <div className="w-full bg-white text-black font-bmitra">
          <div className="text-center px-3 pt-2.5 pb-2">
            <div className="text-[11.5px] font-bold text-slate-700">به نام خدا</div>
            {m.schoolName && (
              <div className="text-[13px] font-bold mt-0.5">{toPersianDigits(m.schoolName)}</div>
            )}
            <div className="text-[17px] font-extrabold mt-0.5">
              <SafeTitleWithYear text={titleDisplay} />
            </div>
          </div>
          <div className="border-t border-black px-3 py-1.5">{metaGrid3}</div>
          <div className="border-t border-black px-3 py-1.5">{studentRow}</div>
          {m.instruction && (
            <div className="border-t border-black px-3 py-1 text-center text-[11.5px] font-semibold text-slate-700">
              {toPersianDigits(m.instruction)}
            </div>
          )}
        </div>
      );
    }

    if (tpl === 'classic_circle_num') {
      return (
        <div className="w-full border-[1.5px] border-black bg-white text-black font-bmitra mb-3">
          <div className="text-center px-3 pt-2.5 pb-2">
            <div className="text-[11.5px] font-bold text-slate-700">به نام خدا</div>
            {m.schoolName && (
              <div className="text-[13px] font-bold mt-0.5">{toPersianDigits(m.schoolName)}</div>
            )}
            <div className="text-[17px] font-extrabold mt-0.5">
              <SafeTitleWithYear text={titleDisplay} />
            </div>
          </div>
          <div className="border-t border-black px-3 py-1.5">{metaGrid3}</div>
          <div className="border-t border-black px-3 py-1.5">{studentRow}</div>
          {m.instruction && (
            <div className="border-t border-black px-3 py-1 text-center text-[11.5px] font-semibold text-slate-700">
              {toPersianDigits(m.instruction)}
            </div>
          )}
        </div>
      );
    }

    if (tpl === 'modern_rounded_card') {
      return (
        <div className="w-full border-[1.5px] border-slate-900 rounded-[14px] overflow-hidden bg-white text-black font-bmitra mb-3">
          <div className="text-center px-4 pt-2.5 pb-2">
            <div className="text-[11.5px] font-bold text-slate-600">به نام خدا</div>
            {m.schoolName && (
              <div className="text-[13px] font-bold mt-0.5">{toPersianDigits(m.schoolName)}</div>
            )}
            <div className="text-[17px] font-extrabold mt-0.5">
              <SafeTitleWithYear text={titleDisplay} />
            </div>
          </div>
          <div className="bg-slate-100 border-y border-slate-300 px-4 py-2">{metaGrid3}</div>
          <div className="px-4 py-1.5 border-b border-slate-200">{studentRow}</div>
          {m.instruction && (
            <div className="px-4 py-1 text-center text-[11.5px] font-semibold text-slate-600 bg-slate-50/70">
              {toPersianDigits(m.instruction)}
            </div>
          )}
        </div>
      );
    }

    if (tpl === 'academic_double_rule') {
      return (
        <div
          className="w-full bg-white text-black font-bmitra mb-3 pt-2"
          style={{ borderTop: '3px double #000', borderBottom: '2px solid #000' }}
        >
          <div className="text-center pb-2">
            <div className="text-[11.5px] font-bold text-slate-700">به نام خدا</div>
            {m.schoolName && (
              <div className="text-[13px] font-bold mt-0.5">{toPersianDigits(m.schoolName)}</div>
            )}
            <div className="text-[17px] font-extrabold mt-0.5">
              <SafeTitleWithYear text={titleDisplay} />
            </div>
          </div>
          <div className="grid grid-cols-4 gap-x-2 gap-y-1 text-[11.5px] border-y border-slate-400 py-1.5 px-1">
            <span>
              <strong>درس:</strong> <MixedText text={m.courseName || '—'} />
            </span>
            <span>
              <strong>مدرس:</strong> {toPersianDigits(m.teacherName || '—')}
            </span>
            <span>
              <strong>تاریخ:</strong> {m.examDate ? <SafeDateText value={m.examDate} /> : '—'}
            </span>
            <span>
              <strong>مدت:</strong> {toPersianDigits(m.duration || '—')}
            </span>
            <span>
              <strong>شروع:</strong> {toPersianDigits(m.startTime || '—')}
            </span>
            <span>
              <strong>سال:</strong> <SafeDateText value={m.academicYear} />
            </span>
            <span>
              <strong>تعداد سؤال:</strong> {m.questionCount}
            </span>
            <span>
              <strong>نمره کل:</strong> {m.totalScore}
            </span>
          </div>
          <div className="py-1.5 px-1 border-b border-slate-300">{studentRow}</div>
          {m.instruction && (
            <div className="py-1 text-center text-[11.5px] font-semibold text-slate-700">
              {toPersianDigits(m.instruction)}
            </div>
          )}
        </div>
      );
    }

    if (tpl === 'formal_side_student') {
      return (
        <div className="w-full border-[1.5px] border-black bg-white text-black font-bmitra">
          <div className="grid grid-cols-[68%_32%]">
            <div className="border-l-[1.5px] border-black flex flex-col justify-between">
              <div className="text-center px-3 pt-2 pb-1.5">
                <div className="text-[11.5px] font-bold text-slate-700">به نام خدا</div>
                {m.schoolName && (
                  <div className="text-[13px] font-bold mt-0.5">{toPersianDigits(m.schoolName)}</div>
                )}
                <div className="text-[17px] font-extrabold mt-0.5">
                  <SafeTitleWithYear text={titleDisplay} />
                </div>
              </div>
              <div className="border-t border-black px-2.5 py-1.5">{metaGrid3}</div>
            </div>
            <div className="p-2.5 bg-slate-50/70 text-[11.5px] flex flex-col justify-between gap-1.5">
              <div className="font-extrabold text-center border-b border-slate-300 pb-1">
                مشخصات دانش‌آموز / داوطلب
              </div>
              <div>
                <strong>نام و نام خانوادگی:</strong>
                <div className="border-b border-dotted border-slate-500 h-3.5" />
              </div>
              <div>
                <strong>کد دانش‌آموزی:</strong>
                <div className="border-b border-dotted border-slate-500 h-3.5" />
              </div>
              <div>
                <strong>کلاس / گروه:</strong>{' '}
                {m.gradeClass ? (
                  toPersianDigits(m.gradeClass)
                ) : (
                  <div className="border-b border-dotted border-slate-500 h-3.5" />
                )}
              </div>
              <div>
                <strong>امضاء:</strong>
              </div>
            </div>
          </div>
          {m.instruction && (
            <div className="border-t border-black px-3 py-1 text-center text-[11.5px] font-semibold text-slate-700">
              {toPersianDigits(m.instruction)}
            </div>
          )}
        </div>
      );
    }

    if (tpl === 'minimal_dashed_box') {
      return (
        <div className="w-full bg-white text-black font-bmitra mb-3">
          <div className="flex items-end justify-between border-b-[2.5px] border-black pb-1.5 mb-2">
            <div className="text-right">
              <div className="text-[11.5px] font-bold text-slate-600">به نام خدا</div>
              {m.schoolName && (
                <div className="text-[13px] font-bold mt-0.5">{toPersianDigits(m.schoolName)}</div>
              )}
              <div className="text-[17px] font-extrabold mt-0.5">
                <SafeTitleWithYear text={titleDisplay} />
              </div>
            </div>
            <div className="text-[11.5px] font-bold text-slate-600">
              صفحه {m.pageNumber} از {m.totalPages}
            </div>
          </div>
          <div className="pb-2">{metaGrid3}</div>
          <div className="border border-dashed border-slate-700 rounded-[10px] px-3 py-2 mb-1.5">
            {studentRow}
          </div>
          {m.instruction && (
            <div className="text-[11.5px] font-semibold text-slate-600">
              {toPersianDigits(m.instruction)}
            </div>
          )}
        </div>
      );
    }

    // timeline_modern
    return (
      <div className="relative pb-3 mb-2.5 border-b border-slate-300 text-black font-bmitra">
        <div className="absolute -right-[25px] top-1.5 w-3 h-3 rounded-full bg-slate-900" />
        <div className="text-right">
          <div className="text-[11.5px] font-bold text-slate-600">به نام خدا</div>
          {m.schoolName && (
            <div className="text-[13px] font-bold mt-0.5">{toPersianDigits(m.schoolName)}</div>
          )}
          <div className="text-[17px] font-extrabold mt-0.5">
            <SafeTitleWithYear text={titleDisplay} />
          </div>
        </div>
        <div className="mt-2 bg-slate-50 rounded-lg px-3 py-1.5">{metaGrid3}</div>
        <div className="mt-1.5 px-0.5">{studentRow}</div>
        {m.instruction && (
          <div className="mt-1 text-[11.5px] font-semibold text-slate-600">
            {toPersianDigits(m.instruction)}
          </div>
        )}
      </div>
    );
  }

  if (header.headerTemplate === 'logo_exam') {
    const brandTitle = (header.logoBrandTitle || header.schoolAndShift || 'نام مدرسه / آموزشگاه').trim();
    const brandSub = (header.logoBrandSubtitle || header.districtOffice || '').trim();
    const badgeText = (header.examBadgeText || header.examTitleAndYear || 'امتحان شماره ۱').trim();
    const sheetSubtitle = (sheetTitleOverride || 'برگه سوالات امتحانی').trim();
    const noticeText =
      header.headerNoticeText !== undefined ? header.headerNoticeText : DEFAULT_HEADER_NOTICE_TEXT;
    const fieldLabel = (header.fieldOfStudy || '').trim();
    const gradeLabel = (header.gradeLevel || '').trim();
    const classLabel = (header.className || '').trim();
    const cleanGrade = gradeLabel.replace(/^پایه\s*/, '');
    const cleanClass = classLabel.replace(/^کلاس\s*/, '');

    return (
      <div className="w-full border-[1.5px] border-black bg-white text-black font-bmitra">
        {/* Top 3-zone band: Brand+Logo (right) | Basme Taala + Dark Badge + Title (center) | Student ID Box (left) */}
        <div className="grid grid-cols-[33%_34%_33%] items-stretch px-3 pt-2 pb-1.5 gap-2">
          {/* Right zone: Custom Logo + Brand Name + Field */}
          <div className="flex flex-col justify-between text-right">
            <div className="flex items-center gap-2">
              {header.logoDataUrl ? (
                <img
                  src={header.logoDataUrl}
                  alt="لوگو"
                  className="max-h-[54px] max-w-[68px] object-contain shrink-0"
                />
              ) : (
                <div className="w-[46px] h-[46px] rounded-full border-[1.5px] border-black flex items-center justify-center text-[10px] font-bold text-slate-600 shrink-0 text-center leading-tight">
                  محل
                  <br />
                  لوگو
                </div>
              )}
              <div className="min-w-0 leading-tight">
                <div className="text-[15.5px] font-extrabold tracking-tight truncate">
                  {toPersianDigits(brandTitle)}
                </div>
                {brandSub && (
                  <div className="text-[11.5px] font-bold text-slate-700 mt-0.5 truncate">
                    {toPersianDigits(brandSub)}
                  </div>
                )}
              </div>
            </div>
            <div className="text-[12px] font-bold mt-2">
              {fieldLabel ? `رشته: ${toPersianDigits(fieldLabel)}` : 'رشته:'}
            </div>
          </div>

          {/* Center zone: باسمه تعالی + Dark Badge + Sheet Subtitle + Total Pages */}
          <div className="flex flex-col items-center justify-between text-center">
            <div className="text-[11.5px] font-bold">باسمه تعالی</div>
            <div className="my-1 space-y-1">
              <div className="inline-block bg-black text-white px-4 py-0.5 text-[14.5px] font-extrabold leading-snug">
                <SafeTitleWithYear text={badgeText} />
              </div>
              <div className="text-[15px] font-extrabold leading-snug">
                {toPersianDigits(sheetSubtitle)}
              </div>
            </div>
            <div className="text-[11.5px] font-bold">
              تعداد صفحه: {toPersianDigits(totalPagesLabel)}
            </div>
          </div>

          {/* Left zone: شماره داوطلب box + شماره صندلی + نام + نام خانوادگی */}
          <div className="flex flex-col justify-between text-right text-[12px] font-bold pr-3">
            <div>
              <div>شماره داوطلب:</div>
              <div className="mt-1 h-[24px] w-full max-w-[165px] border border-black bg-white" />
            </div>
            <div className="space-y-0.5 mt-1.5 leading-snug">
              <div>{toPersianDigits(header.seatLabel || 'شماره صندلی')}:</div>
              <div>نام:</div>
              <div>نام خانوادگی:</div>
            </div>
          </div>
        </div>

        {/* Row 2: 4-column info strip */}
        <table className="w-full border-collapse border-t border-black text-[12.5px] font-bold">
          <colgroup>
            <col style={{ width: '24%' }} />
            <col style={{ width: '28%' }} />
            <col style={{ width: '24%' }} />
            <col style={{ width: '24%' }} />
          </colgroup>
          <tbody>
            <tr>
              <td className="border-l border-black px-2.5 py-1 text-right whitespace-nowrap">
                تاریخ آزمون: {header.examDate && <SafeDateText value={header.examDate} />}
              </td>
              <td className="border-l border-black px-2.5 py-1 text-center">
                <MixedText text={header.courseName || ''} />
              </td>
              <td className="border-l border-black px-2.5 py-1 text-center whitespace-nowrap">
                {cleanGrade || cleanClass
                  ? [
                      cleanGrade ? `پایه ${toPersianDigits(cleanGrade)}` : '',
                      cleanClass ? `کلاس ${toPersianDigits(cleanClass)}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : 'پایه:'}
              </td>
              <td className="px-2.5 py-1 text-right whitespace-nowrap">
                ساعت شروع: {toPersianDigits(header.startTime || '')}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Row 3: Centered guidance notice bar */}
        {noticeText.trim() && (
          <div className="border-t border-black px-3 py-1 text-center text-[11px] font-semibold leading-snug">
            {toPersianDigits(noticeText)}
          </div>
        )}
      </div>
    );
  }

  if (header.headerTemplate === 'highschool') {
    const shiftVal = header.examShift !== undefined ? header.examShift : 'صبح / عصر';
    const ansVal = header.answerSheetText !== undefined ? header.answerSheetText : 'دارد / ندارد';
    const stampLabel = header.stampText?.trim() || 'مهر دبیرستان';
    const seatLabel = header.seatLabel?.trim() || 'شماره صندلی';
    const gradingDate = (header.gradingDate ?? '').trim();

    return (
      <div className="w-full border border-black bg-white text-[13px] leading-snug font-bold font-bmitra">
        {/* Top band: Seat Box (25% right) + Ministry/School Title (50% exact center) + Stamp Box (25% left) */}
        <div className="grid grid-cols-[25%_50%_25%] items-center px-3 pt-2 pb-1.5">
          <div className="flex flex-col items-center">
            <div className="text-center">{toPersianDigits(seatLabel)}</div>
            <div className="mt-1 h-[42px] w-[112px] max-w-full border border-black" />
          </div>

          <div className="text-center space-y-1 leading-snug px-1">
            <div>{toPersianDigits(header.provinceOffice)}</div>
            <div>{toPersianDigits(header.districtOffice)}</div>
            <div>{toPersianDigits(header.schoolAndShift)}</div>
            {header.examTitleAndYear?.trim() && (
              <div className="text-[12.5px]">
                <SafeTitleWithYear text={header.examTitleAndYear} />
              </div>
            )}
          </div>

          <div className="flex items-center justify-center">
            <div className="h-[58px] w-[132px] max-w-full border border-black flex items-center justify-center text-center px-2 whitespace-pre-line">
              {stampLabel}
            </div>
          </div>
        </div>

        {/* Open 4-row Info Grid: symmetric 31% | 38% (exact centered) | 31% (exact aligned last column) */}
        <div className="px-3 pt-1 pb-2 text-[13px]">
          <table className="w-full border-collapse">
            <colgroup>
              <col style={{ width: '31%' }} />
              <col style={{ width: '38%' }} />
              <col style={{ width: '31%' }} />
            </colgroup>
            <tbody>
              <tr>
                <td className="py-0.5 text-right align-top">نام و نام خانوادگی :</td>
                <td className="py-0.5 text-center align-top">
                  نام درس : <MixedText text={header.courseName} />
                </td>
                <td className="py-0.5 text-right align-top" />
              </tr>
              <tr>
                <td className="py-0.5 text-right align-top">
                  <div className="flex flex-wrap items-baseline gap-x-2.5">
                    <span>پایه : {toPersianDigits(header.gradeLevel ?? '')}</span>
                    {header.className?.trim() && (
                      <span>کلاس : {toPersianDigits(header.className.trim())}</span>
                    )}
                    <span>رشته : {toPersianDigits(header.fieldOfStudy ?? '')}</span>
                  </div>
                </td>
                <td className="py-0.5 text-center align-top whitespace-nowrap">
                  تاریخ امتحان : <SafeDateText value={header.examDate} />
                </td>
                <td className="py-0.5 text-right align-top whitespace-nowrap">
                  مدت امتحان : {toPersianDigits(header.duration)}
                </td>
              </tr>
              <tr>
                <td className="py-0.5 text-right align-top">
                  نوبت : {toPersianDigits(shiftVal)}
                </td>
                <td className="py-0.5 text-center align-top whitespace-nowrap">
                  ساعت شروع امتحان : {toPersianDigits(header.startTime)}
                </td>
                <td className="py-0.5 text-right align-top">
                  دبیر درس : {toPersianDigits(header.teacherName)}
                </td>
              </tr>
              <tr>
                <td className="py-0.5 text-right align-top">
                  طراح سوال : {toPersianDigits(header.questionDesigner ?? '')}
                </td>
                <td className="py-0.5 text-center align-top whitespace-nowrap">
                  تعداد صفحه : {toPersianDigits(totalPagesLabel)}
                </td>
                <td className="py-0.5 text-right align-top">
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="whitespace-nowrap">
                      پاسخنامه : {toPersianDigits(ansVal)}
                    </span>
                    <span className="whitespace-nowrap">
                      صفحه : {toPersianDigits(pageNumberLabel)}
                    </span>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Grader Row (double / single / none) */}
        {(() => {
          const gMode = resolveGraderRowMode(header);
          if (gMode === 'none') return null;
          if (gMode === 'single') {
            return (
              <div className="border-t border-black px-3 py-1.5 text-[12.5px] font-bold flex justify-center">
                <div className="w-full max-w-[65%] space-y-1">
                  <div className="grid grid-cols-2 gap-4 text-center">
                    <div>نمره با عدد :</div>
                    <div>نمره با حروف :</div>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-center">
                    <div>نام مصحح :</div>
                    <div className="whitespace-nowrap">
                      تاریخ و امضاء : {gradingDate && <SafeDateText value={gradingDate} />}
                    </div>
                  </div>
                </div>
              </div>
            );
          }
          return (
            <div className="border-t border-black grid grid-cols-2 text-[12.5px] font-bold">
              <div className="border-l border-black px-3 py-1.5 space-y-1">
                <div className="grid grid-cols-2 gap-2">
                  <div>نمره با عدد :</div>
                  <div>نمره با حروف :</div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>مصحح :</div>
                  <div className="whitespace-nowrap">
                    تاریخ و امضاء : {gradingDate && <SafeDateText value={gradingDate} />}
                  </div>
                </div>
              </div>

              <div className="px-3 py-1.5 space-y-1">
                <div className="grid grid-cols-2 gap-2">
                  <div>نمره با عدد :</div>
                  <div>نمره با حروف :</div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>تصحیح دوم :</div>
                  <div className="whitespace-nowrap">
                    تاریخ و امضاء : {gradingDate && <SafeDateText value={gradingDate} />}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    );
  }

  return (
  <table className="w-full border-collapse border border-black text-[11pt] leading-[1.18]">
    <colgroup>
      <col style={{ width: '12%' }} />
      <col style={{ width: '16%' }} />
      <col style={{ width: '18%' }} />
      <col style={{ width: '18%' }} />
      <col style={{ width: '18%' }} />
      <col style={{ width: '18%' }} />
    </colgroup>
    <tbody>
      <tr>
        <td className="border border-black px-2 py-[2.5pt] font-bold text-right whitespace-nowrap">نام :</td>
        <td className="border border-black px-2 py-[2.5pt]" />
        <td colSpan={2} className="border border-black px-2 py-[2.5pt] text-center font-bold">
          {toPersianDigits(header.provinceOffice)}
        </td>
        <td className="border border-black px-2 py-[2.5pt] text-center font-bold">
          {toPersianDigits(header.seatLabel)}
        </td>
        <td
          rowSpan={4}
          className="border border-black px-2 py-[2.5pt] text-center align-middle text-slate-400 font-bold"
        >
          <div className="whitespace-pre-line">{header.stampText}</div>
        </td>
      </tr>
      <tr>
        <td className="border border-black px-2 py-[2.5pt] font-bold text-right whitespace-nowrap">نام خانوادگی:</td>
        <td className="border border-black px-2 py-[2.5pt]" />
        <td colSpan={2} className="border border-black px-2 py-[2.5pt] text-center font-bold">
          {toPersianDigits(header.districtOffice)}
        </td>
        <td rowSpan={2} className="border border-black px-2 py-[2.5pt]" />
      </tr>
      <tr>
        <td className="border border-black px-2 py-[2.5pt] font-bold text-right whitespace-nowrap">پایه و رشته :</td>
        <td className="border border-black px-2 py-[2.5pt] text-center font-bold">
          {toPersianDigits(
            [
              header.gradeLevel?.trim() || '',
              header.className?.trim() ? `کلاس ${header.className.trim().replace(/^کلاس\s*/, '')}` : '',
              header.fieldOfStudy?.trim() || '',
            ]
              .filter(Boolean)
              .join(' - ')
          )}
        </td>
        <td colSpan={2} className="border border-black px-2 py-[2.5pt] text-center font-bold">
          {toPersianDigits(header.schoolAndShift)}
        </td>
      </tr>
      <tr>
        <td className="border border-black px-2 py-[2.5pt] font-bold text-right whitespace-nowrap">نام درس:</td>
        <td className="border border-black px-2 py-[2.5pt] text-center font-bold">
          <MixedText text={header.courseName} />
        </td>
        <td colSpan={2} className="border border-black px-2 py-[2.5pt] text-center font-bold">
          <SafeTitleWithYear text={header.examTitleAndYear} />
        </td>
        <td className="border border-black px-2 py-[2.5pt] text-center font-bold whitespace-nowrap text-[10pt]">
          تاریخ : <SafeDateText value={resolveExamDateDisplay(header.examDate)} />
        </td>
      </tr>
      <tr>
        <td className="border border-black px-2 py-[2.5pt] font-bold text-right whitespace-nowrap">نام دبیر:</td>
        <td className="border border-black px-2 py-[2.5pt] text-center font-bold">
          {toPersianDigits(header.teacherName)}
        </td>
        <td className="border border-black px-2 py-[2.5pt] text-center font-bold">
          ساعت شروع : {toPersianDigits(header.startTime)}
        </td>
        <td className="border border-black px-2 py-[2.5pt] text-center font-bold">
          مدت امتحان: {toPersianDigits(header.duration)}
        </td>
        <td className="border border-black px-2 py-[2.5pt] text-center font-bold">
          تعداد صفحه : {toPersianDigits(totalPagesLabel)}
        </td>
        <td className="border border-black px-2 py-[2.5pt] text-center font-bold">
          صفحه: {toPersianDigits(pageNumberLabel)}
        </td>
      </tr>
      {(() => {
        const gMode = resolveGraderRowMode(header);
        if (gMode === 'none') return null;
        if (gMode === 'single') {
          return (
            <tr>
              <td colSpan={6} className="border border-black p-0">
                <div className="flex justify-center px-3 py-[2pt] text-[11pt] font-bold leading-[1.18]">
                  <div className="grid grid-cols-2 gap-8 w-full max-w-[65%] text-center">
                    <div>
                      <div>نام مصحح :</div>
                      <div>تاریخ و امضاء:</div>
                    </div>
                    <div>
                      <div>نمره با عدد:</div>
                      <div>نمره با حروف:</div>
                    </div>
                  </div>
                </div>
              </td>
            </tr>
          );
        }
        return (
          <tr>
            <td colSpan={6} className="border border-black p-0">
              <div className="grid grid-cols-2 text-[11pt] font-bold leading-[1.18]">
                <div className="grid grid-cols-2 gap-2 px-3 py-[2pt] border-l border-black">
                  <div>
                    <div>نام مصحح :</div>
                    <div>تاریخ و امضاء:</div>
                  </div>
                  <div>
                    <div>نمره با عدد:</div>
                    <div>نمره با حروف:</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 px-3 py-[2pt]">
                  <div>
                    <div>نام مصحح :</div>
                    <div>تاریخ و امضاء:</div>
                  </div>
                  <div>
                    <div>نمره با عدد:</div>
                    <div>نمره با حروف:</div>
                  </div>
                </div>
              </div>
            </td>
          </tr>
        );
      })()}
    </tbody>
  </table>
  );
};

function renderCaptionDisplay(
  caption: string,
  captionAlign?: 'auto' | 'right' | 'center' | 'left'
) {
  const trimmed = caption.trim();
  const explicitAlign =
    captionAlign === 'right' || captionAlign === 'center' || captionAlign === 'left'
      ? captionAlign
      : null;
  const autoIsEn =
    (isPrimarilyEnglish(trimmed) || /^[0-9.\s_\-:()]+$/.test(trimmed)) && !hasMathFormula(trimmed);
  const useEnOrLeft = explicitAlign === 'left' || (!explicitAlign && autoIsEn);
  const textAlignCls =
    explicitAlign === 'right'
      ? 'text-right'
      : explicitAlign === 'center'
        ? 'text-center'
        : useEnOrLeft
          ? 'text-left'
          : 'text-center';

  if (useEnOrLeft) {
    const enText = formatExamDigits(trimmed, true);
    return (
      <div
        dir="ltr"
        style={{ unicodeBidi: 'isolate' }}
        className={`font-courier text-[10.5px] font-normal leading-snug ${textAlignCls} w-full whitespace-pre-wrap`}
      >
        <RichText text={enText} defaultBold={false} forceEnglish useEnglishDigits />
      </div>
    );
  }
  return (
    <div
      dir="rtl"
      className={`font-bmitra text-[11.5px] font-normal leading-snug ${textAlignCls} w-full whitespace-pre-wrap`}
    >
      <RichText text={trimmed} defaultBold={false} />
    </div>
  );
}

interface InlineCaptionControlProps {
  caption: string;
  captionAlign?: 'auto' | 'right' | 'center' | 'left';
  interactive: boolean;
  isEditing?: boolean;
  onStopEditing?: () => void;
  onStartEditing?: () => void;
  onChange?: (val: string) => void;
}

const InlineCaptionControl: React.FC<InlineCaptionControlProps> = ({
  caption,
  captionAlign,
  interactive,
  isEditing = false,
  onStopEditing,
  onStartEditing,
  onChange,
}) => {
  const [localEditing, setLocalEditing] = useState(false);
  const editing = isEditing || localEditing;

  const stop = () => {
    setLocalEditing(false);
    onStopEditing?.();
  };

  if (editing && interactive && onChange) {
    return (
      <input
        type="text"
        autoFocus
        dir={captionAlign === 'left' ? 'ltr' : captionAlign === 'right' ? 'rtl' : 'auto'}
        value={caption}
        onChange={(e) => onChange(e.target.value)}
        onBlur={stop}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'Escape') {
            stop();
          }
        }}
        onClick={(e) => e.stopPropagation()}
        placeholder="مثلاً: 1. .......... یا متن زیر عکس"
        style={{ fontFamily: "'Vazirmatn', sans-serif" }}
        className={`no-print mt-1 w-full text-[11px] bg-white border border-sky-500 rounded px-1.5 py-0.5 text-slate-900 focus:outline-none ${
          captionAlign === 'left' ? 'text-left' : captionAlign === 'right' ? 'text-right' : 'text-center'
        }`}
      />
    );
  }

  // Never render any line, text, or placeholder underneath images when no caption is entered
  if (!caption.trim()) {
    return null;
  }

  return (
    <div
      onClick={(e) => {
        if (!interactive || !onChange) return;
        e.stopPropagation();
        if (onStartEditing) onStartEditing();
        else setLocalEditing(true);
      }}
      title={interactive ? 'برای ویرایش متن زیر تصویر کلیک کنید' : undefined}
      className={`mt-0.5 w-full leading-snug ${
        interactive ? 'cursor-text hover:bg-sky-50 rounded px-1' : ''
      }`}
    >
      {renderCaptionDisplay(caption, captionAlign)}
    </div>
  );
};

interface FreeDragImagesCanvasProps {
  questionId: string;
  images: QuestionImage[];
  onUpdateQuestionImage?: (
    questionId: string,
    imageId: string,
    patch: Partial<QuestionImage>
  ) => void;
  onReplaceQuestionImage?: (questionId: string, imageId: string) => void;
  onDeleteQuestionImage?: (questionId: string, imageId: string) => void;
}

const FreeDragImagesCanvas: React.FC<FreeDragImagesCanvasProps> = ({
  questionId,
  images,
  onUpdateQuestionImage,
  onReplaceQuestionImage,
  onDeleteQuestionImage,
}) => {
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [dragState, setDragState] = useState<{
    imageId: string;
    mode: 'move' | 'resize';
    startClientX: number;
    startClientY: number;
    initX: number;
    initY: number;
    initW: number;
  } | null>(null);

  useEffect(() => {
    if (!dragState || !onUpdateQuestionImage) return;

    const handleMove = (e: PointerEvent) => {
      const dx = e.clientX - dragState.startClientX;
      const dy = e.clientY - dragState.startClientY;
      const canvasW = canvasRef.current?.clientWidth || 560;

      if (dragState.mode === 'move') {
        const nextX = Math.max(0, Math.min(canvasW - 60, Math.round(dragState.initX + dx)));
        const nextY = Math.max(0, Math.min(600, Math.round(dragState.initY + dy)));
        onUpdateQuestionImage(questionId, dragState.imageId, {
          offsetX: nextX,
          offsetY: nextY,
        });
      } else {
        const nextW = Math.max(60, Math.min(520, Math.round(dragState.initW + dx)));
        onUpdateQuestionImage(questionId, dragState.imageId, { width: nextW });
      }
    };

    const handleUp = () => {
      setDragState(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [dragState, onUpdateQuestionImage, questionId]);

  let minHeight = 140;
  images.forEach((img, idx) => {
    const w = Math.min(520, Math.max(60, img.width || 135));
    const aspect =
      img.naturalWidth && img.naturalHeight && img.naturalWidth > 0
        ? img.naturalHeight / img.naturalWidth
        : 0.68;
    const y = img.offsetY ?? Math.floor(idx / 4) * 145;
    const bottom = y + Math.round(w * aspect) + (img.caption?.trim() ? 32 : 16);
    if (bottom > minHeight) minHeight = bottom;
  });

  const [editingCaptionId, setEditingCaptionId] = useState<string | null>(null);

  return (
    <div
      ref={canvasRef}
      dir="ltr"
      onClick={(e) => e.stopPropagation()}
      style={{ minHeight: `${minHeight + 12}px` }}
      className="relative w-full border-0"
    >
      {images.map((img, idx) => {
        const w = Math.min(520, Math.max(60, img.width || 135));
        const x = img.offsetX ?? (idx % 4) * 142;
        const y = img.offsetY ?? Math.floor(idx / 4) * 145;
        const isActive = dragState?.imageId === img.id;

        return (
          <div
            key={img.id}
            style={{
              left: `${x}px`,
              top: `${y}px`,
              width: `${w}px`,
            }}
            className={`absolute group/qimg select-none border-0 ${
              isActive ? 'z-30 ring-2 ring-sky-500' : 'z-10'
            }`}
          >
            {onUpdateQuestionImage && (
              <div
                style={{ fontFamily: "'Vazirmatn', sans-serif" }}
                className="no-print absolute -top-6 left-0 right-0 flex items-center justify-between gap-1 bg-slate-900/90 text-white rounded px-1.5 py-0.5 text-[10px] opacity-0 group-hover/qimg:opacity-100 transition-opacity"
              >
                <span
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setDragState({
                      imageId: img.id,
                      mode: 'move',
                      startClientX: e.clientX,
                      startClientY: e.clientY,
                      initX: x,
                      initY: y,
                      initW: w,
                    });
                  }}
                  className="inline-flex items-center gap-0.5 cursor-grab active:cursor-grabbing"
                  title="بکشید و جابه‌جا کنید"
                >
                  <Move className="w-3 h-3 text-sky-300" />
                  <span>جابه‌جایی</span>
                </span>
                <div className="flex items-center gap-1">
                  {onReplaceQuestionImage && (
                    <button
                      type="button"
                      onClick={() => onReplaceQuestionImage(questionId, img.id)}
                      className="inline-flex items-center gap-0.5 text-amber-300 hover:text-white cursor-pointer"
                      title="تغییر / جایگزینی این تصویر"
                    >
                      <RefreshCw className="w-2.5 h-2.5" />
                      <span>تغییر</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingCaptionId(img.id)}
                    className="text-sky-200 hover:text-white cursor-pointer"
                    title="افزودن متن یا جای خالی زیر تصویر"
                  >
                    زیرنویس
                  </button>
                  {onDeleteQuestionImage && (
                    <button
                      type="button"
                      onClick={() => onDeleteQuestionImage(questionId, img.id)}
                      className="text-red-300 hover:text-red-100 cursor-pointer"
                      title="حذف تصویر"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <img
              src={img.dataUrl}
              alt={img.name}
              draggable={false}
              onPointerDown={(e) => {
                if (!onUpdateQuestionImage) return;
                e.stopPropagation();
                e.preventDefault();
                setDragState({
                  imageId: img.id,
                  mode: 'move',
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  initX: x,
                  initY: y,
                  initW: w,
                });
              }}
              className={`w-full h-auto block border-0 outline-none shadow-none ${
                onUpdateQuestionImage ? 'cursor-grab active:cursor-grabbing' : ''
              }`}
            />

            {/* Bottom-right resize handle */}
            {onUpdateQuestionImage && (
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  setDragState({
                    imageId: img.id,
                    mode: 'resize',
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    initX: x,
                    initY: y,
                    initW: w,
                  });
                }}
                title="برای تغییر اندازه بکشید"
                className="no-print absolute bottom-0 right-0 w-3.5 h-3.5 bg-sky-600/90 border border-white rounded-xs cursor-nwse-resize opacity-0 group-hover/qimg:opacity-100 transition-opacity"
              />
            )}

            <InlineCaptionControl
              caption={img.caption || ''}
              captionAlign={img.captionAlign}
              interactive={Boolean(onUpdateQuestionImage)}
              isEditing={editingCaptionId === img.id}
              onStartEditing={() => setEditingCaptionId(img.id)}
              onStopEditing={() => setEditingCaptionId(null)}
              onChange={
                onUpdateQuestionImage
                  ? (val) => onUpdateQuestionImage(questionId, img.id, { caption: val })
                  : undefined
              }
            />
          </div>
        );
      })}
    </div>
  );
};

export const StandardExamSheet: React.FC<StandardExamSheetProps> = React.memo(({
  header,
  questions,
  onSelectQuestion,
  selectedQuestionId,
  editingQuestionId = null,
  onReorderQuestion,
  onDropQuestionImageFile,
  onAddQuestionImageFiles,
  onOpenQuestionImageLibrary,
  onUpdateQuestionImage,
  onReplaceQuestionImage,
  onDeleteQuestionImage,
  onReorderQuestionImages,
  onUpdateQuestionMeta,
  onUpdateQuestionTableCell,
  onEditInlineTable,
  onEditFormula,
  onEditMatching,
  onDeletePageImage,
  showInlineKey = false,
}) => {
  const useEnglishDigits = isExamPureEnglish(questions, header);
  const densityMetrics = getExamDensityMetrics(header.examDensity);
  const qLineHeight = Number(
    Math.max(0.95, densityMetrics.baseLineHeight + clampSpacingOffset(header.questionLineSpacing)).toFixed(2)
  );
  const optLineHeight = Number(
    Math.max(0.95, densityMetrics.baseOptionLineHeight + clampSpacingOffset(header.optionLineSpacing)).toFixed(2)
  );
  const codeLineHeight = Number(
    Math.max(0.95, densityMetrics.baseCodeLineHeight + clampSpacingOffset(header.codeLineSpacing)).toFixed(2)
  );
  const totalScore = computeTotalScore(questions, useEnglishDigits);
  const questionsColTitle = (header.questionsColumnTitle ?? '').trim() || 'سوالات';
  const legacyPageImages: PageImage[] = header.pageImages ?? [];
  const pages = paginateExamQuestions(header, questions, showInlineKey);

  const [dragOverQuestionId, setDragOverQuestionId] = useState<string | null>(null);
  const [draggingSheetQId, setDraggingSheetQId] = useState<string | null>(null);
  const [sheetDropTarget, setSheetDropTarget] = useState<{
    qId: string;
    position: 'before' | 'after';
  } | null>(null);
  const [draggingImgRef, setDraggingImgRef] = useState<{
    questionId: string;
    index: number;
  } | null>(null);
  const [dragOverImgIdx, setDragOverImgIdx] = useState<number | null>(null);
  const [editingCaptionKey, setEditingCaptionKey] = useState<string | null>(null);
  const quickImgInputRef = useRef<HTMLInputElement | null>(null);
  const quickImgTargetQIdRef = useRef<string | null>(null);

  const handleRowDragStart = (e: React.DragEvent<HTMLElement>, qId: string) => {
    if (!onReorderQuestion || qId.startsWith('__')) return;
    const tgt = e.target as HTMLElement | null;
    if (tgt && tgt.closest('input, textarea, button, [contenteditable="true"], [data-img-drag]')) {
      return;
    }
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/x-exam-question-id', qId);
    e.dataTransfer.setData('text/plain', qId);
    setDraggingSheetQId(qId);
  };

  const handleRowDragOver = (e: React.DragEvent<HTMLElement>, qId: string) => {
    const types = Array.from(e.dataTransfer.types || []);
    if (types.includes('application/x-exam-question-id') && onReorderQuestion) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (draggingSheetQId === qId) {
        if (sheetDropTarget !== null) setSheetDropTarget(null);
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      const pos: 'before' | 'after' = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
      if (!sheetDropTarget || sheetDropTarget.qId !== qId || sheetDropTarget.position !== pos) {
        setSheetDropTarget({ qId, position: pos });
      }
      if (dragOverQuestionId !== null) setDragOverQuestionId(null);
      return;
    }
    if (!onDropQuestionImageFile) return;
    if (!types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (dragOverQuestionId !== qId) setDragOverQuestionId(qId);
  };

  const handleRowDragLeave = (e: React.DragEvent<HTMLElement>, qId: string) => {
    const related = e.relatedTarget as Node | null;
    if (!related || !e.currentTarget.contains(related)) {
      if (dragOverQuestionId === qId) setDragOverQuestionId(null);
      if (sheetDropTarget?.qId === qId) setSheetDropTarget(null);
    }
  };

  const handleRowDrop = (e: React.DragEvent<HTMLElement>, qId: string, targetGlobalIndex?: number) => {
    const draggedQId = e.dataTransfer.getData('application/x-exam-question-id');
    setDragOverQuestionId(null);
    setSheetDropTarget(null);
    setDraggingSheetQId(null);
    if (draggedQId && onReorderQuestion) {
      e.preventDefault();
      e.stopPropagation();
      const fromIdx = questions.findIndex((item) => item.id === draggedQId);
      const toBaseIdx =
        typeof targetGlobalIndex === 'number'
          ? targetGlobalIndex
          : questions.findIndex((item) => item.id === qId);
      if (fromIdx >= 0 && toBaseIdx >= 0 && draggedQId !== qId) {
        const rect = e.currentTarget.getBoundingClientRect();
        const pos: 'before' | 'after' = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
        let targetIndex = pos === 'after' ? toBaseIdx + 1 : toBaseIdx;
        if (fromIdx < targetIndex) targetIndex -= 1;
        onReorderQuestion(fromIdx, targetIndex);
      }
      return;
    }
    if (!onDropQuestionImageFile) return;
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length === 0) return;
    e.preventDefault();
    e.stopPropagation();
    files.forEach((file) => onDropQuestionImageFile(qId, file));
  };

  const handleRowDragEnd = () => {
    setDraggingSheetQId(null);
    setSheetDropTarget(null);
  };

  const handleSwitchImageLayout = (q: ExamQuestion, nextLayout: QuestionImageLayout) => {
    if (!onUpdateQuestionMeta) return;
    if (nextLayout === 'free') {
      const initialized = (q.images ?? []).map((img, idx) => ({
        ...img,
        width: Math.min(220, Math.max(80, img.width || 135)),
        offsetX: typeof img.offsetX === 'number' ? img.offsetX : (idx % 4) * 142,
        offsetY: typeof img.offsetY === 'number' ? img.offsetY : Math.floor(idx / 4) * 145,
      }));
      onUpdateQuestionMeta(q.id, { imageLayout: 'free', images: initialized });
    } else {
      onUpdateQuestionMeta(q.id, { imageLayout: nextLayout });
    }
  };

  const handleApplyCaptionsPreset = (q: ExamQuestion, mode: 'blank' | 'numbered') => {
    if (!onUpdateQuestionMeta) return;
    const updated = (q.images ?? []).map((img, idx) => ({
      ...img,
      caption: mode === 'numbered' ? `${idx + 1}. ..........` : '..........',
    }));
    onUpdateQuestionMeta(q.id, { images: updated });
  };

  const faFontStack = resolvePersianFont(header.persianFont).cssStack;
  const enFontStack = resolveEnglishFont(header.englishFont).cssStack;

  return (
    <div
      className="print-sheets-stack flex flex-col gap-6"
      data-pdf-exam-stack="1"
      data-pdf-template={header.headerTemplate || 'classic'}
      data-pdf-show-header={header.showHeader !== false && header.headerTemplate !== 'none' ? '1' : '0'}
      data-pdf-repeat-title-every={header.repeatTitleOnEveryPage !== false ? '1' : '0'}
      data-pdf-repeat-header-odd={resolveHeaderRepeatMode(header) === 'odd' ? '1' : '0'}
      data-pdf-header-repeat-mode={resolveHeaderRepeatMode(header)}
      style={
        {
          '--exam-fa-font': faFontStack,
          '--exam-en-font': enFontStack,
        } as React.CSSProperties
      }
    >
      {onAddQuestionImageFiles && (
        <input
          ref={quickImgInputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const targetId = quickImgTargetQIdRef.current;
            if (targetId && e.target.files && e.target.files.length > 0) {
              onAddQuestionImageFiles(targetId, e.target.files);
            }
            e.target.value = '';
          }}
        />
      )}
      {pages.map((page) => {
        const pageNumLabel =
          pages.length > 1
            ? String(page.pageNumber)
            : header.pageNumber?.trim() || '1';
        const totalPagesLabel =
          pages.length > 1
            ? String(pages.length)
            : header.totalPages?.trim() || '1';

        return (
          <div key={page.pageNumber} className="sheet-page-wrap w-[210mm] mx-auto">
            {/* External non-print page indicator placed ABOVE the exact 210mm × 297mm A4 paper */}
            <div
              dir="rtl"
              style={{ fontFamily: "'Vazirmatn', sans-serif" }}
              className="no-print flex items-center justify-between gap-2 px-1 pb-1.5 text-[11px] text-slate-500"
            >
              <span className="font-bold text-slate-700">
                صفحه {toPersianDigits(page.pageNumber)} از {toPersianDigits(pages.length)}
                <span className="font-normal text-slate-400 mr-1.5">
                  (قطع دقیق A4 — ۲۱۰×۲۹۷ میلی‌متر)
                </span>
              </span>
              <span className="text-[10.5px] text-slate-500">
                {page.showSchoolHeader && page.showTitleRow
                  ? 'دارای سربرگ و شعار/عنوان'
                  : page.showSchoolHeader
                    ? 'دارای سربرگ'
                    : page.showTitleRow
                      ? 'دارای ردیف شعار/عنوان'
                      : 'بدون سربرگ و ردیف عنوان'}
              </span>
            </div>

            <div
              dir="rtl"
              className="print-sheet relative bg-white border border-slate-300 shadow-sm w-[210mm] min-h-[297mm] py-[10mm] px-[12mm] box-border mx-auto font-bmitra text-black"
            >

            {/* Legacy floating page images (if present from older saved exams) on page 1 */}
            {page.pageNumber === 1 &&
              legacyPageImages.map((img) => (
                <div
                  key={img.id}
                  style={{
                    left: `${img.x}%`,
                    top: `${img.y}px`,
                    width: `${img.width}px`,
                  }}
                  className="absolute z-20 group select-none"
                >
                  {onDeletePageImage && (
                    <button
                      type="button"
                      onClick={() => onDeletePageImage(img.id)}
                      title="حذف تصویر قدیمی صفحه"
                      className="no-print absolute -top-6 right-0 bg-red-600 text-white rounded px-1.5 py-0.5 text-[10px] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      style={{ fontFamily: "'Vazirmatn', sans-serif" }}
                    >
                      حذف
                    </button>
                  )}
                  <img src={img.dataUrl} alt={img.name} loading="lazy" decoding="async" className="w-full h-auto block" />
                </div>
              ))}

            {/* School / Exam Header Table & Page Body */}
            {(() => {
              const tpl = header.headerTemplate || 'classic';
              const isModern = isModernSheetTemplate(tpl);
              const isModernTableTpl =
                tpl === 'formal_double_frame' || tpl === 'formal_side_student';

              const renderQuestionBodyInner = (
                q: ExamQuestion,
                globalIndex: number,
                isDragOver: boolean,
                useModernBlanks: boolean,
                useBoxedAnswer: boolean
              ) => {
                const promptIsEn = isPrimarilyEnglish(q.prompt);
                const labels = getOptionLabels(q.optionStyle);
                const allImgs = q.images ?? [];
                const qImages = allImgs.filter((im) => !im.slot || im.slot === 'question');
                const optImages = [0, 1, 2, 3].map((i) =>
                  allImgs.find((im) => im.slot === `opt${i}`)
                );
                const hasOptImgs = optImages.some(Boolean);
                const rawLayout = resolveOptionLayout(q.optionLayout, q.options);
                const layout =
                  hasOptImgs && q.optionLayout === 'auto' && rawLayout === 'row'
                    ? 'grid'
                    : rawLayout;
                const imgLayout = resolveQuestionImageLayout({ ...q, images: qImages });
                const isTrueFalse = isTrueFalseStyle(q.optionStyle);
                const isEnOptions = q.optionStyle === 'abcd_en' || q.optionStyle === 'tf_en';
                const rowCols = Math.min(4, Math.max(1, qImages.length));
                const inlineKeyBoxText = showInlineKey ? resolveInlineAnswerBoxText(q) : null;

                return (
                  <>
                    {isDragOver && (
                      <div
                        style={{ fontFamily: "'Vazirmatn', sans-serif" }}
                        className="no-print flex items-center justify-center gap-1.5 py-1.5 px-3 rounded border border-dashed border-sky-600 bg-sky-50 text-sky-800 text-[11px] font-bold"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>تصویر را رها کنید تا به سوال {toPersianDigits(globalIndex + 1)} اضافه شود</span>
                      </div>
                    )}

                    <>
                    {/* Prompt */}
                    {q.prompt.trim() && (() => {
                      const promptHasBold = hasExplicitBoldMarkup(q.prompt);
                      const promptHasMath = hasMathFormula(q.prompt);
                      let promptTableRunningIdx = 0;
                      let promptMathRunningIdx = 0;
                      return (
                        <div
                          dir={promptIsEn ? 'ltr' : 'rtl'}
                          style={{ lineHeight: qLineHeight }}
                          className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                            promptHasBold ? 'font-normal' : 'font-semibold'
                          } ${
                            promptIsEn
                              ? 'text-left font-courier text-[10pt]'
                              : 'text-right font-bmitra'
                          }`}
                        >
                          {q.prompt.split('\n').map((rawLine, lineIdx) => {
                            const special = parsePromptSpecialLine(rawLine);
                            const line = autoWrapBareLatex(special.text);
                            const lineIsMathOnly = isMathOnlyLine(line);
                            const lineIsEn =
                              special.tfKind === 'en'
                                ? true
                                : lineIsMathOnly
                                  ? true
                                  : !promptHasMath &&
                                    !hasMathFormula(line) &&
                                    (promptIsEn || isPrimarilyEnglish(line));
                            const lineTableBase = promptTableRunningIdx;
                            if (line.includes('[[TABLE')) {
                              const lineParts = splitTextWithInlineTables(line);
                              promptTableRunningIdx += lineParts.filter((p) => p.type === 'table').length;
                            }
                            const lineMathBase = promptMathRunningIdx;
                            promptMathRunningIdx += extractFormulasInText(line).length;
                            if (line.trim() === '[[MATCHING]]' && q.matching?.enabled) {
                              return (
                                <MatchingBlockView
                                  key={`pm-${lineIdx}`}
                                  matching={q.matching}
                                  useEnglishDigits={useEnglishDigits}
                                  onEdit={onEditMatching ? () => onEditMatching(q.id) : undefined}
                                />
                              );
                            }
                            const richNode = (
                              <RichText
                                text={line}
                                defaultBold={special.align === 'center' ? true : !promptHasBold && !lineIsEn}
                                forceEnglish={lineIsEn}
                                useEnglishDigits={useEnglishDigits}
                                onClickInlineTable={
                                  onEditInlineTable
                                    ? (tIdx, spec) =>
                                        onEditInlineTable(
                                          q.id,
                                          'prompt',
                                          lineTableBase + tIdx,
                                          spec
                                        )
                                    : undefined
                                }
                                onClickMath={
                                  onEditFormula && !q.id.startsWith('__bank_preview__')
                                    ? (mIdx, lx, disp) =>
                                        onEditFormula(
                                          q.id,
                                          'prompt',
                                          lineMathBase + mIdx,
                                          lx,
                                          disp
                                        )
                                    : undefined
                                }
                              />
                            );
                            if (special.tfKind === 'fa' || special.tfKind === 'en') {
                              const isEnTf = special.tfKind === 'en';
                              return (
                                <div
                                  key={lineIdx}
                                  dir={isEnTf ? 'ltr' : 'rtl'}
                                  className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${
                                    isEnTf
                                      ? 'text-left font-courier text-[10pt] font-normal q-align-left'
                                      : 'text-right font-bmitra q-align-right'
                                  }`}
                                >
                                  {richNode}
                                </div>
                              );
                            }
                              const alignCls =
                                special.align === 'center'
                                  ? 'text-center font-bold font-bmitra q-align-center'
                                  : special.align === 'right'
                                    ? 'text-right font-bmitra q-align-right'
                                    : special.align === 'left'
                                      ? 'text-left font-courier text-[10pt] font-normal q-align-left'
                                      : lineIsMathOnly
                                        ? 'text-left font-bmitra q-align-left'
                                        : lineIsEn
                                          ? 'text-left font-courier text-[10pt] font-normal q-align-left'
                                          : 'text-right font-bmitra q-align-right';
                              const effDir =
                                special.align === 'left'
                                  ? 'ltr'
                                  : special.align === 'center' || special.align === 'right'
                                    ? 'rtl'
                                    : lineIsEn || lineIsMathOnly
                                      ? 'ltr'
                                      : 'rtl';
                              return (
                                <div
                                  key={lineIdx}
                                  dir={effDir}
                                  className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${alignCls}`}
                                >
                                  {richNode}
                                </div>
                              );
                          })}
                        </div>
                      );
                    })()}

                    {/* Code / English Block */}
                    {q.codeBlock.trim() && (
                      q.codeBlock.includes('[[TABLE') || q.codeBlock.includes('[[MATCHING]]') ? (
                        <div
                          className="my-0.5 space-y-1"
                          style={{ marginTop: `${densityMetrics.sectionGapPx}px` }}
                        >
                          {(() => {
                            let codeTblIdx = 0;
                            const chunks = q.codeBlock.split(/(\[\[MATCHING\]\])/g);
                            return chunks.flatMap((chunk, cIdx) => {
                              if (chunk === '[[MATCHING]]') {
                                return q.matching?.enabled ? [
                                  <MatchingBlockView
                                    key={`cm-${cIdx}`}
                                    matching={q.matching}
                                    useEnglishDigits={useEnglishDigits}
                                    onEdit={onEditMatching ? () => onEditMatching(q.id) : undefined}
                                  />,
                                ] : [];
                              }
                              return splitTextWithInlineTables(chunk).map((part, pIdx) => {
                              if (part.type === 'table' && part.spec) {
                                const myCodeTblIdx = codeTblIdx++;
                                const mySpec = part.spec;
                                return (
                                  <InlineBorderedTableView
                                    key={`${cIdx}-${pIdx}`}
                                    spec={mySpec}
                                    useEnglishDigits={useEnglishDigits}
                                    onClickTable={
                                      onEditInlineTable
                                        ? () =>
                                            onEditInlineTable(
                                              q.id,
                                              'codeBlock',
                                              myCodeTblIdx,
                                              mySpec
                                            )
                                        : undefined
                                    }
                                  />
                                );
                              }
                              const wrappedPartText = part.text ? autoWrapBareLatex(part.text) : '';
                              const partNoDunder = wrappedPartText.replace(
                                /\b__(?:init|name|main|str|repr|len|eq|call|dict|class|module|file|new|del|add|sub|mul|truediv|floordiv|mod|pow|iter|next|enter|exit|getitem|setitem|contains|doc)__\b/gi,
                                ''
                              );
                              const partHasRich =
                                hasMathFormula(wrappedPartText) ||
                                /\*\*[^*\n]+?\*\*|__[^_\n]+?__/.test(partNoDunder);
                              return wrappedPartText && wrappedPartText.trim() ? (
                                partHasRich ? (
                                  <div
                                    key={`${cIdx}-${pIdx}`}
                                    dir="ltr"
                                    style={{ lineHeight: codeLineHeight }}
                                    className="font-courier text-[10pt] text-left whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-w-full pl-1"
                                  >
                                    <RichText
                                      text={wrappedPartText}
                                      defaultBold={false}
                                      forceEnglish={false}
                                      useEnglishDigits={true}
                                    />
                                  </div>
                                ) : (
                                  <pre
                                    key={`${cIdx}-${pIdx}`}
                                    dir="ltr"
                                    style={{ lineHeight: codeLineHeight }}
                                    className="font-courier text-[10pt] text-left whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-w-full pl-1"
                                  >
                                    {part.text}
                                  </pre>
                                )
                              ) : null;
                              });
                            });
                          })()}
                        </div>
                      ) : (() => {
                        const wrappedCode = autoWrapBareLatex(q.codeBlock);
                        const codeNoDunder = wrappedCode.replace(
                          /\b__(?:init|name|main|str|repr|len|eq|call|dict|class|module|file|new|del|add|sub|mul|truediv|floordiv|mod|pow|iter|next|enter|exit|getitem|setitem|contains|doc)__\b/gi,
                          ''
                        );
                        const codeHasRich =
                          hasMathFormula(wrappedCode) ||
                          /\*\*[^*\n]+?\*\*|__[^_\n]+?__/.test(codeNoDunder);
                        return codeHasRich ? (
                          <div
                            dir="ltr"
                            style={{
                              lineHeight: codeLineHeight,
                              marginTop: `${densityMetrics.sectionGapPx}px`,
                            }}
                            className="font-courier text-[10pt] text-left whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-w-full my-0.5 pl-1"
                          >
                            <RichText
                              text={wrappedCode}
                              defaultBold={false}
                              forceEnglish={false}
                              useEnglishDigits={true}
                            />
                          </div>
                        ) : (
                          <pre
                            dir="ltr"
                            style={{
                              lineHeight: codeLineHeight,
                              marginTop: `${densityMetrics.sectionGapPx}px`,
                            }}
                            className="font-courier text-[10pt] text-left whitespace-pre-wrap break-words [overflow-wrap:anywhere] max-w-full my-0.5 pl-1"
                          >
                            {q.codeBlock}
                          </pre>
                        );
                      })()
                    )}

                    {/* Matching Columns Block (only at bottom if no inline [[MATCHING]] token exists in text!) */}
                    {!(
                      (q.prompt || '').includes('[[MATCHING]]') ||
                      (q.codeBlock || '').includes('[[MATCHING]]') ||
                      (q.afterImagesText || '').includes('[[MATCHING]]')
                    ) && (
                      <MatchingBlockView
                        matching={q.matching}
                        useEnglishDigits={useEnglishDigits}
                        onEdit={onEditMatching ? () => onEditMatching(q.id) : undefined}
                      />
                    )}

                    {/* Per-Question Attached Images + After Text */}
                    {(() => {
                      const hasAfterText = Boolean(q.afterImagesText && q.afterImagesText.trim());
                      const isBesideLayout =
                        qImages.length > 0 &&
                        imgLayout === 'stack' &&
                        q.afterImagesPosition === 'beside' &&
                        hasAfterText;

                      const renderAfterTextBlock = () => {
                        if (!hasAfterText) return null;
                        let afterMathRunningIdx = 0;
                        return (
                          <div className="space-y-0.5 pt-0.5 min-w-0 flex-1">
                            {(q.afterImagesText || '').split('\n').map((line, lIdx) => {
                              if (!line.trim()) return <div key={lIdx} className="h-2" />;
                              if (line.trim() === '[[MATCHING]]' && q.matching?.enabled) {
                                return (
                                  <MatchingBlockView
                                    key={`am-${lIdx}`}
                                    matching={q.matching}
                                    useEnglishDigits={useEnglishDigits}
                                    onEdit={onEditMatching ? () => onEditMatching(q.id) : undefined}
                                  />
                                );
                              }
                              const lineIsEn = isPrimarilyEnglish(line);
                              const lineHasBold = hasExplicitBoldMarkup(line);
                              const lineMathBase = afterMathRunningIdx;
                              afterMathRunningIdx += extractFormulasInText(line).length;
                              return (
                                <div
                                  key={lIdx}
                                  dir={lineIsEn ? 'ltr' : 'rtl'}
                                  className={`whitespace-pre-wrap ${
                                    lineIsEn
                                      ? 'font-courier text-[10pt] text-left font-medium'
                                      : 'font-bmitra text-right'
                                  }`}
                                >
                                  <RichText
                                    text={line}
                                    defaultBold={false}
                                    forceEnglish={lineIsEn && !hasMathFormula(line) && !lineHasBold}
                                    onClickMath={
                                      onEditFormula && !q.id.startsWith('__bank_preview__')
                                        ? (mIdx, lx, disp) =>
                                            onEditFormula(
                                              q.id,
                                              'afterImagesText',
                                              lineMathBase + mIdx,
                                              lx,
                                              disp
                                            )
                                        : undefined
                                    }
                                  />
                                </div>
                              );
                            })}
                          </div>
                        );
                      };

                      const imagesSection =
                        qImages.length > 0 ? (
                          <div className="group/imgarea relative py-1 space-y-1.5 border-0">
                            {onUpdateQuestionMeta && (
                              <div
                                style={{ fontFamily: "'Vazirmatn', sans-serif" }}
                                onClick={(e) => e.stopPropagation()}
                                className="no-print flex flex-wrap items-center justify-between gap-1.5 bg-slate-100/90 border border-slate-200 rounded px-2 py-1 text-[10px] text-slate-600 opacity-0 group-hover/imgarea:opacity-100 focus-within:opacity-100 transition-opacity"
                              >
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleSwitchImageLayout(q, 'row')}
                                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded cursor-pointer ${
                                      imgLayout === 'row'
                                        ? 'bg-sky-700 text-white font-semibold'
                                        : 'hover:bg-slate-200 text-slate-700'
                                    }`}
                                  >
                                    <Columns className="w-3 h-3" />
                                    <span>کنار هم</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSwitchImageLayout(q, 'stack')}
                                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded cursor-pointer ${
                                      imgLayout === 'stack'
                                        ? 'bg-sky-700 text-white font-semibold'
                                        : 'hover:bg-slate-200 text-slate-700'
                                    }`}
                                  >
                                    <Rows className="w-3 h-3" />
                                    <span>زیر هم</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSwitchImageLayout(q, 'free')}
                                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded cursor-pointer ${
                                      imgLayout === 'free'
                                        ? 'bg-sky-700 text-white font-semibold'
                                        : 'hover:bg-slate-200 text-slate-700'
                                    }`}
                                  >
                                    <Move className="w-3 h-3" />
                                    <span>جابه‌جایی آزاد</span>
                                  </button>
                                </div>
                                <div className="flex items-center gap-1">
                                  {(onOpenQuestionImageLibrary || onAddQuestionImageFiles) && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (onOpenQuestionImageLibrary) {
                                          onOpenQuestionImageLibrary(q.id);
                                        } else {
                                          quickImgTargetQIdRef.current = q.id;
                                          quickImgInputRef.current?.click();
                                        }
                                      }}
                                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-sky-700 text-white hover:bg-sky-800 rounded font-semibold cursor-pointer"
                                    >
                                      <Upload className="w-3 h-3" />
                                      <span>+ عکس</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleApplyCaptionsPreset(q, 'blank')}
                                    className="px-1.5 py-0.5 bg-white border border-slate-300 hover:border-sky-600 rounded text-slate-700 cursor-pointer"
                                  >
                                    + جای خالی
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleApplyCaptionsPreset(q, 'numbered')}
                                    className="px-1.5 py-0.5 bg-white border border-slate-300 hover:border-sky-600 rounded text-slate-700 cursor-pointer"
                                  >
                                    + ۱. جای خالی
                                  </button>
                                </div>
                              </div>
                            )}

                            {imgLayout === 'row' && (
                              <div
                                dir={qImages.length === 1 ? 'rtl' : promptIsEn ? 'ltr' : 'rtl'}
                                className={`flex flex-wrap items-end gap-2.5 border-0 ${
                                  qImages.length === 1
                                    ? qImages[0].align === 'right'
                                      ? 'justify-start'
                                      : qImages[0].align === 'left'
                                        ? 'justify-end'
                                        : 'justify-center'
                                    : 'justify-center'
                                }`}
                              >
                                {qImages.map((img, imgIdx) => {
                                  const isDraggingThis =
                                    draggingImgRef?.questionId === q.id &&
                                    draggingImgRef.index === imgIdx;
                                  const isDropTargetThis =
                                    draggingImgRef?.questionId === q.id &&
                                    draggingImgRef.index !== imgIdx &&
                                    dragOverImgIdx === imgIdx;
                                  const capKey = `${q.id}:${img.id}`;
                                  const defaultRowW = Math.max(
                                    95,
                                    Math.floor(540 / Math.max(1, rowCols)) - 12
                                  );
                                  const effectiveW = Math.min(
                                    540,
                                    Math.max(40, img.width || defaultRowW)
                                  );

                                  return (
                                    <div
                                      key={img.id}
                                      draggable={Boolean(onReorderQuestionImages && qImages.length > 1)}
                                      onClick={(e) => e.stopPropagation()}
                                      onDragStart={(e) => {
                                        if (!onReorderQuestionImages) return;
                                        e.stopPropagation();
                                        setDraggingImgRef({ questionId: q.id, index: imgIdx });
                                        e.dataTransfer.effectAllowed = 'move';
                                        e.dataTransfer.setData('text/x-qimg-idx', String(imgIdx));
                                      }}
                                      onDragOver={(e) => {
                                        if (draggingImgRef?.questionId !== q.id) return;
                                        e.preventDefault();
                                        e.stopPropagation();
                                        if (dragOverImgIdx !== imgIdx) setDragOverImgIdx(imgIdx);
                                      }}
                                      onDrop={(e) => {
                                        if (
                                          !onReorderQuestionImages ||
                                          draggingImgRef?.questionId !== q.id
                                        ) {
                                          return;
                                        }
                                        e.preventDefault();
                                        e.stopPropagation();
                                        onReorderQuestionImages(q.id, draggingImgRef.index, imgIdx);
                                        setDraggingImgRef(null);
                                        setDragOverImgIdx(null);
                                      }}
                                      onDragEnd={() => {
                                        setDraggingImgRef(null);
                                        setDragOverImgIdx(null);
                                      }}
                                      style={{ width: `${effectiveW}px`, maxWidth: '100%' }}
                                      className={`relative group/qimg flex flex-col items-center border-0 transition-all ${
                                        isDraggingThis
                                          ? 'opacity-40 scale-95'
                                          : isDropTargetThis
                                            ? 'ring-2 ring-sky-600 bg-sky-50/70'
                                            : ''
                                      } ${
                                        onReorderQuestionImages && qImages.length > 1
                                          ? 'cursor-grab active:cursor-grabbing'
                                          : ''
                                      }`}
                                    >
                                      {(onUpdateQuestionImage || onDeleteQuestionImage) && (
                                        <div
                                          style={{ fontFamily: "'Vazirmatn', sans-serif" }}
                                          className="no-print absolute top-1 right-1 z-10 flex items-center gap-0.5 bg-slate-900/90 text-white rounded px-1 py-0.5 text-[10px] shadow opacity-0 group-hover/qimg:opacity-100 transition-opacity"
                                        >
                                          {onReorderQuestionImages && qImages.length > 1 && (
                                            <span className="px-0.5 text-sky-300">
                                              <GripHorizontal className="w-3 h-3" />
                                            </span>
                                          )}
                                          {onUpdateQuestionImage && qImages.length === 1 && (
                                            <>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  onUpdateQuestionImage(q.id, img.id, { align: 'right' })
                                                }
                                                className={`p-0.5 rounded cursor-pointer ${
                                                  img.align === 'right' ? 'text-sky-300' : 'hover:text-sky-200'
                                                }`}
                                              >
                                                <AlignRight className="w-3 h-3" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  onUpdateQuestionImage(q.id, img.id, { align: 'center' })
                                                }
                                                className={`p-0.5 rounded cursor-pointer ${
                                                  img.align === 'center' ? 'text-sky-300' : 'hover:text-sky-200'
                                                }`}
                                              >
                                                <AlignCenter className="w-3 h-3" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  onUpdateQuestionImage(q.id, img.id, { align: 'left' })
                                                }
                                                className={`p-0.5 rounded cursor-pointer ${
                                                  img.align === 'left' ? 'text-sky-300' : 'hover:text-sky-200'
                                                }`}
                                              >
                                                <AlignLeft className="w-3 h-3" />
                                              </button>
                                              <span className="text-slate-500 px-0.5">|</span>
                                            </>
                                          )}
                                          {onUpdateQuestionImage && (
                                            <>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  onUpdateQuestionImage(q.id, img.id, {
                                                    width: Math.max(40, effectiveW - 20),
                                                  })
                                                }
                                                className="px-1 font-bold hover:text-sky-300 cursor-pointer"
                                              >
                                                −
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  onUpdateQuestionImage(q.id, img.id, {
                                                    width: Math.min(540, effectiveW + 20),
                                                  })
                                                }
                                                className="px-1 font-bold hover:text-sky-300 cursor-pointer"
                                              >
                                                +
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setEditingCaptionKey(capKey)}
                                                className="px-1 text-sky-200 hover:text-white cursor-pointer"
                                              >
                                                زیرنویس
                                              </button>
                                            </>
                                          )}
                                          {onReplaceQuestionImage && (
                                            <button
                                              type="button"
                                              onClick={() => onReplaceQuestionImage(q.id, img.id)}
                                              className="inline-flex items-center gap-0.5 px-1 text-amber-300 hover:text-white cursor-pointer"
                                              title="تغییر / جایگزینی این تصویر"
                                            >
                                              <RefreshCw className="w-2.5 h-2.5" />
                                              <span>تغییر</span>
                                            </button>
                                          )}
                                          {onDeleteQuestionImage && (
                                            <button
                                              type="button"
                                              onClick={() => onDeleteQuestionImage(q.id, img.id)}
                                              className="p-0.5 text-red-300 hover:text-red-100 cursor-pointer"
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </button>
                                          )}
                                        </div>
                                      )}
                                      <div className="relative w-full">
                                        <img
                                          src={img.dataUrl}
                                          alt={img.name}
                                          className="w-full h-auto block border-0 outline-none shadow-none"
                                        />
                                        {onReplaceQuestionImage && isPlaceholderImageDataUrl(img.dataUrl) && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              onReplaceQuestionImage(q.id, img.id);
                                            }}
                                            style={{ fontFamily: "'Vazirmatn', sans-serif" }}
                                            className="no-print absolute bottom-1.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 bg-amber-600/95 hover:bg-amber-700 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow cursor-pointer whitespace-nowrap"
                                          >
                                            <RefreshCw className="w-2.5 h-2.5" />
                                            <span>تغییر تصویر</span>
                                          </button>
                                        )}
                                      </div>
                                      <div className="w-full text-center">
                                        <InlineCaptionControl
                                          caption={img.caption || ''}
                                          captionAlign={img.captionAlign}
                                          interactive={Boolean(onUpdateQuestionImage)}
                                          isEditing={editingCaptionKey === capKey}
                                          onStartEditing={() => setEditingCaptionKey(capKey)}
                                          onStopEditing={() => setEditingCaptionKey(null)}
                                          onChange={
                                            onUpdateQuestionImage
                                              ? (val) =>
                                                  onUpdateQuestionImage(q.id, img.id, { caption: val })
                                              : undefined
                                          }
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {imgLayout === 'free' && (
                              <FreeDragImagesCanvas
                                questionId={q.id}
                                images={qImages}
                                onUpdateQuestionImage={onUpdateQuestionImage}
                                onReplaceQuestionImage={onReplaceQuestionImage}
                                onDeleteQuestionImage={onDeleteQuestionImage}
                              />
                            )}

                            {imgLayout === 'stack' && (
                              <div className="space-y-2 border-0">
                                {qImages.map((img) => {
                                  const justifyClass = isBesideLayout
                                    ? 'justify-start'
                                    : img.align === 'right'
                                      ? 'justify-start'
                                      : img.align === 'left'
                                        ? 'justify-end'
                                        : 'justify-center';
                                  const capKey = `${q.id}:${img.id}`;
                                  const stackW = Math.min(540, Math.max(40, img.width || 220));
                                  return (
                                    <div key={img.id} className={`flex ${justifyClass} border-0`}>
                                      <div
                                        className="relative group/qimg flex flex-col items-center max-w-full border-0"
                                        style={{ width: `${stackW}px` }}
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        {(onUpdateQuestionImage || onDeleteQuestionImage) && (
                                          <div
                                            style={{ fontFamily: "'Vazirmatn', sans-serif" }}
                                            className="no-print absolute top-1 right-1 z-10 flex items-center gap-0.5 bg-slate-900/90 text-white rounded px-1.5 py-0.5 text-[10px] shadow opacity-0 group-hover/qimg:opacity-100 transition-opacity"
                                          >
                                            {onUpdateQuestionImage && (
                                              <>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    onUpdateQuestionImage(q.id, img.id, { align: 'right' })
                                                  }
                                                  className={`p-0.5 rounded cursor-pointer ${
                                                    img.align === 'right' ? 'text-sky-300' : 'hover:text-sky-200'
                                                  }`}
                                                >
                                                  <AlignRight className="w-3 h-3" />
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    onUpdateQuestionImage(q.id, img.id, { align: 'center' })
                                                  }
                                                  className={`p-0.5 rounded cursor-pointer ${
                                                    img.align === 'center' ? 'text-sky-300' : 'hover:text-sky-200'
                                                  }`}
                                                >
                                                  <AlignCenter className="w-3 h-3" />
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    onUpdateQuestionImage(q.id, img.id, { align: 'left' })
                                                  }
                                                  className={`p-0.5 rounded cursor-pointer ${
                                                    img.align === 'left' ? 'text-sky-300' : 'hover:text-sky-200'
                                                  }`}
                                                >
                                                  <AlignLeft className="w-3 h-3" />
                                                </button>
                                                <span className="text-slate-500 px-0.5">|</span>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    onUpdateQuestionImage(q.id, img.id, {
                                                      width: Math.max(40, stackW - 25),
                                                    })
                                                  }
                                                  className="px-1 font-bold hover:text-sky-300 cursor-pointer"
                                                >
                                                  −
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    onUpdateQuestionImage(q.id, img.id, {
                                                      width: Math.min(540, stackW + 25),
                                                    })
                                                  }
                                                  className="px-1 font-bold hover:text-sky-300 cursor-pointer"
                                                >
                                                  +
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => setEditingCaptionKey(capKey)}
                                                  className="px-1 text-sky-200 hover:text-white cursor-pointer"
                                                >
                                                  زیرنویس
                                                </button>
                                              </>
                                            )}
                                            {onReplaceQuestionImage && (
                                              <button
                                                type="button"
                                                onClick={() => onReplaceQuestionImage(q.id, img.id)}
                                                className="inline-flex items-center gap-0.5 px-1 text-amber-300 hover:text-white cursor-pointer"
                                                title="تغییر / جایگزینی این تصویر"
                                              >
                                                <RefreshCw className="w-2.5 h-2.5" />
                                                <span>تغییر</span>
                                              </button>
                                            )}
                                            {onDeleteQuestionImage && (
                                              <button
                                                type="button"
                                                onClick={() => onDeleteQuestionImage(q.id, img.id)}
                                                className="p-0.5 text-red-300 hover:text-red-100 cursor-pointer"
                                              >
                                                <Trash2 className="w-3 h-3" />
                                              </button>
                                            )}
                                          </div>
                                        )}
                                        <div className="relative w-full">
                                          <img
                                            src={img.dataUrl}
                                            alt={img.name}
                                            className="w-full h-auto block border-0 outline-none shadow-none"
                                          />
                                          {onReplaceQuestionImage && isPlaceholderImageDataUrl(img.dataUrl) && (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                onReplaceQuestionImage(q.id, img.id);
                                              }}
                                              style={{ fontFamily: "'Vazirmatn', sans-serif" }}
                                              className="no-print absolute bottom-1.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 bg-amber-600/95 hover:bg-amber-700 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow cursor-pointer whitespace-nowrap"
                                            >
                                              <RefreshCw className="w-2.5 h-2.5" />
                                              <span>تغییر تصویر</span>
                                            </button>
                                          )}
                                        </div>
                                        <div className="w-full text-center">
                                          <InlineCaptionControl
                                            caption={img.caption || ''}
                                            captionAlign={img.captionAlign}
                                            interactive={Boolean(onUpdateQuestionImage)}
                                            isEditing={editingCaptionKey === capKey}
                                            onStartEditing={() => setEditingCaptionKey(capKey)}
                                            onStopEditing={() => setEditingCaptionKey(null)}
                                            onChange={
                                              onUpdateQuestionImage
                                                ? (val) =>
                                                    onUpdateQuestionImage(q.id, img.id, { caption: val })
                                                : undefined
                                            }
                                          />
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        ) : null;

                      if (isBesideLayout) {
                        return (
                          <div className="flex flex-col sm:flex-row items-start gap-4 pt-0.5">
                            <div className="shrink-0 max-w-full">{imagesSection}</div>
                            {renderAfterTextBlock()}
                          </div>
                        );
                      }

                      return (
                        <>
                          {imagesSection}
                          {renderAfterTextBlock()}
                        </>
                      );
                    })()}

                    {/* Embedded Inline-Editable Question Tables */}
                    {(q.tables ?? []).length > 0 && (
                      <div className="space-y-2 py-0.5">
                        {(q.tables ?? []).map((tbl, tblIdx) => (
                          <InlineEditableQuestionTable
                            key={tbl.id}
                            questionId={q.id}
                            table={tbl}
                            onUpdateCell={onUpdateQuestionTableCell}
                            onEditTableModal={
                              onEditInlineTable && !q.id.startsWith('__bank_preview__')
                                ? () => {
                                    onEditInlineTable(q.id, 'prompt', tblIdx, {
                                      rows: tbl.cells.length,
                                      cols: Math.max(1, tbl.cells[0]?.length || 1),
                                      widthPercent: tbl.widthPercent || 100,
                                      align: tbl.align || 'center',
                                      cellAlign: tbl.cellAlign || 'center',
                                      headerRow: Boolean(tbl.headerRow),
                                      direction: tbl.direction || 'rtl',
                                      outerBorder: tbl.outerBorder !== false,
                                      innerBorder: tbl.innerBorder !== false,
                                      cells: tbl.cells,
                                    });
                                  }
                                : undefined
                            }
                          />
                        ))}
                      </div>
                    )}
                    </>

                    {/* True / False options are intentionally hidden on exam sheets */}

                    {/* Multiple Choice Options (only render filled options; hide completely if all empty) */}
                    {(() => {
                      if (q.optionStyle === 'none' || isTrueFalse) return null;
                      const visibleOptIndices = q.options
                        .map((opt, idx) => ((opt || '').trim() !== '' || Boolean(optImages[idx]) ? idx : -1))
                        .filter((idx) => idx >= 0);
                      if (visibleOptIndices.length === 0) return null;
                      const effectiveOptGridClass =
                        layout === 'row'
                          ? visibleOptIndices.length === 1
                            ? 'flex flex-col'
                            : visibleOptIndices.length === 2
                              ? 'grid grid-cols-2 gap-x-4'
                              : visibleOptIndices.length === 3
                                ? 'grid grid-cols-3 gap-x-3'
                                : 'grid grid-cols-4 gap-x-2.5'
                          : layout === 'grid'
                            ? visibleOptIndices.length === 1
                              ? 'flex flex-col'
                              : 'grid grid-cols-2 gap-x-4'
                            : 'flex flex-col';
                      return (
                      <div
                        dir={isEnOptions ? 'ltr' : 'rtl'}
                        style={{
                          lineHeight: optLineHeight,
                          paddingTop: `${densityMetrics.optionGapPx}px`,
                          rowGap: `${Math.max(2, Math.round(densityMetrics.optionGapPx + clampSpacingOffset(header.optionLineSpacing) * 8))}px`,
                        }}
                        className={`${effectiveOptGridClass} ${
                          isEnOptions ? 'font-courier text-left text-[10pt]' : 'font-bmitra text-right'
                        }`}
                      >
                        {visibleOptIndices.map((optIdx) => {
                          const opt = q.options[optIdx] || '';
                          const normalizedOpt = autoWrapBareLatex(opt);
                          const optHasMath = hasMathFormula(normalizedOpt);
                          const optIsEn = isPrimarilyEnglish(normalizedOpt) && !optHasMath;
                          const oImg = optImages[optIdx];
                          const optMaxW = layout === 'row' ? 115 : layout === 'grid' ? 210 : 260;
                          const isCorrectChoice = showInlineKey && q.answer?.correctOption === optIdx;
                          return (
                            <div
                              key={optIdx}
                              style={
                                isCorrectChoice
                                  ? {
                                      WebkitPrintColorAdjust: 'exact',
                                      printColorAdjust: 'exact',
                                    }
                                  : undefined
                              }
                              className={`flex flex-col items-start gap-1 ${
                                isCorrectChoice
                                  ? 'bg-[#dcfce7] border border-[#16a34a] text-[#14532d] font-bold rounded-md px-2 py-0.5'
                                  : ''
                              }`}
                            >
                              <div className="flex items-baseline gap-1.5 justify-start w-full">
                                <span
                                  className={`font-bold shrink-0 ${
                                    isEnOptions ? 'font-courier text-[10pt]' : 'font-bmitra'
                                  }`}
                                >
                                  {labels[optIdx]}
                                </span>
                                {opt.trim() ? (
                                  optIsEn && !hasExplicitBoldMarkup(opt) && !/__/.test(opt) && !opt.includes('[[TABLE') && !optHasMath ? (
                                    <bdi
                                      dir="ltr"
                                      className="font-courier text-[10pt] font-semibold whitespace-pre-wrap"
                                    >
                                      {opt}
                                    </bdi>
                                  ) : (
                                    <span className="whitespace-pre-wrap w-full">
                                      <RichText
                                        text={normalizedOpt}
                                        defaultBold={isCorrectChoice}
                                        forceEnglish={optIsEn && !optHasMath}
                                        useEnglishDigits={useEnglishDigits}
                                        onClickInlineTable={
                                          onEditInlineTable
                                            ? (tIdx, spec) =>
                                                onEditInlineTable(
                                                  q.id,
                                                  'option',
                                                  tIdx,
                                                  spec,
                                                  optIdx
                                                )
                                            : undefined
                                        }
                                        onClickMath={
                                          onEditFormula && !q.id.startsWith('__bank_preview__')
                                            ? (mIdx, lx, disp) =>
                                                onEditFormula(
                                                  q.id,
                                                  'option',
                                                  mIdx,
                                                  lx,
                                                  disp,
                                                  optIdx
                                                )
                                            : undefined
                                        }
                                      />
                                    </span>
                                  )
                                ) : null}
                              </div>
                              {oImg && (
                                <div style={{ maxWidth: `${Math.min(optMaxW, oImg.width || optMaxW)}px` }}>
                                  <img
                                    src={oImg.dataUrl}
                                    alt={oImg.name}
                                    className="max-w-full h-auto block border-0"
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      );
                    })()}

                    {/* Inline Answer Key Box (پاسخ کلیدی) for blanks / descriptive / notes */}
                    {inlineKeyBoxText && (
                      <div
                        dir="rtl"
                        style={{
                          WebkitPrintColorAdjust: 'exact',
                          printColorAdjust: 'exact',
                        }}
                        className="mt-1.5 px-2.5 py-1.5 rounded-md border border-[#34d399] bg-[#ecfdf5] text-[#065f46] text-[12.5px] leading-relaxed text-right whitespace-pre-wrap"
                      >
                        <span className="font-bold ml-1">
                          {q.optionStyle !== 'none' ? 'نکته کلیدی:' : 'پاسخ کلیدی:'}
                        </span>
                        <RichText text={inlineKeyBoxText} defaultBold={false} />
                      </div>
                    )}

                    {/* Blank space / Dotted lines / Boxed Answer */}
                    {q.blankLines > 0 &&
                      (useBoxedAnswer ? (
                        <div
                          style={{ minHeight: `${Math.max(44, q.blankLines * 22)}px` }}
                          className="mt-2 border border-slate-400 rounded-lg bg-white"
                          aria-hidden="true"
                        />
                      ) : useModernBlanks ? (
                        <div className="mt-2" aria-hidden="true">
                          {Array.from({ length: q.blankLines }, (_, idx) => (
                            <div
                              key={idx}
                              className="h-[22px] border-b border-dotted border-slate-500 w-full"
                            />
                          ))}
                        </div>
                      ) : (
                        <div style={{ height: `${q.blankLines * 18}px` }} aria-hidden="true" />
                      ))}
                  </>
                );
              };

              const headerElement = page.showSchoolHeader ? (
                <div data-pdf-header="1">
                  <SchoolHeaderTable
                    header={header}
                    pageNumberLabel={pageNumLabel}
                    totalPagesLabel={totalPagesLabel}
                    questionCount={questions.length}
                    totalScoreLabel={totalScore}
                  />
                </div>
              ) : null;

              // Modern non-table templates (circle_num, rounded_card, academic_double_rule, minimal_dashed_box, timeline_modern)
              if (isModern && !isModernTableTpl) {
                const bodyContent = (
                  <div
                    data-pdf-modern-wrap="1"
                    className={tpl === 'timeline_modern' ? 'border-r-2 border-slate-900 pr-[18px] mr-[12px] relative' : ''}
                  >
                    {headerElement}
                    <div data-pdf-modern-list="1">
                      {page.items.map(({ question: q, globalIndex }) => {
                        const isSelected = selectedQuestionId === q.id;
                        const isEditing = editingQuestionId === q.id;
                        const isBankPreview = q.id.startsWith('__bank_preview__');
                        const isDraftPreview = q.id.startsWith('__draft_');
                        const isDragOver = dragOverQuestionId === q.id;
                        const isDraggingSelf = draggingSheetQId === q.id;
                        const dropPos = sheetDropTarget?.qId === q.id ? sheetDropTarget.position : null;
                        const canDragReorder = !isBankPreview && !isDraftPreview && Boolean(onReorderQuestion);
                        const qInner = renderQuestionBodyInner(
                          q,
                          globalIndex,
                          isDragOver,
                          true,
                          tpl === 'minimal_dashed_box'
                        );

                        const commonProps = {
                          'data-q-row-id': q.id,
                          draggable: canDragReorder,
                          onDragStart: (e: React.DragEvent<HTMLDivElement>) =>
                            canDragReorder && handleRowDragStart(e, q.id),
                          onDragOver: (e: React.DragEvent<HTMLDivElement>) =>
                            !isBankPreview && handleRowDragOver(e, q.id),
                          onDragLeave: (e: React.DragEvent<HTMLDivElement>) =>
                            !isBankPreview && handleRowDragLeave(e, q.id),
                          onDrop: (e: React.DragEvent<HTMLDivElement>) =>
                            !isBankPreview && handleRowDrop(e, q.id, globalIndex),
                          onDragEnd: handleRowDragEnd,
                          onClick: () => !isBankPreview && onSelectQuestion?.(q.id),
                          title: canDragReorder ? 'کلیک برای ویرایش · بکشید برای تغییر ترتیب سوال روی برگه' : undefined,
                          className: `print-avoid-break transition-all ${
                            !isBankPreview && onSelectQuestion ? 'cursor-pointer hover:bg-sky-50/40' : ''
                          } ${
                            isBankPreview
                              ? 'bg-teal-50/60'
                              : isEditing
                                ? 'bg-sky-50/80 ring-2 ring-sky-500/80 print:bg-transparent print:ring-0'
                                : isSelected
                                  ? 'bg-sky-50/50 print:bg-transparent'
                                  : ''
                          } ${isDraggingSelf ? 'opacity-45' : ''} ${
                            dropPos === 'before'
                              ? 'shadow-[inset_0_3px_0_0_#0284c7]'
                              : dropPos === 'after'
                                ? 'shadow-[inset_0_-3px_0_0_#0284c7]'
                                : ''
                          }`,
                        };

                        if (tpl === 'classic_circle_num') {
                          return (
                            <div
                              key={q.id}
                              {...commonProps}
                              className={`${commonProps.className} flex items-start gap-3 py-2.5 px-1 border-b border-slate-300`}
                            >
                              <div className="w-7 h-7 rounded-full border-[1.5px] border-black flex items-center justify-center font-bold text-[13px] shrink-0 mt-0.5">
                                {resolveQuestionRowLabel(q, globalIndex, header, false)}
                              </div>
                              <div className="flex-1 min-w-0 text-[13.5px] leading-snug space-y-1.5 break-words [overflow-wrap:anywhere]">
                                {qInner}
                              </div>
                              <div className="w-[46px] border border-black text-center shrink-0">
                                <div className="border-b border-black bg-slate-50 text-[10.5px] font-bold py-0.5">
                                  بارم
                                </div>
                                <div className="py-1 font-bold text-[13px]">
                                  {toPersianDigits(q.score)}
                                </div>
                              </div>
                            </div>
                          );
                        }

                        if (tpl === 'modern_rounded_card') {
                          return (
                            <div
                              key={q.id}
                              {...commonProps}
                              className={`${commonProps.className} border border-slate-800 rounded-xl px-3.5 py-2.5 mb-2.5`}
                            >
                              <div className="flex items-start gap-2.5">
                                <div className="w-[26px] h-[26px] rounded-[7px] bg-slate-900 text-white flex items-center justify-center font-bold text-[13px] shrink-0">
                                  {resolveQuestionRowLabel(q, globalIndex, header, false)}
                                </div>
                                <div className="flex-1 min-w-0 text-[13.5px] leading-snug space-y-1.5 break-words [overflow-wrap:anywhere]">
                                  {qInner}
                                </div>
                                <div className="border border-slate-800 rounded-[7px] px-2 py-0.5 text-[11.5px] font-bold bg-slate-50 whitespace-nowrap shrink-0">
                                  {toPersianDigits(q.score)} نمره
                                </div>
                              </div>
                            </div>
                          );
                        }

                        if (tpl === 'academic_double_rule') {
                          return (
                            <div
                              key={q.id}
                              {...commonProps}
                              className={`${commonProps.className} flex items-start gap-2.5 py-2.5 px-1 border-b border-slate-300`}
                            >
                              <div className="text-[15px] font-extrabold min-w-[24px] text-right shrink-0">
                                {resolveQuestionRowLabel(q, globalIndex, header, false)}.
                              </div>
                              <div className="flex-1 min-w-0 text-[13.5px] leading-snug space-y-1.5 break-words [overflow-wrap:anywhere]">
                                {qInner}
                              </div>
                              <div className="border-r-2 border-black pr-2 min-w-[44px] text-center shrink-0">
                                <div className="text-[10px] font-bold text-slate-600">بارم</div>
                                <div className="text-[13.5px] font-extrabold">
                                  {toPersianDigits(q.score)}
                                </div>
                              </div>
                            </div>
                          );
                        }

                        if (tpl === 'minimal_dashed_box') {
                          return (
                            <div
                              key={q.id}
                              {...commonProps}
                              className={`${commonProps.className} py-2.5 px-0.5 border-b border-slate-200`}
                            >
                              <div className="flex items-center justify-between mb-1.5">
                                <span className="border border-black rounded-full px-2.5 py-0.5 text-[12px] font-bold">
                                  سؤال {resolveQuestionRowLabel(q, globalIndex, header, false)}
                                </span>
                                <span className="text-[12px] font-bold text-slate-800">
                                  {toPersianDigits(q.score)} نمره
                                </span>
                              </div>
                              <div className="text-[13.5px] leading-snug space-y-1.5 break-words [overflow-wrap:anywhere]">
                                {qInner}
                              </div>
                            </div>
                          );
                        }

                        // timeline_modern
                        return (
                          <div
                            key={q.id}
                            {...commonProps}
                            className={`${commonProps.className} relative pt-2 pb-3 border-b border-dashed border-slate-300`}
                          >
                            <div className="absolute -right-[32px] top-2 w-[26px] h-[26px] rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-[12.5px]">
                              {resolveQuestionRowLabel(q, globalIndex, header, false)}
                            </div>
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="flex-1 min-w-0 text-[13.5px] leading-snug space-y-1.5 break-words [overflow-wrap:anywhere]">
                                {qInner}
                              </div>
                              <span className="border border-slate-900 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold whitespace-nowrap shrink-0">
                                {toPersianDigits(q.score)} نمره
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {page.showFooterRow && (
                      <div
                        data-pdf-footer="1"
                        className="mt-3 pt-2 border-t-[1.5px] border-slate-900 flex items-center justify-between font-bold text-[13px]"
                      >
                        <span>{toPersianDigits(header.footerMessage)}</span>
                        <span>جمع کل بارم: {totalScore} نمره</span>
                      </div>
                    )}
                  </div>
                );
                return bodyContent;
              }

              // Table-based templates: 3 classic templates + formal_double_frame + formal_side_student
              const tableNode = (
                <table
                  data-pdf-qtable="1"
                  className={`w-full table-fixed border-collapse text-[11.5pt] leading-[1.18] ${
                    tpl === 'formal_double_frame'
                      ? 'border-t border-black'
                      : `border-x border-b border-black ${page.showSchoolHeader ? '' : 'border-t'}`
                  }`}
                >
                  <colgroup>
                    <col style={{ width: '5.2%' }} />
                    <col style={{ width: '89%' }} />
                    <col style={{ width: '5.8%' }} />
                  </colgroup>

                  {page.showTitleRow && (
                    <thead>
                      <tr className="bg-slate-50/70 text-[11pt]">
                        <th className="border-l border-b border-black py-[3pt] px-1 text-center font-bold">
                          ردیف
                        </th>
                        <th className="border-l border-b border-black py-[3pt] px-2 text-center font-bold">
                          <MixedText
                            text={isModernTableTpl ? 'سؤال / پاسخ' : questionsColTitle}
                          />
                        </th>
                        <th className="border-b border-black py-[3pt] px-1 text-center font-bold">
                          {tpl === 'highschool' || isModernTableTpl ? 'بارم' : 'نمره'}
                        </th>
                      </tr>
                    </thead>
                  )}

                  <tbody>
                    {page.items.map(({ question: q, globalIndex }, rowIdx) => {
                      const isSelected = selectedQuestionId === q.id;
                      const isEditing = editingQuestionId === q.id;
                      const isBankPreview = q.id.startsWith('__bank_preview__');
                      const isDraftPreview = q.id.startsWith('__draft_');
                      const isDragOver = dragOverQuestionId === q.id;
                      const isDraggingSelf = draggingSheetQId === q.id;
                      const dropPos = sheetDropTarget?.qId === q.id ? sheetDropTarget.position : null;
                      const canDragReorder = !isBankPreview && !isDraftPreview && Boolean(onReorderQuestion);
                      const isLastRowWithoutFooter =
                        !page.showFooterRow && rowIdx === page.items.length - 1;

                      return (
                        <tr
                          key={q.id}
                          data-q-row-id={q.id}
                          draggable={canDragReorder}
                          onDragStart={(e) => canDragReorder && handleRowDragStart(e, q.id)}
                          onClick={() => !isBankPreview && onSelectQuestion?.(q.id)}
                          onDragOver={(e) => !isBankPreview && handleRowDragOver(e, q.id)}
                          onDragLeave={(e) => !isBankPreview && handleRowDragLeave(e, q.id)}
                          onDrop={(e) => !isBankPreview && handleRowDrop(e, q.id, globalIndex)}
                          onDragEnd={handleRowDragEnd}
                          className={`group/qrow print-avoid-break transition-all ${
                            !isBankPreview && onSelectQuestion ? 'cursor-pointer hover:bg-sky-50/40' : ''
                          } ${
                            isBankPreview
                              ? 'bg-teal-50/60'
                              : isEditing
                                ? 'bg-sky-50/80 outline-2 outline-sky-500/80 print:bg-transparent print:outline-0'
                                : isSelected
                                  ? 'bg-sky-50/50 print:bg-transparent'
                                  : ''
                          } ${
                            isDragOver ? 'bg-sky-100/70 outline-2 outline-dashed outline-sky-600' : ''
                          } ${isDraggingSelf ? 'opacity-45' : ''} ${
                            dropPos === 'before'
                              ? 'shadow-[inset_0_3px_0_0_#0284c7]'
                              : dropPos === 'after'
                                ? 'shadow-[inset_0_-3px_0_0_#0284c7]'
                                : ''
                          }`}
                        >
                          <td
                            title={canDragReorder ? 'بکشید برای تغییر ترتیب سوال روی برگه' : undefined}
                            style={{ paddingTop: `${densityMetrics.cellPadYPt}pt`, paddingBottom: `${densityMetrics.cellPadYPt}pt` }}
                            className={`border-l border-black px-1 text-center align-middle font-bold ${
                              canDragReorder ? 'cursor-grab active:cursor-grabbing' : ''
                            } ${
                              tpl === 'formal_side_student' ? 'bg-slate-100' : ''
                            } ${isLastRowWithoutFooter ? '' : 'border-b'}`}
                          >
                            <div>{resolveQuestionRowLabel(q, globalIndex, header, useEnglishDigits)}</div>
                            {canDragReorder && (
                              <div
                                aria-hidden="true"
                                className="no-print text-[10px] leading-none text-slate-300 group-hover/qrow:text-sky-600 transition-colors mt-0.5 select-none"
                              >
                                ⋮⋮
                              </div>
                            )}
                            {isBankPreview && (
                              <div
                                style={{ fontFamily: "'Vazirmatn', sans-serif" }}
                                className="no-print text-[9px] font-bold text-teal-700 mt-0.5 leading-tight"
                              >
                                بانک
                              </div>
                            )}
                          </td>

                          <td
                            style={{
                              paddingTop: `${densityMetrics.cellPadYPt}pt`,
                              paddingBottom: `${densityMetrics.cellPadYPt}pt`,
                              lineHeight: qLineHeight,
                            }}
                            className={`border-l border-black px-2.5 align-top space-y-0.5 break-words [overflow-wrap:anywhere] ${
                              isLastRowWithoutFooter ? '' : 'border-b'
                            }`}
                          >
                            {renderQuestionBodyInner(q, globalIndex, isDragOver, isModernTableTpl, false)}
                          </td>

                          <td
                            style={{ paddingTop: `${densityMetrics.cellPadYPt}pt`, paddingBottom: `${densityMetrics.cellPadYPt}pt` }}
                            className={`border-black px-1 text-center align-middle font-bold ${
                              isLastRowWithoutFooter ? '' : 'border-b'
                            }`}
                          >
                            {formatExamDigits(q.score, useEnglishDigits)}
                          </td>
                        </tr>
                      );
                    })}

                    {page.showFooterRow && (
                      <tr data-pdf-footer="1">
                        <td
                          className={`border-l border-black py-[3.5pt] px-1 ${
                            tpl === 'formal_side_student' ? 'bg-slate-100' : ''
                          }`}
                        />
                        <td className="border-l border-black py-[3.5pt] px-2 font-bold">
                          {tpl === 'highschool' || isModernTableTpl ? (
                            <div className="flex items-center justify-between gap-2">
                              <span className="flex-1 text-center">
                                {toPersianDigits(header.footerMessage)}
                              </span>
                              <span className="whitespace-nowrap">جمع بارم :</span>
                            </div>
                          ) : (
                            <div className="text-center">{toPersianDigits(header.footerMessage)}</div>
                          )}
                        </td>
                        <td className="py-[3.5pt] px-1 text-center font-bold">{totalScore}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              );

              if (tpl === 'formal_double_frame') {
                return (
                  <div>
                    <div className="text-left text-[11px] font-bold text-slate-800 mb-1">
                      صفحه {toPersianDigits(pageNumLabel)} از {toPersianDigits(totalPagesLabel)}
                    </div>
                    <div className="border-[1.5px] border-black p-[3px]">
                      <div className="border border-black">
                        {headerElement}
                        {tableNode}
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <>
                  {headerElement}
                  {tableNode}
                </>
              );
            })()}

            </div>
          </div>
        );
      })}
    </div>
  );
});

function renderMixedHtml(text: string): string {
  return renderRichTextToHtml(text, { defaultBold: true });
}

function renderCaptionHtml(
  caption: string,
  captionAlign?: 'auto' | 'right' | 'center' | 'left'
): string {
  const trimmed = caption.trim();
  if (!trimmed) return '';
  const explicitAlign =
    captionAlign === 'right' || captionAlign === 'center' || captionAlign === 'left'
      ? captionAlign
      : null;
  const autoIsEn =
    (isPrimarilyEnglish(trimmed) || /^[0-9.\s_\-:()]+$/.test(trimmed)) && !hasMathFormula(trimmed);
  const useEnOrLeft = explicitAlign === 'left' || (!explicitAlign && autoIsEn);
  const cssAlign = explicitAlign || (useEnOrLeft ? 'left' : 'center');
  if (useEnOrLeft) {
    const enText = formatExamDigits(trimmed, true);
    return `<div dir="ltr" style="text-align:${cssAlign};unicode-bidi:isolate;font-weight:normal;" class="q-img-caption q-img-caption-en">${renderRichTextToHtml(enText, {
      defaultBold: false,
      forceEnglish: true,
      useEnglishDigits: true,
    })}</div>`;
  }
  return `<div dir="rtl" style="text-align:${cssAlign};font-weight:normal;" class="q-img-caption">${renderRichTextToHtml(trimmed, {
    defaultBold: false,
  })}</div>`;
}

function renderQuestionTablesHtml(tables?: QuestionTable[]): string {
  if (!tables || tables.length === 0) return '';
  return tables
    .map((tbl) => {
      const widthPct = Math.min(100, Math.max(25, tbl.widthPercent || 100));
      const isLtr = tbl.direction === 'ltr';
      const hasOuter = tbl.outerBorder !== false;
      const hasInner = tbl.innerBorder !== false;
      const explicitCa =
        tbl.cellAlign === 'right' || tbl.cellAlign === 'center' || tbl.cellAlign === 'left'
          ? tbl.cellAlign
          : null;
      const effTblCells =
        !tbl.headerRow && tbl.cells.length > 1 && isDummyHeaderRow(tbl.cells[0])
          ? tbl.cells.slice(1)
          : tbl.cells;
      const rowCount = effTblCells.length;
      const alignCls =
        tbl.align === 'right'
          ? 'align-right'
          : tbl.align === 'left'
            ? 'align-left'
            : 'align-center';
      const rowsHtml = effTblCells
        .map((row, rIdx) => {
          const isHeader = Boolean(tbl.headerRow && rIdx === 0);
          const colCount = row.length;
          const tds = row
            .map((cell, cIdx) => {
              const textOnly = stripInlineCellImages(cell);
              const cellIsEn = isLtr || (isPrimarilyEnglish(textOnly) && !hasMathFormula(textOnly));
              const cellTextAlign = explicitCa || (isLtr && !isHeader ? 'left' : 'center');
              const useEnCellDigits = isLtr || cellIsEn || cellTextAlign === 'left';
              const content = cell.trim()
                ? renderRichTextToHtml(useEnCellDigits ? formatExamDigits(cell, true) : cell, {
                    defaultBold: isHeader && !hasExplicitBoldMarkup(cell),
                    forceEnglish: cellIsEn,
                    useEnglishDigits: useEnCellDigits,
                  })
                : '&nbsp;';
              const bTop = rIdx === 0 ? (hasOuter ? '1px solid #000' : 'none') : hasInner ? '1px solid #000' : 'none';
              const bBottom = rIdx === rowCount - 1 ? (hasOuter ? '1px solid #000' : 'none') : hasInner ? '1px solid #000' : 'none';
              const bStart = cIdx === 0 ? (hasOuter ? '1px solid #000' : 'none') : hasInner ? '1px solid #000' : 'none';
              const bEnd = cIdx === colCount - 1 ? (hasOuter ? '1px solid #000' : 'none') : hasInner ? '1px solid #000' : 'none';
              const bRight = isLtr ? bEnd : bStart;
              const bLeft = isLtr ? bStart : bEnd;
              const borderStyle = `border-top:${bTop};border-bottom:${bBottom};border-right:${bRight};border-left:${bLeft};text-align:${cellTextAlign};`;
              return `<td${isHeader ? ' class="qt-hdr"' : ''} dir="${cellIsEn ? 'ltr' : 'rtl'}" style="${borderStyle}">${content}</td>`;
            })
            .join('');
          return `<tr>${tds}</tr>`;
        })
        .join('');
      return `<div class="q-tbl-wrap ${alignCls}"><table dir="${isLtr ? 'ltr' : 'rtl'}" class="q-inline-tbl" style="width:${widthPct}%;border:none;"><tbody>${rowsHtml}</tbody></table></div>`;
    })
    .join('');
}

export function buildHeaderTableHtml(
  header: ExamHeaderConfig,
  pageNumLabel: string,
  totalPagesLabel: string,
  sheetTitleOverride?: string,
  questionCount?: number,
  totalScoreLabel?: string
): string {
  if (isModernSheetTemplate(header.headerTemplate)) {
    const effectiveHeader = sheetTitleOverride
      ? { ...header, examTitleAndYear: sheetTitleOverride }
      : header;
    return buildModernHeaderHtml(
      effectiveHeader,
      pageNumLabel,
      totalPagesLabel,
      questionCount,
      totalScoreLabel
    );
  }
  if (header.headerTemplate === 'logo_exam') {
    const brandTitle = (header.logoBrandTitle || header.schoolAndShift || 'نام مدرسه / آموزشگاه').trim();
    const brandSub = (header.logoBrandSubtitle || header.districtOffice || '').trim();
    const badgeText = (header.examBadgeText || header.examTitleAndYear || 'امتحان شماره ۱').trim();
    const sheetSubtitle = (sheetTitleOverride || 'برگه سوالات امتحانی').trim();
    const noticeText =
      header.headerNoticeText !== undefined ? header.headerNoticeText : DEFAULT_HEADER_NOTICE_TEXT;
    const fieldLabel = (header.fieldOfStudy || '').trim();
    const gradeLabel = (header.gradeLevel || '').trim().replace(/^پایه\s*/, '');
    const classLabel = (header.className || '').trim().replace(/^کلاس\s*/, '');

    const logoHtml = header.logoDataUrl
      ? `<img src="${escapeHtml(header.logoDataUrl)}" alt="لوگو" class="lg-logo-img" />`
      : `<div class="lg-logo-placeholder">محل<br/>لوگو</div>`;
    const bottomRightHtml = fieldLabel
      ? `رشته: ${escapeHtml(toPersianDigits(fieldLabel))}`
      : 'رشته:';
    const gradeClassCombo = [
      gradeLabel ? `پایه ${escapeHtml(toPersianDigits(gradeLabel))}` : '',
      classLabel ? `کلاس ${escapeHtml(toPersianDigits(classLabel))}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const col3Html = gradeClassCombo ? gradeClassCombo : 'پایه:';
    const noticeHtml = noticeText.trim()
      ? `<div class="lg-notice">${escapeHtml(toPersianDigits(noticeText))}</div>`
      : '';

    return `
    <div class="lg-hdr">
      <div class="lg-top">
        <div class="lg-col-right">
          <div class="lg-brand-row">
            ${logoHtml}
            <div class="lg-brand-texts">
              <div class="lg-brand-title">${escapeHtml(toPersianDigits(brandTitle))}</div>
              ${brandSub ? `<div class="lg-brand-sub">${escapeHtml(toPersianDigits(brandSub))}</div>` : ''}
            </div>
          </div>
          <div class="lg-field-line">${bottomRightHtml}</div>
        </div>
        <div class="lg-col-center">
          <div class="lg-basme">باسمه تعالی</div>
          <div class="lg-center-mid">
            <div class="lg-dark-badge">${renderSafeExamTitleHtml(badgeText)}</div>
            <div class="lg-sheet-sub">${escapeHtml(toPersianDigits(sheetSubtitle))}</div>
          </div>
          <div class="lg-pages-line">تعداد صفحه: ${escapeHtml(toPersianDigits(totalPagesLabel))}</div>
        </div>
        <div class="lg-col-left">
          <div>
            <div>شماره داوطلب:</div>
            <div class="lg-id-box"></div>
          </div>
          <div class="lg-student-lines">
            <div>${escapeHtml(toPersianDigits(header.seatLabel || 'شماره صندلی'))}:</div>
            <div>نام:</div>
            <div>نام خانوادگی:</div>
          </div>
        </div>
      </div>
      <table class="lg-strip">
        <colgroup>
          <col style="width:24%"><col style="width:28%"><col style="width:24%"><col style="width:24%">
        </colgroup>
        <tbody>
          <tr>
            <td class="right nowrap">تاریخ آزمون: ${renderSafeDateHtml(header.examDate)}</td>
            <td class="center">${renderMixedHtml(header.courseName || '')}</td>
            <td class="center nowrap">${col3Html}</td>
            <td class="right nowrap">ساعت شروع: ${escapeHtml(toPersianDigits(header.startTime || ''))}</td>
          </tr>
        </tbody>
      </table>
      ${noticeHtml}
    </div>`;
  }

  if (header.headerTemplate === 'highschool') {
    const shiftVal = header.examShift !== undefined ? header.examShift : 'صبح / عصر';
    const ansVal = header.answerSheetText !== undefined ? header.answerSheetText : 'دارد / ندارد';
    const stampLabel = header.stampText?.trim() || 'مهر دبیرستان';
    const seatLabel = header.seatLabel?.trim() || 'شماره صندلی';
    const gradingDate = (header.gradingDate ?? '').trim();
    const gradingDateHtml = gradingDate ? ` ${renderSafeDateHtml(gradingDate)}` : '';
    const examTitleHtml = header.examTitleAndYear?.trim()
      ? `<div style="font-size:12.5px;">${renderSafeExamTitleHtml(header.examTitleAndYear)}</div>`
      : '';

    const gModeHs = resolveGraderRowMode(header);
    const graderBlockHtml =
      gModeHs === 'double'
        ? `
      <div class="hs-grader">
        <div class="hs-grader-half hs-grader-divider">
          <div class="hs-grader-row"><span>نمره با عدد :</span><span>نمره با حروف :</span></div>
          <div class="hs-grader-row"><span>مصحح :</span><span class="nowrap">تاریخ و امضاء :${gradingDateHtml}</span></div>
        </div>
        <div class="hs-grader-half">
          <div class="hs-grader-row"><span>نمره با عدد :</span><span>نمره با حروف :</span></div>
          <div class="hs-grader-row"><span>تصحیح دوم :</span><span class="nowrap">تاریخ و امضاء :${gradingDateHtml}</span></div>
        </div>
      </div>`
        : gModeHs === 'single'
          ? `
      <div class="hs-grader" style="display:flex;justify-content:center;padding:4px 12px;">
        <div style="width:65%;">
          <div class="hs-grader-row" style="text-align:center;"><span>نمره با عدد :</span><span>نمره با حروف :</span></div>
          <div class="hs-grader-row" style="text-align:center;"><span>نام مصحح :</span><span class="nowrap">تاریخ و امضاء :${gradingDateHtml}</span></div>
        </div>
      </div>`
          : '';

    return `
    <div class="hs-hdr">
      <div class="hs-top">
        <div class="hs-seat-col">
          <div>${escapeHtml(toPersianDigits(seatLabel))}</div>
          <div class="hs-seat-box"></div>
        </div>
        <div class="hs-title-col">
          <div>${escapeHtml(toPersianDigits(header.provinceOffice))}</div>
          <div>${escapeHtml(toPersianDigits(header.districtOffice))}</div>
          <div>${escapeHtml(toPersianDigits(header.schoolAndShift))}</div>
          ${examTitleHtml}
        </div>
        <div class="hs-stamp-col">
          <div class="hs-stamp-box">${escapeHtml(stampLabel)}</div>
        </div>
      </div>
      <div class="hs-info">
        <table class="hs-info-tbl">
          <colgroup>
            <col style="width:31%"><col style="width:38%"><col style="width:31%">
          </colgroup>
          <tbody>
            <tr>
              <td class="right">نام و نام خانوادگی :</td>
              <td class="center">نام درس : ${renderMixedHtml(header.courseName)}</td>
              <td class="right"></td>
            </tr>
            <tr>
              <td class="right"><span style="display:inline-block;margin-left:8px;">پایه : ${escapeHtml(toPersianDigits(header.gradeLevel ?? ''))}</span>${header.className?.trim() ? `<span style="display:inline-block;margin-left:8px;">کلاس : ${escapeHtml(toPersianDigits(header.className.trim()))}</span>` : ''}<span>رشته : ${escapeHtml(toPersianDigits(header.fieldOfStudy ?? ''))}</span></td>
              <td class="center nowrap">تاریخ امتحان : ${renderSafeDateHtml(resolveExamDateDisplay(header.examDate))}</td>
              <td class="right nowrap">مدت امتحان : ${escapeHtml(toPersianDigits(header.duration))}</td>
            </tr>
            <tr>
              <td class="right">نوبت : ${escapeHtml(toPersianDigits(shiftVal))}</td>
              <td class="center nowrap">ساعت شروع امتحان : ${escapeHtml(toPersianDigits(header.startTime))}</td>
              <td class="right">دبیر درس : ${escapeHtml(toPersianDigits(header.teacherName))}</td>
            </tr>
            <tr>
              <td class="right">طراح سوال : ${escapeHtml(toPersianDigits(header.questionDesigner ?? ''))}</td>
              <td class="center nowrap">تعداد صفحه : ${escapeHtml(toPersianDigits(totalPagesLabel))}</td>
              <td class="right"><div style="display:flex;justify-content:space-between;gap:6px;"><span class="nowrap">پاسخنامه : ${escapeHtml(toPersianDigits(ansVal))}</span><span class="nowrap">صفحه : ${escapeHtml(toPersianDigits(pageNumLabel))}</span></div></td>
            </tr>
          </tbody>
        </table>
      </div>
      ${graderBlockHtml}
    </div>`;
  }

  const gModeClassic = resolveGraderRowMode(header);
  const graderRowHtml =
    gModeClassic === 'double'
      ? `
      <tr>
        <td colspan="6" class="grader-cell">
          <table class="grader-table">
            <tr>
              <td class="grader-col"><div>نام مصحح :</div><div>تاریخ و امضاء:</div></td>
              <td class="grader-col grader-divider"><div>نمره با عدد:</div><div>نمره با حروف:</div></td>
              <td class="grader-col"><div>نام مصحح :</div><div>تاریخ و امضاء:</div></td>
              <td class="grader-col"><div>نمره با عدد:</div><div>نمره با حروف:</div></td>
            </tr>
          </table>
        </td>
      </tr>`
      : gModeClassic === 'single'
        ? `
      <tr>
        <td colspan="6" class="grader-cell">
          <table class="grader-table" style="width:65%;margin:0 auto;">
            <tr>
              <td class="grader-col" style="text-align:center;"><div>نام مصحح :</div><div>تاریخ و امضاء:</div></td>
              <td class="grader-col" style="text-align:center;"><div>نمره با عدد:</div><div>نمره با حروف:</div></td>
            </tr>
          </table>
        </td>
      </tr>`
        : '';

  return `
    <table class="hdr-table">
      <colgroup>
        <col style="width:12%"><col style="width:16%"><col style="width:18%">
        <col style="width:18%"><col style="width:18%"><col style="width:18%">
      </colgroup>
      <tbody>
        <tr>
          <td class="right nowrap">نام :</td>
          <td></td>
          <td colspan="2" class="center">${escapeHtml(toPersianDigits(header.provinceOffice))}</td>
          <td class="center">${escapeHtml(toPersianDigits(header.seatLabel))}</td>
          <td rowspan="4" class="stamp">${escapeHtml(header.stampText)}</td>
        </tr>
        <tr>
          <td class="right nowrap">نام خانوادگی:</td>
          <td></td>
          <td colspan="2" class="center">${escapeHtml(toPersianDigits(header.districtOffice))}</td>
          <td rowspan="2"></td>
        </tr>
        <tr>
          <td class="right nowrap">پایه و رشته :</td>
          <td class="center">${escapeHtml(toPersianDigits([header.gradeLevel?.trim() || '', header.className?.trim() ? `کلاس ${header.className.trim().replace(/^کلاس\s*/, '')}` : '', header.fieldOfStudy?.trim() || ''].filter(Boolean).join(' - ')))}</td>
          <td colspan="2" class="center">${escapeHtml(toPersianDigits(header.schoolAndShift))}</td>
        </tr>
        <tr>
          <td class="right nowrap">نام درس:</td>
          <td class="center">${renderMixedHtml(header.courseName)}</td>
          <td colspan="2" class="center">${renderSafeExamTitleHtml(header.examTitleAndYear)}</td>
          <td class="center nowrap hdr-date">تاریخ : ${renderSafeDateHtml(header.examDate)}</td>
        </tr>
        <tr>
          <td class="right nowrap">نام دبیر:</td>
          <td class="center">${escapeHtml(toPersianDigits(header.teacherName))}</td>
          <td class="center">ساعت شروع : ${escapeHtml(toPersianDigits(header.startTime))}</td>
          <td class="center">مدت امتحان: ${escapeHtml(toPersianDigits(header.duration))}</td>
          <td class="center">تعداد صفحه : ${escapeHtml(toPersianDigits(totalPagesLabel))}</td>
          <td class="center">صفحه: ${escapeHtml(toPersianDigits(pageNumLabel))}</td>
        </tr>
        ${graderRowHtml}
      </tbody>
    </table>`;
}

export function generateStandaloneExamHtml(
  header: ExamHeaderConfig,
  questions: ExamQuestion[],
  showInlineKey = false
): string {
  const useEnglishDigits = isExamPureEnglish(questions, header);
  const dm = getExamDensityMetrics(header.examDensity);
  const qLineH = Number(Math.max(0.95, dm.baseLineHeight + clampSpacingOffset(header.questionLineSpacing)).toFixed(2));
  const optLineH = Number(Math.max(0.95, dm.baseOptionLineHeight + clampSpacingOffset(header.optionLineSpacing)).toFixed(2));
  const codeLineH = Number(Math.max(0.95, dm.baseCodeLineHeight + clampSpacingOffset(header.codeLineSpacing)).toFixed(2));
  const optRowGapPx = Math.max(2, Math.round(dm.optionGapPx + clampSpacingOffset(header.optionLineSpacing) * 8));
  const totalScore = computeTotalScore(questions, useEnglishDigits);
  const questionsColTitle = (header.questionsColumnTitle ?? '').trim() || 'سوالات';
  const legacyPageImages = header.pageImages ?? [];
  const pages = paginateExamQuestions(header, questions, showInlineKey);

  const tpl = header.headerTemplate || 'classic';
  const isModern = isModernSheetTemplate(tpl);
  const isModernTableTpl = tpl === 'formal_double_frame' || tpl === 'formal_side_student';

  const sheetsHtml = pages
    .map((page) => {
      const pageNumLabel =
        pages.length > 1 ? String(page.pageNumber) : header.pageNumber?.trim() || '1';
      const totalPagesLabel =
        pages.length > 1 ? String(pages.length) : header.totalPages?.trim() || '1';

      const pageImagesHtml =
        page.pageNumber === 1
          ? legacyPageImages
              .map(
                (img) =>
                  `<img class="page-img" src="${escapeHtml(img.dataUrl)}" alt="${escapeHtml(img.name)}" style="left:${img.x}%;top:${img.y}px;width:${img.width}px;" />`
              )
              .join('\n    ')
          : '';

      const headerTableHtml = page.showSchoolHeader
        ? buildHeaderTableHtml(
            header,
            pageNumLabel,
            totalPagesLabel,
            undefined,
            questions.length,
            totalScore
          )
        : '';

      const buildQuestionBodyHtml = (q: ExamQuestion) => {
        const promptIsEn = isPrimarilyEnglish(q.prompt);
        const labels = getOptionLabels(q.optionStyle);
        const allImgs = q.images ?? [];
        const qImages = allImgs.filter((im) => !im.slot || im.slot === 'question');
        const optImgs = [0, 1, 2, 3].map((i) => allImgs.find((im) => im.slot === `opt${i}`));
        const hasOptImgs = optImgs.some(Boolean);
        const rawLayout = resolveOptionLayout(q.optionLayout, q.options);
        const layout =
          hasOptImgs && q.optionLayout === 'auto' && rawLayout === 'row' ? 'grid' : rawLayout;
        const imgLayout = resolveQuestionImageLayout({ ...q, images: qImages });
        const isTrueFalse = isTrueFalseStyle(q.optionStyle);
        const isEnOptions = q.optionStyle === 'abcd_en' || q.optionStyle === 'tf_en';

        const promptHasBold = hasExplicitBoldMarkup(q.prompt);
        const promptHasMath = hasMathFormula(q.prompt) || hasMathFormula(autoWrapBareLatex(q.prompt));
        const rawMatchingHtml = renderMatchingBlockHtml(q.matching);
        const hasInlineMatchingExport =
          (q.prompt || '').includes('[[MATCHING]]') ||
          (q.codeBlock || '').includes('[[MATCHING]]') ||
          (q.afterImagesText || '').includes('[[MATCHING]]');
        const promptHtml = q.prompt.trim()
          ? `<div dir="${promptIsEn ? 'ltr' : 'rtl'}" class="${
              promptIsEn ? 'q-prompt-en' : 'q-prompt-fa'
            }${promptHasBold ? ' q-prompt-regular' : ''}">${q.prompt
              .split('\n')
              .map((rawLine) => {
                if (rawLine.trim() === '[[MATCHING]]') return rawMatchingHtml;
                const special = parsePromptSpecialLine(rawLine);
                const line = autoWrapBareLatex(special.text);
                const lineIsMathOnly = isMathOnlyLine(line);
                const lineIsEn =
                  special.tfKind === 'en'
                    ? true
                    : lineIsMathOnly
                      ? true
                      : !promptHasMath && (promptIsEn || isPrimarilyEnglish(line));
                const richHtml = renderRichTextToHtml(line, {
                  defaultBold: special.align === 'center' ? true : !promptHasBold && !lineIsEn,
                  forceEnglish: lineIsEn,
                  useEnglishDigits,
                });
                if (special.tfKind === 'fa' || special.tfKind === 'en') {
                  const isEnTf = special.tfKind === 'en';
                  return `<div dir="${isEnTf ? 'ltr' : 'rtl'}" class="${
                    isEnTf ? 'q-line-en q-align-left' : 'q-line-fa q-align-right'
                  }">${richHtml}</div>`;
                }
                if (special.align === 'center') {
                  return `<div dir="rtl" style="text-align:center;font-weight:700;" class="q-line-fa q-align-center">${richHtml}</div>`;
                }
                if (special.align === 'right') {
                  return `<div dir="rtl" style="text-align:right;" class="q-line-fa q-align-right">${richHtml}</div>`;
                }
                if (special.align === 'left') {
                  return `<div dir="ltr" style="text-align:left;" class="q-line-en q-align-left">${richHtml}</div>`;
                }
                if (lineIsMathOnly) {
                  return `<div dir="ltr" style="text-align:left;" class="q-line-fa q-align-left">${richHtml}</div>`;
                }
                return `<div dir="${lineIsEn ? 'ltr' : 'rtl'}" class="${
                  lineIsEn ? 'q-line-en q-align-left' : 'q-line-fa q-align-right'
                }">${richHtml}</div>`;
              })
              .join('')}</div>`
          : '';

        const codeHtml = q.codeBlock.trim()
          ? q.codeBlock.includes('[[TABLE') || q.codeBlock.includes('[[MATCHING]]')
            ? q.codeBlock
                .split(/(\[\[MATCHING\]\])/g)
                .map((chunk) => {
                  if (chunk === '[[MATCHING]]') return rawMatchingHtml;
                  return splitTextWithInlineTables(chunk)
                    .map((p) => {
                      if (p.type === 'table' && p.raw) {
                        return renderRichTextToHtml(p.raw, { defaultBold: false, useEnglishDigits });
                      }
                      const wrapped = p.text ? autoWrapBareLatex(p.text) : '';
                      const pNoDunder = wrapped.replace(
                        /\b__(?:init|name|main|str|repr|len|eq|call|dict|class|module|file|new|del|add|sub|mul|truediv|floordiv|mod|pow|iter|next|enter|exit|getitem|setitem|contains|doc)__\b/gi,
                        ''
                      );
                      const pHasRich =
                        hasMathFormula(wrapped) ||
                        /\*\*[^*\n]+?\*\*|__[^_\n]+?__/.test(pNoDunder);
                      return wrapped && wrapped.trim()
                        ? pHasRich
                          ? `<div dir="ltr" class="q-code">${renderRichTextToHtml(wrapped, { defaultBold: false, forceEnglish: false, useEnglishDigits: true })}</div>`
                          : `<pre dir="ltr" class="q-code">${escapeHtml(p.text || '')}</pre>`
                        : '';
                    })
                    .join('');
                })
                .join('')
            : (() => {
                const wrapped = autoWrapBareLatex(q.codeBlock);
                const cNoDunder = wrapped.replace(
                  /\b__(?:init|name|main|str|repr|len|eq|call|dict|class|module|file|new|del|add|sub|mul|truediv|floordiv|mod|pow|iter|next|enter|exit|getitem|setitem|contains|doc)__\b/gi,
                  ''
                );
                const cHasRich =
                  hasMathFormula(wrapped) ||
                  /\*\*[^*\n]+?\*\*|__[^_\n]+?__/.test(cNoDunder);
                return cHasRich
                  ? `<div dir="ltr" class="q-code">${renderRichTextToHtml(wrapped, { defaultBold: false, forceEnglish: false, useEnglishDigits: true })}</div>`
                  : `<pre dir="ltr" class="q-code">${escapeHtml(q.codeBlock)}</pre>`;
              })()
          : '';

        const matchingHtml = hasInlineMatchingExport ? '' : rawMatchingHtml;

        const hasAfterText = Boolean(q.afterImagesText && q.afterImagesText.trim());
        const isBeside =
          qImages.length > 0 &&
          imgLayout === 'stack' &&
          q.afterImagesPosition === 'beside' &&
          hasAfterText;

        let qImagesHtml = '';
        if (qImages.length > 0) {
          if (imgLayout === 'row' && qImages.length > 1) {
            const cols = Math.min(4, qImages.length);
            const defaultW = Math.max(95, Math.floor(540 / Math.max(1, cols)) - 12);
            qImagesHtml = `<div dir="${promptIsEn ? 'ltr' : 'rtl'}" class="q-images-row">${qImages
              .map((img) => {
                const w = Math.min(540, Math.max(40, img.width || defaultW));
                return `<div class="q-img-card" style="width:${w}px;max-width:100%;"><img src="${escapeHtml(img.dataUrl)}" alt="${escapeHtml(img.name)}" />${renderCaptionHtml(img.caption || '', img.captionAlign)}</div>`;
              })
              .join('')}</div>`;
          } else if (imgLayout === 'free') {
            let minH = 140;
            qImages.forEach((img, idx) => {
              const w = Math.min(540, Math.max(40, img.width || 135));
              const aspect =
                img.naturalWidth && img.naturalHeight && img.naturalWidth > 0
                  ? img.naturalHeight / img.naturalWidth
                  : 0.68;
              const y = img.offsetY ?? Math.floor(idx / 4) * 145;
              minH = Math.max(minH, y + Math.round(w * aspect) + (img.caption?.trim() ? 30 : 14));
            });
            qImagesHtml = `<div dir="ltr" class="q-images-free" style="min-height:${minH}px;">${qImages
              .map((img, idx) => {
                const w = Math.min(540, Math.max(40, img.width || 135));
                const x = img.offsetX ?? (idx % 4) * 142;
                const y = img.offsetY ?? Math.floor(idx / 4) * 145;
                return `<div class="q-img-free-item" style="left:${x}px;top:${y}px;width:${w}px;"><img src="${escapeHtml(img.dataUrl)}" alt="${escapeHtml(img.name)}" />${renderCaptionHtml(img.caption || '', img.captionAlign)}</div>`;
              })
              .join('')}</div>`;
          } else {
            qImagesHtml = `<div class="q-images">${qImages
              .map((img) => {
                const alignCls = isBeside
                  ? 'align-right'
                  : img.align === 'right'
                    ? 'align-right'
                    : img.align === 'left'
                      ? 'align-left'
                      : 'align-center';
                const w = Math.min(540, Math.max(40, img.width || 240));
                return `<div class="q-img-wrap ${alignCls}"><div class="q-img-card" style="width:${w}px;max-width:100%;"><img src="${escapeHtml(img.dataUrl)}" alt="${escapeHtml(img.name)}" style="width:100%;" />${renderCaptionHtml(img.caption || '', img.captionAlign)}</div></div>`;
              })
              .join('')}</div>`;
          }
        }

        const afterImagesHtml = hasAfterText
          ? `<div class="q-after-text">${(q.afterImagesText || '')
              .split('\n')
              .map((line) => {
                if (!line.trim()) return '<div style="height:6px"></div>';
                const lineIsEn = isPrimarilyEnglish(line);
                const lineHasBold = hasExplicitBoldMarkup(line);
                return `<div dir="${lineIsEn ? 'ltr' : 'rtl'}" class="${
                  lineIsEn ? 'q-after-en' : 'q-after-fa'
                }">${renderRichTextToHtml(line, {
                  defaultBold: false,
                  forceEnglish: lineIsEn && !hasMathFormula(line) && !lineHasBold,
                })}</div>`;
              })
              .join('')}</div>`
          : '';

        const mediaAndAfterHtml = isBeside
          ? `<div class="q-beside-wrap"><div class="q-beside-imgs">${qImagesHtml}</div><div class="q-beside-txt">${afterImagesHtml}</div></div>`
          : `${qImagesHtml}${afterImagesHtml}`;

        const tablesHtml = renderQuestionTablesHtml(q.tables);

        let optionsHtml = '';
        if (isTrueFalse) {
          optionsHtml = '';
        } else if (q.optionStyle !== 'none') {
          const visibleOptIndices = q.options
            .map((opt, idx) => ((opt || '').trim() !== '' || Boolean(optImgs[idx]) ? idx : -1))
            .filter((idx) => idx >= 0);
          if (visibleOptIndices.length > 0) {
            const cls =
              layout === 'row'
                ? 'opts-row'
                : layout === 'grid'
                  ? 'opts-grid'
                  : 'opts-stack';
            const gridColsOverride =
              layout === 'row' && visibleOptIndices.length < 4
                ? ` style="grid-template-columns:repeat(${visibleOptIndices.length},minmax(0,1fr));"`
                : layout === 'grid' && visibleOptIndices.length === 1
                  ? ' style="grid-template-columns:1fr;"'
                  : '';
            const optMaxW = layout === 'row' ? 115 : layout === 'grid' ? 210 : 260;
            const itemsHtml = visibleOptIndices
              .map((idx) => {
                const opt = q.options[idx] || '';
                const normalizedOpt = autoWrapBareLatex(opt);
                const optIsEn = isPrimarilyEnglish(normalizedOpt) && !hasMathFormula(normalizedOpt);
                const isCorrect = showInlineKey && q.answer?.correctOption === idx;
                const body = opt.trim()
                  ? renderRichTextToHtml(normalizedOpt, { defaultBold: isCorrect, forceEnglish: optIsEn, useEnglishDigits })
                  : '';
                const oImg = optImgs[idx];
                const oImgHtml = oImg
                  ? `<div class="opt-img-box" style="max-width:${Math.min(optMaxW, oImg.width || optMaxW)}px;"><img src="${escapeHtml(oImg.dataUrl)}" alt="${escapeHtml(oImg.name)}" /></div>`
                  : '';
                return `<div class="opt-item-col${isCorrect ? ' opt-correct' : ''}"><div class="opt-item"><span class="opt-lbl">${escapeHtml(labels[idx])}</span>${body ? `<span>${body}</span>` : ''}</div>${oImgHtml}</div>`;
              })
              .join('');
            optionsHtml = `<div dir="${isEnOptions ? 'ltr' : 'rtl'}" class="opts ${cls} ${
              isEnOptions ? 'opts-en' : 'opts-fa'
            }"${gridColsOverride}>${itemsHtml}</div>`;
          }
        }

        const inlineKeyText = showInlineKey ? resolveInlineAnswerBoxText(q) : null;
        const inlineKeyHtml = inlineKeyText
          ? `<div class="inline-key-box" dir="rtl"><strong>${q.optionStyle !== 'none' ? 'نکته کلیدی:' : 'پاسخ کلیدی:'}</strong> ${renderRichTextToHtml(inlineKeyText, { defaultBold: false })}</div>`
          : '';

        const blankHtml =
          q.blankLines > 0
            ? isModern
              ? renderDottedLinesHtml(q.blankLines, tpl === 'minimal_dashed_box')
              : `<div style="height:${q.blankLines * 18}px"></div>`
            : '';

        const stemHtml = `${promptHtml}${codeHtml}${matchingHtml}${mediaAndAfterHtml}${tablesHtml}`;
        return `${stemHtml}${optionsHtml}${inlineKeyHtml}${blankHtml}`;
      };

      // Non-table modern templates
      if (isModern && !isModernTableTpl) {
        const itemsHtml = page.items
          .map(({ question: q, globalIndex }) => {
            const numFa = escapeHtml(resolveQuestionRowLabel(q, globalIndex, header, false));
            const scoreFa = escapeHtml(toPersianDigits(q.score));
            const body = buildQuestionBodyHtml(q);

            if (tpl === 'classic_circle_num') {
              return `<div class="mt-ccn-row"><div class="mt-ccn-circle">${numFa}</div><div class="mt-ccn-body">${body}</div><div class="mt-ccn-score"><div class="mt-ccn-score-lbl">بارم</div><div class="mt-ccn-score-val">${scoreFa}</div></div></div>`;
            }
            if (tpl === 'modern_rounded_card') {
              return `<div class="mt-mrc-card"><div class="mt-mrc-card-top"><div class="mt-mrc-badge">${numFa}</div><div class="mt-ccn-body">${body}</div><div class="mt-mrc-score">${scoreFa} نمره</div></div></div>`;
            }
            if (tpl === 'academic_double_rule') {
              return `<div class="mt-adr-row"><div class="mt-adr-num">${numFa}.</div><div class="mt-ccn-body">${body}</div><div class="mt-adr-score"><div class="mt-adr-score-lbl">بارم</div><div class="mt-adr-score-val">${scoreFa}</div></div></div>`;
            }
            if (tpl === 'minimal_dashed_box') {
              return `<div class="mt-mdb-item"><div class="mt-mdb-item-hdr"><span class="mt-mdb-qpill">سؤال ${numFa}</span><span class="mt-mdb-score">${scoreFa} نمره</span></div><div class="mt-ccn-body">${body}</div></div>`;
            }
            return `<div class="mt-tml-item"><div class="mt-tml-node">${numFa}</div><div class="mt-tml-top"><div class="mt-ccn-body">${body}</div><span class="mt-tml-score">${scoreFa} نمره</span></div></div>`;
          })
          .join('\n');

        const modernFtr = page.showFooterRow
          ? `<div class="mt-modern-ftr"><span>${escapeHtml(toPersianDigits(header.footerMessage))}</span><span>جمع کل بارم: ${escapeHtml(totalScore)} نمره</span></div>`
          : '';

        const innerSheet =
          tpl === 'timeline_modern'
            ? `<div class="mt-tml-wrap">${headerTableHtml}${itemsHtml}${modernFtr}</div>`
            : `${headerTableHtml}${itemsHtml}${modernFtr}`;

        return `
  <div class="sheet">
    ${pageImagesHtml}
    ${innerSheet}
  </div>`;
      }

      // Table-based templates (3 classic + formal_double_frame + formal_side_student)
      const isHighschoolTpl = tpl === 'highschool';
      const theadHtml = page.showTitleRow
        ? `
      <thead>
        <tr>
          <th>ردیف</th>
          <th>${renderMixedHtml(isModernTableTpl ? 'سؤال / پاسخ' : questionsColTitle)}</th>
          <th>${isHighschoolTpl || isModernTableTpl ? 'بارم' : 'نمره'}</th>
        </tr>
      </thead>`
        : '';

      const questionRowsHtml = page.items
        .map(({ question: q, globalIndex }, rowIdx) => {
          const isLastRowNoFooter = !page.showFooterRow && rowIdx === page.items.length - 1;
          const bodyHtml = buildQuestionBodyHtml(q);
          return `
      <tr class="q-row${isLastRowNoFooter ? ' q-row-last' : ''}">
        <td class="c-num${tpl === 'formal_side_student' ? ' mt-fss-num-cell' : ''}">${escapeHtml(resolveQuestionRowLabel(q, globalIndex, header, useEnglishDigits))}</td>
        <td class="c-body">${bodyHtml}</td>
        <td class="c-score">${escapeHtml(formatExamDigits(q.score, useEnglishDigits))}</td>
      </tr>`;
        })
        .join('\n');

      const footerRowHtml = page.showFooterRow
        ? `
        <tr class="ftr">
          <td class="${tpl === 'formal_side_student' ? 'mt-fss-num-cell' : ''}"></td>
          <td class="${isHighschoolTpl || isModernTableTpl ? '' : 'center'}">${
            isHighschoolTpl || isModernTableTpl
              ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><span style="flex:1;text-align:center;">${escapeHtml(toPersianDigits(header.footerMessage))}</span><span class="nowrap">جمع بارم :</span></div>`
              : escapeHtml(toPersianDigits(header.footerMessage))
          }</td>
          <td class="center">${escapeHtml(totalScore)}</td>
        </tr>`
        : '';

      const tableHtml = `
    <table class="${tpl === 'formal_double_frame' ? 'mt-fdf-qtable' : `q-table${page.showSchoolHeader ? '' : ' q-table-top'}`}">
      <colgroup>
        <col style="width:5.2%"><col style="width:89%"><col style="width:5.8%">
      </colgroup>
      ${theadHtml}
      <tbody>
        ${questionRowsHtml}
        ${footerRowHtml}
      </tbody>
    </table>`;

      if (tpl === 'formal_double_frame') {
        return `
  <div class="sheet">
    ${pageImagesHtml}
    <div class="mt-page-top-num">صفحه ${escapeHtml(toPersianDigits(pageNumLabel))} از ${escapeHtml(toPersianDigits(totalPagesLabel))}</div>
    <div class="mt-double-frame-outer">
      <div class="mt-double-frame-inner">
        ${headerTableHtml}
        ${tableHtml}
      </div>
    </div>
  </div>`;
      }

      return `
  <div class="sheet">
    ${pageImagesHtml}
    ${headerTableHtml}
    ${tableHtml}
  </div>`;
    })
    .join('\n');

  const faFontStack = resolvePersianFont(header.persianFont).cssStack;
  const enFontStack = resolveEnglishFont(header.englishFont).cssStack;

  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(header.examTitleAndYear || 'برگه آزمون')}</title>
  <link rel="icon" type="image/svg+xml" href="${APP_FAVICON_DATA_URI}" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.21/dist/katex.min.css" />
  <style>
    @page { size: A4 portrait; margin: 1.0cm 1.2cm 1.0cm 1.2cm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 16px;
      background: #f8fafc;
      color: #000;
      font-family: ${faFontStack};
    }
    .sheet {
      position: relative;
      width: 210mm;
      min-height: 297mm;
      margin: 0 auto 20px auto;
      background: #fff;
      padding: 10mm 12mm;
      border: 1px solid #cbd5e1;
      page-break-after: always;
      break-after: page;
    }
    .sheet:last-child {
      margin-bottom: 0;
      page-break-after: auto;
      break-after: auto;
    }
    .page-img { position: absolute; z-index: 20; height: auto; display: block; }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { width: 100%; min-height: auto; padding: 0; margin: 0; border: none; }
    }
    table { width: 100%; border-collapse: collapse; }
    .hdr-table, .hdr-table td { border: 1px solid #000; }
    .hdr-table td { padding: 2.5pt 6px; font-size: 11pt; font-weight: bold; line-height: 1.18; }
    .hdr-table td.hdr-date { font-size: 10pt; }
    .center { text-align: center; }
    .right { text-align: right; }
    .nowrap { white-space: nowrap; }
    .stamp { color: #94a3b8; vertical-align: middle; text-align: center; white-space: pre-line; }
    .grader-cell { padding: 0 !important; }
    .grader-table { width: 100%; border-collapse: collapse; }
    .grader-table td { border: none !important; padding: 2pt 8px; width: 25%; font-size: 11pt; font-weight: bold; line-height: 1.18; vertical-align: top; }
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
    .q-table { width: 100%; table-layout: fixed; border-left: 1px solid #000; border-right: 1px solid #000; border-bottom: 1px solid #000; }
    .q-table.q-table-top { border-top: 1px solid #000; }
    .q-table > thead > tr > th, .q-table > tbody > tr > td { border-left: 1px solid #000; border-bottom: 1px solid #000; }
    .q-table > thead > tr > th:last-child, .q-table > tbody > tr > td:last-child { border-left: none; }
    .q-table th { background: #f8fafc; padding: 3pt 4px; font-size: 11pt; }
    .q-row { page-break-inside: avoid; break-inside: avoid; }
    .q-row-last td { border-bottom: none !important; }
    .c-num { width: 5.2%; padding: ${dm.cellPadYPt}pt 4px; text-align: center; vertical-align: middle; font-weight: bold; font-size: 11.5pt; }
    .c-body { width: 89%; padding: ${dm.cellPadYPt}pt 8px; vertical-align: top; font-size: 11.5pt; line-height: ${qLineH}; overflow-wrap: anywhere; word-break: break-word; }
    .c-score { width: 5.8%; padding: ${dm.cellPadYPt}pt 4px; text-align: center; vertical-align: middle; font-weight: bold; font-size: 11.5pt; }
    .q-prompt-fa { text-align: right; font-weight: bold; line-height: ${qLineH}; overflow-wrap: anywhere; word-break: break-word; }
    .q-prompt-fa > div { white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; }
    .q-prompt-en { text-align: left; font-family: ${enFontStack}; font-size: 10pt; font-weight: bold; line-height: ${qLineH}; overflow-wrap: anywhere; word-break: break-word; }
    .q-prompt-en > div { white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; }
    .q-line-en { text-align: left; font-family: ${enFontStack}; font-size: 10pt; font-weight: normal; direction: ltr; }
    .q-line-fa { text-align: right; direction: rtl; }
    .q-prompt-regular { font-weight: normal; }
    .en-inline { font-family: ${enFontStack}; font-size: 10pt; display: inline-block; padding: 0 2px; }
    .exam-math-inline { display: inline-block; direction: ltr; unicode-bidi: isolate; padding: 0 2px; vertical-align: middle; }
    .exam-math-block { display: block; direction: ltr; text-align: left; margin: 4px 0; }
    .q-align-center .exam-math-block { text-align: center; }
    .q-align-right .exam-math-block { text-align: right; }
    .q-align-left .exam-math-block { text-align: left; }
    .exam-math-block .katex-display { text-align: inherit; margin: 2px 0; }
    .q-code { font-family: ${enFontStack}; font-size: 10pt; line-height: ${codeLineH}; text-align: left; white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; max-width: 100%; margin: ${dm.sectionGapPx}px 0; }
    .q-images { margin: 4px 0; display: flex; flex-direction: column; gap: 6px; border: none; }
    .q-images-row { margin: 4px 0; display: flex; flex-wrap: wrap; justify-content: center; align-items: flex-end; gap: 8px; border: none; }
    .q-img-card { display: flex; flex-direction: column; align-items: center; border: none; }
    .q-img-card img, .q-img-free-item img, .q-img-wrap img { width: 100%; max-width: 100%; height: auto; display: block; border: none !important; outline: none !important; box-shadow: none !important; }
    .q-images-free { position: relative; width: 100%; margin: 4px 0; border: none; }
    .q-img-free-item { position: absolute; text-align: center; border: none; }
    .q-img-wrap { display: flex; border: none; }
    .q-img-wrap.align-right { justify-content: flex-start; }
    .q-img-wrap.align-center { justify-content: center; }
    .q-img-wrap.align-left { justify-content: flex-end; }
    .q-img-caption { margin-top: 2px; width: 100%; text-align: center; font-weight: normal; font-size: 9.5pt; line-height: 1.2; }
    .q-img-caption-en { font-family: ${enFontStack}; font-size: 9pt; text-align: left; direction: ltr; unicode-bidi: isolate; font-weight: normal; }
    .q-beside-wrap { display: flex; align-items: flex-start; gap: 12px; margin: 4px 0; }
    .q-beside-imgs { flex-shrink: 0; }
    .q-beside-txt { flex: 1; min-width: 0; }
    .q-after-text { margin-top: 4px; }
    .q-after-fa { text-align: right; white-space: pre-wrap; }
    .q-after-en { text-align: left; font-family: ${enFontStack}; font-size: 10pt; white-space: pre-wrap; }
    .q-tbl-wrap { display: flex; margin: 4px 0; }
    .q-tbl-wrap.align-right { justify-content: flex-start; }
    .q-tbl-wrap.align-center { justify-content: center; }
    .q-tbl-wrap.align-left { justify-content: flex-end; }
    .q-inline-tbl { border-collapse: collapse; border: 1px solid #000; }
    .q-inline-tbl td { border: 1px solid #000; padding: 2.5px 6px; text-align: center; vertical-align: middle; font-size: 11pt; }
    .q-inline-tbl td.qt-hdr { background: #f1f5f9; font-weight: bold; }
    .opts { margin-top: ${dm.optionGapPx}px; line-height: ${optLineH}; }
    .opts-en { font-family: ${enFontStack}; font-size: 10pt; }
    .opts-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: ${optRowGapPx}px 10px; }
    .opts-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: ${optRowGapPx}px 16px; }
    .opts-stack { display: flex; flex-direction: column; gap: ${optRowGapPx}px; }
    .opt-item-col { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
    .opt-item-col.opt-correct { background: #dcfce7; border: 1px solid #16a34a; color: #14532d; font-weight: bold; border-radius: 5px; padding: 1px 6px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .opt-item { display: flex; align-items: baseline; gap: 4px; white-space: pre-wrap; }
    .opt-lbl { font-weight: bold; flex-shrink: 0; }
    .tf-wrap, .tf-chip { display: none !important; }
    .inline-key-box { margin-top: 3px; padding: 3px 8px; border: 1px solid #34d399; background: #ecfdf5; color: #065f46; border-radius: 5px; font-size: 11pt; line-height: 1.22; white-space: pre-wrap; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .ftr td { border-bottom: none !important; padding: 3.5pt 6px; font-weight: bold; font-size: 11.5pt; }
    ${MODERN_TEMPLATES_CSS}
  </style>
</head>
<body>
${sheetsHtml}
</body>
</html>`;
}

/**
 * Generates a Word-compatible `.doc` (WordprocessingML HTML) exam sheet with:
 * - Exact A4 margins: 1.0cm top/bottom, 1.2cm right/left, 0.5cm header/footer
 * - Line spacing 0.95 (95%) with 0pt before/after paragraphs
 * - Exact font sizes: 11pt header/col-headers, 10pt date, 11.5pt questions/options/row/score, 10pt English/code
 * - Exact column widths: 5.2% | 89% | 5.8%
 * - Exact Word row paddings: 2pt header/grader, 3pt col-headers/row#/score/footer, 3.5pt question body, 1.2pt options gap
 * - Seamless flush connection between header and questions table, and ONLY 1 center vertical divider on the grader row (zero lines between تاریخ و امضاء and نمره با عدد)
 */
export function generateStandardExamDocHtml(
  header: ExamHeaderConfig,
  questions: ExamQuestion[],
  showInlineKey = false
): string {
  const useEnglishDigits = isExamPureEnglish(questions, header);
  const dm = getExamDensityMetrics(header.examDensity);
  const docQLhPct = Math.round(Math.max(85, (dm.baseLineHeight + clampSpacingOffset(header.questionLineSpacing)) * 82));
  const docOptLhPct = Math.round(Math.max(85, (dm.baseOptionLineHeight + clampSpacingOffset(header.optionLineSpacing)) * 82));
  const docCodeLhPct = Math.round(Math.max(85, (dm.baseCodeLineHeight + clampSpacingOffset(header.codeLineSpacing)) * 82));
  const totalScore = computeTotalScore(questions, useEnglishDigits);
  const questionsColTitle = (header.questionsColumnTitle ?? '').trim() || 'سوالات';
  const pages = paginateExamQuestions(header, questions, showInlineKey);
  const totalPagesLabel =
    pages.length > 1 ? String(pages.length) : header.totalPages?.trim() || '1';
  const tpl = header.headerTemplate || 'classic';
  const isHighschool = tpl === 'highschool';
  const showSchoolHeader = header.showHeader !== false && tpl !== 'none';

  const faFontName = resolvePersianFont(header.persianFont).name || 'B Mitra';
  const enFontName = resolveEnglishFont(header.englishFont).name || 'Courier New';
  const faFontCss = `'${faFontName}', 'B Mitra', 'B Nazanin', Tahoma, sans-serif`;
  const enFontCss = `'${enFontName}', 'Courier New', monospace`;

  const gradeParts = [
    header.gradeLevel?.trim() || '',
    header.className?.trim()
      ? `کلاس ${header.className.trim().replace(/^کلاس\s*/, '')}`
      : '',
    header.fieldOfStudy?.trim() || '',
  ]
    .filter(Boolean)
    .join(' - ');

  const wordGraderMode = resolveGraderRowMode(header);
  const buildWordGraderInnerTable = (isHighschoolRow = false): string => {
    if (wordGraderMode === 'none') return '';
    const outerTopBorder = isHighschoolRow
      ? 'border-top:1pt solid #000;mso-border-top-alt:solid #000 .75pt;'
      : 'border-top:none;mso-border-top-alt:none;';
    if (wordGraderMode === 'single') {
      return `<table width="100%" cellspacing="0" cellpadding="0" dir="rtl" style="width:100%;border-collapse:collapse;border:none;mso-border-alt:none;${outerTopBorder}">
        <tr>
          <td width="18%" style="width:18%;border:none;mso-border-alt:none;">&nbsp;</td>
          <td width="32%" valign="top" align="center" style="width:32%;padding:2pt 6pt;border:none;mso-border-alt:none;font-family:${faFontCss};font-size:11pt;font-weight:bold;text-align:center;line-height:95%;">نام مصحح :<br/>تاریخ و امضاء:</td>
          <td width="32%" valign="top" align="center" style="width:32%;padding:2pt 6pt;border:none;mso-border-alt:none;font-family:${faFontCss};font-size:11pt;font-weight:bold;text-align:center;line-height:95%;">نمره با عدد:<br/>نمره با حروف:</td>
          <td width="18%" style="width:18%;border:none;mso-border-alt:none;">&nbsp;</td>
        </tr>
      </table>`;
    }
    return `<table width="100%" cellspacing="0" cellpadding="0" dir="rtl" style="width:100%;border-collapse:collapse;border:none;mso-border-alt:none;${outerTopBorder}">
      <tr>
        <td width="50%" valign="top" style="width:50%;padding:2pt 6pt;border:none;border-left:1pt solid #000;mso-border-top-alt:none;mso-border-right-alt:none;mso-border-bottom-alt:none;mso-border-left-alt:solid #000 .75pt;">
          <table width="100%" cellspacing="0" cellpadding="0" dir="rtl" style="width:100%;border-collapse:collapse;border:none;mso-border-alt:none;">
            <tr>
              <td width="50%" valign="top" style="width:50%;padding:0;border:none;mso-border-alt:none;font-family:${faFontCss};font-size:11pt;font-weight:bold;text-align:right;line-height:95%;">نام مصحح :<br/>تاریخ و امضاء:</td>
              <td width="50%" valign="top" style="width:50%;padding:0;border:none;mso-border-alt:none;font-family:${faFontCss};font-size:11pt;font-weight:bold;text-align:right;line-height:95%;">نمره با عدد:<br/>نمره با حروف:</td>
            </tr>
          </table>
        </td>
        <td width="50%" valign="top" style="width:50%;padding:2pt 6pt;border:none;mso-border-alt:none;">
          <table width="100%" cellspacing="0" cellpadding="0" dir="rtl" style="width:100%;border-collapse:collapse;border:none;mso-border-alt:none;">
            <tr>
              <td width="50%" valign="top" style="width:50%;padding:0;border:none;mso-border-alt:none;font-family:${faFontCss};font-size:11pt;font-weight:bold;text-align:right;line-height:95%;">نام مصحح :<br/>تاریخ و امضاء:</td>
              <td width="50%" valign="top" style="width:50%;padding:0;border:none;mso-border-alt:none;font-family:${faFontCss};font-size:11pt;font-weight:bold;text-align:right;line-height:95%;">نمره با عدد:<br/>نمره با حروف:</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>`;
  };

  const buildWordHeaderHtml = (pageNumLabel: string): string => {
    if (isHighschool) {
      const topRight = header.provinceOffice?.trim() || 'اداره کل آموزش و پرورش استان';
      const schoolTitle = header.schoolAndShift?.trim() || 'دبیرستان';
      const examTitle = header.examTitleAndYear?.trim() || 'امتحان';
      const stampLabel = header.stampText?.trim() || 'محل مهر آموزشگاه';
      const seatLabel = header.seatLabel?.trim() || 'شماره صندلی';
      const shiftVal = header.examShift?.trim() || 'صبح';
      const ansVal = header.answerSheetText?.trim() || 'روی برگه';
      const hsGrader =
        wordGraderMode !== 'none'
          ? `<tr><td colspan="3" style="padding:0;border:none;mso-border-alt:none;">${buildWordGraderInnerTable(true)}</td></tr>`
          : '';
      return `<table width="100%" cellspacing="0" cellpadding="0" dir="rtl" class="doc-hdr" style="width:100%;border-collapse:collapse;border:1pt solid #000;mso-border-alt:solid #000 .75pt;border-bottom:none;mso-border-bottom-alt:none;">
        <tr>
          <td width="25%" valign="top" align="center" style="width:25%;padding:4pt 6pt;border:none;mso-border-alt:none;font-size:11pt;font-weight:bold;text-align:center;">
            <div>${escapeHtml(toPersianDigits(seatLabel))}</div>
            <table width="85%" align="center" cellspacing="0" cellpadding="0" style="width:85%;height:26pt;border-collapse:collapse;border:1pt solid #000;mso-border-alt:solid #000 .75pt;margin-top:3pt;"><tr><td style="border:1pt solid #000;height:24pt;">&nbsp;</td></tr></table>
          </td>
          <td width="50%" valign="middle" align="center" style="width:50%;padding:4pt 6pt;border:none;mso-border-alt:none;font-size:11pt;font-weight:bold;text-align:center;line-height:110%;">
            <div>به نام خدا</div>
            <div>${escapeHtml(toPersianDigits(topRight))}</div>
            <div>${escapeHtml(toPersianDigits(schoolTitle))}</div>
            <div>${renderSafeExamTitleHtml(examTitle)}</div>
          </td>
          <td width="25%" valign="middle" align="center" style="width:25%;padding:4pt 6pt;border:none;mso-border-alt:none;font-size:10.5pt;font-weight:bold;text-align:center;">
            <table width="88%" align="center" cellspacing="0" cellpadding="0" style="width:88%;height:38pt;border-collapse:collapse;border:1pt solid #000;mso-border-alt:solid #000 .75pt;"><tr><td valign="middle" align="center" style="border:1pt solid #000;color:#64748b;font-size:10pt;font-weight:bold;text-align:center;padding:3pt;">${escapeHtml(stampLabel)}</td></tr></table>
          </td>
        </tr>
        <tr>
          <td colspan="3" style="padding:2pt 8pt 4pt 8pt;border:none;mso-border-alt:none;">
            <table width="100%" cellspacing="0" cellpadding="0" dir="rtl" style="width:100%;border-collapse:collapse;border:none;mso-border-alt:none;">
              <tr>
                <td width="33%" style="padding:1.5pt 2pt;border:none;font-size:11pt;font-weight:bold;text-align:right;">نام و نام خانوادگی :</td>
                <td width="34%" style="padding:1.5pt 2pt;border:none;font-size:11pt;font-weight:bold;text-align:center;">نام درس : ${renderMixedHtml(header.courseName)}</td>
                <td width="33%" style="padding:1.5pt 2pt;border:none;font-size:11pt;font-weight:bold;text-align:right;"></td>
              </tr>
              <tr>
                <td style="padding:1.5pt 2pt;border:none;font-size:11pt;font-weight:bold;text-align:right;">پایه : ${escapeHtml(toPersianDigits(header.gradeLevel ?? ''))} &nbsp; رشته : ${escapeHtml(toPersianDigits(header.fieldOfStudy ?? ''))}</td>
                <td style="padding:1.5pt 2pt;border:none;font-size:10pt;font-weight:bold;text-align:center;">تاریخ امتحان : ${renderSafeDateHtml(resolveExamDateDisplay(header.examDate))}</td>
                <td style="padding:1.5pt 2pt;border:none;font-size:11pt;font-weight:bold;text-align:right;">مدت امتحان : ${escapeHtml(toPersianDigits(header.duration))}</td>
              </tr>
              <tr>
                <td style="padding:1.5pt 2pt;border:none;font-size:11pt;font-weight:bold;text-align:right;">نوبت : ${escapeHtml(toPersianDigits(shiftVal))}</td>
                <td style="padding:1.5pt 2pt;border:none;font-size:11pt;font-weight:bold;text-align:center;">ساعت شروع : ${escapeHtml(toPersianDigits(header.startTime))}</td>
                <td style="padding:1.5pt 2pt;border:none;font-size:11pt;font-weight:bold;text-align:right;">دبیر درس : ${escapeHtml(toPersianDigits(header.teacherName))}</td>
              </tr>
              <tr>
                <td style="padding:1.5pt 2pt;border:none;font-size:11pt;font-weight:bold;text-align:right;">طراح سوال : ${escapeHtml(toPersianDigits(header.questionDesigner ?? ''))}</td>
                <td style="padding:1.5pt 2pt;border:none;font-size:11pt;font-weight:bold;text-align:center;">تعداد صفحه : ${escapeHtml(toPersianDigits(totalPagesLabel))}</td>
                <td style="padding:1.5pt 2pt;border:none;font-size:11pt;font-weight:bold;text-align:right;">پاسخنامه : ${escapeHtml(toPersianDigits(ansVal))} &nbsp;&nbsp; صفحه : ${escapeHtml(toPersianDigits(pageNumLabel))}</td>
              </tr>
            </table>
          </td>
        </tr>
        ${hsGrader}
      </table>`;
    }

    const graderTr =
      wordGraderMode !== 'none'
        ? `<tr>
          <td colspan="6" style="padding:0;border:1pt solid #000;mso-border-alt:solid #000 .75pt;border-bottom:none;mso-border-bottom-alt:none;">
            ${buildWordGraderInnerTable(false)}
          </td>
        </tr>`
        : '';

    const bottomRowStyle =
      wordGraderMode !== 'none'
        ? ''
        : 'border-bottom:none;mso-border-bottom-alt:none;';

    return `<table width="100%" cellspacing="0" cellpadding="0" dir="rtl" class="doc-hdr" style="width:100%;table-layout:fixed;border-collapse:collapse;border:1pt solid #000;mso-border-alt:solid #000 .75pt;">
      <colgroup>
        <col style="width:12%"><col style="width:16%"><col style="width:18%">
        <col style="width:18%"><col style="width:18%"><col style="width:18%">
      </colgroup>
      <tbody>
        <tr>
          <td style="width:12%;padding:2pt 5pt;border:1pt solid #000;font-size:11pt;font-weight:bold;text-align:right;white-space:nowrap;">نام :</td>
          <td style="width:16%;padding:2pt 5pt;border:1pt solid #000;font-size:11pt;font-weight:bold;">&nbsp;</td>
          <td colspan="2" style="width:36%;padding:2pt 5pt;border:1pt solid #000;font-size:11pt;font-weight:bold;text-align:center;">${escapeHtml(toPersianDigits(header.provinceOffice))}</td>
          <td style="width:18%;padding:2pt 5pt;border:1pt solid #000;font-size:11pt;font-weight:bold;text-align:center;">${escapeHtml(toPersianDigits(header.seatLabel))}</td>
          <td rowspan="4" valign="middle" style="width:18%;padding:2pt 5pt;border:1pt solid #000;font-size:11pt;font-weight:bold;text-align:center;color:#94a3b8;">${escapeHtml(header.stampText).replace(/\n/g, '<br/>')}</td>
        </tr>
        <tr>
          <td style="padding:2pt 5pt;border:1pt solid #000;font-size:11pt;font-weight:bold;text-align:right;white-space:nowrap;">نام خانوادگی:</td>
          <td style="padding:2pt 5pt;border:1pt solid #000;font-size:11pt;font-weight:bold;">&nbsp;</td>
          <td colspan="2" style="padding:2pt 5pt;border:1pt solid #000;font-size:11pt;font-weight:bold;text-align:center;">${escapeHtml(toPersianDigits(header.districtOffice))}</td>
          <td rowspan="2" style="padding:2pt 5pt;border:1pt solid #000;">&nbsp;</td>
        </tr>
        <tr>
          <td style="padding:2pt 5pt;border:1pt solid #000;font-size:11pt;font-weight:bold;text-align:right;white-space:nowrap;">پایه و رشته :</td>
          <td style="padding:2pt 5pt;border:1pt solid #000;font-size:11pt;font-weight:bold;text-align:center;">${escapeHtml(toPersianDigits(gradeParts)) || '&nbsp;'}</td>
          <td colspan="2" style="padding:2pt 5pt;border:1pt solid #000;font-size:11pt;font-weight:bold;text-align:center;">${escapeHtml(toPersianDigits(header.schoolAndShift))}</td>
        </tr>
        <tr>
          <td style="padding:2pt 5pt;border:1pt solid #000;font-size:11pt;font-weight:bold;text-align:right;white-space:nowrap;">نام درس:</td>
          <td style="padding:2pt 5pt;border:1pt solid #000;font-size:11pt;font-weight:bold;text-align:center;">${renderMixedHtml(header.courseName) || '&nbsp;'}</td>
          <td colspan="2" style="padding:2pt 5pt;border:1pt solid #000;font-size:11pt;font-weight:bold;text-align:center;">${renderSafeExamTitleHtml(header.examTitleAndYear)}</td>
          <td style="padding:2pt 5pt;border:1pt solid #000;font-size:10pt;font-weight:bold;text-align:center;white-space:nowrap;">تاریخ : ${renderSafeDateHtml(resolveExamDateDisplay(header.examDate))}</td>
        </tr>
        <tr>
          <td style="padding:2pt 5pt;border:1pt solid #000;${bottomRowStyle}font-size:11pt;font-weight:bold;text-align:right;white-space:nowrap;">نام دبیر:</td>
          <td style="padding:2pt 5pt;border:1pt solid #000;${bottomRowStyle}font-size:11pt;font-weight:bold;text-align:center;">${escapeHtml(toPersianDigits(header.teacherName)) || '&nbsp;'}</td>
          <td style="padding:2pt 5pt;border:1pt solid #000;${bottomRowStyle}font-size:11pt;font-weight:bold;text-align:center;">ساعت شروع : ${escapeHtml(toPersianDigits(header.startTime))}</td>
          <td style="padding:2pt 5pt;border:1pt solid #000;${bottomRowStyle}font-size:11pt;font-weight:bold;text-align:center;">مدت امتحان: ${escapeHtml(toPersianDigits(header.duration))}</td>
          <td style="padding:2pt 5pt;border:1pt solid #000;${bottomRowStyle}font-size:11pt;font-weight:bold;text-align:center;">تعداد صفحه : ${escapeHtml(toPersianDigits(totalPagesLabel))}</td>
          <td style="padding:2pt 5pt;border:1pt solid #000;${bottomRowStyle}font-size:11pt;font-weight:bold;text-align:center;">صفحه: ${escapeHtml(toPersianDigits(pageNumLabel))}</td>
        </tr>
        ${graderTr}
      </tbody>
    </table>`;
  };

  const buildWordQuestionBodyHtml = (q: ExamQuestion): string => {
    const promptIsEn = isPrimarilyEnglish(q.prompt);
    const labels = getOptionLabels(q.optionStyle);
    const allImgs = q.images ?? [];
    const qImages = allImgs.filter((im) => !im.slot || im.slot === 'question');
    const optImgs = [0, 1, 2, 3].map((i) => allImgs.find((im) => im.slot === `opt${i}`));
    const hasOptImgs = optImgs.some(Boolean);
    const rawLayout = resolveOptionLayout(q.optionLayout, q.options);
    const layout =
      hasOptImgs && q.optionLayout === 'auto' && rawLayout === 'row' ? 'grid' : rawLayout;
    const isTrueFalse = isTrueFalseStyle(q.optionStyle);
    const isEnOptions = q.optionStyle === 'abcd_en' || q.optionStyle === 'tf_en';
    const promptHasBold = hasExplicitBoldMarkup(q.prompt);
    const promptHasMath = hasMathFormula(q.prompt);

    const promptHtml = q.prompt.trim()
      ? q.prompt
          .split('\n')
          .map((line) => {
            const lineIsEn = !promptHasMath && (promptIsEn || isPrimarilyEnglish(line));
            const dir = lineIsEn ? 'ltr' : 'rtl';
            const style = lineIsEn
              ? `font-family:${enFontCss};font-size:10pt;font-weight:${promptHasBold ? 'normal' : 'bold'};text-align:left;line-height:95%;`
              : `font-family:${faFontCss};font-size:11.5pt;font-weight:${promptHasBold ? 'normal' : 'bold'};text-align:right;line-height:95%;`;
            return `<div dir="${dir}" style="${style}">${renderRichTextToHtml(line, {
              defaultBold: !promptHasBold && !lineIsEn,
              forceEnglish: lineIsEn,
            })}</div>`;
          })
          .join('')
      : '';

    const renderWordCodeChunk = (rawChunk: string) => {
      const wrapped = autoWrapBareLatex(rawChunk);
      const noDunder = wrapped.replace(
        /\b__(?:init|name|main|str|repr|len|eq|call|dict|class|module|file|new|del|add|sub|mul|truediv|floordiv|mod|pow|iter|next|enter|exit|getitem|setitem|contains|doc)__\b/gi,
        ''
      );
      const hasRich =
        hasMathFormula(wrapped) || /\*\*[^*\n]+?\*\*|__[^_\n]+?__/.test(noDunder);
      const inner = hasRich
        ? renderRichTextToHtml(wrapped, { defaultBold: false, forceEnglish: true, useEnglishDigits: true })
        : escapeHtml(rawChunk);
      return `<div dir="ltr" style="font-family:${enFontCss};font-size:10pt;text-align:left;white-space:pre-wrap;line-height:${docCodeLhPct}%;margin-top:${dm.sectionGapPx}px;">${inner}</div>`;
    };
    const codeHtml = q.codeBlock.trim()
      ? q.codeBlock.includes('[[TABLE')
        ? splitTextWithInlineTables(q.codeBlock)
            .map((p) =>
              p.type === 'table' && p.raw
                ? renderRichTextToHtml(p.raw, { defaultBold: false })
                : p.text && p.text.trim()
                  ? renderWordCodeChunk(p.text)
                  : ''
            )
            .join('')
        : renderWordCodeChunk(q.codeBlock)
      : '';

    const matchingHtml = renderMatchingBlockHtml(q.matching, useEnglishDigits);

    const imgLayout = resolveQuestionImageLayout({ images: qImages, imageLayout: q.imageLayout });
    const hasAfterTxt = Boolean(q.afterImagesText?.trim());
    const useBeside =
      qImages.length > 0 &&
      imgLayout === 'stack' &&
      q.afterImagesPosition === 'beside' &&
      hasAfterTxt;
    const useRowImages =
      qImages.length > 1 && (imgLayout === 'row' || imgLayout === 'free');

    const renderDocImgTag = (img: QuestionImage, targetW: number): string => {
      const aspect =
        img.naturalWidth && img.naturalHeight && img.naturalWidth > 0
          ? img.naturalHeight / img.naturalWidth
          : 0;
      const hAttr = aspect > 0 ? Math.max(20, Math.round(targetW * aspect)) : 0;
      const heightHtml = hAttr > 0 ? ` height="${hAttr}"` : '';
      const heightCss = hAttr > 0 ? `height:${hAttr}px;` : 'height:auto;';
      return `<img border="0" src="${escapeHtml(img.dataUrl)}" width="${targetW}"${heightHtml} style="width:${targetW}px;${heightCss}border:none;" />`;
    };

    const renderDocCaption = (
      caption?: string,
      captionAlign?: 'auto' | 'right' | 'center' | 'left'
    ): string => {
      const cap = caption?.trim() || '';
      if (!cap) return '';
      const explicitAlign =
        captionAlign === 'right' || captionAlign === 'center' || captionAlign === 'left'
          ? captionAlign
          : null;
      const autoIsEn =
        (isPrimarilyEnglish(cap) || /^[0-9.\s_\-:()]+$/.test(cap)) && !hasMathFormula(cap);
      const useEnOrLeft = explicitAlign === 'left' || (!explicitAlign && autoIsEn);
      const docAlign = explicitAlign || (useEnOrLeft ? 'left' : 'center');
      if (useEnOrLeft) {
        const enText = formatExamDigits(cap, true);
        return `<p align="${docAlign}" dir="ltr" style="margin:2pt 0 0 0;font-family:${enFontCss};font-size:9pt;font-weight:normal;text-align:${docAlign};unicode-bidi:isolate;line-height:95%;">${renderRichTextToHtml(enText, { defaultBold: false, forceEnglish: true, useEnglishDigits: true })}</p>`;
      }
      return `<p align="${docAlign}" dir="rtl" style="margin:2pt 0 0 0;font-family:${faFontCss};font-size:9.5pt;font-weight:normal;text-align:${docAlign};line-height:95%;">${renderRichTextToHtml(cap, { defaultBold: false })}</p>`;
    };

    const renderDocStackImages = (maxW: number): string =>
      `<div style="margin-top:3pt;">${qImages
        .map((img) => {
          const w = Math.min(maxW, Math.max(40, Math.round(img.width || 220)));
          const align =
            img.align === 'right' ? 'right' : img.align === 'left' ? 'left' : 'center';
          return `<p align="${align}" style="margin:2pt 0;text-align:${align};line-height:100%;">${renderDocImgTag(img, w)}</p>${renderDocCaption(img.caption, img.captionAlign)}`;
        })
        .join('')}</div>`;

    const afterLinesHtml = hasAfterTxt
      ? q.afterImagesText!
          .split('\n')
          .map((line) => {
            if (!line.trim()) return '<div style="height:4pt;">&nbsp;</div>';
            const lineIsEn = isPrimarilyEnglish(line);
            return `<div dir="${lineIsEn ? 'ltr' : 'rtl'}" style="font-family:${lineIsEn ? enFontCss : faFontCss};font-size:${lineIsEn ? '10pt' : '11.5pt'};text-align:${lineIsEn ? 'left' : 'right'};line-height:95%;">${renderRichTextToHtml(line, { defaultBold: false, forceEnglish: lineIsEn })}</div>`;
          })
          .join('')
      : '';

    let imgsHtml = '';
    let afterHtml = '';

    if (qImages.length > 0) {
      if (useRowImages) {
        const perRow = Math.min(4, qImages.length);
        const chunks: QuestionImage[][] = [];
        for (let ci = 0; ci < qImages.length; ci += perRow) {
          chunks.push(qImages.slice(ci, ci + perRow));
        }
        imgsHtml = chunks
          .map((chunk) => {
            const cols = chunk.length;
            const colPct = Math.floor(100 / cols);
            const maxColPx = Math.max(55, Math.floor(520 / cols) - 10);
            const cells = chunk
              .map((img, cIdx) => {
                const wPct = cIdx === cols - 1 ? 100 - colPct * (cols - 1) : colPct;
                const iw = Math.min(maxColPx, Math.max(40, Math.round(img.width || maxColPx)));
                return `<td width="${wPct}%" align="center" valign="bottom" style="width:${wPct}%;border:none;mso-border-alt:none;text-align:center;vertical-align:bottom;padding:2pt 3pt;"><p align="center" style="margin:0;text-align:center;line-height:100%;">${renderDocImgTag(img, iw)}</p>${renderDocCaption(img.caption, img.captionAlign)}</td>`;
              })
              .join('');
            return `<table width="100%" cellspacing="0" cellpadding="0" border="0" dir="${promptIsEn ? 'ltr' : 'rtl'}" style="width:100%;table-layout:fixed;border-collapse:collapse;border:none;mso-border-alt:none;margin-top:3pt;"><tr>${cells}</tr></table>`;
          })
          .join('');
        afterHtml = hasAfterTxt ? `<div style="margin-top:2pt;">${afterLinesHtml}</div>` : '';
      } else if (useBeside) {
        imgsHtml = `<table width="100%" cellspacing="0" cellpadding="0" border="0" dir="rtl" style="width:100%;table-layout:fixed;border-collapse:collapse;border:none;mso-border-alt:none;margin-top:3pt;"><tr><td width="45%" valign="top" style="width:45%;border:none;mso-border-alt:none;vertical-align:top;padding:2pt 0 2pt 6pt;">${renderDocStackImages(240)}</td><td width="55%" valign="top" style="width:55%;border:none;mso-border-alt:none;vertical-align:top;padding:2pt 4pt 2pt 0;">${afterLinesHtml}</td></tr></table>`;
        afterHtml = '';
      } else {
        imgsHtml = renderDocStackImages(460);
        afterHtml = hasAfterTxt ? `<div style="margin-top:2pt;">${afterLinesHtml}</div>` : '';
      }
    } else if (hasAfterTxt) {
      afterHtml = `<div style="margin-top:2pt;">${afterLinesHtml}</div>`;
    }

    const tablesHtml = renderQuestionTablesHtml(q.tables);

    let optionsHtml = '';
    if (isTrueFalse) {
      optionsHtml = '';
    } else if (q.optionStyle !== 'none') {
      const visibleOptIndices = q.options
        .map((opt, idx) => ((opt || '').trim() !== '' || Boolean(optImgs[idx]) ? idx : -1))
        .filter((idx) => idx >= 0);
      if (visibleOptIndices.length > 0) {
        const renderOptCell = (opt: string, idx: number, widthPct: string): string => {
          const optIsEn = isPrimarilyEnglish(opt) && !hasMathFormula(opt);
          const isCorrect = showInlineKey && q.answer?.correctOption === idx;
          const body = opt.trim()
            ? renderRichTextToHtml(opt, { defaultBold: isCorrect, forceEnglish: optIsEn })
            : '';
          const oImg = optImgs[idx];
          const oImgHtml = oImg
            ? `<div style="margin-top:2pt;"><img src="${escapeHtml(oImg.dataUrl)}" width="${Math.min(160, oImg.width || 110)}" style="height:auto;border:none;" /></div>`
            : '';
          const bgStyle = isCorrect
            ? 'background:#dcfce7;color:#14532d;font-weight:bold;'
            : '';
          const cellFont = isEnOptions ? enFontCss : faFontCss;
          const cellSize = isEnOptions ? '10pt' : '11.5pt';
          const align = isEnOptions ? 'left' : 'right';
          return `<td width="${widthPct}" valign="top" style="width:${widthPct};padding:${Math.max(1, Math.round(dm.optionGapPx * 0.45))}pt 3pt;border:none;mso-border-alt:none;font-family:${cellFont};font-size:${cellSize};text-align:${align};line-height:${docOptLhPct}%;${bgStyle}"><b>${escapeHtml(labels[idx])}</b> ${body}${oImgHtml}</td>`;
        };

        const optDir = isEnOptions ? 'ltr' : 'rtl';
        if (layout === 'row') {
          const pct = `${Math.floor(100 / visibleOptIndices.length)}%`;
          optionsHtml = `<table width="100%" cellspacing="0" cellpadding="0" dir="${optDir}" style="width:100%;border-collapse:collapse;border:none;mso-border-alt:none;margin-top:${dm.optionGapPx}px;"><tr>${visibleOptIndices
            .map((idx) => renderOptCell(q.options[idx] ?? '', idx, pct))
            .join('')}</tr></table>`;
        } else if (layout === 'grid') {
          const rowsChunks: number[][] = [];
          for (let k = 0; k < visibleOptIndices.length; k += 2) {
            rowsChunks.push(visibleOptIndices.slice(k, k + 2));
          }
          optionsHtml = `<table width="100%" cellspacing="0" cellpadding="0" dir="${optDir}" style="width:100%;border-collapse:collapse;border:none;mso-border-alt:none;margin-top:${dm.optionGapPx}px;">${rowsChunks
            .map((pair) => {
              if (pair.length === 1) {
                return `<tr><td colspan="2" width="100%" style="padding:0;border:none;">${'<table width="100%" cellspacing="0" cellpadding="0" style="border:none;"><tr>' + renderOptCell(q.options[pair[0]] ?? '', pair[0], '100%') + '</tr></table>'}</td></tr>`;
              }
              return `<tr>${renderOptCell(q.options[pair[0]] ?? '', pair[0], '50%')}${renderOptCell(q.options[pair[1]] ?? '', pair[1], '50%')}</tr>`;
            })
            .join('')}</table>`;
        } else {
          optionsHtml = `<table width="100%" cellspacing="0" cellpadding="0" dir="${optDir}" style="width:100%;border-collapse:collapse;border:none;mso-border-alt:none;margin-top:${dm.optionGapPx}px;">${visibleOptIndices
            .map((idx) => `<tr>${renderOptCell(q.options[idx] ?? '', idx, '100%')}</tr>`)
            .join('')}</table>`;
        }
      }
    }

    const inlineKeyText = showInlineKey ? resolveInlineAnswerBoxText(q) : null;
    const inlineKeyHtml = inlineKeyText
      ? `<div dir="rtl" style="margin-top:2pt;padding:2pt 6pt;border:1pt solid #16a34a;background:#ecfdf5;color:#065f46;font-size:10.5pt;line-height:95%;"><b>${q.optionStyle !== 'none' ? 'نکته کلیدی:' : 'پاسخ کلیدی:'}</b> ${renderRichTextToHtml(inlineKeyText, { defaultBold: false, useEnglishDigits })}</div>`
      : '';

    const blankHtml =
      q.blankLines > 0
        ? Array.from({ length: q.blankLines })
            .map(() => '<div style="line-height:14pt;">&nbsp;</div>')
            .join('')
        : '';

    const stemHtml = `${promptHtml}${codeHtml}${matchingHtml}${imgsHtml}${afterHtml}${tablesHtml}`;
    return `${stemHtml}${optionsHtml}${inlineKeyHtml}${blankHtml}`;
  };

  const buildWordQuestionsTable = (
    items: Array<{ question: ExamQuestion; globalIndex: number }>,
    showFooterRow: boolean
  ): string => {
    const rowsHtml = items
      .map(({ question: q, globalIndex }) => {
        return `<tr style="page-break-inside:avoid;">
          <td width="5.2%" valign="middle" align="center" style="width:5.2%;padding:${dm.cellPadYPt}pt 3pt;border:1pt solid #000;mso-border-alt:solid #000 .75pt;font-size:11.5pt;font-weight:bold;text-align:center;line-height:${docQLhPct}%;">${escapeHtml(formatExamDigits(globalIndex + 1, useEnglishDigits))}</td>
          <td width="89%" valign="top" style="width:89%;padding:${dm.cellPadYPt}pt 7pt;border:1pt solid #000;mso-border-alt:solid #000 .75pt;font-size:11.5pt;text-align:right;line-height:${docQLhPct}%;">${buildWordQuestionBodyHtml(q)}</td>
          <td width="5.8%" valign="middle" align="center" style="width:5.8%;padding:${dm.cellPadYPt}pt 3pt;border:1pt solid #000;mso-border-alt:solid #000 .75pt;font-size:11.5pt;font-weight:bold;text-align:center;line-height:${docQLhPct}%;">${escapeHtml(formatExamDigits(q.score, useEnglishDigits))}</td>
        </tr>`;
      })
      .join('\n');

    const footerHtml = showFooterRow
      ? `<tr>
          <td style="padding:3pt 3pt;border:1pt solid #000;mso-border-alt:solid #000 .75pt;">&nbsp;</td>
          <td style="padding:3pt 6pt;border:1pt solid #000;mso-border-alt:solid #000 .75pt;font-size:11.5pt;font-weight:bold;text-align:center;line-height:95%;">${escapeHtml(toPersianDigits(header.footerMessage))}${isHighschool ? ' &nbsp;&nbsp; جمع بارم :' : ''}</td>
          <td align="center" style="padding:3pt 3pt;border:1pt solid #000;mso-border-alt:solid #000 .75pt;font-size:11.5pt;font-weight:bold;text-align:center;line-height:95%;">${escapeHtml(totalScore)}</td>
        </tr>`
      : '';

    return `<table width="100%" cellspacing="0" cellpadding="0" dir="rtl" class="doc-q" style="width:100%;table-layout:fixed;border-collapse:collapse;border:1pt solid #000;mso-border-alt:solid #000 .75pt;">
      <colgroup>
        <col style="width:5.2%"><col style="width:89%"><col style="width:5.8%">
      </colgroup>
      <thead>
        <tr style="background:#f8fafc;">
          <th width="5.2%" style="width:5.2%;padding:3pt 3pt;border:1pt solid #000;mso-border-alt:solid #000 .75pt;font-size:11pt;font-weight:bold;text-align:center;background:#f8fafc;line-height:95%;">ردیف</th>
          <th width="89%" style="width:89%;padding:3pt 6pt;border:1pt solid #000;mso-border-alt:solid #000 .75pt;font-size:11pt;font-weight:bold;text-align:center;background:#f8fafc;line-height:95%;">${renderMixedHtml(questionsColTitle)}</th>
          <th width="5.8%" style="width:5.8%;padding:3pt 3pt;border:1pt solid #000;mso-border-alt:solid #000 .75pt;font-size:11pt;font-weight:bold;text-align:center;background:#f8fafc;line-height:95%;">${isHighschool ? 'بارم' : 'نمره'}</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        ${footerHtml}
      </tbody>
    </table>`;
  };

  let bodyBlocksHtml = '';
  const repeatOdd = header.repeatHeaderOnPages !== false && showSchoolHeader;
  if (repeatOdd && pages.length > 2) {
    const blocks: string[] = [];
    for (let i = 0; i < pages.length; i += 2) {
      const pair = pages.slice(i, i + 2);
      const pairItems = pair.flatMap((p) => p.items);
      const hasFooter = pair.some((p) => p.showFooterRow);
      const hdrHtml = buildWordHeaderHtml(String(i + 1));
      const tblHtml = buildWordQuestionsTable(pairItems, hasFooter);
      blocks.push(`${hdrHtml}${tblHtml}`);
    }
    bodyBlocksHtml = blocks.join(
      '<br clear="all" style="page-break-before:always;mso-break-type:page-break;" />'
    );
  } else {
    const allItems = questions.map((question, globalIndex) => ({ question, globalIndex }));
    const hdrHtml = showSchoolHeader
      ? buildWordHeaderHtml(header.pageNumber?.trim() || '1')
      : '';
    const tblHtml = buildWordQuestionsTable(allItems, true);
    bodyBlocksHtml = `${hdrHtml}${tblHtml}`;
  }

  return `<html xmlns:v="urn:schemas-microsoft-com:vml"
xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40" lang="fa" dir="rtl">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
<title>${escapeHtml(header.examTitleAndYear || 'برگه آزمون')}</title>
<!--[if gte mso 9]><xml>
 <w:WordDocument>
  <w:View>Print</w:View>
  <w:Zoom>100</w:Zoom>
  <w:DoNotOptimizeForBrowser/>
 </w:WordDocument>
</xml><![endif]-->
<style>
  @page WordSection1 {
    size: 210mm 297mm;
    margin: 1.0cm 1.2cm 1.0cm 1.2cm;
    mso-header-margin: 0.5cm;
    mso-footer-margin: 0.5cm;
    mso-paper-source: 0;
  }
  div.WordSection1 { page: WordSection1; }
  body {
    margin: 0;
    padding: 0;
    direction: rtl;
    font-family: ${faFontCss};
    font-size: 11.5pt;
    line-height: 95%;
    mso-line-height-rule: auto;
    color: #000000;
  }
  p, div { margin: 0; padding: 0; line-height: 95%; mso-line-height-rule: auto; }
  table { border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
  .en-inline { font-family: ${enFontCss}; font-size: 10pt; direction: ltr; unicode-bidi: embed; }
  .q-inline-tbl { border-collapse: collapse; border: 1pt solid #000; margin-top: 2pt; }
  .q-inline-tbl td { border: 1pt solid #000; padding: 2pt 4pt; text-align: center; font-size: 10.5pt; }
</style>
</head>
<body lang="FA" dir="rtl">
<div class="WordSection1" dir="rtl">
${bodyBlocksHtml}
</div>
</body>
</html>`;
}

function buildWordMhtmlDocClient(html: string): string {
  const parts: Array<{ mime: string; loc: string; b64: string }> = [];
  let imgIdx = 0;
  const rewritten = html.replace(
    /src="(data:image\/(png|jpeg|jpg|gif);base64,([A-Za-z0-9+/=\s]+))"/gi,
    (_full, _dataUrl, rawExt: string, rawB64: string) => {
      imgIdx++;
      const ext = rawExt.toLowerCase() === 'jpeg' ? 'jpg' : rawExt.toLowerCase();
      const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
      const loc = `file:///C:/tarrah_img_${imgIdx}.${ext}`;
      const cleaned = rawB64.replace(/\s+/g, '');
      const chunked = cleaned.match(/.{1,76}/g)?.join('\r\n') ?? cleaned;
      parts.push({ mime, loc, b64: chunked });
      return `src="${loc}"`;
    }
  );
  if (parts.length === 0) {
    return `\ufeff${html}`;
  }
  const boundary = `----=_NextPart_TarrahSoal_${Date.now().toString(16)}`;
  const crlf = '\r\n';
  let out = `MIME-Version: 1.0${crlf}`;
  out += `Content-Type: multipart/related; boundary="${boundary}"${crlf}${crlf}`;
  out += `--${boundary}${crlf}`;
  out += `Content-Type: text/html; charset="utf-8"${crlf}`;
  out += `Content-Transfer-Encoding: 8bit${crlf}${crlf}`;
  out += `${rewritten}${crlf}${crlf}`;
  for (const p of parts) {
    out += `--${boundary}${crlf}`;
    out += `Content-Location: ${p.loc}${crlf}`;
    out += `Content-Transfer-Encoding: base64${crlf}`;
    out += `Content-Type: ${p.mime}${crlf}${crlf}`;
    out += `${p.b64}${crlf}`;
  }
  out += `--${boundary}--${crlf}`;
  return out;
}

export function downloadStandardExamDoc(
  header: ExamHeaderConfig,
  questions: ExamQuestion[],
  showInlineKey = false
): void {
  const html = generateStandardExamDocHtml(header, questions, showInlineKey);
  const payload = buildWordMhtmlDocClient(html);
  const blob = new Blob([payload], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = showInlineKey ? 'azmoon-standard-with-key.doc' : 'azmoon-standard.doc';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

