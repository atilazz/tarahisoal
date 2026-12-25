import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Code2,
  Copy,
  FileJson2,
  ListChecks,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AI_JSON_PROMPT_TEMPLATE,
  AI_JSON_SAMPLE,
  parseImportedJsonPayload,
  type ParsedJsonImportResult,
} from '../utils/jsonQuestionImport';

export type JsonImportTargetMode = 'append' | 'replace' | 'new_exam';

export interface JsonImportExamOption {
  id: string;
  title: string;
  courseName?: string;
  questionCount?: number;
  canEdit?: boolean;
}

export interface JsonImportProgress {
  current: number;
  total: number;
  label: string;
  doneExams: number;
  doneQuestions: number;
  errors: number;
}

interface JsonImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  exams: JsonImportExamOption[];
  activeExamId: string | null;
  activeExamTitle?: string;
  canEditActiveExam?: boolean;
  isSubmitting: boolean;
  importProgress?: JsonImportProgress | null;
  onCancelImport?: () => void;
  onConfirmImport: (payload: {
    parsed: ParsedJsonImportResult;
    targetMode: JsonImportTargetMode;
    targetExamId: string | null;
    newExamTitle?: string;
  }) => Promise<void>;
}

function toFaDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function formatTotalScoreFa(num: number): string {
  const s = Number.isInteger(num) ? String(num) : String(Math.round(num * 100) / 100).replace('.', '/');
  return toFaDigits(s);
}

export const JsonImportModal: React.FC<JsonImportModalProps> = ({
  isOpen,
  onClose,
  exams,
  activeExamId,
  activeExamTitle,
  canEditActiveExam = true,
  isSubmitting,
  importProgress = null,
  onCancelImport,
  onConfirmImport,
}) => {
  const [guideTab, setGuideTab] = useState<'sample' | 'prompt'>('sample');
  const [rawJson, setRawJson] = useState('');
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedKind, setCopiedKind] = useState<'prompt' | 'sample' | null>(null);
  const [clipboardError, setClipboardError] = useState<string | null>(null);

  const editableExams = useMemo(
    () => exams.filter((ex) => ex.canEdit !== false),
    [exams]
  );

  // Target selector encoding: "exam:<id>" (append), "replace:<id>", or "__new__"
  const [targetValue, setTargetValue] = useState<string>('__new__');
  const [newExamTitle, setNewExamTitle] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (activeExamId && canEditActiveExam) {
      setTargetValue(`append:${activeExamId}`);
    } else if (editableExams.length > 0) {
      setTargetValue(`append:${editableExams[0].id}`);
    } else {
      setTargetValue('__new__');
    }
    setClipboardError(null);
  }, [isOpen, activeExamId, canEditActiveExam, editableExams]);

  const parsed = useMemo(() => parseImportedJsonPayload(rawJson), [rawJson]);

  const isMultiExam = Boolean(parsed.ok && parsed.mode === 'multi_exam' && parsed.exams && parsed.exams.length > 0);

  // If user uploads a full exported school-exam-v1 JSON with header or multi-exam JSON, auto-suggest creating new exam(s)
  useEffect(() => {
    if (parsed.ok && parsed.mode === 'multi_exam') {
      setTargetValue('__new__');
    } else if (parsed.ok && parsed.mode === 'full_exam') {
      setTargetValue('__new__');
      if (parsed.title && !newExamTitle.trim()) {
        setNewExamTitle(parsed.title);
      }
    }
  }, [parsed.ok, parsed.mode, parsed.title]);

  if (!isOpen) return null;

  const copyText = async (text: string, kind: 'prompt' | 'sample') => {
    setClipboardError(null);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKind(kind);
      window.setTimeout(() => setCopiedKind((prev) => (prev === kind ? null : prev)), 2200);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopiedKind(kind);
        window.setTimeout(() => setCopiedKind((prev) => (prev === kind ? null : prev)), 2200);
      } catch {
        setClipboardError('کپی در حافظه انجام نشد. لطفاً متن را دستی انتخاب و کپی کنید.');
      }
    }
  };

  const handlePasteFromClipboard = async () => {
    setClipboardError(null);
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) {
        setRawJson(txt);
        setSelectedFileName(null);
      } else {
        setClipboardError('حافظه کلیپ‌بورد خالی است.');
      }
    } catch {
      setClipboardError('دسترسی به کلیپ‌بورد در مرورگر مسدود است؛ با Ctrl+V در کادر زیر پیست کنید.');
    }
  };

  const handleReadFile = async (file: File | null) => {
    if (!file) return;
    setClipboardError(null);
    try {
      const text = await file.text();
      setRawJson(text);
      setSelectedFileName(file.name);
      if (!newExamTitle.trim()) {
        const guessed = file.name.replace(/\.exam\.json$|\.json$/i, '').trim();
        if (guessed) setNewExamTitle(guessed);
      }
    } catch {
      setClipboardError('خطا در خواندن فایل انتخاب‌شده.');
    }
  };

  const parseTargetSelection = (): { mode: JsonImportTargetMode; examId: string | null } => {
    if (targetValue === '__new__') return { mode: 'new_exam', examId: null };
    if (targetValue.startsWith('replace:')) {
      return { mode: 'replace', examId: targetValue.slice('replace:'.length) };
    }
    if (targetValue.startsWith('append:')) {
      return { mode: 'append', examId: targetValue.slice('append:'.length) };
    }
    return { mode: 'new_exam', examId: null };
  };

  const targetSel = parseTargetSelection();

  const handleSubmit = async () => {
    if (!parsed.ok || isSubmitting) return;
    await onConfirmImport({
      parsed,
      targetMode: targetSel.mode,
      targetExamId: targetSel.examId,
      newExamTitle:
        targetSel.mode === 'new_exam'
          ? (newExamTitle.trim() || parsed.title || 'آزمون ایمپورت‌شده')
          : undefined,
    });
  };

  const breakdownParts: string[] = [];
  if (parsed.counts.multiple_choice > 0) {
    breakdownParts.push(`چهارگزینه‌ای: ${toFaDigits(parsed.counts.multiple_choice)}`);
  }
  if (parsed.counts.true_false > 0) {
    breakdownParts.push(`درست و نادرست: ${toFaDigits(parsed.counts.true_false)}`);
  }
  if (parsed.counts.fill_blank > 0) {
    breakdownParts.push(`جای خالی: ${toFaDigits(parsed.counts.fill_blank)}`);
  }
  if (parsed.counts.matching > 0) {
    breakdownParts.push(`وصل‌کردنی: ${toFaDigits(parsed.counts.matching)}`);
  }
  if (parsed.counts.descriptive > 0) {
    breakdownParts.push(`تشریحی: ${toFaDigits(parsed.counts.descriptive)}`);
  }

  const submitLabel = (() => {
    if (isSubmitting) {
      return isMultiExam ? 'در حال ساخت آزمون‌ها و ذخیره سؤالات...' : 'در حال ورود سوالات...';
    }
    const qCountFa = toFaDigits(parsed.questions.length);
    if (isMultiExam && parsed.exams) {
      return `ساخت ${toFaDigits(parsed.exams.length)} آزمون مجزا (${qCountFa} سؤال)`;
    }
    if (targetSel.mode === 'new_exam') {
      return parsed.questions.length > 0
        ? `ساخت آزمون جدید با ${qCountFa} سوال`
        : 'ساخت آزمون جدید از JSON';
    }
    if (targetSel.mode === 'replace') {
      return `جایگزینی با ${qCountFa} سوال در آزمون`;
    }
    return `ورود ${qCountFa} سوال به آزمون`;
  })();

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="bg-white w-full max-w-[1160px] rounded-2xl shadow-2xl border border-slate-200/90 flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-200/80">
              <FileJson2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                ورود سوالات با فرمت JSON (پرامپت آماده هوش مصنوعی، کپی-پیست و فایل)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                ابتدا قالب و پرامپت استاندارد را کپی کنید و به هوش مصنوعی بدهید، سپس خروجی JSON را اینجا پیست یا آپلود نمایید.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            title="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two-Column Body */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 p-5 overflow-y-auto flex-1">
          {/* Right Column (in RTL = first column): Format Guide + AI Prompt + Sample JSON */}
          <div className="flex flex-col gap-3 min-w-0">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>۱. راهنمای فرمت و قالب آماده برای هوش مصنوعی</span>
            </div>

            {/* Supported Question Types Box */}
            <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-3 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <ListChecks className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>انواع سؤال و فیلدهای پشتیبانی‌شده در سامانه:</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                  <div className="text-xs font-extrabold text-slate-800">چهارگزینه‌ای</div>
                  <div dir="ltr" className="text-[11px] font-mono font-semibold text-emerald-700 mt-0.5 text-right">
                    multiple_choice
                  </div>
                  <p className="text-[11px] leading-5 text-slate-600 mt-1">
                    آرایه <code className="font-mono text-slate-800">options</code> (۲ تا ۴ گزینه) +{' '}
                    <code className="font-mono text-slate-800">correct_answer</code> برابر متن یا شماره گزینه +{' '}
                    <code className="font-mono text-slate-800">option_style</code>
                  </p>
                </div>

                <div className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                  <div className="text-xs font-extrabold text-slate-800">درست و نادرست</div>
                  <div dir="ltr" className="text-[11px] font-mono font-semibold text-blue-700 mt-0.5 text-right">
                    true_false
                  </div>
                  <p className="text-[11px] leading-5 text-slate-600 mt-1">
                    بدون نیاز به گزینه؛ در فارسی به‌صورت «درست / نادرست» نمایش داده می‌شود (<code className="font-mono text-slate-800">correct_answer</code> برابر «درست»/«نادرست» یا true/false)
                  </p>
                </div>

                <div className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                  <div className="text-xs font-extrabold text-slate-800">تشریحی</div>
                  <div dir="ltr" className="text-[11px] font-mono font-semibold text-amber-700 mt-0.5 text-right">
                    descriptive
                  </div>
                  <p className="text-[11px] leading-5 text-slate-600 mt-1">
                    پاسخ نمونه در <code className="font-mono text-slate-800">correct_answer</code> + تعداد خط پاسخ{' '}
                    <code className="font-mono text-slate-800">answer_lines</code> (۰ تا ۳۰)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-800">جای خالی</span>
                    <span dir="ltr" className="text-[11px] font-mono font-semibold text-purple-700">fill_blank</span>
                  </div>
                  <p className="text-[11px] leading-5 text-slate-600 mt-1">
                    جای خالی با <code className="font-mono text-slate-800">...........</code> در متن + آرایه پاسخ‌ها در{' '}
                    <code className="font-mono text-slate-800">blank_answers</code>
                  </p>
                </div>

                <div className="bg-white rounded-lg border border-slate-200/80 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-800">وصل‌کردنی</span>
                    <span dir="ltr" className="text-[11px] font-mono font-semibold text-teal-700">matching</span>
                  </div>
                  <p className="text-[11px] leading-5 text-slate-600 mt-1">
                    ستون‌ها در <code className="font-mono text-slate-800">right_items</code> و{' '}
                    <code className="font-mono text-slate-800">left_items</code> + کلید در{' '}
                    <code className="font-mono text-slate-800">correct_answer</code>
                  </p>
                </div>
              </div>

              <p className="text-[11px] leading-5 text-slate-600 pt-1 border-t border-slate-200/70">
                <strong className="text-slate-800">مشخصات، تصاویر و جداول:</strong>{' '}
                فیلدهای آزمون <code className="font-mono text-slate-800">exam_grade</code> (مقطع)،{' '}
                <code className="font-mono text-slate-800">exam_term</code> (نوع آزمون)،{' '}
                <code className="font-mono text-slate-800">exam_track</code> (دوره/رشته)، به‌همراه{' '}
                <code className="font-mono text-slate-800">has_image</code> /{' '}
                <code className="font-mono text-slate-800">image_count</code> (درج خودکار تصویر دیفالت قابل جایگزینی)،{' '}
                <code className="font-mono text-slate-800">tables</code> (با پشتیبانی از ادغام سطر/ستون:{' '}
                <code className="font-mono text-slate-800">merges</code> /{' '}
                <code className="font-mono text-slate-800">colspan</code> /{' '}
                <code className="font-mono text-slate-800">rowspan</code>)،{' '}
                <code className="font-mono text-slate-800">$فرمول$</code> و فایل کامل{' '}
                <code className="font-mono text-slate-800">.exam.json</code> پشتیبانی می‌شوند.
              </p>
            </div>

            {/* Switch Tabs + Copy Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setGuideTab('sample')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    guideTab === 'sample'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  نمونه JSON کامل
                </button>
                <button
                  type="button"
                  onClick={() => setGuideTab('prompt')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    guideTab === 'prompt'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  پرامپت آماده AI
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => void copyText(AI_JSON_PROMPT_TEMPLATE, 'prompt')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors cursor-pointer"
                >
                  {copiedKind === 'prompt' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKind === 'prompt' ? 'پرامپت کپی شد!' : 'کپی پرامپت برای AI'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void copyText(AI_JSON_SAMPLE, 'sample')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
                >
                  {copiedKind === 'sample' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Code2 className="w-3.5 h-3.5" />}
                  <span>{copiedKind === 'sample' ? 'کپی شد!' : 'کپی JSON نمونه'}</span>
                </button>
              </div>
            </div>

            {/* Code / Prompt Viewer Box */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden flex flex-col flex-1 min-h-[260px]">
              <pre
                dir={guideTab === 'sample' ? 'ltr' : 'rtl'}
                className={`p-3.5 text-[11.5px] leading-relaxed overflow-auto max-h-[310px] flex-1 m-0 select-all ${
                  guideTab === 'sample'
                    ? 'font-mono text-slate-800 text-left'
                    : 'font-sans text-slate-700 text-right whitespace-pre-wrap'
                }`}
              >
                {guideTab === 'sample' ? AI_JSON_SAMPLE : AI_JSON_PROMPT_TEMPLATE}
              </pre>
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white border-t border-slate-200 text-xs">
                <span className="text-slate-500">می‌خواهید همین ۶ سؤال نمونه را امتحان کنید؟</span>
                <button
                  type="button"
                  onClick={() => {
                    setRawJson(AI_JSON_SAMPLE);
                    setSelectedFileName(null);
                  }}
                  className="font-bold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
                >
                  قرار دادن نمونه در کادر ورود ←
                </button>
              </div>
            </div>
          </div>

          {/* Left Column (in RTL = second column): Target + File Upload + Paste Box + Live Validator */}
          <div className="flex flex-col gap-3 min-w-0">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
              <Upload className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>۲. ورود سؤالات (کپی-پیست مستقیم یا انتخاب فایل JSON)</span>
            </div>

            {/* Target Exam Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                آزمون مقصد (سؤالات واردشده کجا ذخیره شوند؟):
              </label>
              {isMultiExam && parsed.exams ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs text-emerald-900 font-semibold leading-5">
                  حالت ورود دسته‌جمعی فعال شد: برای هر یک از{' '}
                  <strong className="font-extrabold">{toFaDigits(parsed.exams.length)} آزمون</strong>{' '}
                  در فایل JSON (با عنوان، مقطع، نوبت، رشته و سؤالات مخصوص به خود) یک{' '}
                  <strong className="font-extrabold">آزمون مجزا</strong> ساخته می‌شود.
                </div>
              ) : (
                <>
                  <select
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                  >
                    {activeExamId && canEditActiveExam && (
                      <>
                        <option value={`append:${activeExamId}`}>
                          افزودن به آزمون فعلی: {activeExamTitle || 'آزمون فعلی'}
                        </option>
                        <option value={`replace:${activeExamId}`}>
                          جایگزینی کل سؤالات آزمون فعلی: {activeExamTitle || 'آزمون فعلی'}
                        </option>
                      </>
                    )}
                    {editableExams
                      .filter((ex) => ex.id !== activeExamId)
                      .map((ex) => (
                        <option key={ex.id} value={`append:${ex.id}`}>
                          افزودن به آزمون: {ex.title}
                          {ex.courseName ? ` (${ex.courseName})` : ''}
                        </option>
                      ))}
                    <option value="__new__">＋ ساخت یک آزمون جدید از این JSON</option>
                  </select>

                  {targetSel.mode === 'new_exam' && (
                    <input
                      type="text"
                      value={newExamTitle}
                      onChange={(e) => setNewExamTitle(e.target.value)}
                      placeholder="عنوان آزمون جدید (اختیاری — در صورت خالی بودن خودکار نام‌گذاری می‌شود)"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    />
                  )}
                </>
              )}
            </div>

            {/* Drag & Drop / Click File Picker */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void handleReadFile(f);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed text-xs font-bold transition-colors cursor-pointer ${
                isDragging
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                  : 'border-slate-300 bg-slate-50/80 hover:border-emerald-400 hover:bg-emerald-50/40 text-slate-700'
              }`}
            >
              <FileJson2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {selectedFileName
                  ? `فایل انتخاب‌شده: ${selectedFileName} (برای تعویض کلیک کنید)`
                  : 'فایل JSON را اینجا بکشید و رها کنید یا برای انتخاب فایل کلیک کنید'}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json,text/plain"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  if (f) void handleReadFile(f);
                  e.target.value = '';
                }}
              />
            </div>

            {/* Paste Header + Toolbar */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-700">
                یا خروجی JSON هوش مصنوعی را مستقیماً اینجا پیست (Paste) کنید:
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handlePasteFromClipboard()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>چسباندن</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRawJson('');
                    setSelectedFileName(null);
                    setClipboardError(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-red-50 hover:bg-red-100 text-red-600 border border-red-200/80 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>پاک کردن</span>
                </button>
              </div>
            </div>

            {clipboardError && (
              <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                {clipboardError}
              </div>
            )}

            {/* Monospace JSON Input Textarea */}
            <textarea
              dir="ltr"
              value={rawJson}
              onChange={(e) => {
                setRawJson(e.target.value);
                setSelectedFileName(null);
              }}
              spellCheck={false}
              placeholder={'[\n  {\n    "question_type": "multiple_choice",\n    "question_text": "متن سوال...",\n    "options": ["گزینه ۱", "گزینه ۲", "گزینه ۳", "گزینه ۴"],\n    "correct_answer": "گزینه ۱",\n    "score": 1\n  }\n]'}
              className="w-full flex-1 min-h-[250px] p-3.5 rounded-xl border border-slate-300 bg-white font-mono text-xs text-slate-800 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 resize-y"
            />

            {/* Live Validation Status Banner */}
            {rawJson.trim() !== '' && parsed.ok && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 px-3.5 py-2.5 flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-extrabold text-emerald-900">
                    {isMultiExam && parsed.exams
                      ? `${toFaDigits(parsed.exams.length)} آزمون مجزا (جمعاً ${toFaDigits(parsed.questions.length)} سؤال) آماده ساخت شناسایی شد`
                      : `${toFaDigits(parsed.questions.length)} سؤال معتبر آماده ورود شناسایی شد`}
                    {parsed.totalScore > 0 ? ` (جمع بارم: ${formatTotalScoreFa(parsed.totalScore)} نمره)` : ''}
                    {parsed.mode === 'full_exam' ? ' — فایل کامل آزمون با سربرگ' : ''}
                  </div>
                  {isMultiExam && parsed.exams && (
                    <div className="text-[11px] text-emerald-800 mt-0.5 truncate">
                      نمونه عناوین: {parsed.exams.slice(0, 3).map((e) => e.title).join('، ')}
                      {parsed.exams.length > 3 ? ` و ${toFaDigits(parsed.exams.length - 3)} آزمون دیگر` : ''}
                    </div>
                  )}
                  {breakdownParts.length > 0 && (
                    <div className="text-[11.5px] text-emerald-800 mt-0.5">
                      {breakdownParts.join(' · ')}
                    </div>
                  )}
                </div>
              </div>
            )}

            {rawJson.trim() !== '' && !parsed.ok && parsed.error && (
              <div className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div className="text-xs text-red-800 leading-5 font-medium">{parsed.error}</div>
              </div>
            )}
          </div>
        </div>

        {/* Chunked Multi-Exam Import Progress Bar */}
        {importProgress && importProgress.total > 0 && (
          <div className="px-5 py-3 border-t border-emerald-200 bg-emerald-50/90 shrink-0" aria-live="polite">
            <div className="flex items-center justify-between gap-2 text-xs text-emerald-900 mb-1.5">
              <span className="font-extrabold truncate">{importProgress.label}</span>
              <span className="font-mono font-extrabold text-emerald-700 shrink-0">
                {toFaDigits(Math.round((importProgress.current / Math.max(1, importProgress.total)) * 100))}%
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-emerald-100 border border-emerald-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-l from-emerald-600 to-teal-500 transition-all duration-200"
                style={{
                  width: `${Math.max(2, Math.min(100, (importProgress.current / Math.max(1, importProgress.total)) * 100))}%`,
                }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px] font-semibold text-emerald-800">
              <span>
                ثبت‌شده: {toFaDigits(importProgress.doneExams)} آزمون ({toFaDigits(importProgress.doneQuestions)} سؤال)
                {importProgress.errors > 0 ? ` · خطا: ${toFaDigits(importProgress.errors)}` : ''}
              </span>
              {onCancelImport && (
                <button
                  type="button"
                  onClick={onCancelImport}
                  className="px-2.5 py-0.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer"
                >
                  توقف
                </button>
              )}
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-slate-200 bg-slate-50/80 shrink-0">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition-colors cursor-pointer"
          >
            انصراف
          </button>

          <button
            type="button"
            disabled={!parsed.ok || isSubmitting}
            onClick={() => void handleSubmit()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:text-slate-500 text-white shadow-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Upload className="w-4 h-4" />
            <span>{submitLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
