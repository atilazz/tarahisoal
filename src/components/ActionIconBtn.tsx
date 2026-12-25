import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type ActionIconTone = 'primary' | 'sky' | 'emerald' | 'rose' | 'neutral' | 'amber';

interface ActionIconBtnProps {
  tip: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  tone?: ActionIconTone;
  children: React.ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<ActionIconTone, string> = {
  primary:
    'bg-[var(--ui-primary)] hover:bg-[var(--ui-primary-hover)] text-white border-[var(--ui-primary)] shadow-xs',
  sky: 'bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-200',
  emerald: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200',
  rose: 'bg-rose-50 hover:bg-rose-100 text-rose-600 border-rose-200',
  amber: 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200',
  neutral:
    'bg-[var(--ui-surface)] hover:bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] border-[var(--ui-border-strong)]',
};

export const ActionIconBtn: React.FC<ActionIconBtnProps> = ({
  tip,
  onClick,
  disabled,
  tone = 'neutral',
  children,
  className = '',
}) => {
  const btnRef = useRef<HTMLButtonElement>(null);
  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null);

  const showTip = () => {
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setCoords({
      x: rect.left + rect.width / 2,
      y: rect.top - 8,
    });
  };

  const hideTip = () => {
    setCoords(null);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        aria-label={tip}
        onClick={(e) => {
          hideTip();
          onClick?.(e);
        }}
        onMouseEnter={showTip}
        onMouseLeave={hideTip}
        onFocus={showTip}
        onBlur={hideTip}
        className={`w-8 h-8 rounded-[9px] border inline-flex items-center justify-center shrink-0 transition-all duration-150 disabled:opacity-50 cursor-pointer ${TONE_CLASSES[tone]} ${className}`}
      >
        {children}
      </button>
      {coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            style={{
              left: `${coords.x}px`,
              top: `${coords.y}px`,
            }}
            className="fixed z-[300] -translate-x-1/2 -translate-y-full pointer-events-none px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold whitespace-nowrap shadow-lg"
          >
            {tip}
            <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
          </div>,
          document.body
        )}
    </>
  );
};

export const DocxIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.85}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <path d="M14 2v6h6" />
    <path d="M7.5 13l1.4 5 1.6-3.4L12.1 18l1.4-5" />
  </svg>
);

export const PdfIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.85}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <path d="M14 2v6h6" />
    <path d="M9 17v-5h2a1.5 1.5 0 0 1 0 3H9" />
    <path d="M15 12v5" />
  </svg>
);
