import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  ImagePlus,
  Minus,
  Plus,
  Sigma,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatMatchingLabel,
  MatchingBlock,
  MatchingLabelStyle,
} from '../types/examBuilder';
import { isPrimarilyEnglish, toPersianDigits } from '../utils/mixedTextHelpers';
import { persistImageToUserLibrary } from '../utils/imageUploadHelper';
import { hasMathFormula, renderKaTeXHtml } from '../utils/richTextMath';
import { ImageCropperModal } from './ImageCropperModal';
import { MathFormulaModal } from './MathFormulaModal';
import { LocalLibraryImageInput, UserImageLibraryModal } from './UserImageLibraryModal';

interface MatchingTableModalProps {
  open: boolean;
  initialMatching?: MatchingBlock | null;
  localImages?: LocalLibraryImageInput[];
  onClose: () => void;
  onSave: (matching: MatchingBlock) => void;
  onDelete: () => void;
}

const DEFAULT_MATCHING: MatchingBlock = {
  enabled: true,
  showTitles: false,
  outerBorder: false,
  innerBorder: false,
  direction: 'rtl',
  widthPercent: 0,
  align: 'right',
  rightTitle: 'ستون اول',
  leftTitle: 'ستون دوم',
  rightStyle: '1_dash',
  leftStyle: 'fa_paren_p',
  rightItems: ['مورد اول', 'مورد دوم', 'مورد سوم'],
  leftItems: ['گزینه اول', 'گزینه دوم', 'گزینه سوم'],
};

const LABEL_STYLES: Array<{ value: MatchingLabelStyle; label: string }> = [
  { value: 'none', label: 'هیچکدام (بدون شماره/حرف)' },
  { value: '1_dash', label: '۱- ۲- ۳-' },
  { value: 'num_en', label: '1. 2. 3.' },
  { value: 'fa_paren_p', label: 'الف) ب) پ)' },
  { value: 'fa_paren_j', label: 'الف) ب) ج)' },
  { value: 'en_paren', label: 'A) B) C)' },
  { value: 'en_lower', label: 'a) b) c)' },
];

export const MatchingTableModal: React.FC<MatchingTableModalProps> = ({
  open,
  initialMatching,
  localImages,
  onClose,
  onSave,
  onDelete,
}) => {
  const [direction, setDirection] = useState<'rtl' | 'ltr'>('rtl');
  const [widthPercent, setWidthPercent] = useState<number>(0);
  const [align, setAlign] = useState<'right' | 'center' | 'left'>('right');
  const [showTitles, setShowTitles] = useState<boolean>(false);
  const [outerBorder, setOuterBorder] = useState<boolean>(false);
  const [innerBorder, setInnerBorder] = useState<boolean>(false);
  const [rightTitle, setRightTitle] = useState<string>('ستون اول');
  const [leftTitle, setLeftTitle] = useState<string>('ستون دوم');
  const [rightStyle, setRightStyle] = useState<MatchingLabelStyle>('1_dash');
  const [leftStyle, setLeftStyle] = useState<MatchingLabelStyle>('fa_paren_p');
  const [rightItems, setRightItems] = useState<string[]>(DEFAULT_MATCHING.rightItems);
  const [leftItems, setLeftItems] = useState<string[]>(DEFAULT_MATCHING.leftItems);

  const [focusedCell, setFocusedCell] = useState<{ col: 'right' | 'left'; row: number }>({
    col: 'right',
    row: 0,
  });
  const [formulaOpen, setFormulaOpen] = useState(false);
  const [cellLibraryOpen, setCellLibraryOpen] = useState(false);
  const [cropSource, setCropSource] = useState<{
    source: File | string;
    name?: string;
    targetCell: { col: 'right' | 'left'; row: number };
  } | null>(null);
  const cellImgInputRef = useRef<HTMLInputElement | null>(null);

  const appendImageDataUrlToCell = (
    targetCol: 'right' | 'left',
    targetRow: number,
    dataUrl: string,
    fileName?: string
  ) => {
    void persistImageToUserLibrary(dataUrl, fileName);
    const im = new Image();
    im.onload = () => {
      const maxSide = 220;
      const sc = Math.min(1, maxSide / Math.max(im.naturalWidth || maxSide, im.naturalHeight || maxSide));
      const cw = Math.max(20, Math.round((im.naturalWidth || maxSide) * sc));
      const ch = Math.max(20, Math.round((im.naturalHeight || maxSide) * sc));
      const cv = document.createElement('canvas');
      cv.width = cw;
      cv.height = ch;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(im, 0, 0, cw, ch);
      let dataOut = cv.toDataURL('image/jpeg', 0.82);
      if (dataOut.length > 72000) dataOut = cv.toDataURL('image/jpeg', 0.62);
      const tok = `{{IMG:80:${dataOut}}}`;
      const cur =
        targetCol === 'right'
          ? rightItems[targetRow] || ''
          : leftItems[targetRow] || '';
      const next = cur.trim() ? `${cur.trim()} ${tok}` : tok;
      handleItemChange(targetCol, targetRow, next);
    };
    im.src = dataUrl;
  };

  useEffect(() => {
    if (!open) return;
    setFormulaOpen(false);
    setCellLibraryOpen(false);
    setCropSource(null);
    setFocusedCell({ col: 'right', row: 0 });
    if (initialMatching && initialMatching.enabled) {
      const rArr =
        Array.isArray(initialMatching.rightItems) && initialMatching.rightItems.length > 0
          ? [...initialMatching.rightItems]
          : ['مورد اول', 'مورد دوم'];
      const lArr =
        Array.isArray(initialMatching.leftItems) && initialMatching.leftItems.length > 0
          ? [...initialMatching.leftItems]
          : ['گزینه اول', 'گزینه دوم'];
      const autoEn = [...rArr, ...lArr].some((t) => isPrimarilyEnglish(t));
      const dirVal: 'rtl' | 'ltr' =
        initialMatching.direction === 'ltr'
          ? 'ltr'
          : initialMatching.direction === 'rtl'
            ? 'rtl'
            : autoEn
              ? 'ltr'
              : 'rtl';
      const wpRaw = Number(initialMatching.widthPercent);
      const wp =
        wpRaw === 35 || wpRaw === 50 || wpRaw === 75 || wpRaw === 100 || wpRaw === 0
          ? wpRaw
          : 0;
      const al: 'right' | 'center' | 'left' =
        initialMatching.align === 'left' ||
        initialMatching.align === 'center' ||
        initialMatching.align === 'right'
          ? initialMatching.align
          : dirVal === 'ltr'
            ? 'left'
            : 'right';

      setDirection(dirVal);
      setWidthPercent(wp);
      setAlign(al);
      setShowTitles(initialMatching.showTitles === true);
      setOuterBorder(initialMatching.outerBorder === true);
      setInnerBorder(initialMatching.innerBorder === true);
      setRightTitle(initialMatching.rightTitle || (dirVal === 'ltr' ? 'Column A' : 'ستون اول'));
      setLeftTitle(initialMatching.leftTitle || (dirVal === 'ltr' ? 'Column B' : 'ستون دوم'));
      setRightStyle(initialMatching.rightStyle || (dirVal === 'ltr' ? 'num_en' : '1_dash'));
      setLeftStyle(initialMatching.leftStyle || (dirVal === 'ltr' ? 'en_lower' : 'fa_paren_p'));
      setRightItems(rArr);
      setLeftItems(lArr);
    } else {
      setDirection('rtl');
      setWidthPercent(0);
      setAlign('right');
      setShowTitles(false);
      setOuterBorder(false);
      setInnerBorder(false);
      setRightTitle('ستون اول');
      setLeftTitle('ستون دوم');
      setRightStyle('1_dash');
      setLeftStyle('fa_paren_p');
      setRightItems([...DEFAULT_MATCHING.rightItems]);
      setLeftItems([...DEFAULT_MATCHING.leftItems]);
    }
  }, [open, initialMatching]);

  if (!open) return null;

  const isLtr = direction === 'ltr';
  const rowCount = Math.max(rightItems.length, leftItems.length);

  const handleDirectionSwitch = (nextDir: 'rtl' | 'ltr') => {
    setDirection(nextDir);
    if (nextDir === 'ltr') {
      if (align === 'right') setAlign('left');
      if (rightStyle === '1_dash') setRightStyle('num_en');
      if (leftStyle === 'fa_paren_p' || leftStyle === 'fa_paren_j') setLeftStyle('en_lower');
      if (rightTitle === 'ستون اول') setRightTitle('A');
      if (leftTitle === 'ستون دوم') setLeftTitle('B');
    } else {
      if (align === 'left') setAlign('right');
      if (rightStyle === 'num_en') setRightStyle('1_dash');
      if (leftStyle === 'en_lower' || leftStyle === 'en_paren') setLeftStyle('fa_paren_p');
      if (rightTitle === 'A') setRightTitle('ستون اول');
      if (leftTitle === 'B') setLeftTitle('ستون دوم');
    }
  };

  const handleChangeRowCount = (delta: number) => {
    if (delta > 0) {
      if (rowCount >= 15) return;
      setRightItems((prev) => [...prev, '']);
      setLeftItems((prev) => [...prev, '']);
    } else if (delta < 0 && rowCount > 1) {
      setRightItems((prev) => (prev.length > 1 && prev.length >= leftItems.length ? prev.slice(0, -1) : prev));
      setLeftItems((prev) => (prev.length > 1 && prev.length >= rightItems.length ? prev.slice(0, -1) : prev));
    }
  };

  const handleSwapColumns = () => {
    setRightTitle(leftTitle);
    setLeftTitle(rightTitle);
    setRightStyle(leftStyle);
    setLeftStyle(rightStyle);
    setRightItems([...leftItems]);
    setLeftItems([...rightItems]);
  };

  const handleItemChange = (col: 'right' | 'left', idx: number, value: string) => {
    if (col === 'right') {
      setRightItems((prev) => {
        const next = [...prev];
        while (next.length <= idx) next.push('');
        next[idx] = value;
        return next;
      });
    } else {
      setLeftItems((prev) => {
        const next = [...prev];
        while (next.length <= idx) next.push('');
        next[idx] = value;
        return next;
      });
    }
  };

  const handleRemoveCell = (col: 'right' | 'left', idx: number) => {
    if (col === 'right') {
      if (rightItems.length <= 1) return;
      setRightItems((prev) => prev.filter((_, i) => i !== idx));
    } else {
      if (leftItems.length <= 1) return;
      setLeftItems((prev) => prev.filter((_, i) => i !== idx));
    }
  };

  const handleSave = () => {
    const cleanR = rightItems.map((s) => String(s ?? ''));
    const cleanL = leftItems.map((s) => String(s ?? ''));
    onSave({
      enabled: true,
      showTitles,
      showHeaders: showTitles,
      outerBorder,
      innerBorder,
      direction,
      widthPercent,
      align,
      rightTitle: rightTitle.trim() || (isLtr ? 'A' : 'ستون اول'),
      leftTitle: leftTitle.trim() || (isLtr ? 'B' : 'ستون دوم'),
      rightStyle,
      leftStyle,
      rightItems: cleanR.length > 0 ? cleanR : [''],
      leftItems: cleanL.length > 0 ? cleanL : [''],
    });
    onClose();
  };

  const tableWidthCss = widthPercent === 0 ? 'auto' : `${widthPercent}%`;
  const tableMarginCss =
    widthPercent === 100
      ? '0'
      : align === 'center'
        ? '0 auto'
        : align === 'left'
          ? '0 auto 0 0'
          : '0 0 0 auto';

  const outerBdrCss = outerBorder ? '1.5px solid #0f172a' : '1px dashed #cbd5e1';
  const cellBdrCss = innerBorder ? '1px solid #0f172a' : '1px dashed #e2e8f0';

  return (
    <div
      className="fixed inset-0 z-[105] flex items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-3 sm:p-4"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/80 bg-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                {initialMatching?.enabled
                  ? 'ویرایش جدول سوال وصل‌کردنی'
                  : 'ساخت جدول سوال وصل‌کردنی'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                بدون حاشیه پیش‌فرض، نقاط اتصال هم‌تراز روبه‌روی هم، پشتیبانی از فارسی/انگلیسی و فرمول
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 bg-slate-50/60 overflow-y-auto flex-1">
          {/* Controls Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Row Stepper */}
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-2xl px-3 py-2 shadow-2xs">
              <span className="text-xs font-bold text-slate-700">ردیف‌ها:</span>
              <button
                type="button"
                onClick={() => handleChangeRowCount(-1)}
                disabled={rowCount <= 1}
                className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center text-slate-700 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-5 text-center text-sm font-extrabold text-slate-900">
                {isLtr ? rowCount : toPersianDigits(rowCount)}
              </span>
              <button
                type="button"
                onClick={() => handleChangeRowCount(1)}
                disabled={rowCount >= 15}
                className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center text-slate-700 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Width Presets */}
            <div className="flex flex-wrap items-center gap-1 bg-white border border-slate-200 rounded-2xl p-1 shadow-2xs">
              {(
                [
                  [0, 'فیت خودکار'],
                  [100, '۱۰۰٪'],
                  [75, '۷۵٪'],
                  [50, '۵۰٪'],
                  [35, '۳۵٪'],
                ] as const
              ).map(([w, lbl]) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWidthPercent(w)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11.5px] font-bold transition-all cursor-pointer ${
                    widthPercent === w
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {/* Align */}
            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-2xl p-1 shadow-2xs">
              {(
                [
                  ['right', 'راست'],
                  ['center', 'وسط'],
                  ['left', 'چپ'],
                ] as const
              ).map(([a, lbl]) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAlign(a)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11.5px] font-bold transition-all cursor-pointer ${
                    align === a
                      ? 'bg-slate-800 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {/* Direction, Borders, Titles & Actions Row */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-3">
              {/* Direction */}
              <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1 shadow-2xs">
                <button
                  type="button"
                  onClick={() => handleDirectionSwitch('rtl')}
                  className={`px-2.5 py-1 rounded-lg text-[11.5px] font-bold cursor-pointer transition-all ${
                    direction === 'rtl'
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  راست‌چین (فارسی)
                </button>
                <button
                  type="button"
                  onClick={() => handleDirectionSwitch('ltr')}
                  className={`px-2.5 py-1 rounded-lg text-[11.5px] font-bold cursor-pointer transition-all ${
                    direction === 'ltr'
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  چپ‌چین (انگلیسی)
                </button>
              </div>

              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showTitles}
                  onChange={(e) => setShowTitles(e.target.checked)}
                  className="w-4 h-4 accent-teal-600 rounded"
                />
                <span>نمایش عنوان ستون‌ها</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={outerBorder}
                  onChange={(e) => setOuterBorder(e.target.checked)}
                  className="w-4 h-4 accent-teal-600 rounded"
                />
                <span>حاشیه بیرونی جدول</span>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={innerBorder}
                  onChange={(e) => setInnerBorder(e.target.checked)}
                  className="w-4 h-4 accent-teal-600 rounded"
                />
                <span>حاشیه داخلی ردیف و ستون‌ها</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSwapColumns}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>جابجایی ستون‌ها</span>
              </button>
              <button
                type="button"
                onClick={() => setFormulaOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold cursor-pointer"
              >
                <Sigma className="w-3.5 h-3.5" />
                <span>فرمول در خانه فعال</span>
              </button>
              <button
                type="button"
                onClick={() => setCellLibraryOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold cursor-pointer"
                title="انتخاب از کتابخانه تصاویر یا آپلود تصویر جدید"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>عکس در خانه فعال (کتابخانه / آپلود)</span>
              </button>
              <input
                ref={cellImgInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setCropSource({
                      source: file,
                      name: file.name,
                      targetCell: { ...focusedCell },
                    });
                  }
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {/* Label Style Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-white border border-slate-200 rounded-2xl p-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-600 whitespace-nowrap">
                شماره‌گذاری ستون اول:
              </span>
              <select
                value={rightStyle}
                onChange={(e) => setRightStyle(e.target.value as MatchingLabelStyle)}
                className="flex-1 border border-slate-200 rounded-lg px-2 py-1 text-xs font-semibold bg-white"
              >
                {LABEL_STYLES.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-600 whitespace-nowrap">
                شماره‌گذاری ستون دوم:
              </span>
              <select
                value={leftStyle}
                onChange={(e) => setLeftStyle(e.target.value as MatchingLabelStyle)}
                className="flex-1 border border-slate-200 rounded-lg px-2 py-1 text-xs font-semibold bg-white"
              >
                {LABEL_STYLES.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Live 5-Column Dot-Aligned Table Grid */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs overflow-x-auto">
            <div className="flex items-center justify-between text-[11px] text-slate-500 mb-3">
              <span>پیش‌نمایش زنده جدول وصل‌کردنی (نقطه‌های ● دقیقاً روبه‌روی هم):</span>
              <span className="font-bold text-teal-700">
                {isLtr ? `${rowCount} rows · English LTR` : `${toPersianDigits(rowCount)} ردیف · فارسی RTL`}
              </span>
            </div>

            <table
              dir={direction}
              style={{
                width: tableWidthCss,
                minWidth: widthPercent === 0 ? '360px' : undefined,
                maxWidth: '100%',
                margin: tableMarginCss,
                borderCollapse: 'collapse',
                border: outerBdrCss,
              }}
            >
              <tbody>
                {showTitles && (
                  <tr className={innerBorder ? 'bg-slate-100/80' : 'bg-slate-50/60'}>
                    <td
                      colSpan={2}
                      style={{ border: cellBdrCss, padding: '6px 8px' }}
                    >
                      <input
                        type="text"
                        value={rightTitle}
                        dir={isLtr ? 'ltr' : 'rtl'}
                        onChange={(e) => setRightTitle(e.target.value)}
                        placeholder={isLtr ? 'Column 1 title' : 'عنوان ستون اول'}
                        className={`w-full bg-transparent text-xs font-extrabold text-slate-800 outline-none ${
                          isLtr ? 'text-left' : 'text-right'
                        }`}
                      />
                    </td>
                    <td style={{ width: '48px', border: cellBdrCss }} />
                    <td
                      colSpan={2}
                      style={{ border: cellBdrCss, padding: '6px 8px' }}
                    >
                      <input
                        type="text"
                        value={leftTitle}
                        dir={isLtr ? 'ltr' : 'rtl'}
                        onChange={(e) => setLeftTitle(e.target.value)}
                        placeholder={isLtr ? 'Column 2 title' : 'عنوان ستون دوم'}
                        className={`w-full bg-transparent text-xs font-extrabold text-slate-800 outline-none ${
                          isLtr ? 'text-left' : 'text-right'
                        }`}
                      />
                    </td>
                  </tr>
                )}

                {Array.from({ length: rowCount }, (_, i) => {
                  const hasR = i < rightItems.length;
                  const hasL = i < leftItems.length;
                  const rVal = hasR ? rightItems[i] : '';
                  const lVal = hasL ? leftItems[i] : '';
                  const rMath = hasMathFormula(rVal)
                    ? rVal.match(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/)
                    : null;
                  const lMath = hasMathFormula(lVal)
                    ? lVal.match(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/)
                    : null;
                  const isRFocused = focusedCell.col === 'right' && focusedCell.row === i;
                  const isLFocused = focusedCell.col === 'left' && focusedCell.row === i;

                  return (
                    <tr key={i}>
                      {/* Column 1 Text */}
                      <td
                        style={{
                          border: cellBdrCss,
                          padding: '5px 7px',
                          verticalAlign: 'middle',
                          outline: isRFocused ? '2px solid #0d9488' : undefined,
                          outlineOffset: isRFocused ? '-2px' : undefined,
                        }}
                      >
                        <div className="flex items-center gap-1.5">
                          {hasR ? (
                            <>
                              {formatMatchingLabel(rightStyle, i) ? (
                                <span className="text-xs font-bold text-slate-700 shrink-0">
                                  {formatMatchingLabel(rightStyle, i)}
                                </span>
                              ) : null}
                              <input
                                type="text"
                                dir={isLtr ? 'ltr' : 'auto'}
                                value={rVal}
                                onFocus={() => setFocusedCell({ col: 'right', row: i })}
                                onChange={(e) => handleItemChange('right', i, e.target.value)}
                                placeholder={isLtr ? 'Item text...' : 'متن مورد...'}
                                className={`flex-1 min-w-[110px] bg-transparent text-xs outline-none px-1 py-1 rounded focus:bg-teal-50/70 ${
                                  isLtr ? 'text-left font-mono' : 'text-right'
                                }`}
                              />
                              {rightItems.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCell('right', i)}
                                  title="حذف این مورد"
                                  className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleItemChange('right', i, '')}
                              className="text-[11px] text-teal-700 hover:underline font-semibold cursor-pointer"
                            >
                              + افزودن به ستون اول
                            </button>
                          )}
                        </div>
                        {rMath && (
                          <div
                            dir="ltr"
                            className="mt-1 px-1.5 py-0.5 rounded bg-sky-50 text-[11px] text-center"
                            dangerouslySetInnerHTML={{
                              __html: renderKaTeXHtml((rMath[1] || rMath[2] || '').trim(), false),
                            }}
                          />
                        )}
                      </td>

                      {/* Column 1 Dot */}
                      <td
                        style={{
                          width: '20px',
                          border: cellBdrCss,
                          textAlign: 'center',
                          verticalAlign: 'middle',
                          padding: '4px 2px',
                          fontSize: '12px',
                          lineHeight: 1,
                          color: '#0f172a',
                        }}
                      >
                        {hasR ? '●' : ''}
                      </td>

                      {/* Compact Center Connecting Space */}
                      <td
                        style={{
                          width: '52px',
                          minWidth: '44px',
                          border: cellBdrCss,
                        }}
                      />

                      {/* Column 2 Dot */}
                      <td
                        style={{
                          width: '20px',
                          border: cellBdrCss,
                          textAlign: 'center',
                          verticalAlign: 'middle',
                          padding: '4px 2px',
                          fontSize: '12px',
                          lineHeight: 1,
                          color: '#0f172a',
                        }}
                      >
                        {hasL ? '●' : ''}
                      </td>

                      {/* Column 2 Text */}
                      <td
                        style={{
                          border: cellBdrCss,
                          padding: '5px 7px',
                          verticalAlign: 'middle',
                          outline: isLFocused ? '2px solid #0d9488' : undefined,
                          outlineOffset: isLFocused ? '-2px' : undefined,
                        }}
                      >
                        <div className="flex items-center gap-1.5">
                          {hasL ? (
                            <>
                              {formatMatchingLabel(leftStyle, i) ? (
                                <span className="text-xs font-bold text-slate-700 shrink-0">
                                  {formatMatchingLabel(leftStyle, i)}
                                </span>
                              ) : null}
                              <input
                                type="text"
                                dir={isLtr ? 'ltr' : 'auto'}
                                value={lVal}
                                onFocus={() => setFocusedCell({ col: 'left', row: i })}
                                onChange={(e) => handleItemChange('left', i, e.target.value)}
                                placeholder={isLtr ? 'Match choice...' : 'متن گزینه...'}
                                className={`flex-1 min-w-[110px] bg-transparent text-xs outline-none px-1 py-1 rounded focus:bg-teal-50/70 ${
                                  isLtr ? 'text-left font-mono' : 'text-right'
                                }`}
                              />
                              {leftItems.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveCell('left', i)}
                                  title="حذف این مورد"
                                  className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleItemChange('left', i, '')}
                              className="text-[11px] text-teal-700 hover:underline font-semibold cursor-pointer"
                            >
                              + افزودن به ستون دوم
                            </button>
                          )}
                        </div>
                        {lMath && (
                          <div
                            dir="ltr"
                            className="mt-1 px-1.5 py-0.5 rounded bg-sky-50 text-[11px] text-center"
                            dangerouslySetInnerHTML={{
                              __html: renderKaTeXHtml((lMath[1] || lMath[2] || '').trim(), false),
                            }}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-t border-slate-200/80 bg-white shrink-0">
          <button
            type="button"
            onClick={() => {
              onDelete();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 px-4 py-2 text-xs font-bold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>حذف کامل وصل‌کردنی</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 px-5 py-2 text-xs font-bold text-slate-600 cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white px-5 py-2 text-xs font-extrabold shadow-sm cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>ذخیره جدول وصل‌کردنی</span>
            </button>
          </div>
        </div>
      </div>

      {/* Embedded Formula Studio Modal */}
      <MathFormulaModal
        open={formulaOpen}
        targetLabel={`جدول وصل‌کردنی — ردیف ${toPersianDigits(focusedCell.row + 1)} (${
          focusedCell.col === 'right' ? 'ستون اول' : 'ستون دوم'
        })`}
        onClose={() => setFormulaOpen(false)}
        onInsert={(wrappedFormula) => {
          const cur =
            focusedCell.col === 'right'
              ? rightItems[focusedCell.row] || ''
              : leftItems[focusedCell.row] || '';
          const next = cur.trim() ? `${cur.trim()} ${wrappedFormula}` : wrappedFormula;
          handleItemChange(focusedCell.col, focusedCell.row, next);
        }}
      />

      {/* Embedded User Image Library Modal */}
      <UserImageLibraryModal
        open={cellLibraryOpen}
        title="انتخاب تصویر برای خانه وصل‌کردنی"
        localImages={localImages}
        onClose={() => setCellLibraryOpen(false)}
        onUploadFromDevice={() => cellImgInputRef.current?.click()}
        onSelectDirect={(picked) => {
          appendImageDataUrlToCell(focusedCell.col, focusedCell.row, picked.dataUrl, picked.name);
        }}
        onSelectWithCrop={(picked) => {
          setCropSource({
            source: picked.dataUrl,
            name: picked.name,
            targetCell: { ...focusedCell },
          });
        }}
      />

      {/* Embedded Telegram-style Cropper for Matching Cell */}
      <ImageCropperModal
        open={Boolean(cropSource)}
        source={cropSource?.source || null}
        sourceName={cropSource?.name}
        title="برش تصویر قبل از درج در خانه وصل‌کردنی"
        onClose={() => setCropSource(null)}
        onConfirm={(res) => {
          if (cropSource) {
            appendImageDataUrlToCell(
              cropSource.targetCell.col,
              cropSource.targetCell.row,
              res.dataUrl,
              res.file?.name || cropSource.name
            );
          }
          setCropSource(null);
        }}
      />
    </div>
  );
};
