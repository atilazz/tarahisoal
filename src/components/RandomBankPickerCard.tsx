import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Shuffle } from 'lucide-react';
import type { ExamQuestion } from '../types/examBuilder';
import { detectBlankCount } from '../utils/answerKeyHelpers';
import { formatPersianTitleDigits, isTrueFalseStyle, toPersianDigits } from '../utils/mixedTextHelpers';

export type QuestionCategory = 'testi' | 'true_false' | 'blank' | 'matching' | 'descriptive';

export interface BankPickerItem extends ExamQuestion {
  examId: string;
  examTitle: string;
  sourceType: 'exam' | 'bank';
  rawId: string;
}

export function classifyQuestionCategory(
  q: Pick<ExamQuestion, 'optionStyle' | 'prompt' | 'matching' | 'afterImagesText' | 'codeBlock' | 'images'>
): QuestionCategory {
  const hasMatching = Boolean(
    q.matching &&
      ((q.matching.rightItems?.some((i) => i.trim() !== '') ?? false) ||
        (q.matching.leftItems?.some((i) => i.trim() !== '') ?? false))
  );
  if (hasMatching) return 'matching';
  if (isTrueFalseStyle(q.optionStyle)) return 'true_false';
  if (q.optionStyle && q.optionStyle !== 'none') return 'testi';
  const promptText = q.prompt || '';
  if (detectBlankCount(q) > 0 || /[.…_ـ]{3,}/.test(promptText)) {
    return 'blank';
  }
  return 'descriptive';
}

export function getQuestionCategoryLabel(cat: QuestionCategory): string {
  switch (cat) {
    case 'testi':
      return 'تستی';
    case 'true_false':
      return 'صحیح / غلط';
    case 'blank':
      return 'جای خالی';
    case 'matching':
      return 'وصل‌کردنی';
    default:
      return 'تشریحی';
  }
}

export function parseScoreInput(raw: string): number {
  const normalized = raw
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[٫،,/]/g, '.')
    .trim();
  const n = parseFloat(normalized);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function formatScoreValue(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return String(rounded);
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeFingerprint(q: Pick<ExamQuestion, 'prompt' | 'codeBlock'>): string {
  return `${(q.prompt || '').trim()}||${(q.codeBlock || '').trim()}`.replace(/\s+/g, ' ').toLowerCase();
}

interface RandomBankPickerCardProps {
  bankItems: BankPickerItem[];
  activeSourceTitle: string;
  existingQuestions: ExamQuestion[];
  onAddRandomQuestions: (
    picked: Array<{ item: BankPickerItem; assignedScore: string }>,
    summaryMessage: string
  ) => void;
}

export const RandomBankPickerCard: React.FC<RandomBankPickerCardProps> = ({
  bankItems,
  activeSourceTitle,
  existingQuestions,
  onAddRandomQuestions,
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const [mode, setMode] = useState<'combined' | 'detailed'>('combined');
  const [avoidDuplicates, setAvoidDuplicates] = useState(true);

  // Combined mode (e.g., 15 objective [testi/blank/matching] + 5 descriptive)
  const [includeTesti, setIncludeTesti] = useState(true);
  const [includeBlank, setIncludeBlank] = useState(true);
  const [includeMatching, setIncludeMatching] = useState(true);
  const [objCount, setObjCount] = useState('15');
  const [objScore, setObjScore] = useState('1');
  const [descCount, setDescCount] = useState('5');
  const [descScore, setDescScore] = useState('1');

  // Detailed 4-type mode
  const [testiCount, setTestiCount] = useState('10');
  const [testiScore, setTestiScore] = useState('0.5');
  const [blankCount, setBlankCount] = useState('3');
  const [blankScore, setBlankScore] = useState('0.5');
  const [matchingCount, setMatchingCount] = useState('2');
  const [matchingScore, setMatchingScore] = useState('1');
  const [detDescCount, setDetDescCount] = useState('5');
  const [detDescScore, setDetDescScore] = useState('2');

  const existingFingerprints = useMemo(() => {
    const set = new Set<string>();
    for (const q of existingQuestions) {
      const fp = normalizeFingerprint(q);
      if (fp !== '||') set.add(fp);
    }
    return set;
  }, [existingQuestions]);

  const pools = useMemo(() => {
    const eligible = avoidDuplicates
      ? bankItems.filter((item) => !existingFingerprints.has(normalizeFingerprint(item)))
      : bankItems;

    const testi: BankPickerItem[] = [];
    const blank: BankPickerItem[] = [];
    const matching: BankPickerItem[] = [];
    const descriptive: BankPickerItem[] = [];

    for (const item of eligible) {
      const cat = classifyQuestionCategory(item);
      if (cat === 'testi' || cat === 'true_false') testi.push(item);
      else if (cat === 'blank') blank.push(item);
      else if (cat === 'matching') matching.push(item);
      else descriptive.push(item);
    }

    const combinedObj: BankPickerItem[] = [
      ...(includeTesti ? testi : []),
      ...(includeBlank ? blank : []),
      ...(includeMatching ? matching : []),
    ];

    return {
      total: eligible.length,
      testi,
      blank,
      matching,
      descriptive,
      combinedObj,
    };
  }, [bankItems, avoidDuplicates, existingFingerprints, includeTesti, includeBlank, includeMatching]);

  const summaryStats = useMemo(() => {
    if (mode === 'combined') {
      const cObj = Math.max(0, parseInt(objCount, 10) || 0);
      const sObj = parseScoreInput(objScore);
      const cDesc = Math.max(0, parseInt(descCount, 10) || 0);
      const sDesc = parseScoreInput(descScore);
      const totalQ = cObj + cDesc;
      const totalScore = Math.round((cObj * sObj + cDesc * sDesc) * 100) / 100;
      return { totalQ, totalScore };
    }
    const cT = Math.max(0, parseInt(testiCount, 10) || 0);
    const cB = Math.max(0, parseInt(blankCount, 10) || 0);
    const cM = Math.max(0, parseInt(matchingCount, 10) || 0);
    const cD = Math.max(0, parseInt(detDescCount, 10) || 0);
    const totalQ = cT + cB + cM + cD;
    const totalScore =
      Math.round(
        (cT * parseScoreInput(testiScore) +
          cB * parseScoreInput(blankScore) +
          cM * parseScoreInput(matchingScore) +
          cD * parseScoreInput(detDescScore)) *
          100
      ) / 100;
    return { totalQ, totalScore };
  }, [
    mode,
    objCount,
    objScore,
    descCount,
    descScore,
    testiCount,
    testiScore,
    blankCount,
    blankScore,
    matchingCount,
    matchingScore,
    detDescCount,
    detDescScore,
  ]);

  const handleGenerate = () => {
    const picked: Array<{ item: BankPickerItem; assignedScore: string }> = [];
    const notes: string[] = [];

    if (mode === 'combined') {
      const wantObj = Math.max(0, parseInt(objCount, 10) || 0);
      const scoreObjStr = formatScoreValue(parseScoreInput(objScore) || 1);
      const wantDesc = Math.max(0, parseInt(descCount, 10) || 0);
      const scoreDescStr = formatScoreValue(parseScoreInput(descScore) || 1);

      const takenObj = shuffleArray(pools.combinedObj).slice(0, wantObj);
      const takenDesc = shuffleArray(pools.descriptive).slice(0, wantDesc);

      for (const item of takenObj) {
        picked.push({ item, assignedScore: scoreObjStr });
      }
      for (const item of takenDesc) {
        picked.push({ item, assignedScore: scoreDescStr });
      }

      if (takenObj.length > 0) {
        notes.push(`${toPersianDigits(takenObj.length)} عینی (${toPersianDigits(scoreObjStr)} نمره)`);
      }
      if (takenDesc.length > 0) {
        notes.push(`${toPersianDigits(takenDesc.length)} تشریحی (${toPersianDigits(scoreDescStr)} نمره)`);
      }
      if (wantObj > takenObj.length || wantDesc > takenDesc.length) {
        notes.push('موجودی بانک کمتر از تعداد درخواستی بود');
      }
    } else {
      const specs: Array<{
        label: string;
        pool: BankPickerItem[];
        want: number;
        scoreStr: string;
      }> = [
        {
          label: 'تستی',
          pool: pools.testi,
          want: Math.max(0, parseInt(testiCount, 10) || 0),
          scoreStr: formatScoreValue(parseScoreInput(testiScore) || 0.5),
        },
        {
          label: 'جای خالی',
          pool: pools.blank,
          want: Math.max(0, parseInt(blankCount, 10) || 0),
          scoreStr: formatScoreValue(parseScoreInput(blankScore) || 0.5),
        },
        {
          label: 'وصل‌کردنی',
          pool: pools.matching,
          want: Math.max(0, parseInt(matchingCount, 10) || 0),
          scoreStr: formatScoreValue(parseScoreInput(matchingScore) || 1),
        },
        {
          label: 'تشریحی',
          pool: pools.descriptive,
          want: Math.max(0, parseInt(detDescCount, 10) || 0),
          scoreStr: formatScoreValue(parseScoreInput(detDescScore) || 1),
        },
      ];

      let hadShortfall = false;
      for (const sp of specs) {
        if (sp.want <= 0) continue;
        const chosen = shuffleArray(sp.pool).slice(0, sp.want);
        if (chosen.length < sp.want) hadShortfall = true;
        for (const item of chosen) {
          picked.push({ item, assignedScore: sp.scoreStr });
        }
        if (chosen.length > 0) {
          notes.push(`${toPersianDigits(chosen.length)} ${sp.label}`);
        }
      }
      if (hadShortfall) {
        notes.push('موجودی برخی انواع کمتر از درخواست بود');
      }
    }

    if (picked.length === 0) {
      onAddRandomQuestions([], 'سوالی مطابق شرایط انتخابی در این بانک یافت نشد.');
      return;
    }

    const totalAddedScore =
      Math.round(picked.reduce((acc, p) => acc + parseScoreInput(p.assignedScore), 0) * 100) / 100;
    const msg = `${toPersianDigits(picked.length)} سوال تصادفی (${notes.join(' · ')}) با جمع ${toPersianDigits(
      formatScoreValue(totalAddedScore)
    )} نمره به آزمون اضافه شد.`;
    onAddRandomQuestions(picked, msg);
  };

  if (bankItems.length === 0) return null;

  return (
    <div className="rounded-xl border border-sky-200 bg-sky-50/45 overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-right hover:bg-sky-50 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-sky-700 text-white flex items-center justify-center shrink-0">
            <Shuffle className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-slate-900 text-xs truncate">
              انتخاب تصادفی سوال از بانک با تعیین بارم
            </div>
            <div className="text-[11px] text-slate-600 truncate font-mono-num">
              منبع: {activeSourceTitle} · موجودی قابل انتخاب: {toPersianDigits(pools.total)} سوال
            </div>
          </div>
        </div>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
        )}
      </button>

      {isOpen && (
        <div className="px-3 pb-3 pt-2 border-t border-sky-200/80 space-y-2.5 bg-white">
          {/* Live Inventory Breakdown */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1.5 font-mono-num">
            <span>
              تستی: <strong className="text-emerald-700">{toPersianDigits(pools.testi.length)}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              جای خالی: <strong className="text-amber-700">{toPersianDigits(pools.blank.length)}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              وصل‌کردنی: <strong className="text-violet-700">{toPersianDigits(pools.matching.length)}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              تشریحی: <strong className="text-sky-800">{toPersianDigits(pools.descriptive.length)}</strong>
            </span>
          </div>

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px]">
            <button
              type="button"
              onClick={() => setMode('combined')}
              className={`py-1.5 px-2 rounded-md font-semibold transition-colors cursor-pointer ${
                mode === 'combined'
                  ? 'bg-white text-sky-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              سریع (عینی + تشریحی)
            </button>
            <button
              type="button"
              onClick={() => setMode('detailed')}
              className={`py-1.5 px-2 rounded-md font-semibold transition-colors cursor-pointer ${
                mode === 'detailed'
                  ? 'bg-white text-sky-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              تفکیک هر ۴ نوع سوال
            </button>
          </div>

          {mode === 'combined' ? (
            <div className="space-y-2">
              {/* Objective Combined Row */}
              <div className="rounded-lg border border-slate-200 p-2.5 space-y-2 bg-slate-50/50">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="font-bold text-slate-800 text-[11.5px]">
                    تستی / جای خالی / وصل‌کردنی
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono-num">
                    موجود: {toPersianDigits(pools.combinedObj.length)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-700">
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeTesti}
                      onChange={(e) => setIncludeTesti(e.target.checked)}
                      className="accent-sky-700 rounded"
                    />
                    <span>تستی ({toPersianDigits(pools.testi.length)})</span>
                  </label>
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeBlank}
                      onChange={(e) => setIncludeBlank(e.target.checked)}
                      className="accent-sky-700 rounded"
                    />
                    <span>جای خالی ({toPersianDigits(pools.blank.length)})</span>
                  </label>
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeMatching}
                      onChange={(e) => setIncludeMatching(e.target.checked)}
                      className="accent-sky-700 rounded"
                    />
                    <span>وصل‌کردنی ({toPersianDigits(pools.matching.length)})</span>
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10.5px] text-slate-600 mb-0.5">تعداد سوال</label>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={objCount}
                      onChange={(e) => setObjCount(e.target.value)}
                      dir="ltr"
                      className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-center font-mono-num bg-white focus:outline-none focus:border-sky-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] text-slate-600 mb-0.5">نمره هر سوال</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={objScore}
                      onChange={(e) => setObjScore(e.target.value)}
                      dir="ltr"
                      placeholder="1"
                      className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-center font-mono-num bg-white focus:outline-none focus:border-sky-700"
                    />
                  </div>
                </div>
              </div>

              {/* Descriptive Row */}
              <div className="rounded-lg border border-slate-200 p-2.5 space-y-2 bg-slate-50/50">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-bold text-slate-800 text-[11.5px]">سوالات تشریحی</span>
                  <span className="text-[11px] text-slate-500 font-mono-num">
                    موجود: {toPersianDigits(pools.descriptive.length)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10.5px] text-slate-600 mb-0.5">تعداد سوال</label>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={descCount}
                      onChange={(e) => setDescCount(e.target.value)}
                      dir="ltr"
                      className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-center font-mono-num bg-white focus:outline-none focus:border-sky-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] text-slate-600 mb-0.5">نمره هر سوال</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={descScore}
                      onChange={(e) => setDescScore(e.target.value)}
                      dir="ltr"
                      placeholder="1"
                      className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-center font-mono-num bg-white focus:outline-none focus:border-sky-700"
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              {(
                [
                  {
                    label: 'تستی',
                    avail: pools.testi.length,
                    count: testiCount,
                    setCount: setTestiCount,
                    score: testiScore,
                    setScore: setTestiScore,
                  },
                  {
                    label: 'جای خالی',
                    avail: pools.blank.length,
                    count: blankCount,
                    setCount: setBlankCount,
                    score: blankScore,
                    setScore: setBlankScore,
                  },
                  {
                    label: 'وصل‌کردنی',
                    avail: pools.matching.length,
                    count: matchingCount,
                    setCount: setMatchingCount,
                    score: matchingScore,
                    setScore: setMatchingScore,
                  },
                  {
                    label: 'تشریحی',
                    avail: pools.descriptive.length,
                    count: detDescCount,
                    setCount: setDetDescCount,
                    score: detDescScore,
                    setScore: setDetDescScore,
                  },
                ] as const
              ).map((row) => (
                <div
                  key={row.label}
                  className="grid grid-cols-12 items-center gap-1.5 p-1.5 rounded-lg border border-slate-200 bg-slate-50/40"
                >
                  <div className="col-span-4 min-w-0">
                    <div className="font-semibold text-slate-800 text-[11px] truncate">{row.label}</div>
                    <div className="text-[10px] text-slate-500 font-mono-num">
                      موجود: {toPersianDigits(row.avail)}
                    </div>
                  </div>
                  <div className="col-span-4">
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={row.count}
                      onChange={(e) => row.setCount(e.target.value)}
                      aria-label={`تعداد ${row.label}`}
                      title="تعداد سوال"
                      dir="ltr"
                      placeholder="تعداد"
                      className="w-full border border-slate-300 rounded px-1.5 py-1 text-center font-mono-num bg-white text-[11px]"
                    />
                  </div>
                  <div className="col-span-4">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={row.score}
                      onChange={(e) => row.setScore(e.target.value)}
                      aria-label={`نمره ${row.label}`}
                      title="نمره هر سوال"
                      dir="ltr"
                      placeholder="نمره"
                      className="w-full border border-slate-300 rounded px-1.5 py-1 text-center font-mono-num bg-white text-[11px]"
                    />
                  </div>
                </div>
              ))}
              <div className="grid grid-cols-12 text-[10px] text-slate-500 px-1.5">
                <span className="col-span-4">نوع سوال</span>
                <span className="col-span-4 text-center">تعداد</span>
                <span className="col-span-4 text-center">نمره هر سوال</span>
              </div>
            </div>
          )}

          {/* Avoid duplicates + live total preview */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
            <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={avoidDuplicates}
                onChange={(e) => setAvoidDuplicates(e.target.checked)}
                className="accent-sky-700 rounded"
              />
              <span>حذف سوالات تکراری آزمون فعلی</span>
            </label>
            <span className="font-bold text-sky-900 font-mono-num">
              هدف: {toPersianDigits(summaryStats.totalQ)} سوال · {toPersianDigits(formatScoreValue(summaryStats.totalScore))} نمره
            </span>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={summaryStats.totalQ === 0 || pools.total === 0}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white font-bold text-xs transition-colors cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>انتخاب تصادفی و افزودن به آزمون</span>
          </button>
        </div>
      )}
    </div>
  );
};
