import React, { useMemo, useState } from 'react';
import { Calculator, Check, Minus, Plus, X } from 'lucide-react';
import type { ExamQuestion } from '../types/examBuilder';
import { toPersianDigits } from '../utils/mixedTextHelpers';
import {
  classifyQuestionCategory,
  formatScoreValue,
  getQuestionCategoryLabel,
  parseScoreInput,
} from './RandomBankPickerCard';

interface QuickScoreEditorPanelProps {
  questions: ExamQuestion[];
  onChangeScore: (questionId: string, nextScore: string) => void;
  onBulkUpdateScores: (updater: (prev: ExamQuestion[]) => ExamQuestion[], toastMsg: string) => void;
  onClose: () => void;
}

export const QuickScoreEditorPanel: React.FC<QuickScoreEditorPanelProps> = ({
  questions,
  onChangeScore,
  onBulkUpdateScores,
  onClose,
}) => {
  const [objBatchScore, setObjBatchScore] = useState('0.5');
  const [descBatchScore, setDescBatchScore] = useState('1.5');
  const [targetTotalScore, setTargetTotalScore] = useState('20');

  const totalScore = useMemo(() => {
    const sum = questions.reduce((acc, q) => acc + parseScoreInput(q.score), 0);
    return Math.round(sum * 100) / 100;
  }, [questions]);

  const handleApplyToCategory = (kind: 'objective' | 'descriptive') => {
    const raw = kind === 'objective' ? objBatchScore : descBatchScore;
    const val = parseScoreInput(raw);
    const formatted = formatScoreValue(val);
    let updatedCount = 0;

    onBulkUpdateScores(
      (prev) =>
        prev.map((q) => {
          const cat = classifyQuestionCategory(q);
          const isDesc = cat === 'descriptive';
          const matches = kind === 'descriptive' ? isDesc : !isDesc;
          if (!matches) return q;
          updatedCount++;
          return { ...q, score: formatted };
        }),
      `${kind === 'objective' ? 'نمره سوالات عینی (تستی/جاخالی/وصل‌کردنی)' : 'نمره سوالات تشریحی'} به ${toPersianDigits(
        formatted
      )} تغییر یافت.`
    );
    return updatedCount;
  };

  const handleDistributeTotal = () => {
    if (questions.length === 0) return;
    const target = parseScoreInput(targetTotalScore);
    if (target <= 0) return;

    // Distribute in clean 0.25-point steps so the sum equals exact target
    const totalQuarters = Math.round(target * 4);
    const baseQuarters = Math.floor(totalQuarters / questions.length);
    const remainder = totalQuarters - baseQuarters * questions.length;

    onBulkUpdateScores(
      (prev) =>
        prev.map((q, idx) => {
          const quarters = baseQuarters + (idx < remainder ? 1 : 0);
          return { ...q, score: formatScoreValue(quarters / 4) };
        }),
      `بارم کل ${toPersianDigits(formatScoreValue(target))} نمره بین ${toPersianDigits(
        questions.length
      )} سوال تقسیم شد.`
    );
  };

  const handleStepScore = (q: ExamQuestion, delta: number) => {
    const cur = parseScoreInput(q.score);
    const next = Math.max(0, Math.round((cur + delta) * 100) / 100);
    onChangeScore(q.id, formatScoreValue(next));
  };

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-emerald-200/80">
        <div className="flex items-center gap-2">
          <Calculator className="w-4 h-4 text-emerald-700 shrink-0" />
          <span className="font-bold text-slate-900">ویرایش سریع نمره‌ها</span>
          <span
            className={`px-2 py-0.5 rounded-md font-bold font-mono-num text-[11px] ${
              Math.abs(totalScore - 20) < 0.001
                ? 'bg-emerald-600 text-white'
                : 'bg-white text-slate-800 border border-slate-200'
            }`}
          >
            جمع: {toPersianDigits(formatScoreValue(totalScore))} نمره
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="بستن ویرایش سریع نمره"
          className="p-1 rounded-md text-slate-500 hover:bg-white hover:text-slate-800 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Group Shortcuts */}
      <div className="grid grid-cols-1 gap-2 bg-white border border-slate-200 rounded-lg p-2.5">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-slate-700 font-medium flex-1">همه تستی / جاخالی / وصل‌کردنی:</span>
          <input
            type="text"
            inputMode="decimal"
            dir="ltr"
            value={objBatchScore}
            onChange={(e) => setObjBatchScore(e.target.value)}
            className="w-16 border border-slate-300 rounded px-1.5 py-1 text-center font-mono-num text-[11px]"
          />
          <button
            type="button"
            onClick={() => handleApplyToCategory('objective')}
            className="px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-800 text-white font-semibold text-[11px] whitespace-nowrap cursor-pointer"
          >
            اعمال
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-slate-700 font-medium flex-1">همه سوالات تشریحی:</span>
          <input
            type="text"
            inputMode="decimal"
            dir="ltr"
            value={descBatchScore}
            onChange={(e) => setDescBatchScore(e.target.value)}
            className="w-16 border border-slate-300 rounded px-1.5 py-1 text-center font-mono-num text-[11px]"
          />
          <button
            type="button"
            onClick={() => handleApplyToCategory('descriptive')}
            className="px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-800 text-white font-semibold text-[11px] whitespace-nowrap cursor-pointer"
          >
            اعمال
          </button>
        </div>

        <div className="flex items-center gap-1.5 pt-1.5 border-t border-slate-100">
          <span className="text-[11px] text-slate-700 font-medium flex-1">تقسیم مساوی جمع بارم کل:</span>
          <input
            type="text"
            inputMode="decimal"
            dir="ltr"
            value={targetTotalScore}
            onChange={(e) => setTargetTotalScore(e.target.value)}
            className="w-16 border border-slate-300 rounded px-1.5 py-1 text-center font-mono-num text-[11px]"
          />
          <button
            type="button"
            onClick={handleDistributeTotal}
            className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-[11px] whitespace-nowrap cursor-pointer"
          >
            تقسیم
          </button>
        </div>
      </div>

      {/* Per-Question Compact Score Table */}
      <div className="max-h-64 overflow-y-auto bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
        {questions.map((q, idx) => {
          const cat = classifyQuestionCategory(q);
          return (
            <div key={q.id} className="px-2.5 py-1.5 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold text-slate-800 text-[11.5px]">
                  {toPersianDigits(idx + 1)}. {q.prompt || q.codeBlock || '(سوال تصویری)'}
                </div>
                <span className="text-[10px] text-slate-500">{getQuestionCategoryLabel(cat)}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleStepScore(q, -0.25)}
                  title="کاهش ۰.۲۵ نمره"
                  className="w-6 h-6 rounded border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={q.score}
                  onChange={(e) => onChangeScore(q.id, e.target.value)}
                  aria-label={`نمره سوال ${idx + 1}`}
                  className="w-14 border border-slate-300 focus:border-emerald-600 rounded px-1.5 py-1 text-center font-bold font-mono-num text-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleStepScore(q, 0.25)}
                  title="افزایش ۰.۲۵ نمره"
                  className="w-6 h-6 rounded border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-800">
        <span className="inline-flex items-center gap-1">
          <Check className="w-3.5 h-3.5" />
          تغییرات نمره بلافاصله در برگه آزمون اعمال و ذخیره می‌شوند.
        </span>
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer"
        >
          بستن
        </button>
      </div>
    </div>
  );
};
