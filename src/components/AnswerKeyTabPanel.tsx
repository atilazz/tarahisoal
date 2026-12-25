import React, { useMemo, useState } from 'react';
import {
  AnswerKeyConfig,
  AnswerKeyMcqStyle,
  ExamHeaderConfig,
  ExamQuestion,
  QuestionAnswer,
} from '../types/examBuilder';
import {
  computeAnswerKeyStats,
  detectBlankCount,
  ensureBlankSlots,
  getOptionLetters,
  getQuestionSnippet,
  hasQuestionAnswer,
  resolveEffectiveAnswerKind,
} from '../utils/answerKeyHelpers';
import { isPrimarilyEnglish, isTrueFalseStyle, toPersianDigits } from '../utils/mixedTextHelpers';
import { StyledSelect } from './StyledSelect';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Plus,
  Printer,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Table2,
  Trash2,
} from 'lucide-react';

interface AnswerKeyTabPanelProps {
  header: ExamHeaderConfig;
  questions: ExamQuestion[];
  config: AnswerKeyConfig;
  previewView: 'paper' | 'answer-print' | 'answer-mobile' | 'student-sheet';
  isExportingDocx: boolean;
  stackedLayout?: boolean;
  isSuperAdmin?: boolean;
  onChangeConfig: (next: AnswerKeyConfig) => void;
  onUpdateQuestionAnswer: (questionId: string, patch: Partial<QuestionAnswer>) => void;
  onOpenTableForAnswer?: (questionId: string) => void;
  onDownloadDocx: () => void;
  onDownloadHtml: () => void;
  onPrintAnswerKey: () => void;
  onCopyPlainText: () => void;
  onSwitchPreview: (mode: 'paper' | 'answer-print' | 'answer-mobile' | 'student-sheet') => void;
}

type AnswerFilter = 'all' | 'mcq' | 'blanks' | 'descriptive' | 'unanswered';

export const AnswerKeyTabPanel: React.FC<AnswerKeyTabPanelProps> = ({
  questions,
  config,
  previewView,
  isExportingDocx,
  stackedLayout = false,
  isSuperAdmin = false,
  onChangeConfig,
  onUpdateQuestionAnswer,
  onOpenTableForAnswer,
  onDownloadDocx,
  onDownloadHtml,
  onPrintAnswerKey,
  onCopyPlainText,
  onSwitchPreview,
}) => {
  const [filter, setFilter] = useState<AnswerFilter>('all');
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [copiedText, setCopiedText] = useState(false);

  const stats = useMemo(() => computeAnswerKeyStats(questions), [questions]);

  const filteredQuestions = useMemo(() => {
    return questions
      .map((q, idx) => ({ q, idx, kind: resolveEffectiveAnswerKind(q), answered: hasQuestionAnswer(q) }))
      .filter((item) => {
        if (filter === 'all') return true;
        if (filter === 'unanswered') return !item.answered;
        return item.kind === filter;
      });
  }, [questions, filter]);

  const handleCopy = () => {
    onCopyPlainText();
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 1800);
  };

  const headerStyle = config.headerStyle === 'compact' ? 'compact' : 'full';

  return (
    <div className="space-y-4 text-xs">
      {/* Top Controls Container (2-column in stacked layout, vertical in split sidebar) */}
      <div className={stackedLayout ? 'grid grid-cols-1 lg:grid-cols-2 gap-5 items-start pb-4 border-b border-slate-200' : 'space-y-4'}>
      {/* Summary & Primary Answer Key Exports */}
      <div className={stackedLayout ? 'space-y-2.5' : 'space-y-2.5 pb-4 border-b border-slate-200'}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="font-bold text-slate-900 text-[13px]">کلید سوالات آزمون</h3>
          <div className="text-[11px] text-slate-600 font-mono-num">
            {toPersianDigits(stats.answered)} از {toPersianDigits(stats.total)} کلید ثبت‌شده
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 font-mono-num">
          <span>{toPersianDigits(stats.mcqCount)} تستی</span>
          <span aria-hidden="true">·</span>
          <span>{toPersianDigits(stats.blanksCount)} جای خالی</span>
          <span aria-hidden="true">·</span>
          <span>{toPersianDigits(stats.descriptiveCount)} تشریحی</span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            disabled={isExportingDocx || questions.length === 0}
            onClick={onDownloadDocx}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>{isExportingDocx ? 'در حال ساخت...' : 'خروجی Word کلید'}</span>
          </button>

          <button
            type="button"
            disabled={questions.length === 0}
            onClick={onPrintAnswerKey}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 shrink-0 text-slate-500" />
            <span>دانلود PDF کلید</span>
          </button>

          <button
            type="button"
            disabled={questions.length === 0}
            onClick={handleCopy}
            className={`${isSuperAdmin ? '' : 'col-span-2 '}inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer`}
          >
            {copiedText ? <Check className="w-3.5 h-3.5 shrink-0 text-emerald-700" /> : <Copy className="w-3.5 h-3.5 shrink-0 text-slate-500" />}
            <span>{copiedText ? 'کپی شد (موبایل)' : 'کپی متن موبایل'}</span>
          </button>

          {isSuperAdmin && (
            <button
              type="button"
              disabled={questions.length === 0}
              onClick={onDownloadHtml}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileCode2 className="w-3.5 h-3.5 shrink-0 text-slate-500" />
              <span>خروجی HTML کلید</span>
            </button>
          )}
        </div>

        {/* Mobile / Print preview switcher */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => onSwitchPreview('answer-print')}
            className={`flex-1 py-1.5 px-2 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              previewView === 'answer-print'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            پیش‌نمایش چاپ A4
          </button>
          <button
            type="button"
            onClick={() => onSwitchPreview('answer-mobile')}
            className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              previewView === 'answer-mobile'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>نمای خوانای موبایل</span>
          </button>
        </div>
      </div>

      {/* Per-Exam Answer Key Settings (flat hairline section) */}
      <div className={stackedLayout ? 'lg:border-r lg:border-slate-200 lg:pr-5' : 'pb-4 border-b border-slate-200'}>
        <button
          type="button"
          onClick={() => setSettingsOpen((v) => !v)}
          className="w-full py-1.5 flex items-center justify-between gap-2 text-right font-bold text-slate-800 hover:text-slate-950 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
            <span>تنظیمات خروجی کلید سوالات این آزمون</span>
          </span>
          <span className="text-[11px] font-medium text-slate-500">{settingsOpen ? 'بستن' : 'باز کردن'}</span>
        </button>

        {settingsOpen && (
          <div className="pt-3 space-y-3">
            {/* Header mode: سربرگ کامل آزمون / سربرگ خلاصه / بدون سربرگ */}
            <div className="space-y-1">
              <label className="block font-semibold text-slate-700">سربرگ کلید سوالات (اعمال زنده)</label>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig({ ...config, includeHeader: true, headerStyle: 'full' })
                  }
                  className={`py-2 px-1.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                    config.includeHeader && headerStyle === 'full'
                      ? 'bg-sky-700 text-white border-sky-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-sky-500'
                  }`}
                >
                  سربرگ کامل آزمون
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig({ ...config, includeHeader: true, headerStyle: 'compact' })
                  }
                  className={`py-2 px-1.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                    config.includeHeader && headerStyle === 'compact'
                      ? 'bg-sky-700 text-white border-sky-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-sky-500'
                  }`}
                >
                  سربرگ خلاصه
                </button>
                <button
                  type="button"
                  onClick={() => onChangeConfig({ ...config, includeHeader: false })}
                  className={`py-2 px-1.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                    !config.includeHeader
                      ? 'bg-sky-700 text-white border-sky-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-sky-500'
                  }`}
                >
                  بدون سربرگ
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block font-semibold text-slate-700">عنوان بالای کلید سوالات</label>
              <input
                type="text"
                value={config.title}
                onChange={(e) => onChangeConfig({ ...config, title: e.target.value })}
                placeholder="کلید سوالات آزمون"
                className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-slate-900 focus:outline-none focus:border-sky-700"
              />
            </div>

            {/* MCQ Presentation Style */}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">مدل نمایش تستی‌ها</label>
                <StyledSelect
                  ariaLabel="مدل نمایش سوالات تستی"
                  value={config.mcqStyle}
                  onChange={(val) =>
                    onChangeConfig({ ...config, mcqStyle: val as AnswerKeyMcqStyle })
                  }
                  options={[
                    { value: 'grid', label: 'جدول کلید تستی' },
                    { value: 'bubble', label: 'پاسخبرگ دایره‌ای' },
                    { value: 'list', label: 'فهرست با متن گزینه' },
                  ]}
                  className="w-full"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">تعداد ستون تستی</label>
                <StyledSelect
                  ariaLabel="تعداد ستون جدول کلید تستی"
                  value={String(config.mcqColumns)}
                  onChange={(val) =>
                    onChangeConfig({
                      ...config,
                      mcqColumns: Number(val) as 2 | 3 | 4 | 5,
                    })
                  }
                  options={[
                    { value: '2', label: '۲ ستونه' },
                    { value: '3', label: '۳ ستونه' },
                    { value: '4', label: '۴ ستونه (پیشنهادی)' },
                    { value: '5', label: '۵ ستونه (فوق‌فشرده)' },
                  ]}
                  className="w-full"
                />
              </div>
            </div>

            {/* Checkboxes */}
            <div className="space-y-1.5 pt-0.5">
              <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700">
                <input
                  type="checkbox"
                  checked={config.groupByType}
                  onChange={(e) => onChangeConfig({ ...config, groupByType: e.target.checked })}
                  className="accent-sky-700 w-3.5 h-3.5"
                />
                <span>تفکیک جدول کلید تستی در بالا و تشریحی/جاخالی در پایین</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700">
                <input
                  type="checkbox"
                  checked={config.showMcqOptionText}
                  onChange={(e) =>
                    onChangeConfig({ ...config, showMcqOptionText: e.target.checked })
                  }
                  className="accent-sky-700 w-3.5 h-3.5"
                />
                <span>نمایش متن گزینه صحیح در کنار حرف تستی</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700">
                <input
                  type="checkbox"
                  checked={config.showScores}
                  onChange={(e) => onChangeConfig({ ...config, showScores: e.target.checked })}
                  className="accent-sky-700 w-3.5 h-3.5"
                />
                <span>نمایش بارم هر سوال در کلید سوالات (جدول، دایره‌ای و تشریحی)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700">
                <input
                  type="checkbox"
                  checked={config.showQuestionSnippet}
                  onChange={(e) =>
                    onChangeConfig({ ...config, showQuestionSnippet: e.target.checked })
                  }
                  className="accent-sky-700 w-3.5 h-3.5"
                />
                <span>نمایش خلاصه صورت سوال در ردیف جواب</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700">
                <input
                  type="checkbox"
                  checked={config.compactMode}
                  onChange={(e) => onChangeConfig({ ...config, compactMode: e.target.checked })}
                  className="accent-sky-700 w-3.5 h-3.5"
                />
                <span>چیدمان فشرده و منظم (جلوگیری از طولانی شدن برگه)</span>
              </label>
            </div>
          </div>
        )}
      </div>
      </div>

      {/* Quick Per-Question Answer Entry (Mobile-Friendly Cards / Multi-Column Grid in Stacked Mode) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="font-bold text-slate-800">ثبت و ویرایش سریع پاسخ سوالات</span>
          <span className="text-[11px] text-emerald-700 font-medium">
            تغییرات بلافاصله در پیش‌نمایش اعمال و ذخیره می‌شوند
          </span>
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(
            [
              ['all', 'همه'],
              ['mcq', 'تستی'],
              ['blanks', 'جای خالی'],
              ['descriptive', 'تشریحی'],
              ['unanswered', 'بی‌پاسخ'],
            ] as Array<[AnswerFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {questions.length === 0 ? (
          <div className="text-center text-slate-500 py-6 border border-dashed border-slate-200 rounded-lg">
            ابتدا در تب «سوالات» حداقل یک سوال به آزمون اضافه کنید.
          </div>
        ) : filteredQuestions.length === 0 ? (
          <div className="text-center text-slate-500 py-6 border border-dashed border-slate-200 rounded-lg">
            سوالی در این فیلتر وجود ندارد.
          </div>
        ) : (
          <div
            className={
              stackedLayout
                ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start'
                : 'space-y-2.5'
            }
          >
            {filteredQuestions.map(({ q, idx, kind, answered }) => {
              const letters = getOptionLetters(q.optionStyle);
              const detectedBlanks = detectBlankCount(q);
              const blankSlots = kind === 'blanks' ? ensureBlankSlots(q) : [];

              return (
                <div
                  key={q.id}
                  className={`border rounded-lg p-3 space-y-2 bg-white transition-colors ${
                    answered ? 'border-emerald-300/90' : 'border-slate-200'
                  }`}
                >
                  {/* Question Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span className="font-extrabold text-xs text-slate-900 font-mono-num">
                          سوال {toPersianDigits(idx + 1)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {isTrueFalseStyle(q.optionStyle)
                            ? q.optionStyle === 'tf_en'
                              ? 'True / False'
                              : 'صحیح / غلط'
                            : kind === 'mcq'
                              ? 'تستی'
                              : kind === 'blanks'
                                ? 'جای خالی'
                                : 'تشریحی'}
                        </span>
                        {q.score && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">{toPersianDigits(q.score)} نمره</span>
                          </>
                        )}
                      </div>
                      <div className="text-xs font-medium text-slate-700 line-clamp-2 leading-5">
                        {toPersianDigits(getQuestionSnippet(q, 110))}
                      </div>
                    </div>

                    {q.optionStyle === 'none' && (
                      <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const nextSlots = ensureBlankSlots(q);
                            onUpdateQuestionAnswer(q.id, {
                              kind: 'blanks',
                              blankAnswers: nextSlots,
                            });
                          }}
                          className={`px-2 py-1 text-[10px] font-semibold rounded transition-colors cursor-pointer ${
                            kind === 'blanks'
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600'
                          }`}
                        >
                          جای خالی
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQuestionAnswer(q.id, {
                              kind: 'descriptive',
                            })
                          }
                          className={`px-2 py-1 text-[10px] font-semibold rounded transition-colors cursor-pointer ${
                            kind === 'descriptive'
                              ? 'bg-white text-slate-900 shadow-sm'
                              : 'text-slate-600'
                          }`}
                        >
                          تشریحی
                        </button>
                      </div>
                    )}
                  </div>

                  {/* MCQ Answer Selector */}
                  {kind === 'mcq' && (
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        {letters.map((ltr, optIdx) => {
                          const isCorrect = q.answer?.correctOption === optIdx;
                          const optText = (q.options[optIdx] || '').trim();
                          return (
                            <button
                              key={ltr}
                              type="button"
                              onClick={() =>
                                onUpdateQuestionAnswer(q.id, {
                                  kind: 'mcq',
                                  correctOption: isCorrect ? null : optIdx,
                                })
                              }
                              className={`min-h-[42px] px-2.5 py-1.5 rounded-md border text-right transition-colors flex items-center gap-2 cursor-pointer ${
                                isCorrect
                                  ? 'bg-emerald-600 text-white border-emerald-700 font-bold'
                                  : 'bg-slate-50/70 text-slate-800 border-slate-200 hover:border-sky-500'
                              }`}
                            >
                                <span
                                  className={`${isTrueFalseStyle(q.optionStyle) ? 'px-2 h-6' : 'w-6 h-6'} rounded text-xs font-extrabold inline-flex items-center justify-center shrink-0 ${
                                    isCorrect
                                      ? 'bg-white/20 text-white'
                                      : 'bg-white border border-slate-300 text-slate-700'
                                  }`}
                                >
                                  {ltr}
                                </span>
                                {!isTrueFalseStyle(q.optionStyle) && (
                                  <span
                                    dir={isPrimarilyEnglish(optText) ? 'ltr' : 'auto'}
                                    className="text-[11px] truncate flex-1"
                                  >
                                    {optText || `گزینه ${ltr}`}
                                  </span>
                                )}
                                {isCorrect && <Check className="w-3.5 h-3.5 shrink-0 mr-auto" />}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        type="text"
                        value={q.answer?.answerNote || ''}
                        onChange={(e) =>
                          onUpdateQuestionAnswer(q.id, { answerNote: e.target.value })
                        }
                        placeholder="نکته یا توضیح کوتاه (اختیاری)..."
                        className="w-full border border-slate-200 rounded-md px-2.5 py-1.5 text-[11px] text-slate-800 focus:outline-none focus:border-sky-700"
                      />
                    </div>
                  )}

                  {/* Multi-Blank Answer Inputs */}
                  {kind === 'blanks' && (
                    <div className="space-y-1.5">
                      {detectedBlanks > 0 && detectedBlanks !== blankSlots.length && (
                        <button
                          type="button"
                          onClick={() => {
                            const resized = Array.from(
                              { length: detectedBlanks },
                              (_, i) => blankSlots[i] || ''
                            );
                            onUpdateQuestionAnswer(q.id, {
                              kind: 'blanks',
                              blankAnswers: resized,
                            });
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-800 bg-sky-50 border border-sky-200 rounded px-2 py-1 hover:bg-sky-100 cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>
                            تنظیم خودکار روی {toPersianDigits(detectedBlanks)} جای خالی شناسایی‌شده
                          </span>
                        </button>
                      )}

                      {blankSlots.map((val, bi) => (
                        <div key={bi} className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-slate-600 shrink-0 min-w-[66px]">
                            جای خالی {toPersianDigits(bi + 1)}:
                          </span>
                          <input
                            type="text"
                            dir={isPrimarilyEnglish(val) ? 'ltr' : 'auto'}
                            value={val}
                            onChange={(e) => {
                              const next = [...blankSlots];
                              next[bi] = e.target.value;
                              onUpdateQuestionAnswer(q.id, {
                                kind: 'blanks',
                                blankAnswers: next,
                              });
                            }}
                            placeholder={`پاسخ جای خالی ${toPersianDigits(bi + 1)}...`}
                            className="flex-1 min-w-0 border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-sky-700"
                          />
                          {blankSlots.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = blankSlots.filter((_, i) => i !== bi);
                                onUpdateQuestionAnswer(q.id, {
                                  kind: 'blanks',
                                  blankAnswers: next,
                                });
                              }}
                              title="حذف این جای خالی"
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQuestionAnswer(q.id, {
                              kind: 'blanks',
                              blankAnswers: [...blankSlots, ''],
                            })
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-800 hover:text-sky-950 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>افزودن جای خالی جدید</span>
                        </button>
                        {detectedBlanks > 0 && (
                          <span className="text-[10px] text-slate-500">
                            {toPersianDigits(detectedBlanks)} جای خالی در متن
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Descriptive Answer Textarea */}
                  {kind === 'descriptive' && (
                    <div className="space-y-1">
                      {onOpenTableForAnswer && (
                        <div className="flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() => onOpenTableForAnswer(q.id)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-emerald-500 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[11px] font-bold transition-colors cursor-pointer"
                            title="ساخت و درج جدول بردردار در پاسخ تشریحی"
                          >
                            <Table2 className="w-3 h-3" />
                            <span>جدول</span>
                          </button>
                        </div>
                      )}
                      <textarea
                        rows={2}
                        dir={isPrimarilyEnglish(q.answer?.answerText || '') ? 'ltr' : 'auto'}
                        value={q.answer?.answerText || ''}
                        onChange={(e) =>
                          onUpdateQuestionAnswer(q.id, {
                            kind: 'descriptive',
                            answerText: e.target.value,
                          })
                        }
                        placeholder="پاسخ تشریحی کوتاه و خوانا را وارد کنید..."
                        className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs leading-6 text-slate-900 focus:outline-none focus:border-sky-700"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
