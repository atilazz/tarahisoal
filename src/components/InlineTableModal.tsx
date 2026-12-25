import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Image as ImageIcon,
  Minus,
  Plus,
  Sigma,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildInlineCellImageToken,
  buildTableMergeMap,
  INLINE_CELL_IMAGE_REGEX,
  InlineTableSpec,
  normalizeTableMerges,
  serializeInlineTableToken,
  toPersianDigits,
} from '../utils/mixedTextHelpers';
import { TableMergeSpan } from '../types/examBuilder';
import { persistImageToUserLibrary } from '../utils/imageUploadHelper';
import { hasMathFormula, renderKaTeXHtml } from '../utils/richTextMath';
import { mdToWysiwygHtml, wysiwygDomToMd } from './RichWysiwygEditor';
import { MathFormulaModal } from './MathFormulaModal';
import { ImageCropperModal } from './ImageCropperModal';
import { LocalLibraryImageInput, UserImageLibraryModal } from './UserImageLibraryModal';

interface RichTableCellHandle {
  focus: () => void;
  toggleFormat: (cmd: 'bold' | 'underline') => void;
}

interface RichTableCellEditorProps {
  value: string;
  placeholder: string;
  dir: 'rtl' | 'ltr' | 'auto';
  alignClass: string;
  isMono: boolean;
  onFocusCell: () => void;
  onChangeText: (nextText: string) => void;
  onFormatStateChange: (state: { bold: boolean; underline: boolean }) => void;
}

const RichTableCellEditor = React.forwardRef<RichTableCellHandle, RichTableCellEditorProps>(
  ({ value, placeholder, dir, alignClass, isMono, onFocusCell, onChangeText, onFormatStateChange }, ref) => {
    const elRef = useRef<HTMLDivElement | null>(null);
    const lastMdRef = useRef<string>(value || '');
    const savedRangeRef = useRef<Range | null>(null);

    const saveSelection = useCallback(() => {
      const el = elRef.current;
      const sel = window.getSelection();
      if (!el || !sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      if (el.contains(range.commonAncestorContainer)) {
        savedRangeRef.current = range.cloneRange();
      }
    }, []);

    const emitFormatState = useCallback(() => {
      const el = elRef.current;
      const sel = window.getSelection();
      const inside = Boolean(
        el &&
          sel &&
          sel.anchorNode &&
          (el === sel.anchorNode || el.contains(sel.anchorNode)) &&
          document.activeElement === el
      );
      if (!inside) return;
      let bold = false;
      let underline = false;
      try {
        bold = Boolean(document.queryCommandState('bold'));
      } catch {
        bold = false;
      }
      try {
        underline = Boolean(document.queryCommandState('underline'));
      } catch {
        underline = false;
      }
      onFormatStateChange({ bold, underline });
    }, [onFormatStateChange]);

    const syncFromDom = useCallback(() => {
      const el = elRef.current;
      if (!el) return;
      const md = wysiwygDomToMd(el);
      lastMdRef.current = md;
      onChangeText(md);
      saveSelection();
      emitFormatState();
    }, [emitFormatState, onChangeText, saveSelection]);

    useEffect(() => {
      const el = elRef.current;
      if (!el) return;
      const incoming = String(value || '');
      if (el.innerHTML === '' && incoming !== '') {
        el.innerHTML = mdToWysiwygHtml(incoming);
        lastMdRef.current = incoming;
      }
    }, []);

    useEffect(() => {
      const el = elRef.current;
      if (!el) return;
      const incoming = String(value || '');
      if (incoming !== lastMdRef.current) {
        el.innerHTML = mdToWysiwygHtml(incoming);
        lastMdRef.current = incoming;
      }
    }, [value]);

    const runToggleCommand = useCallback(
      (cmd: 'bold' | 'underline') => {
        const el = elRef.current;
        if (!el) return;
        el.focus();
        const sel = window.getSelection();
        if (sel) {
          if (
            (sel.rangeCount === 0 || !el.contains(sel.anchorNode)) &&
            savedRangeRef.current &&
            el.contains(savedRangeRef.current.commonAncestorContainer)
          ) {
            try {
              sel.removeAllRanges();
              sel.addRange(savedRangeRef.current);
            } catch {
              // ignore
            }
          }
          // If cursor has no selection (collapsed) inside non-empty cell, select all cell content so click toggles entire cell cleanly
          if (sel.rangeCount === 0 || !el.contains(sel.anchorNode) || sel.isCollapsed) {
            if ((el.textContent || '').trim().length > 0) {
              const allRange = document.createRange();
              allRange.selectNodeContents(el);
              sel.removeAllRanges();
              sel.addRange(allRange);
            }
          }
        }
        try {
          document.execCommand('styleWithCSS', false, 'false');
        } catch {
          // ignore
        }
        try {
          document.execCommand(cmd, false);
        } catch {
          // ignore
        }
        syncFromDom();
      },
      [syncFromDom]
    );

    useImperativeHandle(
      ref,
      () => ({
        focus: () => {
          const el = elRef.current;
          if (!el) return;
          el.focus();
          emitFormatState();
        },
        toggleFormat: runToggleCommand,
      }),
      [emitFormatState, runToggleCommand]
    );

    const isEmpty = !String(value || '');

    return (
      <div className="relative w-full">
        {isEmpty && placeholder && (
          <div
            aria-hidden="true"
            dir={dir}
            className={`pointer-events-none select-none absolute inset-x-1.5 top-1.5 text-xs text-slate-400 truncate ${alignClass}`}
          >
            {placeholder}
          </div>
        )}
        <div
          ref={elRef}
          contentEditable
          suppressContentEditableWarning
          spellCheck={false}
          dir={dir}
          onFocus={() => {
            onFocusCell();
            saveSelection();
            emitFormatState();
          }}
          onInput={syncFromDom}
          onKeyUp={() => {
            saveSelection();
            emitFormatState();
          }}
          onMouseUp={() => {
            saveSelection();
            emitFormatState();
          }}
          onBlur={() => {
            saveSelection();
            const el = elRef.current;
            if (!el) return;
            const md = wysiwygDomToMd(el);
            if (md !== lastMdRef.current) {
              lastMdRef.current = md;
              onChangeText(md);
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            const txt = e.clipboardData?.getData('text/plain') || '';
            try {
              document.execCommand('insertText', false, txt);
            } catch {
              // ignore
            }
            syncFromDom();
          }}
          onKeyDown={(e) => {
            const mod = e.ctrlKey || e.metaKey;
            if (mod) {
              const k = (e.key || '').toLowerCase();
              if (k === 'b') {
                e.preventDefault();
                runToggleCommand('bold');
              } else if (k === 'u') {
                e.preventDefault();
                runToggleCommand('underline');
              }
            }
          }}
          className={`w-full min-h-[30px] bg-transparent text-xs outline-none focus:bg-sky-50/70 rounded px-1.5 py-1.5 transition-colors whitespace-pre-wrap break-words font-normal text-slate-900 [&_strong]:font-extrabold [&_b]:font-extrabold [&_u]:underline [&_u]:underline-offset-[3px] ${alignClass} ${
            isMono ? 'font-mono' : ''
          }`}
        />
      </div>
    );
  }
);
RichTableCellEditor.displayName = 'RichTableCellEditor';

interface InlineTableModalProps {
  open: boolean;
  targetLabel: string;
  initialSpec?: InlineTableSpec | null;
  isEditing?: boolean;
  localImages?: LocalLibraryImageInput[];
  onClose: () => void;
  onInsert: (token: string, spec: InlineTableSpec) => void;
}

function createDefaultCells(rows: number, cols: number, headerRow: boolean): string[][] {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) =>
      r === 0 && headerRow ? `ستون ${toPersianDigits(c + 1)}` : ''
    )
  );
}

function extractCellImages(val: string): {
  textOnly: string;
  images: Array<{ raw: string; width: number; dataUrl: string }>;
} {
  const images: Array<{ raw: string; width: number; dataUrl: string }> = [];
  const regex = new RegExp(INLINE_CELL_IMAGE_REGEX.source, 'g');
  const textOnly = String(val ?? '')
    .replace(regex, (full, w, dataUrl) => {
      images.push({
        raw: full,
        width: Math.max(24, Math.min(320, parseInt(w, 10) || 90)),
        dataUrl,
      });
      return '';
    })
    .replace(/\s{2,}/g, ' ')
    .trim();
  return { textOnly, images };
}

export const InlineTableModal: React.FC<InlineTableModalProps> = ({
  open,
  targetLabel,
  initialSpec,
  isEditing = false,
  localImages,
  onClose,
  onInsert,
}) => {
  const [rows, setRows] = useState(3);
  const [cols, setCols] = useState(3);
  const [widthPercent, setWidthPercent] = useState<100 | 75 | 50>(100);
  const [align, setAlign] = useState<'center' | 'right' | 'left'>('center');
  const [direction, setDirection] = useState<'rtl' | 'ltr'>('rtl');
  const [cellAlign, setCellAlign] = useState<'right' | 'center' | 'left'>('center');
  const [headerRow, setHeaderRow] = useState(true);
  const [outerBorder, setOuterBorder] = useState(true);
  const [innerBorder, setInnerBorder] = useState(true);
  const [cells, setCells] = useState<string[][]>(() => createDefaultCells(3, 3, true));
  const [merges, setMerges] = useState<TableMergeSpan[]>([]);
  const removedHeaderRowRef = useRef<string[] | null>(null);
  const [copied, setCopied] = useState(false);

  const [focusedCell, setFocusedCell] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [activeCellFormat, setActiveCellFormat] = useState<{ bold: boolean; underline: boolean }>({
    bold: false,
    underline: false,
  });
  const [cellFormulaOpen, setCellFormulaOpen] = useState(false);
  const [cellLibraryOpen, setCellLibraryOpen] = useState(false);
  const [cropSource, setCropSource] = useState<{
    source: File | string;
    name?: string;
    targetCell: { r: number; c: number };
  } | null>(null);
  const cellFileInputRef = useRef<HTMLInputElement | null>(null);
  const cellInputRefs = useRef<Record<string, RichTableCellHandle | null>>({});

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    setFocusedCell({ r: 0, c: 0 });
    setCellFormulaOpen(false);
    setCellLibraryOpen(false);
    setCropSource(null);
    if (initialSpec && initialSpec.cells.length > 0) {
      const rCount = Math.max(1, Math.min(12, initialSpec.rows || initialSpec.cells.length));
      const cCount = Math.max(
        1,
        Math.min(8, initialSpec.cols || initialSpec.cells[0]?.length || 3)
      );
      const w: 100 | 75 | 50 =
        initialSpec.widthPercent === 75 || initialSpec.widthPercent === 50
          ? initialSpec.widthPercent
          : 100;
      setRows(rCount);
      setCols(cCount);
      setWidthPercent(w);
      setAlign(initialSpec.align || 'center');
      const initDir: 'rtl' | 'ltr' = initialSpec.direction === 'ltr' ? 'ltr' : 'rtl';
      setDirection(initDir);
      setCellAlign(
        initialSpec.cellAlign === 'right' ||
          initialSpec.cellAlign === 'center' ||
          initialSpec.cellAlign === 'left'
          ? initialSpec.cellAlign
          : initDir === 'ltr'
            ? 'left'
            : 'center'
      );
      setHeaderRow(initialSpec.headerRow !== false);
      setOuterBorder(initialSpec.outerBorder !== false);
      setInnerBorder(initialSpec.innerBorder !== false);
      setCells(
        Array.from({ length: rCount }, (_, r) =>
          Array.from({ length: cCount }, (_, c) => initialSpec.cells[r]?.[c] ?? '')
        )
      );
      setMerges(normalizeTableMerges(initialSpec.merges, rCount, cCount));
    } else {
      setRows(3);
      setCols(3);
      setWidthPercent(100);
      setAlign('center');
      setDirection('rtl');
      setCellAlign('center');
      setHeaderRow(true);
      setOuterBorder(true);
      setInnerBorder(true);
      setCells(createDefaultCells(3, 3, true));
      setMerges([]);
    }
    removedHeaderRowRef.current = null;
  }, [open, initialSpec]);

  if (!open) return null;

  const resizeGrid = (nextRows: number, nextCols: number) => {
    const clampedR = Math.max(1, Math.min(12, nextRows));
    const clampedC = Math.max(1, Math.min(8, nextCols));
    setRows(clampedR);
    setCols(clampedC);
    setFocusedCell((prev) => ({
      r: Math.min(prev.r, clampedR - 1),
      c: Math.min(prev.c, clampedC - 1),
    }));
    setCells((prev) =>
      Array.from({ length: clampedR }, (_, r) =>
        Array.from({ length: clampedC }, (_, c) => {
          if (prev[r] && typeof prev[r][c] === 'string') return prev[r][c];
          if (r === 0 && headerRow) {
            return direction === 'ltr' ? `Column ${c + 1}` : `ستون ${toPersianDigits(c + 1)}`;
          }
          return '';
        })
      )
    );
    setMerges((prev) => normalizeTableMerges(prev, clampedR, clampedC));
  };

  const handleCellTextChange = (r: number, c: number, nextText: string) => {
    setCells((prev) =>
      prev.map((row, ri) =>
        ri === r
          ? row.map((v, ci) => {
              if (ci !== c) return v;
              const { images } = extractCellImages(v);
              const imgTokens = images.map((im) => im.raw).join(' ');
              if (!imgTokens) return nextText;
              return nextText.trim() ? `${imgTokens} ${nextText.trim()}` : imgTokens;
            })
          : row
      )
    );
  };

  const appendTokenToCell = (r: number, c: number, token: string) => {
    setCells((prev) =>
      prev.map((row, ri) =>
        ri === r
          ? row.map((v, ci) => {
              if (ci !== c) return v;
              const cur = (v || '').trim();
              if (!cur) return token;
              if (token.startsWith('{{IMG:')) {
                const { textOnly, images } = extractCellImages(cur);
                return [...images.map((im) => im.raw), token, textOnly].filter(Boolean).join(' ').trim();
              }
              return `${cur} ${token}`;
            })
          : row
      )
    );
  };

  const removeImageFromCell = (r: number, c: number, imgIdx: number) => {
    setCells((prev) =>
      prev.map((row, ri) =>
        ri === r
          ? row.map((v, ci) => {
              if (ci !== c) return v;
              const { textOnly, images } = extractCellImages(v);
              const nextImgs = images.filter((_, idx) => idx !== imgIdx).map((im) => im.raw);
              return [...nextImgs, textOnly].filter(Boolean).join(' ').trim();
            })
          : row
      )
    );
  };

  const updateCellImageWidth = (r: number, c: number, imgIdx: number, nextWidth: number) => {
    setCells((prev) =>
      prev.map((row, ri) =>
        ri === r
          ? row.map((v, ci) => {
              if (ci !== c) return v;
              const { textOnly, images } = extractCellImages(v);
              const nextImgs = images.map((im, idx) =>
                idx === imgIdx ? buildInlineCellImageToken(im.dataUrl, nextWidth) : im.raw
              );
              return [...nextImgs, textOnly].filter(Boolean).join(' ').trim();
            })
          : row
      )
    );
  };

  const handleClearCells = () => {
    setCells((prev) => prev.map((row) => row.map(() => '')));
  };

  const handleFlipColumns = () => {
    setCells((prev) => prev.map((row) => [...row].reverse()));
    setMerges((prev) =>
      normalizeTableMerges(
        prev.map((m) => ({ ...m, c: Math.max(0, cols - (m.c + m.cs)) })),
        rows,
        cols
      )
    );
  };

  const mergeMap = buildTableMergeMap(rows, cols, merges);
  const activeSpanInfo = mergeMap.originAt(focusedCell.r, focusedCell.c);
  const activeIsMerged = activeSpanInfo.rs > 1 || activeSpanInfo.cs > 1;

  const combineRectText = (r0: number, c0: number, rs: number, cs: number) => {
    const parts: string[] = [];
    for (let rr = r0; rr < r0 + rs; rr++) {
      for (let cc = c0; cc < c0 + cs; cc++) {
        const v = String(cells[rr]?.[cc] ?? '').trim();
        if (v) parts.push(v);
      }
    }
    return parts.join(' ').trim();
  };

  const applyMergeRect = (r0: number, c0: number, rs: number, cs: number) => {
    const combined = combineRectText(r0, c0, rs, cs);
    setCells((prev) =>
      prev.map((row, ri) =>
        row.map((val, ci) => {
          if (ri === r0 && ci === c0) return combined;
          if (ri >= r0 && ri < r0 + rs && ci >= c0 && ci < c0 + cs) return '';
          return val;
        })
      )
    );
    setMerges((prev) => {
      const kept = prev.filter((m) => {
        const noOverlap =
          m.r + m.rs <= r0 || m.r >= r0 + rs || m.c + m.cs <= c0 || m.c >= c0 + cs;
        return noOverlap;
      });
      return normalizeTableMerges([...kept, { r: r0, c: c0, rs, cs }], rows, cols);
    });
    setFocusedCell({ r: r0, c: c0 });
  };

  const handleMergeEntireRow = () => {
    if (cols < 2) return;
    applyMergeRect(focusedCell.r, 0, 1, cols);
  };

  const handleMergeEntireCol = () => {
    if (rows < 2) return;
    applyMergeRect(0, focusedCell.c, rows, 1);
  };

  const handleMergeNext = () => {
    const { r, c } = focusedCell;
    const cur = mergeMap.originAt(r, c);
    const nextC = c + cur.cs;
    if (nextC >= cols) return;
    const neighbor = mergeMap.findOwner(r, nextC);
    const newRs = neighbor ? Math.max(cur.rs, neighbor.r + neighbor.rs - r) : cur.rs;
    const newR = neighbor ? Math.min(r, neighbor.r) : r;
    const newCs = neighbor ? Math.max(c + cur.cs, neighbor.c + neighbor.cs) - c : cur.cs + 1;
    applyMergeRect(newR, c, newRs, newCs);
  };

  const handleMergeDown = () => {
    const { r, c } = focusedCell;
    const cur = mergeMap.originAt(r, c);
    const nextR = r + cur.rs;
    if (nextR >= rows) return;
    const neighbor = mergeMap.findOwner(nextR, c);
    const newC = neighbor ? Math.min(c, neighbor.c) : c;
    const newCs = neighbor ? Math.max(c + cur.cs, neighbor.c + neighbor.cs) - newC : cur.cs;
    const newRs = neighbor ? Math.max(r + cur.rs, neighbor.r + neighbor.rs) - r : cur.rs + 1;
    applyMergeRect(r, newC, newRs, newCs);
  };

  const handleUnmergeActive = () => {
    const { r, c } = focusedCell;
    setMerges((prev) => prev.filter((m) => !(m.r === r && m.c === c)));
  };

  const toggleCellTextFormatting = (cmd: 'bold' | 'underline') => {
    const { r, c } = focusedCell;
    const handle = cellInputRefs.current[`${r}-${c}`];
    if (handle) {
      handle.toggleFormat(cmd);
    }
  };

  const buildSpec = (): InlineTableSpec => {
    const cleanMerges = normalizeTableMerges(merges, rows, cols);
    return {
      rows,
      cols,
      widthPercent,
      align,
      headerRow,
      direction,
      cellAlign,
      outerBorder,
      innerBorder,
      merges: cleanMerges.length > 0 ? cleanMerges : undefined,
      cells: cells.map((row) => row.map((c) => c)),
    };
  };

  const handleCopyToken = async () => {
    const token = serializeInlineTableToken(buildSpec());
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = token;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleConfirm = () => {
    const spec = buildSpec();
    const token = serializeInlineTableToken(spec);
    onInsert(token, spec);
    onClose();
  };

  const previewMargin =
    widthPercent >= 100
      ? '0'
      : align === 'center'
      ? '0 auto'
      : align === 'left'
      ? '0 auto 0 0'
      : '0 0 0 auto';

  const isLtr = direction === 'ltr';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hidden file input for cell images */}
        <input
          ref={cellFileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            setCropSource({
              source: file,
              name: file.name,
              targetCell: { ...focusedCell },
            });
          }}
        />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/80 bg-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Table2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                {isEditing ? 'ویرایش جدول' : 'ساخت و درج جدول'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                مقصد درج: <span className="font-bold text-slate-700">{targetLabel}</span> — پشتیبانی از فرمول ریاضی، تصویر داخل سلول و کنترل بردر خارجی/داخلی
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
            title="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Controls Bar */}
        <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200/70 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Rows & Cols steppers */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 rounded-2xl bg-white border border-slate-200 px-3 py-1.5 shadow-xs">
                <span className="text-xs font-bold text-slate-600">سطرها:</span>
                <button
                  type="button"
                  onClick={() => resizeGrid(rows - 1, cols)}
                  disabled={rows <= 1}
                  className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                  title="کاهش سطر"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="min-w-[1.5rem] text-center text-sm font-extrabold text-slate-900">
                  {toPersianDigits(rows)}
                </span>
                <button
                  type="button"
                  onClick={() => resizeGrid(rows + 1, cols)}
                  disabled={rows >= 12}
                  className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                  title="افزایش سطر"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="inline-flex items-center gap-2 rounded-2xl bg-white border border-slate-200 px-3 py-1.5 shadow-xs">
                <span className="text-xs font-bold text-slate-600">ستون‌ها:</span>
                <button
                  type="button"
                  onClick={() => resizeGrid(rows, cols - 1)}
                  disabled={cols <= 1}
                  className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                  title="کاهش ستون"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="min-w-[1.5rem] text-center text-sm font-extrabold text-slate-900">
                  {toPersianDigits(cols)}
                </span>
                <button
                  type="button"
                  onClick={() => resizeGrid(rows, cols + 1)}
                  disabled={cols >= 8}
                  className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                  title="افزایش ستون"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Width & Alignment pills */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-1 rounded-2xl bg-white border border-slate-200 px-2 py-1 shadow-xs">
                <span className="text-xs font-bold text-slate-500 px-1.5">عرض:</span>
                {([100, 75, 50] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWidthPercent(w)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      widthPercent === w
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {w === 100 ? 'تمام صفحه (۱۰۰٪)' : `${toPersianDigits(w)}٪`}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1 rounded-2xl bg-white border border-slate-200 px-1.5 py-1 shadow-xs">
                {(
                  [
                    { id: 'center', label: 'وسط' },
                    { id: 'right', label: 'راست' },
                    { id: 'left', label: 'چپ' },
                  ] as const
                ).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAlign(a.id)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      align === a.id
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={headerRow}
                  onChange={(e) => {
                    const nextChecked = e.target.checked;
                    if (!nextChecked && headerRow) {
                      if (rows > 1) {
                        removedHeaderRowRef.current = cells[0] ? [...cells[0]] : null;
                        const nextRows = rows - 1;
                        setRows(nextRows);
                        setCells((prev) => prev.slice(1));
                        setMerges((prev) =>
                          normalizeTableMerges(
                            prev
                              .map((m) => {
                                if (m.r === 0) {
                                  if (m.rs <= 1) return null;
                                  return { ...m, r: 0, rs: m.rs - 1 };
                                }
                                return { ...m, r: m.r - 1 };
                              })
                              .filter((m): m is TableMergeSpan => m !== null),
                            nextRows,
                            cols
                          )
                        );
                        setFocusedCell((prev) => ({
                          r: Math.max(0, Math.min(nextRows - 1, prev.r - 1)),
                          c: Math.min(prev.c, cols - 1),
                        }));
                      }
                      setHeaderRow(false);
                    } else if (nextChecked && !headerRow) {
                      const saved = removedHeaderRowRef.current;
                      removedHeaderRowRef.current = null;
                      const hdrCells =
                        saved && saved.length > 0
                          ? Array.from({ length: cols }, (_, c) => saved[c] ?? '')
                          : Array.from({ length: cols }, (_, c) =>
                              direction === 'ltr' ? `Column ${c + 1}` : `ستون ${toPersianDigits(c + 1)}`
                            );
                      if (saved && rows < 12) {
                        const nextRows = rows + 1;
                        setRows(nextRows);
                        setCells((prev) => [hdrCells, ...prev]);
                        setMerges((prev) =>
                          normalizeTableMerges(
                            prev.map((m) => ({ ...m, r: m.r + 1 })),
                            nextRows,
                            cols
                          )
                        );
                      }
                      setHeaderRow(true);
                    }
                  }}
                  className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                />
                ردیف اول سرستون باشد
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={outerBorder}
                  onChange={(e) => setOuterBorder(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                />
                کادر خارجی جدول
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={innerBorder}
                  onChange={(e) => setInnerBorder(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                />
                خطوط داخلی جدول
              </label>

              <div className="inline-flex items-center gap-1 rounded-2xl bg-white border border-slate-200 px-1.5 py-1 shadow-xs">
                <span className="text-[11px] font-bold text-slate-500 px-1.5">جهت:</span>
                <button
                  type="button"
                  onClick={() => {
                    setDirection('rtl');
                    if (cellAlign === 'left') setCellAlign('center');
                  }}
                  className={`px-2 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                    direction === 'rtl'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  راست‌چین
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDirection('ltr');
                    setCellAlign('left');
                  }}
                  className={`px-2 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                    direction === 'ltr'
                      ? 'bg-sky-700 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  چپ‌چین (EN)
                </button>
              </div>

              <div className="inline-flex items-center gap-1 rounded-2xl bg-white border border-slate-200 px-1.5 py-1 shadow-xs">
                <span className="text-[11px] font-bold text-slate-500 px-1.5">چیدمان سلول:</span>
                {(
                  [
                    { id: 'right', label: 'راست‌چین' },
                    { id: 'center', label: 'وسط‌چین' },
                    { id: 'left', label: 'چپ‌چین' },
                  ] as const
                ).map((ca) => (
                  <button
                    key={ca.id}
                    type="button"
                    onClick={() => setCellAlign(ca.id)}
                    className={`px-2 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                      cellAlign === ca.id
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {ca.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleFlipColumns}
                disabled={cols < 2}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 hover:text-sky-800 hover:bg-sky-50 border border-sky-200 bg-white disabled:opacity-40 px-2.5 py-1 rounded-xl transition-colors cursor-pointer"
                title="جای ستون‌های راست و چپ جدول را برعکس می‌کند"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                برعکس کردن ستون‌ها
              </button>

              <button
                type="button"
                onClick={handleClearCells}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-xl transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                خالی کردن
              </button>
            </div>
          </div>

          {/* Focused Cell Rich Insertion Bar (Bold, Underline, Merge, Formula & Image inside cells) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
            <div className="text-[11.5px] text-slate-600 font-semibold flex flex-wrap items-center gap-2">
              <span>
                سلول انتخاب‌شده:{' '}
                <span className="font-extrabold text-emerald-700">
                  سطر {toPersianDigits(focusedCell.r + 1)}، ستون {toPersianDigits(focusedCell.c + 1)}
                </span>
              </span>
              {activeIsMerged && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10.5px] font-bold text-amber-800">
                  ادغام‌شده: {toPersianDigits(activeSpanInfo.rs)}×{toPersianDigits(activeSpanInfo.cs)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggleCellTextFormatting('bold')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer ${
                  activeCellFormat.bold
                    ? 'bg-emerald-600 border-emerald-700 text-white shadow-xs'
                    : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                }`}
                title="بولد / عادی کردن متن انتخاب‌شده یا کل سلول"
              >
                <span>B بولد</span>
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggleCellTextFormatting('underline')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold underline underline-offset-4 transition-colors cursor-pointer ${
                  activeCellFormat.underline
                    ? 'bg-emerald-600 border-emerald-700 text-white shadow-xs'
                    : 'bg-white hover:bg-slate-100 border-slate-300 text-slate-800'
                }`}
                title="زیرخط‌دار / حذف زیرخط متن انتخاب‌شده یا کل سلول"
              >
                <span>U زیرخط</span>
              </button>

              <button
                type="button"
                onClick={() => setCellFormulaOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-bold transition-colors cursor-pointer"
              >
                <Sigma className="w-3.5 h-3.5" />
                <span>درج فرمول</span>
              </button>

              <button
                type="button"
                onClick={() => setCellLibraryOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold transition-colors cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>تصویر در سلول</span>
              </button>
            </div>
          </div>

          {/* Merge / Split Controls Row */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-200/60">
            <span className="text-[11px] font-bold text-slate-500 ml-1">ادغام سلول‌ها:</span>
            <button
              type="button"
              onClick={handleMergeEntireRow}
              disabled={cols < 2}
              className="px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-40 text-indigo-800 text-[11px] font-bold transition-colors cursor-pointer"
              title="همه خانه‌های این سطر را یکی می‌کند تا یک متن کامل داخلش قرار گیرد"
            >
              ↔ ادغام کل سطر
            </button>
            <button
              type="button"
              onClick={handleMergeEntireCol}
              disabled={rows < 2}
              className="px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-40 text-indigo-800 text-[11px] font-bold transition-colors cursor-pointer"
              title="همه خانه‌های این ستون را یکی می‌کند"
            >
              ↕ ادغام کل ستون
            </button>
            <button
              type="button"
              onClick={handleMergeNext}
              disabled={focusedCell.c + activeSpanInfo.cs >= cols}
              className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-700 text-[11px] font-bold transition-colors cursor-pointer"
              title="سلول فعال را با خانه بعدی در همین سطر ادغام می‌کند"
            >
              + ادغام افقی
            </button>
            <button
              type="button"
              onClick={handleMergeDown}
              disabled={focusedCell.r + activeSpanInfo.rs >= rows}
              className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-700 text-[11px] font-bold transition-colors cursor-pointer"
              title="سلول فعال را با خانه پایینی در همین ستون ادغام می‌کند"
            >
              + ادغام عمودی
            </button>
            <button
              type="button"
              onClick={handleUnmergeActive}
              disabled={!activeIsMerged}
              className="px-2.5 py-1 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-40 text-amber-800 text-[11px] font-bold transition-colors cursor-pointer"
              title="ادغام سلول انتخاب‌شده را لغو کرده و به خانه‌های جدا برمی‌گرداند"
            >
              ⤢ لغو ادغام
            </button>
          </div>
        </div>

        {/* Editable Grid Preview */}
        <div className="p-5 max-h-[50vh] overflow-y-auto bg-slate-50/30">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-slate-700">
                متن، فرمول ($...$) یا تصویر را در هر خانه وارد کنید:
                {(!outerBorder || !innerBorder) && (
                  <span className="mr-2 text-[11px] font-semibold text-amber-700">
                    (خط‌چین‌های خاکستری فقط راهنمای ویرایش‌اند و در برگه چاپ نمی‌شوند)
                  </span>
                )}
              </p>
              <span className="text-xs font-extrabold text-emerald-700 shrink-0 mr-2">
                {toPersianDigits(rows)} × {toPersianDigits(cols)} · عرض {toPersianDigits(widthPercent)} ٪
              </span>
            </div>

            <div className="overflow-x-auto pb-1">
              <table
                dir={direction}
                className="border-collapse"
                style={{
                  width: `${widthPercent}%`,
                  margin: previewMargin,
                  tableLayout: 'fixed',
                }}
              >
                <tbody>
                  {cells.map((row, r) => {
                    const isHdr = headerRow && r === 0;
                    return (
                      <tr key={r} style={{ backgroundColor: isHdr ? '#f2f2f2' : '#ffffff' }}>
                        {row.map((val, c) => {
                          if (mergeMap.isCovered(r, c)) return null;
                          const span = mergeMap.originAt(r, c);
                          const { textOnly, images } = extractCellImages(val);
                          const isFocused = focusedCell.r === r && focusedCell.c === c;
                          const solid = '1px solid #0f172a';
                          const guide = '1px dashed #cbd5e1';
                          const endR = r + span.rs - 1;
                          const endC = c + span.cs - 1;
                          const bTop = r === 0 ? (outerBorder ? solid : guide) : innerBorder ? solid : guide;
                          const bBottom = endR === rows - 1 ? (outerBorder ? solid : guide) : innerBorder ? solid : guide;
                          const isLeftEdge = isLtr ? c === 0 : endC === cols - 1;
                          const isRightEdge = isLtr ? endC === cols - 1 : c === 0;
                          const bLeft = isLeftEdge ? (outerBorder ? solid : guide) : innerBorder ? solid : guide;
                          const bRight = isRightEdge ? (outerBorder ? solid : guide) : innerBorder ? solid : guide;
                          const formulaPreview = hasMathFormula(textOnly)
                            ? textOnly.match(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/)
                            : null;

                          return (
                            <td
                              key={c}
                              colSpan={span.cs > 1 ? span.cs : undefined}
                              rowSpan={span.rs > 1 ? span.rs : undefined}
                              onClick={() => setFocusedCell({ r, c })}
                              style={{
                                borderTop: bTop,
                                borderBottom: bBottom,
                                borderLeft: bLeft,
                                borderRight: bRight,
                                padding: '5px 6px',
                                minWidth: '100px',
                                verticalAlign: 'top',
                                outline: isFocused ? '2px solid #0284c7' : undefined,
                                outlineOffset: isFocused ? '-2px' : undefined,
                                backgroundColor: span.rs > 1 || span.cs > 1 ? (isHdr ? '#e2e8f0' : '#f8fafc') : undefined,
                              }}
                            >
                              {images.length > 0 && (
                                <div className="mb-1.5 flex flex-wrap items-start justify-center gap-2">
                                  {images.map((im, imgIdx) => {
                                    const safeW = Math.max(24, Math.min(280, Math.round(im.width) || 80));
                                    return (
                                      <div
                                        key={imgIdx}
                                        className="relative group rounded-xl border border-slate-200 bg-slate-50/90 p-1.5 flex flex-col items-center gap-1.5 max-w-full shadow-2xs"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setFocusedCell({ r, c });
                                        }}
                                      >
                                        <button
                                          type="button"
                                          onClick={() => removeImageFromCell(r, c, imgIdx)}
                                          className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-white border border-rose-200 text-rose-600 hover:bg-rose-500 hover:text-white flex items-center justify-center shadow-xs transition-colors cursor-pointer"
                                          title="حذف تصویر"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                        <img
                                          src={im.dataUrl}
                                          alt="تصویر سلول"
                                          style={{ width: `${Math.min(240, safeW)}px`, maxWidth: '100%', height: 'auto' }}
                                          className="rounded-md object-contain bg-white border border-slate-100"
                                        />
                                        <div className="flex items-center gap-1 w-full justify-center">
                                          <button
                                            type="button"
                                            onClick={() => updateCellImageWidth(r, c, imgIdx, Math.max(24, safeW - 10))}
                                            className="w-5 h-5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center text-xs font-bold leading-none cursor-pointer"
                                            title="کوچک‌تر (-۱۰px)"
                                          >
                                            −
                                          </button>
                                          <input
                                            type="range"
                                            min={24}
                                            max={280}
                                            step={5}
                                            value={safeW}
                                            onChange={(e) =>
                                              updateCellImageWidth(r, c, imgIdx, Number(e.target.value) || 80)
                                            }
                                            className="w-16 sm:w-20 h-1.5 accent-emerald-600 cursor-pointer"
                                            title={`عرض تصویر: ${toPersianDigits(safeW)} پیکسل`}
                                          />
                                          <button
                                            type="button"
                                            onClick={() => updateCellImageWidth(r, c, imgIdx, Math.min(280, safeW + 10))}
                                            className="w-5 h-5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center text-xs font-bold leading-none cursor-pointer"
                                            title="بزرگ‌تر (+۱۰px)"
                                          >
                                            +
                                          </button>
                                          <span
                                            dir="ltr"
                                            className="text-[10px] font-bold text-slate-600 min-w-[30px] text-center tabular-nums"
                                          >
                                            {safeW}px
                                          </span>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              <RichTableCellEditor
                                ref={(el) => {
                                  cellInputRefs.current[`${r}-${c}`] = el;
                                }}
                                value={textOnly}
                                onFocusCell={() => setFocusedCell({ r, c })}
                                onChangeText={(nextTxt) => handleCellTextChange(r, c, nextTxt)}
                                onFormatStateChange={setActiveCellFormat}
                                placeholder={
                                  images.length > 0
                                    ? 'کپشن اختیاری زیر عکس...'
                                    : 'متن، $فرمول$ یا خالی...'
                                }
                                dir={images.length > 0 && !textOnly ? 'rtl' : direction === 'ltr' || cellAlign === 'left' ? 'ltr' : 'auto'}
                                alignClass={
                                  cellAlign === 'right'
                                    ? 'text-right'
                                    : cellAlign === 'left'
                                      ? 'text-left'
                                      : 'text-center'
                                }
                                isMono={direction === 'ltr'}
                              />

                              {formulaPreview && (
                                <div
                                  dir="ltr"
                                  className="mt-1 px-1.5 py-0.5 rounded bg-sky-50/80 border border-sky-100 text-center text-[11px] overflow-x-auto"
                                  dangerouslySetInnerHTML={{
                                    __html: renderKaTeXHtml((formulaPreview[1] || formulaPreview[2] || '').trim(), false),
                                  }}
                                />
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
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-t border-slate-200/80 bg-white">
          <button
            type="button"
            onClick={handleCopyToken}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span className="text-emerald-700">کد جدول کپی شد! در هر بخشی Paste کنید</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-emerald-600" />
                <span>کپی جدول (برای چسباندن در هر بخش)</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 px-5 py-2.5 text-xs font-bold text-slate-600 transition-colors cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 text-xs font-extrabold shadow-sm transition-colors cursor-pointer"
            >
              <Table2 className="w-4 h-4" />
              <span>{isEditing ? 'ذخیره تغییرات جدول' : 'درج جدول'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Embedded Formula Picker for Selected Table Cell */}
      <MathFormulaModal
        open={cellFormulaOpen}
        targetLabel={`سلول سطر ${toPersianDigits(focusedCell.r + 1)} ستون ${toPersianDigits(focusedCell.c + 1)}`}
        onClose={() => setCellFormulaOpen(false)}
        onInsert={(wrappedFormula) => {
          appendTokenToCell(focusedCell.r, focusedCell.c, wrappedFormula);
        }}
      />

      {/* Embedded User Media Library Picker for Selected Table Cell */}
      <UserImageLibraryModal
        open={cellLibraryOpen}
        title="انتخاب تصویر برای درج داخل سلول جدول"
        localImages={localImages}
        onClose={() => setCellLibraryOpen(false)}
        onUploadFromDevice={() => cellFileInputRef.current?.click()}
        onSelectDirect={(picked) => {
          const token = buildInlineCellImageToken(picked.dataUrl, 90);
          appendTokenToCell(focusedCell.r, focusedCell.c, token);
        }}
        onSelectWithCrop={(picked) => {
          setCropSource({
            source: picked.dataUrl,
            name: picked.name,
            targetCell: { ...focusedCell },
          });
        }}
      />

      {/* Embedded Telegram-style Cropper for Selected Table Cell */}
      <ImageCropperModal
        open={Boolean(cropSource)}
        source={cropSource?.source || null}
        sourceName={cropSource?.name}
        title="برش تصویر قبل از درج در سلول جدول"
        onClose={() => setCropSource(null)}
        onConfirm={(res) => {
          if (cropSource) {
            void persistImageToUserLibrary(res.dataUrl, res.file?.name || cropSource.name);
            const token = buildInlineCellImageToken(res.dataUrl, 90);
            appendTokenToCell(cropSource.targetCell.r, cropSource.targetCell.c, token);
          }
          setCropSource(null);
        }}
      />
    </div>
  );
};
