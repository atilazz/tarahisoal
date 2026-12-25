import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Circle,
  FlipHorizontal2,
  Maximize2,
  RotateCcw,
  RotateCw,
  Scissors,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  compressCanvasUnderLimit,
  formatKbPersian,
  MAX_PAGE_IMAGE_BYTES,
} from '../utils/imageUploadHelper';
import { toPersianDigits } from '../utils/mixedTextHelpers';

export type CropPresetId = 'free' | 'square' | 'circle' | 'rect_4_3' | 'rect_16_9' | 'rect_3_4';

interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

type DragHandle =
  | 'move'
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w';

export interface ImageCropperResult {
  file: File;
  dataUrl: string;
  sizeBytes: number;
  width: number;
  height: number;
  isCircle: boolean;
}

interface ImageCropperModalProps {
  open: boolean;
  /** Source File or DataURL / URL to crop */
  source: File | string | null;
  /** Optional default name when source is a dataUrl */
  sourceName?: string;
  /** Queue indicator when user drops multiple files */
  queueIndex?: number;
  queueTotal?: number;
  title?: string;
  onClose: () => void;
  onConfirm: (result: ImageCropperResult) => void;
  /** Optional skip-crop handler for files already <= 200KB */
  onUseOriginal?: (file: File) => void;
}

const PRESETS: Array<{ id: CropPresetId; label: string; aspect: number | null; isCircle?: boolean }> = [
  { id: 'free', label: 'آزاد', aspect: null },
  { id: 'square', label: 'مربع ۱:۱', aspect: 1 },
  { id: 'circle', label: 'دایره (PNG)', aspect: 1, isCircle: true },
  { id: 'rect_4_3', label: 'مستطیل ۴:۳', aspect: 4 / 3 },
  { id: 'rect_16_9', label: 'مستطیل ۱۶:۹', aspect: 16 / 9 },
  { id: 'rect_3_4', label: 'عمودی ۳:۴', aspect: 3 / 4 },
];

export const ImageCropperModal: React.FC<ImageCropperModalProps> = ({
  open,
  source,
  sourceName,
  queueIndex,
  queueTotal,
  title,
  onClose,
  onConfirm,
  onUseOriginal,
}) => {
  const [imgSrc, setImgSrc] = useState<string>('');
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [preset, setPreset] = useState<CropPresetId>('free');
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0); // 0, 90, 180, 270
  const [flipH, setFlipH] = useState<boolean>(false);
  const [crop, setCrop] = useState<CropRect>({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 }); // Normalized 0..1 of displayed stage box
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    handle: DragHandle;
    startX: number;
    startY: number;
    startCrop: CropRect;
    stageW: number;
    stageH: number;
  } | null>(null);

  // Load source File / string into object/data URL
  useEffect(() => {
    if (!open || !source) {
      setImgSrc('');
      setErrorMsg('');
      return;
    }
    setPreset('free');
    setZoom(1);
    setRotation(0);
    setFlipH(false);
    setCrop({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
    setErrorMsg('');

    if (typeof source === 'string') {
      setImgSrc(source);
      return;
    }

    const objUrl = URL.createObjectURL(source);
    setImgSrc(objUrl);
    return () => {
      URL.revokeObjectURL(objUrl);
    };
  }, [open, source]);

  // Compute rendered rotated canvas dimensions
  const isQuarterTurn = rotation === 90 || rotation === 270;
  const effW = isQuarterTurn ? naturalSize.h : naturalSize.w;
  const effH = isQuarterTurn ? naturalSize.w : naturalSize.h;

  // Stage container size (fit inside max 540x360 box while maintaining aspect ratio)
  const stageDims = React.useMemo(() => {
    if (!effW || !effH) return { w: 420, h: 280 };
    const maxW = 540;
    const maxH = 340;
    const scale = Math.min(maxW / effW, maxH / effH);
    return {
      w: Math.max(180, Math.round(effW * scale)),
      h: Math.max(140, Math.round(effH * scale)),
    };
  }, [effW, effH]);

  const activePresetMeta = PRESETS.find((p) => p.id === preset) || PRESETS[0];

  // Apply aspect constraint whenever preset changes
  const applyPreset = useCallback(
    (nextPreset: CropPresetId) => {
      setPreset(nextPreset);
      const meta = PRESETS.find((p) => p.id === nextPreset);
      if (!meta || meta.aspect === null) {
        return;
      }
      const targetAspect = meta.aspect; // widthPx / heightPx
      const stageAspect = stageDims.w / stageDims.h;
      // Normalized w/h ratio: (w * stageW) / (h * stageH) = targetAspect => w / h = targetAspect / stageAspect
      const normRatio = targetAspect / stageAspect;
      let w = 0.78;
      let h = w / normRatio;
      if (h > 0.86) {
        h = 0.86;
        w = h * normRatio;
      }
      if (w > 0.9) {
        w = 0.9;
        h = w / normRatio;
      }
      setCrop({
        x: Math.max(0, (1 - w) / 2),
        y: Math.max(0, (1 - h) / 2),
        w: Math.min(1, w),
        h: Math.min(1, h),
      });
    },
    [stageDims.w, stageDims.h]
  );

  const startDrag = (e: React.PointerEvent, handle: DragHandle) => {
    e.preventDefault();
    e.stopPropagation();
    const box = stageRef.current?.getBoundingClientRect();
    if (!box) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...crop },
      stageW: box.width || stageDims.w,
      stageH: box.height || stageDims.h,
    };
  };

  useEffect(() => {
    if (!open) return;
    const handleMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = (e.clientX - d.startX) / d.stageW;
      const dy = (e.clientY - d.startY) / d.stageH;
      const minSize = 0.08;
      const s = d.startCrop;
      const meta = PRESETS.find((p) => p.id === preset);
      const normRatio = meta?.aspect ? meta.aspect / (d.stageW / d.stageH) : null;

      if (d.handle === 'move') {
        const nx = Math.max(0, Math.min(1 - s.w, s.x + dx));
        const ny = Math.max(0, Math.min(1 - s.h, s.y + dy));
        setCrop({ ...s, x: nx, y: ny });
        return;
      }

      let left = s.x;
      let top = s.y;
      let right = s.x + s.w;
      let bottom = s.y + s.h;

      if (d.handle.includes('w')) left = Math.min(right - minSize, Math.max(0, s.x + dx));
      if (d.handle.includes('e')) right = Math.max(left + minSize, Math.min(1, s.x + s.w + dx));
      if (d.handle.includes('n')) top = Math.min(bottom - minSize, Math.max(0, s.y + dy));
      if (d.handle.includes('s')) bottom = Math.max(top + minSize, Math.min(1, s.y + s.h + dy));

      let w = right - left;
      let h = bottom - top;

      if (normRatio) {
        if (d.handle === 'n' || d.handle === 's') {
          w = h * normRatio;
          if (left + w > 1) {
            w = 1 - left;
            h = w / normRatio;
          }
        } else {
          h = w / normRatio;
          if (top + h > 1) {
            h = 1 - top;
            w = h * normRatio;
          }
        }
        if (d.handle.includes('w')) left = Math.max(0, right - w);
        if (d.handle.includes('n')) top = Math.max(0, bottom - h);
      }

      setCrop({
        x: Math.max(0, left),
        y: Math.max(0, top),
        w: Math.max(minSize, Math.min(1 - left, w)),
        h: Math.max(minSize, Math.min(1 - top, h)),
      });
    };

    const handleUp = () => {
      dragRef.current = null;
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [open, preset]);

  const handleConfirmCrop = async () => {
    const imgEl = imgRef.current;
    if (!imgEl || !naturalSize.w || !naturalSize.h) return;
    setIsExporting(true);
    setErrorMsg('');

    try {
      // 1. Render transformed (rotated/flipped) full image at zoomed scale onto intermediate canvas
      const baseW = Math.max(64, effW);
      const baseH = Math.max(64, effH);
      const fullCanvas = document.createElement('canvas');
      fullCanvas.width = baseW;
      fullCanvas.height = baseH;
      const fCtx = fullCanvas.getContext('2d');
      if (!fCtx) throw new Error('مرورگر از پردازش تصویر پشتیبانی نمی‌کند.');

      fCtx.save();
      fCtx.translate(baseW / 2, baseH / 2);
      fCtx.rotate((rotation * Math.PI) / 180);
      fCtx.scale(flipH ? -zoom : zoom, zoom);
      fCtx.drawImage(imgEl, -naturalSize.w / 2, -naturalSize.h / 2, naturalSize.w, naturalSize.h);
      fCtx.restore();

      // 2. Extract cropped region
      const sx = Math.max(0, Math.round(crop.x * baseW));
      const sy = Math.max(0, Math.round(crop.y * baseH));
      const sw = Math.max(24, Math.min(baseW - sx, Math.round(crop.w * baseW)));
      const sh = Math.max(24, Math.min(baseH - sy, Math.round(crop.h * baseH)));

      const outCanvas = document.createElement('canvas');
      outCanvas.width = sw;
      outCanvas.height = sh;
      const oCtx = outCanvas.getContext('2d');
      if (!oCtx) throw new Error('مرورگر از برش تصویر پشتیبانی نمی‌کند.');

      const isCircle = Boolean(activePresetMeta.isCircle);
      if (isCircle) {
        oCtx.clearRect(0, 0, sw, sh);
        oCtx.save();
        oCtx.beginPath();
        oCtx.ellipse(sw / 2, sh / 2, sw / 2, sh / 2, 0, 0, Math.PI * 2);
        oCtx.closePath();
        oCtx.clip();
        oCtx.drawImage(fullCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
        oCtx.restore();
      } else {
        // Fill white background for opaque JPEG unless input is PNG with transparency
        const isPngSrc =
          (typeof source !== 'string' && source?.type === 'image/png') ||
          (typeof source === 'string' && source.startsWith('data:image/png'));
        if (!isPngSrc) {
          oCtx.fillStyle = '#ffffff';
          oCtx.fillRect(0, 0, sw, sh);
        }
        oCtx.drawImage(fullCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
      }

      const rawName =
        (typeof source !== 'string' ? source?.name : sourceName) || 'cropped-image';
      const cleanBaseName = rawName.replace(/\.[^.]+$/, '') || 'image';

      const targetMime: 'image/png' | 'image/jpeg' = isCircle ? 'image/png' : 'image/jpeg';
      const compressed = await compressCanvasUnderLimit(
        outCanvas,
        targetMime,
        190 * 1024,
        cleanBaseName
      );

      onConfirm({
        ...compressed,
        isCircle,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در برش و ذخیره‌سازی تصویر.');
    } finally {
      setIsExporting(false);
    }
  };

  if (!open || !source) return null;

  const canSkipOriginal =
    typeof source !== 'string' &&
    Boolean(onUseOriginal) &&
    source.size <= MAX_PAGE_IMAGE_BYTES;

  const isCircle = Boolean(activePresetMeta.isCircle);

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-3 sm:p-4"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-slate-900 text-slate-100 border border-slate-700/80 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
              <Scissors className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-extrabold text-white">
                  {title || 'برش و تنظیم تصویر'}
                </h3>
                {queueTotal && queueTotal > 1 ? (
                  <span className="px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-300 text-[11px] font-bold">
                    تصویر {toPersianDigits(queueIndex || 1)} از {toPersianDigits(queueTotal)}
                  </span>
                ) : null}
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                کادر را بکشید، نسبت تصویر (مربع، دایره یا مستطیل) را انتخاب کنید — فشرده‌سازی خودکار زیر ۲۰۰ کیلوبایت
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
            title="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Shape & Ratio Presets */}
        <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => {
              const active = preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {p.id === 'circle' ? (
                    <Circle className="w-3 h-3" />
                  ) : p.id === 'square' ? (
                    <Square className="w-3 h-3" />
                  ) : (
                    <Maximize2 className="w-3 h-3" />
                  )}
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 270) % 360)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
              title="چرخش ۹۰ درجه به چپ"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
              title="چرخش ۹۰ درجه به راست"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setFlipH((f) => !f)}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                flipH ? 'bg-sky-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
              }`}
              title="قرینه افقی"
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Interactive Telegram-style Dark Crop Stage */}
        <div className="p-4 bg-slate-950 flex flex-col items-center justify-center select-none">
          <div
            ref={stageRef}
            className="relative overflow-hidden rounded-lg bg-slate-900 border border-slate-800 shadow-inner touch-none"
            style={{ width: `${stageDims.w}px`, height: `${stageDims.h}px` }}
          >
            {imgSrc && (
              <img
                ref={imgRef}
                src={imgSrc}
                alt="پیش‌نمایش برش"
                draggable={false}
                onLoad={(e) => {
                  const el = e.currentTarget;
                  setNaturalSize({
                    w: el.naturalWidth || 400,
                    h: el.naturalHeight || 300,
                  });
                }}
                className="pointer-events-none select-none max-w-none"
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  width: isQuarterTurn ? `${stageDims.h}px` : `${stageDims.w}px`,
                  height: isQuarterTurn ? `${stageDims.w}px` : `${stageDims.h}px`,
                  objectFit: 'contain',
                  transform: `translate(-50%, -50%) rotate(${rotation}deg) scale(${flipH ? -zoom : zoom}, ${zoom})`,
                  transformOrigin: 'center center',
                }}
              />
            )}

            {/* Crop selection frame with Telegram-style darkened backdrop via massive boxShadow */}
            <div
              onPointerDown={(e) => startDrag(e, 'move')}
              className="absolute cursor-move touch-none"
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.w * 100}%`,
                height: `${crop.h * 100}%`,
                borderRadius: isCircle ? '9999px' : '2px',
                boxShadow: '0 0 0 9999px rgba(2, 6, 23, 0.65)',
                border: '2px solid #ffffff',
              }}
            >
              {/* Rule-of-thirds grid */}
              <div
                className="pointer-events-none absolute inset-0 overflow-hidden"
                style={{ borderRadius: isCircle ? '9999px' : '0' }}
              >
                <div className="absolute inset-y-0 left-1/3 w-px bg-white/30" />
                <div className="absolute inset-y-0 left-2/3 w-px bg-white/30" />
                <div className="absolute inset-x-0 top-1/3 h-px bg-white/30" />
                <div className="absolute inset-x-0 top-2/3 h-px bg-white/30" />
              </div>

              {/* Corner & Edge Handles (enlarged vertical/horizontal bars for smooth touch & mouse dragging) */}
              {(
                [
                  { id: 'nw', cls: '-top-2 -left-2 w-4 h-4 rounded-full cursor-nwse-resize' },
                  { id: 'ne', cls: '-top-2 -right-2 w-4 h-4 rounded-full cursor-nesw-resize' },
                  { id: 'sw', cls: '-bottom-2 -left-2 w-4 h-4 rounded-full cursor-nesw-resize' },
                  { id: 'se', cls: '-bottom-2 -right-2 w-4 h-4 rounded-full cursor-nwse-resize' },
                  { id: 'n', cls: '-top-1.5 left-1/2 -translate-x-1/2 w-10 h-2.5 rounded-full cursor-ns-resize' },
                  { id: 's', cls: '-bottom-1.5 left-1/2 -translate-x-1/2 w-10 h-2.5 rounded-full cursor-ns-resize' },
                  { id: 'w', cls: 'top-1/2 -left-1.5 -translate-y-1/2 w-2.5 h-10 rounded-full cursor-ew-resize' },
                  { id: 'e', cls: 'top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-10 rounded-full cursor-ew-resize' },
                ] as Array<{ id: DragHandle; cls: string }>
              ).map((h) => (
                <div
                  key={h.id}
                  onPointerDown={(e) => startDrag(e, h.id)}
                  className={`absolute touch-none bg-emerald-500 border-2 border-white shadow-md z-10 after:content-[''] after:absolute after:-inset-2.5 ${h.cls}`}
                />
              ))}
            </div>
          </div>

          {/* Zoom Bar */}
          <div className="mt-3 flex items-center gap-3 w-full max-w-sm">
            <ZoomOut className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="flex-1 accent-sky-500 cursor-pointer"
            />
            <ZoomIn className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="text-[11px] font-mono text-slate-300 w-12 text-center">
              {Math.round(zoom * 100)}%
            </span>
          </div>

          {errorMsg && (
            <div className="mt-2.5 w-full rounded-lg bg-rose-950/70 border border-rose-700/70 px-3 py-1.5 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 border-t border-slate-800 bg-slate-900 flex flex-wrap items-center justify-between gap-2">
          <div>
            {canSkipOriginal && typeof source !== 'string' && onUseOriginal && (
              <button
                type="button"
                onClick={() => onUseOriginal(source)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>درج بدون برش ({formatKbPersian(source.size)} KB)</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="button"
              disabled={isExporting || !naturalSize.w}
              onClick={() => void handleConfirmCrop()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-extrabold shadow-sm transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{isExporting ? 'در حال برش...' : 'تایید و درج تصویر'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
