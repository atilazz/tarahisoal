import React from 'react';
import { ListeningData } from '../data/listeningData';

interface ListeningPaperPreviewProps {
  data: ListeningData;
  includeQ2: boolean;
  renumberSequentially: boolean;
}

export const ListeningPaperPreview: React.FC<ListeningPaperPreviewProps> = ({
  data,
  includeQ2,
  renumberSequentially,
}) => {
  const num1 = '1';
  const num2 = '2';
  const num3 = includeQ2 ? '3' : renumberSequentially ? '2' : '3';
  const num4 = includeQ2 ? '4' : renumberSequentially ? '3' : '4';

  return (
    <article
      aria-label="برگه سوالات Listening"
      className="print-sheet bg-white border border-slate-300 shadow-sm rounded-lg p-6 md:p-8 max-w-[900px] mx-auto"
    >
      <div className="border border-slate-700 divide-y divide-slate-700">
        {/* Title */}
        <div className="py-2.5 text-center font-en font-bold text-xl text-slate-900">
          {data.title}
        </div>

        {/* Q1 */}
        <div className="p-4 md:p-5 space-y-4">
          <p className="font-semibold text-slate-900">
            <span className="font-mono-num">{num1}-</span> {data.q1.prompt}{' '}
            <span className="font-mono-num text-slate-600">({data.q1.score})</span>
          </p>
          <div dir="ltr" className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-en text-sm font-medium pl-2">
            <div className="space-y-2">
              {data.q1.people.map((person) => (
                <div key={person}>{person}</div>
              ))}
            </div>
            <div className="space-y-2">
              {data.q1.traits.map((trait) => (
                <div key={trait}>{trait}</div>
              ))}
            </div>
          </div>
        </div>

        {/* Optional Q2 */}
        {includeQ2 && (
          <div className="p-4 md:p-5 space-y-4">
            <p className="font-semibold text-slate-900 leading-7">
              <span className="font-mono-num">{num2}-</span> {data.q2.prompt}{' '}
              <span className="font-mono-num text-slate-600">({data.q2.score})</span>
            </p>
            <div dir="ltr" className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-en text-sm font-medium pl-2">
              {data.q2.statements.map((stmt) => (
                <div key={stmt}>{stmt}</div>
              ))}
            </div>
          </div>
        )}

        {/* Q3 */}
        <div className="p-4 md:p-5 space-y-4">
          <p className="font-semibold text-slate-900">
            <span className="font-mono-num">{num3}-</span> {data.q3.prompt}{' '}
            <span className="font-mono-num text-slate-600">({data.q3.score})</span>
          </p>
          <div dir="ltr" className="space-y-3 font-en text-sm font-medium pl-2">
            {data.q3.questions.map((q) => (
              <div key={q}>{q}</div>
            ))}
          </div>
        </div>

        {/* Q4 */}
        <div className="p-4 md:p-5 space-y-4">
          <p className="font-semibold text-slate-900">
            <span className="font-mono-num">{num4}-</span> {data.q4.prompt}{' '}
            <span className="font-mono-num text-slate-600">({data.q4.score})</span>
          </p>
          <div dir="ltr" className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-700 font-en text-sm">
              <thead>
                <tr className="bg-slate-50">
                  <th className="border border-slate-700 px-4 py-2.5 text-center font-bold w-1/3">
                    {data.q4.headers[0]}
                  </th>
                  <th className="border border-slate-700 px-4 py-2.5 text-center font-bold w-2/3">
                    {data.q4.headers[1]}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-slate-700 px-4 py-5 text-center text-slate-700">
                    {data.q4.rowValues[0]}
                  </td>
                  <td className="border border-slate-700 px-4 py-5 text-center text-slate-800 font-medium">
                    {data.q4.rowValues[1]}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </article>
  );
};
