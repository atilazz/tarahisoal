import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

interface RubberSegmentItem<T extends string> {
  value: T;
  label: React.ReactNode;
  className?: string;
  title?: string;
}

interface RubberSegmentProps<T extends string> {
  items: RubberSegmentItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  thumbClassName?: string;
  itemClassName?: string;
  activeItemClassName?: string;
  inactiveItemClassName?: string;
  ariaLabel?: string;
}

/**
 * Ultra-lightweight segmented control with elastic stretch/squash thumb (inspired by React Bits Rubber Segment).
 * Measures DOM bounds only when value or container size changes — zero continuous JS loops.
 */
export function RubberSegment<T extends string>({
  items,
  value,
  onChange,
  className = '',
  thumbClassName = '',
  itemClassName = '',
  activeItemClassName = 'text-slate-900',
  inactiveItemClassName = 'text-slate-600 hover:text-slate-900',
  ariaLabel,
}: RubberSegmentProps<T>) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLSpanElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const prevRectRef = useRef<{ left: number; width: number } | null>(null);
  const timerRef = useRef<number | null>(null);

  const placeThumb = useCallback((animate: boolean) => {
    const track = trackRef.current;
    const thumb = thumbRef.current;
    const activeBtn = btnRefs.current[value];
    if (!track || !thumb || !activeBtn) return;

    const targetLeft = activeBtn.offsetLeft;
    const targetTop = activeBtn.offsetTop;
    const targetWidth = activeBtn.offsetWidth;
    const targetHeight = activeBtn.offsetHeight;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const prev = prevRectRef.current;
    if (animate && !reduced && prev && Math.abs(prev.left - targetLeft) > 2) {
      // Stretch horizontally across the gap, then relax & squash into the target slot
      const spanLeft = Math.min(prev.left, targetLeft);
      const spanRight = Math.max(prev.left + prev.width, targetLeft + targetWidth);
      const stretchWidth = spanRight - spanLeft;

      thumb.style.transition = 'none';
      thumb.style.top = `${targetTop}px`;
      thumb.style.height = `${targetHeight}px`;
      thumb.style.left = `${spanLeft}px`;
      thumb.style.width = `${stretchWidth}px`;
      thumb.style.transform = 'scaleY(0.92)';
      thumb.style.opacity = '1';

      void thumb.offsetWidth;

      thumb.style.transition =
        'left 320ms cubic-bezier(0.28, 1.32, 0.42, 1), width 320ms cubic-bezier(0.28, 1.32, 0.42, 1), top 200ms ease, height 200ms ease, transform 320ms cubic-bezier(0.28, 1.32, 0.42, 1)';
      thumb.style.left = `${targetLeft}px`;
      thumb.style.width = `${targetWidth}px`;
      thumb.style.transform = 'scaleY(1)';
    } else {
      thumb.style.transition = animate && !reduced
        ? 'left 260ms cubic-bezier(0.28, 1.25, 0.42, 1), width 260ms cubic-bezier(0.28, 1.25, 0.42, 1), top 180ms ease, height 180ms ease, transform 220ms ease'
        : 'none';
      thumb.style.top = `${targetTop}px`;
      thumb.style.height = `${targetHeight}px`;
      thumb.style.left = `${targetLeft}px`;
      thumb.style.width = `${targetWidth}px`;
      thumb.style.transform = 'scaleY(1)';
      thumb.style.opacity = '1';
    }

    prevRectRef.current = { left: targetLeft, width: targetWidth };
  }, [value]);

  useLayoutEffect(() => {
    placeThumb(prevRectRef.current !== null);
  }, [placeThumb, items.length]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      placeThumb(false);
    });
    ro.observe(track);
    return () => {
      ro.disconnect();
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [placeThumb]);

  return (
    <div
      ref={trackRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`rs-track relative ${className}`}
    >
      <span
        ref={thumbRef}
        aria-hidden="true"
        className={`rs-thumb pointer-events-none opacity-0 ${thumbClassName}`}
      />
      {items.map((item) => {
        const isActive = item.value === value;
        return (
          <button
            key={item.value}
            ref={(el) => {
              btnRefs.current[item.value] = el;
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            title={item.title}
            onClick={() => onChange(item.value)}
            className={`relative z-10 cursor-pointer transition-colors duration-200 whitespace-nowrap ${itemClassName} ${
              item.className ?? ''
            } ${isActive ? activeItemClassName : inactiveItemClassName}`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
