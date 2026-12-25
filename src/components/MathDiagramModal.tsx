import React, { useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import {
  ArrowDownUp,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Maximize2,
  Plus,
  RotateCcw,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type { QuestionImage } from '../types/examBuilder';
import { StyledSelect } from './StyledSelect';
import {
  ELEMENTS_1_20,
  PLOT_CANVAS_H,
  PLOT_CANVAS_W,
  canvasToQuestionImage,
  computeParabolaInfo,
  drawAdvancedPlot,
  drawBohrAtom,
  drawGeometryShape,
  drawNumberLine,
  drawPhysicsDiagram,
  formatPlotEquationLatex,
  getPlotTransform,
  round2,
  toFaPlotNum,
  type AdvancedPlotConfig,
  type AdvancedPlotMode,
  type ChemistryConfig,
  type DiagramKind,
  type GeometryConfig,
  type NumberLineConfig,
  type PhysicsConfig,
} from '../utils/mathDiagramGenerator';

interface MathDiagramModalProps {
  open: boolean;
  onClose: () => void;
  onInsertImage: (image: QuestionImage) => void;
  targetLabel?: string;
}

const DEFAULT_PLOT_CFG: AdvancedPlotConfig = {
  mode: 'parabola',
  a: 1,
  b: 0,
  c: 0,
  customExpr: 'sin(x)',
  xMin: -4,
  xMax: 4,
  yMin: -4,
  yMax: 4,
  showGrid: true,
  showVertex: true,
  showRoots: true,
  persianDigits: true,
  curveColor: '#1d4ed8',
  labelText: '',
  extraEquations: [],
  dashedLines: [],
  points: [],
};

const EXTRA_COLORS = ['#059669', '#dc2626', '#7c3aed', '#d97706', '#0284c7'];

export const MathDiagramModal: React.FC<MathDiagramModalProps> = ({
  open,
  onClose,
  onInsertImage,
  targetLabel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [kind, setKind] = useState<DiagramKind>('function');

  const [plotCfg, setPlotCfg] = useState<AdvancedPlotConfig>(DEFAULT_PLOT_CFG);
  const [history, setHistory] = useState<AdvancedPlotConfig[]>([]);
  const [clickAddPoint, setClickAddPoint] = useState(false);
  const [draggingTarget, setDraggingTarget] = useState<string | null>(null);
  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number } | null>(null);

  // Accordion panels
  const [openEqPanel, setOpenEqPanel] = useState(true);
  const [openExtraPanel, setOpenExtraPanel] = useState(false);
  const [openDashedPanel, setOpenDashedPanel] = useState(false);
  const [openPointsPanel, setOpenPointsPanel] = useState(true);

  // New sub-item inputs
  const [newExtraExpr, setNewExtraExpr] = useState('x + 1');
  const [newDashedAxis, setNewDashedAxis] = useState<'x' | 'y'>('x');
  const [newDashedVal, setNewDashedVal] = useState('2');
  const [newPtName, setNewPtName] = useState('A');
  const [newPtX, setNewPtX] = useState('1');
  const [newPtY, setNewPtY] = useState('1');

  const [geoCfg, setGeoCfg] = useState<GeometryConfig>({
    shape: 'right-triangle',
    labelA: '4 cm',
    labelB: '3 cm',
    labelC: '5 cm',
    labelD: '',
    angleLabel: '37°',
  });

  const [numCfg, setNumCfg] = useState<NumberLineConfig>({
    min: -5,
    max: 5,
    start: -2,
    end: 3,
    startClosed: true,
    endClosed: false,
    rayMode: 'segment',
  });

  const [phyCfg, setPhyCfg] = useState<PhysicsConfig>({
    preset: 'series-circuit',
    val1: 'R1 = 4 Ω',
    val2: 'R2 = 6 Ω',
    val3: 'V = 20 V',
  });

  const [chemCfg, setChemCfg] = useState<ChemistryConfig>({
    atomicNumber: 6,
  });

  const updatePlot = (updater: (prev: AdvancedPlotConfig) => AdvancedPlotConfig, pushHist = true) => {
    setPlotCfg((prev) => {
      if (pushHist) {
        setHistory((h) => [...h.slice(-24), prev]);
      }
      return updater(prev);
    });
  };

  const handleUndo = () => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const last = h[h.length - 1];
      setPlotCfg(last);
      return h.slice(0, -1);
    });
  };

  const parabolaInfo = useMemo(
    () => computeParabolaInfo(plotCfg.a, plotCfg.b, plotCfg.c),
    [plotCfg.a, plotCfg.b, plotCfg.c]
  );

  const renderedEquationHtml = useMemo(() => {
    const tex = formatPlotEquationLatex(plotCfg);
    try {
      return katex.renderToString(tex, { throwOnError: false, displayMode: false });
    } catch {
      return tex;
    }
  }, [plotCfg]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    if (kind === 'function') {
      drawAdvancedPlot(canvasRef.current, plotCfg, { highlightTarget: draggingTarget });
    } else if (kind === 'geometry') {
      drawGeometryShape(canvasRef.current, geoCfg);
    } else if (kind === 'numberline') {
      drawNumberLine(canvasRef.current, numCfg);
    } else if (kind === 'physics') {
      drawPhysicsDiagram(canvasRef.current, phyCfg);
    } else {
      drawBohrAtom(canvasRef.current, chemCfg);
    }
  }, [open, kind, plotCfg, draggingTarget, geoCfg, numCfg, phyCfg, chemCfg]);

  if (!open) return null;

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { px: 0, py: 0, mx: 0, my: 0 };
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * PLOT_CANVAS_W;
    const py = ((e.clientY - rect.top) / rect.height) * PLOT_CANVAS_H;
    const { fromX, fromY } = getPlotTransform(plotCfg);
    return { px, py, mx: fromX(px), my: fromY(py) };
  };

  const nextPointLetter = (existing: number) => {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    return letters[existing % letters.length];
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (kind !== 'function') return;
    const { px, py, mx, my } = getCanvasPoint(e);
    const { toX, toY } = getPlotTransform(plotCfg);

    // Click-to-add point mode
    if (clickAddPoint) {
      const snappedX = Math.round(mx * 2) / 2;
      const snappedY = Math.round(my * 2) / 2;
      const name = nextPointLetter(plotCfg.points.length);
      updatePlot((prev) => ({
        ...prev,
        points: [
          ...prev.points.slice(0, 29),
          {
            id: `pt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            name,
            x: snappedX,
            y: snappedY,
            color: '#dc2626',
          },
        ],
      }));
      setNewPtName(nextPointLetter(plotCfg.points.length + 1));
      setClickAddPoint(false);
      return;
    }

    // Check hit on existing points
    for (let i = plotCfg.points.length - 1; i >= 0; i--) {
      const pt = plotCfg.points[i];
      if (Math.hypot(px - toX(pt.x), py - toY(pt.y)) <= 14) {
        setHistory((h) => [...h.slice(-24), plotCfg]);
        setDraggingTarget(pt.id);
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }

    // Check hit on parabola vertex
    if (plotCfg.mode === 'parabola' && plotCfg.showVertex && Math.abs(plotCfg.a) > 1e-6) {
      const vx = toX(parabolaInfo.h);
      const vy = toY(parabolaInfo.k);
      if (Math.hypot(px - vx, py - vy) <= 16) {
        setHistory((h) => [...h.slice(-24), plotCfg]);
        setDraggingTarget('vertex');
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (kind !== 'function') return;
    const { mx, my } = getCanvasPoint(e);
    const sx = Math.round(mx * 2) / 2;
    const sy = Math.round(my * 2) / 2;
    setCursorCoords({ x: sx, y: sy });

    if (!draggingTarget) return;

    if (draggingTarget === 'vertex') {
      // Keep a fixed, compute b = -2ah, c = ah^2 + k
      updatePlot(
        (prev) => {
          const a = Math.abs(prev.a) < 0.05 ? 1 : prev.a;
          const b = round2(-2 * a * sx);
          const c = round2(a * sx * sx + sy);
          return { ...prev, a, b, c };
        },
        false
      );
    } else {
      updatePlot(
        (prev) => ({
          ...prev,
          points: prev.points.map((p) => (p.id === draggingTarget ? { ...p, x: sx, y: sy } : p)),
        }),
        false
      );
    }
  };

  const handleCanvasPointerUp = () => {
    setDraggingTarget(null);
  };

  const setVertexCoord = (axis: 'h' | 'k', val: number) => {
    if (!Number.isFinite(val)) return;
    const a = Math.abs(plotCfg.a) < 0.05 ? 1 : plotCfg.a;
    const h = axis === 'h' ? val : parabolaInfo.h;
    const k = axis === 'k' ? val : parabolaInfo.k;
    updatePlot((prev) => ({
      ...prev,
      a,
      b: round2(-2 * a * h),
      c: round2(a * h * h + k),
    }));
  };

  const handleFitAllPoints = () => {
    const xs: number[] = [-3, 3];
    const ys: number[] = [-3, 3];
    if (plotCfg.mode === 'parabola' && Math.abs(plotCfg.a) > 1e-6) {
      xs.push(parabolaInfo.h - 2, parabolaInfo.h + 2);
      ys.push(parabolaInfo.k - 2, parabolaInfo.k + 2);
      parabolaInfo.roots.forEach((r) => xs.push(r - 1, r + 1));
    }
    plotCfg.points.forEach((p) => {
      xs.push(p.x - 1, p.x + 1);
      ys.push(p.y - 1, p.y + 1);
    });
    plotCfg.dashedLines.forEach((d) => {
      if (d.axis === 'x') xs.push(d.value - 1, d.value + 1);
      else ys.push(d.value - 1, d.value + 1);
    });
    updatePlot((prev) => ({
      ...prev,
      xMin: Math.floor(Math.min(...xs)),
      xMax: Math.ceil(Math.max(...xs)),
      yMin: Math.floor(Math.min(...ys)),
      yMax: Math.ceil(Math.max(...ys)),
    }));
  };

  const handleInsert = () => {
    if (!canvasRef.current) return;
    const labelMap: Record<DiagramKind, string> = {
      function: 'نمودار ریاضی',
      geometry: 'شکل هندسی',
      numberline: 'محور اعداد',
      physics: 'شکل فیزیک',
      chemistry: 'مدل اتمی',
    };
    const img = canvasToQuestionImage(canvasRef.current, labelMap[kind]);
    onInsertImage(img);
    onClose();
  };

  return (
    <div
      className="no-print app-chrome fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-3"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="رسم نمودار و شکل علمی"
    >
      <div
        dir="rtl"
        className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[93vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span>رسم نمودار و شکل علمی</span>
                {targetLabel && (
                  <span className="text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-md">
                    مقصد: {targetLabel}
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                نوع نمودار را انتخاب کنید و ضرایب را تغییر دهید یا رأس و نقطه‌ها را مستقیم روی صفحه بکشید.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {kind === 'function' && (
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200/70 rounded-lg disabled:opacity-40 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>واگرد</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Diagram Category Bar */}
        <div className="grid grid-cols-5 gap-1 p-1.5 bg-slate-100 border-b border-slate-200 text-[11px] font-semibold">
          {(
            [
              ['function', 'رسم نمودار (سهمی، خط، تابع)'],
              ['geometry', 'شکل هندسی'],
              ['numberline', 'محور اعداد'],
              ['physics', 'مدار و نیرو'],
              ['chemistry', 'مدل اتمی بور'],
            ] as Array<[DiagramKind, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setKind(id)}
              className={`py-1.5 px-2 rounded-lg transition-colors cursor-pointer ${
                kind === id
                  ? 'bg-white text-indigo-700 shadow-sm border border-indigo-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        {kind === 'function' ? (
          <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 text-xs bg-slate-50/50">
            {/* RIGHT COLUMN (Controls in RTL) */}
            <div className="lg:col-span-6 space-y-3">
              {/* Mode Switcher */}
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    ['parabola', 'سهمی', 'y = ax² + bx + c'],
                    ['line', 'خط', 'y = bx + c'],
                    ['custom', 'تابع دلخواه', 'f(x)'],
                    ['points', 'محور و نقطه', '(x, y)'],
                  ] as Array<[AdvancedPlotMode, string, string]>
                ).map(([m, title, sub]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updatePlot((p) => ({ ...p, mode: m }))}
                    className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                      plotCfg.mode === m
                        ? 'bg-indigo-50/80 border-indigo-500 text-indigo-800 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="font-bold text-[12px]">{title}</div>
                    <div dir="ltr" className="text-[10px] font-courier opacity-80 mt-0.5">
                      {sub}
                    </div>
                  </button>
                ))}
              </div>

              {/* Equation Accordion */}
              {plotCfg.mode !== 'points' && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenEqPanel((v) => !v)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 font-bold text-slate-800 bg-slate-50/70 hover:bg-slate-100/70 cursor-pointer"
                  >
                    <span>تنظیمات معادله</span>
                    {openEqPanel ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>

                  {openEqPanel && (
                    <div className="p-3.5 space-y-3 border-t border-slate-100">
                      {plotCfg.mode === 'parabola' && (
                        <>
                          {/* a, b, c steppers */}
                          <div className="grid grid-cols-3 gap-2">
                            {(
                              [
                                ['a', 'a دهانه و جهت', 0.5],
                                ['b', 'b جابه‌جایی افقی', 1],
                                ['c', 'c عرض از مبدأ', 1],
                              ] as Array<['a' | 'b' | 'c', string, number]>
                            ).map(([key, label, step]) => (
                              <div key={key} className="space-y-1">
                                <label className="block text-[11px] font-semibold text-slate-600">{label}</label>
                                <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden bg-slate-50">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updatePlot((p) => ({ ...p, [key]: round2(p[key] + step) }))
                                    }
                                    className="px-2 py-1.5 hover:bg-slate-200 font-bold text-slate-700 cursor-pointer"
                                  >
                                    +
                                  </button>
                                  <input
                                    type="number"
                                    step={step}
                                    dir="ltr"
                                    value={plotCfg[key]}
                                    onChange={(e) => {
                                      const v = parseFloat(e.target.value);
                                      if (Number.isFinite(v)) updatePlot((p) => ({ ...p, [key]: v }));
                                    }}
                                    className="w-full bg-white text-center py-1.5 font-bold text-slate-800 focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updatePlot((p) => ({ ...p, [key]: round2(p[key] - step) }))
                                    }
                                    className="px-2 py-1.5 hover:bg-slate-200 font-bold text-slate-700 cursor-pointer"
                                  >
                                    −
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Parabola quick presets */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] text-slate-500">نمونه‌ها:</span>
                            {[
                              { lbl: 'y = x²', a: 1, b: 0, c: 0 },
                              { lbl: 'y = −x² + 4', a: -1, b: 0, c: 4 },
                              { lbl: 'دو ریشه', a: 1, b: -2, c: -3 },
                              { lbl: 'یک ریشه', a: 1, b: -2, c: 1 },
                              { lbl: 'بدون ریشه', a: 1, b: 0, c: 2 },
                            ].map((pr) => (
                              <button
                                key={pr.lbl}
                                type="button"
                                onClick={() =>
                                  updatePlot((p) => ({ ...p, a: pr.a, b: pr.b, c: pr.c }))
                                }
                                className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-300 border border-slate-200 rounded-lg text-[11px] font-semibold cursor-pointer"
                              >
                                {pr.lbl}
                              </button>
                            ))}
                          </div>

                          {/* Vertex x, y direct inputs */}
                          <div className="grid grid-cols-2 gap-2.5">
                            <div className="space-y-1">
                              <label className="text-[11px] text-slate-600">مختصات x رأس (h)</label>
                              <input
                                type="number"
                                step="0.5"
                                dir="ltr"
                                value={parabolaInfo.h}
                                onChange={(e) => setVertexCoord('h', parseFloat(e.target.value))}
                                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-center font-semibold"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] text-slate-600">مختصات y رأس (k)</label>
                              <input
                                type="number"
                                step="0.5"
                                dir="ltr"
                                value={parabolaInfo.k}
                                onChange={(e) => setVertexCoord('k', parseFloat(e.target.value))}
                                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-center font-semibold"
                              />
                            </div>
                          </div>

                          {/* Width slider & Flip direction */}
                          <div className="space-y-2 pt-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-semibold text-slate-700">
                                ضریب |a| (پهنای سهمی): {toFaPlotNum(Math.abs(plotCfg.a), true)}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updatePlot((p) => ({
                                    ...p,
                                    a: p.a === 0 ? -1 : round2(-p.a),
                                  }))
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[11px] font-bold cursor-pointer"
                              >
                                <ArrowDownUp className="w-3 h-3" />
                                <span>{plotCfg.a >= 0 ? 'تغییر جهت به پایین' : 'تغییر جهت به بالا'}</span>
                              </button>
                            </div>
                            <input
                              type="range"
                              min={0.1}
                              max={4}
                              step={0.1}
                              value={Math.min(4, Math.max(0.1, Math.abs(plotCfg.a)))}
                              onChange={(e) => {
                                const mag = parseFloat(e.target.value);
                                const sign = plotCfg.a < 0 ? -1 : 1;
                                updatePlot((p) => ({ ...p, a: round2(sign * mag) }), false);
                              }}
                              className="w-full accent-indigo-600"
                            />
                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={plotCfg.showVertex}
                                  onChange={(e) => updatePlot((p) => ({ ...p, showVertex: e.target.checked }))}
                                  className="accent-indigo-600"
                                />
                                <span>نمایش نقطه رأس V</span>
                              </label>
                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={plotCfg.showRoots}
                                  onChange={(e) => updatePlot((p) => ({ ...p, showRoots: e.target.checked }))}
                                  className="accent-indigo-600"
                                />
                                <span>نمایش ریشه‌ها</span>
                              </label>
                            </div>
                          </div>
                        </>
                      )}

                      {plotCfg.mode === 'line' && (
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-2 gap-2.5">
                            <div className="space-y-1">
                              <label className="text-[11px] font-semibold text-slate-600">شیب خط (b)</label>
                              <input
                                type="number"
                                step="0.5"
                                dir="ltr"
                                value={plotCfg.b}
                                onChange={(e) => updatePlot((p) => ({ ...p, b: parseFloat(e.target.value) || 0 }))}
                                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-center font-bold"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-semibold text-slate-600">عرض از مبدأ (c)</label>
                              <input
                                type="number"
                                step="0.5"
                                dir="ltr"
                                value={plotCfg.c}
                                onChange={(e) => updatePlot((p) => ({ ...p, c: parseFloat(e.target.value) || 0 }))}
                                className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-center font-bold"
                              />
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { lbl: 'y = x', b: 1, c: 0 },
                              { lbl: 'y = 2x + 1', b: 2, c: 1 },
                              { lbl: 'y = −x + 2', b: -1, c: 2 },
                              { lbl: 'خط افقی y = 2', b: 0, c: 2 },
                            ].map((pr) => (
                              <button
                                key={pr.lbl}
                                type="button"
                                onClick={() => updatePlot((p) => ({ ...p, b: pr.b, c: pr.c }))}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 rounded-lg border border-slate-200 text-[11px] font-semibold cursor-pointer"
                              >
                                {pr.lbl}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {plotCfg.mode === 'custom' && (
                        <div className="space-y-2.5">
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-slate-700">ضابطه تابع f(x):</label>
                            <input
                              type="text"
                              dir="ltr"
                              value={plotCfg.customExpr}
                              onChange={(e) => updatePlot((p) => ({ ...p, customExpr: e.target.value }))}
                              placeholder="sin(x), abs(x)-1, 2/x, x^3"
                              className="w-full border border-slate-300 rounded-lg px-3 py-1.5 font-courier text-sm"
                            />
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              ['سینوس', '2*sin(x)'],
                              ['کسینوس', '2*cos(x)'],
                              ['قدر مطلق', 'abs(x) - 1'],
                              ['درجه سه', '0.5*x^3 - x'],
                              ['هموگرافیک', '2/x'],
                              ['رادیکالی', 'sqrt(x + 2)'],
                              ['نمایی', 'exp(x) - 2'],
                              ['لگاریتمی', 'ln(x + 3)'],
                            ].map(([lbl, expr]) => (
                              <button
                                key={expr}
                                type="button"
                                onClick={() => updatePlot((p) => ({ ...p, customExpr: expr }))}
                                className="px-2 py-1 bg-slate-100 hover:bg-indigo-50 text-slate-700 rounded-lg border border-slate-200 text-[11px] cursor-pointer"
                              >
                                {lbl}: <span dir="ltr" className="font-courier">{expr}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Extra Overlay Equations */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenExtraPanel((v) => !v)}
                  className="w-full flex items-center justify-between px-3.5 py-2 font-bold text-slate-800 bg-slate-50/70 hover:bg-slate-100/70 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <span>معادله‌های دیگر (روی همان نمودار)</span>
                    <span className="px-1.5 py-0.5 text-[10px] rounded bg-slate-200 text-slate-700">
                      {toFaPlotNum(plotCfg.extraEquations.length, true)}
                    </span>
                  </span>
                  {openExtraPanel ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openExtraPanel && (
                  <div className="p-3 space-y-2 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        dir="ltr"
                        value={newExtraExpr}
                        onChange={(e) => setNewExtraExpr(e.target.value)}
                        placeholder="مثلاً: 2*x - 1"
                        className="flex-1 border border-slate-300 rounded-lg px-2.5 py-1.5 font-courier text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newExtraExpr.trim()) return;
                          const color = EXTRA_COLORS[plotCfg.extraEquations.length % EXTRA_COLORS.length];
                          updatePlot((p) => ({
                            ...p,
                            extraEquations: [
                              ...p.extraEquations,
                              { id: `eq-${Date.now()}`, expr: newExtraExpr.trim(), color },
                            ],
                          }));
                          setNewExtraExpr('');
                        }}
                        className="px-2.5 py-1.5 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {plotCfg.extraEquations.map((eq) => (
                      <div
                        key={eq.id}
                        className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full" style={{ background: eq.color }} />
                          <span dir="ltr" className="font-courier font-semibold text-slate-800">
                            y = {eq.expr}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updatePlot((p) => ({
                              ...p,
                              extraEquations: p.extraEquations.filter((x) => x.id !== eq.id),
                            }))
                          }
                          className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Dashed Reference Lines */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenDashedPanel((v) => !v)}
                  className="w-full flex items-center justify-between px-3.5 py-2 font-bold text-slate-800 bg-slate-50/70 hover:bg-slate-100/70 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <span>خط‌چین‌ها (مجانب / محور تقارن)</span>
                    <span className="px-1.5 py-0.5 text-[10px] rounded bg-slate-200 text-slate-700">
                      {toFaPlotNum(plotCfg.dashedLines.length, true)}
                    </span>
                  </span>
                  {openDashedPanel ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openDashedPanel && (
                  <div className="p-3 space-y-2 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <select
                        value={newDashedAxis}
                        onChange={(e) => setNewDashedAxis(e.target.value as 'x' | 'y')}
                        className="border border-slate-300 rounded-lg px-2 py-1.5 font-bold bg-white"
                      >
                        <option value="x">عمودی (x = ...)</option>
                        <option value="y">افقی (y = ...)</option>
                      </select>
                      <input
                        type="number"
                        step="0.5"
                        dir="ltr"
                        value={newDashedVal}
                        onChange={(e) => setNewDashedVal(e.target.value)}
                        className="w-20 border border-slate-300 rounded-lg px-2 py-1.5 text-center font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const v = parseFloat(newDashedVal);
                          if (!Number.isFinite(v)) return;
                          updatePlot((p) => ({
                            ...p,
                            dashedLines: [
                              ...p.dashedLines,
                              { id: `dl-${Date.now()}`, axis: newDashedAxis, value: v, color: '#64748b' },
                            ],
                          }));
                        }}
                        className="px-2.5 py-1.5 bg-indigo-600 text-white rounded-lg font-bold hover:bg-indigo-700 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {plotCfg.dashedLines.map((dl) => (
                      <div
                        key={dl.id}
                        className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1"
                      >
                        <span dir="ltr" className="font-courier font-semibold">
                          {dl.axis} = {dl.value}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updatePlot((p) => ({
                              ...p,
                              dashedLines: p.dashedLines.filter((d) => d.id !== dl.id),
                            }))
                          }
                          className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Points Panel */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenPointsPanel((v) => !v)}
                  className="w-full flex items-center justify-between px-3.5 py-2 font-bold text-slate-800 bg-slate-50/70 hover:bg-slate-100/70 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <span>نقطه‌ها</span>
                    <span className="px-1.5 py-0.5 text-[10px] rounded bg-slate-200 text-slate-700">
                      {toFaPlotNum(plotCfg.points.length, true)} / ۳۰
                    </span>
                  </span>
                  {openPointsPanel ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {openPointsPanel && (
                  <div className="p-3 space-y-2 border-t border-slate-100">
                    <div className="grid grid-cols-12 gap-1.5 items-end">
                      <div className="col-span-4">
                        <label className="text-[10px] text-slate-500">نام</label>
                        <input
                          type="text"
                          dir="ltr"
                          value={newPtName}
                          onChange={(e) => setNewPtName(e.target.value)}
                          className="w-full border border-slate-300 rounded-lg px-2 py-1 text-center font-bold"
                        />
                      </div>
                      <div className="col-span-3">
                        <label className="text-[10px] text-slate-500">x</label>
                        <input
                          type="number"
                          step="0.5"
                          dir="ltr"
                          value={newPtX}
                          onChange={(e) => setNewPtX(e.target.value)}
                          className="w-full border border-slate-300 rounded-lg px-2 py-1 text-center"
                        />
                      </div>
                      <div className="col-span-3">
                        <label className="text-[10px] text-slate-500">y</label>
                        <input
                          type="number"
                          step="0.5"
                          dir="ltr"
                          value={newPtY}
                          onChange={(e) => setNewPtY(e.target.value)}
                          className="w-full border border-slate-300 rounded-lg px-2 py-1 text-center"
                        />
                      </div>
                      <div className="col-span-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (plotCfg.points.length >= 30) return;
                            const px = parseFloat(newPtX);
                            const py = parseFloat(newPtY);
                            if (!Number.isFinite(px) || !Number.isFinite(py)) return;
                            updatePlot((p) => ({
                              ...p,
                              points: [
                                ...p.points,
                                {
                                  id: `pt-${Date.now()}`,
                                  name: newPtName.trim() || nextPointLetter(p.points.length),
                                  x: px,
                                  y: py,
                                  color: '#dc2626',
                                },
                              ],
                            }));
                            setNewPtName(nextPointLetter(plotCfg.points.length + 1));
                          }}
                          className="w-full py-1.5 bg-indigo-600 text-white rounded-lg flex items-center justify-center hover:bg-indigo-700 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {plotCfg.points.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {plotCfg.points.map((pt) => (
                          <span
                            key={pt.id}
                            className="inline-flex items-center gap-1.5 px-2 py-1 bg-rose-50 border border-rose-200 rounded-lg text-[11px] font-semibold text-rose-900"
                          >
                            <span dir="ltr">
                              {pt.name}({toFaPlotNum(pt.x, true)}, {toFaPlotNum(pt.y, true)})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updatePlot((p) => ({
                                  ...p,
                                  points: p.points.filter((item) => item.id !== pt.id),
                                }))
                              }
                              className="text-rose-500 hover:text-rose-800 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Axis bounds & Grid options */}
              <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="text-[10px] text-slate-500">x از</label>
                    <input
                      type="number"
                      dir="ltr"
                      value={plotCfg.xMin}
                      onChange={(e) => updatePlot((p) => ({ ...p, xMin: Number(e.target.value) }))}
                      className="w-full border border-slate-300 rounded px-1.5 py-1 text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500">x تا</label>
                    <input
                      type="number"
                      dir="ltr"
                      value={plotCfg.xMax}
                      onChange={(e) => updatePlot((p) => ({ ...p, xMax: Number(e.target.value) }))}
                      className="w-full border border-slate-300 rounded px-1.5 py-1 text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500">y از</label>
                    <input
                      type="number"
                      dir="ltr"
                      value={plotCfg.yMin}
                      onChange={(e) => updatePlot((p) => ({ ...p, yMin: Number(e.target.value) }))}
                      className="w-full border border-slate-300 rounded px-1.5 py-1 text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-500">y تا</label>
                    <input
                      type="number"
                      dir="ltr"
                      value={plotCfg.yMax}
                      onChange={(e) => updatePlot((p) => ({ ...p, yMax: Number(e.target.value) }))}
                      className="w-full border border-slate-300 rounded px-1.5 py-1 text-center"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-700 pt-1">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={plotCfg.showGrid}
                      onChange={(e) => updatePlot((p) => ({ ...p, showGrid: e.target.checked }))}
                      className="accent-indigo-600"
                    />
                    <span>خطوط شطرنجی</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={plotCfg.persianDigits}
                      onChange={(e) => updatePlot((p) => ({ ...p, persianDigits: e.target.checked }))}
                      className="accent-indigo-600"
                    />
                    <span>اعداد فارسی روی محور</span>
                  </label>
                </div>
              </div>
            </div>

            {/* LEFT COLUMN (Interactive Canvas + Equation Card) */}
            <div className="lg:col-span-6 flex flex-col gap-3">
              {/* Equation Display Card */}
              <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl px-4 py-3 text-center">
                <div
                  dir="ltr"
                  className="text-xl text-indigo-900 font-bold min-h-[28px]"
                  dangerouslySetInnerHTML={{ __html: renderedEquationHtml }}
                />
                {plotCfg.mode === 'parabola' && Math.abs(plotCfg.a) > 1e-6 && (
                  <div className="text-[11px] text-slate-600 mt-1 flex items-center justify-center gap-3 flex-wrap">
                    <span>
                      رأس: ({toFaPlotNum(parabolaInfo.h, true)} , {toFaPlotNum(parabolaInfo.k, true)})
                    </span>
                    <span>•</span>
                    <span>
                      ریشه:{' '}
                      {parabolaInfo.roots.length === 0
                        ? 'ندارد'
                        : parabolaInfo.roots.map((r) => toFaPlotNum(r, true)).join(' و ')}
                    </span>
                  </div>
                )}
              </div>

              {/* Interactive Canvas Frame */}
              <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col items-center gap-2.5 shadow-xs">
                <canvas
                  ref={canvasRef}
                  onPointerDown={handleCanvasPointerDown}
                  onPointerMove={handleCanvasPointerMove}
                  onPointerUp={handleCanvasPointerUp}
                  onPointerLeave={() => {
                    setDraggingTarget(null);
                    setCursorCoords(null);
                  }}
                  className={`max-w-full h-auto rounded-lg border border-slate-200 touch-none ${
                    clickAddPoint
                      ? 'cursor-crosshair ring-2 ring-indigo-500'
                      : draggingTarget
                        ? 'cursor-grabbing'
                        : 'cursor-grab'
                  }`}
                />

                <div className="w-full flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 px-1">
                  <span dir="ltr" className="font-mono">
                    {cursorCoords
                      ? `X: ${toFaPlotNum(cursorCoords.x, true)} , Y: ${toFaPlotNum(cursorCoords.y, true)}`
                      : 'رأس یا نقطه‌ها را روی نمودار بکشید'}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setClickAddPoint((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        clickAddPoint
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Crosshair className="w-3 h-3" />
                      <span>{clickAddPoint ? 'روی نمودار کلیک کنید...' : '+ افزودن نقطه با کلیک'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleFitAllPoints}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                    >
                      <Maximize2 className="w-3 h-3" />
                      <span>نمایش همه نقطه‌ها</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updatePlot((p) => ({ ...p, xMin: -4, xMax: 4, yMin: -4, yMax: 4 }))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>برگرداندن نما</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 overflow-y-auto space-y-4 text-xs flex-1">
            {kind === 'geometry' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="col-span-2 sm:col-span-4 flex flex-wrap gap-1.5">
                  {(
                    [
                      ['right-triangle', 'مثلث قائم‌الزاویه'],
                      ['triangle', 'مثلث معمولی'],
                      ['circle', 'دایره و شعاع'],
                      ['rectangle', 'مستطیل'],
                      ['trapezoid', 'ذوزنقه و ارتفاع'],
                    ] as Array<[GeometryConfig['shape'], string]>
                  ).map(([s, lbl]) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setGeoCfg({ ...geoCfg, shape: s })}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                        geoCfg.shape === s
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="text-[11px] text-slate-600">برچسب ۱ (ضلع / شعاع)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={geoCfg.labelA}
                    onChange={(e) => setGeoCfg({ ...geoCfg, labelA: e.target.value })}
                    className="w-full border border-slate-300 rounded px-2 py-1 font-courier"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-600">برچسب ۲</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={geoCfg.labelB}
                    onChange={(e) => setGeoCfg({ ...geoCfg, labelB: e.target.value })}
                    className="w-full border border-slate-300 rounded px-2 py-1 font-courier"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-600">برچسب ۳ (وتر / ارتفاع)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={geoCfg.labelC}
                    onChange={(e) => setGeoCfg({ ...geoCfg, labelC: e.target.value })}
                    className="w-full border border-slate-300 rounded px-2 py-1 font-courier"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-600">زاویه (اختیاری)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={geoCfg.angleLabel}
                    onChange={(e) => setGeoCfg({ ...geoCfg, angleLabel: e.target.value })}
                    className="w-full border border-slate-300 rounded px-2 py-1 font-courier"
                  />
                </div>
              </div>
            )}

            {kind === 'numberline' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="text-[11px] text-slate-600">نوع بازه</label>
                  <StyledSelect
                    value={numCfg.rayMode}
                    onChange={(val) =>
                      setNumCfg({ ...numCfg, rayMode: val as NumberLineConfig['rayMode'] })
                    }
                    compact
                    className="w-full"
                    options={[
                      { value: 'segment', label: 'بازه دوطرف محدود' },
                      { value: 'right-ray', label: 'پرتو به سمت ∞+' },
                      { value: 'left-ray', label: 'پرتو به سمت ∞−' },
                    ]}
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-600">ابتدا / انتها محور</label>
                  <div className="grid grid-cols-2 gap-1">
                    <input
                      type="number"
                      value={numCfg.min}
                      onChange={(e) => setNumCfg({ ...numCfg, min: Number(e.target.value) })}
                      className="w-full border border-slate-300 rounded px-1.5 py-1 text-center"
                    />
                    <input
                      type="number"
                      value={numCfg.max}
                      onChange={(e) => setNumCfg({ ...numCfg, max: Number(e.target.value) })}
                      className="w-full border border-slate-300 rounded px-1.5 py-1 text-center"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] text-slate-600">نقطه شروع (چپ)</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      value={numCfg.start}
                      onChange={(e) => setNumCfg({ ...numCfg, start: Number(e.target.value) })}
                      className="w-full border border-slate-300 rounded px-2 py-1 text-center"
                    />
                    <label className="inline-flex items-center gap-1 whitespace-nowrap cursor-pointer">
                      <input
                        type="checkbox"
                        checked={numCfg.startClosed}
                        onChange={(e) => setNumCfg({ ...numCfg, startClosed: e.target.checked })}
                        className="accent-indigo-600"
                      />
                      <span>توپر</span>
                    </label>
                  </div>
                </div>
                <div>
                  <label className="text-[11px] text-slate-600">نقطه پایان (راست)</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      value={numCfg.end}
                      onChange={(e) => setNumCfg({ ...numCfg, end: Number(e.target.value) })}
                      className="w-full border border-slate-300 rounded px-2 py-1 text-center"
                    />
                    <label className="inline-flex items-center gap-1 whitespace-nowrap cursor-pointer">
                      <input
                        type="checkbox"
                        checked={numCfg.endClosed}
                        onChange={(e) => setNumCfg({ ...numCfg, endClosed: e.target.checked })}
                        className="accent-indigo-600"
                      />
                      <span>توپر</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {kind === 'physics' && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['series-circuit', 'مدار متوالی (سری)'],
                      ['parallel-circuit', 'مدار موازی'],
                      ['forces-flat', 'نیروها روی سطح افقی'],
                      ['forces-incline', 'جسم روی سطح شیبدار'],
                    ] as Array<[PhysicsConfig['preset'], string]>
                  ).map(([p, lbl]) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        if (p === 'forces-flat') {
                          setPhyCfg({ preset: p, val1: 'm = 5 kg', val2: 'F = 30 N', val3: 'fk' });
                        } else if (p === 'forces-incline') {
                          setPhyCfg({ preset: p, val1: 'm', val2: 'θ = 30°', val3: 'mg' });
                        } else {
                          setPhyCfg({ preset: p, val1: 'R1 = 4 Ω', val2: 'R2 = 6 Ω', val3: 'V = 20 V' });
                        }
                      }}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                        phyCfg.preset === p
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={phyCfg.val1}
                    onChange={(e) => setPhyCfg({ ...phyCfg, val1: e.target.value })}
                    className="border border-slate-300 rounded px-2 py-1 font-courier"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={phyCfg.val2}
                    onChange={(e) => setPhyCfg({ ...phyCfg, val2: e.target.value })}
                    className="border border-slate-300 rounded px-2 py-1 font-courier"
                  />
                  <input
                    type="text"
                    dir="ltr"
                    value={phyCfg.val3}
                    onChange={(e) => setPhyCfg({ ...phyCfg, val3: e.target.value })}
                    className="border border-slate-300 rounded px-2 py-1 font-courier"
                  />
                </div>
              </div>
            )}

            {kind === 'chemistry' && (
              <div className="flex flex-wrap items-center gap-3">
                <label className="font-semibold text-slate-700">انتخاب عنصر (عدد اتمی ۱ تا ۲۰):</label>
                <StyledSelect
                  value={String(chemCfg.atomicNumber)}
                  onChange={(val) => setChemCfg({ atomicNumber: Number(val) })}
                  className="min-w-[200px] font-semibold"
                  options={ELEMENTS_1_20.map((el) => ({
                    value: String(el.z),
                    label: `${el.z} — ${el.nameFa} (${el.symbol})`,
                  }))}
                />
              </div>
            )}

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex items-center justify-center">
              <canvas
                ref={canvasRef}
                className="max-w-full h-auto bg-white rounded border border-slate-200"
              />
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-slate-200 bg-slate-50">
          <div>
            {kind === 'function' && (
              <button
                type="button"
                onClick={() => updatePlot(() => DEFAULT_PLOT_CFG)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg cursor-pointer"
              >
                شروع دوباره
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              لغو
            </button>
            <button
              type="button"
              onClick={handleInsert}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{targetLabel ? `افزودن به ${targetLabel}` : 'افزودن به سؤال'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
