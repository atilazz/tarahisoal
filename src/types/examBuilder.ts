export type OptionStyle = 'none' | 'abcd_fa' | 'abcd_en' | 'tf_fa' | 'tf_en';
export type OptionLayout = 'auto' | 'row' | 'grid' | 'stack';

export interface PageImage {
  id: string;
  name: string;
  dataUrl: string;
  sizeBytes: number;
  /** Horizontal offset as percentage (0..95) from the left edge of the A4 sheet */
  x: number;
  /** Vertical offset in px from the top edge of the A4 sheet */
  y: number;
  /** Rendered width in px on the A4 sheet */
  width: number;
  naturalWidth?: number;
  naturalHeight?: number;
}

export type QuestionImageLayout = 'row' | 'stack' | 'free';
export type AfterImagesPosition = 'below' | 'beside';

export interface QuestionImage {
  id: string;
  name: string;
  dataUrl: string;
  sizeBytes: number;
  /** Rendered width in px inside the question cell (range 40..540) */
  width: number;
  /** Alignment inside the question cell (used in stack mode and single-image mode) */
  align: 'right' | 'center' | 'left';
  /** Optional caption or blank line shown directly beneath this image (e.g. "1. .........." or "..........") */
  caption?: string;
  /** Optional alignment/script mode for image caption ('auto' | 'right' | 'center' | 'left') */
  captionAlign?: 'auto' | 'right' | 'center' | 'left';
  /** Horizontal offset in px for live drag positioning in free layout mode */
  offsetX?: number;
  /** Vertical offset in px for live drag positioning in free layout mode */
  offsetY?: number;
  naturalWidth?: number;
  naturalHeight?: number;
  /** Target slot: main question body (default) or one of the 4 multiple-choice options */
  slot?: 'question' | 'opt0' | 'opt1' | 'opt2' | 'opt3';
  /** Transient remote URL during JSON import resolution (resolved to dataUrl or fallback before saving) */
  pendingRemoteUrl?: string;
}

export type MatchingLabelStyle =
  | 'none'
  | '1_dash'
  | 'fa_paren_p'
  | 'fa_paren_j'
  | 'en_paren'
  | 'num_fa'
  | 'num_en'
  | 'fa_alef_pe'
  | 'fa_alef_je'
  | 'en_upper'
  | 'en_lower';

export interface MatchingBlock {
  enabled?: boolean;
  showTitles?: boolean;
  showHeaders?: boolean;
  /** Draw outer border around the matching table */
  outerBorder?: boolean;
  /** Draw inner borders between matching rows and columns */
  innerBorder?: boolean;
  /** Text and column flow direction ('rtl' or 'ltr') */
  direction?: 'rtl' | 'ltr';
  /** Width percentage: 0 = auto fit to content, or 35, 50, 75, 100 */
  widthPercent?: number;
  /** Horizontal alignment inside the question cell */
  align?: 'right' | 'center' | 'left';
  rightTitle: string;
  leftTitle: string;
  rightStyle: MatchingLabelStyle;
  leftStyle: MatchingLabelStyle;
  rightItems: string[];
  leftItems: string[];
}

export interface TableMergeSpan {
  /** 0-based origin row index */
  r: number;
  /** 0-based origin column index */
  c: number;
  /** Number of spanned rows (>= 1) */
  rs: number;
  /** Number of spanned columns (>= 1) */
  cs: number;
}

export interface QuestionTable {
  id: string;
  /** Number of rows */
  rows: number;
  /** Number of columns */
  cols: number;
  /** 2D matrix of cell strings (rows x cols) */
  cells: string[][];
  /** Table width percentage inside the question cell: 100, 75, 50, or 35 */
  widthPercent: number;
  /** Horizontal alignment when widthPercent < 100 */
  align: 'right' | 'center' | 'left';
  /** Shade the first row as a header row */
  headerRow: boolean;
  /** Table text & column direction (rtl or ltr) */
  direction?: 'rtl' | 'ltr';
  /** Horizontal alignment of cell contents ('right' | 'center' | 'left') */
  cellAlign?: 'right' | 'center' | 'left';
  /** Draw outer border around the table (default true) */
  outerBorder?: boolean;
  /** Draw inner borders between cells (default true) */
  innerBorder?: boolean;
  /** Optional merged cell rectangles (colspan / rowspan) */
  merges?: TableMergeSpan[];
}

export type ExamHeaderTemplate =
  | 'none'
  | 'classic'
  | 'highschool'
  | 'logo_exam'
  | 'formal_double_frame'
  | 'classic_circle_num'
  | 'modern_rounded_card'
  | 'academic_double_rule'
  | 'formal_side_student'
  | 'minimal_dashed_box'
  | 'timeline_modern';

export const DEFAULT_EXAM_INSTRUCTION =
  'پاسخ‌ها را خوانا و با خودکار آبی یا مشکی بنویسید.';

export interface ExamTemplateMeta {
  id: ExamHeaderTemplate;
  title: string;
  description: string;
  desc: string;
  badge?: string;
  isModernSuite?: boolean;
}

export const EXAM_HEADER_TEMPLATE_LIST: ExamTemplateMeta[] = [
  {
    id: 'none',
    title: 'بدون سربرگ',
    description: 'حذف کامل سربرگ از برگه و شروع مستقیم از جدول سوالات',
    desc: 'حذف کامل سربرگ از برگه و شروع مستقیم از جدول سوالات',
    badge: 'بدون سربرگ',
  },
  {
    id: 'classic',
    title: '۱. جدول رسمی استاندارد',
    description: 'قالب جدولی آموزش و پرورش با کادر مهر و مشخصات دانش‌آموز',
    desc: 'قالب جدولی آموزش و پرورش با کادر مهر و مشخصات دانش‌آموز',
  },
  {
    id: 'highschool',
    title: '۲. سربرگ دبیرستان و هنرستان',
    description: 'شماره صندلی، نام مدرسه، مشخصات ۴ ردیفه و کادر مصحح',
    desc: 'شماره صندلی، نام مدرسه، مشخصات ۴ ردیفه و کادر مصحح',
  },
  {
    id: 'logo_exam',
    title: '۳. سربرگ رسمی با لوگو',
    description: 'دارای محل آپلود لوگوی مدرسه/آموزشگاه و تیتر کادر مشکی وسط',
    desc: 'دارای محل آپلود لوگوی مدرسه/آموزشگاه و تیتر کادر مشکی وسط',
  },
  {
    id: 'formal_double_frame',
    title: '۴. جدول رسمی کادردار دوخطی',
    description: 'کادر دوخطی دور تا دور صفحه با جدول ردیف، سؤال/پاسخ و بارم',
    desc: 'کادر دوخطی دور تا دور صفحه با جدول ردیف، سؤال/پاسخ و بارم',
    badge: 'جدید',
    isModernSuite: true,
  },
  {
    id: 'classic_circle_num',
    title: '۵. کلاسیک شماره‌دایره‌ای',
    description: 'سربرگ جدولی مرتب با شماره سوال دایره‌ای و کادر بارم مجزا',
    desc: 'سربرگ جدولی مرتب با شماره سوال دایره‌ای و کادر بارم مجزا',
    badge: 'جدید',
    isModernSuite: true,
  },
  {
    id: 'modern_rounded_card',
    title: '۶. مدرن کارتی (گوشه‌گرد)',
    description: 'سربرگ گوشه‌گرد با پس‌زمینه ملایم و هر سوال در کارت مجزا با شماره مشکی',
    desc: 'سربرگ گوشه‌گرد با پس‌زمینه ملایم و هر سوال در کارت مجزا با شماره مشکی',
    badge: 'جدید',
    isModernSuite: true,
  },
  {
    id: 'academic_double_rule',
    title: '۷. آکادمیک و دانشگاهی',
    description: 'خط دوگانه بالای صفحه، جدول مشخصات ۴ ستونه و چیدمان مینیمال علمی',
    desc: 'خط دوگانه بالای صفحه، جدول مشخصات ۴ ستونه و چیدمان مینیمال علمی',
    badge: 'جدید',
    isModernSuite: true,
  },
  {
    id: 'formal_side_student',
    title: '۸. رسمی با کادر مشخصات سمت چپ',
    description: 'کادر مشخصات دانش‌آموز در سمت چپ سربرگ و ستون ردیف طوسی‌رنگ',
    desc: 'کادر مشخصات دانش‌آموز در سمت چپ سربرگ و ستون ردیف طوسی‌رنگ',
    badge: 'جدید',
    isModernSuite: true,
  },
  {
    id: 'minimal_dashed_box',
    title: '۹. مینیمال کادر خط‌چین',
    description: 'سربرگ راست‌چین با کادر خط‌چین مشخصات، برچسب «سؤال ۱» و کادر پاسخ',
    desc: 'سربرگ راست‌چین با کادر خط‌چین مشخصات، برچسب «سؤال ۱» و کادر پاسخ',
    badge: 'جدید',
    isModernSuite: true,
  },
  {
    id: 'timeline_modern',
    title: '۱۰. تایم‌لاین خط‌زمان مدرن',
    description: 'خط عمودی سمت راست با دایره‌های مشکی شماره سوال و کادر بیضی نمره',
    desc: 'خط عمودی سمت راست با دایره‌های مشکی شماره سوال و کادر بیضی نمره',
    badge: 'جدید',
    isModernSuite: true,
  },
];

export function formatMatchingLabel(style: MatchingLabelStyle, idx: number): string {
  if (style === 'none') return '';
  const faNums = ['۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹', '۱۰', '۱۱', '۱۲', '۱۳', '۱۴', '۱۵'];
  const faAlefPe = ['الف', 'ب', 'پ', 'ت', 'ث', 'ج', 'چ', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'ژ', 'س'];
  const faAlefJe = ['الف', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح', 'ط', 'ی', 'ک', 'ل', 'م', 'ن', 'س'];
  if (style === '1_dash' || style === 'num_fa') {
    return `${faNums[idx] || String(idx + 1).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])}-`;
  }
  if (style === 'num_en') return `${idx + 1}.`;
  if (style === 'fa_paren_p' || style === 'fa_alef_pe') return `${faAlefPe[idx] || String(idx + 1)})`;
  if (style === 'fa_paren_j' || style === 'fa_alef_je') return `${faAlefJe[idx] || String(idx + 1)})`;
  if (style === 'en_paren' || style === 'en_upper') return `${String.fromCharCode(65 + (idx % 26))})`;
  return `${String.fromCharCode(97 + (idx % 26))})`;
}

export type AnswerKind = 'auto' | 'mcq' | 'blanks' | 'descriptive';
export type AnswerKeyMcqStyle = 'grid' | 'bubble' | 'list';
export type AnswerKeyHeaderStyle = 'full' | 'compact';

export type AnswerSheetMode = 'descriptive' | 'optical_mcq';
export type OpticalColorTheme = 'blue' | 'red' | 'black';
export type OpticalBubbleStyle = 'numbers_fa' | 'letters_fa' | 'letters_en';
export type AnswerSheetHeaderMode = 'exam_header' | 'logo_exam' | 'compact' | 'none';
export type OpticalPresetMode = 'exam_auto' | 'regular_test' | 'konkoor_multi';

export interface OpticalSubjectSection {
  id: string;
  name: string;
  startNum: number;
  endNum: number;
  columns?: 4 | 5;
}

export interface StudentAnswerSheetConfig {
  mode: AnswerSheetMode;
  sheetTitle: string;
  headerMode: AnswerSheetHeaderMode;
  showScores: boolean;
  showFooterPageNum: boolean;
  opticalPreset: OpticalPresetMode;
  opticalColor: OpticalColorTheme;
  opticalBubbleStyle: OpticalBubbleStyle;
  opticalQuestionCount: number;
  opticalStartNumber: number;
  opticalRowsPerColumn: number;
  opticalColumnsPerBox: 4 | 5;
  opticalShowGuide: boolean;
  opticalShowTimingMarks: boolean;
  opticalSubjectTitle: string;
  opticalSubjects: OpticalSubjectSection[];
}

export const DEFAULT_HEADER_NOTICE_TEXT =
  'ضمن بررسی اطلاعات هویتی خود، از تغییر اطلاعات چاپ‌شده جداً خودداری نمایید و در صورت وجود مغایرت به مسئول حوزه اطلاع دهید.';

export const DEFAULT_STUDENT_ANSWER_SHEET_CONFIG: StudentAnswerSheetConfig = {
  mode: 'descriptive',
  sheetTitle: 'پاسخ‌برگ امتحانی',
  headerMode: 'logo_exam',
  showScores: true,
  showFooterPageNum: true,
  opticalPreset: 'konkoor_multi',
  opticalColor: 'blue',
  opticalBubbleStyle: 'numbers_fa',
  opticalQuestionCount: 40,
  opticalStartNumber: 1,
  opticalRowsPerColumn: 10,
  opticalColumnsPerBox: 5,
  opticalShowGuide: true,
  opticalShowTimingMarks: true,
  opticalSubjectTitle: '',
  opticalSubjects: [
    { id: 'subj-1', name: 'فیزیک', startNum: 156, endNum: 200, columns: 5 },
    { id: 'subj-2', name: 'شیمی', startNum: 201, endNum: 235, columns: 4 },
  ],
};

export interface QuestionAnswer {
  /** 'auto' infers mcq/blanks/descriptive; explicit value overrides */
  kind?: AnswerKind;
  /** Correct option index (0..3) for multiple-choice questions */
  correctOption?: number | null;
  /** Ordered list of answers for fill-in-the-blank questions (1, 2, 3...) */
  blankAnswers?: string[];
  /** Concise model answer for descriptive questions */
  answerText?: string;
  /** Optional short explanation or hint */
  answerNote?: string;
}

export interface AnswerKeyConfig {
  /** Show exam header on printed/exported answer key (true = با سربرگ, false = بدون سربرگ) */
  includeHeader: boolean;
  /** Header style when includeHeader is true: 'full' (exact official exam header) or 'compact' */
  headerStyle?: AnswerKeyHeaderStyle;
  /** Title displayed at top of the answer key sheet */
  title: string;
  /** MCQ visual style: compact key table ('grid'), bubble sheet ('bubble'), or list with option text ('list') */
  mcqStyle: AnswerKeyMcqStyle;
  /** Number of columns in MCQ key table (2..5) */
  mcqColumns: 2 | 3 | 4 | 5;
  /** Show the text of the correct option next to its letter */
  showMcqOptionText: boolean;
  /** Show question scores in the answer key */
  showScores: boolean;
  /** Show a brief question snippet beside descriptive/blank answers */
  showQuestionSnippet: boolean;
  /** Compact spacing to keep answer keys concise and scannable */
  compactMode: boolean;
  /** Group MCQ key together in a tidy grid, then list fill-in-the-blank & descriptive answers */
  groupByType: boolean;
}

export const DEFAULT_ANSWER_KEY_CONFIG: AnswerKeyConfig = {
  includeHeader: true,
  headerStyle: 'full',
  title: 'کلید سوالات آزمون',
  mcqStyle: 'grid',
  mcqColumns: 4,
  showMcqOptionText: false,
  showScores: true,
  showQuestionSnippet: false,
  compactMode: true,
  groupByType: true,
};

export type HeaderRepeatMode = 'first' | 'all' | 'odd';
export type GraderRowMode = 'double' | 'single' | 'none';
export type ExamDensityPreset = 'compact' | 'normal' | 'spacious';
export type ExamDigitMode = 'auto' | 'persian' | 'english';
export type RowNumberingMode = 'numbers' | 'letters_fa';

export interface SavedBankPreset {
  id: string;
  name: string;
  header: ExamHeaderConfig;
  questions: ExamQuestion[];
  questionCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExamHeaderConfig {
  /** Header visual layout template: 'classic', 'highschool', or 'logo_exam' (with custom logo) */
  headerTemplate?: ExamHeaderTemplate;
  provinceOffice: string;
  districtOffice: string;
  schoolAndShift: string;
  examTitleAndYear: string;
  courseName: string;
  teacherName: string;
  examDate: string;
  startTime: string;
  duration: string;
  totalPages: string;
  pageNumber: string;
  seatLabel: string;
  stampText: string;
  footerMessage: string;
  showGraderRow: boolean;
  /** Grader row layout mode: 'double' (2 symmetrical graders), 'single' (1 centered), 'none' (hidden) */
  graderRowMode?: GraderRowMode;
  repeatHeaderOnPages: boolean;
  /** Header repeat mode across pages: 'first' (page 1 only), 'all' (all pages), 'odd' (pages 1, 3, 5...) */
  headerRepeatMode?: HeaderRepeatMode;
  /** Optional fields used across exam paper, answer key, and student answer sheet headers */
  gradeLevel?: string;
  className?: string;
  fieldOfStudy?: string;
  /** Structured exam classification for question designer & question bank search */
  examGrade?: string;
  examTerm?: string;
  examTrack?: string;
  examShift?: string;
  questionDesigner?: string;
  answerSheetText?: string;
  gradingDate?: string;
  /** Custom logo DataURL for Template 3 (logo_exam) */
  logoDataUrl?: string;
  /** Optional brand/school title next to logo (falls back to schoolAndShift) */
  logoBrandTitle?: string;
  /** Optional brand subtitle under logo title (e.g. "امتحانیوم دوازدهم") */
  logoBrandSubtitle?: string;
  /** Dark pill badge text in center of Template 3 (e.g. "امتحان شماره ۴") */
  examBadgeText?: string;
  /** Guidance notice line at bottom of Template 3 header */
  headerNoticeText?: string;
  /** Student guidance instruction shown in modern official templates (templates 4..10) */
  examInstruction?: string;
  /** Whether to include the top school/student header block in preview and all exports (default true) */
  showHeader?: boolean;
  /** Custom title/slogan replacing "سوالات" in the middle header column (default "سوالات") */
  questionsColumnTitle?: string;
  /** Whether the questions title/slogan row repeats on every page (default true) */
  repeatTitleOnEveryPage?: boolean;
  /** Whether school header repeats on odd pages (pages 1, 3, 5...) when exam > 2 pages (default true) */
  repeatHeaderAndTitleOnOddPages?: boolean;
  /** Font family for Persian exam text (default 'B Mitra') */
  persianFont?: string;
  /** Font family for English/code exam text (default 'Courier New') */
  englishFont?: string;
  /** Question spacing density standard: 'compact' (فشرده), 'normal' (نرمال), or 'spacious' (زیاد) */
  examDensity?: ExamDensityPreset;
  /** Digit language mode: 'auto' (English digits when exam is English-only), 'persian', or 'english' */
  digitMode?: ExamDigitMode;
  /** Row numbering column mode: 'numbers' (۱, ۲, ۳...) or 'letters_fa' (الف, ب, پ, ت...) */
  rowNumbering?: RowNumberingMode;
  /** Extra vertical line-height offset for question prompt text (e.g. +0.1, +0.5) */
  questionLineSpacing?: number;
  /** Extra vertical line-height / row-gap offset for options (e.g. +0.1, +0.5) */
  optionLineSpacing?: number;
  /** Extra vertical line-height offset for English / code blocks (e.g. +0.1, +0.5) */
  codeLineSpacing?: number;
  /** Per-exam Answer Key (کلید سوالات) settings */
  answerKeyConfig?: AnswerKeyConfig;
  /** Per-exam Student Blank Answer Sheet (پاسخ‌نامه / پاسخ‌برگ) settings */
  studentAnswerSheetConfig?: StudentAnswerSheetConfig;
  /** Legacy floating page images (kept for backward compatibility) */
  pageImages?: PageImage[];
}

export const DEFAULT_PERSIAN_FONT = 'B Mitra';
export const DEFAULT_ENGLISH_FONT = 'Courier New';

export const EXAM_GRADE_OPTIONS = [
  'اول',
  'دوم',
  'سوم',
  'چهارم',
  'پنجم',
  'ششم',
  'هفتم',
  'هشتم',
  'نهم',
  'دهم',
  'یازدهم',
  'دوازدهم',
] as const;

export const EXAM_TERM_OPTIONS = [
  'مستمر اول',
  'پایانی اول',
  'مستمر دوم',
  'پایانی دوم',
  'شهریور',
] as const;

export const EXAM_TRACK_OPTIONS = [
  'دوره اول دبستان',
  'دوره دوم دبستان',
  'متوسطه اول',
  'متوسطه دوم',
  'هنرستان',
] as const;

function normalizeFaSearchStr(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f\u200e]+/g, ' ')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function normalizeExamGrade(raw: unknown): string {
  const s = normalizeFaSearchStr(raw);
  if (!s) return '';
  for (const g of EXAM_GRADE_OPTIONS) {
    if (normalizeFaSearchStr(g) === s) return g;
  }
  const numMap: Record<string, string> = {
    '1': 'اول',
    '2': 'دوم',
    '3': 'سوم',
    '4': 'چهارم',
    '5': 'پنجم',
    '6': 'ششم',
    '7': 'هفتم',
    '8': 'هشتم',
    '9': 'نهم',
    '10': 'دهم',
    '11': 'یازدهم',
    '12': 'دوازدهم',
  };
  if (numMap[s]) return numMap[s];
  for (let i = EXAM_GRADE_OPTIONS.length - 1; i >= 0; i--) {
    const g = EXAM_GRADE_OPTIONS[i];
    if (s.includes(normalizeFaSearchStr(g))) return g;
  }
  for (const [k, v] of Object.entries(numMap).reverse()) {
    if (new RegExp(`(?:^|\\D)${k}(?:\\D|$)`).test(s)) return v;
  }
  return '';
}

export function normalizeExamTerm(raw: unknown): string {
  const s = normalizeFaSearchStr(raw);
  if (!s) return '';
  for (const t of EXAM_TERM_OPTIONS) {
    if (normalizeFaSearchStr(t) === s) return t;
  }
  if (s.includes('شهریور')) return 'شهریور';
  if (s.includes('مستمر')) {
    if (s.includes('دوم') || s.includes('2') || s.includes('دو')) return 'مستمر دوم';
    return 'مستمر اول';
  }
  if (s.includes('پایانی') || s.includes('نوبت') || s.includes('ترم')) {
    if (s.includes('دوم') || s.includes('خرداد') || s.includes('2') || s.includes('دو')) return 'پایانی دوم';
    return 'پایانی اول';
  }
  if (s.includes('دی')) return 'پایانی اول';
  if (s.includes('خرداد')) return 'پایانی دوم';
  return '';
}

export function normalizeExamTrack(raw: unknown): string {
  const s = normalizeFaSearchStr(raw);
  if (!s) return '';
  for (const tr of EXAM_TRACK_OPTIONS) {
    if (normalizeFaSearchStr(tr) === s) return tr;
  }
  if (s.includes('هنرستان') || s.includes('هرستان') || s.includes('کاردانش') || s.includes('فنی')) return 'هنرستان';
  if (s.includes('دبستان') || s.includes('ابتدایی')) {
    if (s.includes('دوم') || s.includes('2') || s.includes('دو')) return 'دوره دوم دبستان';
    return 'دوره اول دبستان';
  }
  if (s.includes('متوسطه')) {
    if (s.includes('دوم') || s.includes('2') || s.includes('دو') || s.includes('نظری')) return 'متوسطه دوم';
    return 'متوسطه اول';
  }
  if (s.includes('دبیرستان')) return 'متوسطه دوم';
  if (s.includes('راهنمایی')) return 'متوسطه اول';
  return '';
}

export interface FontOption {
  value: string;
  label: string;
  cssStack: string;
}

export const PERSIAN_FONT_OPTIONS: FontOption[] = [
  { value: 'B Mitra', label: 'B Mitra (پیش‌فرض رسمی)', cssStack: "'B Mitra', 'B Nazanin', 'Vazirmatn', Tahoma, sans-serif" },
  { value: 'B Nazanin', label: 'B Nazanin (بی‌نازنین)', cssStack: "'B Nazanin', 'B Mitra', 'Vazirmatn', Tahoma, sans-serif" },
  { value: 'B Zar', label: 'B Zar (بی‌زر)', cssStack: "'B Zar', 'B Nazanin', 'Vazirmatn', Tahoma, sans-serif" },
  { value: 'B Lotus', label: 'B Lotus (بی‌لوتوس)', cssStack: "'B Lotus', 'B Nazanin', 'Vazirmatn', Tahoma, sans-serif" },
  { value: 'B Yekan', label: 'B Yekan (بی‌یکان)', cssStack: "'B Yekan', 'Vazirmatn', Tahoma, sans-serif" },
  { value: 'B Roya', label: 'B Roya (بی‌رویا)', cssStack: "'B Roya', 'B Nazanin', 'Vazirmatn', Tahoma, sans-serif" },
  { value: 'Vazirmatn', label: 'Vazirmatn (وزیرمتن)', cssStack: "'Vazirmatn', 'Vazir', Tahoma, sans-serif" },
  { value: 'Tahoma', label: 'Tahoma (تاهوما)', cssStack: "Tahoma, 'Vazirmatn', sans-serif" },
];

export const ENGLISH_FONT_OPTIONS: FontOption[] = [
  { value: 'Courier New', label: 'Courier New (پیش‌فرض کد و انگلیسی)', cssStack: "'Courier New', Courier, monospace" },
  { value: 'Times New Roman', label: 'Times New Roman (تایمز کلاسیک)', cssStack: "'Times New Roman', Times, serif" },
  { value: 'Arial', label: 'Arial (آریال)', cssStack: "Arial, Helvetica, sans-serif" },
  { value: 'Calibri', label: 'Calibri (کالیبری)', cssStack: "Calibri, 'Segoe UI', Arial, sans-serif" },
  { value: 'Cambria', label: 'Cambria (کمبریا)', cssStack: "Cambria, Georgia, serif" },
  { value: 'Consolas', label: 'Consolas (کنسولاس — کدنویسی)', cssStack: "Consolas, 'Courier New', monospace" },
  { value: 'Georgia', label: 'Georgia (جورجیا)', cssStack: "Georgia, 'Times New Roman', serif" },
  { value: 'Segoe UI', label: 'Segoe UI (سگوئی)', cssStack: "'Segoe UI', Arial, sans-serif" },
];

export function resolvePersianFont(font?: string): { name: string; cssStack: string } {
  const found = PERSIAN_FONT_OPTIONS.find((f) => f.value === font);
  return found
    ? { name: found.value, cssStack: found.cssStack }
    : { name: DEFAULT_PERSIAN_FONT, cssStack: PERSIAN_FONT_OPTIONS[0].cssStack };
}

export function resolveEnglishFont(font?: string): { name: string; cssStack: string } {
  const found = ENGLISH_FONT_OPTIONS.find((f) => f.value === font);
  return found
    ? { name: found.value, cssStack: found.cssStack }
    : { name: DEFAULT_ENGLISH_FONT, cssStack: ENGLISH_FONT_OPTIONS[0].cssStack };
}

function toFaDigitsLocal(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

/** Exact Gregorian to Jalali (Shamsi) calendar conversion */
export function gregorianToJalali(gy: number, gm: number, gd: number): { jy: number; jm: number; jd: number } {
  const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    355666 +
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) +
    gd +
    gdm[gm - 1];
  let jy = -1595 + 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return { jy, jm, jd };
}

/** Returns current Jalali date parts from system date */
export function getCurrentJalaliDate(date: Date = new Date()): { jy: number; jm: number; jd: number } {
  return gregorianToJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/**
 * Computes current Iranian academic year automatically in logical start-end order:
 * - Mehr (month 7) through Esfand (month 12): jy-(jy+1)
 * - Farvardin (month 1) through Shahrivar (month 6): (jy-1)-jy
 * Example: through Shahrivar 1406 => ۱۴۰۵-۱۴۰۶; starting 1 Mehr 1406 => ۱۴۰۶-۱۴۰۷
 */
export function getCurrentAcademicYear(date: Date = new Date()): string {
  const { jy, jm } = getCurrentJalaliDate(date);
  const startYear = jm >= 7 ? jy : jy - 1;
  const endYear = startYear + 1;
  return toFaDigitsLocal(`${startYear}-${endYear}`);
}

/** Returns current Jalali year/month prefix with Persian digits, e.g. "۱۴۰۵/۰۹/" */
export function getCurrentPersianDatePrefix(date: Date = new Date()): string {
  const { jy, jm } = getCurrentJalaliDate(date);
  const mm = String(jm).padStart(2, '0');
  return toFaDigitsLocal(`${jy}/${mm}/`);
}

/** Returns current Jalali full date with Persian digits, e.g. "۱۴۰۵/۰۹/۱۲" */
export function getCurrentPersianDateString(date: Date = new Date()): string {
  const { jy, jm, jd } = getCurrentJalaliDate(date);
  const mm = String(jm).padStart(2, '0');
  const dd = String(jd).padStart(2, '0');
  return toFaDigitsLocal(`${jy}/${mm}/${dd}`);
}

export interface ExamQuestion {
  id: string;
  prompt: string;
  codeBlock: string;
  optionStyle: OptionStyle;
  optionLayout: OptionLayout;
  options: [string, string, string, string];
  score: string;
  blankLines: number;
  /** Attached images belonging to this specific question (max 200KB each) */
  images?: QuestionImage[];
  /** How multiple images are arranged: side-by-side row, vertical stack, or free drag canvas */
  imageLayout?: QuestionImageLayout;
  /** Optional text/phrases rendered below or beside the question's images */
  afterImagesText?: string;
  /** Placement of afterImagesText when imageLayout is vertical ('stack'): below or beside */
  afterImagesPosition?: AfterImagesPosition;
  /** Optional inline-editable tables embedded inside this question */
  tables?: QuestionTable[];
  /** Optional 2-column matching / connecting block (سوال وصل‌کردنی) */
  matching?: MatchingBlock | null;
  /** Structured answer key for this question (MCQ, fill-in-the-blank, or descriptive) */
  answer?: QuestionAnswer;
  /** Optional custom label for the Row (ردیف) column, e.g. "الف", "ب", "پ", "ت" */
  rowLabel?: string;
}
