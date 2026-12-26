export type UiThemeId =
  | 'aurora-lilac'
  | 'aurora-dusk'
  | 'tax-finance'
  | 'classic'
  | 'flip7'
  | 'red-broadcast'
  | 'verdana-health'
  | 'persian-indigo'
  | 'midnight-slate';

export interface UiThemeMeta {
  id: UiThemeId;
  nameFa: string;
  subtitleFa: string;
  isDark: boolean;
  /** Three representative palette swatches [primary, secondary/accent, surface] */
  swatches: [string, string, string];
}

export const UI_THEME_STORAGE_KEY = 'exam_builder_ui_theme_v4';

export const UI_THEMES: UiThemeMeta[] = [
  {
    id: 'aurora-lilac',
    nameFa: 'یاسی و زردآلویی',
    subtitleFa: 'تم مدرن پیش‌فرض (آرام و دقیق)',
    isDark: false,
    swatches: ['#231F30', '#A792F5', '#E88B53'],
  },
  {
    id: 'aurora-dusk',
    nameFa: 'شبانه یاسی',
    subtitleFa: 'حالت شب هماهنگ (برگه A4 سفید)',
    isDark: true,
    swatches: ['#1C1929', '#B3A1F8', '#F0A170'],
  },
  {
    id: 'flip7',
    nameFa: 'فیروزه‌ای و طلایی',
    subtitleFa: 'الهام‌گرفته از Flip7',
    isDark: false,
    swatches: ['#2BA8A2', '#FFD23F', '#EF6C4A'],
  },
  {
    id: 'tax-finance',
    nameFa: 'سرمه‌ای دقیق (رسمی)',
    subtitleFa: 'الهام‌گرفته از Tax & Finance',
    isDark: false,
    swatches: ['#1B2F6B', '#2A78D6', '#F5F7FA'],
  },
  {
    id: 'classic',
    nameFa: 'آبی کلاسیک',
    subtitleFa: 'تم استاندارد کلاسیک',
    isDark: false,
    swatches: ['#0369A1', '#F8FAFC', '#0F172A'],
  },
  {
    id: 'red-broadcast',
    nameFa: 'پخش قرمز',
    subtitleFa: 'الهام‌گرفته از Red Broadcast',
    isDark: false,
    swatches: ['#FF0000', '#065FD4', '#0F0F0F'],
  },
  {
    id: 'verdana-health',
    nameFa: 'سرمه‌ای و سبز مریم‌گلی',
    subtitleFa: 'الهام‌گرفته از Verdana Health',
    isDark: false,
    swatches: ['#0F172A', '#059669', '#64748B'],
  },
  {
    id: 'persian-indigo',
    nameFa: 'لاجوردی و کهربا',
    subtitleFa: 'تحریری رسمی و خوانا',
    isDark: false,
    swatches: ['#4338CA', '#D97706', '#EEF2FF'],
  },
  {
    id: 'midnight-slate',
    nameFa: 'تاریک شبانه',
    subtitleFa: 'فضای کم‌نور (برگه A4 سفید)',
    isDark: true,
    swatches: ['#0B1120', '#38BDF8', '#1E293B'],
  },
];

export function isValidUiTheme(value: unknown): value is UiThemeId {
  return UI_THEMES.some((t) => t.id === value);
}

export function isDarkUiTheme(themeId: UiThemeId): boolean {
  return themeId === 'aurora-dusk' || themeId === 'midnight-slate';
}

export function loadSavedUiTheme(): UiThemeId {
  try {
    const saved = window.localStorage.getItem(UI_THEME_STORAGE_KEY);
    if (isValidUiTheme(saved)) return saved;
  } catch {
    // ignore storage errors in restricted iframes
  }
  return 'aurora-lilac';
}

export function applyUiThemeToDocument(themeId: UiThemeId): void {
  const meta = UI_THEMES.find((t) => t.id === themeId) ?? UI_THEMES[0];
  document.documentElement.setAttribute('data-ui-theme', meta.id);
  document.documentElement.classList.toggle('dark', meta.isDark);
  try {
    window.localStorage.setItem(UI_THEME_STORAGE_KEY, meta.id);
  } catch {
    // ignore storage errors
  }
}
