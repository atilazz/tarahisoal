import {
  AlignmentType,
  BorderStyle,
  Document,
  HeightRule,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import {
  ExamHeaderConfig,
  ExamQuestion,
  StudentAnswerSheetConfig,
  resolvePersianFont,
} from '../types/examBuilder';
import { toPersianDigits } from './mixedTextHelpers';
import {
  OPTICAL_PALETTES,
  OpticalPalette,
  ResolvedOpticalBox,
  analyzeDescriptiveAnswerRows,
  getOpticalBubbleLabels,
  resolveOpticalSubjectBoxes,
} from './studentAnswerSheetHelpers';
import { buildExamHeaderTableForDocx } from './docxExportStandard';

const BORDER_BLACK = { style: BorderStyle.SINGLE, size: 6, color: '000000' };
const BORDER_THICK = { style: BorderStyle.SINGLE, size: 10, color: '000000' };
const BORDER_NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };

// Usable A4 width with 10mm margins = 10772 twips (~718pt = 190mm)
const PAGE_WIDTH_TWIPS = 10772;
// Standard Word image display width in px (96 DPI: 190mm = 718px -> use 696px for crisp safe fit)
const SHEET_IMG_WIDTH_PX = 696;
const CANVAS_SCALE = 3.5; // ~336 DPI ultra-crisp print quality

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const b64 = dataUrl.split(',')[1] || '';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Renders the Konkoor optical marking guide bar (غلط icons + صحیح oval + pencil + instruction)
 * as a 336-DPI crisp PNG matching Attachment 1 identically.
 */
function renderOpticalGuideBarPng(fontFamily: string): {
  bytes: Uint8Array;
  width: number;
  height: number;
} {
  const w = SHEET_IMG_WIDTH_PX;
  const h = 34;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * CANVAS_SCALE);
  canvas.height = Math.round(h * CANVAS_SCALE);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(CANVAS_SCALE, CANVAS_SCALE);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const cy = h / 2 + 1;
  ctx.fillStyle = '#111111';
  ctx.strokeStyle = '#111111';
  ctx.textBaseline = 'middle';

  // Right-to-left layout:
  // Right: غلط: [5 circles]   صحیح: [filled oval + pencil]   [instruction text]
  let x = w - 6;
  ctx.font = `700 11.5px ${fontFamily}`;
  ctx.textAlign = 'right';
  ctx.fillText('غلط:', x, cy);
  x -= ctx.measureText('غلط:').width + 8;

  const r = 7;
  const drawWrongCircle = (cx: number, type: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#111111';
    ctx.stroke();

    ctx.fillStyle = '#111111';
    ctx.strokeStyle = '#111111';
    if (type === 0) {
      // X mark
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 3.8, cy - 3.8);
      ctx.lineTo(cx + 3.8, cy + 3.8);
      ctx.moveTo(cx + 3.8, cy - 3.8);
      ctx.lineTo(cx - 3.8, cy + 3.8);
      ctx.stroke();
    } else if (type === 1) {
      // Check mark
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 3.8, cy + 0.4);
      ctx.lineTo(cx - 1.1, cy + 3.2);
      ctx.lineTo(cx + 4.2, cy - 2.8);
      ctx.stroke();
    } else if (type === 2) {
      // Center dot
      ctx.beginPath();
      ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 3) {
      // Bottom half filled
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI, false);
      ctx.closePath();
      ctx.fill();
    } else if (type === 4) {
      // Right half filled
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, false);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  for (let i = 0; i < 5; i++) {
    const cx = x - r;
    drawWrongCircle(cx, i);
    x -= r * 2 + 4.5;
  }

  x -= 14;
  ctx.font = `700 11.5px ${fontFamily}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#111111';
  ctx.fillText('صحیح:', x, cy);
  x -= ctx.measureText('صحیح:').width + 8;

  // Pencil + filled pill oval
  const pillW = 19;
  const pillH = 11;
  const pillX = x - pillW - 14;
  const pillY = cy - pillH / 2 + 2;
  drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 5.5);
  ctx.fillStyle = '#111111';
  ctx.fill();

  // Simple crisp pencil tilted toward the pill
  ctx.save();
  ctx.strokeStyle = '#111111';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(pillX + pillW + 1, pillY + 3);
  ctx.lineTo(pillX + pillW + 11, pillY - 7);
  ctx.lineTo(pillX + pillW + 15, pillY - 3);
  ctx.lineTo(pillX + pillW + 5, pillY + 7);
  ctx.lineTo(pillX + pillW - 1, pillY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(pillX + pillW - 1, pillY + 8);
  ctx.lineTo(pillX + pillW + 3.5, pillY + 6.5);
  ctx.lineTo(pillX + pillW + 1, pillY + 3.5);
  ctx.closePath();
  ctx.fillStyle = '#111111';
  ctx.fill();
  ctx.restore();

  x = pillX - 16;
  ctx.font = `600 10.6px ${fontFamily}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#111111';
  ctx.fillText(
    'پاسخ سوالات باید با مداد مشکی نرم و پررنگ در محل مربوطه مطابق نمونه صحیح علامت‌گذاری شود.',
    x,
    cy
  );

  return {
    bytes: dataUrlToUint8Array(canvas.toDataURL('image/png')),
    width: w,
    height: h,
  };
}

/**
 * Renders one Konkoor / Regular Test Optical Subject Box (header + columns + crisp pill bubbles)
 * at 336 DPI PNG so Microsoft Word displays rounded colored pill bubbles identically to Attachment 1.
 */
function renderOpticalSubjectBoxPng(
  box: ResolvedOpticalBox,
  palette: OpticalPalette,
  bubbleLabels: [string, string, string, string],
  fontFamily: string,
  showCenterSquare: boolean
): {
  bytes: Uint8Array;
  width: number;
  height: number;
} {
  // Match Attachment 1 proportions: 5 columns fill full width; 4 columns fill ~82% centered
  const w = SHEET_IMG_WIDTH_PX;
  const boxW = box.columns <= 4 ? Math.round(w * 0.84) : w;
  const startX = Math.round((w - boxW) / 2);

  const maxRows = Math.max(1, ...box.columnChunks.map((c) => c.length));
  const hdrH = 34;
  const rowH = 21.5;
  const padTop = 8;
  const padBottom = 9;
  const bodyH = padTop + maxRows * rowH + padBottom;
  const totalH = hdrH + bodyH + 4;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * CANVAS_SCALE);
  canvas.height = Math.round(totalH * CANVAS_SCALE);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(CANVAS_SCALE, CANVAS_SCALE);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, totalH);

  const bx = startX + 1;
  const by = 1.5;
  const bw = boxW - 2;
  const bh = hdrH + bodyH;

  // Outer colored rounded border
  drawRoundedRectPath(ctx, bx, by, bw, bh, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = palette.border;
  ctx.stroke();

  // Header divider line
  ctx.beginPath();
  ctx.moveTo(bx, by + hdrH);
  ctx.lineTo(bx + bw, by + hdrH);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = palette.border;
  ctx.stroke();

  // Centered bold subject name
  ctx.fillStyle = palette.headerText;
  ctx.font = `800 18px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(toPersianDigits(box.name), bx + bw / 2, by + hdrH / 2 + 1);

  const colW = bw / box.columns;

  // Vertical column dividers (RTL: column 0 is rightmost!)
  for (let c = 1; c < box.columns; c++) {
    const vx = bx + bw - c * colW;
    ctx.beginPath();
    ctx.moveTo(vx, by + hdrH);
    ctx.lineTo(vx, by + bh);
    ctx.lineWidth = 1.15;
    ctx.strokeStyle = palette.border;
    ctx.stroke();
  }

  // Optional tiny registration square on middle vertical divider (matches Attachment 1!)
  if (showCenterSquare && box.columns === 5) {
    const midX = bx + bw - 2 * colW;
    const midY = by + hdrH + bodyH / 2;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.25;
    ctx.fillRect(midX - 4.5, midY - 4.5, 9, 9);
    ctx.strokeRect(midX - 4.5, midY - 4.5, 9, 9);
  }

  // Draw question rows in each column (RTL order: col 0 on the right, col N-1 on the left)
  const bubW = box.columns >= 5 ? 19.5 : 22;
  const bubH = 12.2;
  const bubGap = box.columns >= 5 ? 3.5 : 4.5;
  const totalBubsW = 4 * bubW + 3 * bubGap;

  box.columnChunks.forEach((colNums, ci) => {
    const colRight = bx + bw - ci * colW;
    const colLeft = colRight - colW;
    const innerPadR = 8;
    const innerPadL = 7;

    // Question number sits near the RIGHT edge of the column; 4 bubbles go right-to-left to the LEFT of it
    const numAreaW = 26;
    const bubblesRightEdge = colRight - innerPadR - numAreaW - 4;
    const bubblesStartLeft = Math.max(colLeft + innerPadL, bubblesRightEdge - totalBubsW);

    colNums.forEach((num, ri) => {
      const ry = by + hdrH + padTop + ri * rowH + rowH / 2;

      // Question number (bold black)
      ctx.fillStyle = '#111111';
      ctx.font = `800 12px ${fontFamily}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(toPersianDigits(num), colRight - innerPadR, ry + 0.5);

      // 4 pill bubbles right-to-left: index 0 is rightmost (۱ / الف / a), index 3 is leftmost (۴ / د / d)
      bubbleLabels.forEach((lbl, bi) => {
        const rx = bubblesStartLeft + (3 - bi) * (bubW + bubGap);
        const byTop = ry - bubH / 2;
        drawRoundedRectPath(ctx, rx, byTop, bubW, bubH, bubH / 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = palette.bubbleBorder;
        ctx.stroke();

        ctx.fillStyle = palette.bubbleText;
        ctx.font = `700 ${lbl.length > 1 ? '8' : '9'}px Tahoma, 'Vazirmatn', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, rx + bubW / 2, ry + 0.3);
      });
    });
  });

  return {
    bytes: dataUrlToUint8Array(canvas.toDataURL('image/png')),
    width: w,
    height: Math.round(totalH),
  };
}

/**
 * Renders the bottom black scanner timing marks bar as a crisp PNG.
 */
function renderOpticalTimingMarksPng(): {
  bytes: Uint8Array;
  width: number;
  height: number;
} {
  const w = SHEET_IMG_WIDTH_PX;
  const h = 18;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * CANVAS_SCALE);
  canvas.height = Math.round(h * CANVAS_SCALE);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(CANVAS_SCALE, CANVAS_SCALE);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#111111';
  drawRoundedRectPath(ctx, 16, 4, 18, 10, 4);
  ctx.fill();
  drawRoundedRectPath(ctx, w - 34, 4, 18, 10, 4);
  ctx.fill();

  return {
    bytes: dataUrlToUint8Array(canvas.toDataURL('image/png')),
    width: w,
    height: h,
  };
}

/**
 * Renders an inline MCQ bubble strip for descriptive answer sheet rows (4 empty rounded bubbles).
 */
function renderInlineMcqBubblesPng(
  labels: string[],
  fontFamily: string
): {
  bytes: Uint8Array;
  width: number;
  height: number;
} {
  const bubW = 30;
  const bubH = 20;
  const gap = 10;
  const w = labels.length * bubW + Math.max(0, labels.length - 1) * gap + 6;
  const h = 24;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * CANVAS_SCALE);
  canvas.height = Math.round(h * CANVAS_SCALE);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(CANVAS_SCALE, CANVAS_SCALE);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  // Right-to-left: label 0 on right
  labels.forEach((lbl, idx) => {
    const x = w - 3 - (idx + 1) * bubW - idx * gap;
    const y = (h - bubH) / 2;
    drawRoundedRectPath(ctx, x, y, bubW, bubH, bubH / 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = '#111111';
    ctx.stroke();

    ctx.fillStyle = '#111111';
    ctx.font = `700 ${lbl.length > 1 ? '9.5' : '10.5'}px Tahoma, 'Vazirmatn', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, x + bubW / 2, y + bubH / 2 + 0.3);
  });

  return {
    bytes: dataUrlToUint8Array(canvas.toDataURL('image/png')),
    width: w,
    height: h,
  };
}

export async function downloadStudentAnswerSheetDocx(
  header: ExamHeaderConfig,
  questions: ExamQuestion[],
  config: StudentAnswerSheetConfig,
  fileBaseName = 'پاسخنامه'
): Promise<void> {
  const faFontResolved = resolvePersianFont(header.persianFont);
  const faFontName = faFontResolved.name;
  const canvasFontFamily = `'Vazirmatn', '${faFontName}', Tahoma, sans-serif`;

  const faFont = {
    ascii: faFontName,
    hAnsi: faFontName,
    cs: faFontName,
    eastAsia: faFontName,
    hint: 'cs' as const,
  };

  const faRun = (
    text: string,
    opts?: { bold?: boolean; size?: number; color?: string; rightToLeft?: boolean }
  ) =>
    new TextRun({
      text,
      bold: opts?.bold ?? false,
      size: opts?.size ?? 23,
      color: opts?.color ?? '000000',
      font: faFont,
      rightToLeft: opts?.rightToLeft ?? true,
    });

  const rtlPara = (
    children: (TextRun | ImageRun)[],
    opts?: {
      align?: (typeof AlignmentType)[keyof typeof AlignmentType];
      before?: number;
      after?: number;
      line?: number;
    }
  ) =>
    new Paragraph({
      bidirectional: true,
      alignment: opts?.align ?? AlignmentType.RIGHT,
      spacing: {
        before: opts?.before ?? 20,
        after: opts?.after ?? 20,
        line: opts?.line ?? 260,
      },
      children,
    });

  const docChildren: (Paragraph | Table)[] = [];
  const palette = OPTICAL_PALETTES[config.opticalColor];
  const paletteHex = palette.border.replace('#', '').toUpperCase();
  const sheetTitle = (config.sheetTitle || 'پاسخ‌برگ امتحانی').trim();

  // 1) Header section
  if (config.headerMode === 'logo_exam') {
    docChildren.push(
      buildExamHeaderTableForDocx(
        { ...header, headerTemplate: 'logo_exam' },
        '۱',
        '۱',
        sheetTitle
      )
    );
    docChildren.push(rtlPara([faRun('', { size: 10 })], { before: 15, after: 35 }));
  } else if (config.headerMode === 'exam_header') {
    docChildren.push(buildExamHeaderTableForDocx(header, '۱', '۱', sheetTitle));
    docChildren.push(rtlPara([faRun('', { size: 10 })], { before: 15, after: 35 }));
  } else if (config.headerMode === 'compact') {
    const compactBorderColor = config.mode === 'optical_mcq' ? paletteHex : '000000';
    const compactBorder = { style: BorderStyle.SINGLE, size: 8, color: compactBorderColor };
    const halfW = Math.floor(PAGE_WIDTH_TWIPS / 2);
    const gradeClassField = [
      header.gradeLevel ? `پایه ${header.gradeLevel.replace(/^پایه\s*/, '')}` : '',
      header.className ? `کلاس ${header.className.replace(/^کلاس\s*/, '')}` : '',
      header.fieldOfStudy || '',
    ]
      .filter(Boolean)
      .join(' — ');

    docChildren.push(
      new Table({
        visuallyRightToLeft: true,
        layout: TableLayoutType.FIXED,
        width: { size: PAGE_WIDTH_TWIPS, type: WidthType.DXA },
        borders: {
          top: compactBorder,
          bottom: compactBorder,
          left: compactBorder,
          right: compactBorder,
          insideHorizontal: compactBorder,
          insideVertical: compactBorder,
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                columnSpan: 2,
                width: { size: PAGE_WIDTH_TWIPS, type: WidthType.DXA },
                shading: { type: ShadingType.CLEAR, fill: 'F8FAFC', color: 'auto' },
                margins: { top: 70, bottom: 70, left: 120, right: 120 },
                children: [
                  rtlPara(
                    [
                      faRun(toPersianDigits(sheetTitle), { bold: true, size: 28 }),
                      ...(header.courseName
                        ? [
                            faRun(`   —   ${toPersianDigits(header.courseName)}`, {
                              bold: true,
                              size: 22,
                              color: '334155',
                            }),
                          ]
                        : []),
                    ],
                    { align: AlignmentType.CENTER, before: 0, after: 0 }
                  ),
                ],
              }),
            ],
          }),
          new TableRow({
            children: [
              new TableCell({
                width: { size: halfW, type: WidthType.DXA },
                margins: { top: 55, bottom: 55, left: 110, right: 110 },
                children: [
                  rtlPara([
                    faRun('نام و نام خانوادگی: ', { bold: true, size: 21 }),
                    faRun('........................................', { size: 20 }),
                  ]),
                  rtlPara([
                    faRun('پایه / کلاس / رشته: ', { bold: true, size: 21 }),
                    faRun(toPersianDigits(gradeClassField || '........................'), {
                      size: 20,
                    }),
                  ]),
                ],
              }),
              new TableCell({
                width: { size: PAGE_WIDTH_TWIPS - halfW, type: WidthType.DXA },
                margins: { top: 55, bottom: 55, left: 110, right: 110 },
                children: [
                  rtlPara([
                    faRun('شماره داوطلب / صندلی: ', { bold: true, size: 21 }),
                    faRun('........................', { size: 20 }),
                  ]),
                  rtlPara([
                    faRun('تاریخ آزمون: ', { bold: true, size: 21 }),
                    faRun(toPersianDigits(header.examDate || '..../../..'), {
                      size: 20,
                      rightToLeft: false,
                    }),
                  ]),
                ],
              }),
            ],
          }),
        ],
      })
    );
    docChildren.push(rtlPara([faRun('', { size: 10 })], { before: 15, after: 35 }));
  }

  // 2) Body section
  if (config.mode === 'optical_mcq') {
    const boxes = resolveOpticalSubjectBoxes(header, questions, config);
    const bubbleLabels = getOpticalBubbleLabels(config.opticalBubbleStyle);

    // Ensure web fonts are loaded before painting crisp canvas images
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      try {
        await document.fonts.ready;
      } catch {
        // ignore font loading timeout
      }
    }

    if (config.opticalShowGuide) {
      const guideImg = renderOpticalGuideBarPng(canvasFontFamily);
      docChildren.push(
        rtlPara(
          [
            new ImageRun({
              data: guideImg.bytes,
              type: 'png',
              transformation: { width: guideImg.width, height: guideImg.height },
            }),
          ],
          { align: AlignmentType.CENTER, before: 10, after: 70 }
        )
      );
    }

    boxes.forEach((box, boxIdx) => {
      const boxImg = renderOpticalSubjectBoxPng(
        box,
        palette,
        bubbleLabels,
        canvasFontFamily,
        config.opticalShowTimingMarks
      );
      docChildren.push(
        rtlPara(
          [
            new ImageRun({
              data: boxImg.bytes,
              type: 'png',
              transformation: { width: boxImg.width, height: boxImg.height },
            }),
          ],
          {
            align: AlignmentType.CENTER,
            before: boxIdx === 0 ? 10 : 90,
            after: 60,
          }
        )
      );
    });

    if (config.opticalShowTimingMarks) {
      const timingImg = renderOpticalTimingMarksPng();
      docChildren.push(
        rtlPara(
          [
            new ImageRun({
              data: timingImg.bytes,
              type: 'png',
              transformation: { width: timingImg.width, height: timingImg.height },
            }),
          ],
          { align: AlignmentType.CENTER, before: 40, after: 0 }
        )
      );
    }
  } else {
    // Descriptive Student Blank Answer Sheet (Attachments 2 & 3 style)
    const rows = analyzeDescriptiveAnswerRows(questions);
    const numW = 760;
    const scoreW = config.showScores ? 820 : 0;
    const bodyW = PAGE_WIDTH_TWIPS - numW - scoreW;
    const noCellBorders = {
      top: BORDER_NONE,
      bottom: BORDER_NONE,
      left: BORDER_NONE,
      right: BORDER_NONE,
    };

    const tableRows: TableRow[] = [
      new TableRow({
        tableHeader: true,
        children: [
          new TableCell({
            width: { size: numW, type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 75, bottom: 75, left: 40, right: 40 },
            borders: { bottom: BORDER_THICK },
            children: [
              rtlPara([faRun('ردیف', { bold: true, size: 23 })], {
                align: AlignmentType.CENTER,
                before: 0,
                after: 0,
              }),
            ],
          }),
          new TableCell({
            width: { size: bodyW, type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 75, bottom: 75, left: 90, right: 90 },
            borders: { bottom: BORDER_THICK },
            children: [
              rtlPara([faRun('پاسخ‌برگ', { bold: true, size: 24 })], {
                align: AlignmentType.CENTER,
                before: 0,
                after: 0,
              }),
            ],
          }),
          ...(config.showScores
            ? [
                new TableCell({
                  width: { size: scoreW, type: WidthType.DXA },
                  verticalAlign: VerticalAlign.CENTER,
                  margins: { top: 75, bottom: 75, left: 40, right: 40 },
                  borders: { bottom: BORDER_THICK },
                  children: [
                    rtlPara([faRun('نمره', { bold: true, size: 23 })], {
                      align: AlignmentType.CENTER,
                      before: 0,
                      after: 0,
                    }),
                  ],
                }),
              ]
            : []),
        ],
      }),
    ];

    if (rows.length === 0) {
      tableRows.push(
        new TableRow({
          children: [
            new TableCell({
              columnSpan: config.showScores ? 3 : 2,
              width: { size: PAGE_WIDTH_TWIPS, type: WidthType.DXA },
              margins: { top: 180, bottom: 180, left: 100, right: 100 },
              children: [
                rtlPara([faRun('هنوز سوالی در آزمون ثبت نشده است.', { color: '64748B' })], {
                  align: AlignmentType.CENTER,
                }),
              ],
            }),
          ],
        })
      );
    } else {
      for (const row of rows) {
        const bodyChildren: (Paragraph | Table)[] = [];

        if (row.kind === 'mcq_inline') {
          const bubImg = renderInlineMcqBubblesPng(row.partLabels, canvasFontFamily);
          bodyChildren.push(
            rtlPara(
              [
                faRun('گزینه صحیح را علامت بزنید:     ', { size: 20, color: '334155' }),
                new ImageRun({
                  data: bubImg.bytes,
                  type: 'png',
                  transformation: { width: bubImg.width, height: bubImg.height },
                }),
              ],
              { before: 35, after: 35 }
            )
          );
        } else if (row.kind === 'dotted_parts') {
          // True aligned column grid matching Attachment 2 (الف) ...... ب) ...... پ) ...... ت) ......)
          const cols = Math.max(2, Math.min(4, row.dottedCols));
          const innerW = bodyW - 220;
          const cellW = Math.floor(innerW / cols);
          const dotStr =
            cols >= 4
              ? '.....................'
              : cols === 3
                ? '..............................'
                : '..........................................';

          const gridRows: TableRow[] = [];
          for (let i = 0; i < row.partLabels.length; i += cols) {
            const slice = row.partLabels.slice(i, i + cols);
            const cells: TableCell[] = [];
            for (let c = 0; c < cols; c++) {
              const lbl = slice[c];
              cells.push(
                new TableCell({
                  width: { size: cellW, type: WidthType.DXA },
                  borders: noCellBorders,
                  margins: { top: 45, bottom: 45, left: 40, right: 40 },
                  children: [
                    rtlPara(
                      lbl
                        ? [
                            faRun(`${lbl} `, { bold: true, size: 22 }),
                            faRun(dotStr, { size: 18, color: '475569' }),
                          ]
                        : [faRun('')],
                      { before: 0, after: 0 }
                    ),
                  ],
                })
              );
            }
            gridRows.push(new TableRow({ cantSplit: true, children: cells }));
          }
          bodyChildren.push(
            new Table({
              visuallyRightToLeft: true,
              layout: TableLayoutType.FIXED,
              width: { size: innerW, type: WidthType.DXA },
              borders: {
                top: BORDER_NONE,
                bottom: BORDER_NONE,
                left: BORDER_NONE,
                right: BORDER_NONE,
                insideHorizontal: BORDER_NONE,
                insideVertical: BORDER_NONE,
              },
              rows: gridRows,
            })
          );
        } else if (row.kind === 'stacked_parts') {
          row.partLabels.forEach((lbl) => {
            bodyChildren.push(
              rtlPara([faRun(lbl, { bold: true, size: 22 })], { before: 55, after: 140 })
            );
          });
        } else {
          bodyChildren.push(rtlPara([faRun(' ')], { before: 20, after: 20 }));
        }

        const heightTwips = Math.max(540, Math.round(row.minHeightPx * 15));

        tableRows.push(
          new TableRow({
            cantSplit: true,
            height: { value: heightTwips, rule: HeightRule.ATLEAST },
            children: [
              new TableCell({
                width: { size: numW, type: WidthType.DXA },
                verticalAlign: VerticalAlign.CENTER,
                margins: { top: 60, bottom: 60, left: 40, right: 40 },
                children: [
                  rtlPara([faRun(toPersianDigits(row.num), { bold: true, size: 23 })], {
                    align: AlignmentType.CENTER,
                    before: 0,
                    after: 0,
                  }),
                ],
              }),
              new TableCell({
                width: { size: bodyW, type: WidthType.DXA },
                verticalAlign: VerticalAlign.TOP,
                margins: { top: 65, bottom: 65, left: 100, right: 110 },
                children: bodyChildren,
              }),
              ...(config.showScores
                ? [
                    new TableCell({
                      width: { size: scoreW, type: WidthType.DXA },
                      verticalAlign: VerticalAlign.CENTER,
                      margins: { top: 60, bottom: 60, left: 40, right: 40 },
                      children: [
                        rtlPara(
                          [faRun(toPersianDigits(row.question.score || ''), { bold: true, size: 21 })],
                          { align: AlignmentType.CENTER, before: 0, after: 0 }
                        ),
                      ],
                    }),
                  ]
                : []),
            ],
          })
        );
      }
    }

    if (config.showFooterPageNum) {
      tableRows.push(
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              columnSpan: config.showScores ? 3 : 2,
              width: { size: PAGE_WIDTH_TWIPS, type: WidthType.DXA },
              margins: { top: 55, bottom: 55, left: 80, right: 80 },
              children: [
                rtlPara([faRun('صفحه ۱ از ۱', { bold: true, size: 20 })], {
                  align: AlignmentType.CENTER,
                  before: 0,
                  after: 0,
                }),
              ],
            }),
          ],
        })
      );
    }

    docChildren.push(
      new Table({
        visuallyRightToLeft: true,
        layout: TableLayoutType.FIXED,
        width: { size: PAGE_WIDTH_TWIPS, type: WidthType.DXA },
        borders: {
          top: BORDER_THICK,
          bottom: BORDER_THICK,
          left: BORDER_THICK,
          right: BORDER_THICK,
          insideHorizontal: BORDER_BLACK,
          insideVertical: BORDER_BLACK,
        },
        rows: tableRows,
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4
            margin: { top: 567, bottom: 567, left: 567, right: 567 }, // 10mm
          },
        },
        children: docChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeBase = fileBaseName.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'student-answer-sheet';
  a.href = url;
  a.download = `${safeBase}-پاسخنامه.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
