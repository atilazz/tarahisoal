import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Copy,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type { QuestionImage } from '../types/examBuilder';
import { canvasToQuestionImage } from '../utils/mathDiagramGenerator';
import { toPersianDigits } from '../utils/mixedTextHelpers';

export type ShapeElementKind =
  | 'vector'
  | 'line'
  | 'dashed'
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'angle'
  | 'axes'
  | 'label'
  | 'battery'
  | 'resistor'
  | 'lamp'
  | 'switch'
  | 'capacitor'
  | 'meter';

interface ShapeElement {
  id: string;
  kind: ShapeElementKind;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  color: string;
  label: string;
  dashed?: boolean;
  doubleArrow?: boolean;
}

const CANVAS_W = 540;
const CANVAS_H = 340;
const GRID_STEP = 10;

const SHAPE_COLORS = ['#0f172a', '#1d4ed8', '#b91c1c', '#047857', '#6d28d9'];

const KIND_LABELS: Record<ShapeElementKind, string> = {
  vector: 'بردار',
  line: 'خط / سیم',
  dashed: 'خط‌چین',
  rect: 'مستطیل',
  circle: 'دایره',
  triangle: 'مثلث',
  angle: 'زاویه',
  axes: 'محورها',
  label: 'برچسب',
  battery: 'باتری',
  resistor: 'مقاومت',
  lamp: 'لامپ',
  switch: 'کلید',
  capacitor: 'خازن',
  meter: 'آمپرسنج / ولت‌سنج',
};

function uid() {
  return `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function buildPreset(preset: 'circuit' | 'parallel' | 'forces' | 'incline' | 'right-tri' | 'circle-rad'): ShapeElement[] {
  if (preset === 'circuit') {
    return [
      { id: uid(), kind: 'line', x: 110, y: 70, w: 120, h: 2, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'resistor', x: 230, y: 50, w: 90, h: 40, rotation: 0, color: '#0f172a', label: 'R' },
      { id: uid(), kind: 'line', x: 320, y: 70, w: 120, h: 2, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'line', x: 440, y: 70, w: 2, h: 180, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'line', x: 110, y: 250, w: 330, h: 2, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'line', x: 110, y: 70, w: 2, h: 65, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'battery', x: 85, y: 135, w: 50, h: 50, rotation: 90, color: '#0f172a', label: 'V' },
      { id: uid(), kind: 'line', x: 110, y: 185, w: 2, h: 65, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'vector', x: 225, y: 150, w: 100, h: 24, rotation: 0, color: '#1d4ed8', label: 'I' },
    ];
  }
  if (preset === 'parallel') {
    return [
      { id: uid(), kind: 'line', x: 110, y: 65, w: 110, h: 2, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'resistor', x: 220, y: 45, w: 100, h: 40, rotation: 0, color: '#0f172a', label: 'R1' },
      { id: uid(), kind: 'line', x: 320, y: 65, w: 110, h: 2, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'line', x: 110, y: 150, w: 110, h: 2, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'resistor', x: 220, y: 130, w: 100, h: 40, rotation: 0, color: '#0f172a', label: 'R2' },
      { id: uid(), kind: 'line', x: 320, y: 150, w: 110, h: 2, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'line', x: 110, y: 65, w: 2, h: 195, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'line', x: 430, y: 65, w: 2, h: 195, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'line', x: 110, y: 260, w: 135, h: 2, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'battery', x: 245, y: 235, w: 50, h: 50, rotation: 0, color: '#0f172a', label: 'V' },
      { id: uid(), kind: 'line', x: 295, y: 260, w: 135, h: 2, rotation: 0, color: '#0f172a', label: '' },
    ];
  }
  if (preset === 'forces') {
    return [
      { id: uid(), kind: 'line', x: 60, y: 220, w: 420, h: 2, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'rect', x: 215, y: 150, w: 110, h: 70, rotation: 0, color: '#0f172a', label: 'm' },
      { id: uid(), kind: 'vector', x: 325, y: 173, w: 110, h: 24, rotation: 0, color: '#1d4ed8', label: 'F' },
      { id: uid(), kind: 'vector', x: 115, y: 173, w: 100, h: 24, rotation: 180, color: '#b91c1c', label: 'fk' },
      { id: uid(), kind: 'vector', x: 225, y: 95, w: 90, h: 24, rotation: -90, color: '#047857', label: 'N' },
      { id: uid(), kind: 'vector', x: 225, y: 248, w: 90, h: 24, rotation: 90, color: '#0f172a', label: 'mg' },
    ];
  }
  if (preset === 'incline') {
    return [
      { id: uid(), kind: 'triangle', x: 90, y: 100, w: 340, h: 190, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'rect', x: 215, y: 130, w: 72, h: 46, rotation: -29, color: '#0f172a', label: 'm' },
      { id: uid(), kind: 'vector', x: 205, y: 205, w: 85, h: 24, rotation: 90, color: '#b91c1c', label: 'mg' },
      { id: uid(), kind: 'vector', x: 195, y: 88, w: 78, h: 24, rotation: -119, color: '#1d4ed8', label: 'N' },
      { id: uid(), kind: 'label', x: 145, y: 256, w: 50, h: 26, rotation: 0, color: '#0f172a', label: 'θ = 30°' },
    ];
  }
  if (preset === 'right-tri') {
    return [
      { id: uid(), kind: 'triangle', x: 130, y: 70, w: 260, h: 190, rotation: 0, color: '#0f172a', label: '' },
      { id: uid(), kind: 'label', x: 235, y: 268, w: 60, h: 24, rotation: 0, color: '#0f172a', label: 'b = 4' },
      { id: uid(), kind: 'label', x: 80, y: 155, w: 50, h: 24, rotation: 0, color: '#0f172a', label: 'a = 3' },
      { id: uid(), kind: 'label', x: 270, y: 130, w: 60, h: 24, rotation: 0, color: '#1d4ed8', label: 'c = 5' },
    ];
  }
  return [
    { id: uid(), kind: 'circle', x: 175, y: 75, w: 190, h: 190, rotation: 0, color: '#0f172a', label: '' },
    { id: uid(), kind: 'line', x: 270, y: 170, w: 95, h: 2, rotation: 0, color: '#1d4ed8', label: 'r = 5 cm' },
    { id: uid(), kind: 'label', x: 245, y: 158, w: 24, h: 24, rotation: 0, color: '#0f172a', label: 'O' },
  ];
}

function drawShapeElement(ctx: CanvasRenderingContext2D, el: ShapeElement) {
  ctx.save();
  const cx = el.x + el.w / 2;
  const cy = el.y + el.h / 2;
  ctx.translate(cx, cy);
  ctx.rotate((el.rotation * Math.PI) / 180);
  ctx.strokeStyle = el.color;
  ctx.fillStyle = el.color;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const hw = el.w / 2;
  const hh = el.h / 2;

  if (el.kind === 'line' || el.kind === 'dashed') {
    if (el.kind === 'dashed' || el.dashed) ctx.setLineDash([7, 5]);
    ctx.beginPath();
    if (el.w >= el.h) {
      ctx.moveTo(-hw, 0);
      ctx.lineTo(hw, 0);
    } else {
      ctx.moveTo(0, -hh);
      ctx.lineTo(0, hh);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    if (el.label.trim()) {
      ctx.font = 'bold 14px "Vazirmatn", "Courier New", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(el.label, 0, -10);
    }
  } else if (el.kind === 'vector') {
    if (el.dashed) ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(hw - 8, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    // Right arrowhead
    ctx.beginPath();
    ctx.moveTo(hw, 0);
    ctx.lineTo(hw - 11, -6);
    ctx.lineTo(hw - 11, 6);
    ctx.closePath();
    ctx.fill();
    if (el.doubleArrow) {
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.lineTo(-hw + 11, -6);
      ctx.lineTo(-hw + 11, 6);
      ctx.closePath();
      ctx.fill();
    }
    if (el.label.trim()) {
      ctx.font = 'bold 14px "Vazirmatn", "Courier New", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(el.label, 0, -10);
    }
  } else if (el.kind === 'rect') {
    ctx.fillStyle = 'rgba(248,250,252,0.75)';
    ctx.fillRect(-hw, -hh, el.w, el.h);
    ctx.strokeRect(-hw, -hh, el.w, el.h);
    if (el.label.trim()) {
      ctx.fillStyle = el.color;
      ctx.font = 'bold 15px "Vazirmatn", "Courier New", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.label, 0, 0);
    }
  } else if (el.kind === 'circle') {
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(4, hw), Math.max(4, hh), 0, 0, Math.PI * 2);
    ctx.stroke();
    if (el.label.trim()) {
      ctx.font = 'bold 14px "Vazirmatn", "Courier New", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(el.label, 0, 0);
    }
  } else if (el.kind === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(-hw, hh);
    ctx.lineTo(hw, hh);
    ctx.lineTo(-hw, -hh);
    ctx.closePath();
    ctx.stroke();
    // Right angle mark
    const sq = Math.min(14, el.w * 0.14, el.h * 0.14);
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-hw, hh - sq, sq, sq);
    if (el.label.trim()) {
      ctx.font = 'bold 14px "Vazirmatn", "Courier New", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(el.label, -hw * 0.2, hh * 0.35);
    }
  } else if (el.kind === 'angle') {
    ctx.beginPath();
    ctx.moveTo(hw, hh);
    ctx.lineTo(-hw, hh);
    ctx.lineTo(hw * 0.65, -hh);
    ctx.stroke();
    const r = Math.min(el.w, el.h) * 0.36;
    const ang = Math.atan2(-2 * hh, hw * 1.65);
    ctx.beginPath();
    ctx.arc(-hw, hh, r, ang, 0);
    ctx.stroke();
    if (el.label.trim()) {
      ctx.font = 'bold 13px "Vazirmatn", "Courier New", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(el.label, -hw + r + 6, hh - 8);
    }
  } else if (el.kind === 'axes') {
    // Y axis
    ctx.beginPath();
    ctx.moveTo(0, hh);
    ctx.lineTo(0, -hh + 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -hh);
    ctx.lineTo(-5, -hh + 9);
    ctx.lineTo(5, -hh + 9);
    ctx.closePath();
    ctx.fill();
    // X axis
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(hw - 6, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(hw, 0);
    ctx.lineTo(hw - 9, -5);
    ctx.lineTo(hw - 9, 5);
    ctx.closePath();
    ctx.fill();
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.fillText('x', hw - 4, 16);
    ctx.fillText('y', 8, -hh + 10);
  } else if (el.kind === 'label') {
    ctx.font = 'bold 16px "Vazirmatn", "Courier New", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.label || 'برچسب', 0, 0);
  } else if (el.kind === 'battery') {
    // Wire left & right
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(-6, 0);
    ctx.moveTo(6, 0);
    ctx.lineTo(hw, 0);
    ctx.stroke();
    // Long positive plate
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6, -hh * 0.72);
    ctx.lineTo(-6, hh * 0.72);
    ctx.stroke();
    // Short thick negative plate
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(6, -hh * 0.38);
    ctx.lineTo(6, hh * 0.38);
    ctx.stroke();
    if (el.label.trim()) {
      ctx.rotate((-el.rotation * Math.PI) / 180);
      ctx.font = 'bold 14px "Vazirmatn", "Courier New", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(el.label, -30, 5);
    }
  } else if (el.kind === 'resistor') {
    const zigStart = -hw * 0.65;
    const zigEnd = hw * 0.65;
    const steps = 6;
    const stepW = (zigEnd - zigStart) / steps;
    const amp = Math.min(13, hh * 0.58);
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(zigStart, 0);
    for (let i = 0; i < steps; i++) {
      const sx = zigStart + i * stepW;
      ctx.lineTo(sx + stepW * 0.25, -amp);
      ctx.lineTo(sx + stepW * 0.75, amp);
      ctx.lineTo(sx + stepW, 0);
    }
    ctx.lineTo(hw, 0);
    ctx.stroke();
    if (el.label.trim()) {
      ctx.font = 'bold 14px "Vazirmatn", "Courier New", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(el.label, 0, -amp - 8);
    }
  } else if (el.kind === 'lamp') {
    const r = Math.min(hw, hh) * 0.62;
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(-r, 0);
    ctx.moveTo(r, 0);
    ctx.lineTo(hw, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();
    const d = r * 0.68;
    ctx.beginPath();
    ctx.moveTo(-d, -d);
    ctx.lineTo(d, d);
    ctx.moveTo(d, -d);
    ctx.lineTo(-d, d);
    ctx.stroke();
    if (el.label.trim()) {
      ctx.fillStyle = el.color;
      ctx.font = 'bold 13px "Vazirmatn", "Courier New", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(el.label, 0, -r - 8);
    }
  } else if (el.kind === 'switch') {
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(-hw * 0.45, 0);
    ctx.moveTo(hw * 0.45, 0);
    ctx.lineTo(hw, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-hw * 0.45, 0, 3.5, 0, Math.PI * 2);
    ctx.arc(hw * 0.45, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-hw * 0.45, 0);
    ctx.lineTo(hw * 0.35, -hh * 0.72);
    ctx.stroke();
    if (el.label.trim()) {
      ctx.font = 'bold 13px "Vazirmatn", "Courier New", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(el.label, 0, hh * 0.75);
    }
  } else if (el.kind === 'capacitor') {
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(-5, 0);
    ctx.moveTo(5, 0);
    ctx.lineTo(hw, 0);
    ctx.moveTo(-5, -hh * 0.65);
    ctx.lineTo(-5, hh * 0.65);
    ctx.moveTo(5, -hh * 0.65);
    ctx.lineTo(5, hh * 0.65);
    ctx.stroke();
    if (el.label.trim()) {
      ctx.font = 'bold 13px "Vazirmatn", "Courier New", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(el.label, 0, -hh * 0.75);
    }
  } else if (el.kind === 'meter') {
    const r = Math.min(hw, hh) * 0.62;
    ctx.beginPath();
    ctx.moveTo(-hw, 0);
    ctx.lineTo(-r, 0);
    ctx.moveTo(r, 0);
    ctx.lineTo(hw, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = el.color;
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.label || 'A', 0, 0);
  }

  ctx.restore();
}

interface ShapeStudioModalProps {
  open: boolean;
  targetLabel?: string;
  onClose: () => void;
  onInsertImage: (image: QuestionImage) => void;
}

export const ShapeStudioModal: React.FC<ShapeStudioModalProps> = ({
  open,
  targetLabel,
  onClose,
  onInsertImage,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [elements, setElements] = useState<ShapeElement[]>(() => buildPreset('circuit'));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [snapGrid, setSnapGrid] = useState(true);
  const [history, setHistory] = useState<ShapeElement[][]>([]);
  const [future, setFuture] = useState<ShapeElement[][]>([]);

  const dragRef = useRef<{
    mode: 'move' | 'nw' | 'ne' | 'sw' | 'se';
    id: string;
    startX: number;
    startY: number;
    orig: ShapeElement;
  } | null>(null);

  const selectedEl = elements.find((e) => e.id === selectedId) || null;

  const commit = (next: ShapeElement[]) => {
    setHistory((h) => [...h.slice(-25), elements]);
    setFuture([]);
    setElements(next);
  };

  const undo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [elements, ...f]);
    setElements(prev);
  };

  const redo = () => {
    if (future.length === 0) return;
    const nxt = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h, elements]);
    setElements(nxt);
  };

  const addElement = (kind: ShapeElementKind) => {
    const defaults: Partial<Record<ShapeElementKind, { w: number; h: number; label: string }>> = {
      vector: { w: 110, h: 24, label: 'F' },
      line: { w: 130, h: 4, label: '' },
      dashed: { w: 130, h: 4, label: '' },
      rect: { w: 96, h: 64, label: '' },
      circle: { w: 84, h: 84, label: '' },
      triangle: { w: 120, h: 90, label: '' },
      angle: { w: 90, h: 75, label: 'θ' },
      axes: { w: 150, h: 120, label: '' },
      label: { w: 72, h: 28, label: 'A' },
      battery: { w: 60, h: 46, label: 'V' },
      resistor: { w: 92, h: 36, label: 'R' },
      lamp: { w: 64, h: 46, label: 'L' },
      switch: { w: 74, h: 34, label: 'K' },
      capacitor: { w: 64, h: 44, label: 'C' },
      meter: { w: 64, h: 46, label: 'A' },
    };
    const d = defaults[kind] || { w: 90, h: 60, label: '' };
    const el: ShapeElement = {
      id: uid(),
      kind,
      x: Math.round((CANVAS_W - d.w) / 2),
      y: Math.round((CANVAS_H - d.h) / 2),
      w: d.w,
      h: d.h,
      rotation: 0,
      color: '#0f172a',
      label: d.label,
    };
    commit([...elements, el]);
    setSelectedId(el.id);
  };

  const updateSelected = (patch: Partial<ShapeElement>) => {
    if (!selectedId) return;
    setElements((prev) => prev.map((e) => (e.id === selectedId ? { ...e, ...patch } : e)));
  };

  const duplicateSelected = () => {
    if (!selectedEl) return;
    const copy: ShapeElement = {
      ...selectedEl,
      id: uid(),
      x: Math.min(CANVAS_W - 20, selectedEl.x + 20),
      y: Math.min(CANVAS_H - 20, selectedEl.y + 20),
    };
    commit([...elements, copy]);
    setSelectedId(copy.id);
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    commit(elements.filter((e) => e.id !== selectedId));
    setSelectedId(null);
  };

  const moveLayer = (dir: 'front' | 'back') => {
    if (!selectedId) return;
    const target = elements.find((e) => e.id === selectedId);
    if (!target) return;
    const rest = elements.filter((e) => e.id !== selectedId);
    commit(dir === 'front' ? [...rest, target] : [target, ...rest]);
  };

  // Keyboard shortcuts
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        setSelectedId(null);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateSelected();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        deleteSelected();
      } else if (selectedId && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
        setElements((prev) =>
          prev.map((el) => (el.id === selectedId ? { ...el, x: el.x + dx, y: el.y + dy } : el))
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Render preview canvas
  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    if (showGrid) {
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      for (let x = 20; x < CANVAS_W; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_H);
        ctx.stroke();
      }
      for (let y = 20; y < CANVAS_H; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_W, y);
        ctx.stroke();
      }
    }

    elements.forEach((el) => drawShapeElement(ctx, el));

    // Selection overlay
    if (selectedEl) {
      ctx.save();
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(selectedEl.x - 4, selectedEl.y - 4, selectedEl.w + 8, selectedEl.h + 8);
      ctx.setLineDash([]);
      const corners = [
        [selectedEl.x - 4, selectedEl.y - 4],
        [selectedEl.x + selectedEl.w + 4, selectedEl.y - 4],
        [selectedEl.x - 4, selectedEl.y + selectedEl.h + 4],
        [selectedEl.x + selectedEl.w + 4, selectedEl.y + selectedEl.h + 4],
      ];
      corners.forEach(([hx, hy]) => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(hx - 4, hy - 4, 8, 8);
        ctx.strokeRect(hx - 4, hy - 4, 8, 8);
      });
      ctx.restore();
    }
  }, [open, elements, selectedEl, showGrid]);

  if (!open) return null;

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    e.currentTarget.setPointerCapture(e.pointerId);

    // Check resize handles on selected element first
    if (selectedEl) {
      const handles: Array<{ mode: 'nw' | 'ne' | 'sw' | 'se'; x: number; y: number }> = [
        { mode: 'nw', x: selectedEl.x - 4, y: selectedEl.y - 4 },
        { mode: 'ne', x: selectedEl.x + selectedEl.w + 4, y: selectedEl.y - 4 },
        { mode: 'sw', x: selectedEl.x - 4, y: selectedEl.y + selectedEl.h + 4 },
        { mode: 'se', x: selectedEl.x + selectedEl.w + 4, y: selectedEl.y + selectedEl.h + 4 },
      ];
      for (const h of handles) {
        if (Math.hypot(pt.x - h.x, pt.y - h.y) <= 10) {
          setHistory((prev) => [...prev.slice(-25), elements]);
          setFuture([]);
          dragRef.current = { mode: h.mode, id: selectedEl.id, startX: pt.x, startY: pt.y, orig: { ...selectedEl } };
          return;
        }
      }
    }

    // Hit test elements top-to-bottom
    for (let i = elements.length - 1; i >= 0; i--) {
      const el = elements[i];
      const pad = 8;
      if (pt.x >= el.x - pad && pt.x <= el.x + el.w + pad && pt.y >= el.y - pad && pt.y <= el.y + el.h + pad) {
        setSelectedId(el.id);
        setHistory((prev) => [...prev.slice(-25), elements]);
        setFuture([]);
        dragRef.current = { mode: 'move', id: el.id, startX: pt.x, startY: pt.y, orig: { ...el } };
        return;
      }
    }
    setSelectedId(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const pt = getCanvasPoint(e);
    const dx = pt.x - d.startX;
    const dy = pt.y - d.startY;
    const snap = (v: number) => (snapGrid ? Math.round(v / GRID_STEP) * GRID_STEP : Math.round(v));

    setElements((prev) =>
      prev.map((el) => {
        if (el.id !== d.id) return el;
        if (d.mode === 'move') {
          return {
            ...el,
            x: Math.max(0, Math.min(CANVAS_W - 16, snap(d.orig.x + dx))),
            y: Math.max(0, Math.min(CANVAS_H - 16, snap(d.orig.y + dy))),
          };
        }
        let { x, y, w, h } = d.orig;
        if (d.mode === 'se') {
          w = Math.max(12, snap(d.orig.w + dx));
          h = Math.max(4, snap(d.orig.h + dy));
        } else if (d.mode === 'ne') {
          w = Math.max(12, snap(d.orig.w + dx));
          const newY = snap(d.orig.y + dy);
          h = Math.max(4, d.orig.y + d.orig.h - newY);
          y = d.orig.y + d.orig.h - h;
        } else if (d.mode === 'sw') {
          const newX = snap(d.orig.x + dx);
          w = Math.max(12, d.orig.x + d.orig.w - newX);
          x = d.orig.x + d.orig.w - w;
          h = Math.max(4, snap(d.orig.h + dy));
        } else if (d.mode === 'nw') {
          const newX = snap(d.orig.x + dx);
          const newY = snap(d.orig.y + dy);
          w = Math.max(12, d.orig.x + d.orig.w - newX);
          h = Math.max(4, d.orig.y + d.orig.h - newY);
          x = d.orig.x + d.orig.w - w;
          y = d.orig.y + d.orig.h - h;
        }
        return { ...el, x, y, w, h };
      })
    );
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleExportInsert = () => {
    // Render clean offscreen canvas without grid or selection handles, tightly cropped
    const out = document.createElement('canvas');
    out.width = CANVAS_W;
    out.height = CANVAS_H;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    elements.forEach((el) => drawShapeElement(ctx, el));

    // Auto-crop bounding box with clean margin
    let minX = CANVAS_W;
    let minY = CANVAS_H;
    let maxX = 0;
    let maxY = 0;
    elements.forEach((el) => {
      minX = Math.min(minX, el.x - 28);
      minY = Math.min(minY, el.y - 28);
      maxX = Math.max(maxX, el.x + el.w + 28);
      maxY = Math.max(maxY, el.y + el.h + 28);
    });
    if (elements.length === 0 || maxX <= minX || maxY <= minY) {
      minX = 0;
      minY = 0;
      maxX = CANVAS_W;
      maxY = CANVAS_H;
    }
    minX = Math.max(0, Math.floor(minX));
    minY = Math.max(0, Math.floor(minY));
    maxX = Math.min(CANVAS_W, Math.ceil(maxX));
    maxY = Math.min(CANVAS_H, Math.ceil(maxY));

    const crop = document.createElement('canvas');
    crop.width = Math.max(80, maxX - minX);
    crop.height = Math.max(60, maxY - minY);
    const cctx = crop.getContext('2d');
    if (cctx) {
      cctx.fillStyle = '#ffffff';
      cctx.fillRect(0, 0, crop.width, crop.height);
      cctx.drawImage(out, minX, minY, crop.width, crop.height, 0, 0, crop.width, crop.height);
    }

    const img = canvasToQuestionImage(crop, 'شکل طراحی‌شده');
    onInsertImage(img);
    onClose();
  };

  return (
    <div
      className="no-print app-chrome fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-3"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="طراحی شکل آزاد و مدار"
    >
      <div
        dir="rtl"
        className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-slate-200 bg-slate-50">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              طراحی شکل آزاد، هندسه و مدار {targetLabel ? `(${targetLabel})` : ''}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              از ابزارهای سمت راست شکل اضافه کنید، با ماوس جابه‌جا کنید و از گوشه‌ها تغییر اندازه دهید.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={undo}
              disabled={history.length === 0}
              title="واگرد (Ctrl+Z)"
              className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={future.length === 0}
              title="انجام دوباره"
              className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3-Column Studio */}
        <div className="flex-1 overflow-y-auto p-3.5 grid grid-cols-1 lg:grid-cols-[175px_1fr_215px] gap-3 text-xs items-start">
          {/* Right Panel: Tools & Presets */}
          <div className="space-y-3 border border-slate-200 rounded-xl p-2.5 bg-slate-50/70">
            <div>
              <div className="text-[11px] font-bold text-slate-500 mb-1.5">شکل‌ها</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['vector', '→ بردار'],
                    ['line', '─ خط / سیم'],
                    ['dashed', '┄ خط‌چین'],
                    ['rect', '▭ مستطیل'],
                    ['circle', '◯ دایره'],
                    ['triangle', '⊿ مثلث'],
                    ['angle', '∠ زاویه'],
                    ['axes', '┼ محورها'],
                    ['label', 'A برچسب'],
                  ] as Array<[ShapeElementKind, string]>
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => addElement(k)}
                    className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-sky-500 hover:bg-sky-50 text-[11px] font-semibold text-slate-800 cursor-pointer text-center"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-200 pt-2.5">
              <div className="text-[11px] font-bold text-slate-500 mb-1.5">مدار الکتریکی</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['battery', 'باتری'],
                    ['resistor', 'مقاومت'],
                    ['lamp', 'لامپ'],
                    ['switch', 'کلید'],
                    ['capacitor', 'خازن'],
                    ['meter', 'آمپرسنج'],
                  ] as Array<[ShapeElementKind, string]>
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => addElement(k)}
                    className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-sky-500 hover:bg-sky-50 text-[11px] font-semibold text-slate-800 cursor-pointer text-center"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-200 pt-2.5">
              <div className="text-[11px] font-bold text-slate-500 mb-1.5">نمونه آماده</div>
              <div className="space-y-1">
                {(
                  [
                    ['circuit', 'مدار ساده'],
                    ['parallel', 'مدار موازی'],
                    ['forces', 'نمودار نیرو'],
                    ['incline', 'سطح شیب‌دار'],
                    ['right-tri', 'مثلث قائم‌الزاویه'],
                    ['circle-rad', 'دایره و شعاع'],
                  ] as const
                ).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      commit(buildPreset(id));
                      setSelectedId(null);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-sky-500 hover:bg-sky-50 text-[11px] font-semibold text-slate-700 cursor-pointer text-center"
                  >
                    {lbl}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    commit([]);
                    setSelectedId(null);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-[11px] font-semibold text-red-600 cursor-pointer text-center"
                >
                  پاک کردن صفحه
                </button>
              </div>
            </div>
          </div>

          {/* Center Canvas */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-700">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showGrid}
                    onChange={(e) => setShowGrid(e.target.checked)}
                    className="accent-sky-700"
                  />
                  <span>شبکه</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={snapGrid}
                    onChange={(e) => setSnapGrid(e.target.checked)}
                    className="accent-sky-700"
                  />
                  <span>چسبیدن به شبکه</span>
                </label>
              </div>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {toPersianDigits(elements.length)} جزء
              </span>
            </div>

            <div className="border border-slate-300 rounded-xl bg-white p-2 flex items-center justify-center shadow-inner">
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="w-full max-w-[540px] h-auto rounded border border-slate-200 touch-none cursor-crosshair"
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 text-[10.5px] text-slate-500">
              <span>کلیدهای جهت: جابه‌جایی</span>
              <span>·</span>
              <span>Shift + جهت: جابه‌جایی سریع</span>
              <span>·</span>
              <span>Delete: حذف جزء</span>
              <span>·</span>
              <span>Ctrl+D: کپی</span>
              <span>·</span>
              <span>Ctrl+Z: واگرد</span>
            </div>
          </div>

          {/* Left Panel: Selected Element Inspector */}
          <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/70 space-y-3">
            {selectedEl ? (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                  <span className="font-bold text-slate-900">{KIND_LABELS[selectedEl.kind]}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={duplicateSelected}
                      title="کپی جزء (Ctrl+D)"
                      className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={deleteSelected}
                      title="حذف جزء (Delete)"
                      className="p-1 rounded border border-red-200 bg-white hover:bg-red-50 text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">برچسب</label>
                  <input
                    type="text"
                    dir="auto"
                    value={selectedEl.label}
                    onChange={(e) => updateSelected({ label: e.target.value })}
                    placeholder="مثلاً: R ، V ، F ، θ"
                    className="w-full border border-slate-300 rounded-md px-2 py-1.5 bg-white text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10.5px] text-slate-600 block mb-0.5">مکان افقی (X)</label>
                    <input
                      type="number"
                      value={selectedEl.x}
                      onChange={(e) => updateSelected({ x: Number(e.target.value) })}
                      className="w-full border border-slate-300 rounded-md px-2 py-1 bg-white text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[10.5px] text-slate-600 block mb-0.5">مکان عمودی (Y)</label>
                    <input
                      type="number"
                      value={selectedEl.y}
                      onChange={(e) => updateSelected({ y: Number(e.target.value) })}
                      className="w-full border border-slate-300 rounded-md px-2 py-1 bg-white text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[10.5px] text-slate-600 block mb-0.5">عرض</label>
                    <input
                      type="number"
                      min={4}
                      value={selectedEl.w}
                      onChange={(e) => updateSelected({ w: Math.max(4, Number(e.target.value)) })}
                      className="w-full border border-slate-300 rounded-md px-2 py-1 bg-white text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[10.5px] text-slate-600 block mb-0.5">ارتفاع</label>
                    <input
                      type="number"
                      min={2}
                      value={selectedEl.h}
                      onChange={(e) => updateSelected({ h: Math.max(2, Number(e.target.value)) })}
                      className="w-full border border-slate-300 rounded-md px-2 py-1 bg-white text-center"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10.5px] text-slate-600 block mb-1">چرخش (درجه)</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      value={selectedEl.rotation}
                      onChange={(e) => updateSelected({ rotation: Number(e.target.value) })}
                      className="flex-1 border border-slate-300 rounded-md px-2 py-1 bg-white text-center"
                    />
                    <button
                      type="button"
                      onClick={() => updateSelected({ rotation: (selectedEl.rotation - 15) % 360 })}
                      title="-15°"
                      className="p-1.5 rounded border border-slate-200 bg-white hover:bg-slate-100 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSelected({ rotation: (selectedEl.rotation + 15) % 360 })}
                      title="+15°"
                      className="p-1.5 rounded border border-slate-200 bg-white hover:bg-slate-100 cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {selectedEl.kind === 'vector' && (
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedEl.doubleArrow)}
                        onChange={(e) => updateSelected({ doubleArrow: e.target.checked })}
                        className="accent-sky-700"
                      />
                      <span>دوطرفه</span>
                    </label>
                    <label className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedEl.dashed)}
                        onChange={(e) => updateSelected({ dashed: e.target.checked })}
                        className="accent-sky-700"
                      />
                      <span>خط‌چین</span>
                    </label>
                  </div>
                )}

                <div>
                  <label className="text-[10.5px] text-slate-600 block mb-1">رنگ</label>
                  <div className="flex items-center gap-1.5">
                    {SHAPE_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => updateSelected({ color: c })}
                        style={{ backgroundColor: c }}
                        className={`w-6 h-6 rounded-full cursor-pointer border-2 ${
                          selectedEl.color === c ? 'border-sky-500 scale-110' : 'border-white shadow'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => moveLayer('front')}
                    className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold cursor-pointer"
                  >
                    <ArrowUpToLine className="w-3 h-3" />
                    <span>جلو</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => moveLayer('back')}
                    className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold cursor-pointer"
                  >
                    <ArrowDownToLine className="w-3 h-3" />
                    <span>پشت</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="text-center py-8 text-slate-500 space-y-1.5">
                <p className="font-semibold text-slate-700">جزئی انتخاب نشده</p>
                <p className="text-[11px] leading-5">
                  روی هر شکل در بوم کلیک کنید تا رنگ، اندازه، چرخش و برچسب آن را تغییر دهید.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            لغو
          </button>
          <button
            type="button"
            onClick={handleExportInsert}
            disabled={elements.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>افزودن شکل به {targetLabel || 'سوال'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
