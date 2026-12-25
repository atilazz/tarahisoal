import React, { useMemo, useState } from 'react';
import { History, Smartphone, Globe, X } from 'lucide-react';
import { APP_CHANGELOG } from '../data/changelog';

interface ChangelogModalProps {
  open: boolean;
  onClose: () => void;
}

export const ChangelogModal: React.FC<ChangelogModalProps> = ({ open, onClose }) => {
  const [filter, setFilter] = useState<'all' | 'android' | 'web'>('all');

  const entries = useMemo(() => {
    if (filter === 'all') return APP_CHANGELOG;
    return APP_CHANGELOG.filter((e) => e.tags.includes(filter));
  }, [filter]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-l from-[#517BFE] to-[#334FBB] text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">تاریخچه تغییرات سامانه و اپلیکیشن</h2>
              <p className="text-xs text-white/85">Changelog — وب و اندروید کاتلین</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/20 transition cursor-pointer"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-2 px-5 py-3 border-b border-slate-200 bg-slate-50">
          {[
            { id: 'all', label: 'همه نسخه‌ها' },
            { id: 'android', label: 'اندروید (Kotlin)', icon: Smartphone },
            { id: 'web', label: 'نسخه وب و PHP', icon: Globe },
          ].map((btn) => {
            const Icon = btn.icon;
            const active = filter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setFilter(btn.id as 'all' | 'android' | 'web')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[#517BFE] text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5" />}
                {btn.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {entries.map((entry) => (
            <div
              key={entry.version}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold bg-[#EEF2FF] text-[#334FBB]">
                  v{entry.version}
                </span>
                <span className="text-xs text-slate-500">{entry.date}</span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-2">{entry.titleFa}</h3>
              <ul className="space-y-1.5 text-xs text-slate-700 leading-6 list-disc pr-5">
                {entry.itemsFa.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {entry.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase bg-[#D753F8]/10 text-[#9B27B8]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
