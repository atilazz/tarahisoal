import React from 'react';
import {
  ExamHeaderConfig,
  ExamQuestion,
  StudentAnswerSheetConfig,
  resolvePersianFont,
} from '../types/examBuilder';
import { toPersianDigits } from '../utils/mixedTextHelpers';
import {
  OPTICAL_PALETTES,
  analyzeDescriptiveAnswerRows,
  getOpticalBubbleLabels,
  resolveOpticalSubjectBoxes,
} from '../utils/studentAnswerSheetHelpers';
import { SchoolHeaderTable } from './StandardExamSheet';

interface StandardStudentAnswerSheetProps {
  header: ExamHeaderConfig;
  questions: ExamQuestion[];
  config: StudentAnswerSheetConfig;
}

const OpticalGuideBar: React.FC = () => (
  <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 mb-2.5 text-[11px] font-bold text-black">
    <div className="inline-flex items-center gap-1.5">
      <span>غلط:</span>
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 20 20">
          <circle cx="10" cy="10" r="8" fill="#fff" stroke="#111" strokeWidth="1.6" />
          <line x1="5.5" y1="5.5" x2="14.5" y2="14.5" stroke="#111" strokeWidth="1.8" />
          <line x1="14.5" y1="5.5" x2="5.5" y2="14.5" stroke="#111" strokeWidth="1.8" />
        </svg>
        <svg width="16" height="16" viewBox="0 0 20 20">
          <circle cx="10" cy="10" r="8" fill="#fff" stroke="#111" strokeWidth="1.6" />
          <path
            d="M5.5 10.5 L8.8 13.8 L15 6.8"
            fill="none"
            stroke="#111"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <svg width="16" height="16" viewBox="0 0 20 20">
          <circle cx="10" cy="10" r="8" fill="#fff" stroke="#111" strokeWidth="1.6" />
          <circle cx="10" cy="10" r="2.6" fill="#111" />
        </svg>
        <svg width="16" height="16" viewBox="0 0 20 20">
          <circle cx="10" cy="10" r="8" fill="#fff" stroke="#111" strokeWidth="1.6" />
          <path d="M2 10 A8 8 0 0 0 18 10 Z" fill="#111" />
        </svg>
        <svg width="16" height="16" viewBox="0 0 20 20">
          <circle cx="10" cy="10" r="8" fill="#fff" stroke="#111" strokeWidth="1.6" />
          <path d="M10 2 A8 8 0 0 1 10 18 Z" fill="#111" />
        </svg>
      </span>
    </div>

    <div className="inline-flex items-center gap-1.5">
      <span>صحیح:</span>
      <svg width="34" height="22" viewBox="0 0 46 28" aria-hidden="true">
        <rect x="2" y="13" width="18" height="11" rx="5.5" fill="#111" />
        <path
          d="M21 15 L33 3 L38 8 L26 20 L19 22 Z"
          fill="#fff"
          stroke="#111"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M20 21 L24 19.5 L21.5 17 Z" fill="#111" />
      </svg>
    </div>

    <span className="font-semibold text-[10.5px]">
      پاسخ سوالات باید با مداد مشکی نرم و پررنگ در محل مربوطه مطابق نمونه صحیح علامت‌گذاری شود.
    </span>
  </div>
);

/**
 * Renders the printable A4 Student Blank Answer Sheet (پاسخ‌نامه):
 * 1) Descriptive / Official Final Exam style (matching Mehromah / Final exam answer sheet)
 * 2) Full-MCQ Optical Bubble Sheet (matching Konkoor / Regular test bubble sheet in Blue, Red, or Black)
 */
export const StandardStudentAnswerSheet: React.FC<StandardStudentAnswerSheetProps> = ({
  header,
  questions,
  config,
}) => {
  const faFont = resolvePersianFont(header.persianFont);
  const palette = OPTICAL_PALETTES[config.opticalColor];
  const sheetTitle = (config.sheetTitle || 'پاسخ‌برگ امتحانی').trim();

  const renderHeader = () => {
    if (config.headerMode === 'none') return null;

    if (config.headerMode === 'logo_exam') {
      return (
        <div className="mb-3">
          <SchoolHeaderTable
            header={{ ...header, headerTemplate: 'logo_exam' }}
            pageNumberLabel="۱"
            totalPagesLabel="۱"
            sheetTitleOverride={sheetTitle}
          />
        </div>
      );
    }

    if (config.headerMode === 'exam_header') {
      return (
        <div className="mb-3">
          <SchoolHeaderTable
            header={header}
            pageNumberLabel="۱"
            totalPagesLabel="۱"
            sheetTitleOverride={sheetTitle}
          />
        </div>
      );
    }

    // Compact student info header
    const borderColor = config.mode === 'optical_mcq' ? palette.border : '#000000';
    return (
      <div
        className="rounded-md px-3 py-2 mb-3 bg-white"
        style={{ border: `1.5px solid ${borderColor}` }}
      >
        <div
          className="flex items-center justify-between pb-1.5 mb-1.5"
          style={{ borderBottom: `1px solid ${borderColor}` }}
        >
          <span className="text-[14.5px] font-extrabold">{toPersianDigits(sheetTitle)}</span>
          <span className="text-[12.5px] font-bold">
            {toPersianDigits(header.courseName || header.examTitleAndYear || '')}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12px] font-bold">
          <div>نام و نام خانوادگی: ...........................................</div>
          <div>شماره داوطلب / صندلی: ........................</div>
          <div>
            پایه / کلاس / رشته:{' '}
            {toPersianDigits(
              [
                header.gradeLevel ? `پایه ${header.gradeLevel.replace(/^پایه\s*/, '')}` : '',
                header.className ? `کلاس ${header.className.replace(/^کلاس\s*/, '')}` : '',
                header.fieldOfStudy,
              ]
                .filter(Boolean)
                .join(' — ') || '........................'
            )}
          </div>
          <div>
            تاریخ آزمون: <bdi dir="ltr">{toPersianDigits(header.examDate || '..../../..')}</bdi>
          </div>
        </div>
      </div>
    );
  };

  if (config.mode === 'optical_mcq') {
    const boxes = resolveOpticalSubjectBoxes(header, questions, config);
    const bubbleLabels = getOpticalBubbleLabels(config.opticalBubbleStyle);

    return (
      <div
        dir="rtl"
        className="exam-sheet-page relative bg-white text-black mx-auto shadow-md border border-slate-300"
        style={{
          width: '210mm',
          minHeight: '297mm',
          padding: '10mm',
          fontFamily: faFont.cssStack,
          color: '#000',
        }}
      >
        {/* Optional top-right optical registration dot */}
        {config.opticalShowTimingMarks && (
          <div
            className="absolute top-[11mm] left-[3mm] w-[7px] h-[14px] rounded-full"
            style={{ backgroundColor: palette.primary }}
            aria-hidden="true"
          />
        )}

        {renderHeader()}

        {config.opticalShowGuide && <OpticalGuideBar />}

        <div className="flex flex-col items-center gap-4">
          {boxes.map((box) => (
            <div
              key={box.id}
              className="w-full bg-white rounded-[3px] overflow-hidden"
              style={{ border: `1.6px solid ${palette.border}` }}
            >
              {/* Subject Header Bar */}
              <div
                className="text-center py-1 px-3 text-[17px] font-extrabold leading-snug"
                style={{
                  borderBottom: `1.5px solid ${palette.border}`,
                  backgroundColor: palette.headerBg,
                  color: palette.headerText,
                }}
              >
                {toPersianDigits(box.name)}
              </div>

              {/* Multi-Column Optical Bubble Grid */}
              <div
                className="grid"
                style={{
                  gridTemplateColumns: `repeat(${box.columns}, minmax(0, 1fr))`,
                }}
              >
                {box.columnChunks.map((colNums, ci) => (
                  <div
                    key={ci}
                    className="py-2 px-1.5 flex flex-col gap-[5px]"
                    style={{
                      borderLeft:
                        ci < box.columnChunks.length - 1
                          ? `1.2px solid ${palette.border}`
                          : 'none',
                    }}
                  >
                    {colNums.map((qNum) => (
                      <div
                        key={qNum}
                        className="flex items-center justify-between gap-1"
                      >
                        <span className="min-w-[23px] text-left text-[12px] font-extrabold text-black leading-none select-none">
                          {toPersianDigits(qNum)}
                        </span>
                        <div className="inline-flex items-center gap-[3px]">
                          {bubbleLabels.map((lbl) => (
                            <span
                              key={lbl}
                              className="inline-flex items-center justify-center rounded-[7px] font-bold leading-none bg-white select-none"
                              style={{
                                width: config.opticalBubbleStyle === 'letters_fa' ? '21px' : '19px',
                                height: '13px',
                                border: `1.15px solid ${palette.bubbleBorder}`,
                                color: palette.bubbleText,
                                fontSize:
                                  config.opticalBubbleStyle === 'letters_fa' ? '8.5px' : '9.5px',
                              }}
                            >
                              {lbl}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom optical scanner timing marks */}
        {config.opticalShowTimingMarks && (
          <div className="flex items-center justify-between mt-3 px-4" aria-hidden="true">
            <span className="inline-block w-[18px] h-[11px] rounded-[4px] bg-black" />
            <span className="inline-block w-[18px] h-[11px] rounded-[4px] bg-black" />
          </div>
        )}
      </div>
    );
  }

  // Mode 1: Descriptive / Mixed Official Student Answer Sheet (matching Attachments 2 & 3)
  const rows = analyzeDescriptiveAnswerRows(questions);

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
      {renderHeader()}

      <table className="w-full border-collapse border-[1.5px] border-black">
        <colgroup>
          <col style={{ width: '7%' }} />
          <col style={{ width: config.showScores ? '86%' : '93%' }} />
          {config.showScores && <col style={{ width: '7%' }} />}
        </colgroup>
        <thead>
          <tr>
            <th className="border border-black border-b-2 py-1.5 px-1 text-center text-[13.5px] font-extrabold bg-white">
              ردیف
            </th>
            <th className="border border-black border-b-2 py-1.5 px-2 text-center text-[13.5px] font-extrabold bg-white">
              پاسخ‌برگ
            </th>
            {config.showScores && (
              <th className="border border-black border-b-2 py-1.5 px-1 text-center text-[13.5px] font-extrabold bg-white">
                نمره
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={config.showScores ? 3 : 2}
                className="border border-black py-10 text-center text-sm text-slate-500"
              >
                هنوز سوالی در آزمون ثبت نشده است. از تب «سوالات» سوال اضافه کنید یا حالت «پاسخ‌نامه تمام تستی» را انتخاب کنید.
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.question.id}>
                <td className="border border-black text-center align-middle font-extrabold text-[13.5px] py-1">
                  {toPersianDigits(row.num)}
                </td>
                <td className="border border-black align-top px-2.5 py-1.5">
                  {row.kind === 'mcq_inline' ? (
                    <div
                      className="flex items-center justify-between gap-2 py-1"
                      style={{ minHeight: `${row.minHeightPx - 10}px` }}
                    >
                      <span className="text-[12px] text-slate-600">
                        گزینه صحیح را علامت بزنید:
                      </span>
                      <div className="inline-flex items-center gap-2.5">
                        {row.partLabels.map((lbl) => (
                          <span
                            key={lbl}
                            className="inline-flex items-center justify-center w-[28px] h-[21px] rounded-full border-[1.3px] border-black text-[12px] font-bold"
                          >
                            {lbl}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : row.kind === 'dotted_parts' ? (
                    <div
                      className="grid gap-x-4 gap-y-2.5 py-1"
                      style={{
                        gridTemplateColumns: `repeat(${row.dottedCols}, minmax(0, 1fr))`,
                        minHeight: `${row.minHeightPx - 8}px`,
                      }}
                    >
                      {row.partLabels.map((lbl) => (
                        <div
                          key={lbl}
                          className="flex items-baseline gap-1.5 text-[13px] font-bold"
                        >
                          <span className="whitespace-nowrap font-extrabold">{lbl}</span>
                          <span className="flex-1 border-b border-dotted border-slate-500 h-[14px]" />
                        </div>
                      ))}
                    </div>
                  ) : row.kind === 'stacked_parts' ? (
                    <div
                      className="flex flex-col gap-3 py-1"
                      style={{ minHeight: `${row.minHeightPx - 8}px` }}
                    >
                      {row.partLabels.map((lbl) => (
                        <div key={lbl} className="text-[13px] font-extrabold min-h-[22px]">
                          {lbl}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ minHeight: `${row.minHeightPx}px` }} />
                  )}
                </td>
                {config.showScores && (
                  <td className="border border-black text-center align-middle font-bold text-[12.5px] py-1">
                    {toPersianDigits(row.question.score || '')}
                  </td>
                )}
              </tr>
            ))
          )}
          {config.showFooterPageNum && (
            <tr>
              <td
                colSpan={config.showScores ? 3 : 2}
                className="border border-black py-1.5 text-center text-[12px] font-bold"
              >
                صفحه ۱ از ۱
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};
