import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

export interface CleanTextBlock {
  id: string;
  title: string;
  content: string;
}

interface CleanTextViewProps {
  fullText: string;
  blocks: CleanTextBlock[];
}

export const CleanTextView: React.FC<CleanTextViewProps> = ({ fullText, blocks }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  return (
    <div className="max-w-[960px] mx-auto space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-5 md:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">متن کامل، تمیز و مرتب آزمون</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              آماده کپی مستقیم در ورد، تلگرام، شاد یا ویرایشگر متن
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(fullText, 'full')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-sky-700 text-white hover:bg-sky-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedId === 'full' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copiedId === 'full' ? 'متن کامل کپی شد' : 'کپی متن کامل'}</span>
          </button>
        </div>

        <pre
          dir="rtl"
          className="bg-slate-50 border border-slate-200 rounded-md p-4 text-sm leading-7 text-slate-800 whitespace-pre-wrap font-sans overflow-x-auto"
        >
          {fullText}
        </pre>
      </section>

      <section className="space-y-3">
        <h3 className="text-base font-bold text-slate-900 px-1">کپی بخش به بخش سوالات</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {blocks.map((block) => (
            <div
              key={block.id}
              className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <span className="font-semibold text-sm text-slate-900">{block.title}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(block.content, block.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedId === block.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === block.id ? 'کپی شد' : 'کپی'}</span>
                  </button>
                </div>
                <pre className="text-xs leading-6 text-slate-700 whitespace-pre-wrap font-sans">
                  {block.content}
                </pre>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
