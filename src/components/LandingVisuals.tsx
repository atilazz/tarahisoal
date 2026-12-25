import React, { useState } from 'react';
import {
  Activity,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Cpu,
  Download,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Layers,
  LayoutTemplate,
  ListChecks,
  Mail,
  MapPin,
  Phone,
  Printer,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import type {
  LandingSiteSettings,
  LandingStepItem,
  LandingTemplateId,
} from '../types/landingSettings';

/* ─── 0. Deep Learning High-Tech Interactive Neural Hero Visual ─── */
const NEURAL_STAGES = [
  {
    id: 'ingest',
    code: 'LAYER_01 // AI_JSON',
    title: 'ورود هوشمند JSON و پرامپت AI',
    desc: 'دریافت مستقیم سؤالات چهارگزینه‌ای، تشریحی، صحیح و غلط، فرمول و کد از ChatGPT/Gemini با اعتبارسنجی لحظه‌ای.',
    latency: '14ms',
    metric: '5 TYPES',
  },
  {
    id: 'parse',
    code: 'LAYER_02 // BIDI_MATH',
    title: 'پردازش متون دو‌زبانه، جدول و فرمول',
    desc: 'اصلاح خودکار پرانتزهای فارسی-انگلیسی، رندر دقیق KaTeX و کادربندی جداول تمام‌صفحه بدون به‌هم‌ریختگی.',
    latency: '22ms',
    metric: 'RTL+LTR',
  },
  {
    id: 'layout',
    code: 'LAYER_03 // A4_ENGINE',
    title: 'صفحه‌آرایی استاندارد A4 و سربرگ',
    desc: 'تنظیم ۱۱ قالب سربرگ رسمی، تاریخ شمسی خودکار، تکرار سربرگ در صفحات بعدی و محاسبه جمع کل بارم ۲۰ نمره‌ای.',
    latency: '19ms',
    metric: '20.0 PTS',
  },
  {
    id: 'export',
    code: 'LAYER_04 // MULTI_OUT',
    title: 'خروجی هم‌زمان Word، PDF و کلید',
    desc: 'تولید فایل .docx قابل ویرایش، PDF آماده چاپ، کلید سؤالات و پاسخ‌برگ کنکوری با همگام‌سازی موبایل اندروید.',
    latency: '31ms',
    metric: 'DOCX+PDF',
  },
];

export const DeepLearningHeroVisual: React.FC = () => {
  const [activeLayer, setActiveLayer] = useState(0);
  const current = NEURAL_STAGES[activeLayer] ?? NEURAL_STAGES[0];

  const colX = [52, 162, 272, 382];
  const nodeYs = [
    [68, 130, 192],
    [52, 104, 156, 208],
    [68, 130, 192],
    [95, 165],
  ];

  return (
    <div className="w-full rounded-lg border border-[#4A4A4A] bg-[#2A2A2A] p-4 sm:p-5 shadow-[0_14px_40px_rgba(0,0,0,0.45)] space-y-4">
      {/* Technical Top Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#4A4A4A]/80">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-[#6EFA5F] shrink-0" />
          <span
            dir="ltr"
            className="text-[11px] font-bold tracking-wider text-[#FFFFFF] truncate"
            style={{ fontFamily: "'Roboto Mono', monospace" }}
          >
            TARRAH_NEURAL_ENGINE v0.53
          </span>
        </div>
        <span
          dir="ltr"
          className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#1A1A1A] text-[#00BFFF] border border-[#00BFFF]/40"
          style={{ fontFamily: "'Roboto Mono', monospace" }}
        >
          {current.metric} · {current.latency}
        </span>
      </div>

      {/* Interactive Neural Network Topology SVG */}
      <div className="rounded-lg bg-[#1A1A1A] border border-[#4A4A4A]/70 p-3 relative overflow-hidden">
        <svg viewBox="0 0 434 252" className="w-full h-auto block" role="img" aria-label="شبکه عصبی تعاملی موتور طراحی سوال">
          <defs>
            <linearGradient id="dlSynapse" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#76B900" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#00BFFF" stopOpacity="0.9" />
            </linearGradient>
            <filter id="dlGlow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle Tech Grid */}
          {[42, 84, 126, 168, 210].map((y) => (
            <line key={`gy-${y}`} x1="12" y1={y} x2="422" y2={y} stroke="#2A2A2A" strokeWidth="1" />
          ))}

          {/* Edges between layers */}
          {[0, 1, 2].map((lIdx) =>
            nodeYs[lIdx].map((y1, i) =>
              nodeYs[lIdx + 1].map((y2, j) => {
                const isActiveEdge = lIdx === activeLayer || lIdx + 1 === activeLayer;
                return (
                  <line
                    key={`e-${lIdx}-${i}-${j}`}
                    x1={colX[lIdx]}
                    y1={y1}
                    x2={colX[lIdx + 1]}
                    y2={y2}
                    stroke={isActiveEdge ? 'url(#dlSynapse)' : '#383838'}
                    strokeWidth={isActiveEdge ? 1.8 : 0.9}
                    strokeOpacity={isActiveEdge ? 0.85 : 0.45}
                  />
                );
              })
            )
          )}

          {/* Layer nodes */}
          {colX.map((cx, lIdx) => {
            const isSelected = lIdx === activeLayer;
            return (
              <g
                key={`layer-${lIdx}`}
                onClick={() => setActiveLayer(lIdx)}
                className="cursor-pointer"
              >
                {nodeYs[lIdx].map((cy, nIdx) => (
                  <g key={`n-${lIdx}-${nIdx}`}>
                    {isSelected && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r="16"
                        fill="#76B900"
                        fillOpacity="0.16"
                        filter="url(#dlGlow)"
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 10 : 7.5}
                      fill={isSelected ? '#76B900' : '#2A2A2A'}
                      stroke={isSelected ? '#6EFA5F' : '#00BFFF'}
                      strokeWidth={isSelected ? 2.2 : 1.4}
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r="3"
                      fill={isSelected ? '#1A1A1A' : '#76B900'}
                    />
                  </g>
                ))}
                <text
                  x={cx}
                  y="238"
                  textAnchor="middle"
                  fill={isSelected ? '#6EFA5F' : '#BDBDBD'}
                  fontSize="10"
                  fontWeight={isSelected ? '700' : '500'}
                  style={{ fontFamily: "'Roboto Mono', monospace" }}
                >
                  L0{lIdx + 1}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Layer Selector Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {NEURAL_STAGES.map((st, idx) => {
          const active = idx === activeLayer;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveLayer(idx)}
              className={`px-2.5 py-2 rounded text-[11px] font-bold transition-all cursor-pointer text-center border ${
                active
                  ? 'bg-[#76B900] text-[#1A1A1A] border-[#6EFA5F]'
                  : 'bg-[#1A1A1A] text-[#BDBDBD] border-[#4A4A4A] hover:border-[#76B900]'
              }`}
              style={{ fontFamily: "'Roboto Mono', 'Vazirmatn', monospace" }}
            >
              {`0${idx + 1}. ${st.metric}`}
            </button>
          );
        })}
      </div>

      {/* Active Layer Live Inspector */}
      <div className="p-3.5 rounded-lg bg-[#1A1A1A] border border-[#76B900]/40 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#FFFFFF] inline-flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-[#76B900]" />
            {current.title}
          </span>
          <span
            dir="ltr"
            className="text-[10px] font-medium text-[#6EFA5F]"
            style={{ fontFamily: "'Roboto Mono', monospace" }}
          >
            {current.code}
          </span>
        </div>
        <p className="text-xs leading-6 text-[#BDBDBD]">{current.desc}</p>
      </div>
    </div>
  );
};

/* ─── 1. EdTech Gamified Exam Journey Visual ─── */
export const EdTechHeroVisual: React.FC = () => (
  <div className="relative w-full">
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-[0_14px_40px_rgba(37,99,235,0.08)] p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <div className="text-xs font-medium text-[#7C3AED]">پیش‌نمایش زنده برگه A4</div>
          <div className="text-sm sm:text-base font-bold text-slate-900 mt-0.5">
            آزمون پایانی نوبت اول — ریاضی و برنامه‌نویسی
          </div>
        </div>
        <div className="text-left shrink-0">
          <div className="text-xs font-bold text-[#FF6B00] tabular-nums">۲۰ / ۲۰ نمره</div>
          <div className="text-[11px] text-slate-500">تکمیل بارم</div>
        </div>
      </div>

      {/* Mastery / Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>آمادگی برگه برای چاپ استاندارد</span>
          <span className="font-mono font-semibold text-[#2563EB] tabular-nums">100%</span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full"
            style={{
              width: '100%',
              background: 'linear-gradient(90deg, #FF6B00 0%, #7C3AED 55%, #2563EB 100%)',
            }}
          />
        </div>
      </div>

      {/* Question Type Distribution Rows */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {[
          { label: 'چهارگزینه‌ای + کلید', bar: '85%', color: '#FF6B00', val: '۶ سؤال' },
          { label: 'صحیح و غلط + جای خالی', bar: '70%', color: '#7C3AED', val: '۴ سؤال' },
          { label: 'وصل‌کردنی و جدول', bar: '60%', color: '#2563EB', val: '۲ سؤال' },
          { label: 'تشریحی + فرمول ریاضی', bar: '90%', color: '#10B981', val: '۳ سؤال' },
        ].map((row) => (
          <div key={row.label} className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200/70">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
              <span>{row.label}</span>
              <span className="tabular-nums text-slate-500">{row.val}</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-200/80 mt-2 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: row.bar, backgroundColor: row.color }} />
            </div>
          </div>
        ))}
      </div>

      {/* Output Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-600">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
            <FileText className="w-3.5 h-3.5 text-[#2563EB]" /> Word (.docx)
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
            <Download className="w-3.5 h-3.5 text-[#FF6B00]" /> PDF A4
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
            <FileCode2 className="w-3.5 h-3.5 text-[#7C3AED]" /> ورود JSON هوش مصنوعی
          </span>
        </div>
      </div>
    </div>
  </div>
);

/* ─── 2. HealthTech Clean Clinical Visual & Wave Divider ─── */
export const HealthTechHeroVisual: React.FC = () => (
  <div className="bg-white rounded-3xl border border-teal-100 shadow-[0_12px_36px_rgba(15,118,110,0.08)] p-6 space-y-5">
    <div className="flex items-center justify-between border-b border-teal-50 pb-4">
      <div>
        <div className="text-xs font-semibold text-teal-700">استاندارد صفحه‌آرایی آموزش و پرورش</div>
        <div className="text-base font-bold text-slate-800 mt-0.5">برگه امتحانی رسمی A4</div>
      </div>
      <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
        <LayoutTemplate className="w-5 h-5" />
      </div>
    </div>

    {/* Clean Paper Preview Wireframe */}
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div className="grid grid-cols-3 gap-2 pb-2.5 border-b border-slate-200 text-[11px] text-slate-600">
        <div>نام و نام خانوادگی: ............</div>
        <div className="text-center font-bold text-slate-800">به‌نام خدا</div>
        <div className="text-left tabular-nums">تاریخ: ۱۴۰۵/۰۹/۱۲</div>
      </div>
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-3 bg-white rounded-lg p-2.5 border border-slate-200/80">
          <div className="text-xs text-slate-700 leading-6">
            <strong className="text-slate-900">۱.</strong> حاصل عبارت ریاضی{' '}
            <span dir="ltr" className="font-mono text-teal-800">∫(2x + 1)dx</span> را محاسبه کنید.
          </div>
          <span className="text-xs font-bold text-teal-700 shrink-0 tabular-nums">۲ نمره</span>
        </div>
        <div className="flex items-start justify-between gap-3 bg-white rounded-lg p-2.5 border border-slate-200/80">
          <div className="text-xs text-slate-700 leading-6">
            <strong className="text-slate-900">۲.</strong> درستی یا نادرستی عبارت زیر را مشخص نمایید (صحیح / غلط).
          </div>
          <span className="text-xs font-bold text-teal-700 shrink-0 tabular-nums">۱ نمره</span>
        </div>
      </div>
    </div>

    <div className="grid grid-cols-2 gap-3 text-xs">
      <div className="flex items-center gap-2 text-slate-700">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>بدون به‌هم‌ریختگی فونت در Word</span>
      </div>
      <div className="flex items-center gap-2 text-slate-700">
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>کلید سؤالات و پاسخ‌برگ خودکار</span>
      </div>
    </div>
  </div>
);

export const HealthTechWaveDivider: React.FC<{ fill?: string; flip?: boolean }> = ({
  fill = '#F0FDFA',
  flip = false,
}) => (
  <div className={`w-full overflow-hidden leading-none ${flip ? 'rotate-180' : ''}`} aria-hidden="true">
    <svg viewBox="0 0 1440 64" fill="none" className="w-full h-10 sm:h-14 block" preserveAspectRatio="none">
      <path
        d="M0 32C240 68 480 0 720 28C960 56 1200 10 1440 38V64H0V32Z"
        fill={fill}
      />
    </svg>
  </div>
);

/* ─── 3. Corporate Interactive Radial Process Visualization ─── */
export const CorporateRadialProcess: React.FC<{ steps: LandingStepItem[] }> = ({ steps }) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const items = steps.slice(0, 4);
  const segColors = ['#008B8B', '#149E99', '#20B2AA', '#48D1CC'];
  const current = items[activeIdx] || items[0];

  // Semi-circle segmented arc paths (4 equal 45deg slices from 180deg to 0deg)
  const makeArc = (index: number, isActive: boolean) => {
    const startDeg = 180 - index * 45;
    const endDeg = startDeg - 43;
    const rOuter = isActive ? 168 : 158;
    const rInner = 94;
    const cx = 200;
    const cy = 190;
    const rad = (d: number) => (d * Math.PI) / 180;
    const x1 = cx + rOuter * Math.cos(rad(startDeg));
    const y1 = cy - rOuter * Math.sin(rad(startDeg));
    const x2 = cx + rOuter * Math.cos(rad(endDeg));
    const y2 = cy - rOuter * Math.sin(rad(endDeg));
    const x3 = cx + rInner * Math.cos(rad(endDeg));
    const y3 = cy - rInner * Math.sin(rad(endDeg));
    const x4 = cx + rInner * Math.cos(rad(startDeg));
    const y4 = cy - rInner * Math.sin(rad(startDeg));
    const midDeg = (startDeg + endDeg) / 2;
    const rMid = (rOuter + rInner) / 2;
    const lx = cx + rMid * Math.cos(rad(midDeg));
    const ly = cy - rMid * Math.sin(rad(midDeg));
    const d = `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${rInner} ${rInner} 0 0 0 ${x4} ${y4} Z`;
    return { d, lx, ly };
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
      <div className="lg:col-span-6 flex flex-col items-center">
        <svg
          viewBox="0 0 400 215"
          className="w-full max-w-[430px] h-auto select-none"
          role="img"
          aria-label="نمودار فرآیند دایره‌ای طراحی آزمون"
        >
          {items.map((step, idx) => {
            const isAct = idx === activeIdx;
            const { d, lx, ly } = makeArc(idx, isAct);
            return (
              <g
                key={step.title}
                onClick={() => setActiveIdx(idx)}
                className="cursor-pointer transition-transform duration-200"
              >
                <path
                  d={d}
                  fill={segColors[idx % segColors.length]}
                  opacity={isAct ? 1 : 0.78}
                  stroke="#FFFFFF"
                  strokeWidth={3}
                />
                <text
                  x={lx}
                  y={ly + 5}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="16"
                  fontWeight="700"
                >
                  {['۱', '۲', '۳', '۴'][idx] || idx + 1}
                </text>
              </g>
            );
          })}
          {/* Center Governing Hub */}
          <circle cx="200" cy="190" r="76" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="2" />
          <text x="200" y="164" textAnchor="middle" fill="#008B8B" fontSize="12" fontWeight="700">
            چرخه استاندارد
          </text>
          <text x="200" y="186" textAnchor="middle" fill="#333333" fontSize="15" fontWeight="800">
            طراح سوال
          </text>
        </svg>
        <div className="flex items-center gap-2 mt-2 flex-wrap justify-center">
          {items.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                idx === activeIdx
                  ? 'bg-[#008B8B] text-white'
                  : 'bg-slate-100 text-[#333333] hover:bg-teal-50 hover:text-[#008B8B]'
              }`}
            >
              مرحله {['۱', '۲', '۳', '۴'][idx]}
            </button>
          ))}
        </div>
      </div>

      <div className="lg:col-span-6 space-y-4">
        {current && (
          <div className="p-6 rounded-3xl border border-slate-200 bg-white">
            <div className="text-xs font-bold text-[#008B8B]">
              مرحله {['اول', 'دوم', 'سوم', 'چهارم'][activeIdx] || activeIdx + 1} از چرخه تولید آزمون
            </div>
            <h3 className="text-xl font-bold text-[#333333] mt-1.5">{current.title}</h3>
            <p className="text-sm text-slate-600 leading-7 mt-2">{current.description}</p>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {items.map((st, idx) => (
            <button
              key={st.title}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`text-right p-4 rounded-2xl border transition-all cursor-pointer ${
                idx === activeIdx
                  ? 'border-[#008B8B] bg-teal-50/50'
                  : 'border-slate-200 bg-white hover:border-[#20B2AA]'
              }`}
            >
              <div className="text-xs font-bold text-[#008B8B]">{st.title}</div>
              <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-5">{st.description}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ─── 4. Voxel Gamified Isometric 3D Island Visual ─── */
export const VoxelIsometricVisual: React.FC = () => (
  <div className="relative w-full flex flex-col items-center">
    <svg
      viewBox="0 0 460 350"
      className="w-full max-w-[470px] h-auto drop-shadow-[0_20px_28px_rgba(68,138,255,0.22)]"
      role="img"
      aria-label="جزیره ایزومتریک سه‌بعدی سامانه طراح سوال"
    >
      {/* Soft floating shadow underneath */}
      <ellipse cx="230" cy="316" rx="150" ry="20" fill="#B6CEFA" opacity="0.65" />

      {/* Main Grass/Dirt Isometric Platform */}
      <polygon points="230,145 385,215 230,285 75,215" fill="#66BB6A" />
      <polygon points="75,215 230,285 230,308 75,238" fill="#8D6E63" />
      <polygon points="385,215 230,285 230,308 385,238" fill="#5D4037" />

      {/* Blue Cube Block (Question Bank Tower) */}
      <polygon points="165,120 225,148 165,176 105,148" fill="#82B1FF" />
      <polygon points="105,148 165,176 165,228 105,200" fill="#448AFF" />
      <polygon points="225,148 165,176 165,228 225,200" fill="#2962FF" />

      {/* Center White Exam Paper Voxel Tower */}
      <polygon points="245,62 320,96 245,130 170,96" fill="#FFFFFF" />
      <polygon points="170,96 245,130 245,222 170,188" fill="#F1F5F9" />
      <polygon points="320,96 245,130 245,222 320,188" fill="#CBD5E1" />
      {/* Mini Exam Header lines on top face */}
      <line x1="215" y1="88" x2="275" y2="114" stroke="#448AFF" strokeWidth="4" strokeLinecap="round" />
      <line x1="200" y1="98" x2="255" y2="122" stroke="#5D4037" strokeWidth="3" strokeLinecap="round" opacity="0.55" />

      {/* Lava Orange Cube (AI JSON Block) */}
      <polygon points="325,142 372,164 325,186 278,164" fill="#FF8A65" />
      <polygon points="278,164 325,186 325,230 278,208" fill="#FF7043" />
      <polygon points="372,164 325,186 325,230 372,208" fill="#E64A19" />

      {/* Floating Mint Green Accent Voxel (Word/PDF Ready Cube) */}
      <polygon points="122,64 156,80 122,96 88,80" fill="#B9F6CA" />
      <polygon points="88,80 122,96 122,126 88,110" fill="#69F0AE" />
      <polygon points="156,80 122,96 122,126 156,110" fill="#00C853" />

      {/* Floating Small Yellow Voxel */}
      <polygon points="364,74 390,86 364,98 338,86" fill="#FFE082" />
      <polygon points="338,86 364,98 364,122 338,110" fill="#FFCA28" />
      <polygon points="390,86 364,98 364,122 390,110" fill="#FFA000" />
    </svg>
    <div className="grid grid-cols-3 gap-2.5 w-full max-w-[440px] -mt-2">
      {[
        { title: 'بانک سؤال', bg: '#448AFF', sub: 'ذخیره و اشتراک' },
        { title: 'برگه A4', bg: '#66BB6A', sub: 'Word و PDF' },
        { title: 'ورود AI', bg: '#FF7043', sub: 'پرامپت JSON' },
      ].map((b) => (
        <div
          key={b.title}
          className="bg-white rounded-lg border-2 border-[#5D4037]/20 p-2.5 text-center shadow-[0_4px_0_rgba(93,64,55,0.16)]"
        >
          <div className="w-3 h-3 rounded-sm mx-auto mb-1" style={{ backgroundColor: b.bg }} />
          <div className="text-xs font-extrabold text-[#5D4037]">{b.title}</div>
          <div className="text-[11px] text-[#5D4037]/75">{b.sub}</div>
        </div>
      ))}
    </div>
  </div>
);

/* ─── 5. Hand-Drawn Sketch-Note Notebook Visual ─── */
export const SketchNoteHeroVisual: React.FC = () => (
  <div className="relative pt-4 pb-2 px-1">
    {/* Decorative masking tape strip on top */}
    <div
      className="w-28 h-6 bg-[#FFFFA5]/90 border border-[#0E2A5C]/20 mx-auto -mb-3 relative z-10 -rotate-2 shadow-sm"
      aria-hidden="true"
    />
    <div
      className="bg-[#FFFDF7] border-2 border-[#0E2A5C] rounded-xl p-5 sm:p-6 shadow-[6px_6px_0_rgba(14,42,92,0.16)] relative"
      style={{
        backgroundImage:
          'repeating-linear-gradient(to bottom, transparent, transparent 27px, rgba(14,42,92,0.09) 28px)',
      }}
    >
      {/* Spiral notebook rings on top edge */}
      <div className="flex items-center justify-between mb-4 pb-2 border-b-2 border-dashed border-[#0E2A5C]/30">
        <div>
          <span className="inline-block px-2 py-0.5 bg-[#FFFFA5] text-[#0E2A5C] font-bold text-xs">
            یادداشت طراحی امتحان
          </span>
          <div className="text-base font-extrabold text-[#0E2A5C] mt-1">
            برگه استاندارد بدون دردسر صفحه‌آرایی
          </div>
        </div>
        <span className="text-xs font-bold text-[#D12828] border-2 border-[#D12828] px-2.5 py-1 rounded-lg -rotate-3">
          ۲۰ نمره
        </span>
      </div>

      <div className="space-y-3 text-sm text-[#0E2A5C]">
        <div className="flex items-start gap-2.5">
          <span className="font-bold text-[#D12828] shrink-0">۱.</span>
          <p className="leading-7 m-0">
            سؤال تستی، صحیح و غلط، جای خالی، وصل‌کردنی و تشریحی با{' '}
            <mark className="bg-[#FFFFA5] px-1 text-[#0E2A5C] font-bold">فرمول ریاضی و جدول</mark>
          </p>
        </div>
        <div className="flex items-start gap-2.5">
          <span className="font-bold text-[#D12828] shrink-0">۲.</span>
          <p className="leading-7 m-0">
            پرامپت آماده هوش مصنوعی برای ورود یک‌جای سؤالات با فرمت <code className="font-mono font-bold text-[#1D4ED8]">JSON</code>
          </p>
        </div>
        <div className="flex items-start gap-2.5">
          <span className="font-bold text-[#D12828] shrink-0">۳.</span>
          <p className="leading-7 m-0">
            خروجی آماده چاپ <strong className="underline decoration-[#D12828] decoration-wavy">Word و PDF</strong> + کلید و پاسخ‌برگ
          </p>
        </div>
      </div>

      {/* Hand-drawn curved arrow SVG */}
      <div className="mt-4 flex items-center justify-end gap-2 text-xs font-bold text-[#D12828]">
        <span>آماده چاپ در کمتر از ۵ دقیقه</span>
        <svg width="44" height="22" viewBox="0 0 44 22" fill="none" aria-hidden="true">
          <path d="M40 4 C28 2, 16 14, 5 12" stroke="#D12828" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M11 7 L4 12 L11 17" stroke="#D12828" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  </div>
);

/* ─── Shared Zig-Zag Feature Illustration (Adapts to active template palette) ─── */
export const FeatureIllustration: React.FC<{
  index: number;
  template: LandingTemplateId;
}> = ({ index, template }) => {
  const paletteMap: Record<LandingTemplateId, { bg: string; border: string; primary: string; secondary: string; ink: string; subBg: string; muted: string }> = {
    'deep-learning': { bg: '#2A2A2A', border: '#4A4A4A', primary: '#76B900', secondary: '#00BFFF', ink: '#FFFFFF', subBg: '#1A1A1A', muted: '#BDBDBD' },
    edtech: { bg: '#FFFFFF', border: '#E2E8F0', primary: '#FF6B00', secondary: '#7C3AED', ink: '#1E293B', subBg: '#F8FAFC', muted: '#64748B' },
    healthtech: { bg: '#FFFFFF', border: '#CCFBF1', primary: '#0F766E', secondary: '#10B981', ink: '#1E293B', subBg: '#F0FDFA', muted: '#475569' },
    'corporate-radial': { bg: '#FFFFFF', border: '#CBD5E1', primary: '#008B8B', secondary: '#20B2AA', ink: '#333333', subBg: '#F2FAFA', muted: '#5C6B73' },
    'voxel-isometric': { bg: '#FFFFFF', border: '#93C5FD', primary: '#448AFF', secondary: '#FF7043', ink: '#5D4037', subBg: '#F5F9FF', muted: '#6D4C41' },
    'sketch-note': { bg: '#FFFDF7', border: '#0E2A5C', primary: '#D12828', secondary: '#0E2A5C', ink: '#0E2A5C', subBg: '#F7F3E8', muted: '#333333' },
  };
  const pal = paletteMap[template];
  const isDl = template === 'deep-learning';
  const cardRadius =
    template === 'deep-learning'
      ? 'rounded-lg'
      : template === 'voxel-isometric' || template === 'sketch-note'
        ? 'rounded-xl'
        : template === 'corporate-radial'
          ? 'rounded-3xl'
          : 'rounded-2xl';
  const extraShadow =
    template === 'voxel-isometric'
      ? 'shadow-[0_6px_0_rgba(93,64,55,0.16)] border-2'
      : template === 'sketch-note'
        ? 'shadow-[5px_5px_0_rgba(14,42,92,0.15)] border-2'
        : 'shadow-[0_4px_20px_rgba(15,23,42,0.05)] border';

  const idx = index % 4;

  return (
    <div
      className={`${cardRadius} ${extraShadow} p-5 sm:p-6 transition-transform duration-200`}
      style={{ backgroundColor: pal.bg, borderColor: pal.border }}
    >
      {idx === 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-bold" style={{ color: pal.primary }}>
            <span className="inline-flex items-center gap-1.5">
              <Layers className="w-4 h-4" /> ویرایشگر ۵ نوع سؤال
            </span>
            <span className="font-mono">LaTeX · Table · Image</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            {['چهارگزینه‌ای (الف-د / a-d)', 'صحیح و غلط (فارسی/انگلیسی)', 'جای خالی با کلید ترتیبی', 'وصل‌کردنی ۲ ستونه'].map(
              (item) => (
                <div
                  key={item}
                  className="p-2.5 rounded-lg border font-medium"
                  style={{ borderColor: pal.border, backgroundColor: pal.subBg, color: pal.ink }}
                >
                  {item}
                </div>
              )
            )}
          </div>
          <div className="p-3 rounded-lg border border-dashed text-xs flex items-center justify-between" style={{ borderColor: pal.secondary, backgroundColor: pal.subBg }}>
            <span style={{ color: pal.ink }} className="font-semibold">
              سازنده جدول کادردار + فرمول‌نویس ریاضی
            </span>
            <span dir="ltr" className="font-mono font-bold" style={{ color: pal.secondary }}>
              f(x) = x² + 2x
            </span>
          </div>
        </div>
      )}

      {idx === 1 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-bold" style={{ color: pal.primary }}>
            <span className="inline-flex items-center gap-1.5">
              <LayoutTemplate className="w-4 h-4" /> ۱۱ قالب سربرگ رسمی و مدرن
            </span>
            <span>تکرار خودکار A4</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { t: 'رسمی آموزش و پرورش', d: 'کادر مهر و مصحح' },
              { t: 'لوگودار مدرسه', d: 'نشان اختصاصی' },
              { t: 'مدرن کارتی و آکادمیک', d: 'چیدمان نوین' },
            ].map((tpl) => (
              <div
                key={tpl.t}
                className="p-3 rounded-xl border bg-slate-50/70 space-y-1.5"
                style={{ borderColor: pal.border }}
              >
                <div className="h-2 w-10 rounded-full" style={{ backgroundColor: pal.primary }} />
                <div className="text-xs font-bold" style={{ color: pal.ink }}>
                  {tpl.t}
                </div>
                <div className="text-[11px] text-slate-500">{tpl.d}</div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
            <span>تکرار سربرگ: صفحه اول · همه صفحات · صفحات فرد</span>
            <span className="font-bold" style={{ color: pal.secondary }}>تاریخ شمسی روز</span>
          </div>
        </div>
      )}

      {idx === 2 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-bold" style={{ color: pal.primary }}>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" /> ورود هوشمند JSON و PDF
            </span>
            <span className="font-mono">AI Ready</span>
          </div>
          <pre
            dir="ltr"
            className="text-[11px] font-mono leading-relaxed p-3.5 rounded-xl bg-slate-900 text-emerald-300 overflow-x-auto m-0"
          >{`[
  {
    "question_type": "multiple_choice",
    "question_text": "حاصل 2 + 3 * 4 چیست؟",
    "options": ["20", "14", "18", "12"],
    "correct_answer": "14",
    "score": 1
  }
]`}</pre>
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>کپی پرامپت آماده برای ChatGPT / Gemini</span>
            <span className="font-bold text-emerald-700">اعتبارسنجی لحظه‌ای</span>
          </div>
        </div>
      )}

      {idx === 3 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-bold" style={{ color: pal.primary }}>
            <span className="inline-flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4" /> بانک سؤال، کلید و خروجی‌ها
            </span>
            <span>آماده چاپ</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            {[
              { name: 'خروجی Word (.docx)', note: 'قابل ویرایش و استاندارد' },
              { name: 'خروجی مستقیم PDF', note: 'دقیقاً مطابق استاندارد A4' },
              { name: 'کلید سؤالات آزمون', note: 'جدولی، تستی و تشریحی' },
              { name: 'پاسخ‌برگ اپتیکال', note: 'تشریحی و کنکوری تستی' },
            ].map((ex) => (
              <div
                key={ex.name}
                className="p-3 rounded-xl border"
                style={{ borderColor: pal.border, backgroundColor: pal.subBg }}
              >
                <div className="font-bold" style={{ color: pal.ink }}>{ex.name}</div>
                <div className="text-[11px] mt-0.5" style={{ color: pal.muted }}>{ex.note}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ─── Interactive Site Capabilities Playground (Works on ALL 6 Templates) ─── */
const PLAYGROUND_JSON_SAMPLES = [
  {
    id: 'mc',
    label: 'چهارگزینه‌ای',
    json: `{\n  "question_type": "multiple_choice",\n  "question_text": "کدام‌یک زبان برنامه‌نویسی سمت سرور است؟",\n  "options": ["HTML", "CSS", "PHP", "SVG"],\n  "correct_answer": "PHP",\n  "score": 1\n}`,
    renderedTitle: '۱) کدام‌یک زبان برنامه‌نویسی سمت سرور است؟ (۱ نمره)',
    renderedBody: ['الف) HTML', 'ب) CSS', 'ج) PHP (پاسخ صحیح)', 'د) SVG'],
  },
  {
    id: 'tf',
    label: 'صحیح و غلط',
    json: `{\n  "question_type": "true_false",\n  "question_text": "در پایگاه داده رابطه‌ای، کلید اصلی می‌تواند مقدار تکراری بپذیرد.",\n  "correct_answer": "غلط",\n  "score": 0.5\n}`,
    renderedTitle: '۲) در پایگاه داده رابطه‌ای، کلید اصلی می‌تواند مقدار تکراری بپذیرد. (۰/۵ نمره)',
    renderedBody: ['○ صحیح', '● غلط (پاسخ کلید)'],
  },
  {
    id: 'desc',
    label: 'تشریحی + فرمول',
    json: `{\n  "question_type": "descriptive",\n  "question_text": "مشتق تابع f(x) = 3x^2 + 2x را بیابید.",\n  "answer_lines": 3,\n  "correct_answer": "f'(x) = 6x + 2",\n  "score": 2\n}`,
    renderedTitle: '۳) مشتق تابع f(x) = 3x² + 2x را بیابید. (۲ نمره)',
    renderedBody: ['فضای پاسخ: ۳ خط استاندارد A4', "کلید تشریحی: f'(x) = 6x + 2"],
  },
];

const PLAYGROUND_BANK_ITEMS = [
  { id: 'b1', course: 'ریاضی دهم', type: 'تشریحی', score: '۲ نمره', text: 'مجموعه جواب نامعادله ۳x − ۵ < ۱۰ را روی محور اعداد نشان دهید.' },
  { id: 'b2', course: 'شبکه و نرم‌افزار', type: 'چهارگزینه‌ای', score: '۱ نمره', text: 'کدام پروتکل برای انتقال امن صفحات وب روی پورت ۴۴۳ استفاده می‌شود؟' },
  { id: 'b3', course: 'زبان انگلیسی نهم', type: 'جای خالی', score: '۱/۵ نمره', text: 'Complete the sentence: She usually ............ her homework before dinner.' },
  { id: 'b4', course: 'فیزیک یازدهم', type: 'صحیح و غلط', score: '۰/۵ نمره', text: 'نیروی وارد بر بار الکتریکی متحرک در میدان مغناطیسی همواره عمود بر سرعت آن است.' },
];

export const InteractiveSitePlayground: React.FC<{
  template: LandingTemplateId;
  onStartBuilding: () => void;
}> = ({ template, onStartBuilding }) => {
  const [activeTab, setActiveTab] = useState<'paper' | 'json' | 'bank' | 'exports'>('paper');
  const [headerStyle, setHeaderStyle] = useState<'official' | 'modern' | 'art'>('official');
  const [graderMode, setGraderMode] = useState<'double' | 'single' | 'none'>('double');
  const [repeatHeader, setRepeatHeader] = useState<'first' | 'all' | 'odd'>('first');
  const [jsonIdx, setJsonIdx] = useState(0);
  const [bankQuery, setBankQuery] = useState('');
  const [copiedBankId, setCopiedBankId] = useState<string | null>(null);
  const [selectedOutput, setSelectedOutput] = useState<'word' | 'pdf' | 'key' | 'sheet'>('word');

  const isDl = template === 'deep-learning';
  const isSketch = template === 'sketch-note';
  const isVoxel = template === 'voxel-isometric';
  const isRadial = template === 'corporate-radial';

  const accent =
    isDl
      ? '#76B900'
      : template === 'edtech'
        ? '#FF6B00'
        : template === 'healthtech'
          ? '#0F766E'
          : isRadial
            ? '#008B8B'
            : isVoxel
              ? '#448AFF'
              : '#0E2A5C';

  const cardBg = isDl ? 'bg-[#2A2A2A] border-[#4A4A4A] text-white' : isSketch ? 'bg-[#FFFDF7] border-2 border-[#0E2A5C] text-[#0E2A5C] shadow-[6px_6px_0_rgba(14,42,92,0.14)]' : isVoxel ? 'bg-white border-2 border-[#5D4037]/25 text-[#5D4037] shadow-[0_8px_0_rgba(93,64,55,0.16)]' : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const subSurface = isDl ? 'bg-[#1A1A1A] border-[#4A4A4A]' : 'bg-slate-50 border-slate-200';
  const mutedCls = isDl ? 'text-[#BDBDBD]' : 'text-slate-600';
  const btnRad = isRadial ? 'rounded-full' : isDl ? 'rounded-lg' : 'rounded-xl';

  const filteredBank = PLAYGROUND_BANK_ITEMS.filter(
    (b) => !bankQuery.trim() || b.course.includes(bankQuery.trim()) || b.text.includes(bankQuery.trim()) || b.type.includes(bankQuery.trim())
  );
  const activeJson = PLAYGROUND_JSON_SAMPLES[jsonIdx] ?? PLAYGROUND_JSON_SAMPLES[0];

  return (
    <div className={`border ${isDl ? 'rounded-lg' : 'rounded-3xl'} p-5 sm:p-8 space-y-6 ${cardBg}`}>
      {/* Interactive Module Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b" style={{ borderColor: isDl ? '#4A4A4A' : '#E2E8F0' }}>
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'paper' as const, label: '۱. شبیه‌ساز برگه A4 و سربرگ', icon: LayoutTemplate },
            { id: 'json' as const, label: '۲. تبدیل زنده JSON هوش مصنوعی', icon: FileCode2 },
            { id: 'bank' as const, label: '۳. بانک سؤالات عمومی', icon: BookOpen },
            { id: 'exports' as const, label: '۴. خروجی Word، PDF و کلید', icon: Printer },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold transition-all cursor-pointer border ${btnRad}`}
                style={
                  active
                    ? {
                        backgroundColor: accent,
                        color: isDl ? '#1A1A1A' : '#FFFFFF',
                        borderColor: accent,
                      }
                    : {
                        backgroundColor: isDl ? '#1A1A1A' : '#F8FAFC',
                        color: isDl ? '#BDBDBD' : '#334155',
                        borderColor: isDl ? '#4A4A4A' : '#E2E8F0',
                      }
                }
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onStartBuilding}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold cursor-pointer transition-transform hover:-translate-y-0.5 ${btnRad}`}
          style={{
            backgroundColor: isDl ? '#00BFFF' : accent,
            color: isDl ? '#1A1A1A' : '#FFFFFF',
          }}
        >
          <span>امتحان واقعی در داشبورد</span>
        </button>
      </div>

      {/* TAB 1: LIVE A4 PAPER & HEADER SIMULATOR */}
      {activeTab === 'paper' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4">
            <div className={`p-4 rounded-xl border space-y-3 ${subSurface}`}>
              <div className="text-xs font-bold">قالب سربرگ رسمی</div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'official' as const, label: 'آموزش‌وپرورش' },
                  { id: 'modern' as const, label: 'کارتی مدرن' },
                  { id: 'art' as const, label: 'هنرستانی' },
                ].map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setHeaderStyle(h.id)}
                    className={`py-2 px-2 text-xs font-bold border cursor-pointer ${btnRad}`}
                    style={
                      headerStyle === h.id
                        ? { backgroundColor: accent, color: isDl ? '#1A1A1A' : '#FFFFFF', borderColor: accent }
                        : { borderColor: isDl ? '#4A4A4A' : '#CBD5E1' }
                    }
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={`p-4 rounded-xl border space-y-3 ${subSurface}`}>
              <div className="text-xs font-bold">ردیف امضا و نمره مصحح</div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'double' as const, label: 'دوتایی' },
                  { id: 'single' as const, label: 'تکی وسط' },
                  { id: 'none' as const, label: 'بدون امضا' },
                ].map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGraderMode(g.id)}
                    className={`py-2 px-2 text-xs font-bold border cursor-pointer ${btnRad}`}
                    style={
                      graderMode === g.id
                        ? { backgroundColor: accent, color: isDl ? '#1A1A1A' : '#FFFFFF', borderColor: accent }
                        : { borderColor: isDl ? '#4A4A4A' : '#CBD5E1' }
                    }
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={`p-4 rounded-xl border space-y-3 ${subSurface}`}>
              <div className="text-xs font-bold">تکرار سربرگ در صفحات بعدی</div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'first' as const, label: 'فقط صفحه ۱' },
                  { id: 'all' as const, label: 'همه صفحات' },
                  { id: 'odd' as const, label: 'صفحات فرد' },
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRepeatHeader(r.id)}
                    className={`py-2 px-2 text-xs font-bold border cursor-pointer ${btnRad}`}
                    style={
                      repeatHeader === r.id
                        ? { backgroundColor: accent, color: isDl ? '#1A1A1A' : '#FFFFFF', borderColor: accent }
                        : { borderColor: isDl ? '#4A4A4A' : '#CBD5E1' }
                    }
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Live Simulated A4 Sheet */}
          <div className="lg:col-span-7 bg-white text-slate-900 rounded-xl border-2 border-slate-300 p-5 space-y-3 shadow-md">
            <div
              className={`p-3.5 space-y-2 ${
                headerStyle === 'official'
                  ? 'border-2 border-slate-800 rounded-sm'
                  : headerStyle === 'modern'
                    ? 'border border-sky-300 bg-sky-50/60 rounded-xl'
                    : 'border-2 border-double border-emerald-800 rounded-lg'
              }`}
            >
              <div className="text-center text-xs font-extrabold text-slate-800">
                باسمه تعالی — آزمون هماهنگ نوبت اول ({headerStyle === 'official' ? 'قالب رسمی' : headerStyle === 'modern' ? 'قالب مدرن' : 'قالب هنرستان'})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-700 border-t border-slate-300 pt-2">
                <span>نام و نام خانوادگی: ...........</span>
                <span>پایه و رشته: دوازدهم شبکه</span>
                <span>نام درس: تولید و توسعه وب</span>
                <span>تاریخ: امروز (شمسی)</span>
              </div>
              {graderMode !== 'none' && (
                <div className={`grid ${graderMode === 'double' ? 'grid-cols-2' : 'grid-cols-1 text-center'} gap-2 text-[11px] border-t border-dashed border-slate-300 pt-2 text-slate-600`}>
                  <span>نام و امضای مصحح اول · نمره: ........</span>
                  {graderMode === 'double' && <span>نام و امضای مصحح دوم · نمره نهایی: ........</span>}
                </div>
              )}
            </div>

            <div className="border border-slate-300 rounded-lg overflow-hidden text-xs">
              <div className="grid grid-cols-12 bg-slate-100 font-bold text-slate-800 border-b border-slate-300 py-1.5 px-3">
                <span className="col-span-1">ردیف</span>
                <span className="col-span-9">شرح سؤال</span>
                <span className="col-span-2 text-center">بارم</span>
              </div>
              <div className="grid grid-cols-12 py-2.5 px-3 border-b border-slate-200">
                <span className="col-span-1 font-bold">۱</span>
                <span className="col-span-9">تفاوت اصلی متد GET و POST در ارسال اطلاعات فرم‌های وب را بنویسید.</span>
                <span className="col-span-2 text-center font-bold tabular-nums">۲</span>
              </div>
              <div className="grid grid-cols-12 py-2.5 px-3">
                <span className="col-span-1 font-bold">۲</span>
                <span className="col-span-9">خروجی عبارت <code dir="ltr" className="px-1 bg-slate-100 rounded font-mono">echo 5 + 3 * 2;</code> کدام است؟ الف) ۱۶ ب) ۱۱ ج) ۱۳ د) ۱۰</span>
                <span className="col-span-2 text-center font-bold tabular-nums">۱</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
              <span>تنظیم تکرار سربرگ: <strong>{repeatHeader === 'first' ? 'فقط صفحه اول' : repeatHeader === 'all' ? 'همه صفحات' : 'صفحات فرد'}</strong></span>
              <span className="font-bold text-emerald-700">آماده خروجی Word و PDF A4</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INTERACTIVE AI-TO-JSON LIVE CONVERTER */}
      {activeTab === 'json' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {PLAYGROUND_JSON_SAMPLES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setJsonIdx(i)}
                className={`px-3.5 py-2 text-xs font-bold border cursor-pointer ${btnRad}`}
                style={
                  jsonIdx === i
                    ? { backgroundColor: accent, color: isDl ? '#1A1A1A' : '#FFFFFF', borderColor: accent }
                    : { borderColor: isDl ? '#4A4A4A' : '#CBD5E1' }
                }
              >
                نمونه {s.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#4A4A4A] bg-[#16191D] p-4 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#6EFA5F] font-mono">
                <span>AI_OUTPUT.json</span>
                <span>VALID SCHEMA ✓</span>
              </div>
              <pre dir="ltr" className="text-xs font-mono text-emerald-300 leading-6 overflow-x-auto m-0">
                {activeJson.json}
              </pre>
            </div>

            <div className={`rounded-xl border p-5 space-y-3 ${subSurface}`}>
              <div className="text-xs font-bold" style={{ color: accent }}>
                خروجی تبدیل‌شده در برگه امتحان:
              </div>
              <div className="text-sm font-bold leading-7">{activeJson.renderedTitle}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {activeJson.renderedBody.map((line) => (
                  <div
                    key={line}
                    className={`p-2.5 rounded-lg border text-xs font-medium ${
                      isDl ? 'bg-[#2A2A2A] border-[#4A4A4A] text-white' : 'bg-white border-slate-200 text-slate-800'
                    }`}
                  >
                    {line}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INTERACTIVE PUBLIC QUESTION BANK */}
      {activeTab === 'bank' && (
        <div className="space-y-4">
          <div className="relative max-w-md">
            <Search className={`w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 ${mutedCls}`} />
            <input
              type="text"
              value={bankQuery}
              onChange={(e) => setBankQuery(e.target.value)}
              placeholder="جستجو در بانک نمونه (مثلاً ریاضی، شبکه، زبان، تشریحی)..."
              className={`w-full pr-9 pl-3 py-2.5 text-xs border outline-none ${btnRad} ${
                isDl ? 'bg-[#1A1A1A] border-[#4A4A4A] text-white placeholder:text-[#888]' : 'bg-white border-slate-300 text-slate-900'
              }`}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredBank.map((item) => {
              const copied = copiedBankId === item.id;
              return (
                <div key={item.id} className={`p-4 rounded-xl border space-y-2.5 ${subSurface}`}>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold" style={{ color: accent }}>{item.course} · {item.type}</span>
                    <span className={mutedCls}>{item.score}</span>
                  </div>
                  <p className="text-xs leading-6 font-medium">{item.text}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setCopiedBankId(item.id);
                      setTimeout(() => setCopiedBankId((cur) => (cur === item.id ? null : cur)), 1800);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold border cursor-pointer ${btnRad}`}
                    style={
                      copied
                        ? { backgroundColor: '#10B981', color: '#FFFFFF', borderColor: '#10B981' }
                        : { borderColor: isDl ? '#4A4A4A' : '#CBD5E1' }
                    }
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'به آزمون نمونه اضافه شد' : 'افزودن یک‌کلیکی به آزمون'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: MULTI-FORMAT EXPORT & ANDROID SYNC INSPECTOR */}
      {activeTab === 'exports' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-5 grid grid-cols-2 gap-2.5">
            {[
              { id: 'word' as const, title: 'Word (.docx)', sub: 'قابل ویرایش و استاندارد' },
              { id: 'pdf' as const, title: 'PDF A4 دقیق', sub: 'آماده چاپ بدون تغییر فونت' },
              { id: 'key' as const, title: 'کلید و پاسخ‌نامه', sub: 'جدولی + تشریحی خودکار' },
              { id: 'sheet' as const, title: 'پاسخ‌برگ کنکوری', sub: 'اپتیکال تستی و تشریحی' },
            ].map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setSelectedOutput(o.id)}
                className={`p-4 text-right border transition-all cursor-pointer ${btnRad}`}
                style={
                  selectedOutput === o.id
                    ? { backgroundColor: accent, color: isDl ? '#1A1A1A' : '#FFFFFF', borderColor: accent }
                    : { backgroundColor: isDl ? '#1A1A1A' : '#F8FAFC', borderColor: isDl ? '#4A4A4A' : '#E2E8F0' }
                }
              >
                <div className="text-xs font-extrabold">{o.title}</div>
                <div className="text-[11px] opacity-85 mt-1">{o.sub}</div>
              </button>
            ))}
          </div>

          <div className={`lg:col-span-7 p-5 rounded-xl border space-y-3 ${subSurface}`}>
            <div className="text-sm font-extrabold" style={{ color: accent }}>
              {selectedOutput === 'word'
                ? 'خروجی استاندارد Microsoft Word (.docx)'
                : selectedOutput === 'pdf'
                  ? 'خروجی مستقیم PDF با استاندارد چاپ A4'
                  : selectedOutput === 'key'
                    ? 'کلید سؤالات و راهنمای تصحیح مصحح'
                    : 'پاسخ‌برگ خام دانش‌آموز و کنکوری تستی'}
            </div>
            <p className={`text-xs leading-7 ${mutedCls}`}>
              {selectedOutput === 'word'
                ? 'تمامی جداول بارم‌بندی، سربرگ رسمی، متون ترکیبی فارسی-انگلیسی، پرانتزها و فرمول‌ها با ساختار استاندارد RTL تولید می‌شوند تا بدون هیچ به‌هم‌ریختگی در Word باز و ویرایش شوند.'
                : selectedOutput === 'pdf'
                  ? 'موتور رندر A4 صفحات را با حاشیه استاندارد ۲ سانتی‌متر، شماره‌گذاری خودکار و جلوگیری از نصف‌شدن سؤالات بین دو صفحه آماده چاپ مستقیم می‌کند.'
                  : selectedOutput === 'key'
                    ? 'پاسخ‌نامه تشریحی و جدول کلید سؤالات تستی به‌صورت خودکار از روی پاسخ‌های ثبت‌شده شما ساخته می‌شود و بارم هر بخش را جداگانه نمایش می‌دهد.'
                    : 'مناسب برگزاری آزمون‌های آزمایشی و هماهنگ مدارس با جدول شماره‌گذاری خودکار گزینه‌ها و جای مشخصات دانش‌آموز.'}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-bold">
              <span className="inline-flex items-center gap-1 text-emerald-500">
                <CheckCircle2 className="w-4 h-4" /> بدون واترمارک اضافی
              </span>
              <span className="inline-flex items-center gap-1" style={{ color: isDl ? '#00BFFF' : accent }}>
                <Smartphone className="w-4 h-4" /> همگام با اپلیکیشن اندروید
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ─── Android Cafe Bazaar & Myket Download Section ─── */
export const AndroidDownloadBlock: React.FC<{
  title: string;
  subtitle: string;
  bazaarUrl: string;
  myketUrl: string;
  comingSoon: boolean;
  template: LandingTemplateId;
}> = ({ title, subtitle, bazaarUrl, myketUrl, comingSoon, template }) => {
  const isDl = template === 'deep-learning';
  const isSketch = template === 'sketch-note';
  const isVoxel = template === 'voxel-isometric';
  const isRadial = template === 'corporate-radial';

  const containerCls = isDl
    ? 'bg-[#2A2A2A] text-white border border-[#4A4A4A] rounded-lg shadow-[0_12px_36px_rgba(0,0,0,0.4)]'
    : isSketch
      ? 'bg-[#FFFDF7] border-2 border-[#0E2A5C] rounded-xl shadow-[6px_6px_0_rgba(14,42,92,0.16)]'
      : isVoxel
        ? 'bg-white border-2 border-[#5D4037]/25 rounded-2xl shadow-[0_8px_0_rgba(93,64,55,0.16)]'
        : isRadial
          ? 'bg-[#F0FDFA] border border-[#008B8B]/30 rounded-[32px]'
          : template === 'healthtech'
            ? 'bg-[#F0FDFA] border border-teal-200/80 rounded-3xl'
            : 'bg-slate-900 text-white rounded-3xl';

  const isDark = template === 'edtech' || isDl;
  const headingColor = isDark
    ? 'text-white'
    : isSketch
      ? 'text-[#0E2A5C]'
      : isVoxel
        ? 'text-[#5D4037]'
        : 'text-slate-900';
  const bodyColor = isDl ? 'text-[#BDBDBD]' : isDark ? 'text-slate-300' : 'text-slate-600';
  const btnRadius = isRadial ? 'rounded-full' : isDl ? 'rounded-lg' : 'rounded-xl';

  return (
    <div className={`${containerCls} p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center`}>
      <div className="lg:col-span-7 space-y-4">
        <div
          className={`inline-flex items-center gap-2 text-xs font-bold ${
            isDl ? 'text-[#76B900]' : isDark ? 'text-[#FFC107]' : isSketch ? 'text-[#D12828]' : 'text-[#008B8B]'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          <span>نسخه اندروید (هماهنگ با حساب کاربری وب)</span>
          {comingSoon && <span>· انتشار نسخه جدید به‌زودی</span>}
        </div>
        <h2 className={`text-2xl sm:text-3xl font-extrabold leading-snug ${headingColor}`}>
          {title}
        </h2>
        <p className={`text-sm sm:text-base leading-7 max-w-2xl ${bodyColor}`}>{subtitle}</p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          {/* Cafe Bazaar Download Button */}
          <a
            href={bazaarUrl || 'https://cafebazaar.ir'}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-3 px-5 py-3 ${btnRadius} bg-[#0F9D58] hover:bg-[#0B8043] text-white font-bold text-sm transition-all shadow-sm hover:-translate-y-0.5 whitespace-nowrap`}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
              <rect width="24" height="24" rx="6" fill="rgba(255,255,255,0.2)" />
              <path
                d="M7 9.5C7 8.12 8.12 7 9.5 7H14.5C15.88 7 17 8.12 17 9.5V15.5C17 16.33 16.33 17 15.5 17H8.5C7.67 17 7 16.33 7 15.5V9.5Z"
                stroke="#FFFFFF"
                strokeWidth="1.8"
              />
              <path d="M9.5 10.5C9.5 12 10.6 13 12 13C13.4 13 14.5 12 14.5 10.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="flex flex-col text-right leading-tight">
              <span className="text-[10px] font-medium opacity-90">
                {comingSoon ? 'به‌زودی در' : 'دریافت نسخه اندروید از'}
              </span>
              <span className="text-sm font-extrabold">کافه‌بازار (Cafe Bazaar)</span>
            </span>
          </a>

          {/* Myket Download Button */}
          <a
            href={myketUrl || 'https://myket.ir'}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-3 px-5 py-3 ${btnRadius} bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-sm transition-all shadow-sm hover:-translate-y-0.5 whitespace-nowrap`}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
              <rect width="24" height="24" rx="6" fill="rgba(255,255,255,0.2)" />
              <path
                d="M7 15.5L10.2 8.5L12.5 13L14.5 9.5L17 15.5"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="flex flex-col text-right leading-tight">
              <span className="text-[10px] font-medium opacity-90">
                {comingSoon ? 'به‌زودی در' : 'دریافت نسخه اندروید از'}
              </span>
              <span className="text-sm font-extrabold">مایکت (Myket)</span>
            </span>
          </a>
        </div>
      </div>

      {/* Compact Android Phone Preview Mockup */}
      <div className="lg:col-span-5 flex justify-center">
        <div
          className={`w-full max-w-[270px] rounded-[28px] border-4 p-4 space-y-3 ${
            isDark
              ? 'bg-slate-800 border-slate-700 text-white'
              : isSketch
                ? 'bg-white border-[#0E2A5C] text-[#0E2A5C]'
                : 'bg-white border-slate-800 text-slate-900 shadow-lg'
          }`}
        >
          <div className="w-12 h-1.5 rounded-full bg-slate-400/50 mx-auto" />
          <div className="flex items-center justify-between text-xs font-bold pt-1">
            <span>طراح سوال اندروید</span>
            <span className="text-emerald-500 font-mono">Kotlin</span>
          </div>
          <div className={`p-3 rounded-xl text-xs space-y-1.5 ${isDark ? 'bg-slate-900/80' : 'bg-slate-50 border border-slate-200'}`}>
            <div className="font-bold">آزمون ریاضی دهم — نوبت اول</div>
            <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              ۱۴ سؤال · بارم ۲۰ نمره · همگام با وب
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
            <div className={`p-2.5 rounded-xl text-center ${isDark ? 'bg-[#FF6B00] text-white' : 'bg-emerald-600 text-white'}`}>
              خروجی PDF
            </div>
            <div className={`p-2.5 rounded-xl text-center ${isDark ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
              بانک سؤالات
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ─── Specialized Question Designer Tools Interactive 2x2 Bento ─── */
const TOOL_QUESTION_TYPES = [
  {
    id: 'mcq',
    label: 'چندگزینه‌ای (تستی)',
    hint: '۴ گزینه با چیدمان افقی/ستونی + کلید پاسخ خودکار و پاسخ‌برگ اپتیکال',
  },
  {
    id: 'desc',
    label: 'تشریحی کامل',
    hint: 'فضای پاسخ تشریحی + میز تصحیح دبیر و تعداد خطوط تنظیم‌پذیر',
  },
  {
    id: 'tf',
    label: 'صحیح و غلط',
    hint: 'سؤالات صحیح/غلط فارسی یا True/False انگلیسی با ثبت سریع بارم',
  },
  {
    id: 'code',
    label: 'کدنویسی و تصویر',
    hint: 'قطعه کد چپ‌چین، جدول بردردار، نمودار و درج تصویر کنار سؤال',
  },
] as const;

const TOOL_BANK_SUBJECTS = [
  { id: 'math', title: 'ریاضی و آمار', count: '۴۸ سؤال', defaultChecked: true },
  { id: 'physics', title: 'فیزیک و آزمایشگاه', count: '۳۶ سؤال', defaultChecked: true },
  { id: 'cs', title: 'برنامه‌نویسی و شبکه', count: '۶۴ سؤال', defaultChecked: false },
];

export const SpecializedToolsSection: React.FC<{
  template: LandingTemplateId;
}> = ({ template }) => {
  const [selectedQType, setSelectedQType] = useState<'mcq' | 'desc' | 'tf' | 'code'>('desc');
  const [graphMode, setGraphMode] = useState<'parabola' | 'wave'>('parabola');
  const [checkedSubjects, setCheckedSubjects] = useState<Record<string, boolean>>({
    math: true,
    physics: true,
    cs: false,
  });
  const [bubbleAnswers, setBubbleAnswers] = useState<number[]>([0, 2, 3, 0]);

  const isDl = template === 'deep-learning';
  const isSketch = template === 'sketch-note';
  const isVoxel = template === 'voxel-isometric';
  const accent = isDl
    ? '#76B900'
    : template === 'edtech'
      ? '#FF6B00'
      : template === 'healthtech'
        ? '#0F766E'
        : template === 'corporate-radial'
          ? '#008B8B'
          : isVoxel
            ? '#448AFF'
            : '#D12828';
  const warmAccent = isDl ? '#F59E0B' : '#EA580C';

  const cardBg = isDl
    ? 'bg-[#1F1F22] border-[#323238] text-white'
    : isSketch
      ? 'bg-[#FFFDF7] border-2 border-[#0E2A5C] text-[#0E2A5C] shadow-[5px_5px_0_rgba(14,42,92,0.14)]'
      : isVoxel
        ? 'bg-white border-2 border-[#5D4037]/20 text-[#5D4037] shadow-[0_6px_0_rgba(93,64,55,0.15)]'
        : 'bg-white border-slate-200 text-slate-900 shadow-[0_6px_28px_rgba(15,23,42,0.05)]';

  const innerSurface = isDl
    ? 'bg-[#17171A] border-[#2C2C32]'
    : 'bg-slate-50 border-slate-200/90';

  const mutedText = isDl ? 'text-[#A1A1AA]' : 'text-slate-600';

  const selectedCount = Object.values(checkedSubjects).filter(Boolean).length;
  const activeTypeInfo =
    TOOL_QUESTION_TYPES.find((item) => item.id === selectedQType) || TOOL_QUESTION_TYPES[0];

  const persianNums = ['۱', '۲', '۳', '۴'];

  return (
    <div className="space-y-8">
      {/* Header matching screenshot right-aligned editorial hierarchy */}
      <div className="max-w-2xl space-y-2.5">
        <div className="text-xs sm:text-sm font-extrabold" style={{ color: isDl ? '#FBBF24' : accent }}>
          ابزارهای تخصصی طراح سؤال
        </div>
        <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight">
          هر آنچه برای طراحی سؤال دقیق و برگه استاندارد نیاز دارید.
        </h2>
        <p className={`text-sm sm:text-base leading-7 ${mutedText}`}>
          پیش‌نمایش تعاملی قابلیت‌های اصلی استودیوی طراحی آزمون و بانک سؤالات سامانه:
        </p>
      </div>

      {/* 2x2 Interactive Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1 (Top Right in RTL): Question Types */}
        <div className={`rounded-2xl border p-5 sm:p-6 flex flex-col justify-between gap-5 ${cardBg}`}>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              {TOOL_QUESTION_TYPES.map((item) => {
                const active = selectedQType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedQType(item.id)}
                    className={`flex items-center justify-between gap-2 px-3.5 py-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? isDl
                          ? 'bg-[#3A1C1C]/80 border-[#EF4444] text-white'
                          : 'bg-emerald-50 border-emerald-500 text-emerald-950'
                        : isDl
                          ? 'bg-[#26262B] border-[#383840] text-slate-200 hover:border-[#52525B]'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.id === 'code' ? (
                      <Code2 className="w-4 h-4 shrink-0 opacity-80" />
                    ) : (
                      <ListChecks className="w-4 h-4 shrink-0 opacity-80" />
                    )}
                  </button>
                );
              })}
            </div>
            <div className={`text-center text-xs font-medium pt-1 ${mutedText}`}>
              {activeTypeInfo.hint}
            </div>
          </div>

          <div className={`pt-4 border-t space-y-1.5 ${isDl ? 'border-[#2E2E34]' : 'border-slate-200/80'}`}>
            <div className="flex items-center gap-2">
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${warmAccent}20`, color: warmAccent }}
              >
                <FileText className="w-4 h-4" />
              </span>
              <h3 className="text-base font-extrabold">انواع سؤال در یک آزمون</h3>
            </div>
            <p className={`text-xs sm:text-sm leading-6 ${mutedText}`}>
              سؤالات تستی، صحیح/غلط، تشریحی، وصل‌کردنی و کدی را به‌دلخواه کنار هم قرار دهید و برای هرکدام بارم و کلید مجزا تعریف کنید.
            </p>
          </div>
        </div>

        {/* Card 2 (Top Left in RTL): Interactive Math Parabola / Physics Wave */}
        <div className={`rounded-2xl border p-5 sm:p-6 flex flex-col justify-between gap-5 ${cardBg}`}>
          <div className={`rounded-xl border p-4 space-y-3 ${innerSurface}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setGraphMode('parabola')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    graphMode === 'parabola'
                      ? isDl
                        ? 'bg-[#EF4444]/25 text-[#FCA5A5] border border-[#EF4444]/50'
                        : 'bg-rose-100 text-rose-800 border border-rose-300'
                      : `${mutedText} hover:opacity-100`
                  }`}
                >
                  نمودار تابع
                </button>
                <button
                  type="button"
                  onClick={() => setGraphMode('wave')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    graphMode === 'wave'
                      ? isDl
                        ? 'bg-[#00BFFF]/20 text-[#7DD3FC] border border-[#00BFFF]/50'
                        : 'bg-sky-100 text-sky-800 border border-sky-300'
                      : `${mutedText} hover:opacity-100`
                  }`}
                >
                  موج فیزیک
                </button>
              </div>
              <span
                dir="ltr"
                className="text-xs font-mono font-bold"
                style={{ color: isDl ? '#FBBF24' : '#B45309' }}
              >
                {graphMode === 'parabola' ? 'y = x² - 4x + 3' : 'y = 2·sin(ωt)'}
              </span>
            </div>

            {/* Crisp SVG Mathematical / Physics Canvas */}
            <svg viewBox="0 0 320 124" className="w-full h-[118px]" aria-label="پیش‌نمایش رسم نمودار">
              {/* Coordinate Grid */}
              {[30, 56, 82, 108].map((y) => (
                <line
                  key={`h-${y}`}
                  x1="36"
                  y1={y}
                  x2="284"
                  y2={y}
                  stroke={isDl ? '#2F2F36' : '#E2E8F0'}
                  strokeWidth="1"
                />
              ))}
              {[70, 105, 140, 175, 210, 245].map((x) => (
                <line
                  key={`v-${x}`}
                  x1={x}
                  y1="16"
                  x2={x}
                  y2="112"
                  stroke={isDl ? '#2F2F36' : '#E2E8F0'}
                  strokeWidth="1"
                />
              ))}
              {/* Axes */}
              <line x1="36" y1="88" x2="284" y2="88" stroke={isDl ? '#52525B' : '#94A3B8'} strokeWidth="1.4" />
              <line x1="160" y1="14" x2="160" y2="112" stroke={isDl ? '#52525B' : '#94A3B8'} strokeWidth="1.4" />

              {graphMode === 'parabola' ? (
                <>
                  <path
                    d="M 102 22 Q 160 156 218 22"
                    fill="none"
                    stroke="#EF4444"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                  {/* Roots and Vertex */}
                  <circle cx="131" cy="88" r="3.6" fill="#F97316" />
                  <circle cx="189" cy="88" r="3.6" fill="#F97316" />
                  <circle cx="160" cy="89" r="4.2" fill="#FACC15" />
                </>
              ) : (
                <>
                  <path
                    d="M 48 64 C 72 16, 96 16, 120 64 C 144 112, 168 112, 192 64 C 216 16, 240 16, 264 64"
                    fill="none"
                    stroke={isDl ? '#38BDF8' : '#0284C7'}
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                  <circle cx="84" cy="28" r="3.6" fill="#FACC15" />
                  <circle cx="156" cy="100" r="3.6" fill="#F97316" />
                  <circle cx="228" cy="28" r="3.6" fill="#FACC15" />
                </>
              )}
            </svg>
          </div>

          <div className={`pt-4 border-t space-y-1.5 ${isDl ? 'border-[#2E2E34]' : 'border-slate-200/80'}`}>
            <div className="flex items-center gap-2">
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${warmAccent}20`, color: warmAccent }}
              >
                <Activity className="w-4 h-4" />
              </span>
              <h3 className="text-base font-extrabold">نمودار تابع، شکل و فرمول</h3>
            </div>
            <p className={`text-xs sm:text-sm leading-6 ${mutedText}`}>
              با ابزار رسم داخلی سامانه، نمودار توابع ریاضی، شکل هندسی، مدار فیزیک و مدل اتمی شیمی را مستقیم کنار متن سؤال قرار دهید.
            </p>
          </div>
        </div>

        {/* Card 3 (Bottom Right in RTL): Interactive Subject Bank Checklist */}
        <div className={`rounded-2xl border p-5 sm:p-6 flex flex-col justify-between gap-5 ${cardBg}`}>
          <div className="space-y-2.5">
            {TOOL_BANK_SUBJECTS.map((sub) => {
              const checked = Boolean(checkedSubjects[sub.id]);
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() =>
                    setCheckedSubjects((prev) => ({ ...prev, [sub.id]: !prev[sub.id] }))
                  }
                  className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    checked
                      ? isDl
                        ? 'bg-[#361B1D]/75 border-[#EF4444]/70 text-white'
                        : 'bg-emerald-50/90 border-emerald-500 text-emerald-950'
                      : isDl
                        ? 'bg-[#222227] border-[#34343C] text-slate-300 hover:border-[#4B4B55]'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                        checked
                          ? isDl
                            ? 'bg-[#EF4444] border-[#EF4444] text-white'
                            : 'bg-emerald-600 border-emerald-600 text-white'
                          : isDl
                            ? 'border-[#52525B] bg-transparent'
                            : 'border-slate-300 bg-white'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <span>{sub.title}</span>
                  </div>
                  <span className={`text-[11px] font-semibold ${mutedText}`}>{sub.count}</span>
                </button>
              );
            })}
            <div className={`text-center text-xs font-medium pt-1 ${mutedText}`}>
              {selectedCount > 0
                ? `${['۰', '۱', '۲', '۳'][selectedCount] || selectedCount} دسته درسی برای افزودن به برگه انتخاب شد`
                : 'روی هر درس کلیک کنید تا به برگه اضافه شود'}
            </div>
          </div>

          <div className={`pt-4 border-t space-y-1.5 ${isDl ? 'border-[#2E2E34]' : 'border-slate-200/80'}`}>
            <div className="flex items-center gap-2">
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${accent}22`, color: accent }}
              >
                <BookOpen className="w-4 h-4" />
              </span>
              <h3 className="text-base font-extrabold">بانک سؤالات و تمپلیت آماده</h3>
            </div>
            <p className={`text-xs sm:text-sm leading-6 ${mutedText}`}>
              سؤالات و قالب‌های پرتکرار خود را یک‌بار ذخیره کنید و در آزمون‌های بعدی با یک کلیک یا انتخاب تصادفی اضافه نمایید.
            </p>
          </div>
        </div>

        {/* Card 4 (Bottom Left in RTL): Interactive Optical Answer Sheet Key */}
        <div className={`rounded-2xl border p-5 sm:p-6 flex flex-col justify-between gap-5 ${cardBg}`}>
          <div className="flex items-center justify-center">
            <div className={`w-full max-w-[330px] rounded-xl border p-4 space-y-3 ${innerSurface}`}>
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className={mutedText}>کلید تعاملی پاسخ‌برگ</span>
                <span dir="ltr" className="font-mono" style={{ color: warmAccent }}>
                  A4 · B Mitra
                </span>
              </div>
              <div className="space-y-2.5">
                {bubbleAnswers.map((ansIdx, rowIdx) => (
                  <div key={rowIdx} className="flex items-center justify-between gap-3">
                    <span className="text-xs font-extrabold w-5 text-center">
                      {persianNums[rowIdx]}
                    </span>
                    <div className="flex items-center gap-3" dir="ltr">
                      {[0, 1, 2, 3].map((opt) => {
                        const active = ansIdx === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setBubbleAnswers((prev) =>
                                prev.map((v, idx) => (idx === rowIdx ? opt : v))
                              )
                            }
                            aria-label={`سؤال ${rowIdx + 1} گزینه ${opt + 1}`}
                            className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all cursor-pointer ${
                              active
                                ? 'border-[#EA580C] bg-[#EA580C]/20 scale-105'
                                : isDl
                                  ? 'border-[#3F3F46] bg-[#222227] hover:border-[#71717A]'
                                  : 'border-slate-300 bg-white hover:border-slate-400'
                            }`}
                          >
                            {active && <span className="w-2.5 h-2.5 rounded-full bg-[#EA580C]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className={`pt-4 border-t space-y-1.5 ${isDl ? 'border-[#2E2E34]' : 'border-slate-200/80'}`}>
            <div className="flex items-center gap-2">
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${accent}22`, color: accent }}
              >
                <LayoutTemplate className="w-4 h-4" />
              </span>
              <h3 className="text-base font-extrabold">پاسخ‌برگ اپتیکال و کلید خودکار</h3>
            </div>
            <p className={`text-xs sm:text-sm leading-6 ${mutedText}`}>
              روی دایره‌ها کلیک کنید؛ پاسخ‌برگ کنکوری A4 و جدول کلید سؤالات هم‌زمان با طراحی آزمون بدون کار اضافی ساخته می‌شود.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ─── Official Exam Header Templates Showcase (Classic + 2 Popular Headers) ─── */
export const HeaderTemplatesShowcase: React.FC<{
  template: LandingTemplateId;
  onTryNow: () => void;
}> = ({ template, onTryNow }) => {
  const isDl = template === 'deep-learning';
  const accent = isDl
    ? '#76B900'
    : template === 'edtech'
      ? '#FF6B00'
      : template === 'healthtech'
        ? '#0F766E'
        : template === 'corporate-radial'
          ? '#008B8B'
          : template === 'voxel-isometric'
            ? '#448AFF'
            : '#D12828';

  const outerCardCls = isDl
    ? 'bg-[#222226] border-[#383842] text-white'
    : 'bg-white border-slate-200 text-slate-900 shadow-xs';
  const mutedCls = isDl ? 'text-[#BDBDBD]' : 'text-slate-600';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <div className="text-xs sm:text-sm font-extrabold" style={{ color: accent }}>
            نمونه سربرگ‌های رسمی و استاندارد A4
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
            سربرگ کلاسیک آموزش‌وپرورش و ۲ قالب محبوب دبیران و هنرستان‌ها
          </h2>
          <p className={`text-sm leading-7 ${mutedCls}`}>
            در کنار ۱۱ قالب آماده سربرگ، تاریخ شمسی خودکار، تنظیم تکرار سربرگ در صفحات و ردیف امضای مصحح (دوتایی، تکی یا بدون امضا) در تمام خروجی‌های PDF و Word رعایت می‌شود.
          </p>
        </div>
        <button
          type="button"
          onClick={onTryNow}
          className="px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-opacity hover:opacity-90"
          style={{ backgroundColor: accent, color: isDl ? '#1A1A1A' : '#FFFFFF' }}
        >
          انتخاب و شخصی‌سازی سربرگ در داشبورد
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 1. Classic Official Ministry of Education Header */}
        <article className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 ${outerCardCls}`}>
          <div className="bg-white text-slate-900 rounded-lg border-2 border-slate-900 p-3 space-y-2 text-[10px] leading-5 shadow-xs">
            <div className="text-center font-extrabold text-[11px] border-b border-slate-800 pb-1">
              باسمه تعالی
              <div className="text-[9.5px] font-bold text-slate-700">
                وزارت آموزش و پرورش — آزمون نوبت اول سال تحصیلی ۱۴۰۵-۱۴۰۴
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 border-b border-slate-800 pb-1.5">
              <div>نام و نام خانوادگی: ..................</div>
              <div>پایه و رشته: دوازدهم ریاضی</div>
              <div>نام درس: حسابان ۲</div>
              <div>تاریخ آزمون: ۱۴۰۴/۱۰/۱۲ · مدت: ۹۰ دقیقه</div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[9px] text-slate-700 border-b border-slate-400 pb-1">
              <div>نمره به عدد و حروف: ........ · امضای مصحح اول</div>
              <div>نمره تجدیدنظر: ........ · امضای مصحح دوم</div>
            </div>
            <div className="border border-slate-800 text-[9.5px]">
              <div className="grid grid-cols-12 bg-slate-100 font-bold border-b border-slate-800 px-1.5 py-0.5">
                <span className="col-span-2">ردیف</span>
                <span className="col-span-8">شرح سؤال</span>
                <span className="col-span-2 text-center">بارم</span>
              </div>
              <div className="grid grid-cols-12 px-1.5 py-1">
                <span className="col-span-2 font-bold">۱</span>
                <span className="col-span-8">مشتق تابع f(x) = x³ - 3x را بیابید.</span>
                <span className="col-span-2 text-center font-bold">۱.۵</span>
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <h3 className="text-sm font-extrabold">۱. سربرگ کلاسیک رسمی آموزش‌وپرورش</h3>
            <p className={`text-xs leading-6 ${mutedCls}`}>
              کادر استاندارد دوخطی با ردیف کامل مشخصات دانش‌آموز، تاریخ روز، جدول بارم‌بندی و بخش امضای مصحح اول و دوم.
            </p>
          </div>
        </article>

        {/* 2. Modern Card Header */}
        <article className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 ${outerCardCls}`}>
          <div className="bg-white text-slate-900 rounded-xl border border-slate-300 overflow-hidden text-[10px] leading-5 shadow-xs">
            <div className="bg-slate-900 text-white px-3 py-2 flex items-center justify-between">
              <span className="font-extrabold text-[11px]">آزمون هماهنگ جامع — دبیرستان نمونه</span>
              <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-extrabold text-[9px]">
                بارم: ۲۰ نمره
              </span>
            </div>
            <div className="p-3 space-y-2">
              <div className="grid grid-cols-2 gap-1.5 bg-slate-50 border border-slate-200 rounded-lg p-2">
                <div>نام و نام خانوادگی: ..................</div>
                <div>نام درس: فیزیک دوازدهم</div>
                <div>پایه و رشته: تجربی</div>
                <div>تاریخ: امروز · زمان: ۷۵ دقیقه</div>
              </div>
              <div className="rounded-lg border border-slate-200 p-2 space-y-1">
                <div className="flex items-center justify-between font-bold text-slate-800">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-4 h-4 rounded-full bg-slate-900 text-white inline-flex items-center justify-center text-[9px]">
                      ۱
                    </span>
                    <span>قانون دوم نیوتن را تعریف کرده و رابطه آن را بنویسید.</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[9px]">۲ نمره</span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <h3 className="text-sm font-extrabold">۲. سربرگ مدرن کارتی (نوار شاخص)</h3>
            <p className={`text-xs leading-6 ${mutedCls}`}>
              چیدمان مدرن با نوار عنوان متمایز، کارت‌های مشخصات مرتب و شماره‌گذاری دایره‌ای مناسب مدارس غیرانتفاعی و آزمون‌های آزمایشی.
            </p>
          </div>
        </article>

        {/* 3. Vocational / School Emblem Official Header */}
        <article className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 ${outerCardCls}`}>
          <div className="bg-white text-slate-900 rounded-lg border-2 border-double border-emerald-900 p-3 space-y-2 text-[10px] leading-5 shadow-xs">
            <div className="flex items-center justify-between gap-2 border-b border-emerald-900/40 pb-1.5">
              <div className="w-9 h-9 rounded-lg border border-emerald-800 bg-emerald-50 flex items-center justify-center font-extrabold text-[9px] text-emerald-900 shrink-0">
                لوگو
              </div>
              <div className="text-center flex-1">
                <div className="font-extrabold text-[10.5px] text-emerald-950">
                  هنرستان فنی و حرفه‌ای شهید بهشتی
                </div>
                <div className="text-[9px] text-slate-600">
                  ارزشیابی پودمانی · شبکه و نرم‌افزار رایانه
                </div>
              </div>
              <div className="text-left text-[9px] text-slate-600 shrink-0">
                <div>صفحه ۱ از ۲</div>
                <div>مدت: ۶۰ دقیقه</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[9.5px]">
              <div>نام هنرجو: ....................</div>
              <div>درس: تولید و توسعه وب</div>
              <div>پایه: دوازدهم</div>
              <div>تاریخ: امروز (شمسی)</div>
            </div>
            <div className="border-t border-dashed border-slate-300 pt-1.5 text-[9.5px] flex items-center justify-between">
              <span>۱. تفاوت کلید اصلی و کلید خارجی در SQL چیست؟</span>
              <span className="font-bold text-emerald-900">۲.۵</span>
            </div>
          </div>

          <div className="space-y-1">
            <h3 className="text-sm font-extrabold">۳. سربرگ رسمی لوگودار هنرستان و مدرسه</h3>
            <p className={`text-xs leading-6 ${mutedCls}`}>
              دارای جایگاه اختصاصی لوگوی مدرسه یا هنرستان، شماره‌گذاری خودکار صفحات و طراحی هماهنگ برای آزمون‌های پودمانی و عملی.
            </p>
          </div>
        </article>
      </div>
    </div>
  );
};

/* ─── Rich 5-Column Footer Matching Screenshot ─── */
export const LandingRichFooter: React.FC<{
  settings: LandingSiteSettings;
  template: LandingTemplateId;
  onPrimaryAction: () => void;
}> = ({ settings, template, onPrimaryAction }) => {
  const isDl = template === 'deep-learning';
  const isSketch = template === 'sketch-note';
  const isVoxel = template === 'voxel-isometric';
  const accent = isDl
    ? '#F59E0B'
    : template === 'edtech'
      ? '#FF6B00'
      : template === 'healthtech'
        ? '#0F766E'
        : template === 'corporate-radial'
          ? '#008B8B'
          : isVoxel
            ? '#448AFF'
            : '#D12828';

  const footerSurface = isDl
    ? 'bg-[#121214] border-t border-[#27272C] text-white'
    : isSketch
      ? 'bg-[#ECE7DC] border-t-2 border-[#0E2A5C]/25 text-[#0E2A5C]'
      : isVoxel
        ? 'bg-[#DBE7FD] border-t-2 border-[#5D4037]/15 text-[#5D4037]'
        : 'bg-[#111317] border-t border-slate-800 text-white';

  const isDarkFooter = !isSketch && !isVoxel;
  const mutedCls = isDarkFooter ? 'text-slate-400' : 'opacity-75';
  const linkCls = isDarkFooter
    ? 'text-slate-300 hover:text-white transition-colors'
    : 'opacity-85 hover:opacity-100 hover:underline transition-opacity';

  const normalizeTarrahEmail = (v?: string) => {
    const raw = (v || '').trim();
    if (!raw || raw.toLowerCase() === 'support@azmoongram.ir') return 'support@tarrahsoal.ir';
    return raw;
  };
  const normalizeTarrahSocial = (v: string | undefined, fallback: string) => {
    const raw = (v || '').trim();
    if (!raw || /azmoongram/i.test(raw)) return fallback;
    return raw;
  };
  const buildSocialUrl = (raw: string, base: string) => {
    const clean = raw.trim();
    if (/^https?:\/\//i.test(clean)) return clean;
    if (/^[a-z0-9.-]+\.[a-z]{2,}\//i.test(clean)) return `https://${clean}`;
    return `${base}${clean.replace(/^@+/, '')}`;
  };

  const footerEmailDisplay = normalizeTarrahEmail(settings.footerEmail);
  const socials = [
    {
      key: 'telegram',
      label: 'تلگرام طراح سوال',
      href: buildSocialUrl(normalizeTarrahSocial(settings.socialTelegram, '@tarrahsoal'), 'https://t.me/'),
      hoverCls: 'hover:bg-[#229ED9]/15 hover:border-[#229ED9] hover:text-[#229ED9] hover:shadow-[0_8px_20px_-4px_rgba(34,158,217,0.45)]',
      icon: (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
          <path d="M21.9 4.6c.3-1.1-.6-2-1.7-1.6L2.9 9.7c-1.2.5-1.1 2.2.1 2.6l4.4 1.4 1.7 5.2c.3 1 1.6 1.3 2.3.5l2.5-2.5 4.3 3.1c.9.7 2.2.2 2.4-.9l1.3-14.5zM9.6 13.6l8.3-5.2-6.5 6.4-.3 3.1-1.3-3.9-.2-.4z" />
        </svg>
      ),
    },
    {
      key: 'instagram',
      label: 'اینستاگرام طراح سوال',
      href: buildSocialUrl(normalizeTarrahSocial(settings.socialInstagram, '@tarrahsoal'), 'https://instagram.com/'),
      hoverCls: 'hover:bg-[#E1306C]/15 hover:border-[#E1306C] hover:text-[#E1306C] hover:shadow-[0_8px_20px_-4px_rgba(225,48,108,0.45)]',
      icon: (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      ),
    },
    {
      key: 'eitaa',
      label: 'ایتا طراح سوال',
      href: buildSocialUrl(normalizeTarrahSocial(settings.socialEitaa, '@tarrahsoal'), 'https://eitaa.com/'),
      hoverCls: 'hover:bg-[#F97316]/15 hover:border-[#F97316] hover:text-[#F97316] hover:shadow-[0_8px_20px_-4px_rgba(249,115,22,0.45)]',
      icon: (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3c4.97 0 9 3.69 9 8.25 0 4.56-4.03 8.25-9 8.25-1.26 0-2.46-.24-3.55-.67L4 20.5l1.15-3.6C3.8 15.45 3 13.45 3 11.25 3 6.69 7.03 3 12 3z" />
          <path d="M8.5 11.5c1.2-2.2 4.6-2.8 6.5-1.3-1.4 1-2.5 2.3-2.5 3.8" />
        </svg>
      ),
    },
    {
      key: 'bale',
      label: 'بله طراح سوال',
      href: buildSocialUrl(normalizeTarrahSocial(settings.socialBale, '@tarrahsoal'), 'https://ble.ir/'),
      hoverCls: 'hover:bg-[#10B981]/15 hover:border-[#10B981] hover:text-[#10B981] hover:shadow-[0_8px_20px_-4px_rgba(16,185,129,0.45)]',
      icon: (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-2.9-.38-4.12-1.05L3 20.5l1.55-5.1A8.46 8.46 0 0 1 4 11.5a8.5 8.5 0 0 1 17 0z" />
          <path d="M8.8 11.8l2.2 2.2 4.4-4.4" />
        </svg>
      ),
    },
    {
      key: 'aparat',
      label: 'آپارات طراح سوال',
      href: buildSocialUrl(normalizeTarrahSocial(settings.socialAparat, 'aparat.com/tarrahsoal'), 'https://aparat.com/'),
      hoverCls: 'hover:bg-[#EC4899]/15 hover:border-[#EC4899] hover:text-[#EC4899] hover:shadow-[0_8px_20px_-4px_rgba(236,72,153,0.45)]',
      icon: (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <circle cx="9.2" cy="9.2" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="14.8" cy="9.2" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="9.2" cy="14.8" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="14.8" cy="14.8" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
        </svg>
      ),
    },
    {
      key: 'linkedin',
      label: 'لینکدین طراح سوال',
      href: buildSocialUrl(normalizeTarrahSocial(settings.socialLinkedin, 'linkedin.com/company/tarrahsoal'), 'https://linkedin.com/company/'),
      hoverCls: 'hover:bg-[#0A66C2]/15 hover:border-[#0A66C2] hover:text-[#0A66C2] hover:shadow-[0_8px_20px_-4px_rgba(10,102,194,0.45)]',
      icon: (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-current" aria-hidden="true">
          <path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5C4.14 3.5 3.25 4.39 3.25 5.5C3.25 6.6 4.14 7.5 5.25 7.5C6.35 7.5 7.25 6.6 7.25 5.5C7.25 4.39 6.35 3.5 5.25 3.5ZM20.44 13.02C20.44 9.88 18.76 8.22 16.22 8.22C14.37 8.22 13.45 9.24 13 9.98V8.5H9.63C9.68 9.48 9.63 19.5 9.63 19.5H13V13.36C13 13.02 13.03 12.69 13.13 12.45C13.4 11.78 14.01 11.09 15.05 11.09C16.39 11.09 17.05 12.11 17.05 13.6V19.5H20.44V13.02Z" />
        </svg>
      ),
    },
  ];

  return (
    <footer className={`${footerSurface} pt-14 pb-8`}>
      <div className="max-w-[1280px] mx-auto px-6 space-y-10">
        {/* 5-Column RTL Grid matching screenshot */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-7 items-start">
          {/* Col 1 (Rightmost, 4 cols): Brand, About, Contact & Icon-Only Social Links */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0"
                style={{
                  backgroundColor: isDarkFooter ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
                  color: accent,
                  border: `1px solid ${accent}44`,
                }}
              >
                <FileText className="w-5 h-5" />
              </div>
              <span className="text-xl font-extrabold tracking-tight">{settings.brandName || 'طراح سوال'}</span>
            </div>

            <p className={`text-xs sm:text-[13px] leading-7 ${mutedCls}`}>
              {settings.footerAboutText || settings.brandTagline}
            </p>

            {/* Contact Info Rows */}
            <div className={`space-y-2 text-xs ${mutedCls}`}>
              {settings.footerPhone && (
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />
                  <span dir="ltr" className="font-mono font-semibold">
                    {settings.footerPhone}
                  </span>
                </div>
              )}
              {footerEmailDisplay && (
                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />
                  <span dir="ltr" className="font-mono">
                    {footerEmailDisplay}
                  </span>
                </div>
              )}
              {settings.footerAddress && (
                <div className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: accent }} />
                  <span className="leading-5">{settings.footerAddress}</span>
                </div>
              )}
              {settings.footerHours && (
                <div className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />
                  <span>{settings.footerHours}</span>
                </div>
              )}
            </div>

            {/* Icon-Only Social Buttons with Smooth Brand Hover Glow & Tooltip */}
            <div className="pt-2 space-y-2.5">
              <div className={`text-[11px] font-bold ${mutedCls}`}>شبکه‌های اجتماعی طراح سوال</div>
              <div className="flex flex-wrap items-center gap-2.5">
                {socials.map((soc) => (
                  <a
                    key={soc.key}
                    href={soc.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={soc.label}
                    className={`group relative w-10 h-10 rounded-xl border flex items-center justify-center transition-all duration-200 hover:-translate-y-1 hover:scale-105 ${
                      isDarkFooter
                        ? 'bg-[#191B20] border-[#2C2F38] text-slate-300'
                        : 'bg-white/80 border-slate-300 text-slate-700'
                    } ${soc.hoverCls}`}
                  >
                    {soc.icon}
                    <span
                      className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-950 px-2.5 py-1 text-[10.5px] font-bold text-white opacity-0 shadow-lg transition-all duration-150 group-hover:-top-10 group-hover:opacity-100 border border-slate-700/80"
                    >
                      {soc.label}
                    </span>
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Col 2 (2 cols): آموزش و راهنما */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-sm font-extrabold">آموزش و راهنما</h3>
            <ul className="space-y-2.5 text-xs">
              <li>
                <a href="#how-it-works" className={linkCls}>
                  آموزش نحوه استفاده
                </a>
              </li>
              <li>
                <a href="#specialized-tools" className={linkCls}>
                  ابزارهای تخصصی طراح سؤال
                </a>
              </li>
              <li>
                <a href="#header-showcase" className={linkCls}>
                  نمونه سربرگ‌های رسمی
                </a>
              </li>
              <li>
                <a href="#interactive-lab" className={linkCls}>
                  آزمایش زنده سامانه
                </a>
              </li>
              <li>
                <a href="#faq" className={linkCls}>
                  سؤالات متداول
                </a>
              </li>
            </ul>
          </div>

          {/* Col 3 (2 cols): تعرفه‌ها و تخفیف‌ها */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-sm font-extrabold">تعرفه‌ها و تخفیف‌ها</h3>
            <ul className="space-y-2.5 text-xs">
              <li>
                <a href="#plans" className={linkCls}>
                  هزینه‌ها و تعرفه‌ها
                </a>
              </li>
              <li>
                <a href="#plans" className={linkCls}>
                  تخفیف برای مدارس و هنرستان‌ها
                </a>
              </li>
              <li>
                <a href="#plans" className={linkCls}>
                  تخفیف برای دبیران
                </a>
              </li>
              <li>
                <a href="#android-app" className={linkCls}>
                  اپلیکیشن اندروید (بازار و مایکت)
                </a>
              </li>
            </ul>
          </div>

          {/* Col 4 (2 cols): ارتباط و قوانین */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-sm font-extrabold">ارتباط و قوانین</h3>
            <ul className="space-y-2.5 text-xs">
              <li>
                <a href="#top" className={linkCls}>
                  ارتباط و تماس با ما
                </a>
              </li>
              <li>
                <a href="#faq" className={linkCls}>
                  قوانین و مقررات
                </a>
              </li>
              <li>
                <a href="#faq" className={linkCls}>
                  حریم خصوصی و امنیت
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onPrimaryAction}
                  className={`${linkCls} font-bold cursor-pointer`}
                >
                  ورود به داشبورد
                </button>
              </li>
            </ul>
          </div>

          {/* Col 5 (Leftmost, 2 cols): Security Trust Card */}
          <div className="lg:col-span-2">
            <div
              className={`rounded-2xl border p-5 text-center space-y-3 ${
                isDarkFooter
                  ? 'bg-[#191B20] border-[#2C2F38]'
                  : 'bg-white/85 border-slate-300'
              }`}
            >
              <div
                className="w-11 h-11 rounded-xl mx-auto flex items-center justify-center border"
                style={{
                  backgroundColor: `${accent}18`,
                  borderColor: `${accent}55`,
                  color: accent,
                }}
              >
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div className="text-xs font-extrabold">
                {settings.footerTrustTitle || 'تضمین امنیت جلسه'}
              </div>
              <p className={`text-[11px] leading-5 ${mutedCls}`}>
                {settings.footerTrustDesc || 'کنترل زمان سرور و رمزنگاری استاندارد'}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Copyright + Privacy Bar */}
        <div
          className={`pt-6 border-t flex flex-wrap items-center justify-between gap-3 text-xs ${
            isDarkFooter ? 'border-[#27272C] text-slate-400' : 'border-slate-300/80 opacity-75'
          }`}
        >
          <span>
            © {settings.brandName} — {settings.footerPrivacyNote}
          </span>
          <span dir="ltr" className="font-mono tabular-nums">
            v0.100.0
          </span>
        </div>
      </div>
    </footer>
  );
};

