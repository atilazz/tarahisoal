import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Palette } from 'lucide-react';
import { UI_THEMES, UiThemeId } from '../types/examThemes';

interface ThemeSwitcherProps {
  themeId: UiThemeId;
  onChangeTheme: (id: UiThemeId) => void;
  variant?: 'default' | 'onDark';
}

const SWATCH_CLASSES: Record<UiThemeId, [string, string, string]> = {
  'aurora-lilac': ['bg-[#231F30]', 'bg-[#A792F5]', 'bg-[#E88B53]'],
  'aurora-dusk': ['bg-[#1C1929]', 'bg-[#B3A1F8]', 'bg-[#F0A170]'],
  'tax-finance': ['bg-[#1B2F6B]', 'bg-[#2A78D6]', 'bg-[#F5F7FA]'],
  classic: ['bg-[#0369A1]', 'bg-[#F8FAFC]', 'bg-[#0F172A]'],
  flip7: ['bg-[#2BA8A2]', 'bg-[#FFD23F]', 'bg-[#EF6C4A]'],
  'red-broadcast': ['bg-[#FF0000]', 'bg-[#065FD4]', 'bg-[#0F0F0F]'],
  'verdana-health': ['bg-[#0F172A]', 'bg-[#059669]', 'bg-[#64748B]'],
  'persian-indigo': ['bg-[#4338CA]', 'bg-[#D97706]', 'bg-[#EEF2FF]'],
  'midnight-slate': ['bg-[#0B1120]', 'bg-[#38BDF8]', 'bg-[#1E293B]'],
};

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  themeId,
  onChangeTheme,
  variant = 'default',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const activeTheme = UI_THEMES.find((t) => t.id === themeId) ?? UI_THEMES[0];
  const activeSwatches = SWATCH_CLASSES[activeTheme.id];
  const isOnDark = variant === 'onDark';

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title="تغییر پوسته رنگی محیط کار"
        className={`inline-flex items-center gap-1.5 md:gap-2 px-2.5 md:px-3 py-2 text-xs font-semibold rounded-lg border transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
          isOnDark
            ? 'border-white/25 bg-white/12 text-white hover:bg-white/20 backdrop-blur-xs'
            : 'border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)]'
        }`}
      >
        <Palette
          className={`w-3.5 h-3.5 shrink-0 ${
            isOnDark ? 'text-white/90' : 'text-[var(--ui-primary)]'
          }`}
        />
        <span className={isOnDark ? 'inline' : 'hidden md:inline'}>پوسته</span>
        <span className="inline-flex items-center gap-0.5 shrink-0" aria-hidden="true">
          {activeSwatches.map((cls, i) => (
            <span
              key={i}
              className={`w-2.5 h-2.5 rounded-full border ${
                isOnDark ? 'border-white/40' : 'border-black/20'
              } ${cls}`}
            />
          ))}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 opacity-70 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          } ${isOnDark ? 'inline-block' : 'hidden md:inline-block'}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="انتخاب تم رنگی"
          className="animate-dropdown-pop absolute left-0 mt-2 w-72 max-w-[calc(100vw-24px)] rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] shadow-xl p-2 z-[65] space-y-1"
        >
          <div className="px-2.5 py-1.5 text-[11px] font-bold text-[var(--ui-text-muted)] border-b border-[var(--ui-border)] mb-1">
            انتخاب تم رنگی محیط برنامه
          </div>
          {UI_THEMES.map((theme) => {
            const isSelected = theme.id === activeTheme.id;
            const swatches = SWATCH_CLASSES[theme.id];
            return (
              <button
                key={theme.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChangeTheme(theme.id);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-right transition-colors cursor-pointer border ${
                  isSelected
                    ? 'bg-[var(--ui-surface-muted)] border-[var(--ui-primary)]'
                    : 'bg-transparent border-transparent hover:bg-[var(--ui-surface-muted)]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex items-center -space-x-1 space-x-reverse shrink-0">
                    {swatches.map((cls, i) => (
                      <span
                        key={i}
                        className={`w-4 h-4 rounded-full border border-black/20 shadow-xs ${cls}`}
                      />
                    ))}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold leading-snug truncate text-[var(--ui-text)]">
                      {theme.nameFa}
                    </div>
                    <div className="text-[10.5px] leading-snug truncate text-[var(--ui-text-muted)]">
                      {theme.subtitleFa}
                    </div>
                  </div>
                </div>
                {isSelected && (
                  <Check className="w-4 h-4 shrink-0 text-[var(--ui-primary)]" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
