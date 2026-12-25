import { PageImage, QuestionImage } from '../types/examBuilder';
import { toPersianDigits } from './mixedTextHelpers';

export const MAX_PAGE_IMAGE_BYTES = 200 * 1024; // 200 KB

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

export function formatKbPersian(bytes: number): string {
  const kb = Math.max(1, Math.round((bytes / 1024) * 10) / 10);
  return toPersianDigits(String(kb).replace('.', '/'));
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('خواندن فایل تصویر با خطا مواجه شد.'));
      }
    };
    reader.onerror = () => reject(new Error('خواندن فایل تصویر با خطا مواجه شد.'));
    reader.readAsDataURL(file);
  });
}

function measureImageDimensions(
  dataUrl: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || 160,
        height: img.naturalHeight || 120,
      });
    };
    img.onerror = () => reject(new Error('فایل انتخاب‌شده یک تصویر معتبر نیست.'));
    img.src = dataUrl;
  });
}

async function readAndValidateImage(file: File): Promise<{
  dataUrl: string;
  width: number;
  height: number;
}> {
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error('فرمت فایل مجاز نیست. لطفاً فقط تصویر (PNG، JPG، WebP یا GIF) انتخاب کنید.');
  }

  if (file.size > MAX_PAGE_IMAGE_BYTES) {
    throw new Error(
      `حجم تصویر (${formatKbPersian(file.size)} کیلوبایت) بیشتر از حد مجاز ۲۰۰ کیلوبایت (200KB) است.`
    );
  }

  const dataUrl = await readFileAsDataUrl(file);
  const dims = await measureImageDimensions(dataUrl);
  return { dataUrl, width: dims.width, height: dims.height };
}

export async function processUploadedPageImage(
  file: File,
  coords?: { x: number; y: number }
): Promise<PageImage> {
  const { dataUrl, width, height } = await readAndValidateImage(file);
  const defaultWidth = Math.min(220, Math.max(80, width));

  return {
    id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: file.name || 'تصویر',
    dataUrl,
    sizeBytes: file.size,
    x: coords ? Math.min(88, Math.max(0, Math.round(coords.x * 10) / 10)) : 8,
    y: coords ? Math.max(8, Math.round(coords.y)) : 24,
    width: defaultWidth,
    naturalWidth: width,
    naturalHeight: height,
  };
}

export async function processUploadedQuestionImage(file: File): Promise<QuestionImage> {
  const { dataUrl, width, height } = await readAndValidateImage(file);
  const defaultWidth = Math.min(280, Math.max(110, width));

  return {
    id: `qimg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: file.name || 'تصویر سوال',
    dataUrl,
    sizeBytes: file.size,
    width: defaultWidth,
    align: 'center',
    naturalWidth: width,
    naturalHeight: height,
  };
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function convertDataUrlToPngBytes(dataUrl: string): Promise<{
  bytes: Uint8Array;
  width: number;
  height: number;
}> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('خطا در پردازش تصویر برای فایل Word'));
    el.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || 160;
  canvas.height = img.naturalHeight || 120;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('مرورگر امکان تبدیل تصویر را ندارد.');
  }
  ctx.drawImage(img, 0, 0);
  const pngUrl = canvas.toDataURL('image/png');
  const b64 = pngUrl.split(',')[1] || '';
  return {
    bytes: base64ToUint8Array(b64),
    width: canvas.width,
    height: canvas.height,
  };
}

export async function prepareImageForDocx(img: {
  dataUrl: string;
  naturalWidth?: number;
  naturalHeight?: number;
}): Promise<{
  bytes: Uint8Array;
  type: 'png' | 'jpg' | 'gif';
  naturalWidth: number;
  naturalHeight: number;
}> {
  const match = img.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error('فرمت داده تصویر نامعتبر است.');
  }
  const mime = match[1].toLowerCase();
  const b64 = match[2];

  const natW = img.naturalWidth || 160;
  const natH = img.naturalHeight || 120;

  if (mime === 'image/png') {
    return { bytes: base64ToUint8Array(b64), type: 'png', naturalWidth: natW, naturalHeight: natH };
  }
  if (mime === 'image/jpeg' || mime === 'image/jpg') {
    return { bytes: base64ToUint8Array(b64), type: 'jpg', naturalWidth: natW, naturalHeight: natH };
  }
  if (mime === 'image/gif') {
    return { bytes: base64ToUint8Array(b64), type: 'gif', naturalWidth: natW, naturalHeight: natH };
  }

  // Convert WebP or other raster formats to PNG for Microsoft Word compatibility
  const converted = await convertDataUrlToPngBytes(img.dataUrl);
  return {
    bytes: converted.bytes,
    type: 'png',
    naturalWidth: converted.width,
    naturalHeight: converted.height,
  };
}

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

const DEFAULT_PLACEHOLDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">
  <rect x="3" y="3" width="314" height="194" rx="14" fill="#f8fafc" stroke="#94a3b8" stroke-width="2.5" stroke-dasharray="8 6"/>
  <rect x="114" y="42" width="92" height="68" rx="10" fill="#e2e8f0" stroke="#64748b" stroke-width="2"/>
  <circle cx="140" cy="64" r="8" fill="#64748b"/>
  <path d="M122 102 L148 76 L166 92 L182 78 L198 102 Z" fill="#475569"/>
  <text x="160" y="138" text-anchor="middle" font-family="Tahoma, Arial, sans-serif" font-size="14" font-weight="bold" fill="#1e293b">محل تصویر سوال</text>
  <text x="160" y="162" text-anchor="middle" font-family="Tahoma, Arial, sans-serif" font-size="11.5" fill="#64748b">برای تغییر تصویر واقعی کلیک کنید</text>
</svg>`;

export const DEFAULT_PLACEHOLDER_IMAGE_DATA_URL = `data:image/svg+xml;base64,${utf8ToBase64(DEFAULT_PLACEHOLDER_SVG)}`;

export function isPlaceholderImageDataUrl(dataUrl?: string | null): boolean {
  if (!dataUrl) return false;
  return dataUrl === DEFAULT_PLACEHOLDER_IMAGE_DATA_URL || dataUrl.startsWith('data:image/svg+xml;base64,');
}

export function createPlaceholderQuestionImage(
  name = 'تصویر پیش‌فرض سوال',
  opts?: Partial<Pick<QuestionImage, 'width' | 'align' | 'caption' | 'slot'>>
): QuestionImage {
  const b64 = DEFAULT_PLACEHOLDER_IMAGE_DATA_URL.split(',')[1] || '';
  return {
    id: `qimg-ph-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    dataUrl: DEFAULT_PLACEHOLDER_IMAGE_DATA_URL,
    sizeBytes: Math.max(512, Math.floor((b64.length * 3) / 4)),
    width: opts?.width ?? 220,
    align: opts?.align ?? 'center',
    caption: opts?.caption,
    slot: opts?.slot ?? 'question',
    naturalWidth: 320,
    naturalHeight: 200,
  };
}

export async function dataUrlToQuestionImage(
  dataUrl: string,
  name = 'تصویر سوال',
  opts?: Partial<Pick<QuestionImage, 'width' | 'align' | 'caption' | 'slot'>>
): Promise<QuestionImage> {
  const dims = await measureImageDimensions(dataUrl).catch(() => ({ width: 320, height: 200 }));
  const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] || '' : '';
  const sizeBytes = Math.max(512, Math.floor((b64.length * 3) / 4));
  const defaultWidth = opts?.width ?? Math.min(240, Math.max(110, dims.width));
  return {
    id: `qimg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    dataUrl,
    sizeBytes,
    width: defaultWidth,
    align: opts?.align ?? 'center',
    caption: opts?.caption,
    slot: opts?.slot,
    naturalWidth: dims.width,
    naturalHeight: dims.height,
  };
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return dataUrl.length;
  const b64 = dataUrl.slice(comma + 1);
  return Math.floor((b64.length * 3) / 4);
}

/**
 * Compresses a cropped HTMLCanvasElement so the resulting dataUrl stays strictly
 * within maxBytes (default 190 KB, safely under server MAX_PAGE_IMAGE_BYTES = 200 KB).
 */
export async function compressCanvasUnderLimit(
  sourceCanvas: HTMLCanvasElement,
  mime: 'image/jpeg' | 'image/png' | 'image/webp' = 'image/jpeg',
  maxBytes = 190 * 1024,
  baseName = 'cropped-image'
): Promise<{ file: File; dataUrl: string; sizeBytes: number; width: number; height: number }> {
  let workCanvas = sourceCanvas;
  const maxInitialDim = 1280;
  if (workCanvas.width > maxInitialDim || workCanvas.height > maxInitialDim) {
    const scale = Math.min(maxInitialDim / workCanvas.width, maxInitialDim / workCanvas.height);
    const resized = document.createElement('canvas');
    resized.width = Math.max(16, Math.round(workCanvas.width * scale));
    resized.height = Math.max(16, Math.round(workCanvas.height * scale));
    const rCtx = resized.getContext('2d');
    if (rCtx) {
      rCtx.imageSmoothingEnabled = true;
      rCtx.imageSmoothingQuality = 'high';
      rCtx.drawImage(workCanvas, 0, 0, resized.width, resized.height);
      workCanvas = resized;
    }
  }

  let bestUrl = '';
  let bestBytes = Infinity;
  let finalW = workCanvas.width;
  let finalH = workCanvas.height;

  const tryEncode = (canvas: HTMLCanvasElement, q: number): string => {
    if (mime === 'image/png') return canvas.toDataURL('image/png');
    return canvas.toDataURL(mime, q);
  };

  const qualities = mime === 'image/png' ? [1] : [0.92, 0.84, 0.76, 0.68, 0.58, 0.48];
  let current = workCanvas;

  for (let pass = 0; pass < 6; pass++) {
    for (const q of qualities) {
      const url = tryEncode(current, q);
      const bytes = estimateDataUrlBytes(url);
      bestUrl = url;
      bestBytes = bytes;
      finalW = current.width;
      finalH = current.height;
      if (bytes <= maxBytes) {
        const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
        const res = await fetch(url);
        const blob = await res.blob();
        const file = new File([blob], `${baseName}.${ext}`, { type: mime });
        return { file, dataUrl: url, sizeBytes: blob.size || bytes, width: finalW, height: finalH };
      }
    }
    // Downscale 78% and retry
    const nextW = Math.max(80, Math.round(current.width * 0.78));
    const nextH = Math.max(80, Math.round(current.height * 0.78));
    if (nextW === current.width && nextH === current.height) break;
    const nextCanvas = document.createElement('canvas');
    nextCanvas.width = nextW;
    nextCanvas.height = nextH;
    const nCtx = nextCanvas.getContext('2d');
    if (!nCtx) break;
    nCtx.imageSmoothingEnabled = true;
    nCtx.imageSmoothingQuality = 'high';
    nCtx.drawImage(current, 0, 0, nextW, nextH);
    current = nextCanvas;
  }

  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const res = await fetch(bestUrl);
  const blob = await res.blob();
  const file = new File([blob], `${baseName}.${ext}`, { type: mime });
  return { file, dataUrl: bestUrl, sizeBytes: blob.size || bestBytes, width: finalW, height: finalH };
}

const persistedLibraryUrls = new Set<string>();

export async function persistImageToUserLibrary(dataUrl: string, fileName?: string): Promise<void> {
  if (!dataUrl || typeof dataUrl !== 'string') return;
  const m = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,/i);
  if (!m) return;
  if (persistedLibraryUrls.has(dataUrl)) return;
  persistedLibraryUrls.add(dataUrl);
  try {
    const mimeType = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase();
    const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : mimeType === 'image/gif' ? 'gif' : 'jpg';
    const cleanName = (fileName || `image-${Date.now()}.${ext}`).trim() || `image.${ext}`;
    await fetch('/api/uploads', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: cleanName,
        mimeType,
        dataBase64: dataUrl,
        category: 'image',
      }),
    });
  } catch {
    // Non-blocking background sync to personal upload library
  }
}
