import React from 'react';
import { ExamData } from '../data/examData';
import { DayNightDiagram, FlashcardIllustration } from './ExamIllustrations';
import { Check } from 'lucide-react';

interface ExamPaperPreviewProps {
  data: ExamData;
  showAnswers: boolean;
}

export const ExamPaperPreview: React.FC<ExamPaperPreviewProps> = ({ data, showAnswers }) => {
  return (
    <div className="space-y-8">
      {/* Page 1 */}
      <article
        aria-label="صفحه اول برگه آزمون"
        className="print-sheet bg-white border border-slate-300 shadow-sm rounded-lg p-6 md:p-8 max-w-[900px] mx-auto"
      >
        {/* Top Exam Header Table */}
        <div className="grid grid-cols-1 md:grid-cols-3 border border-slate-700 text-sm">
          <div className="p-3 border-b md:border-b-0 md:border-l border-slate-700 space-y-1.5 font-medium">
            <div>{data.header.subject}</div>
            <div>{data.header.grade}</div>
            <div>{data.header.term}</div>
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
              <div className="flex items-center justify-between gap-4">
                <p className="font-semibold text-slate-900">
                  {data.q1.prompt}{' '}
                  <span className="font-mono-num text-slate-600">({data.q1.score})</span>
                </p>
              </div>
              <div dir="ltr" className="grid grid-cols-2 sm:grid-cols-4 border border-slate-500 divide-y sm:divide-y-0 sm:divide-x divide-slate-500">
                {data.q1.cards.map((card) => (
                  <div key={card.id} className="p-2.5 flex flex-col items-center justify-between gap-2">
                    <FlashcardIllustration id={card.id} />
                    <div className="w-full border-t border-slate-300 pt-2 text-center font-en text-sm font-semibold space-y-1">
                      {card.options.map((opt) => {
                        const isCorrect = showAnswers && opt === card.correctOption;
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
              <div
                dir="ltr"
                className="bg-slate-100 border border-slate-300 rounded-full py-2 px-4 text-center font-en font-semibold text-sm text-slate-900"
              >
                {data.q2.countries.join(' / ')}
              </div>
              <div dir="ltr" className="border border-slate-600 grid grid-cols-4 divide-x divide-slate-600 font-en text-sm">
                {data.q2.suffixes.map((suffix) => (
                  <div key={suffix} className="flex flex-col">
                    <div className="bg-slate-50 border-b border-slate-600 py-1.5 text-center font-bold">
                      {suffix}
                    </div>
                    <div className="p-2.5 text-center space-y-2 min-h-[64px]">
                      {showAnswers ? (
                        data.q2.answers[suffix].map((ans) => (
                          <div key={ans} className="text-emerald-700 font-semibold">
                            {ans}
                          </div>
                        ))
                      ) : (
                        <>
                          <div className="text-slate-400">………………</div>
                          <div className="text-slate-400">………………</div>
                        </>
                      )}
                    </div>
                  </div>
                ))}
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
                <div className="border border-sky-700 rounded-xl p-3 space-y-1.5">
                  {data.q3.data.questions.map((q) => (
                    <div key={q.num}>
                      <span className="font-semibold">{q.num}.</span> {q.text}
                    </div>
                  ))}
                </div>
                <div className="border border-sky-700 rounded-xl p-3 space-y-1.5">
                  {data.q3.data.answers.map((a) => (
                    <div key={a.letter}>
                      <span className="font-semibold">{a.letter})</span> {a.text}
                    </div>
                  ))}
                </div>
              </div>
              {showAnswers && (
                <div dir="ltr" className="text-xs font-en font-semibold text-emerald-700 pt-1">
                  Answer key: {data.q3.data.answerKey.join('  ·  ')}
                </div>
              )}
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
            <div className="p-3 md:p-4 space-y-3">
              <p className="font-semibold text-slate-900">
                {data.q5.prompt}{' '}
                <span className="font-mono-num text-slate-600">({data.q5.score})</span>
              </p>
              <div dir="ltr" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {data.q5.items.map((item) => (
                  <div
                    key={item.id}
                    className="border border-slate-600 rounded-md p-2.5 text-center space-y-2 bg-slate-50/40"
                  >
                    {item.missingSide === 'english' ? (
                      <>
                        <div dir="rtl" className="font-semibold text-sm text-slate-900">
                          {item.persian}
                        </div>
                        <div className="border-t border-slate-200 pt-1.5 font-en text-sm">
                          {showAnswers ? (
                            <span className="text-emerald-700 font-semibold">{item.answer}</span>
                          ) : (
                            <span className="text-slate-400">.....................</span>
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <div dir="rtl" className="text-sm">
                          {showAnswers ? (
                            <span className="text-emerald-700 font-semibold">{item.answer}</span>
                          ) : (
                            <span className="text-slate-400">.....................</span>
                          )}
                        </div>
                        <div className="border-t border-slate-200 pt-1.5 font-en font-semibold text-sm text-slate-900">
                          {item.english}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Q6 */}
          <div className="grid grid-cols-[44px_1fr]">
            <div className="border-l border-slate-700 flex items-start justify-center pt-3 font-bold font-mono-num">
              {data.q6.number}
            </div>
            <div className="p-3 md:p-4 space-y-2.5">
              <p className="font-semibold text-slate-900">
                {data.q6.prompt}{' '}
                <span className="font-mono-num text-slate-600">({data.q6.score})</span>
              </p>
              <div dir="ltr" className="font-en font-bold text-base flex items-center gap-2">
                <span>{data.q6.incompleteWord}</span>
                <span dir="rtl" className="font-sans text-sm font-semibold text-slate-700">
                  ({data.q6.meaning})
                </span>
              </div>
              <div dir="ltr" className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-en text-sm font-semibold pt-1">
                {data.q6.options.map((opt) => {
                  const isCorrect = showAnswers && opt.label === 'c';
                  return (
                    <div
                      key={opt.label}
                      className={isCorrect ? 'text-emerald-700 font-bold flex items-center gap-1' : ''}
                    >
                      {isCorrect && <Check className="w-3.5 h-3.5 shrink-0" />}
                      <span>
                        {opt.label}) {opt.letters}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </article>

      {/* Page 2 */}
      <article
        aria-label="صفحه دوم برگه آزمون"
        className="print-sheet bg-white border border-slate-300 shadow-sm rounded-lg p-6 md:p-8 max-w-[900px] mx-auto"
      >
        <div className="border border-slate-700 divide-y divide-slate-700">
          {/* Second Page Header */}
          <div className="py-2 text-center font-bold text-sm bg-slate-50">
            {data.header.secondPageTitle}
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
              <div dir="ltr" className="space-y-1.5 font-en text-sm">
                {data.q7.items.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium">{item.before}</span>
                    <span className="font-semibold text-slate-800">
                      (
                      {item.options.map((opt, idx) => (
                        <React.Fragment key={opt}>
                          <span
                            className={
                              showAnswers && opt === item.answer
                                ? 'text-emerald-700 font-bold underline underline-offset-4'
                                : ''
                            }
                          >
                            {opt}
                          </span>
                          {idx < item.options.length - 1 && ' – '}
                        </React.Fragment>
                      ))}
                      )
                    </span>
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
              <div dir="ltr" className="overflow-x-auto">
                <table className="w-full border-collapse border border-slate-600 font-en text-xs">
                  <thead>
                    <tr className="bg-slate-50">
                      {data.q8.fields.map((f) => (
                        <th key={f} className="border border-slate-600 px-2 py-2 font-bold text-center">
                          {f}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      {data.q8.fields.map((f) => (
                        <td key={f} className="border border-slate-600 px-2 py-3 text-center text-slate-400">
                          …………..
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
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
              <div dir="ltr" className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                <DayNightDiagram />
                <div className="space-y-2.5 font-en font-semibold text-sm">
                  {data.q9.letters.map((letter) => (
                    <div key={letter} className="flex items-center gap-2">
                      <span className="w-6">{letter}:</span>
                      {showAnswers ? (
                        <span className="text-emerald-700 font-bold">{data.q9.answers[letter]}</span>
                      ) : (
                        <span className="text-slate-400">…………………………</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Q10 */}
          <div className="grid grid-cols-[44px_1fr]">
            <div className="border-l border-slate-700 flex items-start justify-center pt-3 font-bold font-mono-num">
              {data.q10.number}
            </div>
            <div className="p-3 md:p-4 space-y-3">
              <p className="font-semibold text-slate-900">
                {data.q10.prompt}{' '}
                <span className="font-mono-num text-slate-600">({data.q10.score})</span>
              </p>
              <div dir="ltr" className="space-y-3 font-en text-sm">
                {data.q10.items.map((item) => (
                  <div key={item.num} className="space-y-1">
                    <div className="font-semibold">
                      {item.num}. {item.question}
                    </div>
                    <div className="flex flex-wrap gap-x-8 gap-y-1 pl-4">
                      {item.options.map((opt) => {
                        const optString = `${opt.label}) ${opt.text}`;
                        const isCorrect = showAnswers && optString === item.answer;
                        return (
                          <span
                            key={opt.label}
                            className={
                              isCorrect ? 'text-emerald-700 font-bold flex items-center gap-1' : ''
                            }
                          >
                            {isCorrect && <Check className="w-3.5 h-3.5 shrink-0" />}
                            {optString}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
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
              <div
                dir="ltr"
                className="max-w-md mx-auto border border-slate-600 rounded-full py-1.5 px-6 text-center font-en font-bold text-sm"
              >
                {data.q11.wordBank.join('  –  ')}
              </div>
              <p dir="ltr" className="font-en text-sm leading-7 text-slate-900">
                {data.q11.paragraphParts.map((part, idx) => (
                  <React.Fragment key={idx}>
                    <span>{part}</span>
                    {idx < data.q11.answers.length && (
                      <span
                        className={
                          showAnswers
                            ? 'font-bold text-emerald-700 underline underline-offset-4 px-1'
                            : 'text-slate-500 px-1'
                        }
                      >
                        {showAnswers ? data.q11.answers[idx] : '………………'}
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </p>
              <div dir="ltr" className="flex justify-end pt-3">
                <div className="border border-slate-700 px-6 py-1.5 font-en font-bold text-sm tracking-wide">
                  {data.header.footerGreeting}
                </div>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
};
