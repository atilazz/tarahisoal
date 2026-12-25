import type { QuestionImage } from '../types/examBuilder';

export type DiagramKind = 'function' | 'geometry' | 'numberline' | 'physics' | 'chemistry';

export type AdvancedPlotMode = 'parabola' | 'line' | 'custom' | 'points';

export interface ExtraEquation {
  id: string;
  expr: string;
  color: string;
}

export interface DashedRefLine {
  id: string;
  axis: 'x' | 'y';
  value: number;
  color: string;
}

export interface PlotPoint {
  id: string;
  name: string;
  x: number;
  y: number;
  color: string;
}

export interface AdvancedPlotConfig {
  mode: AdvancedPlotMode;
  a: number;
  b: number;
  c: number;
  customExpr: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  showGrid: boolean;
  showVertex: boolean;
  showRoots: boolean;
  persianDigits: boolean;
  curveColor: string;
  labelText: string;
  extraEquations: ExtraEquation[];
  dashedLines: DashedRefLine[];
  points: PlotPoint[];
}

export interface FunctionPlotConfig {
  expression: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  showGrid: boolean;
  labelText: string;
}

export interface GeometryConfig {
  shape: 'right-triangle' | 'triangle' | 'circle' | 'rectangle' | 'trapezoid';
  labelA: string;
  labelB: string;
  labelC: string;
  labelD: string;
  angleLabel: string;
}

export interface NumberLineConfig {
  min: number;
  max: number;
  start: number;
  end: number;
  startClosed: boolean;
  endClosed: boolean;
  rayMode: 'segment' | 'left-ray' | 'right-ray';
}

export interface PhysicsConfig {
  preset: 'series-circuit' | 'parallel-circuit' | 'forces-flat' | 'forces-incline';
  val1: string;
  val2: string;
  val3: string;
}

export interface ChemistryConfig {
  atomicNumber: number;
}

const ELEMENTS_1_20: Array<{ z: number; symbol: string; nameFa: string }> = [
  { z: 1, symbol: 'H', nameFa: 'هیدروژن' },
  { z: 2, symbol: 'He', nameFa: 'هلیوم' },
  { z: 3, symbol: 'Li', nameFa: 'لیتیم' },
  { z: 4, symbol: 'Be', nameFa: 'بریلیم' },
  { z: 5, symbol: 'B', nameFa: 'بور' },
  { z: 6, symbol: 'C', nameFa: 'کربن' },
  { z: 7, symbol: 'N', nameFa: 'نیتروژن' },
  { z: 8, symbol: 'O', nameFa: 'اکسیژن' },
  { z: 9, symbol: 'F', nameFa: 'فلوئور' },
  { z: 10, symbol: 'Ne', nameFa: 'نئون' },
  { z: 11, symbol: 'Na', nameFa: 'سدیم' },
  { z: 12, symbol: 'Mg', nameFa: 'منیزیم' },
  { z: 13, symbol: 'Al', nameFa: 'آلومینیم' },
  { z: 14, symbol: 'Si', nameFa: 'سیلیسیم' },
  { z: 15, symbol: 'P', nameFa: 'فسفر' },
  { z: 16, symbol: 'S', nameFa: 'گوگرد' },
  { z: 17, symbol: 'Cl', nameFa: 'کلر' },
  { z: 18, symbol: 'Ar', nameFa: 'آرگون' },
  { z: 19, symbol: 'K', nameFa: 'پتاسیم' },
  { z: 20, symbol: 'Ca', nameFa: 'کلسیم' },
];

export { ELEMENTS_1_20 };

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toFaPlotNum(val: number | string, usePersian = true): string {
  const numStr =
    typeof val === 'number'
      ? Number.isInteger(val)
        ? String(val)
        : String(Math.round(val * 100) / 100)
      : val;
  if (!usePersian) return numStr;
  return numStr.replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]).replace(/-/g, '−');
}

export function round2(v: number): number {
  const r = Math.round(v * 100) / 100;
  return Object.is(r, -0) ? 0 : r;
}

export function computeParabolaInfo(a: number, b: number, c: number): {
  h: number;
  k: number;
  roots: number[];
  delta: number;
} {
  if (Math.abs(a) < 1e-6) {
    const roots = Math.abs(b) > 1e-6 ? [round2(-c / b)] : [];
    return { h: 0, k: round2(c), roots, delta: 0 };
  }
  const h = round2(-b / (2 * a));
  const k = round2(a * h * h + b * h + c);
  const delta = b * b - 4 * a * c;
  let roots: number[] = [];
  if (Math.abs(delta) < 1e-6) {
    roots = [h];
  } else if (delta > 0) {
    const sq = Math.sqrt(delta);
    const r1 = round2((-b - sq) / (2 * a));
    const r2 = round2((-b + sq) / (2 * a));
    roots = [r1, r2].sort((x, y) => x - y);
  }
  return { h, k, roots, delta };
}

export function formatPlotEquationLatex(cfg: AdvancedPlotConfig): string {
  if (cfg.mode === 'points') {
    return cfg.points.length > 0
      ? cfg.points.map((p) => `${p.name}(${round2(p.x)}, ${round2(p.y)})`).join(',\\; ')
      : '(x, y)';
  }
  if (cfg.mode === 'custom') {
    return `y = ${cfg.customExpr || 'x^2'}`;
  }
  if (cfg.mode === 'line') {
    const b = round2(cfg.b);
    const c = round2(cfg.c);
    const parts: string[] = [];
    if (b !== 0) {
      if (b === 1) parts.push('x');
      else if (b === -1) parts.push('-x');
      else parts.push(`${b}x`);
    }
    if (c !== 0 || parts.length === 0) {
      if (parts.length > 0 && c > 0) parts.push(`+ ${c}`);
      else if (parts.length > 0 && c < 0) parts.push(`- ${Math.abs(c)}`);
      else parts.push(`${c}`);
    }
    return `y = ${parts.join(' ')}`;
  }
  // parabola
  const a = round2(cfg.a);
  const b = round2(cfg.b);
  const c = round2(cfg.c);
  const parts: string[] = [];
  if (a !== 0) {
    if (a === 1) parts.push('x^2');
    else if (a === -1) parts.push('-x^2');
    else parts.push(`${a}x^2`);
  }
  if (b !== 0) {
    const absB = Math.abs(b);
    const coef = absB === 1 ? '' : String(absB);
    if (parts.length > 0) parts.push(b > 0 ? `+ ${coef}x` : `- ${coef}x`);
    else parts.push(b > 0 ? `${coef}x` : `-${coef}x`);
  }
  if (c !== 0 || parts.length === 0) {
    if (parts.length > 0) parts.push(c > 0 ? `+ ${c}` : `- ${Math.abs(c)}`);
    else parts.push(`${c}`);
  }
  return `y = ${parts.join(' ')}`;
}

export function formatPlotEquationPlain(cfg: AdvancedPlotConfig): string {
  return formatPlotEquationLatex(cfg)
    .replace(/x\^2/g, 'x²')
    .replace(/x\^3/g, 'x³')
    .replace(/\\;/g, ' ');
}

/**
 * Safe recursive-descent math expression evaluator for f(x) plotting (no eval/Function).
 * Supports +, -, *, /, ^, parentheses, x, pi, e, sin, cos, tan, abs, sqrt, ln, log, exp.
 */
export function evaluateSafeMathExpression(expr: string, xVal: number): number {
  const s = expr
    .toLowerCase()
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/−/g, '-')
    .replace(/\s+/g, '')
    .replace(/(\d)(x|\()/g, '$1*$2')
    .replace(/(\))(x|\d|\()/g, '$1*$2');

  let pos = 0;

  const parseExpr = (): number => {
    let val = parseTerm();
    while (pos < s.length && (s[pos] === '+' || s[pos] === '-')) {
      const op = s[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parsePower();
    while (pos < s.length && (s[pos] === '*' || s[pos] === '/')) {
      const op = s[pos++];
      const rhs = parsePower();
      val = op === '*' ? val * rhs : val / rhs;
    }
    return val;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (pos < s.length && s[pos] === '^') {
      pos++;
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (s[pos] === '+') {
      pos++;
      return parseUnary();
    }
    if (s[pos] === '-') {
      pos++;
      return -parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    if (s[pos] === '(') {
      pos++;
      const v = parseExpr();
      if (s[pos] === ')') pos++;
      return v;
    }

    if (/[0-9.]/.test(s[pos] || '')) {
      const start = pos;
      while (pos < s.length && /[0-9.]/.test(s[pos])) pos++;
      return parseFloat(s.slice(start, pos));
    }

    if (/[a-z]/.test(s[pos] || '')) {
      const start = pos;
      while (pos < s.length && /[a-z]/.test(s[pos])) pos++;
      const ident = s.slice(start, pos);
      if (ident === 'x') return xVal;
      if (ident === 'pi') return Math.PI;
      if (ident === 'e') return Math.E;
      if (s[pos] === '(') {
        pos++;
        const arg = parseExpr();
        if (s[pos] === ')') pos++;
        switch (ident) {
          case 'sin':
            return Math.sin(arg);
          case 'cos':
            return Math.cos(arg);
          case 'tan':
            return Math.tan(arg);
          case 'abs':
            return Math.abs(arg);
          case 'sqrt':
            return Math.sqrt(arg);
          case 'ln':
            return Math.log(arg);
          case 'log':
            return Math.log10(arg);
          case 'exp':
            return Math.exp(arg);
          default:
            return NaN;
        }
      }
    }

    return NaN;
  };

  try {
    const res = parseExpr();
    return Number.isFinite(res) ? res : NaN;
  } catch {
    return NaN;
  }
}

export const PLOT_CANVAS_W = 460;
export const PLOT_CANVAS_H = 420;
export const PLOT_PAD_LEFT = 46;
export const PLOT_PAD_RIGHT = 34;
export const PLOT_PAD_TOP = 38;
export const PLOT_PAD_BOTTOM = 42;

export function getPlotTransform(cfg: Pick<AdvancedPlotConfig, 'xMin' | 'xMax' | 'yMin' | 'yMax'>) {
  const xMin = Math.min(cfg.xMin, cfg.xMax - 1);
  const xMax = Math.max(cfg.xMax, xMin + 1);
  const yMin = Math.min(cfg.yMin, cfg.yMax - 1);
  const yMax = Math.max(cfg.yMax, yMin + 1);
  const plotW = PLOT_CANVAS_W - PLOT_PAD_LEFT - PLOT_PAD_RIGHT;
  const plotH = PLOT_CANVAS_H - PLOT_PAD_TOP - PLOT_PAD_BOTTOM;

  const toX = (x: number) => PLOT_PAD_LEFT + ((x - xMin) / (xMax - xMin)) * plotW;
  const toY = (y: number) => PLOT_PAD_TOP + plotH - ((y - yMin) / (yMax - yMin)) * plotH;
  const fromX = (px: number) => xMin + ((px - PLOT_PAD_LEFT) / plotW) * (xMax - xMin);
  const fromY = (py: number) => yMin + ((PLOT_PAD_TOP + plotH - py) / plotH) * (yMax - yMin);

  return { xMin, xMax, yMin, yMax, plotW, plotH, toX, toY, fromX, fromY };
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color = '#0f172a',
  lineWidth = 2
) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 8;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawAdvancedPlot(
  canvas: HTMLCanvasElement,
  cfg: AdvancedPlotConfig,
  opts?: { highlightTarget?: string | null; isExport?: boolean }
) {
  const W = PLOT_CANVAS_W;
  const H = PLOT_CANVAS_H;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const { xMin, xMax, yMin, yMax, plotW, plotH, toX, toY } = getPlotTransform(cfg);

  const xSpan = xMax - xMin;
  const ySpan = yMax - yMin;
  const xStep = xSpan <= 10 ? 1 : xSpan <= 24 ? 2 : Math.max(1, Math.round(xSpan / 10));
  const yStep = ySpan <= 10 ? 1 : ySpan <= 24 ? 2 : Math.max(1, Math.round(ySpan / 10));

  // Plot frame border
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.strokeRect(PLOT_PAD_LEFT, PLOT_PAD_TOP, plotW, plotH);

  // Grid
  if (cfg.showGrid) {
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    for (let x = Math.ceil(xMin / xStep) * xStep; x <= xMax; x += xStep) {
      const px = toX(x);
      ctx.beginPath();
      ctx.moveTo(px, PLOT_PAD_TOP);
      ctx.lineTo(px, PLOT_PAD_TOP + plotH);
      ctx.stroke();
    }
    for (let y = Math.ceil(yMin / yStep) * yStep; y <= yMax; y += yStep) {
      const py = toY(y);
      ctx.beginPath();
      ctx.moveTo(PLOT_PAD_LEFT, py);
      ctx.lineTo(PLOT_PAD_LEFT + plotW, py);
      ctx.stroke();
    }
  }

  // Axes
  const zeroY = Math.max(PLOT_PAD_TOP, Math.min(PLOT_PAD_TOP + plotH, toY(0)));
  const zeroX = Math.max(PLOT_PAD_LEFT, Math.min(PLOT_PAD_LEFT + plotW, toX(0)));

  if (yMin <= 0 && yMax >= 0) {
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(PLOT_PAD_LEFT, zeroY);
    ctx.lineTo(PLOT_PAD_LEFT + plotW, zeroY);
    ctx.stroke();
  }
  if (xMin <= 0 && xMax >= 0) {
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(zeroX, PLOT_PAD_TOP);
    ctx.lineTo(zeroX, PLOT_PAD_TOP + plotH);
    ctx.stroke();
  }

  // Axis letters x / y
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 13px Vazirmatn, Tahoma, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('x', PLOT_PAD_LEFT + plotW + 10, PLOT_PAD_TOP + plotH + 18);
  ctx.textAlign = 'right';
  ctx.fillText('y', PLOT_PAD_LEFT - 14, PLOT_PAD_TOP + 6);

  // Outer tick labels along bottom and left edges (clean like reference Image 4)
  ctx.font = '11px Vazirmatn, Tahoma, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.textAlign = 'center';
  for (let x = Math.ceil(xMin / xStep) * xStep; x <= xMax; x += xStep) {
    const px = toX(x);
    ctx.fillText(toFaPlotNum(x, cfg.persianDigits), px, PLOT_PAD_TOP + plotH + 18);
  }
  ctx.textAlign = 'right';
  for (let y = Math.ceil(yMin / yStep) * yStep; y <= yMax; y += yStep) {
    const py = toY(y);
    ctx.fillText(toFaPlotNum(y, cfg.persianDigits), PLOT_PAD_LEFT - 8, py + 4);
  }

  // Clipped plot region
  ctx.save();
  ctx.beginPath();
  ctx.rect(PLOT_PAD_LEFT, PLOT_PAD_TOP, plotW, plotH);
  ctx.clip();

  // Dashed reference lines
  for (const dl of cfg.dashedLines) {
    ctx.save();
    ctx.strokeStyle = dl.color || '#64748b';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    if (dl.axis === 'x') {
      const px = toX(dl.value);
      ctx.moveTo(px, PLOT_PAD_TOP);
      ctx.lineTo(px, PLOT_PAD_TOP + plotH);
    } else {
      const py = toY(dl.value);
      ctx.moveTo(PLOT_PAD_LEFT, py);
      ctx.lineTo(PLOT_PAD_LEFT + plotW, py);
    }
    ctx.stroke();
    ctx.restore();

    // Label dashed line
    ctx.fillStyle = dl.color || '#475569';
    ctx.font = 'bold 11px Vazirmatn, Tahoma, sans-serif';
    if (dl.axis === 'x') {
      ctx.textAlign = 'left';
      ctx.fillText(`x = ${toFaPlotNum(dl.value, cfg.persianDigits)}`, toX(dl.value) + 5, PLOT_PAD_TOP + 16);
    } else {
      ctx.textAlign = 'right';
      ctx.fillText(`y = ${toFaPlotNum(dl.value, cfg.persianDigits)}`, PLOT_PAD_LEFT + plotW - 6, toY(dl.value) - 5);
    }
  }

  const plotCurve = (fn: (x: number) => number, color: string, lineWidth = 2.6) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    let penDown = false;
    let prevPy = 0;
    const samples = 420;
    for (let i = 0; i <= samples; i++) {
      const x = xMin + (i / samples) * (xMax - xMin);
      const y = fn(x);
      if (!Number.isFinite(y) || Math.abs(y) > 1e5) {
        penDown = false;
        continue;
      }
      const px = toX(x);
      const py = toY(y);
      if (penDown && Math.abs(py - prevPy) > plotH * 0.9) {
        penDown = false;
      }
      if (!penDown) {
        ctx.moveTo(px, py);
        penDown = true;
      } else {
        ctx.lineTo(px, py);
      }
      prevPy = py;
    }
    ctx.stroke();
  };

  // Extra overlay equations
  for (const eq of cfg.extraEquations) {
    if (!eq.expr.trim()) continue;
    plotCurve((x) => evaluateSafeMathExpression(eq.expr, x), eq.color || '#059669', 2.1);
  }

  // Main curve
  if (cfg.mode === 'parabola') {
    plotCurve((x) => cfg.a * x * x + cfg.b * x + cfg.c, cfg.curveColor || '#1d4ed8', 2.8);
  } else if (cfg.mode === 'line') {
    plotCurve((x) => cfg.b * x + cfg.c, cfg.curveColor || '#1d4ed8', 2.8);
  } else if (cfg.mode === 'custom' && cfg.customExpr.trim()) {
    plotCurve((x) => evaluateSafeMathExpression(cfg.customExpr, x), cfg.curveColor || '#1d4ed8', 2.8);
  }

  // Parabola roots
  if (cfg.mode === 'parabola' && cfg.showRoots && Math.abs(cfg.a) > 1e-6) {
    const info = computeParabolaInfo(cfg.a, cfg.b, cfg.c);
    info.roots.forEach((rx) => {
      if (Math.abs(rx - info.h) < 1e-4 && Math.abs(info.k) < 1e-4 && cfg.showVertex) return;
      const px = toX(rx);
      const py = toY(0);
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#059669';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
  }

  // Parabola vertex marker V(h, k)
  if (cfg.mode === 'parabola' && cfg.showVertex && Math.abs(cfg.a) > 1e-6) {
    const { h, k } = computeParabolaInfo(cfg.a, cfg.b, cfg.c);
    const vx = toX(h);
    const vy = toY(k);
    const isHl = opts?.highlightTarget === 'vertex';
    ctx.beginPath();
    ctx.arc(vx, vy, isHl ? 9 : 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#991b1b';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px Vazirmatn, Tahoma, sans-serif';
    ctx.textAlign = 'left';
    const vText = `V(${toFaPlotNum(h, cfg.persianDigits)}, ${toFaPlotNum(k, cfg.persianDigits)})`;
    ctx.fillText(vText, vx + 10, vy - 10);
  }

  // User points
  for (const pt of cfg.points) {
    const px = toX(pt.x);
    const py = toY(pt.y);
    const isHl = opts?.highlightTarget === pt.id;
    ctx.beginPath();
    ctx.arc(px, py, isHl ? 8 : 6, 0, Math.PI * 2);
    ctx.fillStyle = pt.color || '#dc2626';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px Vazirmatn, Tahoma, sans-serif';
    ctx.textAlign = 'left';
    const lbl = `${pt.name || 'P'}(${toFaPlotNum(pt.x, cfg.persianDigits)}, ${toFaPlotNum(pt.y, cfg.persianDigits)})`;
    ctx.fillText(lbl, px + 9, py - 8);
  }

  ctx.restore();

  // Top-left equation banner above plot frame
  const topLabel = cfg.labelText.trim() || (cfg.mode !== 'points' ? formatPlotEquationPlain(cfg) : '');
  if (topLabel) {
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(topLabel, 12, 22);
  }
}

export function drawFunctionPlot(canvas: HTMLCanvasElement, cfg: FunctionPlotConfig) {
  drawAdvancedPlot(canvas, {
    mode: 'custom',
    a: 1,
    b: 0,
    c: 0,
    customExpr: cfg.expression,
    xMin: cfg.xMin,
    xMax: cfg.xMax,
    yMin: cfg.yMin,
    yMax: cfg.yMax,
    showGrid: cfg.showGrid,
    showVertex: false,
    showRoots: false,
    persianDigits: true,
    curveColor: '#1d4ed8',
    labelText: cfg.labelText,
    extraEquations: [],
    dashedLines: [],
    points: [],
  });
}

export function drawGeometryShape(canvas: HTMLCanvasElement, cfg: GeometryConfig) {
  const W = 380;
  const H = 240;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#0f172a';
  ctx.lineWidth = 2.2;
  ctx.font = 'bold 14px "Courier New", monospace';

  if (cfg.shape === 'right-triangle') {
    const ax = 85;
    const ay = 190;
    const bx = 295;
    const by = 190;
    const cx = 85;
    const cy = 50;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.stroke();

    ctx.lineWidth = 1.5;
    ctx.strokeRect(ax, ay - 16, 16, 16);

    ctx.textAlign = 'center';
    ctx.fillText(cfg.labelA || 'b', (ax + bx) / 2, ay + 20);
    ctx.textAlign = 'right';
    ctx.fillText(cfg.labelB || 'a', ax - 12, (ay + cy) / 2 + 5);
    ctx.textAlign = 'left';
    ctx.fillText(cfg.labelC || 'c', (bx + cx) / 2 + 12, (by + cy) / 2 - 4);
    if (cfg.angleLabel.trim()) {
      ctx.fillStyle = '#0369a1';
      ctx.fillText(cfg.angleLabel, bx - 48, by - 10);
    }
    ctx.fillStyle = '#334155';
    ctx.fillText('A', ax - 16, ay + 14);
    ctx.fillText('B', bx + 8, by + 14);
    ctx.fillText('C', cx - 14, cy - 8);
  } else if (cfg.shape === 'triangle') {
    const ax = 70;
    const ay = 190;
    const bx = 310;
    const by = 190;
    const cx = 190;
    const cy = 42;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText(cfg.labelA || 'a', (ax + bx) / 2, ay + 20);
    ctx.textAlign = 'right';
    ctx.fillText(cfg.labelB || 'b', (ax + cx) / 2 - 12, (ay + cy) / 2);
    ctx.textAlign = 'left';
    ctx.fillText(cfg.labelC || 'c', (bx + cx) / 2 + 12, (by + cy) / 2);
    if (cfg.angleLabel.trim()) {
      ctx.fillStyle = '#0369a1';
      ctx.textAlign = 'center';
      ctx.fillText(cfg.angleLabel, cx, cy + 32);
    }
  } else if (cfg.shape === 'circle') {
    const cx = W / 2;
    const cy = H / 2;
    const r = 82;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0369a1';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + r, cy);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'right';
    ctx.fillText('O', cx - 8, cy + 4);
    ctx.fillStyle = '#0369a1';
    ctx.textAlign = 'center';
    ctx.fillText(cfg.labelA || 'r = 5 cm', cx + r / 2, cy - 10);
  } else if (cfg.shape === 'rectangle') {
    const x = 75;
    const y = 58;
    const rw = 230;
    const rh = 122;
    ctx.strokeRect(x, y, rw, rh);
    ctx.textAlign = 'center';
    ctx.fillText(cfg.labelA || 'L = 8 cm', x + rw / 2, y + rh + 22);
    ctx.textAlign = 'right';
    ctx.fillText(cfg.labelB || 'W = 4 cm', x - 10, y + rh / 2 + 5);
  } else {
    const x1 = 115;
    const x2 = 265;
    const yTop = 58;
    const x3 = 315;
    const x4 = 65;
    const yBot = 182;
    ctx.beginPath();
    ctx.moveTo(x1, yTop);
    ctx.lineTo(x2, yTop);
    ctx.lineTo(x3, yBot);
    ctx.lineTo(x4, yBot);
    ctx.closePath();
    ctx.stroke();

    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#0369a1';
    ctx.beginPath();
    ctx.moveTo(x1, yTop);
    ctx.lineTo(x1, yBot);
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillText(cfg.labelA || 'a', (x1 + x2) / 2, yTop - 10);
    ctx.fillText(cfg.labelB || 'b', (x4 + x3) / 2, yBot + 20);
    ctx.fillStyle = '#0369a1';
    ctx.textAlign = 'left';
    ctx.fillText(cfg.labelC || 'h', x1 + 6, (yTop + yBot) / 2 + 4);
  }
}

export function drawNumberLine(canvas: HTMLCanvasElement, cfg: NumberLineConfig) {
  const W = 440;
  const H = 115;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const min = Math.min(cfg.min, cfg.max - 2);
  const max = Math.max(cfg.max, min + 2);
  const pad = 34;
  const y = 62;
  const toX = (v: number) => pad + ((v - min) / (max - min)) * (W - pad * 2);

  drawArrow(ctx, W / 2, y, W - 12, y, '#0f172a', 1.8);
  drawArrow(ctx, W / 2, y, 12, y, '#0f172a', 1.8);

  ctx.font = '12px Vazirmatn, Tahoma, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  const step = Math.max(1, Math.round((max - min) / 10));
  for (let v = Math.ceil(min); v <= Math.floor(max); v += step) {
    const px = toX(v);
    ctx.beginPath();
    ctx.moveTo(px, y - 5);
    ctx.lineTo(px, y + 5);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillText(toFaPlotNum(v, true), px, y + 24);
  }

  const sX = toX(Math.max(min, Math.min(max, cfg.start)));
  const eX = toX(Math.max(min, Math.min(max, cfg.end)));
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  if (cfg.rayMode === 'segment') {
    ctx.moveTo(sX, y);
    ctx.lineTo(eX, y);
  } else if (cfg.rayMode === 'right-ray') {
    ctx.moveTo(sX, y);
    ctx.lineTo(W - 22, y);
  } else {
    ctx.moveTo(eX, y);
    ctx.lineTo(22, y);
  }
  ctx.stroke();

  const drawEndpoint = (px: number, closed: boolean) => {
    ctx.beginPath();
    ctx.arc(px, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = closed ? '#0284c7' : '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  };

  if (cfg.rayMode === 'segment' || cfg.rayMode === 'right-ray') {
    drawEndpoint(sX, cfg.startClosed);
  }
  if (cfg.rayMode === 'segment' || cfg.rayMode === 'left-ray') {
    drawEndpoint(eX, cfg.endClosed);
  }
}

export function drawPhysicsDiagram(canvas: HTMLCanvasElement, cfg: PhysicsConfig) {
  const W = 420;
  const H = 230;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.font = 'bold 13px "Courier New", monospace';

  const drawResistor = (x: number, y: number, w: number, label: string) => {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x, y - 10, w, 20);
    ctx.strokeRect(x, y - 10, w, 20);
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y - 16);
  };

  if (cfg.preset === 'series-circuit') {
    const left = 80;
    const right = 340;
    const top = 65;
    const bot = 175;
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(130, top);
    ctx.moveTo(190, top);
    ctx.lineTo(230, top);
    ctx.moveTo(290, top);
    ctx.lineTo(right, top);
    ctx.lineTo(right, bot);
    ctx.lineTo(225, bot);
    ctx.moveTo(195, bot);
    ctx.lineTo(left, bot);
    ctx.lineTo(left, top);
    ctx.stroke();

    drawResistor(130, top, 60, cfg.val1 || 'R1 = 4 Ω');
    drawResistor(230, top, 60, cfg.val2 || 'R2 = 6 Ω');

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(225, bot - 16);
    ctx.lineTo(225, bot + 16);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(213, bot - 9);
    ctx.lineTo(213, bot + 9);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(213, bot);
    ctx.lineTo(195, bot);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText(cfg.val3 || 'V = 20 V', 210, bot + 32);
    ctx.fillText('+', 234, bot - 10);
    ctx.fillText('−', 202, bot - 10);
  } else if (cfg.preset === 'parallel-circuit') {
    const left = 85;
    const right = 335;
    const y1 = 55;
    const y2 = 120;
    const bot = 185;
    ctx.beginPath();
    ctx.moveTo(left, y1);
    ctx.lineTo(175, y1);
    ctx.moveTo(245, y1);
    ctx.lineTo(right, y1);
    ctx.moveTo(left, y2);
    ctx.lineTo(175, y2);
    ctx.moveTo(245, y2);
    ctx.lineTo(right, y2);
    ctx.moveTo(left, y1);
    ctx.lineTo(left, bot);
    ctx.lineTo(195, bot);
    ctx.moveTo(225, bot);
    ctx.lineTo(right, bot);
    ctx.lineTo(right, y1);
    ctx.stroke();

    drawResistor(175, y1, 70, cfg.val1 || 'R1 = 6 Ω');
    drawResistor(175, y2, 70, cfg.val2 || 'R2 = 3 Ω');

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(225, bot - 15);
    ctx.lineTo(225, bot + 15);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(212, bot - 8);
    ctx.lineTo(212, bot + 8);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(212, bot);
    ctx.lineTo(195, bot);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText(cfg.val3 || 'V = 12 V', 210, bot + 30);
  } else if (cfg.preset === 'forces-flat') {
    const groundY = 165;
    ctx.beginPath();
    ctx.moveTo(45, groundY);
    ctx.lineTo(375, groundY);
    ctx.stroke();

    const bx = 165;
    const by = 105;
    const bw = 90;
    const bh = 60;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText(cfg.val1 || 'm = 5 kg', bx + bw / 2, by + bh / 2 + 5);

    const cx = bx + bw / 2;
    const cy = by + bh / 2;
    drawArrow(ctx, bx + bw, cy, bx + bw + 80, cy, '#0284c7', 2.4);
    ctx.fillStyle = '#0284c7';
    ctx.fillText(cfg.val2 || 'F = 30 N', bx + bw + 50, cy - 10);
    drawArrow(ctx, bx, cy, bx - 68, cy, '#dc2626', 2.2);
    ctx.fillStyle = '#dc2626';
    ctx.fillText(cfg.val3 || 'fk', bx - 38, cy - 10);
    drawArrow(ctx, cx, by, cx, by - 55, '#0f172a', 2);
    ctx.fillStyle = '#0f172a';
    ctx.fillText('N', cx + 14, by - 42);
    drawArrow(ctx, cx, by + bh, cx, by + bh + 45, '#0f172a', 2);
    ctx.fillText('mg', cx + 18, by + bh + 38);
  } else {
    const x0 = 65;
    const y0 = 190;
    const x1 = 350;
    const y1 = 190;
    const x2 = 350;
    const y2 = 60;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillText(cfg.val2 || 'θ = 30°', x0 + 48, y0 - 10);

    const angle = Math.atan2(y2 - y0, x2 - x0);
    const mx = (x0 + x2) / 2;
    const my = (y0 + y2) / 2;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(angle);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(-30, -38, 60, 38);
    ctx.strokeRect(-30, -38, 60, 38);
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.fillText(cfg.val1 || 'm', 0, -14);
    drawArrow(ctx, 0, -38, 0, -80, '#0284c7', 2);
    ctx.fillStyle = '#0284c7';
    ctx.fillText('N', 12, -68);
    ctx.restore();

    drawArrow(ctx, mx - 5, my - 12, mx - 5, my + 48, '#dc2626', 2);
    ctx.fillStyle = '#dc2626';
    ctx.fillText(cfg.val3 || 'mg', mx + 12, my + 42);
  }
}

export function drawBohrAtom(canvas: HTMLCanvasElement, cfg: ChemistryConfig) {
  const W = 280;
  const H = 250;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const z = Math.max(1, Math.min(20, Math.round(cfg.atomicNumber)));
  const elem = ELEMENTS_1_20[z - 1] || ELEMENTS_1_20[5];

  const capacities = [2, 8, 8, 2];
  const shells: number[] = [];
  let rem = z;
  for (const cap of capacities) {
    if (rem <= 0) break;
    const take = Math.min(rem, cap);
    shells.push(take);
    rem -= take;
  }

  const cx = W / 2;
  const cy = H / 2 - 6;

  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.fillStyle = '#e0f2fe';
  ctx.fill();
  ctx.strokeStyle = '#0369a1';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(elem.symbol, cx, cy + 5);

  shells.forEach((eCount, sIdx) => {
    const r = 42 + sIdx * 23;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    for (let i = 0; i < eCount; i++) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / eCount;
      const ex = cx + r * Math.cos(a);
      const ey = cy + r * Math.sin(a);
      ctx.beginPath();
      ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#0284c7';
      ctx.fill();
    }
  });

  ctx.fillStyle = '#334155';
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`Z = ${z} (${elem.symbol})  [${shells.join(', ')}]`, cx, H - 10);
}

export function canvasToQuestionImage(canvas: HTMLCanvasElement, name: string): QuestionImage {
  const dataUrl = canvas.toDataURL('image/png');
  const comma = dataUrl.indexOf(',');
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : '';
  const sizeBytes = Math.floor((b64.length * 3) / 4);
  return {
    id: `qimg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    dataUrl,
    sizeBytes,
    width: Math.min(260, canvas.width),
    align: 'center',
    caption: '',
    naturalWidth: canvas.width,
    naturalHeight: canvas.height,
  };
}
