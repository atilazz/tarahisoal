import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  LayoutGrid,
  Loader2,
  Menu,
  Pencil,
  Save,
  X,
} from 'lucide-react';
import {
  normalizeLandingSettings,
  type LandingSiteSettings,
  type LandingTemplateId,
} from '../types/landingSettings';
import { apiJson } from '../utils/authClient';
import {
  AndroidDownloadBlock,
  CorporateRadialProcess,
  DeepLearningHeroVisual,
  EdTechHeroVisual,
  FeatureIllustration,
  HeaderTemplatesShowcase,
  HealthTechHeroVisual,
  HealthTechWaveDivider,
  InteractiveSitePlayground,
  LandingRichFooter,
  SketchNoteHeroVisual,
  SpecializedToolsSection,
  VoxelIsometricVisual,
} from './LandingVisuals';

interface LandingPageViewProps {
  settings: LandingSiteSettings;
  isLoggedIn: boolean;
  isAdmin?: boolean;
  initialInlineEdit?: boolean;
  onGoToDashboard: () => void;
  onGoToLogin: () => void;
  onOpenAdminEditor?: () => void;
  onSettingsUpdated?: (next: LandingSiteSettings) => void;
}

function setMetaTag(selector: string, attrName: string, attrVal: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrVal);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export const LandingPageView: React.FC<LandingPageViewProps> = ({
  settings,
  isLoggedIn,
  isAdmin = false,
  initialInlineEdit = false,
  onGoToDashboard,
  onGoToLogin,
  onSettingsUpdated,
}) => {
  const [liveSettings, setLiveSettings] = useState<LandingSiteSettings>(settings);
  const [selectedTemplate, setSelectedTemplate] = useState<LandingTemplateId>(
    settings.activeTemplate
  );
  const [inlineEdit, setInlineEdit] = useState(Boolean(isAdmin && initialInlineEdit));
  const [savingInline, setSavingInline] = useState(false);
  const [inlineMsg, setInlineMsg] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    setLiveSettings(settings);
    setSelectedTemplate(settings.activeTemplate);
  }, [settings]);

  useEffect(() => {
    if (isAdmin && initialInlineEdit) setInlineEdit(true);
  }, [isAdmin, initialInlineEdit]);

  const handleSaveInline = async () => {
    if (!isAdmin) return;
    setSavingInline(true);
    setInlineMsg(null);
    try {
      const payload: LandingSiteSettings = {
        ...liveSettings,
        activeTemplate: selectedTemplate,
      };
      const res = await apiJson<{ ok: boolean; settings: LandingSiteSettings }>(
        '/api/admin/landing-settings',
        {
          method: 'PUT',
          body: JSON.stringify(payload),
        }
      );
      const saved = normalizeLandingSettings(res.settings);
      setLiveSettings(saved);
      onSettingsUpdated?.(saved);
      setInlineMsg('تغییرات مستقیم روی صفحه ذخیره شد.');
      setTimeout(() => setInlineMsg(null), 3000);
    } catch (err) {
      setInlineMsg(err instanceof Error ? err.message : 'خطا در ذخیره تغییرات.');
    } finally {
      setSavingInline(false);
    }
  };

  // Dynamic SEO sync (title, description, keywords, OpenGraph, Twitter, canonical, JSON-LD)
  useEffect(() => {
    const title = settings.seoTitle || `${settings.brandName} — ${settings.brandTagline}`;
    const desc = settings.seoDescription || settings.heroSubtitle;
    const canonical =
      settings.canonicalUrl ||
      (typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '');

    document.title = title;
    setMetaTag('meta[name="description"]', 'name', 'description', desc);
    if (settings.seoKeywords) {
      setMetaTag('meta[name="keywords"]', 'name', 'keywords', settings.seoKeywords);
    }
    setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
    setMetaTag('meta[property="og:description"]', 'property', 'og:description', desc);
    setMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', settings.brandName);
    if (canonical) {
      setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonical);
      let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = canonical;
    }
    setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', desc);

    // Update Schema.org JSON-LD (WebApplication + FAQPage)
    let ldEl = document.getElementById('tarrah-jsonld') as HTMLScriptElement | null;
    if (!ldEl) {
      ldEl = document.createElement('script');
      ldEl.id = 'tarrah-jsonld';
      ldEl.type = 'application/ld+json';
      document.head.appendChild(ldEl);
    }
    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebApplication',
          name: settings.brandName,
          description: desc,
          applicationCategory: 'EducationalApplication',
          operatingSystem: 'All',
          inLanguage: 'fa-IR',
          url: canonical || undefined,
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'IRR',
          },
        },
        ...(settings.faqs.length > 0
          ? [
              {
                '@type': 'FAQPage',
                mainEntity: settings.faqs.map((faq) => ({
                  '@type': 'Question',
                  name: faq.question,
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: faq.answer,
                  },
                })),
              },
            ]
          : []),
      ],
    };
    ldEl.textContent = JSON.stringify(jsonLd);
  }, [settings]);

  const handlePrimaryAction = () => {
    if (isLoggedIn) {
      onGoToDashboard();
    } else {
      onGoToLogin();
    }
  };

  const t = selectedTemplate;
  const isDl = t === 'deep-learning';
  const isEdtech = t === 'edtech';
  const isHealth = t === 'healthtech';
  const isRadial = t === 'corporate-radial';
  const isVoxel = t === 'voxel-isometric';
  const isSketch = t === 'sketch-note';

  const vis = liveSettings.sectionsVisibility || {
    interactiveLab: true,
    specializedTools: true,
    headerShowcase: true,
    features: true,
    steps: true,
    mobileApp: true,
    plans: true,
    testimonials: true,
    faqs: true,
    finalCta: true,
  };

  // Template-specific surface, font, and component tokens (strictly no pure #000000)
  const rootStyle: React.CSSProperties = isDl
    ? {
        backgroundColor: '#1A1A1A',
        color: '#FFFFFF',
        fontFamily: "'Vazirmatn', 'Roboto Mono', monospace",
      }
    : isSketch
      ? {
          backgroundColor: '#F4F1EA',
          color: '#0E2A5C',
          backgroundImage:
            'repeating-linear-gradient(to bottom, transparent, transparent 31px, rgba(14,42,92,0.06) 32px)',
          fontFamily: "'Vazirmatn', 'Patrick Hand', sans-serif",
        }
      : isVoxel
        ? {
            backgroundColor: '#E8F0FE',
            color: '#5D4037',
            fontFamily: "'Vazirmatn', 'Nunito', sans-serif",
          }
        : isRadial
          ? {
              backgroundColor: '#FFFFFF',
              color: '#333333',
              fontFamily: "'Vazirmatn', 'Open Sans', sans-serif",
            }
          : isHealth
            ? {
                backgroundColor: '#FFFFFF',
                color: '#1E293B',
                fontFamily: "'Vazirmatn', 'Plus Jakarta Sans', sans-serif",
              }
            : {
                backgroundColor: '#F8FAFC',
                color: '#1E293B',
                fontFamily: "'Vazirmatn', 'Poppins', sans-serif",
              };

  const primaryBtnCls = isDl
    ? 'bg-[#76B900] hover:bg-[#67A300] text-[#1A1A1A] rounded-lg font-extrabold hover:-translate-y-0.5 active:translate-y-0'
    : isEdtech
      ? 'bg-[#FF6B00] hover:bg-[#E65F00] text-white rounded-xl shadow-[0_6px_18px_rgba(255,107,0,0.22)] hover:-translate-y-0.5 active:translate-y-0'
      : isHealth
        ? 'bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl shadow-sm hover:-translate-y-0.5'
        : isRadial
          ? 'bg-[#008B8B] hover:bg-[#007373] text-white rounded-full shadow-sm hover:-translate-y-0.5'
          : isVoxel
            ? 'bg-[#448AFF] hover:bg-[#2979FF] text-white rounded-lg shadow-[0_4px_0_#1D4ED8] active:translate-y-0.5'
            : 'bg-[#D12828] hover:bg-[#B91C1C] text-[#FFFDF7] rounded-lg border-2 border-[#0E2A5C] shadow-[3px_3px_0_#0E2A5C] active:translate-y-0.5';

  const secondaryBtnCls = isDl
    ? 'border-[1.5px] border-[#00BFFF]/60 text-[#00BFFF] hover:bg-[#00BFFF]/10 rounded-lg'
    : isEdtech
      ? 'border-[1.5px] border-[#7C3AED]/40 text-[#7C3AED] hover:bg-[#7C3AED]/8 rounded-xl'
      : isHealth
        ? 'border-[1.5px] border-[#0F766E]/35 text-[#0F766E] hover:bg-teal-50 rounded-xl'
        : isRadial
          ? 'border-[1.5px] border-[#008B8B]/40 text-[#008B8B] hover:bg-teal-50 rounded-full'
          : isVoxel
            ? 'bg-white border-2 border-[#5D4037]/25 text-[#5D4037] hover:bg-[#69F0AE]/20 rounded-lg shadow-[0_4px_0_rgba(93,64,55,0.16)]'
            : 'bg-[#FFFFA5] border-2 border-[#0E2A5C] text-[#0E2A5C] hover:bg-[#FEF08A] rounded-lg shadow-[3px_3px_0_#0E2A5C]';

  const navBgCls = isDl
    ? 'bg-[#1A1A1A]/95 border-b border-[#4A4A4A]/80'
    : isSketch
      ? 'bg-[#F4F1EA]/95 border-b-2 border-dashed border-[#0E2A5C]/30'
      : isVoxel
        ? 'bg-[#E8F0FE]/95 border-b-2 border-[#5D4037]/15'
        : 'bg-white/95 border-b border-slate-200/80';

  const sectionCardCls = isDl
    ? 'bg-[#2A2A2A] border border-[#4A4A4A] rounded-lg shadow-[0_4px_20px_rgba(0,0,0,0.35)]'
    : isSketch
      ? 'bg-[#FFFDF7] border-2 border-[#0E2A5C] rounded-xl shadow-[5px_5px_0_rgba(14,42,92,0.15)]'
      : isVoxel
        ? 'bg-white border-2 border-[#5D4037]/20 rounded-xl shadow-[0_6px_0_rgba(93,64,55,0.16)]'
        : isRadial
          ? 'bg-white border border-slate-200 rounded-3xl shadow-[0_2px_12px_rgba(0,0,0,0.04)]'
          : 'bg-white border border-slate-200/90 rounded-2xl shadow-[0_2px_12px_rgba(15,23,42,0.05)]';

  const accentTextStyle: React.CSSProperties = {
    color: isDl
      ? '#76B900'
      : isEdtech
        ? '#FF6B00'
        : isHealth
          ? '#0F766E'
          : isRadial
            ? '#008B8B'
            : isVoxel
              ? '#FF7043'
              : '#D12828',
  };

  const navItems = [
    { href: '#interactive-lab', label: 'آزمایشگاه زنده' },
    { href: '#features', label: 'امکانات' },
    { href: '#how-it-works', label: 'مراحل کار' },
    { href: '#android-app', label: 'اپلیکیشن اندروید' },
    { href: '#plans', label: 'پلن‌ها' },
  ];

  return (
    <div dir="rtl" className="min-h-[100dvh] flex flex-col transition-colors duration-200" style={rootStyle}>
      {/* Floating Inline Direct-Edit Bar for Super Admin */}
      {isAdmin && inlineEdit && (
        <div className="sticky top-0 z-[250] bg-emerald-950 text-white border-b border-emerald-700 px-4 py-2.5">
          <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 font-bold">
              <Pencil className="w-4 h-4 text-emerald-400" />
              <span>حالت ویرایش مستقیم روی صفحه فعال است — روی تیترها و متن‌های کادردار کلیک کنید و مستقیم تغییر دهید.</span>
              {inlineMsg && <span className="text-emerald-300 font-semibold">· {inlineMsg}</span>}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={savingInline}
                onClick={handleSaveInline}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold cursor-pointer disabled:opacity-60"
              >
                {savingInline ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>ذخیره تغییرات روی صفحه</span>
              </button>
              <button
                type="button"
                onClick={() => setInlineEdit(false)}
                className="px-3 py-1.5 rounded-lg border border-white/25 hover:bg-white/10 font-semibold cursor-pointer"
              >
                خروج از ویرایش
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract: [Single Brand Wordmark] — [5 Single-Line Nav Links] — [1 Primary CTA] */}
      <header className={`sticky ${isAdmin && inlineEdit ? 'top-[46px]' : 'top-0'} z-[100] backdrop-blur-md ${navBgCls}`}>
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            className="text-lg sm:text-xl font-extrabold tracking-tight whitespace-nowrap shrink-0 transition-opacity hover:opacity-85"
            style={{ color: isDl ? '#FFFFFF' : isSketch ? '#0E2A5C' : isVoxel ? '#5D4037' : '#1E293B' }}
          >
            {liveSettings.brandName}
          </a>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="whitespace-nowrap shrink-0 opacity-80 hover:opacity-100 hover:underline underline-offset-4 transition-all"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Zone 3: 1 Primary CTA button (Dashboard / Login) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrimaryAction}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${primaryBtnCls}`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>{isLoggedIn ? 'ورود به داشبورد' : settings.heroPrimaryCta}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-lg border border-slate-300/70 bg-white/80 text-slate-700 cursor-pointer"
              aria-label="منو"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <div className={`md:hidden border-t px-6 py-4 flex flex-col gap-3 ${isDl ? 'border-[#4A4A4A] bg-[#2A2A2A]' : 'border-slate-200/80 bg-white'}`}>
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className={`text-sm font-semibold py-1 ${isDl ? 'text-white' : 'text-slate-700'}`}
              >
                {item.label}
              </a>
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1">
        {/* ═══ HERO SECTION (Split-Screen / Asymmetric per template) ═══ */}
        <section
          className={`relative overflow-hidden ${
            isHealth ? 'py-16 sm:py-24 bg-white' : 'py-14 sm:py-20'
          }`}
        >
          <div className="max-w-[1280px] mx-auto px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Hero Copy */}
              <div className="lg:col-span-6 space-y-6">
                {inlineEdit ? (
                  <input
                    type="text"
                    value={liveSettings.brandTagline}
                    onChange={(e) => setLiveSettings((s) => ({ ...s, brandTagline: e.target.value }))}
                    className="w-full px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg border-2 border-dashed border-emerald-500 bg-transparent outline-none"
                    style={accentTextStyle}
                  />
                ) : (
                  <div className="text-xs sm:text-sm font-bold tracking-tight" style={accentTextStyle}>
                    {liveSettings.brandTagline}
                  </div>
                )}

                {inlineEdit ? (
                  <textarea
                    rows={2}
                    value={liveSettings.heroTitle}
                    onChange={(e) => setLiveSettings((s) => ({ ...s, heroTitle: e.target.value }))}
                    className="w-full px-3 py-2 font-extrabold leading-[1.35] rounded-lg border-2 border-dashed border-emerald-500 bg-transparent outline-none"
                    style={{ fontSize: 'clamp(1.6rem, 3.2vw, 2.5rem)' }}
                  />
                ) : (
                  <h1
                    className="font-extrabold leading-[1.28] tracking-tight"
                    style={{
                      fontSize: 'clamp(2rem, 4.2vw, 3.35rem)',
                      textWrap: 'balance',
                    }}
                  >
                    {isSketch ? (
                      <>
                        {liveSettings.heroTitle.split(' ').slice(0, 4).join(' ')}{' '}
                        <mark className="bg-[#FFFFA5] text-[#0E2A5C] px-1.5 rounded-sm">
                          {liveSettings.heroTitle.split(' ').slice(4, 8).join(' ')}
                        </mark>{' '}
                        {liveSettings.heroTitle.split(' ').slice(8).join(' ')}
                      </>
                    ) : (
                      liveSettings.heroTitle
                    )}
                  </h1>
                )}

                {inlineEdit ? (
                  <textarea
                    rows={3}
                    value={liveSettings.heroSubtitle}
                    onChange={(e) => setLiveSettings((s) => ({ ...s, heroSubtitle: e.target.value }))}
                    className="w-full px-3 py-2 text-sm sm:text-base leading-7 rounded-lg border-2 border-dashed border-emerald-500 bg-transparent outline-none"
                  />
                ) : (
                  <p className={`text-base sm:text-lg leading-8 max-w-[65ch] ${isDl ? 'text-[#BDBDBD]' : 'opacity-85'}`}>
                    {liveSettings.heroSubtitle}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <button
                    type="button"
                    onClick={handlePrimaryAction}
                    className={`inline-flex items-center gap-2 px-6 py-3.5 text-sm sm:text-base font-bold transition-all whitespace-nowrap cursor-pointer ${primaryBtnCls}`}
                  >
                    <span>{isLoggedIn ? 'ورود به داشبورد' : liveSettings.heroPrimaryCta}</span>
                    <ArrowLeft className="w-4 h-4 shrink-0" />
                  </button>

                  <a
                    href="#interactive-lab"
                    className={`inline-flex items-center gap-2 px-5 py-3.5 text-sm sm:text-base font-semibold transition-all whitespace-nowrap ${secondaryBtnCls}`}
                  >
                    <span>{liveSettings.heroSecondaryCta}</span>
                  </a>
                </div>

                {/* Quiet inline trust proof without pill clutter */}
                <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 text-xs sm:text-sm ${isDl ? 'text-[#BDBDBD]' : 'opacity-75'}`}>
                  <span>پشتیبانی کامل Word و PDF استاندارد A4</span>
                  <span aria-hidden="true">·</span>
                  <span>ورود مستقیم از هوش مصنوعی (JSON)</span>
                  <span aria-hidden="true">·</span>
                  <span>نسخه اندروید در کافه‌بازار و مایکت</span>
                </div>
              </div>

              {/* Hero Visual tailored specifically to active template */}
              <div className="lg:col-span-6">
                {isDl && <DeepLearningHeroVisual />}
                {isEdtech && <EdTechHeroVisual />}
                {isHealth && <HealthTechHeroVisual />}
                {isRadial && (
                  <div className="bg-white border border-slate-200 rounded-[32px] p-6 shadow-[0_6px_28px_rgba(0,139,139,0.08)]">
                    <EdTechHeroVisual />
                  </div>
                )}
                {isVoxel && <VoxelIsometricVisual />}
                {isSketch && <SketchNoteHeroVisual />}
              </div>
            </div>

            {/* Full-width 4-column KPI strip below hero split */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-14">
              {liveSettings.stats.map((st, idx) => (
                <div key={st.label + idx} className={`${sectionCardCls} p-5`}>
                  <div
                    className="text-xl sm:text-2xl font-extrabold tabular-nums"
                    style={
                      isDl
                        ? { color: ['#76B900', '#00BFFF', '#6EFA5F', '#76B900'][idx % 4] }
                        : isEdtech
                          ? { color: ['#FF6B00', '#7C3AED', '#2563EB', '#0F766E'][idx % 4] }
                          : isVoxel
                            ? { color: ['#448AFF', '#FF7043', '#2E7D32', '#5D4037'][idx % 4] }
                            : accentTextStyle
                    }
                  >
                    {st.value}
                  </div>
                  <div className={`text-xs sm:text-sm mt-1 leading-6 ${isDl ? 'text-[#BDBDBD]' : 'opacity-80'}`}>
                    {st.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═══ INTERACTIVE SITE CAPABILITIES PLAYGROUND ═══ */}
        {vis.interactiveLab && (
          <section id="interactive-lab" className="py-12 sm:py-16">
            <div className="max-w-[1280px] mx-auto px-6 space-y-8">
              <div className="max-w-2xl space-y-2.5">
                <div className="text-xs sm:text-sm font-bold" style={accentTextStyle}>
                  تجربه تعاملی امکانات پیش از ورود
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                  بخش‌های واقعی سامانه را همین‌جا به صورت زنده امتحان کنید
                </h2>
              </div>
              <InteractiveSitePlayground template={t} onStartBuilding={handlePrimaryAction} />
            </div>
          </section>
        )}

        {/* ═══ SPECIALIZED QUESTION DESIGNER TOOLS (2x2 INTERACTIVE BENTO) ═══ */}
        {vis.specializedTools !== false && (
          <section id="specialized-tools" className="py-14 sm:py-20">
            <div className="max-w-[1280px] mx-auto px-6">
              <SpecializedToolsSection template={t} />
            </div>
          </section>
        )}

        {/* ═══ OFFICIAL EXAM HEADER TEMPLATES SHOWCASE (CLASSIC + 2 POPULAR) ═══ */}
        {vis.headerShowcase !== false && (
          <section id="header-showcase" className="py-12 sm:py-16">
            <div className="max-w-[1280px] mx-auto px-6">
              <HeaderTemplatesShowcase template={t} onTryNow={handlePrimaryAction} />
            </div>
          </section>
        )}

        {isHealth && <HealthTechWaveDivider fill="#F0FDFA" />}

        {/* ═══ FEATURES SECTION (Zig-Zag alternating rows OR Asymmetric Voxel/Sketch Bento — NEVER 3 equal columns) ═══ */}
        {vis.features && (
        <section
          id="features"
          className={`py-16 sm:py-24 ${isHealth ? 'bg-[#F0FDFA]' : ''}`}
        >
          <div className="max-w-[1280px] mx-auto px-6 space-y-14">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs sm:text-sm font-bold" style={accentTextStyle}>
                امکانات کامل سامانه {settings.brandName}
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight">
                هر ابزاری که دبیران و مدارس برای طراحی آزمون حرفه‌ای نیاز دارند
              </h2>
            </div>

            {isVoxel || isSketch ? (
              /* Asymmetric Bento Grid (varied card spans: 7 + 5 alternating) */
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {settings.features.map((feat, idx) => {
                  const isWide = idx === 0 || idx === 3;
                  return (
                    <div
                      key={feat.id}
                      className={`${isWide ? 'lg:col-span-7' : 'lg:col-span-5'} ${sectionCardCls} p-6 sm:p-7 flex flex-col justify-between gap-5 relative`}
                    >
                      {isSketch && idx % 2 === 0 && (
                        <div
                          className="w-20 h-5 bg-[#FFFFA5]/90 border border-[#0E2A5C]/20 absolute -top-2.5 right-6 -rotate-2"
                          aria-hidden="true"
                        />
                      )}
                      <div className="space-y-3">
                        <div className="text-xs font-extrabold tabular-nums" style={accentTextStyle}>
                          ۰{['۱', '۲', '۳', '۴', '۵', '۶'][idx] || idx + 1}. {feat.highlight}
                        </div>
                        <h3 className="text-xl font-extrabold leading-snug">{feat.title}</h3>
                        <p className="text-sm leading-7 opacity-85">{feat.description}</p>
                      </div>
                      {isWide && <FeatureIllustration index={idx} template={t} />}
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Zig-Zag Alternating Text + Visual Rows (EdTech, HealthTech, Corporate Radial) */
              <div className="space-y-12 sm:space-y-16">
                {settings.features.map((feat, idx) => {
                  const reversed = idx % 2 === 1;
                  return (
                    <div
                      key={feat.id}
                      className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
                    >
                      <div
                        className={`lg:col-span-6 space-y-4 ${
                          reversed ? 'lg:order-2' : 'lg:order-1'
                        }`}
                      >
                        <div className="text-xs font-bold" style={accentTextStyle}>
                          ۰{['۱', '۲', '۳', '۴', '۵', '۶'][idx] || idx + 1}. {feat.highlight}
                        </div>
                        <h3 className="text-xl sm:text-2xl font-extrabold leading-snug">
                          {feat.title}
                        </h3>
                        <p className="text-sm sm:text-base leading-8 opacity-85 max-w-[62ch]">
                          {feat.description}
                        </p>
                      </div>
                      <div
                        className={`lg:col-span-6 ${
                          reversed ? 'lg:order-1' : 'lg:order-2'
                        }`}
                      >
                        <FeatureIllustration index={idx} template={t} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
        )}

        {isHealth && <HealthTechWaveDivider fill="#F0FDFA" flip />}

        {/* ═══ HOW IT WORKS / LEARNING PATH / CORPORATE RADIAL PROCESS ═══ */}
        {vis.steps && (
        <section id="how-it-works" className="py-16 sm:py-24">
          <div className="max-w-[1280px] mx-auto px-6 space-y-10">
            <div className="max-w-2xl space-y-2.5">
              <div className="text-xs sm:text-sm font-bold" style={accentTextStyle}>
                {isDl
                  ? 'معماری ۴ لایه پردازش تا خروجی'
                  : isEdtech
                    ? 'مسیر گام‌به‌گام طراحی تا چاپ'
                    : isRadial
                      ? 'چرخه فرآیند استاندارد طراحی آزمون'
                      : 'چگونه کار می‌کند؟'}
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold">
                از انتخاب سربرگ تا فایل آماده چاپ در ۴ گام ساده
              </h2>
            </div>

            {isRadial ? (
              <CorporateRadialProcess steps={liveSettings.steps} />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {liveSettings.steps.map((step, idx) => (
                  <div
                    key={step.title + idx}
                    className={`${sectionCardCls} p-6 flex flex-col justify-between gap-4 relative`}
                  >
                    <div className="space-y-3">
                      <div
                        className={`w-10 h-10 flex items-center justify-center text-sm font-extrabold ${
                          isDl
                            ? 'rounded-lg text-[#1A1A1A]'
                            : isEdtech
                              ? 'rounded-xl text-white'
                              : isHealth
                                ? 'rounded-xl text-white'
                                : isVoxel
                                  ? 'rounded-lg text-white shadow-[0_3px_0_rgba(0,0,0,0.2)]'
                                  : 'rounded-lg text-white border-2 border-[#0E2A5C]'
                        }`}
                        style={{
                          backgroundColor: isDl
                            ? ['#76B900', '#00BFFF', '#6EFA5F', '#76B900'][idx % 4]
                            : isEdtech
                              ? ['#FF6B00', '#7C3AED', '#2563EB', '#0F766E'][idx % 4]
                              : isVoxel
                                ? ['#448AFF', '#66BB6A', '#FF7043', '#5D4037'][idx % 4]
                                : isSketch
                                  ? '#D12828'
                                  : '#0F766E',
                        }}
                      >
                        {['۱', '۲', '۳', '۴', '۵', '۶'][idx] || idx + 1}
                      </div>
                      <h3 className="text-base font-extrabold leading-snug">{step.title}</h3>
                      <p className={`text-sm leading-7 ${isDl ? 'text-[#BDBDBD]' : 'opacity-80'}`}>{step.description}</p>
                    </div>
                    {isEdtech && (
                      <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${(idx + 1) * 25}%`,
                            backgroundColor: ['#FF6B00', '#7C3AED', '#2563EB', '#0F766E'][idx % 4],
                          }}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
        )}

        {/* ═══ ANDROID APP DOWNLOAD SECTION (CAFE BAZAAR & MYKET) ═══ */}
        {vis.mobileApp && (
        <section id="android-app" className="py-10 sm:py-16">
          <div className="max-w-[1280px] mx-auto px-6">
            <AndroidDownloadBlock
              title={liveSettings.mobileSectionTitle}
              subtitle={liveSettings.mobileSectionSubtitle}
              bazaarUrl={liveSettings.bazaarUrl}
              myketUrl={liveSettings.myketUrl}
              comingSoon={liveSettings.mobileComingSoon}
              template={t}
            />
          </div>
        </section>
        )}

        {/* ═══ PLANS / PRICING SECTION ═══ */}
        {vis.plans && (
        <section id="plans" className="py-16 sm:py-24">
          <div className="max-w-[1280px] mx-auto px-6 space-y-10">
            <div className="max-w-2xl space-y-2.5">
              <div className="text-xs sm:text-sm font-bold" style={accentTextStyle}>
                پلن‌ها و اشتراک دبیران و مدارس
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold">
                شروع رایگان با قابلیت ارتقا برای دبیران حرفه‌ای و مدارس
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {settings.plans.map((plan, idx) => {
                const isFeatured = Boolean(plan.featured);
                return (
                  <div
                    key={plan.id}
                    className={`${
                      isFeatured ? 'lg:col-span-5' : idx === 0 ? 'lg:col-span-4' : 'lg:col-span-3'
                    } ${sectionCardCls} p-6 sm:p-7 flex flex-col justify-between gap-6`}
                    style={
                      isFeatured
                        ? {
                            borderColor: isDl
                              ? '#76B900'
                              : isEdtech
                                ? '#FF6B00'
                                : isHealth
                                  ? '#0F766E'
                                  : isRadial
                                    ? '#008B8B'
                                    : isVoxel
                                      ? '#448AFF'
                                      : '#D12828',
                            borderWidth: '2px',
                          }
                        : undefined
                    }
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-extrabold">{plan.name}</h3>
                        {isFeatured && (
                          <span className="text-xs font-extrabold" style={accentTextStyle}>
                            پیشنهاد ویژه
                          </span>
                        )}
                      </div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl sm:text-3xl font-extrabold">{plan.price}</span>
                        <span className="text-xs opacity-70">/ {plan.period}</span>
                      </div>
                      <p className="text-xs sm:text-sm opacity-80 leading-6">{plan.description}</p>
                      <ul className="space-y-2.5 pt-2 border-t border-slate-200/70">
                        {plan.features.map((f) => (
                          <li key={f} className="flex items-start gap-2 text-xs sm:text-sm leading-6">
                            <Check className="w-4 h-4 shrink-0 mt-1" style={accentTextStyle} />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={handlePrimaryAction}
                      className={`w-full py-3 px-4 text-sm font-bold transition-all cursor-pointer ${
                        isFeatured ? primaryBtnCls : secondaryBtnCls
                      }`}
                    >
                      {plan.id === 'free' ? 'شروع رایگان در داشبورد' : 'ورود و مشاهده جزئیات پلن'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
        )}

        {/* ═══ TESTIMONIALS SECTION ═══ */}
        {vis.testimonials && (
        <section className={`py-14 sm:py-20 ${isHealth ? 'bg-[#F0FDFA]' : ''}`}>
          <div className="max-w-[1280px] mx-auto px-6 space-y-10">
            <div className="max-w-2xl space-y-2">
              <div className="text-xs sm:text-sm font-bold" style={accentTextStyle}>
                تجربه واقعی دبیران و هنرآموزان
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold">
                چرا معلمان برای طراحی آزمون به {settings.brandName} اعتماد می‌کنند؟
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {settings.testimonials.map((item, idx) => (
                <article
                  key={item.name + idx}
                  className={`${
                    idx === 0 ? 'lg:col-span-5' : idx === 1 ? 'lg:col-span-4' : 'lg:col-span-3'
                  } ${sectionCardCls} p-6 flex flex-col justify-between gap-5`}
                >
                  <p className="text-sm leading-7 opacity-90">«{item.quote}»</p>
                  <div className="pt-3 border-t border-slate-200/70">
                    <div className="text-sm font-extrabold">{item.name}</div>
                    <div className="text-xs opacity-70 mt-0.5">
                      {item.role} · {item.school}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
        )}

        {/* ═══ FAQ SECTION (SEO FAQPage Structured Data) ═══ */}
        {vis.faqs && (
        <section id="faq" className="py-16 sm:py-24">
          <div className="max-w-[920px] mx-auto px-6 space-y-8">
            <div className="space-y-2 text-center">
              <div className="text-xs sm:text-sm font-bold" style={accentTextStyle}>
                پرسش‌های پرتکرار
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold">سؤالات متداول درباره سامانه</h2>
            </div>

            <div className="space-y-3">
              {settings.faqs.map((faq, idx) => {
                const open = openFaqIdx === idx;
                return (
                  <div key={faq.question + idx} className={`${sectionCardCls} overflow-hidden`}>
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(open ? null : idx)}
                      className="w-full px-5 py-4 text-right flex items-center justify-between gap-4 font-bold text-sm sm:text-base cursor-pointer"
                    >
                      <span>{faq.question}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                          open ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {open && (
                      <div className="px-5 pb-5 pt-1 text-sm leading-7 opacity-85 border-t border-slate-200/60">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
        )}

        {/* ═══ FINAL CTA SECTION ═══ */}
        {vis.finalCta && (
        <section className="py-14 sm:py-20">
          <div className="max-w-[1280px] mx-auto px-6">
            <div
              className={`${sectionCardCls} p-8 sm:p-12 text-center space-y-5`}
              style={
                isDl
                  ? {
                      background: 'linear-gradient(135deg, #2A2A2A 0%, #1F2E12 100%)',
                      color: '#FFFFFF',
                      borderColor: '#76B900',
                    }
                  : isEdtech
                    ? {
                        background: 'linear-gradient(135deg, #FF6B00 0%, #7C3AED 100%)',
                        color: '#FFFFFF',
                        borderColor: 'transparent',
                      }
                    : isRadial
                      ? {
                          background: 'linear-gradient(135deg, #008B8B 0%, #20B2AA 100%)',
                          color: '#FFFFFF',
                          borderColor: 'transparent',
                        }
                      : undefined
              }
            >
              {inlineEdit ? (
                <input
                  type="text"
                  value={liveSettings.finalCtaTitle}
                  onChange={(e) => setLiveSettings((s) => ({ ...s, finalCtaTitle: e.target.value }))}
                  className="w-full max-w-2xl mx-auto px-3 py-2 text-center text-xl sm:text-3xl font-extrabold rounded-lg border-2 border-dashed border-emerald-400 bg-transparent outline-none"
                />
              ) : (
                <h2 className="text-2xl sm:text-4xl font-extrabold max-w-2xl mx-auto leading-tight">
                  {liveSettings.finalCtaTitle}
                </h2>
              )}
              <p className="text-sm sm:text-base opacity-90 max-w-xl mx-auto leading-7">
                {liveSettings.finalCtaSubtitle}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className={`inline-flex items-center gap-2 px-7 py-3.5 text-sm sm:text-base font-extrabold transition-all cursor-pointer ${
                    isEdtech || isRadial
                      ? `bg-white text-slate-900 hover:bg-slate-100 ${isRadial ? 'rounded-full' : 'rounded-xl'} shadow-md`
                      : primaryBtnCls
                  }`}
                >
                  <span>{isLoggedIn ? 'ورود به داشبورد' : liveSettings.finalCtaButton}</span>
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          </div>
        </section>
        )}
      </main>

      {/* ═══ RICH 5-COLUMN FOOTER WITH CONTACT, SOCIALS & SECURITY BADGE ═══ */}
      <LandingRichFooter
        settings={liveSettings}
        template={t}
        onPrimaryAction={handlePrimaryAction}
      />
    </div>
  );
};
