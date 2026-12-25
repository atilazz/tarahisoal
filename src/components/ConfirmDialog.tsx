import React, { useEffect } from 'react';
import { Loader2 } from 'lucide-react';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'حذف',
  cancelLabel = 'انصراف',
  variant = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, busy, onCancel]);

  if (!open) return null;

  const isWarning = variant === 'warning';

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[3px] animate-[fadeIn_140ms_ease-out]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div
        className="w-full max-w-[440px] rounded-[24px] bg-white px-6 py-6 sm:px-7 sm:py-7 shadow-[0_24px_60px_-12px_rgba(15,23,42,0.28)] border border-slate-100 text-right animate-[scaleIn_150ms_ease-out]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h3
          id="confirm-dialog-title"
          className={`text-[18px] sm:text-[19px] font-extrabold leading-snug ${
            isWarning ? 'text-amber-600' : 'text-[#e11d48]'
          }`}
        >
          {title}
        </h3>
        <p className="mt-3 text-[13.5px] sm:text-[14px] leading-[1.85] text-slate-600 whitespace-pre-line">
          {description}
        </p>

        <div className="mt-7 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-w-[92px] px-5 py-2.5 rounded-[14px] border border-slate-200 bg-white text-slate-700 text-[13.5px] font-bold hover:bg-slate-50 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`min-w-[112px] px-5 py-2.5 rounded-[14px] text-white text-[13.5px] font-extrabold shadow-sm active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 disabled:opacity-60 ${
              isWarning
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-[#e11d48] hover:bg-[#be123c]'
            }`}
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
