import React from 'react';
import {
  AnswerKeyConfig,
  ExamHeaderConfig,
  ExamQuestion,
  resolveEnglishFont,
  resolvePersianFont,
} from '../types/examBuilder';
import {
  computeTotalScore,
  isPrimarilyEnglish,
  splitMixedSegments,
  toPersianDigits,
} from '../utils/mixedTextHelpers';
import {
  getOptionLetter,
  getOptionLetters,
  getQuestionSnippet,
  resolveEffectiveAnswerKind,
} from '../utils/answerKeyHelpers';
import { SchoolHeaderTable } from './StandardExamSheet';

interface StandardAnswerKeySheetProps {
  header: ExamHeaderConfig;
  questions: ExamQuestion[];
  config: AnswerKeyConfig;
  viewMode: 'print' | 'mobile';
  onSelectQuestion?: (id: string) => void;
}

function MixedInline({
  text,
  enFontStack,
}: {
  text: string;
  enFontStack: string;
}) {
  if (!text) return null;
  if (isPrimarilyEnglish(text)) {
    return (
      <bdi dir="ltr" style={{ fontFamily: enFontStack, fontSize: '0.94em' }}>
        {text}
      </bdi>
    );
  }
  const segs = splitMixedSegments(text);
  return (
    <>
      {segs.map((seg, i) =>
        seg.isEnglish ? (
          <bdi
            key={i}
            dir="ltr"
            style={{
              fontFamily: enFontStack,
              fontWeight: 700,
              fontSize: '0.93em',
              paddingInline: '2px',
            }}
          >
            {seg.text}
          </bdi>
        ) : (
          <span key={i}>{toPersianDigits(seg.text)}</span>
        )
      )}
    </>
  );
}

/**
 * Renders the Exam Answer Key in either:
 * - 'mobile': clean, spacious, high-contrast mobile-first reading layout
 * - 'print': crisp A4 printable answer key sheet (with or without exam header)
 */
export const StandardAnswerKeySheet: React.FC<StandardAnswerKeySheetProps> = ({
  header,
  questions,
  config,
  viewMode,
  onSelectQuestion,
}) => {
  const faFont = resolvePersianFont(header.persianFont);
  const enFont = resolveEnglishFont(header.englishFont);
  const totalScore = computeTotalScore(questions);

  const indexed = questions.map((q, idx) => ({
    num: idx + 1,
    q,
    kind: resolveEffectiveAnswerKind(q),
  }));

  const mcqs = indexed.filter((item) => item.kind === 'mcq');
  const others = indexed.filter((item) => item.kind !== 'mcq');
  const titleText = config.title.trim() || 'کلید سوالات آزمون';

  if (viewMode === 'mobile') {
    return (
      <div
        dir="rtl"
        className="max-w-[540px] mx-auto bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden text-slate-900"
        style={{ fontFamily: "'Vazirmatn', 'Vazir', Tahoma, sans-serif" }}
      >
        {/* Mobile Header */}
        <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50/80 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-slate-900">{titleText}</h2>
            <span className="text-xs font-semibold text-slate-600 font-mono-num">
              {toPersianDigits(questions.length)} سوال · {totalScore} نمره
            </span>
          </div>
          {config.includeHeader && (
            <div className="space-y-1">
              {(config.headerStyle ?? 'full') === 'full' && (
                <div className="text-[11px] text-slate-600 leading-5">
                  {[header.provinceOffice, header.districtOffice, header.schoolAndShift, header.examTitleAndYear]
                    .filter(Boolean)
                    .map((line) => toPersianDigits(line))
                    .join(' · ')}
                </div>
              )}
              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {header.courseName && <span className="font-semibold text-slate-800">{toPersianDigits(header.courseName)}</span>}
                {header.teacherName && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>دبیر: {toPersianDigits(header.teacherName)}</span>
                  </>
                )}
                {header.examDate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <bdi dir="ltr">{toPersianDigits(header.examDate)}</bdi>
                  </>
                )}
                {(config.headerStyle ?? 'full') === 'full' && header.duration && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>مدت: {toPersianDigits(header.duration)}</span>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 space-y-5">
          {questions.length === 0 ? (
            <div className="text-center text-sm text-slate-500 py-8">
              هنوز سوالی در این آزمون ثبت نشده است.
            </div>
          ) : (
            <>
              {/* Grouped MCQ Quick Key for Mobile */}
              {config.groupByType && mcqs.length > 0 && (
                <section className="space-y-2.5">
                  <h3 className="text-xs font-bold text-slate-700 pb-1 border-b border-slate-200">
                    کلید سوالات تستی ({toPersianDigits(mcqs.length)} سوال)
                  </h3>
                  {config.mcqStyle === 'list' ? (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                      {mcqs.map(({ num, q }) => {
                        const idx = q.answer?.correctOption;
                        const hasOpt = typeof idx === 'number' && idx >= 0 && idx <= 3;
                        const letter = hasOpt ? getOptionLetter(q.optionStyle, idx) : '—';
                        const optText = hasOpt ? (q.options[idx] || '').trim() : '';
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => onSelectQuestion?.(q.id)}
                            className="w-full text-right px-3 py-2.5 hover:bg-slate-50 transition-colors flex items-start gap-2.5 cursor-pointer"
                          >
                            <span className="w-7 h-7 rounded-md bg-slate-100 text-slate-800 text-xs font-extrabold inline-flex items-center justify-center shrink-0 font-mono-num">
                              {toPersianDigits(num)}
                            </span>
                            <span
                              className={`min-w-[2.2rem] h-7 px-2 rounded-md text-xs font-extrabold inline-flex items-center justify-center shrink-0 ${
                                hasOpt
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              {letter}
                            </span>
                            <div className="flex-1 min-w-0 text-sm leading-6 text-slate-800">
                              {optText ? (
                                <MixedInline text={optText} enFontStack={enFont.cssStack} />
                              ) : (
                                <span className="text-slate-400 text-xs">تعیین نشده</span>
                              )}
                              {q.answer?.answerNote?.trim() && (
                                <div className="text-xs text-slate-500 mt-0.5">
                                  {q.answer.answerNote.trim()}
                                </div>
                              )}
                            </div>
                            {config.showScores && q.score && (
                              <span className="text-[11px] font-semibold text-slate-500 font-mono-num shrink-0 pt-1">
                                {toPersianDigits(q.score)} نمره
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {mcqs.map(({ num, q }) => {
                        const idx = q.answer?.correctOption;
                        const hasOpt = typeof idx === 'number' && idx >= 0 && idx <= 3;
                        const letter = hasOpt ? getOptionLetter(q.optionStyle, idx) : '—';
                        const optText =
                          hasOpt && config.showMcqOptionText ? (q.options[idx] || '').trim() : '';
                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => onSelectQuestion?.(q.id)}
                            className="text-right border border-slate-200 rounded-lg px-2.5 py-2 bg-slate-50/50 hover:border-sky-500 transition-colors flex items-center justify-between gap-1.5 min-h-[44px] cursor-pointer"
                          >
                            <div className="flex flex-col min-w-0">
                              <span className="text-xs font-bold text-slate-600 font-mono-num">
                                سوال {toPersianDigits(num)}
                              </span>
                              {config.showScores && q.score && (
                                <span className="text-[10px] font-semibold text-slate-500 font-mono-num">
                                  {toPersianDigits(q.score)} نمره
                                </span>
                              )}
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded text-sm font-extrabold shrink-0 ${
                                hasOpt
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-200 text-slate-500'
                              }`}
                            >
                              {letter}
                            </span>
                            {optText && (
                              <span className="text-xs text-slate-700 truncate max-w-[82px]">
                                <MixedInline text={optText} enFontStack={enFont.cssStack} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* Descriptive / Blanks (or All Sequential) */}
              {(config.groupByType ? others : indexed).length > 0 && (
                <section className="space-y-2.5">
                  {config.groupByType && (
                    <h3 className="text-xs font-bold text-slate-700 pb-1 border-b border-slate-200">
                      پاسخ سوالات جای خالی و تشریحی ({toPersianDigits(others.length)} سوال)
                    </h3>
                  )}
                  <div className="space-y-2.5">
                    {(config.groupByType ? others : indexed).map(({ num, q, kind }) => {
                      const idx = q.answer?.correctOption;
                      const hasOpt = typeof idx === 'number' && idx >= 0 && idx <= 3;
                      const blanks = (q.answer?.blankAnswers ?? []).map((b) => b.trim());
                      const descText = (q.answer?.answerText ?? '').trim();

                      return (
                        <div
                          key={q.id}
                          onClick={() => onSelectQuestion?.(q.id)}
                          className="border border-slate-200 rounded-lg p-3 space-y-1.5 bg-white hover:border-sky-400 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                              <span className="font-extrabold text-sm text-slate-900 font-mono-num">
                                سوال {toPersianDigits(num)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {kind === 'mcq'
                                  ? 'تستی'
                                  : kind === 'blanks'
                                    ? 'جای خالی'
                                    : 'تشریحی'}
                              </span>
                            </div>
                            {config.showScores && q.score && (
                              <span className="text-xs font-semibold text-slate-600 font-mono-num">
                                {toPersianDigits(q.score)} نمره
                              </span>
                            )}
                          </div>

                          {config.showQuestionSnippet && (
                            <p className="text-xs text-slate-500 leading-5">
                              {toPersianDigits(getQuestionSnippet(q, 90))}
                            </p>
                          )}

                          {kind === 'mcq' ? (
                            <div className="flex items-center gap-2 pt-0.5 text-sm">
                              <span
                                className={`px-2.5 py-0.5 rounded font-extrabold ${
                                  hasOpt
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-200 text-slate-500'
                                }`}
                              >
                                گزینه {hasOpt ? getOptionLetter(q.optionStyle, idx) : '—'}
                              </span>
                              {hasOpt && config.showMcqOptionText && q.options[idx]?.trim() && (
                                <span className="text-slate-800 font-medium">
                                  <MixedInline text={q.options[idx].trim()} enFontStack={enFont.cssStack} />
                                </span>
                              )}
                            </div>
                          ) : kind === 'blanks' ? (
                            blanks.filter(Boolean).length === 0 ? (
                              <div className="text-xs text-slate-400">پاسخ جای خالی ثبت نشده</div>
                            ) : (
                              <div className="space-y-1 pt-0.5">
                                {blanks.map((val, bi) => (
                                  <div
                                    key={bi}
                                    className="flex items-baseline gap-2 text-sm leading-6 text-slate-900"
                                  >
                                    <span className="text-xs font-bold text-sky-800 shrink-0 font-mono-num">
                                      جای خالی {toPersianDigits(bi + 1)}:
                                    </span>
                                    <span className="font-semibold">
                                      {val ? (
                                        <MixedInline text={val} enFontStack={enFont.cssStack} />
                                      ) : (
                                        <span className="text-slate-400">—</span>
                                      )}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )
                          ) : descText ? (
                            <div className="text-sm leading-7 text-slate-900 whitespace-pre-line">
                              <MixedInline text={descText} enFontStack={enFont.cssStack} />
                            </div>
                          ) : (
                            <div className="text-xs text-slate-400">پاسخ تشریحی ثبت نشده</div>
                          )}

                          {q.answer?.answerNote?.trim() && (
                            <div className="text-xs text-slate-600 pt-1 border-t border-slate-100">
                              نکته: <MixedInline text={q.answer.answerNote.trim()} enFontStack={enFont.cssStack} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  // Printable A4 Answer Key Sheet
  const padClass = config.compactMode ? 'py-1 px-2' : 'py-2 px-2.5';
  const bodyFontSize = config.compactMode ? '11pt' : '12pt';

  const renderPrintMcqGrid = () => {
    if (mcqs.length === 0) return null;
    if (config.mcqStyle === 'list') {
      return (
        <div className="mb-3">
          <div className="text-[11.5pt] font-extrabold mb-1.5 border-b border-slate-300 pb-0.5">
            کلید سوالات تستی
          </div>
          <table className="w-full border-collapse border border-black" style={{ fontSize: bodyFontSize }}>
            <thead>
              <tr className="bg-slate-100">
                <th className={`border border-black w-11 text-center font-extrabold ${padClass}`}>ردیف</th>
                <th className={`border border-black w-14 text-center font-extrabold ${padClass}`}>گزینه</th>
                <th className={`border border-black text-right font-extrabold ${padClass}`}>متن پاسخ صحیح</th>
                {config.showScores && (
                  <th className={`border border-black w-12 text-center font-extrabold ${padClass}`}>بارم</th>
                )}
              </tr>
            </thead>
            <tbody>
              {mcqs.map(({ num, q }) => {
                const idx = q.answer?.correctOption;
                const hasOpt = typeof idx === 'number' && idx >= 0 && idx <= 3;
                const letter = hasOpt ? getOptionLetter(q.optionStyle, idx) : '—';
                const optText = hasOpt ? (q.options[idx] || '').trim() : '';
                return (
                  <tr
                    key={q.id}
                    onClick={() => onSelectQuestion?.(q.id)}
                    className="hover:bg-sky-50/40 cursor-pointer"
                  >
                    <td className={`border border-black text-center font-bold ${padClass}`}>
                      {toPersianDigits(num)}
                    </td>
                    <td className={`border border-black text-center font-extrabold bg-slate-50 ${padClass}`}>
                      {letter}
                    </td>
                    <td className={`border border-black text-right ${padClass}`}>
                      {optText ? (
                        <MixedInline text={optText} enFontStack={enFont.cssStack} />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                      {q.answer?.answerNote?.trim() && (
                        <div className="text-[9.5pt] text-slate-600 mt-0.5">
                          توضیح: <MixedInline text={q.answer.answerNote.trim()} enFontStack={enFont.cssStack} />
                        </div>
                      )}
                    </td>
                    {config.showScores && (
                      <td className={`border border-black text-center font-bold ${padClass}`}>
                        {toPersianDigits(q.score || '—')}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    }

    const cols = config.mcqStyle === 'bubble' ? Math.min(config.mcqColumns, 3) : config.mcqColumns;
    const rows: (typeof mcqs)[] = [];
    for (let i = 0; i < mcqs.length; i += cols) {
      rows.push(mcqs.slice(i, i + cols));
    }

    return (
      <div className="mb-3">
        <div className="text-[11.5pt] font-extrabold mb-1.5 border-b border-slate-300 pb-0.5">
          {config.mcqStyle === 'bubble' ? 'پاسخبرگ کلیدی سوالات تستی' : 'کلید سوالات تستی'}
        </div>
        <table className="w-full border-collapse border border-black" style={{ fontSize: bodyFontSize }}>
          <tbody>
            {rows.map((chunk, ri) => (
              <tr key={ri}>
                {chunk.map(({ num, q }) => {
                  const idx = q.answer?.correctOption;
                  const hasOpt = typeof idx === 'number' && idx >= 0 && idx <= 3;

                  if (config.mcqStyle === 'bubble') {
                    const letters = getOptionLetters(q.optionStyle);
                    return (
                      <td
                        key={q.id}
                        onClick={() => onSelectQuestion?.(q.id)}
                        className="border border-black py-1 px-1.5 hover:bg-sky-50/40 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-extrabold min-w-[20px] text-center">
                            {toPersianDigits(num)}
                          </span>
                          <div className="inline-flex items-center gap-1 mx-auto">
                            {letters.map((ltr, bi) => {
                              const active = hasOpt && idx === bi;
                              return (
                                <span
                                  key={ltr}
                                  className={`inline-flex items-center justify-center w-[21px] h-[21px] rounded-full border text-[9.5pt] font-bold leading-none ${
                                    active
                                      ? 'bg-black text-white border-black'
                                      : 'bg-white text-slate-700 border-slate-500'
                                  }`}
                                >
                                  {ltr}
                                </span>
                              );
                            })}
                          </div>
                          {config.showScores && q.score && (
                            <span className="text-[8.5pt] font-bold text-slate-700 border-r border-slate-300 pr-1 whitespace-nowrap shrink-0">
                              {toPersianDigits(q.score)} ن
                            </span>
                          )}
                        </div>
                      </td>
                    );
                  }

                  const letter = hasOpt ? getOptionLetter(q.optionStyle, idx) : '—';
                  const optText =
                    hasOpt && config.showMcqOptionText ? (q.options[idx] || '').trim() : '';

                  return (
                    <td
                      key={q.id}
                      onClick={() => onSelectQuestion?.(q.id)}
                      className="border border-black py-1 px-2 hover:bg-sky-50/40 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-extrabold min-w-[22px] text-center border-l border-slate-400 pl-1.5 shrink-0">
                          {toPersianDigits(num)}
                        </span>
                        <span className="font-extrabold text-[11.5pt] shrink-0">{letter}</span>
                        {optText && (
                          <span className="text-[9.5pt] text-slate-700 truncate">
                            <MixedInline text={optText} enFontStack={enFont.cssStack} />
                          </span>
                        )}
                        {config.showScores && q.score && (
                          <span className="text-[8.5pt] font-bold text-slate-700 mr-auto border-r border-slate-300 pr-1.5 whitespace-nowrap shrink-0">
                            {toPersianDigits(q.score)} ن
                          </span>
                        )}
                      </div>
                    </td>
                  );
                })}
                {Array.from({ length: cols - chunk.length }).map((_, pi) => (
                  <td key={`pad-${pi}`} className="border border-black" />
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        {mcqs.some((m) => m.q.answer?.answerNote?.trim()) && (
          <div className="mt-1.5 space-y-0.5 text-[10pt] text-slate-700">
            <div className="font-bold text-black">نکات تستی:</div>
            {mcqs
              .filter((m) => m.q.answer?.answerNote?.trim())
              .map(({ num, q }) => (
                <div key={q.id}>
                  • <strong>سوال {toPersianDigits(num)}:</strong>{' '}
                  <MixedInline text={q.answer?.answerNote?.trim() || ''} enFontStack={enFont.cssStack} />
                </div>
              ))}
          </div>
        )}
      </div>
    );
  };

  const renderPrintRowsTable = (items: typeof indexed, heading?: string) => {
    if (items.length === 0) return null;
    return (
      <div>
        {heading && (
          <div className="text-[11.5pt] font-extrabold mb-1.5 border-b border-slate-300 pb-0.5">
            {heading}
          </div>
        )}
        <table className="w-full border-collapse border border-black" style={{ fontSize: bodyFontSize }}>
          <thead>
            <tr className="bg-slate-100">
              <th className={`border border-black w-11 text-center font-extrabold ${padClass}`}>ردیف</th>
              <th className={`border border-black text-right font-extrabold ${padClass}`}>پاسخ صحیح</th>
              {config.showScores && (
                <th className={`border border-black w-12 text-center font-extrabold ${padClass}`}>بارم</th>
              )}
            </tr>
          </thead>
          <tbody>
            {items.map(({ num, q, kind }) => {
              const idx = q.answer?.correctOption;
              const hasOpt = typeof idx === 'number' && idx >= 0 && idx <= 3;
              const blanks = (q.answer?.blankAnswers ?? []).map((b) => b.trim());
              const descText = (q.answer?.answerText ?? '').trim();

              return (
                <tr
                  key={q.id}
                  onClick={() => onSelectQuestion?.(q.id)}
                  className="hover:bg-sky-50/40 cursor-pointer"
                >
                  <td className={`border border-black text-center font-extrabold align-middle ${padClass}`}>
                    {toPersianDigits(num)}
                  </td>
                  <td className={`border border-black text-right align-middle ${padClass}`}>
                    {config.showQuestionSnippet && (
                      <div className="text-[9.5pt] text-slate-600 mb-0.5">
                        {toPersianDigits(getQuestionSnippet(q, 85))}
                      </div>
                    )}

                    {kind === 'mcq' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-block border border-black px-2 rounded font-extrabold">
                          گزینه {hasOpt ? getOptionLetter(q.optionStyle, idx) : '—'}
                        </span>
                        {hasOpt && config.showMcqOptionText && q.options[idx]?.trim() && (
                          <span>
                            <MixedInline text={q.options[idx].trim()} enFontStack={enFont.cssStack} />
                          </span>
                        )}
                      </div>
                    ) : kind === 'blanks' ? (
                      blanks.filter(Boolean).length === 0 ? (
                        <span className="text-slate-400 text-[10pt]">پاسخ جای خالی ثبت نشده</span>
                      ) : blanks.length === 1 ? (
                        <span className="font-bold">
                          <MixedInline text={blanks[0]} enFontStack={enFont.cssStack} />
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                          {blanks.map((val, bi) => (
                            <span key={bi} className="inline-flex items-baseline gap-1">
                              <strong className="text-[10.5pt]">
                                جای خالی {toPersianDigits(bi + 1)}:
                              </strong>
                              <span>
                                {val ? (
                                  <MixedInline text={val} enFontStack={enFont.cssStack} />
                                ) : (
                                  '—'
                                )}
                              </span>
                            </span>
                          ))}
                        </div>
                      )
                    ) : descText ? (
                      <div className="whitespace-pre-line leading-6">
                        <MixedInline text={descText} enFontStack={enFont.cssStack} />
                      </div>
                    ) : (
                      <span className="text-slate-400 text-[10pt]">پاسخ تشریحی ثبت نشده</span>
                    )}

                    {q.answer?.answerNote?.trim() && (
                      <div className="text-[9.5pt] text-slate-600 mt-0.5">
                        نکته: <MixedInline text={q.answer.answerNote.trim()} enFontStack={enFont.cssStack} />
                      </div>
                    )}
                  </td>
                  {config.showScores && (
                    <td className={`border border-black text-center font-bold align-middle ${padClass}`}>
                      {toPersianDigits(q.score || '—')}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div
      dir="rtl"
      className="exam-sheet-page bg-white text-black mx-auto shadow-md border border-slate-300"
      style={{
        width: '210mm',
        minHeight: '297mm',
        padding: '10mm',
        fontFamily: faFont.cssStack,
        color: '#000',
      }}
    >
      {/* Header: Full Official Exam Header, Compact Header, or Minimal Title Bar */}
      {config.includeHeader ? (
        (config.headerStyle ?? 'full') === 'full' ? (
          <div className="mb-3">
            <SchoolHeaderTable
              header={header}
              pageNumberLabel="۱"
              totalPagesLabel="۱"
              sheetTitleOverride={titleText}
            />
            <div className="flex items-center justify-between border border-t-0 border-black bg-slate-100 px-3 py-1.5">
              <div className="text-[13pt] font-extrabold">{toPersianDigits(titleText)}</div>
              <div className="text-[10pt] font-bold text-slate-700">
                {toPersianDigits(questions.length)} سوال · جمع بارم: {totalScore}
              </div>
            </div>
          </div>
        ) : (
          <div className="border-[1.5px] border-black px-3 py-2 mb-3">
            <div className="flex items-center justify-between gap-4 border-b border-black pb-1.5 mb-1.5">
              <div className="text-[10.5pt] leading-5">
                {header.provinceOffice && <div>{toPersianDigits(header.provinceOffice)}</div>}
                {header.schoolAndShift && (
                  <div className="font-bold">{toPersianDigits(header.schoolAndShift)}</div>
                )}
              </div>
              <div className="text-left">
                <div className="text-[14pt] font-extrabold">{toPersianDigits(titleText)}</div>
                {header.examTitleAndYear && (
                  <div className="text-[10pt] text-slate-700">
                    {toPersianDigits(header.examTitleAndYear)}
                  </div>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-0.5 text-[10.5pt]">
              <div>
                <strong>نام درس: </strong>
                <MixedInline text={header.courseName || '—'} enFontStack={enFont.cssStack} />
              </div>
              <div>
                <strong>تاریخ آزمون: </strong>
                <bdi dir="ltr">{toPersianDigits(header.examDate || '—')}</bdi>
              </div>
              <div>
                <strong>دبیر: </strong>
                <span>{toPersianDigits(header.teacherName || '—')}</span>
              </div>
              <div>
                <strong>تعداد سوال / بارم کل: </strong>
                <span>
                  {toPersianDigits(questions.length)} سوال ({totalScore} نمره)
                </span>
              </div>
            </div>
          </div>
        )
      ) : (
        <div className="flex items-center justify-between border-b-[1.5px] border-black pb-1.5 mb-2.5">
          <div className="text-[13pt] font-extrabold">
            {toPersianDigits(titleText)}
            {header.courseName ? ` — ${toPersianDigits(header.courseName)}` : ''}
          </div>
          <div className="text-[10pt] text-slate-700">
            {toPersianDigits(questions.length)} سوال · جمع بارم: {totalScore}
          </div>
        </div>
      )}

      {questions.length === 0 ? (
        <div className="text-center text-slate-500 py-16 text-sm">
          هنوز سوالی در این آزمون ثبت نشده است.
        </div>
      ) : config.groupByType ? (
        <>
          {renderPrintMcqGrid()}
          {renderPrintRowsTable(others, 'پاسخ سوالات جای خالی و تشریحی')}
        </>
      ) : (
        renderPrintRowsTable(indexed)
      )}
    </div>
  );
};
