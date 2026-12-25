import { toCanvas } from 'html-to-image';
import { jsPDF } from 'jspdf';

export interface ExportSheetPdfOptions {
  /** Container wrapping the rendered A4 sheet page(s). Falls back to document if omitted. */
  container?: HTMLElement | null;
  /** Desired download filename (without or with .pdf extension). */
  fileName: string;
  /** Render pixel ratio (default 2.4 -> ~230 DPI crisp text & KaTeX math). */
  pixelRatio?: number;
}

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
const MARGIN_Y_MM = 10;
const PRINTABLE_HEIGHT_MM = A4_HEIGHT_MM - MARGIN_Y_MM * 2; // 277mm exact standard A4 content height

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

function toFaDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => FA_DIGITS[Number(d)] ?? d);
}

function sanitizePdfFilename(raw: string): string {
  const cleaned = (raw || 'exam-paper')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  const base = cleaned || 'exam-paper';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

function waitFrames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    const step = (left: number) => {
      if (left <= 0) resolve();
      else requestAnimationFrame(() => step(left - 1));
    };
    step(count);
  });
}

async function waitForImages(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll('img'));
  if (imgs.length === 0) return;
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            if (typeof img.decode === 'function') {
              img.decode().then(() => resolve()).catch(() => resolve());
            } else {
              resolve();
            }
            return;
          }
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, 1500);
        })
    )
  );
}

function sanitizeClonedNode<T extends HTMLElement>(node: T): T {
  node.querySelectorAll('.no-print').forEach((el) => el.remove());

  const stripScreenHighlight = (el: Element) => {
    if (!(el instanceof HTMLElement)) return;
    el.removeAttribute('draggable');
    el.classList.remove(
      'is-sheet-editing',
      'opacity-45',
      'ring-2',
      'ring-sky-500/80',
      'outline-2',
      'outline-sky-500/80',
      'outline-dashed',
      'outline-sky-600',
      'bg-sky-50/80',
      'bg-sky-50/60',
      'bg-sky-50/50',
      'bg-sky-50/40',
      'bg-sky-100/70',
      'bg-teal-50/60',
      'shadow-[inset_0_3px_0_0_#0284c7]',
      'shadow-[inset_0_-3px_0_0_#0284c7]'
    );
  };

  stripScreenHighlight(node);
  node.querySelectorAll('[data-q-row-id], tr, .ring-2, .outline-2, .is-sheet-editing').forEach(stripScreenHighlight);
  return node;
}

/** Updates Persian page-number & total-pages strings inside a cloned school header. */
function updateHeaderPageNumbers(headerEl: HTMLElement, pageNum: number, totalPages: number): void {
  const pageFa = toFaDigits(pageNum);
  const totalFa = toFaDigits(totalPages);
  const walker = document.createTreeWalker(headerEl, NodeFilter.SHOW_TEXT);
  let cur: Node | null = walker.nextNode();
  while (cur) {
    const val = cur.nodeValue;
    if (val && val.includes('صفحه')) {
      let next = val;
      // "صفحه ۱ از ۳"
      next = next.replace(
        /صفحه\s*[۰-۹0-9]+\s*از\s*[۰-۹0-9]+/g,
        `صفحه ${pageFa} از ${totalFa}`
      );
      // "تعداد صفحه : ۳" or "تعداد صفحه: ۳"
      next = next.replace(
        /(تعداد\s*صفحه\s*:\s*)[۰-۹0-9]+/g,
        `$1${totalFa}`
      );
      // "صفحه: ۱" or "صفحه : ۱" (avoid matching "تعداد صفحه:")
      next = next.replace(
        /(^|[^\u0600-\u06FF])(صفحه\s*:\s*)[۰-۹0-9]+/g,
        `$1$2${pageFa}`
      );
      if (next !== val) {
        cur.nodeValue = next;
      }
    }
    cur = walker.nextNode();
  }
}

async function captureElementCanvas(
  el: HTMLElement,
  pixelRatio: number,
  fixedWidth?: number,
  fixedHeight?: number
): Promise<HTMLCanvasElement> {
  const width = Math.ceil(fixedWidth ?? (el.offsetWidth || el.scrollWidth));
  const height = Math.ceil(fixedHeight ?? Math.max(el.offsetHeight, el.scrollHeight));
  const commonOpts = {
    pixelRatio,
    backgroundColor: '#ffffff',
    width,
    height,
    cacheBust: false,
    filter: (node: HTMLElement) => {
      if (node && node.classList && node.classList.contains('no-print')) {
        return false;
      }
      return true;
    },
    style: {
      margin: '0',
      transform: 'none',
      boxShadow: 'none',
      border: 'none',
      borderRadius: '0',
    },
  };

  try {
    return await toCanvas(el, commonOpts);
  } catch {
    return await toCanvas(el, {
      ...commonOpts,
      skipFonts: true,
    });
  }
}

function sliceCanvasRegion(
  source: HTMLCanvasElement,
  sy: number,
  sh: number
): HTMLCanvasElement {
  const slice = document.createElement('canvas');
  slice.width = source.width;
  slice.height = sh;
  const ctx = slice.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, slice.width, slice.height);
    ctx.drawImage(source, 0, sy, source.width, sh, 0, 0, source.width, sh);
  }
  return slice;
}

/** Collects safe vertical DOM break coordinates (in CSS px relative to sheetEl top). */
function collectSafeBreakOffsetsPx(sheetEl: HTMLElement): number[] {
  const sheetRect = sheetEl.getBoundingClientRect();
  const candidates = sheetEl.querySelectorAll<HTMLElement>(
    'tr, [data-q-row-id], .ak-row, .ak-item, .ak-card, .ak-section, .sh-row, .print-avoid-break, tbody > tr, .space-y-3 > div, .space-y-2 > div'
  );
  const offsets = new Set<number>();
  candidates.forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.height > 4 && r.bottom > sheetRect.top + 4) {
      offsets.add(Math.round(r.bottom - sheetRect.top));
    }
  });
  return Array.from(offsets).sort((a, b) => a - b);
}

/**
 * Renders a tall non-exam (or oversized single-question) sheet into crisp A4 PDF pages
 * slicing ONLY at safe DOM element boundaries and preserving exact 10mm top & bottom A4 margins.
 */
async function addTallSheetWithSmartBreaks(
  pdf: jsPDF,
  sheetEl: HTMLElement,
  pageWidthPx: number,
  pxPerMm: number,
  pixelRatio: number,
  hasAddedPages: () => boolean,
  onPageAdded: () => void
): Promise<void> {
  // Remove vertical padding on the continuous strip so WE apply exact 10mm top & 10mm bottom margins on EVERY page
  sheetEl.style.height = 'auto';
  sheetEl.style.minHeight = '0';
  sheetEl.style.paddingTop = '0';
  sheetEl.style.paddingBottom = '0';
  sheetEl.style.paddingLeft = '12mm';
  sheetEl.style.paddingRight = '12mm';
  await waitFrames(1);

  const breakPointsCss = collectSafeBreakOffsetsPx(sheetEl);
  const totalCssH = Math.ceil(Math.max(sheetEl.offsetHeight, sheetEl.scrollHeight));
  const canvas = await captureElementCanvas(sheetEl, pixelRatio, pageWidthPx, totalCssH);
  if (canvas.width <= 0 || canvas.height <= 0) return;

  const scaleY = canvas.height / Math.max(1, totalCssH);
  const maxContentCssH = Math.floor(PRINTABLE_HEIGHT_MM * pxPerMm) - 2;

  let curCssY = 0;
  while (curCssY < totalCssH) {
    const remainingCss = totalCssH - curCssY;
    if (curCssY > 0 && remainingCss < 10) break;

    let nextCssY = Math.min(totalCssH, curCssY + maxContentCssH);
    if (nextCssY < totalCssH) {
      // Find the highest safe DOM boundary strictly after curCssY + 35% of page height and <= curCssY + maxContentCssH
      const minAcceptable = curCssY + Math.floor(maxContentCssH * 0.25);
      let bestBreak = -1;
      for (let b = breakPointsCss.length - 1; b >= 0; b--) {
        const bp = breakPointsCss[b];
        if (bp <= nextCssY && bp > minAcceptable) {
          bestBreak = bp;
          break;
        }
      }
      if (bestBreak > curCssY) {
        nextCssY = bestBreak;
      }
    }

    const sliceStartPx = Math.round(curCssY * scaleY);
    const sliceEndPx = Math.min(canvas.height, Math.round(nextCssY * scaleY));
    const sliceH = Math.max(1, sliceEndPx - sliceStartPx);

    const sliceCanvas = sliceCanvasRegion(canvas, sliceStartPx, sliceH);
    const sliceImg = sliceCanvas.toDataURL('image/png');
    const sliceHeightMm = (sliceH * A4_WIDTH_MM) / canvas.width;

    if (hasAddedPages()) pdf.addPage('a4', 'portrait');
    pdf.addImage(
      sliceImg,
      'PNG',
      0,
      MARGIN_Y_MM,
      A4_WIDTH_MM,
      Math.min(PRINTABLE_HEIGHT_MM, sliceHeightMm),
      undefined,
      'FAST'
    );
    onPageAdded();

    if (nextCssY <= curCssY) break;
    curCssY = nextCssY;
  }
}

function createExportOverlay(): {
  overlay: HTMLDivElement;
  setStatus: (text: string) => void;
} {
  const overlay = document.createElement('div');
  overlay.className = 'no-print';
  overlay.setAttribute('dir', 'rtl');
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.42);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;font-family:"Vazirmatn",Tahoma,sans-serif;';
  const card = document.createElement('div');
  card.style.cssText =
    'background:#ffffff;color:#0f172a;border:1px solid #cbd5e1;border-radius:14px;padding:18px 24px;box-shadow:0 20px 50px rgba(15,23,42,0.28);text-align:center;min-width:280px;max-width:90vw;';
  const title = document.createElement('div');
  title.style.cssText = 'font-size:14px;font-weight:800;color:#0f172a;margin-bottom:6px;';
  title.textContent = 'در حال صفحه‌بندی و ساخت PDF استاندارد A4...';
  const sub = document.createElement('div');
  sub.style.cssText = 'font-size:12px;color:#475569;font-variant-numeric:tabular-nums;';
  sub.textContent = 'اندازه‌گیری دقیق ارتفاع سوالات و حاشیه‌های چاپ';
  card.appendChild(title);
  card.appendChild(sub);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
  return {
    overlay,
    setStatus: (text: string) => {
      sub.textContent = text;
    },
  };
}

interface PlannedExamPage {
  pageNumber: number;
  showSchoolHeader: boolean;
  showTitleRow: boolean;
  showFooterRow: boolean;
  rowIndices: number[];
}

/**
 * Builds a clean, print-standard A4 sheet shell element (`210mm` exact width, `10mm 12mm` margins).
 */
function createA4SheetShell(
  sourceSheet: HTMLElement,
  dirAttr: string,
  exactHeightPx?: number
): HTMLDivElement {
  const shell = document.createElement('div');
  shell.setAttribute('dir', dirAttr || 'rtl');
  shell.className = sourceSheet.className
    .replace(/\bborder[^\s]*/g, '')
    .replace(/\bshadow[^\s]*/g, '')
    .replace(/\brounded[^\s]*/g, '')
    .replace(/\bmx-auto\b/g, '')
    .trim();
  shell.style.cssText = [
    'position:relative',
    'width:210mm',
    exactHeightPx ? `height:${exactHeightPx}px` : 'min-height:297mm',
    'padding:10mm 12mm',
    'margin:0',
    'box-sizing:border-box',
    'background:#ffffff',
    'color:#000000',
    'border:none',
    'border-radius:0',
    'box-shadow:none',
    'overflow:visible',
  ].join(';') + ';';
  return shell;
}

/**
 * Exports rendered A4 sheet DOM elements directly into a crisp, print-standard A4 PDF:
 * - For Exam Papers: performs REAL DOM height measurement & exact A4 re-pagination so
 *   NO question is ever split across pages, NO half-empty orphan pages appear, every page has
 *   exact 10mm top/bottom & 12mm left/right margins, closed 1px borders, repeated headers/titles,
 *   and accurate Persian page numbers.
 * - For Answer Keys & Student Answer Sheets: uses exact 210mm staging + safe DOM-boundary slicing
 *   with exact 10mm top/bottom & 12mm left/right print margins.
 */
export async function exportStandardSheetsToPdf(
  options: ExportSheetPdfOptions
): Promise<void> {
  const root: ParentNode = options.container || document;
  const sourceSheets = Array.from(
    root.querySelectorAll<HTMLElement>('.print-sheet, .exam-sheet-page')
  );

  if (sourceSheets.length === 0) {
    throw new Error('برگه قابل خروجی برای ساخت PDF یافت نشد.');
  }

  const pixelRatio = options.pixelRatio ?? 2.4;

  // Ensure fonts are loaded before measuring DOM heights
  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  } catch {
    // ignore
  }

  const { overlay, setStatus } = createExportOverlay();

  // Mount staging host at (0, 0) behind the overlay so every browser paints images & fonts at full fidelity
  const stageHost = document.createElement('div');
  stageHost.setAttribute('dir', 'rtl');
  stageHost.style.cssText =
    'position:fixed;top:0;left:0;width:210mm;margin:0;padding:0;background:#ffffff;z-index:99998;pointer-events:none;box-sizing:border-box;';

  // Propagate exam font CSS variables from source container
  const examStack = root.querySelector<HTMLElement>('[data-pdf-exam-stack="1"], .print-sheets-stack');
  if (examStack) {
    const cs = getComputedStyle(examStack);
    const faVar = cs.getPropertyValue('--exam-fa-font').trim();
    const enVar = cs.getPropertyValue('--exam-en-font').trim();
    if (faVar) stageHost.style.setProperty('--exam-fa-font', faVar);
    if (enVar) stageHost.style.setProperty('--exam-en-font', enVar);
  }
  document.body.appendChild(stageHost);
  document.documentElement.classList.add('is-pdf-exporting');

  try {
    await waitFrames(2);

    const pageWidthPx = stageHost.offsetWidth || 794;
    const pxPerMm = pageWidthPx / A4_WIDTH_MM;
    const pageHeightPx = Math.round(pxPerMm * A4_HEIGHT_MM);
    const printableHeightPx = Math.floor(pxPerMm * PRINTABLE_HEIGHT_MM) - 3;

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });
    let addedPages = 0;

    // Detect if this is a standard exam paper with question rows we can re-paginate with real DOM heights
    const allQuestionNodes = Array.from(
      root.querySelectorAll<HTMLElement>('[data-q-row-id]')
    );
    const firstTable = root.querySelector<HTMLTableElement>('table[data-pdf-qtable="1"]');
    const firstModernList = root.querySelector<HTMLElement>('[data-pdf-modern-list="1"]');
    const canRepaginateExam =
      allQuestionNodes.length > 0 && (Boolean(firstTable) || Boolean(firstModernList));

    if (canRepaginateExam) {
      const firstSheet = sourceSheets[0];
      const tpl = examStack?.getAttribute('data-pdf-template') || 'classic';
      const isDoubleFrame = tpl === 'formal_double_frame';
      const showHeaderBase =
        (examStack?.getAttribute('data-pdf-show-header') ?? '1') === '1' && tpl !== 'none';
      const repeatTitleEvery =
        (examStack?.getAttribute('data-pdf-repeat-title-every') ?? '1') === '1';
      const rawRepeatMode = examStack?.getAttribute('data-pdf-header-repeat-mode');
      const headerRepeatMode: 'first' | 'all' | 'odd' =
        rawRepeatMode === 'all' || rawRepeatMode === 'odd' || rawRepeatMode === 'first'
          ? rawRepeatMode
          : (examStack?.getAttribute('data-pdf-repeat-header-odd') ?? '0') === '1'
            ? 'odd'
            : 'first';

      const headerSource = root.querySelector<HTMLElement>('[data-pdf-header="1"]');
      const footerSource = root.querySelector<HTMLElement>('[data-pdf-footer="1"]');
      const isTableMode = Boolean(firstTable);
      const theadSource = firstTable?.querySelector('thead') ?? null;
      const colgroupSource = firstTable?.querySelector('colgroup') ?? null;
      const modernWrapSource = root.querySelector<HTMLElement>('[data-pdf-modern-wrap="1"]');

      // --- PASS 1: Real DOM Measurement Pass at exact 210mm width ---
      stageHost.innerHTML = '';
      const measureSheet = createA4SheetShell(firstSheet, firstSheet.getAttribute('dir') || 'rtl');
      measureSheet.style.height = 'auto';
      measureSheet.style.minHeight = '0';

      let measureHeaderClone: HTMLElement | null = null;
      let measureTheadClone: HTMLElement | null = null;
      let measureFooterClone: HTMLElement | null = null;
      const measureRowClones: HTMLElement[] = [];

      const mountTarget = document.createElement('div');
      if (isDoubleFrame) {
        mountTarget.style.cssText = 'border:1.5px solid #000;padding:3px;';
        const innerF = document.createElement('div');
        innerF.style.cssText = 'border:1px solid #000;';
        mountTarget.appendChild(innerF);
      }
      const contentMount = isDoubleFrame ? (mountTarget.firstElementChild as HTMLElement) : mountTarget;

      if (headerSource && showHeaderBase) {
        measureHeaderClone = sanitizeClonedNode(headerSource.cloneNode(true) as HTMLElement);
        contentMount.appendChild(measureHeaderClone);
      }

      if (isTableMode && firstTable) {
        const mTbl = document.createElement('table');
        mTbl.className = firstTable.className;
        mTbl.style.width = '100%';
        mTbl.style.borderCollapse = 'collapse';
        if (colgroupSource) mTbl.appendChild(colgroupSource.cloneNode(true));
        if (theadSource) {
          measureTheadClone = sanitizeClonedNode(theadSource.cloneNode(true) as HTMLElement);
          mTbl.appendChild(measureTheadClone);
        }
        const mTbody = document.createElement('tbody');
        allQuestionNodes.forEach((row) => {
          const clone = sanitizeClonedNode(row.cloneNode(true) as HTMLElement);
          mTbody.appendChild(clone);
          measureRowClones.push(clone);
        });
        if (footerSource) {
          measureFooterClone = sanitizeClonedNode(footerSource.cloneNode(true) as HTMLElement);
          mTbody.appendChild(measureFooterClone);
        }
        mTbl.appendChild(mTbody);
        contentMount.appendChild(mTbl);
      } else {
        const mWrap = document.createElement('div');
        if (modernWrapSource) mWrap.className = modernWrapSource.className;
        const mList = document.createElement('div');
        allQuestionNodes.forEach((item) => {
          const clone = sanitizeClonedNode(item.cloneNode(true) as HTMLElement);
          mList.appendChild(clone);
          measureRowClones.push(clone);
        });
        mWrap.appendChild(mList);
        if (footerSource) {
          measureFooterClone = sanitizeClonedNode(footerSource.cloneNode(true) as HTMLElement);
          mWrap.appendChild(measureFooterClone);
        }
        contentMount.appendChild(mWrap);
      }

      measureSheet.appendChild(mountTarget);
      stageHost.appendChild(measureSheet);

      await waitForImages(measureSheet);
      await waitFrames(2);

      const headerH = measureHeaderClone
        ? Math.ceil(measureHeaderClone.getBoundingClientRect().height)
        : 0;
      const theadH = measureTheadClone
        ? Math.ceil(measureTheadClone.getBoundingClientRect().height)
        : 0;
      const footerH = measureFooterClone
        ? Math.ceil(measureFooterClone.getBoundingClientRect().height)
        : 0;
      const doubleFrameExtraH = isDoubleFrame ? 32 : 0;

      const rowHeights = measureRowClones.map((el) => {
        const rect = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const mb = parseFloat(cs.marginBottom || '0') || 0;
        const mt = parseFloat(cs.marginTop || '0') || 0;
        return Math.ceil(rect.height + mb + mt);
      });

      // --- PASS 2: Greedy Exact A4 Page Packing (zero split questions, zero orphan gaps) ---
      const plannedPages: PlannedExamPage[] = [];
      let pageNum = 1;

      const startPage = (num: number): { page: PlannedExamPage; used: number } => {
        const isFirst = num === 1;
        const isOdd = num % 2 === 1;
        const showSchoolHeader =
          Boolean(headerSource) &&
          showHeaderBase &&
          (headerRepeatMode === 'all' ? true : headerRepeatMode === 'odd' ? isOdd : isFirst);
        const showTitleRow =
          Boolean(theadSource) &&
          (repeatTitleEvery
            ? true
            : headerRepeatMode === 'all'
              ? true
              : headerRepeatMode === 'odd'
                ? isOdd
                : isFirst);
        const used =
          doubleFrameExtraH +
          (showSchoolHeader ? headerH : 0) +
          (showTitleRow ? theadH : 0) +
          2; // 2px table top/bottom border allowance
        return {
          page: {
            pageNumber: num,
            showSchoolHeader,
            showTitleRow,
            showFooterRow: false,
            rowIndices: [],
          },
          used,
        };
      };

      let active = startPage(pageNum);
      for (let i = 0; i < rowHeights.length; i++) {
        const rH = rowHeights[i];
        const isLast = i === rowHeights.length - 1;
        const needed = rH + (isLast ? footerH : 0);

        if (active.page.rowIndices.length > 0 && active.used + needed > printableHeightPx) {
          plannedPages.push(active.page);
          pageNum += 1;
          active = startPage(pageNum);
        }

        active.page.rowIndices.push(i);
        active.used += rH;
      }

      active.page.showFooterRow = true;
      plannedPages.push(active.page);

      const totalPages = plannedPages.length;

      // --- PASS 3: Render & Capture Each Exact A4 Page ---
      for (let pIdx = 0; pIdx < totalPages; pIdx++) {
        const plan = plannedPages[pIdx];
        setStatus(`در حال رندر صفحه ${toFaDigits(pIdx + 1)} از ${toFaDigits(totalPages)}...`);

        stageHost.innerHTML = '';
        const pageEl = createA4SheetShell(firstSheet, firstSheet.getAttribute('dir') || 'rtl', pageHeightPx);

        const buildHeaderClone = (): HTMLElement | null => {
          if (!plan.showSchoolHeader || !headerSource) return null;
          const hc = sanitizeClonedNode(headerSource.cloneNode(true) as HTMLElement);
          updateHeaderPageNumbers(hc, plan.pageNumber, totalPages);
          return hc;
        };

        const containerBox = document.createElement('div');
        let innerTarget: HTMLElement = containerBox;

        if (isDoubleFrame) {
          const topPageNum = document.createElement('div');
          topPageNum.style.cssText =
            'text-align:left;font-size:11px;font-weight:700;color:#1e293b;margin-bottom:4px;';
          topPageNum.textContent = `صفحه ${toFaDigits(plan.pageNumber)} از ${toFaDigits(totalPages)}`;
          containerBox.appendChild(topPageNum);

          const outerFrame = document.createElement('div');
          outerFrame.style.cssText = 'border:1.5px solid #000000;padding:3px;';
          const innerFrame = document.createElement('div');
          innerFrame.style.cssText = 'border:1px solid #000000;';
          outerFrame.appendChild(innerFrame);
          containerBox.appendChild(outerFrame);
          innerTarget = innerFrame;
        }

        const hdrClone = buildHeaderClone();

        if (isTableMode && firstTable) {
          if (hdrClone) innerTarget.appendChild(hdrClone);

          const tbl = document.createElement('table');
          tbl.className = firstTable.className;
          tbl.style.width = '100%';
          tbl.style.borderCollapse = 'collapse';
          if (isDoubleFrame) {
            tbl.style.borderTop = '1px solid #000000';
            tbl.style.borderLeft = 'none';
            tbl.style.borderRight = 'none';
            tbl.style.borderBottom = 'none';
          } else {
            tbl.style.borderLeft = '1px solid #000000';
            tbl.style.borderRight = '1px solid #000000';
            tbl.style.borderBottom = '1px solid #000000';
            tbl.style.borderTop = plan.showSchoolHeader ? 'none' : '1px solid #000000';
          }

          if (colgroupSource) tbl.appendChild(colgroupSource.cloneNode(true));
          if (plan.showTitleRow && theadSource) {
            tbl.appendChild(sanitizeClonedNode(theadSource.cloneNode(true) as HTMLElement));
          }

          const tbody = document.createElement('tbody');
          plan.rowIndices.forEach((rowIdx, idxInPage) => {
            const trClone = sanitizeClonedNode(allQuestionNodes[rowIdx].cloneNode(true) as HTMLElement);
            const isVeryLastRow = !plan.showFooterRow && idxInPage === plan.rowIndices.length - 1;
            trClone.classList.toggle('q-row-last', isVeryLastRow);
            Array.from(trClone.children).forEach((cell) => {
              if (cell instanceof HTMLElement) {
                cell.style.borderBottom = isVeryLastRow ? 'none' : '1px solid #000000';
              }
            });
            tbody.appendChild(trClone);
          });

          if (plan.showFooterRow && footerSource) {
            const ftrClone = sanitizeClonedNode(footerSource.cloneNode(true) as HTMLElement);
            Array.from(ftrClone.children).forEach((cell) => {
              if (cell instanceof HTMLElement) {
                cell.style.borderBottom = 'none';
              }
            });
            tbody.appendChild(ftrClone);
          }

          tbl.appendChild(tbody);
          innerTarget.appendChild(tbl);
        } else {
          const mWrap = document.createElement('div');
          if (modernWrapSource) mWrap.className = modernWrapSource.className;
          if (hdrClone) mWrap.appendChild(hdrClone);
          const mList = document.createElement('div');
          plan.rowIndices.forEach((rowIdx) => {
            const itemClone = sanitizeClonedNode(allQuestionNodes[rowIdx].cloneNode(true) as HTMLElement);
            mList.appendChild(itemClone);
          });
          mWrap.appendChild(mList);
          if (plan.showFooterRow && footerSource) {
            mWrap.appendChild(sanitizeClonedNode(footerSource.cloneNode(true) as HTMLElement));
          }
          innerTarget.appendChild(mWrap);
        }

        pageEl.appendChild(containerBox);
        stageHost.appendChild(pageEl);
        await waitForImages(pageEl);
        await waitFrames(1);

        // Verify natural height: if a single giant question overflowed 297mm, slice safely with 10mm margins
        const naturalH = Math.ceil(pageEl.scrollHeight);
        if (naturalH > pageHeightPx * 1.02) {
          await addTallSheetWithSmartBreaks(
            pdf,
            pageEl,
            pageWidthPx,
            pxPerMm,
            pixelRatio,
            () => addedPages > 0,
            () => {
              addedPages += 1;
            }
          );
        } else {
          const captureH = Math.max(pageHeightPx, naturalH);
          pageEl.style.height = `${captureH}px`;
          const canvas = await captureElementCanvas(pageEl, pixelRatio, pageWidthPx, captureH);
          if (canvas.width > 0 && canvas.height > 0) {
            if (addedPages > 0) pdf.addPage('a4', 'portrait');
            const imgData = canvas.toDataURL('image/png');
            pdf.addImage(imgData, 'PNG', 0, 0, A4_WIDTH_MM, A4_HEIGHT_MM, undefined, 'FAST');
            addedPages += 1;
          }
        }
      }
    } else {
      // --- Non-Exam Sheets (Answer Key, Student Answer Sheet, Listening, etc.) ---
      for (let i = 0; i < sourceSheets.length; i++) {
        setStatus(`در حال آماده‌سازی صفحه ${toFaDigits(i + 1)} از ${toFaDigits(sourceSheets.length)}...`);
        const src = sourceSheets[i];

        stageHost.innerHTML = '';
        const clone = sanitizeClonedNode(src.cloneNode(true) as HTMLElement);
        clone.style.width = '210mm';
        clone.style.margin = '0';
        clone.style.border = 'none';
        clone.style.borderRadius = '0';
        clone.style.boxShadow = 'none';
        clone.style.background = '#ffffff';
        clone.style.boxSizing = 'border-box';
        if (!clone.style.padding) {
          clone.style.padding = '10mm 12mm';
        }
        stageHost.appendChild(clone);
        await waitForImages(clone);
        await waitFrames(2);

        const naturalH = Math.ceil(Math.max(clone.offsetHeight, clone.scrollHeight));
        if (naturalH <= pageHeightPx * 1.025) {
          const captureH = Math.max(pageHeightPx, naturalH);
          const canvas = await captureElementCanvas(clone, pixelRatio, pageWidthPx, captureH);
          if (canvas.width > 0 && canvas.height > 0) {
            if (addedPages > 0) pdf.addPage('a4', 'portrait');
            const imgData = canvas.toDataURL('image/png');
            const drawH = Math.min(A4_HEIGHT_MM, (canvas.height * A4_WIDTH_MM) / canvas.width);
            pdf.addImage(imgData, 'PNG', 0, 0, A4_WIDTH_MM, drawH, undefined, 'FAST');
            addedPages += 1;
          }
        } else {
          await addTallSheetWithSmartBreaks(
            pdf,
            clone,
            pageWidthPx,
            pxPerMm,
            pixelRatio,
            () => addedPages > 0,
            () => {
              addedPages += 1;
            }
          );
        }
      }
    }

    if (addedPages === 0) {
      throw new Error('هیچ صفحه‌ای برای ذخیره در PDF تولید نشد.');
    }

    setStatus('در حال ذخیره فایل PDF...');
    pdf.save(sanitizePdfFilename(options.fileName));
  } finally {
    document.documentElement.classList.remove('is-pdf-exporting');
    if (stageHost.parentNode) stageHost.parentNode.removeChild(stageHost);
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
  }
}
