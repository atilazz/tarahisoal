import React from 'react';
import { Exam2Data } from '../data/exam2Data';
import { Exam2Illustration } from './Exam2Illustrations';
import { Check } from 'lucide-react';

interface Exam2PaperPreviewProps {
  data: Exam2Data;
  showAnswers: boolean;
  onUpdateField: (field: 'q2WordBank' | 'q6WordBank' | 'q11Sentences', value: string) => void;
}

export const Exam2PaperPreview: React.FC<Exam2PaperPreviewProps> = ({
  data,
  showAnswers,
  onUpdateField,
}) => {
  return (
    <div className="space-y-8">
      {/* Page 1 */}
      <article
        aria-label="صفحه اول برگه آزمون پایه نهم"
        className="print-sheet bg-white border border-slate-300 shadow-sm rounded-lg p-6 md:p-8 max-w-[900px] mx-auto"
      >
        {/* Top Exam Header Table */}
        <div className="grid grid-cols-1 md:grid-cols-3 border border-slate-700 text-sm">
          <div className="p-3 border-b md:border-b-0 md:border-l border-slate-700 space-y-1.5 font-medium">
            <div>{data.header.subject}</div>
            <div>{data.header.grade}</div>
            <div>نوبت: اول</div>
          </div>
          <div className="p-3 border-b md:border-b-0 md:border-l border-slate-700 flex flex-col items-center justify-center text-center space-y-1.5">
            <div className="font-bold text-base">{data.header.bismillah}</div>
            <div className="font-semibold text-sm">{data.header.organization}</div>
          </div>
          <div className="p-3 space-y-1.5 font-medium">
            <div>{data.header.studentNameLabel}</div>
            <div>{data.header.classLabel}</div>
            <div>{data.header.pageCountLabel}</div>
          </div>
        </div>

        {/* Questions Table Page 1 */}
        <div className="mt-4 border border-slate-700 divide-y divide-slate-700">
          {/* Q1 */}
          <div className="grid grid-cols-[44px_1fr]">
            <div className="border-l border-slate-700 flex items-start justify-center pt-3 font-bold font-mono-num">
              {data.q1.number}
            </div>
            <div className="p-3 md:p-4 space-y-3">
              <p className="font-semibold text-slate-900">
                {data.q1.prompt}{' '}
                <span className="font-mono-num text-slate-600">({data.q1.score})</span>
              </p>
              <div
                dir="ltr"
                className="grid grid-cols-2 sm:grid-cols-4 border border-slate-500 divide-y sm:divide-y-0 sm:divide-x divide-slate-500"
              >
                {data.q1.cards.map((card) => (
                  <div key={card.id} className="p-2.5 flex flex-col justify-between gap-2">
                    <Exam2Illustration id={card.svgId} className="w-32 h-22 mx-auto" />
                    <div className="w-full border-t border-slate-300 pt-2 text-center font-en text-xs sm:text-sm font-semibold space-y-1">
                      {card.options.map((opt) => {
                        const isCorrect = showAnswers && opt === card.answer;
                        return (
                          <div
                            key={opt}
                            className={`flex items-center justify-center gap-1 ${
                              isCorrect ? 'text-emerald-700 font-bold' : 'text-slate-900'
                            }`}
                          >
                            {isCorrect && <Check className="w-3.5 h-3.5 shrink-0" />}
                            <span>{opt}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Q2 */}
          <div className="grid grid-cols-[44px_1fr]">
            <div className="border-l border-slate-700 flex items-start justify-center pt-3 font-bold font-mono-num">
              {data.q2.number}
            </div>
            <div className="p-3 md:p-4 space-y-3">
              <p className="font-semibold text-slate-900">
                {data.q2.prompt}{' '}
                <span className="font-mono-num text-slate-600">({data.q2.score})</span>
              </p>
              <input
                type="text"
                dir="ltr"
                value={data.q2.wordBank}
                onChange={(e) => onUpdateField('q2WordBank', e.target.value)}
                aria-label="کلمات داده شده سوال ۲"
                className="w-full border border-slate-400 rounded-full px-4 py-1.5 text-center font-en font-semibold text-xs sm:text-sm text-slate-900 bg-slate-50 focus:outline-none focus:border-sky-700"
              />
              <div dir="ltr" className="overflow-x-auto">
                <table className="w-full border-collapse border border-slate-600 font-en text-xs sm:text-sm">
                  <tbody>
                    <tr>
                      <td className="border border-slate-600 bg-slate-50 px-2.5 py-2 font-bold w-28">
                        Positive (+)
                      </td>
                      {data.q2.positiveRow.map((cell, idx) => (
                        <td key={idx} className="border border-slate-600 px-2.5 py-2 text-center">
                          {showAnswers && idx === 1 ? (
                            <span className="font-bold text-emerald-700">polite</span>
                          ) : showAnswers && idx === 3 ? (
                            <span className="font-bold text-emerald-700">clever</span>
                          ) : (
                            cell
                          )}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="border border-slate-600 bg-slate-50 px-2.5 py-2 font-bold">
                        Negative (-)
                      </td>
                      {data.q2.negativeRow.map((cell, idx) => (
                        <td key={idx} className="border border-slate-600 px-2.5 py-2 text-center">
                          {showAnswers && idx === 0 ? (
                            <span className="font-bold text-emerald-700">rude</span>
                          ) : showAnswers && idx === 2 ? (
                            <span className="font-bold text-emerald-700">selfish</span>
                          ) : (
                            cell
                          )}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Q3 */}
          <div className="grid grid-cols-[44px_1fr]">
            <div className="border-l border-slate-700 flex items-start justify-center pt-3 font-bold font-mono-num">
              {data.q3.number}
            </div>
            <div className="p-3 md:p-4 space-y-3">
              <p className="font-semibold text-slate-900">
                {data.q3.prompt}{' '}
                <span className="font-mono-num text-slate-600">({data.q3.score})</span>
              </p>
              <div dir="ltr" className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-en text-sm">
                {data.q3.items.map((item) => (
                  <div key={item.num} className="border border-slate-400 rounded-md p-3 space-y-2.5">
                    <Exam2Illustration id={item.svgId} className="w-48 h-24 mx-auto" />
                    <div className="font-semibold">
                      {item.num}. {item.question}
                    </div>
                    {showAnswers ? (
                      <div className="font-bold text-emerald-700">{item.answer}</div>
                    ) : (
                      <div className="text-slate-400">..............................................</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Q4 */}
          <div className="grid grid-cols-[44px_1fr]">
            <div className="border-l border-slate-700 flex items-start justify-center pt-3 font-bold font-mono-num">
              {data.q4.number}
            </div>
            <div className="p-3 md:p-4 space-y-2.5">
              <p className="font-semibold text-slate-900">
                {data.q4.prompt}{' '}
                <span className="font-mono-num text-slate-600">({data.q4.score})</span>
              </p>
              <div dir="ltr" className="space-y-1.5 font-en text-sm font-semibold">
                {data.q4.items.map((item) => (
                  <div key={item.letter} className="flex flex-wrap items-center gap-2">
                    <span>{item.letter})</span>
                    {item.words.map((word, idx) => {
                      const isOdd = showAnswers && word === item.answer;
                      return (
                        <React.Fragment key={word}>
                          <span className={isOdd ? 'text-emerald-700 underline underline-offset-4' : ''}>
                            {word}
                          </span>
                          {idx < item.words.length - 1 && <span className="text-slate-400">–</span>}
                        </React.Fragment>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Q5 */}
          <div className="grid grid-cols-[44px_1fr]">
            <div className="border-l border-slate-700 flex items-start justify-center pt-3 font-bold font-mono-num">
              {data.q5.number}
            </div>
            <div className="p-3 md:p-4 space-y-2.5">
              <p className="font-semibold text-slate-900">
                {data.q5.prompt}{' '}
                <span className="font-mono-num text-slate-600">({data.q5.score})</span>
              </p>
              <div dir="ltr" className="space-y-1.5 font-en text-sm">
                {data.q5.items.map((item) => (
                  <div key={item.letter} className="flex flex-wrap items-baseline gap-2">
                    <span className="font-semibold">{item.letter})</span>
                    <span>{item.text}</span>
                    {showAnswers && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                        <Check className="w-3.5 h-3.5" />
                        {item.answer}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </article>

      {/* Page 2 */}
      <article
        aria-label="صفحه دوم برگه آزمون پایه نهم"
        className="print-sheet bg-white border border-slate-300 shadow-sm rounded-lg p-6 md:p-8 max-w-[900px] mx-auto"
      >
        <div className="border border-slate-700 divide-y divide-slate-700">
          <div className="py-2 text-center font-bold text-sm bg-slate-50">
            {data.header.page2Title}
          </div>

          {/* Q6 */}
          <div className="grid grid-cols-[44px_1fr]">
            <div className="border-l border-slate-700 flex items-start justify-center pt-3 font-bold font-mono-num">
              {data.q6.number}
            </div>
            <div className="p-3 md:p-4 space-y-3">
              <p className="font-semibold text-slate-900">
                {data.q6.prompt}{' '}
                <span className="font-mono-num text-slate-600">({data.q6.score})</span>
              </p>
              <input
                type="text"
                dir="ltr"
                value={data.q6.wordBank}
                onChange={(e) => onUpdateField('q6WordBank', e.target.value)}
                aria-label="کلمات داده شده سوال ۶"
                className="w-full border border-slate-400 rounded-full px-4 py-1.5 text-center font-en font-semibold text-xs sm:text-sm text-slate-900 bg-slate-50 focus:outline-none focus:border-sky-700"
              />
              <div dir="ltr" className="space-y-1.5 font-en text-sm">
                {data.q6.items.map((item) => (
                  <div key={item.num} className="flex flex-wrap items-baseline gap-2">
                    <span className="font-semibold">{item.num}.</span>
                    <span>{item.text}</span>
                    {showAnswers && (
                      <span className="text-xs font-bold text-emerald-700">[{item.answer}]</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Q7 */}
          <div className="grid grid-cols-[44px_1fr]">
            <div className="border-l border-slate-700 flex items-start justify-center pt-3 font-bold font-mono-num">
              {data.q7.number}
            </div>
            <div className="p-3 md:p-4 space-y-2.5">
              <p className="font-semibold text-slate-900">
                {data.q7.prompt}{' '}
                <span className="font-mono-num text-slate-600">({data.q7.score})</span>
              </p>
              <div dir="ltr" className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-en text-sm">
                {data.q7.items.map((item) => (
                  <div key={item.num}>
                    <span className="font-semibold">{item.num}.</span> {item.word} ≠{' '}
                    {showAnswers ? (
                      <span className="font-bold text-emerald-700 underline underline-offset-4">
                        {item.answer}
                      </span>
                    ) : (
                      <span className="text-slate-400">……………………</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Q8 */}
          <div className="grid grid-cols-[44px_1fr]">
            <div className="border-l border-slate-700 flex items-start justify-center pt-3 font-bold font-mono-num">
              {data.q8.number}
            </div>
            <div className="p-3 md:p-4 space-y-3">
              <p className="font-semibold text-slate-900">
                {data.q8.prompt}{' '}
                <span className="font-mono-num text-slate-600">({data.q8.score})</span>
              </p>
              <div dir="ltr" className="space-y-3 font-en text-sm">
                {data.q8.items.map((item) => (
                  <div key={item.num} className="space-y-1">
                    <div className="font-semibold">
                      {item.num}) {item.question}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pl-4">
                      {item.options.map((opt) => {
                        const optStr = `${opt.label}) ${opt.text}`;
                        const isCorrect = showAnswers && optStr === item.answer;
                        return (
                          <span
                            key={opt.label}
                            className={
                              isCorrect ? 'text-emerald-700 font-bold flex items-center gap-1' : ''
                            }
                          >
                            {isCorrect && <Check className="w-3.5 h-3.5 shrink-0" />}
                            {optStr}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Q9 */}
          <div className="grid grid-cols-[44px_1fr]">
            <div className="border-l border-slate-700 flex items-start justify-center pt-3 font-bold font-mono-num">
              {data.q9.number}
            </div>
            <div className="p-3 md:p-4 space-y-3">
              <p className="font-semibold text-slate-900">
                {data.q9.prompt}{' '}
                <span className="font-mono-num text-slate-600">({data.q9.score})</span>
              </p>
              <div dir="ltr" className="space-y-3 font-en text-sm">
                {data.q9.items.map((item) => (
                  <div key={item.num} className="space-y-1">
                    <div className="font-medium">
                      {item.num}) {item.scrambled}
                    </div>
                    {showAnswers ? (
                      <div className="text-emerald-700 font-bold pl-4">{item.answer}</div>
                    ) : (
                      <div className="text-slate-400 pl-4">
                        …………………………………………………………………………………….
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Q10 */}
          <div className="grid grid-cols-[44px_1fr]">
            <div className="border-l border-slate-700 flex items-start justify-center pt-3 font-bold font-mono-num">
              {data.q10.number}
            </div>
            <div className="p-3 md:p-4 space-y-2.5">
              <p className="font-semibold text-slate-900">
                {data.q10.prompt}{' '}
                <span className="font-mono-num text-slate-600">({data.q10.score})</span>
              </p>
              <div dir="ltr" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-en text-sm">
                {data.q10.items.map((item) => (
                  <div key={item.num}>
                    <span className="font-semibold">{item.num}.</span> {item.before} ………. {item.after}
                    {showAnswers && (
                      <span className="block text-xs font-bold text-emerald-700 mt-0.5">
                        → {item.answer}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </article>

      {/* Page 3 */}
      <article
        aria-label="صفحه سوم برگه آزمون پایه نهم"
        className="print-sheet bg-white border border-slate-300 shadow-sm rounded-lg p-6 md:p-8 max-w-[900px] mx-auto"
      >
        <div className="border border-slate-700 divide-y divide-slate-700">
          <div className="py-2 text-center font-bold text-sm bg-slate-50">
            {data.header.page3Title}
          </div>

          {/* Q11 */}
          <div className="grid grid-cols-[44px_1fr]">
            <div className="border-l border-slate-700 flex items-start justify-center pt-3 font-bold font-mono-num">
              {data.q11.number}
            </div>
            <div className="p-3 md:p-4 space-y-3">
              <p className="font-semibold text-slate-900">
                {data.q11.prompt}{' '}
                <span className="font-mono-num text-slate-600">({data.q11.score})</span>
              </p>
              <textarea
                dir="ltr"
                rows={4}
                value={data.q11.sentencesText}
                onChange={(e) => onUpdateField('q11Sentences', e.target.value)}
                aria-label="جملات سوال ۱۱"
                className="w-full border border-slate-300 rounded-md p-3 font-en text-sm leading-6 text-slate-900 bg-slate-50/70 focus:outline-none focus:border-sky-700"
              />
              {showAnswers && (
                <div className="text-xs font-semibold text-emerald-700">
                  پاسخ: {data.q11.answers}
                </div>
              )}
            </div>
          </div>

          {/* Q12 */}
          <div className="grid grid-cols-[44px_1fr]">
            <div className="border-l border-slate-700 flex items-start justify-center pt-3 font-bold font-mono-num">
              {data.q12.number}
            </div>
            <div className="p-3 md:p-4 space-y-4">
              <p className="font-semibold text-slate-900">
                {data.q12.prompt}{' '}
                <span className="font-mono-num text-slate-600">({data.q12.score})</span>
              </p>

              <p
                dir="ltr"
                className="font-en text-sm leading-7 bg-slate-50 border border-slate-200 rounded-md p-3.5 text-slate-900"
              >
                {data.q12.passage}
              </p>

              <div className="space-y-2">
                <p className="text-sm font-semibold text-slate-900">{data.q12.tfPrompt}</p>
                <div dir="ltr" className="space-y-1.5 font-en text-sm">
                  {data.q12.tfItems.map((item) => (
                    <div key={item.num} className="flex items-center justify-between gap-4 max-w-md">
                      <span>
                        {item.num}) {item.statement}
                      </span>
                      {showAnswers ? (
                        <span className="font-bold text-emerald-700">[{item.answer}]</span>
                      ) : (
                        <span className="text-slate-400">( … )</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-semibold text-slate-900">{data.q12.qaPrompt}</p>
                <div dir="ltr" className="space-y-2.5 font-en text-sm">
                  {data.q12.qaItems.map((item) => (
                    <div key={item.num} className="space-y-1">
                      <div className="font-semibold">
                        {item.num}) {item.question}
                      </div>
                      {showAnswers ? (
                        <div className="text-emerald-700 font-bold pl-4">{item.answer}</div>
                      ) : (
                        <div className="text-slate-400 pl-4">
                          ……………………………………………………………….. .
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
};
