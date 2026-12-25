import React, { useEffect, useState } from 'react';
import { toPersianDigits } from '../utils/mixedTextHelpers';

interface LatticeLoaderProps {
  label?: string;
  showTimer?: boolean;
  className?: string;
}

/**
 * Ultra-lightweight CSS lattice wave loader (inspired by React Bits Lattice Loader).
 * Uses only GPU-composited transform & opacity keyframes with a gentle Persian timer.
 */
const LATTICE_DELAYS_MS = [
  0, 90, 180,
  270, 360, 270,
  180, 90, 0,
];

export const LatticeLoader: React.FC<LatticeLoaderProps> = ({
  label = 'در حال بارگذاری تصاویر...',
  showTimer = true,
  className = '',
}) => {
  const [elapsedTenths, setElapsedTenths] = useState(0);

  useEffect(() => {
    if (!showTimer) return;
    const started = performance.now();
    const timer = window.setInterval(() => {
      const tenths = Math.floor((performance.now() - started) / 100);
      setElapsedTenths(tenths);
    }, 100);
    return () => window.clearInterval(timer);
  }, [showTimer]);

  const secs = Math.floor(elapsedTenths / 10);
  const tenths = elapsedTenths % 10;
  const formattedTime = `${toPersianDigits(secs)}.${toPersianDigits(tenths)} ثانیه`;

  return (
    <div
      className={`ll-wrap inline-flex flex-col items-center justify-center gap-3 select-none ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="ll-row inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl border border-slate-200/90 bg-white/95 shadow-xs">
        <div className="ll-grid" aria-hidden="true">
          {LATTICE_DELAYS_MS.map((delayMs, idx) => (
            <span
              key={idx}
              className="ll-cell"
              style={{ animationDelay: `${delayMs}ms` }}
            />
          ))}
        </div>
        <div className="flex flex-col items-start gap-0.5 text-right">
          <span className="text-xs font-bold text-slate-700 leading-tight">{label}</span>
          {showTimer && (
            <span className="ll-timer text-[11px] font-medium text-slate-400 tabular-nums leading-tight">
              {formattedTime}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
