import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe,
  HelpCircle,
  Layers,
  Loader2,
  MessageSquareQuote,
  Palette,
  PenLine,
  Plus,
  RotateCcw,
  Save,
  Search,
  Smartphone,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import {
  DEFAULT_LANDING_SETTINGS,
  LANDING_TEMPLATES,
  normalizeLandingSettings,
  type LandingSectionVisibility,
  type LandingSiteSettings,
  type LandingTemplateId,
  type LandingTemplateMeta,
} from '../types/landingSettings';
import { apiJson } from '../utils/authClient';

export type LandingEditorMode = 'themes' | 'content' | 'footer';

interface LandingSettingsAdminEditorProps {
  mode?: LandingEditorMode;
  onModeChange?: (mode: LandingEditorMode) => void;
  onSaved?: (settings: LandingSiteSettings) => void;
  onPreviewLanding?: () => void;
  onInlineEditLanding?: () => void;
}

const SECTION_VISIBILITY_ITEMS: Array<{
  key: keyof LandingSectionVisibility;
  label: string;
  desc: string;
}> = [
  {
    key: 'interactiveLab',
    label: 'آزمایشگاه تعاملی امکانات سامانه',
    desc: 'شبیه‌ساز زنده برگه A4، مبدل AI به JSON، جستجوی بانک سؤال و پیش‌نمایش خروجی‌ها',
  },
  {
    key: 'specializedTools',
    label: 'ابزارهای تخصصی طراح سؤال',
    desc: 'نمایش تعاملی انواع سؤال، رسم نمودار سهمی/موج، بانک دسته‌بندی‌شده و کلید اپتیکال',
  },
  {
    key: 'headerShowcase',
    label: 'نمونه سربرگ‌های رسمی و محبوب',
    desc: 'نمایش بصری سربرگ کلاسیک آموزش‌وپرورش، مدرن کارتی و لوگودار هنرستانی',
  },
  {
    key: 'features',
    label: 'معرفی امکانات کلیدی سامانه',
    desc: 'نمایش ۴ قابلیت اصلی با چیدمان دوطرفه و تصویرسازی اختصاصی هر قالب',
  },
  {
    key: 'steps',
    label: 'مراحل ۴ گانه ساخت آزمون',
    desc: 'مسیر گام‌به‌گام از انتخاب سربرگ تا دانلود Word و PDF استاندارد',
  },
  {
    key: 'mobileApp',
    label: 'بخش دانلود اپلیکیشن اندروید',
    desc: 'معرفی نسخه اندروید به همراه دکمه‌های دانلود از کافه‌بازار و مایکت',
  },
  {
    key: 'plans',
    label: 'پلن‌ها و اشتراک‌های معلمان',
    desc: 'مقایسه پلن رایگان، حرفه‌ای دبیران و پلن ویژه مدارس و هنرستان‌ها',
  },
  {
    key: 'testimonials',
    label: 'دیدگاه دبیران و مدیران مدارس',
    desc: 'تجربه معلمان و هنرآموزان درباره سرعت و کیفیت خروجی‌های سامانه',
  },
  {
    key: 'faqs',
    label: 'سؤالات متداول (FAQ + Schema)',
    desc: 'پاسخ پرسش‌های رایج به همراه کدهای سئو ساختاریافته گوگل',
  },
  {
    key: 'finalCta',
    label: 'کارت دعوت به اقدام پایانی (CTA)',
    desc: 'بنر پایانی برای هدایت سریع دبیران به داشبورد طراحی سؤال',
  },
];

function renderMiniWidgetVisual(tpl: LandingTemplateMeta) {
  const accent = tpl.accentColor;
  const secondary = tpl.previewSecondaryColor;

  if (tpl.id === 'deep-learning') {
    return (
      <svg viewBox="0 0 110 58" className="w-24 h-12" aria-hidden="true">
        <line x1="16" y1="14" x2="54" y2="16" stroke={accent} strokeOpacity="0.65" strokeWidth="1.4" />
        <line x1="16" y1="44" x2="54" y2="16" stroke={secondary} strokeOpacity="0.45" strokeWidth="1.2" />
        <line x1="16" y1="14" x2="54" y2="42" stroke={secondary} strokeOpacity="0.45" strokeWidth="1.2" />
        <line x1="16" y1="44" x2="54" y2="42" stroke={accent} strokeOpacity="0.65" strokeWidth="1.4" />
        <line x1="54" y1="16" x2="94" y2="29" stroke="#6EFA5F" strokeOpacity="0.8" strokeWidth="1.6" />
        <line x1="54" y1="42" x2="94" y2="29" stroke={secondary} strokeOpacity="0.7" strokeWidth="1.6" />
        <circle cx="16" cy="14" r="5" fill="#1A1A1A" stroke={secondary} strokeWidth="1.6" />
        <circle cx="16" cy="44" r="5" fill="#1A1A1A" stroke={secondary} strokeWidth="1.6" />
        <circle cx="54" cy="16" r="6" fill="#2A2A2A" stroke={accent} strokeWidth="1.8" />
        <circle cx="54" cy="42" r="6" fill="#2A2A2A" stroke={accent} strokeWidth="1.8" />
        <circle cx="94" cy="29" r="7" fill={accent} stroke="#6EFA5F" strokeWidth="1.5" />
      </svg>
    );
  }

  if (tpl.id === 'corporate-radial') {
    return (
      <svg viewBox="0 0 90 54" className="w-20 h-12" aria-hidden="true">
        <path
          d="M 14 44 A 31 31 0 0 1 76 44"
          fill="none"
          stroke="#CBD5E1"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M 14 44 A 31 31 0 0 1 60 17"
          fill="none"
          stroke={accent}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <circle cx="45" cy="44" r="7" fill={accent} />
        <circle cx="60" cy="17" r="4.5" fill={secondary} />
      </svg>
    );
  }

  if (tpl.id === 'voxel-isometric') {
    return (
      <svg viewBox="0 0 90 56" className="w-20 h-12" aria-hidden="true">
        <polygon points="45,8 72,22 45,36 18,22" fill={accent} />
        <polygon points="18,22 45,36 45,50 18,36" fill="#2563EB" />
        <polygon points="72,22 45,36 45,50 72,36" fill={secondary} />
      </svg>
    );
  }

  if (tpl.id === 'sketch-note') {
    return (
      <svg viewBox="0 0 90 54" className="w-20 h-12" aria-hidden="true">
        <rect
          x="16"
          y="7"
          width="58"
          height="40"
          rx="4"
          fill="#FFFDF6"
          stroke="#0E2A5C"
          strokeWidth="2"
          strokeDasharray="4 2"
        />
        <line x1="25" y1="18" x2="65" y2="18" stroke="#0E2A5C" strokeWidth="2" />
        <line x1="25" y1="28" x2="58" y2="28" stroke="#D12828" strokeWidth="2" />
        <rect x="25" y="34" width="24" height="6" fill="#FFFFA5" />
      </svg>
    );
  }

  return (
    <div
      className="w-12 h-12 rounded-full flex items-center justify-center border-2"
      style={{
        borderColor: accent,
        backgroundColor: tpl.isDark ? 'rgba(255,255,255,0.05)' : `${accent}14`,
      }}
    >
      <div
        className="w-5 h-5 rounded-md border-2"
        style={{
          borderColor: secondary,
          backgroundColor: `${secondary}22`,
        }}
      />
    </div>
  );
}

function getPreviewBackdropStyle(tpl: LandingTemplateMeta): React.CSSProperties {
  if (tpl.id === 'deep-learning') {
    return {
      background:
        'radial-gradient(circle at 85% 20%, rgba(118,185,0,0.22), transparent 55%), radial-gradient(circle at 18% 85%, rgba(0,191,255,0.16), transparent 55%), linear-gradient(135deg, #1A1A1A 0%, #232323 100%)',
    };
  }
  if (tpl.id === 'edtech') {
    return {
      background:
        'radial-gradient(circle at 85% 20%, rgba(255,107,0,0.16), transparent 52%), radial-gradient(circle at 15% 85%, rgba(124,58,237,0.14), transparent 52%), linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 100%)',
    };
  }
  if (tpl.id === 'healthtech') {
    return {
      background:
        'radial-gradient(circle at 80% 15%, rgba(16,185,129,0.16), transparent 55%), linear-gradient(135deg, #FFFFFF 0%, #F0FDFA 100%)',
    };
  }
  if (tpl.id === 'corporate-radial') {
    return {
      background:
        'radial-gradient(circle at 20% 25%, rgba(0,139,139,0.14), transparent 52%), linear-gradient(135deg, #FFFFFF 0%, #F0F9F9 100%)',
    };
  }
  if (tpl.id === 'voxel-isometric') {
    return {
      background:
        'radial-gradient(circle at 82% 18%, rgba(68,138,255,0.22), transparent 55%), linear-gradient(135deg, #E8F0FE 0%, #F8FAFF 100%)',
    };
  }
  return {
    background:
      'repeating-linear-gradient(to bottom, #F4F1EA 0px, #F4F1EA 21px, rgba(14,42,92,0.09) 22px)',
  };
}

export const LandingSettingsAdminEditor: React.FC<LandingSettingsAdminEditorProps> = ({
  mode = 'themes',
  onModeChange,
  onSaved,
  onPreviewLanding,
  onInlineEditLanding,
}) => {
  const [draft, setDraft] = useState<LandingSiteSettings>(DEFAULT_LANDING_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/public/landing');
        if (res.ok) {
          const json = (await res.json()) as { settings?: unknown };
          if (active && json.settings) {
            setDraft(normalizeLandingSettings(json.settings));
          }
        }
      } catch {
        // fall back to default
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const persistDraft = async (nextDraft: LandingSiteSettings, customSuccess?: string) => {
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiJson<{ settings: LandingSiteSettings }>('/api/admin/landing-settings', {
        method: 'PUT',
        body: JSON.stringify(nextDraft),
      });
      const saved = normalizeLandingSettings(res.settings);
      setDraft(saved);
      onSaved?.(saved);
      setStatusMsg(customSuccess || 'تنظیمات صفحه اصلی با موفقیت در دیتابیس ذخیره شد.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ذخیره تنظیمات صفحه اصلی');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistDraft(draft);
  };

  const handleSelectTheme = (tplId: LandingTemplateId) => {
    setDraft((prev) => ({ ...prev, activeTemplate: tplId }));
    setStatusMsg('تم انتخاب شد. برای اعمال نهایی روی سایت، دکمه «ذخیره تنظیمات» را بزنید.');
  };

  const toggleSectionVisibility = (key: keyof LandingSectionVisibility) => {
    setDraft((prev) => ({
      ...prev,
      sectionsVisibility: {
        ...prev.sectionsVisibility,
        [key]: !prev.sectionsVisibility[key],
      },
    }));
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-sm text-[var(--ui-text-muted)] flex items-center justify-center gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        <span>در حال بارگذاری تنظیمات مدیریت صفحه اصلی...</span>
      </div>
    );
  }

  const headerTitle =
    mode === 'themes'
      ? 'انتخاب و پیش‌نمایش تم صفحه اصلی'
      : mode === 'content'
        ? 'تغییر محتوا و مدیریت بخش‌های صفحه اصلی'
        : 'ویرایش صفحات، سئو (SEO) و فوتر سایت';

  const headerSubtitle =
    mode === 'themes'
      ? 'از میان ۶ تم تخصصی، ظاهر صفحه اول سامانه را انتخاب کنید؛ پیش‌نمایش واقعی هر تم زیر کارت نمایش داده می‌شود.'
      : mode === 'content'
        ? 'هر بخش صفحه اصلی را با یک کلیک فعال یا غیرفعال کنید و متون هیرو، امکانات، مراحل و لینک کافه‌بازار و مایکت را ویرایش نمایید.'
        : 'متاتگ‌های سئو با پیش‌نمایش زنده گوگل، سؤالات متداول، دیدگاه دبیران و اطلاعات فوتر را به‌سادگی تنظیم کنید.';

  const seoDescLen = draft.seoDescription.trim().length;

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-[1380px] mx-auto">
      {/* Top Action Header Card — Matched to Admin Landing CMS Screenshot */}
      <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
              {mode === 'themes' ? (
                <Palette className="w-5 h-5" />
              ) : mode === 'content' ? (
                <Layers className="w-5 h-5" />
              ) : (
                <FileText className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[var(--ui-text)]">
                {headerTitle}
              </h2>
              <p className="text-xs text-[var(--ui-text-muted)] mt-0.5 leading-6">
                {headerSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onPreviewLanding && (
              <button
                type="button"
                onClick={onPreviewLanding}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] hover:bg-[var(--ui-surface-muted)] text-[var(--ui-text)] transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>پیش‌نمایش صفحه اصلی</span>
              </button>
            )}

            {onInlineEditLanding && (
              <button
                type="button"
                onClick={onInlineEditLanding}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 transition-colors cursor-pointer"
              >
                <PenLine className="w-3.5 h-3.5" />
                <span>ویرایش مستقیم روی صفحه</span>
              </button>
            )}

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات'}</span>
            </button>
          </div>
        </div>

        {/* Sub-page quick pills if rendered inside AdminConsoleView */}
        {onModeChange && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--ui-border)]">
            {(
              [
                { id: 'themes', label: 'تم صفحه اصلی', icon: Palette },
                { id: 'content', label: 'تغییر محتوا و بخش‌ها', icon: Layers },
                { id: 'footer', label: 'ویرایش صفحات و فوتر', icon: FileText },
              ] as Array<{ id: LandingEditorMode; label: string; icon: typeof Palette }>
            ).map((tabItem) => {
              const Icon = tabItem.icon;
              const isAct = mode === tabItem.id;
              return (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => onModeChange(tabItem.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isAct
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tabItem.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {statusMsg && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
          {errorMsg}
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODE 1: RICH 2-COLUMN VISUAL THEME CARDS (6 TEMPLATES)                */}
      {/* ===================================================================== */}
      {mode === 'themes' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl px-4 py-3.5">
            <span className="text-xs font-bold text-[var(--ui-text-muted)]">
              انتخاب و تغییر قالب صفحه اصلی منحصراً در اختیار مدیر کل سامانه است.
            </span>
            <button
              type="button"
              onClick={() => {
                setDraft(DEFAULT_LANDING_SETTINGS);
                setStatusMsg('تنظیمات به حالت پیش‌فرض بازنشانی شد (برای ثبت، ذخیره را بزنید).');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--ui-border-strong)] text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>بازنشانی پیش‌فرض</span>
            </button>
          </div>

          {/* 2-Column Rich Visual Theme Cards Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {LANDING_TEMPLATES.map((tpl) => {
              const isActive = draft.activeTemplate === tpl.id;
              const isDark = tpl.isDark;
              return (
                <div
                  key={tpl.id}
                  onClick={() => handleSelectTheme(tpl.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectTheme(tpl.id);
                    }
                  }}
                  className="group rounded-2xl overflow-hidden bg-[var(--ui-surface)] transition-all duration-200 cursor-pointer flex flex-col justify-between"
                  style={{
                    border: isActive
                      ? `2px solid ${tpl.accentColor}`
                      : '1px solid var(--ui-border-strong)',
                    boxShadow: isActive
                      ? `0 12px 30px -12px ${tpl.accentColor}40`
                      : '0 2px 10px rgba(15,23,42,0.04)',
                  }}
                >
                  {/* Upper Live Mini-Browser Hero Preview */}
                  <div
                    className="p-4 sm:p-5 relative overflow-hidden border-b"
                    style={{
                      ...getPreviewBackdropStyle(tpl),
                      borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.08)',
                    }}
                  >
                    {/* Mini Navbar Row */}
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: tpl.accentColor }}
                        />
                        <span
                          className="text-xs font-extrabold"
                          style={{ color: isDark ? '#FFFFFF' : '#0F172A' }}
                        >
                          {draft.brandName || 'طراح سوال'}
                        </span>
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-md border"
                          style={
                            isDark
                              ? {
                                  backgroundColor: 'rgba(255,255,255,0.08)',
                                  borderColor: 'rgba(255,255,255,0.16)',
                                  color: '#E2E8F0',
                                }
                              : {
                                  backgroundColor: 'rgba(255,255,255,0.9)',
                                  borderColor: 'rgba(15,23,42,0.12)',
                                  color: '#475569',
                                }
                          }
                        >
                          {isDark ? 'تیره' : 'روشن'}
                        </span>
                      </div>

                      <span
                        className="px-3 py-1 rounded-lg text-[11px] font-extrabold text-white shadow-xs"
                        style={{ backgroundColor: tpl.accentColor }}
                      >
                        ورود به پنل
                      </span>
                    </div>

                    {/* Middle Split Content: Text/Input + Framed Mini Visual Widget */}
                    <div className="grid grid-cols-12 gap-3.5 items-center">
                      {/* Right Column (RTL): Subtitle, Headline, Quick-Start Input Bar, 5 Swatches */}
                      <div className="col-span-7 space-y-2.5">
                        <div
                          dir="ltr"
                          className="text-[10px] font-bold tracking-tight truncate text-right"
                          style={{ color: tpl.accentColor }}
                        >
                          {tpl.previewKicker}
                        </div>
                        <div
                          className="text-xs sm:text-[13.5px] font-extrabold leading-5 line-clamp-2"
                          style={{ color: isDark ? '#FFFFFF' : '#0F172A' }}
                        >
                          {tpl.previewHeadline}
                        </div>

                        {/* Mini Quick-Start Input Bar */}
                        <div
                          className="flex items-center justify-between gap-2 rounded-lg p-1 border"
                          style={
                            isDark
                              ? {
                                  backgroundColor: 'rgba(42,42,42,0.92)',
                                  borderColor: '#4A4A4A',
                                }
                              : {
                                  backgroundColor: 'rgba(255,255,255,0.95)',
                                  borderColor: 'rgba(148,163,184,0.35)',
                                }
                          }
                        >
                          <span
                            dir="ltr"
                            className="text-[10px] font-mono px-2 truncate"
                            style={{ color: isDark ? '#BDBDBD' : '#64748B' }}
                          >
                            {tpl.previewCodeSample}
                          </span>
                          <span
                            className="px-2.5 py-1 rounded-md text-[10px] font-extrabold text-white shrink-0"
                            style={{ backgroundColor: tpl.accentColor }}
                          >
                            شروع
                          </span>
                        </div>

                        {/* 5 Color Swatches */}
                        <div className="flex items-center gap-1.5 pt-1">
                          {tpl.swatches.map((hex, i) => (
                            <span
                              key={hex + i}
                              title={hex}
                              className="w-5 h-5 rounded-md border shadow-2xs"
                              style={{
                                backgroundColor: hex,
                                borderColor: isDark
                                  ? 'rgba(255,255,255,0.22)'
                                  : 'rgba(15,23,42,0.16)',
                              }}
                            />
                          ))}
                        </div>
                      </div>

                      {/* Left Column (RTL): Framed Mini Visual Widget */}
                      <div className="col-span-5 flex flex-col justify-between gap-2">
                        <div
                          className="rounded-xl p-3 border flex flex-col items-center justify-center gap-2 min-h-[106px]"
                          style={
                            isDark
                              ? {
                                  backgroundColor: '#242424',
                                  borderColor: '#4A4A4A',
                                }
                              : {
                                  backgroundColor: 'rgba(255,255,255,0.94)',
                                  borderColor: 'rgba(148,163,184,0.28)',
                                }
                          }
                        >
                          {renderMiniWidgetVisual(tpl)}
                          <span
                            className="text-[10.5px] font-extrabold text-center"
                            style={{ color: tpl.accentColor }}
                          >
                            {tpl.previewWidgetLabel}
                          </span>
                        </div>
                        <div
                          className="text-[10px] font-medium text-left"
                          style={{ color: isDark ? '#BDBDBD' : '#64748B' }}
                        >
                          {tpl.id === 'deep-learning' ? 'فونت وزیرمتن · Roboto Mono' : 'فونت وزیرمتن'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Lower White Info & Activation Footer */}
                  <div className="p-4 sm:p-5 bg-[var(--ui-surface)] flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <h3 className="text-sm sm:text-[15px] font-extrabold text-[var(--ui-text)]">
                        {tpl.nameFa}
                      </h3>
                      <p className="text-xs text-[var(--ui-text-muted)] leading-6">
                        {tpl.shortDesc}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--ui-border)]">
                      {isActive ? (
                        <span
                          className="inline-flex items-center gap-1.5 text-xs font-extrabold"
                          style={{ color: tpl.accentColor }}
                        >
                          <Check className="w-4 h-4" />
                          <span>تم فعال کنونی</span>
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-[var(--ui-text-muted)]">
                          آماده فعال‌سازی
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectTheme(tpl.id);
                        }}
                        className="px-4 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer"
                        style={
                          isActive
                            ? {
                                backgroundColor: tpl.accentColor,
                                color: '#FFFFFF',
                              }
                            : {
                                backgroundColor: 'var(--ui-surface)',
                                color: 'var(--ui-text)',
                                border: '1px solid var(--ui-border-strong)',
                              }
                        }
                      >
                        {isActive ? 'فعال است' : 'انتخاب این تم'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODE 2: SECTION VISIBILITY + HERO, FEATURES, STEPS & MOBILE APP       */}
      {/* ===================================================================== */}
      {mode === 'content' && (
        <div className="space-y-6">
          {/* 1. Section Visibility Switches */}
          <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--ui-text)]">
                <Layers className="w-4 h-4 text-emerald-600" />
                <span>۱. نمایش یا مخفی کردن بخش‌های صفحه اصلی</span>
              </div>
              <span className="text-[11px] font-semibold text-[var(--ui-text-muted)]">
                تغییرات پس از ذخیره روی صفحه اصلی اعمال می‌شوند
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {SECTION_VISIBILITY_ITEMS.map((item) => {
                const enabled = draft.sectionsVisibility[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleSectionVisibility(item.key)}
                    className={`p-3.5 rounded-xl border text-right transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                      enabled
                        ? 'border-emerald-300 bg-emerald-50/45'
                        : 'border-[var(--ui-border)] bg-[var(--ui-surface-muted)]/50 opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[var(--ui-text)]">
                        {item.label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold shrink-0 ${
                          enabled
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        <span>{enabled ? 'فعال' : 'مخفی'}</span>
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--ui-text-muted)] leading-5">
                      {item.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Hero & Brand Copy */}
          <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--ui-text)]">
              <Type className="w-4 h-4 text-emerald-600" />
              <span>۲. متون بخش معرفی (Hero) و دکمه‌های شروع</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">نام برند در هدر و فوتر</span>
                <input
                  type="text"
                  value={draft.brandName}
                  onChange={(e) => setDraft((p) => ({ ...p, brandName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">شعار کوتاه بالای تیتر اصلی</span>
                <input
                  type="text"
                  value={draft.brandTagline}
                  onChange={(e) => setDraft((p) => ({ ...p, brandTagline: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="md:col-span-2 space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">تیتر اصلی (H1 Hero)</span>
                <input
                  type="text"
                  value={draft.heroTitle}
                  onChange={(e) => setDraft((p) => ({ ...p, heroTitle: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="md:col-span-2 space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">توضیح زیر تیتر اصلی</span>
                <textarea
                  rows={3}
                  value={draft.heroSubtitle}
                  onChange={(e) => setDraft((p) => ({ ...p, heroSubtitle: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">متن دکمه اصلی</span>
                <input
                  type="text"
                  value={draft.heroPrimaryCta}
                  onChange={(e) => setDraft((p) => ({ ...p, heroPrimaryCta: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">متن دکمه دوم</span>
                <input
                  type="text"
                  value={draft.heroSecondaryCta}
                  onChange={(e) => setDraft((p) => ({ ...p, heroSecondaryCta: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
            </div>
          </div>

          {/* 3. Features Copy */}
          <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--ui-text)]">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>۳. ویرایش امکانات کلیدی سایت (۴ بخش اصلی)</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {draft.features.map((feat, idx) => (
                <div
                  key={feat.id}
                  className="p-4 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)]/45 space-y-2.5"
                >
                  <div className="text-xs font-extrabold text-emerald-700">
                    قابلیت شماره {idx + 1}
                  </div>
                  <input
                    type="text"
                    value={feat.title}
                    onChange={(e) => {
                      const next = [...draft.features];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setDraft((p) => ({ ...p, features: next }));
                    }}
                    placeholder="عنوان قابلیت"
                    className="w-full px-3 py-1.5 text-xs font-bold rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                  />
                  <input
                    type="text"
                    value={feat.highlight}
                    onChange={(e) => {
                      const next = [...draft.features];
                      next[idx] = { ...next[idx], highlight: e.target.value };
                      setDraft((p) => ({ ...p, features: next }));
                    }}
                    placeholder="نکته برجسته کوتاه"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                  />
                  <textarea
                    rows={2}
                    value={feat.description}
                    onChange={(e) => {
                      const next = [...draft.features];
                      next[idx] = { ...next[idx], description: e.target.value };
                      setDraft((p) => ({ ...p, features: next }));
                    }}
                    placeholder="توضیح قابلیت"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 4. Workflow Steps */}
          <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-5 space-y-4">
            <div className="text-sm font-extrabold text-[var(--ui-text)]">
              ۴. مراحل کار با سامانه (۴ گام)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {draft.steps.map((step, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)]/40 space-y-2"
                >
                  <input
                    type="text"
                    value={step.title}
                    onChange={(e) => {
                      const next = [...draft.steps];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setDraft((p) => ({ ...p, steps: next }));
                    }}
                    className="w-full px-3 py-1.5 text-xs font-bold rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                  />
                  <textarea
                    rows={2}
                    value={step.description}
                    onChange={(e) => {
                      const next = [...draft.steps];
                      next[idx] = { ...next[idx], description: e.target.value };
                      setDraft((p) => ({ ...p, steps: next }));
                    }}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 5. Android App (Cafe Bazaar & Myket) */}
          <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--ui-text)]">
                <Smartphone className="w-4 h-4 text-emerald-600" />
                <span>۵. بخش دانلود اپلیکیشن اندروید (کافه‌بازار و مایکت)</span>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ui-text)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.mobileComingSoon}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, mobileComingSoon: e.target.checked }))
                  }
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span>نمایش برچسب «به‌زودی» روی دکمه‌های دانلود</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">عنوان بخش اپلیکیشن</span>
                <input
                  type="text"
                  value={draft.mobileSectionTitle}
                  onChange={(e) => setDraft((p) => ({ ...p, mobileSectionTitle: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">توضیح بخش اپلیکیشن</span>
                <input
                  type="text"
                  value={draft.mobileSectionSubtitle}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, mobileSectionSubtitle: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">
                  لینک دانلود از کافه‌بازار (Cafe Bazaar)
                </span>
                <input
                  type="url"
                  dir="ltr"
                  value={draft.bazaarUrl}
                  onChange={(e) => setDraft((p) => ({ ...p, bazaarUrl: e.target.value }))}
                  placeholder="https://cafebazaar.ir/app/..."
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">
                  لینک دانلود از مایکت (Myket)
                </span>
                <input
                  type="url"
                  dir="ltr"
                  value={draft.myketUrl}
                  onChange={(e) => setDraft((p) => ({ ...p, myketUrl: e.target.value }))}
                  placeholder="https://myket.ir/app/..."
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODE 3: SEO + GOOGLE PREVIEW + FAQS + TESTIMONIALS + FOOTER           */}
      {/* ===================================================================== */}
      {mode === 'footer' && (
        <div className="space-y-6">
          {/* 1. SEO Settings & Live Google SERP Preview */}
          <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-5 space-y-5">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--ui-text)]">
              <Globe className="w-4 h-4 text-emerald-600" />
              <span>۱. تنظیمات سئو (SEO)، متاتگ‌ها و پیش‌نمایش گوگل</span>
            </div>

            {/* Live Google SERP Snippet Preview */}
            <div className="p-4 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)]/55 space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--ui-text-muted)]">
                <Search className="w-3.5 h-3.5 text-emerald-600" />
                <span>پیش‌نمایش زنده نتیجه سایت در گوگل</span>
              </div>
              <div dir="ltr" className="text-[11px] font-mono text-emerald-700 text-right truncate">
                {draft.canonicalUrl || 'https://ts.azmoongram.ir/'}
              </div>
              <div className="text-sm sm:text-base font-bold text-blue-700 leading-snug">
                {draft.seoTitle || draft.brandName}
              </div>
              <p className="text-xs text-[var(--ui-text-muted)] leading-5 line-clamp-2">
                {draft.seoDescription}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="md:col-span-2 space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">
                  عنوان سئو صفحه (Meta Title / OpenGraph)
                </span>
                <input
                  type="text"
                  value={draft.seoTitle}
                  onChange={(e) => setDraft((p) => ({ ...p, seoTitle: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="md:col-span-2 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--ui-text)]">
                    توضیحات سئو (Meta Description)
                  </span>
                  <span
                    className={`text-[11px] font-mono ${
                      seoDescLen >= 110 && seoDescLen <= 170
                        ? 'text-emerald-600 font-bold'
                        : 'text-amber-600'
                    }`}
                  >
                    {seoDescLen} کاراکتر (بهینه ۱۲۰ تا ۱۶۰)
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={draft.seoDescription}
                  onChange={(e) => setDraft((p) => ({ ...p, seoDescription: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">کلمات کلیدی (Meta Keywords)</span>
                <input
                  type="text"
                  value={draft.seoKeywords}
                  onChange={(e) => setDraft((p) => ({ ...p, seoKeywords: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">
                  آدرس کانونیکال (Canonical URL)
                </span>
                <input
                  type="url"
                  dir="ltr"
                  value={draft.canonicalUrl}
                  onChange={(e) => setDraft((p) => ({ ...p, canonicalUrl: e.target.value }))}
                  placeholder="https://ts.azmoongram.ir/"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono"
                />
              </label>
            </div>
          </div>

          {/* 2. FAQs Manager */}
          <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--ui-text)]">
                <HelpCircle className="w-4 h-4 text-emerald-600" />
                <span>۲. مدیریت سؤالات متداول (FAQ)</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    faqs: [
                      ...p.faqs,
                      {
                        question: 'پرسش جدید درباره امکانات سامانه',
                        answer: 'پاسخ کامل و شفاف برای بازدیدکنندگان و دبیران.',
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>افزودن پرسش</span>
              </button>
            </div>

            <div className="space-y-3">
              {draft.faqs.map((faq, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)]/40 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-emerald-700">
                      پرسش شماره {idx + 1}
                    </span>
                    {draft.faqs.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            faqs: p.faqs.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-1 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                        title="حذف پرسش"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={faq.question}
                    onChange={(e) => {
                      const next = [...draft.faqs];
                      next[idx] = { ...next[idx], question: e.target.value };
                      setDraft((p) => ({ ...p, faqs: next }));
                    }}
                    className="w-full px-3 py-1.5 text-xs font-bold rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                  />
                  <textarea
                    rows={2}
                    value={faq.answer}
                    onChange={(e) => {
                      const next = [...draft.faqs];
                      next[idx] = { ...next[idx], answer: e.target.value };
                      setDraft((p) => ({ ...p, faqs: next }));
                    }}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 3. Testimonials Editor */}
          <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--ui-text)]">
              <MessageSquareQuote className="w-4 h-4 text-emerald-600" />
              <span>۳. دیدگاه دبیران و هنرآموزان</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {draft.testimonials.map((t, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)]/40 space-y-2"
                >
                  <input
                    type="text"
                    value={t.name}
                    onChange={(e) => {
                      const next = [...draft.testimonials];
                      next[idx] = { ...next[idx], name: e.target.value };
                      setDraft((p) => ({ ...p, testimonials: next }));
                    }}
                    placeholder="نام دبیر"
                    className="w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                  />
                  <input
                    type="text"
                    value={t.role}
                    onChange={(e) => {
                      const next = [...draft.testimonials];
                      next[idx] = { ...next[idx], role: e.target.value };
                      setDraft((p) => ({ ...p, testimonials: next }));
                    }}
                    placeholder="سمت / درس"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                  />
                  <input
                    type="text"
                    value={t.school}
                    onChange={(e) => {
                      const next = [...draft.testimonials];
                      next[idx] = { ...next[idx], school: e.target.value };
                      setDraft((p) => ({ ...p, testimonials: next }));
                    }}
                    placeholder="مدرسه / شهر"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                  />
                  <textarea
                    rows={3}
                    value={t.quote}
                    onChange={(e) => {
                      const next = [...draft.testimonials];
                      next[idx] = { ...next[idx], quote: e.target.value };
                      setDraft((p) => ({ ...p, testimonials: next }));
                    }}
                    placeholder="متن دیدگاه"
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 4. Final CTA & Footer Copy */}
          <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[var(--ui-text)]">
              <FileText className="w-4 h-4 text-emerald-600" />
              <span>۴. بخش دعوت پایانی و اطلاعات فوتر سایت</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">عنوان کارت دعوت پایانی</span>
                <input
                  type="text"
                  value={draft.finalCtaTitle}
                  onChange={(e) => setDraft((p) => ({ ...p, finalCtaTitle: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">متن دکمه دعوت پایانی</span>
                <input
                  type="text"
                  value={draft.finalCtaButton}
                  onChange={(e) => setDraft((p) => ({ ...p, finalCtaButton: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="md:col-span-2 space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">توضیح کارت دعوت پایانی</span>
                <input
                  type="text"
                  value={draft.finalCtaSubtitle}
                  onChange={(e) => setDraft((p) => ({ ...p, finalCtaSubtitle: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="md:col-span-2 space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">متن درباره سامانه در فوتر</span>
                <textarea
                  rows={2}
                  value={draft.footerAboutText}
                  onChange={(e) => setDraft((p) => ({ ...p, footerAboutText: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">اطلاعات پشتیبانی در فوتر</span>
                <input
                  type="text"
                  value={draft.supportContact}
                  onChange={(e) => setDraft((p) => ({ ...p, supportContact: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">متن حریم خصوصی در فوتر</span>
                <input
                  type="text"
                  value={draft.footerPrivacyNote}
                  onChange={(e) => setDraft((p) => ({ ...p, footerPrivacyNote: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">شماره تماس در فوتر</span>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.footerPhone}
                  onChange={(e) => setDraft((p) => ({ ...p, footerPhone: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">ایمیل پشتیبانی در فوتر</span>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.footerEmail}
                  onChange={(e) => setDraft((p) => ({ ...p, footerEmail: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">نشانی دفتر در فوتر</span>
                <input
                  type="text"
                  value={draft.footerAddress}
                  onChange={(e) => setDraft((p) => ({ ...p, footerAddress: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">ساعات پاسخگویی</span>
                <input
                  type="text"
                  value={draft.footerHours}
                  onChange={(e) => setDraft((p) => ({ ...p, footerHours: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">تلگرام</span>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.socialTelegram}
                  onChange={(e) => setDraft((p) => ({ ...p, socialTelegram: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">اینستاگرام</span>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.socialInstagram}
                  onChange={(e) => setDraft((p) => ({ ...p, socialInstagram: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">ایتا</span>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.socialEitaa}
                  onChange={(e) => setDraft((p) => ({ ...p, socialEitaa: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">بله</span>
                <input
                  type="text"
                  dir="ltr"
                  value={draft.socialBale}
                  onChange={(e) => setDraft((p) => ({ ...p, socialBale: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">عنوان کارت اعتماد / امنیت فوتر</span>
                <input
                  type="text"
                  value={draft.footerTrustTitle}
                  onChange={(e) => setDraft((p) => ({ ...p, footerTrustTitle: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
              <label className="space-y-1.5 text-xs">
                <span className="font-bold text-[var(--ui-text)]">توضیح کارت اعتماد / امنیت فوتر</span>
                <input
                  type="text"
                  value={draft.footerTrustDesc}
                  onChange={(e) => setDraft((p) => ({ ...p, footerTrustDesc: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Save Button */}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-extrabold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات'}</span>
        </button>
      </div>
    </form>
  );
};
