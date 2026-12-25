import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { toPersianDigits } from '../utils/mixedTextHelpers';

export type A4ZoomMode = 'fit' | 'manual';

interface ZoomableA4ViewportProps {
  disabled?: boolean;
  zoomMode: A4ZoomMode;
  manualScale: number;
  onZoomChange: (mode: A4ZoomMode, scale: number) => void;
  onEffectiveScaleChange?: (scale: number, fitScale: number) => void;
  children: React.ReactNode;
}

const MIN_ABS_SCALE = 0.25;
const MAX_SCALE = 1.6;

function clampScale(val: number, minScale: number): number {
  return Math.min(MAX_SCALE, Math.max(minScale, val));
}

export const ZoomableA4Viewport: React.FC<ZoomableA4ViewportProps> = ({
  disabled = false,
  zoomMode,
  manualScale,
  onZoomChange,
  onEffectiveScaleChange,
  children,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const scalerRef = useRef<HTMLDivElement | null>(null);

  const onZoomChangeRef = useRef(onZoomChange);
  const onEffectiveScaleChangeRef = useRef(onEffectiveScaleChange);
  onZoomChangeRef.current = onZoomChange;
  onEffectiveScaleChangeRef.current = onEffectiveScaleChange;

  const latestStateRef = useRef({
    disabled,
    zoomMode,
    manualScale,
    fitScale: 1,
    effectiveScale: 1,
    naturalW: 794,
    naturalH: 1123,
  });

  const pinchRef = useRef<{
    active: boolean;
    startDist: number;
    startScale: number;
    minScale: number;
    anchorXInContent: number;
    lastAppliedScale: number;
  }>({
    active: false,
    startDist: 1,
    startScale: 1,
    minScale: MIN_ABS_SCALE,
    anchorXInContent: 0,
    lastAppliedScale: 1,
  });

  const getTopLevelSheets = useCallback((root: HTMLElement): HTMLElement[] => {
    const candidates = Array.from(
      root.querySelectorAll<HTMLElement>('.sheet-page-wrap, .print-sheet, .exam-sheet-page')
    );
    return candidates.filter((el) => {
      let parent = el.parentElement;
      while (parent && parent !== root) {
        if (
          parent.classList.contains('sheet-page-wrap') ||
          parent.classList.contains('print-sheet') ||
          parent.classList.contains('exam-sheet-page')
        ) {
          return false;
        }
        parent = parent.parentElement;
      }
      return true;
    });
  }, []);

  const applyDomScale = useCallback(
    (scale: number, natW: number, _natH: number) => {
      const stageEl = stageRef.current;
      const scalerEl = scalerRef.current;
      if (!stageEl || !scalerEl) return;

      const sheets = getTopLevelSheets(scalerEl);
      if (disabled) {
        stageEl.style.width = '';
        stageEl.style.height = '';
        scalerEl.style.position = '';
        scalerEl.style.top = '';
        scalerEl.style.left = '';
        scalerEl.style.width = '';
        scalerEl.style.transform = '';
        scalerEl.style.transformOrigin = '';
        scalerEl.style.willChange = '';
        for (const s of sheets) {
          s.style.transform = '';
          s.style.transformOrigin = '';
          s.style.marginBottom = '';
          s.style.marginRight = '';
          s.style.willChange = '';
        }
        return;
      }

      const safeW = Math.max(100, natW);
      const scaledW = Math.round(safeW * scale);
      const isIdentity = Math.abs(scale - 1) < 0.002;

      stageEl.style.width = `${scaledW}px`;
      stageEl.style.height = '';

      // Avoid transforming the tall wrapper itself — huge multi-page layers exceed GPU MAX_TEXTURE_SIZE and turn solid black.
      scalerEl.style.position = 'relative';
      scalerEl.style.top = '';
      scalerEl.style.left = '';
      scalerEl.style.width = `${scaledW}px`;
      scalerEl.style.transform = 'none';
      scalerEl.style.transformOrigin = '';
      scalerEl.style.willChange = 'auto';

      if (sheets.length > 0) {
        for (const s of sheets) {
          if (isIdentity) {
            s.style.transform = '';
            s.style.transformOrigin = '';
            s.style.marginBottom = '';
            s.style.marginRight = '';
            s.style.willChange = '';
          } else {
            const baseW = Math.max(100, s.offsetWidth || safeW);
            const baseH = Math.max(100, s.offsetHeight || 1123);
            s.style.transformOrigin = 'top left';
            s.style.transform = `scale(${scale.toFixed(4)})`;
            s.style.marginRight = `${Math.round(baseW * (scale - 1))}px`;
            s.style.marginBottom = `${Math.round(baseH * (scale - 1))}px`;
            s.style.willChange = 'auto';
          }
        }
      } else {
        scalerEl.style.width = `${Math.round(safeW)}px`;
        scalerEl.style.transformOrigin = 'top left';
        scalerEl.style.transform = isIdentity ? 'none' : `scale(${scale.toFixed(4)})`;
      }
    },
    [disabled, getTopLevelSheets]
  );

  const lastVpWidthRef = useRef(0);
  const lastSheetCountRef = useRef(0);
  const lastAppliedScaleRef = useRef(0);

  const measureAndSync = useCallback(() => {
    const vpEl = viewportRef.current;
    const scalerEl = scalerRef.current;
    if (!vpEl || !scalerEl) return;

    if (disabled) {
      applyDomScale(1, 0, 0);
      latestStateRef.current.fitScale = 1;
      latestStateRef.current.effectiveScale = 1;
      onEffectiveScaleChangeRef.current?.(1, 1);
      return;
    }

    const cs = window.getComputedStyle(vpEl);
    const padL = parseFloat(cs.paddingLeft || '0') || 0;
    const padR = parseFloat(cs.paddingRight || '0') || 0;
    const availW = Math.max(240, vpEl.clientWidth - padL - padR - 4);

    const sheets = getTopLevelSheets(scalerEl);
    const sheetEl = sheets[0];
    const natW = sheetEl
      ? Math.max(sheetEl.offsetWidth || 0, 0)
      : Math.max(scalerEl.offsetWidth || 0, scalerEl.scrollWidth || 0);
    const safeNatW = natW > 200 ? natW : availW;
    const natH = Math.max(
      sheetEl ? sheetEl.offsetHeight || 0 : 0,
      scalerEl.scrollHeight || 0,
      400
    );

    const nextFit = Number(
      Math.min(1, Math.max(MIN_ABS_SCALE, availW / safeNatW)).toFixed(4)
    );
    const minScale = Math.min(MIN_ABS_SCALE, Number((nextFit * 0.72).toFixed(3)));
    const nextEff =
      zoomMode === 'fit' ? nextFit : clampScale(manualScale, minScale);

    latestStateRef.current = {
      disabled,
      zoomMode,
      manualScale,
      fitScale: nextFit,
      effectiveScale: nextEff,
      naturalW: safeNatW,
      naturalH: natH,
    };

    lastVpWidthRef.current = vpEl.clientWidth;
    lastSheetCountRef.current = sheets.length;
    lastAppliedScaleRef.current = nextEff;

    applyDomScale(nextEff, safeNatW, natH);
    onEffectiveScaleChangeRef.current?.(nextEff, nextFit);
  }, [applyDomScale, disabled, getTopLevelSheets, manualScale, zoomMode]);

  useLayoutEffect(() => {
    measureAndSync();
  }, [measureAndSync, children]);

  useEffect(() => {
    const vpEl = viewportRef.current;
    const scalerEl = scalerRef.current;
    if (!vpEl || !scalerEl) return;

    let rafId = 0;
    const schedule = () => {
      if (pinchRef.current.active) return;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const sheets = getTopLevelSheets(scalerEl);
        const vpW = vpEl.clientWidth;
        if (
          Math.abs(vpW - lastVpWidthRef.current) >= 2 ||
          sheets.length !== lastSheetCountRef.current
        ) {
          measureAndSync();
        }
      });
    };

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    ro?.observe(vpEl);
    const mo =
      typeof MutationObserver !== 'undefined' ? new MutationObserver(schedule) : null;
    mo?.observe(scalerEl, { childList: true, subtree: true });
    window.addEventListener('resize', schedule);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      mo?.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, [getTopLevelSheets, measureAndSync]);

  useEffect(() => {
    const vpEl = viewportRef.current;
    const stageEl = stageRef.current;
    if (!vpEl || !stageEl || disabled) return;

    const getDist = (t1: Touch, t2: Touch) =>
      Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);

    let rafSyncState = 0;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.max(12, getDist(t1, t2));
      const midX = (t1.clientX + t2.clientX) / 2;
      const stageRect = stageEl.getBoundingClientRect();
      const st = latestStateRef.current;
      const minScale = Math.min(MIN_ABS_SCALE, Number((st.fitScale * 0.7).toFixed(3)));

      pinchRef.current = {
        active: true,
        startDist: dist,
        startScale: st.effectiveScale,
        minScale,
        anchorXInContent: (midX - stageRect.left) / Math.max(0.1, st.effectiveScale),
        lastAppliedScale: st.effectiveScale,
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!pinchRef.current.active || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();

      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.max(12, getDist(t1, t2));
      const ratio = dist / pinchRef.current.startDist;
      const nextScale = clampScale(
        pinchRef.current.startScale * ratio,
        pinchRef.current.minScale
      );

      pinchRef.current.lastAppliedScale = nextScale;
      const st = latestStateRef.current;
      latestStateRef.current.effectiveScale = nextScale;
      applyDomScale(nextScale, st.naturalW, st.naturalH);

      const vpRect = vpEl.getBoundingClientRect();
      const curMidVpX = (t1.clientX + t2.clientX) / 2 - vpRect.left;
      if (st.naturalW * nextScale > vpEl.clientWidth) {
        vpEl.scrollLeft = Math.max(
          0,
          pinchRef.current.anchorXInContent * nextScale - curMidVpX
        );
      } else {
        vpEl.scrollLeft = 0;
      }

      if (!rafSyncState) {
        rafSyncState = requestAnimationFrame(() => {
          rafSyncState = 0;
          onZoomChangeRef.current(
            'manual',
            Number(pinchRef.current.lastAppliedScale.toFixed(3))
          );
        });
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (pinchRef.current.active && e.touches.length < 2) {
        pinchRef.current.active = false;
        const finalScale = Number(pinchRef.current.lastAppliedScale.toFixed(3));
        onZoomChangeRef.current('manual', finalScale);
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const st = latestStateRef.current;
      const minScale = Math.min(MIN_ABS_SCALE, Number((st.fitScale * 0.7).toFixed(3)));
      const factor = e.deltaY < 0 ? 1.08 : 0.92;
      const nextScale = Number(
        clampScale(st.effectiveScale * factor, minScale).toFixed(3)
      );
      onZoomChangeRef.current('manual', nextScale);
    };

    vpEl.addEventListener('touchstart', handleTouchStart, { passive: false });
    vpEl.addEventListener('touchmove', handleTouchMove, { passive: false });
    vpEl.addEventListener('touchend', handleTouchEnd, { passive: true });
    vpEl.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    vpEl.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      if (rafSyncState) cancelAnimationFrame(rafSyncState);
      vpEl.removeEventListener('touchstart', handleTouchStart);
      vpEl.removeEventListener('touchmove', handleTouchMove);
      vpEl.removeEventListener('touchend', handleTouchEnd);
      vpEl.removeEventListener('touchcancel', handleTouchEnd);
      vpEl.removeEventListener('wheel', handleWheel);
    };
  }, [applyDomScale, disabled]);

  if (disabled) {
    return <div className="overflow-x-auto pb-2">{children}</div>;
  }

  return (
    <div
      ref={viewportRef}
      dir="ltr"
      className="a4-zoom-viewport overflow-x-auto pb-2"
      style={{ touchAction: 'pan-x pan-y' }}
    >
      <div ref={stageRef} className="a4-zoom-stage mx-auto relative">
        <div ref={scalerRef} dir="ltr" className="a4-zoom-scaler">
          {children}
        </div>
      </div>
    </div>
  );
};

interface A4ZoomToolbarProps {
  zoomMode: A4ZoomMode;
  effectiveScale: number;
  fitScale: number;
  onZoomChange: (mode: A4ZoomMode, scale: number) => void;
}

export const A4ZoomToolbar: React.FC<A4ZoomToolbarProps> = ({
  zoomMode,
  effectiveScale,
  fitScale,
  onZoomChange,
}) => {
  const minScale = Math.min(MIN_ABS_SCALE, Number((fitScale * 0.7).toFixed(3)));
  const pct = Math.round(effectiveScale * 100);

  return (
    <div
      className="no-print inline-flex items-center gap-0.5 bg-slate-100 border border-slate-200 rounded-lg p-0.5 text-[11px] font-semibold text-slate-700"
      title="تغییر بزرگنمایی پیش‌نمایش برگه A4 (در موبایل با دو انگشت نیز قابل زوم است)"
    >
      <button
        type="button"
        onClick={() =>
          onZoomChange(
            'manual',
            Number(clampScale(effectiveScale - 0.1, minScale).toFixed(2))
          )
        }
        className="p-1 rounded-md hover:bg-white hover:text-slate-900 text-slate-600 transition-colors cursor-pointer"
        title="کوچک‌نمایی"
        aria-label="کوچک‌نمایی پیش‌نمایش"
      >
        <ZoomOut className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => {
          if (zoomMode === 'fit' || Math.abs(effectiveScale - fitScale) < 0.03) {
            onZoomChange('manual', 1);
          } else {
            onZoomChange('fit', fitScale);
          }
        }}
        className="px-1.5 py-0.5 rounded-md hover:bg-white text-slate-800 font-mono-num min-w-[40px] text-center cursor-pointer"
        title="تغییر بین نمای متناسب با صفحه و اندازه واقعی ۱۰۰٪"
      >
        {toPersianDigits(pct)}٪
      </button>
      <button
        type="button"
        onClick={() =>
          onZoomChange(
            'manual',
            Number(clampScale(effectiveScale + 0.1, minScale).toFixed(2))
          )
        }
        className="p-1 rounded-md hover:bg-white hover:text-slate-900 text-slate-600 transition-colors cursor-pointer"
        title="بزرگ‌نمایی"
        aria-label="بزرگ‌نمایی پیش‌نمایش"
      >
        <ZoomIn className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onZoomChange('fit', fitScale)}
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md transition-colors cursor-pointer ${
          zoomMode === 'fit'
            ? 'bg-white text-teal-800 shadow-xs'
            : 'text-slate-600 hover:bg-white hover:text-slate-900'
        }`}
        title="تنظیم متناسب کل برگه A4 در عرض صفحه"
      >
        <Maximize2 className="w-3 h-3" />
        <span className="hidden sm:inline">متناسب</span>
      </button>
    </div>
  );
};
