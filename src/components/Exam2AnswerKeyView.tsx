import React from 'react';
import { Exam2Data } from '../data/exam2Data';

interface Exam2AnswerKeyViewProps {
  data: Exam2Data;
}

export const Exam2AnswerKeyView: React.FC<Exam2AnswerKeyViewProps> = ({ data }) => {
  const rows = [
    {
      num: data.q1.number,
      title: 'انتخاب کلمه مناسب فلش کارت‌ها',
      score: data.q1.score,
      answer: data.q1.cards.map((c) => `${c.id}) ${c.answer}`).join('  |  '),
    },
    {
      num: data.q2.number,
      title: 'صفات شخصیتی مثبت و منفی',
      score: data.q2.score,
      answer: data.q2.answers,
    },
    {
      num: data.q3.number,
      title: 'پاسخ به سوالات تصویری',
      score: data.q3.score,
      answer: data.q3.items.map((i) => `${i.num}) ${i.answer}`).join('  |  '),
    },
    {
      num: data.q4.number,
      title: 'کلمه ناهماهنگ',
      score: data.q4.score,
      answer: data.q4.items.map((item) => `${item.letter}) ${item.answer}`).join('  |  '),
    },
    {
      num: data.q5.number,
      title: 'انتخاب گزینه صحیح',
      score: data.q5.score,
      answer: data.q5.items.map((item) => `${item.letter}) ${item.answer}`).join('  |  '),
    },
    {
      num: data.q6.number,
      title: 'تکمیل جملات با لغات داده‌شده',
      score: data.q6.score,
      answer: data.q6.items.map((item) => `${item.num}) ${item.answer}`).join('  |  '),
    },
    {
      num: data.q7.number,
      title: 'متضاد لغات',
      score: data.q7.score,
      answer: data.q7.items.map((item) => `${item.num}) ${item.answer}`).join('  |  '),
    },
    {
      num: data.q8.number,
      title: 'تست‌های گرامری و واژگان',
      score: data.q8.score,
      answer: data.q8.items.map((item) => `${item.num}) ${item.answer}`).join('  |  '),
    },
    {
      num: data.q9.number,
      title: 'مرتب‌سازی جملات',
      score: data.q9.score,
      answer: data.q9.items.map((item) => `${item.num}) ${item.answer}`).join('  |  '),
    },
    {
      num: data.q10.number,
      title: 'رابطه مالکیت',
      score: data.q10.score,
      answer: data.q10.items.map((item) => `${item.num}) ${item.answer}`).join('  |  '),
    },
    {
      num: data.q11.number,
      title: 'آهنگ جملات (افتان و خیزان)',
      score: data.q11.score,
      answer: data.q11.answers,
      isPersian: true,
    },
    {
      num: data.q12.number,
      title: 'درک مطلب (Yilmaz)',
      score: data.q12.score,
      answer: [
        ...data.q12.tfItems.map((i) => `${i.num}) ${i.answer}`),
        ...data.q12.qaItems.map((i) => `${i.num}) ${i.answer}`),
      ].join('  |  '),
    },
  ];

  return (
    <section className="max-w-[900px] mx-auto bg-white border border-slate-200 rounded-lg p-6 md:p-8 space-y-5">
      <div className="border-b border-slate-200 pb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold text-slate-900">پاسخ‌نامه پیشنهادی آزمون زبان انگلیسی پایه نهم</h2>
        <span className="text-sm text-slate-500 font-mono-num">جمع بارم: ۲۰ نمره</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-slate-200 text-sm">
          <thead>
            <tr className="bg-slate-50 text-slate-700">
              <th className="border border-slate-200 px-3 py-2.5 text-center w-14">ردیف</th>
              <th className="border border-slate-200 px-3 py-2.5 text-right w-56">موضوع سوال</th>
              <th className="border border-slate-200 px-3 py-2.5 text-center w-20">بارم</th>
              <th className="border border-slate-200 px-3 py-2.5 text-right">پاسخ صحیح</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.num} className="hover:bg-slate-50/70">
                <td className="border border-slate-200 px-3 py-2.5 text-center font-bold font-mono-num">
                  {row.num}
                </td>
                <td className="border border-slate-200 px-3 py-2.5 font-medium text-slate-800">
                  {row.title}
                </td>
                <td className="border border-slate-200 px-3 py-2.5 text-center font-mono-num text-slate-600">
                  {row.score}
                </td>
                <td
                  dir={row.isPersian ? 'rtl' : 'ltr'}
                  className={`border border-slate-200 px-3 py-2.5 font-semibold text-emerald-800 ${
                    row.isPersian ? 'text-right' : 'text-left font-en'
                  }`}
                >
                  {row.answer}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
