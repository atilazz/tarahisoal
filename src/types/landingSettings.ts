export type LandingTemplateId =
  | 'deep-learning'
  | 'edtech'
  | 'healthtech'
  | 'corporate-radial'
  | 'voxel-isometric'
  | 'sketch-note';

export interface LandingFeatureItem {
  id: string;
  title: string;
  description: string;
  highlight: string;
}

export interface LandingStepItem {
  title: string;
  description: string;
}

export interface LandingTestimonialItem {
  name: string;
  role: string;
  school: string;
  quote: string;
}

export interface LandingFaqItem {
  question: string;
  answer: string;
}

export interface LandingPlanItem {
  id: string;
  name: string;
  price: string;
  period: string;
  description: string;
  features: string[];
  featured?: boolean;
}

export interface LandingSectionVisibility {
  interactiveLab: boolean;
  specializedTools: boolean;
  headerShowcase: boolean;
  features: boolean;
  steps: boolean;
  mobileApp: boolean;
  plans: boolean;
  testimonials: boolean;
  faqs: boolean;
  finalCta: boolean;
}

export interface LandingSiteSettings {
  activeTemplate: LandingTemplateId;
  allowVisitorThemeSwitch: boolean;
  brandName: string;
  brandTagline: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  canonicalUrl: string;
  stats: Array<{ value: string; label: string }>;
  features: LandingFeatureItem[];
  steps: LandingStepItem[];
  mobileSectionTitle: string;
  mobileSectionSubtitle: string;
  bazaarUrl: string;
  myketUrl: string;
  mobileComingSoon: boolean;
  plans: LandingPlanItem[];
  testimonials: LandingTestimonialItem[];
  faqs: LandingFaqItem[];
  finalCtaTitle: string;
  finalCtaSubtitle: string;
  finalCtaButton: string;
  footerPrivacyNote: string;
  supportContact: string;
  footerAboutText: string;
  footerPhone: string;
  footerEmail: string;
  footerAddress: string;
  footerHours: string;
  socialTelegram: string;
  socialInstagram: string;
  socialEitaa: string;
  socialBale: string;
  socialAparat: string;
  socialLinkedin: string;
  footerTrustTitle: string;
  footerTrustDesc: string;
  sectionsVisibility: LandingSectionVisibility;
}

export interface LandingTemplateMeta {
  id: LandingTemplateId;
  nameFa: string;
  nameEn: string;
  shortDesc: string;
  swatches: [string, string, string, string, string];
  canvasBg: string;
  accentColor: string;
  isDark: boolean;
  previewKicker: string;
  previewHeadline: string;
  previewWidgetLabel: string;
  previewCodeSample: string;
  previewSecondaryColor: string;
}

export const LANDING_TEMPLATES: LandingTemplateMeta[] = [
  {
    id: 'deep-learning',
    nameFa: 'تم هوش مصنوعی تیره (Deep Learning High-Tech)',
    nameEn: 'Estilo Deep Learning High-Tech',
    shortDesc: 'پالت ذغالی تیره (#1A1A1A) با تاکید سبز مهندسی (#76B900) و آبی الکتریکی (#00BFFF)، همراه با شبکه عصبی تعاملی در هیرو.',
    swatches: ['#1A1A1A', '#2A2A2A', '#76B900', '#00BFFF', '#6EFA5F'],
    canvasBg: '#1A1A1A',
    accentColor: '#76B900',
    isDark: true,
    previewKicker: 'Estilo Deep Learning High-Tech',
    previewHeadline: 'طراحی هوشمند آزمون با دقت مهندسی و موتور AI',
    previewWidgetLabel: 'شبکه عصبی تعاملی',
    previewCodeSample: 'EXAM-AI-20',
    previewSecondaryColor: '#00BFFF',
  },
  {
    id: 'edtech',
    nameFa: 'تم آموزشی پویا (EdTech Plataforma)',
    nameEn: 'EdTech Plataforma de Cursos',
    shortDesc: 'پالت پرانرژی نارنجی (#FF6B00)، بنفش (#7C3AED) و آبی (#2563EB) با نوار پیشرفت و کارت‌های تعاملی.',
    swatches: ['#FFFFFF', '#F8FAFC', '#FF6B00', '#7C3AED', '#2563EB'],
    canvasBg: '#F8FAFC',
    accentColor: '#FF6B00',
    isDark: false,
    previewKicker: 'EdTech · Gamified Exam Path',
    previewHeadline: 'سنجش پرانرژی، پیگیری بارم و صفحه‌آرایی مدرن',
    previewWidgetLabel: 'نوار پیشرفت برگه',
    previewCodeSample: 'AZM-A4-20',
    previewSecondaryColor: '#7C3AED',
  },
  {
    id: 'healthtech',
    nameFa: 'تم پاک و مطمئن (HealthTech Clinical)',
    nameEn: 'HealthTech Plataforma Clínica',
    shortDesc: 'فضای تنفس وسیع، سفید و سبز مطمئن (#0F766E و #10B981)، جداکننده‌های موج‌دار ارگانیک و کنتراست خوانا.',
    swatches: ['#FFFFFF', '#F0FDFA', '#0F766E', '#10B981', '#0EA5E9'],
    canvasBg: '#FFFFFF',
    accentColor: '#0F766E',
    isDark: false,
    previewKicker: 'HealthTech · Clean Precision',
    previewHeadline: 'برگه‌های استاندارد A4 با آرامش، نظم و خوانایی کامل',
    previewWidgetLabel: 'پیش‌نمایش پاک A4',
    previewCodeSample: 'STD-A4-01',
    previewSecondaryColor: '#10B981',
  },
  {
    id: 'corporate-radial',
    nameFa: 'تم سازمانی دایره‌ای (Corporate Radial)',
    nameEn: 'Corporate Radial Process',
    shortDesc: 'طراحی تخت سازمانی سفید و فیروزه‌ای (#008B8B و #48D1CC) با نمودار نیم‌دایره‌ای تعاملی فرآیند طراحی.',
    swatches: ['#FFFFFF', '#F2FAFA', '#008B8B', '#20B2AA', '#48D1CC'],
    canvasBg: '#FFFFFF',
    accentColor: '#008B8B',
    isDark: false,
    previewKicker: 'Corporate Radial · 4-Step Arc',
    previewHeadline: 'چرخه منظم طراحی، بانک سؤال، کلید و چاپ استاندارد',
    previewWidgetLabel: 'نمودار چرخه آزمون',
    previewCodeSample: 'RAD-PRO-4',
    previewSecondaryColor: '#20B2AA',
  },
  {
    id: 'voxel-isometric',
    nameFa: 'تم واکسل سه‌بعدی (Voxel Isometric)',
    nameEn: 'Voxel Gamified Isometric',
    shortDesc: 'سبک ایزومتریک مکعبی (#E8F0FE، #448AFF و #FF7043) با جزیره شناور سه‌بعدی و کارت‌های سایه‌دار بلوکی.',
    swatches: ['#E8F0FE', '#FFFFFF', '#448AFF', '#69F0AE', '#FF7043'],
    canvasBg: '#E8F0FE',
    accentColor: '#448AFF',
    isDark: false,
    previewKicker: 'Voxel 3D · Isometric Island',
    previewHeadline: 'تجربه‌ای مدرن و سه‌بعدی برای مدیریت بانک سؤالات',
    previewWidgetLabel: 'جزیره سه‌بعدی Voxel',
    previewCodeSample: 'VOX-3D-10',
    previewSecondaryColor: '#FF7043',
  },
  {
    id: 'sketch-note',
    nameFa: 'تم دفترچه دست‌کشیده (Sketch-Note)',
    nameEn: 'Hand-Drawn Sketch-Note',
    shortDesc: 'کاغذ خط‌دار دفترچه (#F4F1EA)، جوهر سرمه‌ای (#0E2A5C) و قرمز (#D12828)، هایلایتر زرد و چسب کاغذی.',
    swatches: ['#F4F1EA', '#FFFFA5', '#0E2A5C', '#D12828', '#333333'],
    canvasBg: '#F4F1EA',
    accentColor: '#D12828',
    isDark: false,
    previewKicker: 'Sketch-Note · Classroom Paper',
    previewHeadline: 'حس صمیمی دفترچه معلم با دقت صفحه‌آرایی دیجیتال',
    previewWidgetLabel: 'دفترچه دست‌نویس',
    previewCodeSample: 'NOTE-20',
    previewSecondaryColor: '#0E2A5C',
  },
];

export const DEFAULT_SECTION_VISIBILITY: LandingSectionVisibility = {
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

export const DEFAULT_LANDING_SETTINGS: LandingSiteSettings = {
  activeTemplate: 'deep-learning',
  allowVisitorThemeSwitch: true,
  brandName: 'طراح سوال',
  brandTagline: 'سامانه هوشمند طراحی برگه امتحان، بانک سوال و پاسخ‌نامه استاندارد',
  heroTitle: 'برگه امتحان استاندارد A4 را در چند دقیقه طراحی، صفحه‌آرایی و چاپ کنید',
  heroSubtitle:
    'از چهارگزینه‌ای، صحیح و غلط و وصل‌کردنی تا فرمول ریاضی، جدول بردردار و ورود مستقیم سؤالات از هوش مصنوعی (JSON) و PDF — با خروجی دقیق Word، PDF آماده چاپ، کلید سؤالات و پاسخ‌برگ کنکوری.',
  heroPrimaryCta: 'ورود به داشبورد',
  heroSecondaryCta: 'مشاهده امکانات سامانه',
  seoTitle: 'طراح سوال — طراحی هوشمند برگه امتحان استاندارد، بانک سوال و خروجی Word و PDF',
  seoDescription:
    'طراحی آنلاین برگه امتحانی مدارس و هنرستان‌ها با ۱۱ قالب سربرگ رسمی، ۵ نوع سؤال، فرمول‌نویس ریاضی، ورود JSON هوش مصنوعی، بانک سؤال، کلید و خروجی استاندارد Word و PDF.',
  seoKeywords:
    'طراح سوال, طراحی برگه امتحان, نمونه سوال امتحانی, سربرگ امتحان, خروجی ورد امتحان, بانک سوالات معلمان, پاسخ برگ تستی, نرم افزار طراحی سوال',
  canonicalUrl: '',
  stats: [
    { value: '۱۱ قالب', label: 'سربرگ رسمی، دبیرستانی و مدرن A4' },
    { value: '۵ نوع سؤال', label: 'تستی، صحیح و غلط، جای خالی، وصل‌کردنی، تشریحی' },
    { value: 'Word و PDF', label: 'خروجی دقیق بدون به‌هم‌ریختگی فونت فارسی' },
    { value: 'JSON + AI', label: 'پرامپت آماده هوش مصنوعی و ایمپورت فوری' },
  ],
  features: [
    {
      id: 'f-builder',
      title: 'ویرایشگر جامع ۵ نوع سؤال با فرمول، جدول و تصویر',
      description:
        'سؤالات چهارگزینه‌ای فارسی و انگلیسی، صحیح و غلط، جای خالی، وصل‌کردنی و تشریحی را با بارم‌بندی خودکار، خط پاسخ تنظیم‌پذیر، فرمول‌نویس ریاضی LaTeX/KaTeX، سازنده جدول بردردار و استودیو رسم نمودار و مدار طراحی کنید.',
      highlight: 'بارم‌بندی خودکار ۲۰ نمره‌ای و چیدمان هوشمند گزینه‌ها',
    },
    {
      id: 'f-headers',
      title: '۱۱ قالب سربرگ رسمی و تنظیم سه‌حالته چاپ',
      description:
        'قالب رسمی آموزش و پرورش، هنرستانی، لوگودار، کادر دوخطی، کارتی مدرن و دانشگاهی با تاریخ شمسی خودکار روز، کنترل تکرار سربرگ در صفحه اول، همه صفحات یا صفحات فرد، و انتخاب حالت مصحح دوتایی، تکی یا بدون امضا.',
      highlight: 'پشتیبانی کامل از فونت‌های B Mitra، B Nazanin و Vazirmatn',
    },
    {
      id: 'f-ai-json',
      title: 'ورود سریع سؤالات از هوش مصنوعی (JSON) و فایل PDF',
      description:
        'پرامپت استاندارد سامانه را با یک کلیک کپی کنید، به هوش مصنوعی بدهید و خروجی JSON را مستقیم در کادر پیست کنید تا تمام سؤالات، گزینه‌ها، بارم و کلید پاسخ به‌صورت خودکار وارد آزمون شوند.',
      highlight: 'پشتیبانی هم‌زمان از کپی-پیست، فایل JSON و استخراج از PDF',
    },
    {
      id: 'f-bank-export',
      title: 'بانک سؤالات تخصصی، کلید پاسخ و پاسخ‌برگ اپتیکال',
      description:
        'سؤالات را در بانک شخصی و عمومی ذخیره کنید، بسته سؤالات و تمپلیت آماده بسازید، با همکاران به اشتراک بگذارید و هم‌زمان خروجی Word (.docx / .doc)، PDF استاندارد A4، کلید سؤالات و پاسخ‌برگ تستی/تشریحی بگیرید.',
      highlight: 'انتخاب تصادفی سؤال از بانک و اشتراک‌گذاری امن بین دبیران',
    },
  ],
  steps: [
    {
      title: '۱. انتخاب سربرگ و مشخصات آزمون',
      description: 'قالب سربرگ، فونت فارسی و انگلیسی، تاریخ شمسی و حالت تکرار سربرگ را در چند ثانیه تنظیم کنید.',
    },
    {
      title: '۲. طراحی، انتخاب از بانک یا ورود با AI',
      description: 'سؤالات را دستی بنویسید، از بانک سؤالات انتخاب تصادفی کنید یا خروجی JSON هوش مصنوعی را پیست نمایید.',
    },
    {
      title: '۳. تنظیم کلید سؤالات و پاسخ‌برگ',
      description: 'کلید پاسخ تستی و تشریحی و پاسخ‌برگ تشریحی یا کنکوری اپتیکال به‌طور خودکار آماده می‌شود.',
    },
    {
      title: '۴. دریافت خروجی Word و PDF آماده چاپ',
      description: 'فایل استاندارد A4 را بدون به‌هم‌ریختگی جدول و فونت برای چاپ در مدرسه یا ارسال به دانش‌آموز دانلود کنید.',
    },
  ],
  mobileSectionTitle: 'اپلیکیشن اندروید طراح سوال — همیشه همراه شما',
  mobileSectionSubtitle:
    'آزمون‌ها و بانک سؤالات خود را روی گوشی اندروید مدیریت کنید، سؤالات جدید اضافه کنید و خروجی آماده چاپ را مستقیماً از کافه‌بازار یا مایکت دریافت نمایید.',
  bazaarUrl: 'https://cafebazaar.ir',
  myketUrl: 'https://myket.ir',
  mobileComingSoon: false,
  plans: [
    {
      id: 'free',
      name: 'معلم عادی (رایگان)',
      price: 'رایگان',
      period: 'همیشگی',
      description: 'شروع سریع برای طراحی برگه‌های کلاسی و آزمون‌های میان‌ترم.',
      features: [
        'طراحی نامحدود سؤالات ۵ گانه با فرمول و جدول',
        '۱۱ قالب سربرگ رسمی و مدرن A4',
        'ورود JSON با پرامپت آماده هوش مصنوعی',
        'خروجی استاندارد Word و PDF',
      ],
    },
    {
      id: 'pro',
      name: 'پلن حرفه‌ای دبیران',
      price: 'به‌زودی',
      period: 'ماهانه / سالانه',
      description: 'فضای ذخیره‌سازی بیشتر، بانک سؤال پیشرفته و امکانات همکاری تیمی.',
      featured: true,
      features: [
        'تمام امکانات نسخه رایگان بدون محدودیت',
        'دسترسی کامل به بانک سؤالات عمومی و تمپلیت‌های آماده',
        'اشتراک‌گذاری نامحدود آزمون با همکاران گروه آموزشی',
        'همگام‌سازی کامل با اپلیکیشن اندروید (کافه‌بازار و مایکت)',
      ],
    },
    {
      id: 'vip',
      name: 'پلن ویژه مدارس و هنرستان‌ها',
      price: 'به‌زودی',
      period: 'سال تحصیلی',
      description: 'مدیریت متمرکز دبیران یک مدرسه، لوگوی اختصاصی و آرشیو سازمانی.',
      features: [
        'پنل مدیریت دبیران و نظارت بر بانک سؤالات مدرسه',
        'سربرگ اختصاصی با لوگوی رسمی مدرسه و هنرستان',
        'فضای ابری اختصاصی برای تصاویر، نمودارها و فایل‌ها',
        'پشتیبانی اولویت‌دار و نصب اختصاصی روی سرور مدرسه',
      ],
    },
  ],
  testimonials: [
    {
      name: 'استاد محمدرضا کریمی',
      role: 'دبیر ریاضی متوسطه دوم',
      school: 'دبیرستان نمونه دولتی تهران',
      quote: 'قبلاً صفحه‌آرایی فرمول‌های ریاضی و جدول بارم در Word بیش از دو ساعت وقت می‌گرفت؛ الان در ۱۵ دقیقه خروجی تمیز A4 و کلید آماده می‌گیرم.',
    },
    {
      name: 'خانم زهرا احمدی',
      role: 'هنرآموز کامپیوتر و شبکه',
      school: 'هنرستان کاردانش کرج',
      quote: 'قابلیت درج قطعه کد چپ‌چین در کنار متن فارسی و ورود مستقیم سؤالات از JSON هوش مصنوعی کار طراحی آزمون‌های تئوری و عملی را کاملاً متحول کرده است.',
    },
    {
      name: 'مهندس سعید حسینی',
      role: 'معاون آموزشی',
      school: 'مجتمع آموزشی غیرانتفاعی اصفهان',
      quote: 'با اشتراک‌گذاری بانک سؤالات بین دبیران و یکدست شدن سربرگ با لوگوی مدرسه، همه برگه‌های امتحانی نوبت اول و دوم با یک استاندارد حرفه‌ای چاپ می‌شوند.',
    },
  ],
  faqs: [
    {
      question: 'آیا خروجی Word در نسخه‌های مختلف Microsoft Word به‌هم نمی‌ریزد؟',
      answer: 'خیر. خروجی .docx و .doc با ساختار استاندارد RTL، جداول دقیق میلی‌متری A4 و فونت‌های فارسی رسمی (مثل B Mitra و B Nazanin) تولید می‌شود و روی تمام نسخه‌های Word مرتب باز می‌شود.',
    },
    {
      question: 'چطور با هوش مصنوعی سؤال بسازم و وارد سامانه کنم؟',
      answer: 'در بخش «ورود JSON» یک پرامپت استاندارد آماده وجود دارد. آن را کپی کرده و به ChatGPT یا Gemini بدهید، سپس خروجی JSON را در همان پنجره پیست کنید تا تمام سؤالات، گزینه‌ها و کلید به‌صورت خودکار ثبت شوند.',
    },
    {
      question: 'آیا امکان ساخت کلید سؤالات و پاسخ‌برگ تستی (کنکوری) هم وجود دارد؟',
      answer: 'بله. هم‌زمان با طراحی سؤالات، کلید پاسخ تستی/تشریحی و همچنین پاسخ‌برگ تشریحی و پاسخ‌برگ اپتیکال تستی (مناسب آزمون‌های آزمایشی و کنکوری) با قابلیت چاپ A4 تولید می‌شود.',
    },
    {
      question: 'آیا اطلاعات آزمون‌ها و بانک سؤالات من خصوصی می‌ماند؟',
      answer: 'بله. هر دبیر فضای کاری و بانک سؤالات کاملاً اختصاصی خود را دارد و تنها آزمون‌هایی که خودش به اشتراک بگذارد برای همکاران قابل مشاهده است.',
    },
  ],
  finalCtaTitle: 'اولین برگه امتحان استاندارد خود را همین حالا بسازید',
  finalCtaSubtitle: 'بدون نیاز به تنظیمات پیچیده؛ وارد داشبورد شوید، قالب سربرگ را انتخاب کنید و در چند دقیقه خروجی آماده چاپ بگیرید.',
  finalCtaButton: 'ورود به داشبورد طراحی سوال',
  footerPrivacyNote: 'اطلاعات و بانک سؤالات هر دبیر به‌صورت اختصاصی و امن نگهداری می‌شود و بدون اجازه شما در اختیار دیگران قرار نمی‌گیرد.',
  supportContact: 'پشتیبانی سامانه طراح سوال',
  footerAboutText: 'سامانه جامع طراحی برگه امتحانی رسمی A4، بانک سؤال هوشمند، کلید پاسخ و خروجی استاندارد Word و PDF ویژه مدارس، هنرستان‌ها و دبیران.',
  footerPhone: '۰۲۱-۶۵۴۰۱۲۳۴',
  footerEmail: 'support@tarrahsoal.ir',
  footerAddress: 'تهران، بلوار کشاورز، مجتمع نوآوری فناوری‌های آموزشی، واحد ۱۲',
  footerHours: 'شنبه تا پنجشنبه، ساعت ۸:۰۰ تا ۱۸:۰۰',
  socialTelegram: '@tarrahsoal',
  socialInstagram: '@tarrahsoal',
  socialEitaa: '@tarrahsoal',
  socialBale: '@tarrahsoal',
  socialAparat: 'aparat.com/tarrahsoal',
  socialLinkedin: 'linkedin.com/company/tarrahsoal',
  footerTrustTitle: 'تضمین امنیت جلسه',
  footerTrustDesc: 'کنترل زمان سرور و رمزنگاری استاندارد',
  sectionsVisibility: DEFAULT_SECTION_VISIBILITY,
};

export function isValidLandingTemplateId(val: unknown): val is LandingTemplateId {
  return (
    val === 'deep-learning' ||
    val === 'edtech' ||
    val === 'healthtech' ||
    val === 'corporate-radial' ||
    val === 'voxel-isometric' ||
    val === 'sketch-note'
  );
}

export function normalizeLandingSettings(raw: unknown): LandingSiteSettings {
  const base = DEFAULT_LANDING_SETTINGS;
  if (!raw || typeof raw !== 'object') return { ...base };
  const obj = raw as Record<string, unknown>;

  const str = (key: keyof LandingSiteSettings, fallback: string): string => {
    const v = obj[key];
    return typeof v === 'string' && v.trim() !== '' ? v.trim() : fallback;
  };

  const strAllowEmpty = (key: keyof LandingSiteSettings, fallback: string): string => {
    const v = obj[key];
    return typeof v === 'string' ? v.trim() : fallback;
  };

  const features: LandingFeatureItem[] = Array.isArray(obj.features) && obj.features.length > 0
    ? obj.features
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .slice(0, 8)
        .map((item, idx) => ({
          id: typeof item.id === 'string' && item.id ? item.id : `f-${idx + 1}`,
          title: typeof item.title === 'string' && item.title.trim() ? item.title.trim() : (base.features[idx]?.title || 'قابلیت سامانه'),
          description: typeof item.description === 'string' ? item.description.trim() : (base.features[idx]?.description || ''),
          highlight: typeof item.highlight === 'string' ? item.highlight.trim() : (base.features[idx]?.highlight || ''),
        }))
    : base.features;

  const steps: LandingStepItem[] = Array.isArray(obj.steps) && obj.steps.length > 0
    ? obj.steps
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .slice(0, 6)
        .map((item, idx) => ({
          title: typeof item.title === 'string' && item.title.trim() ? item.title.trim() : (base.steps[idx]?.title || `گام ${idx + 1}`),
          description: typeof item.description === 'string' ? item.description.trim() : (base.steps[idx]?.description || ''),
        }))
    : base.steps;

  const stats = Array.isArray(obj.stats) && obj.stats.length > 0
    ? obj.stats
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .slice(0, 6)
        .map((item, idx) => ({
          value: typeof item.value === 'string' && item.value.trim() ? item.value.trim() : (base.stats[idx]?.value || ''),
          label: typeof item.label === 'string' ? item.label.trim() : (base.stats[idx]?.label || ''),
        }))
    : base.stats;

  const testimonials: LandingTestimonialItem[] = Array.isArray(obj.testimonials) && obj.testimonials.length > 0
    ? obj.testimonials
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .slice(0, 6)
        .map((item, idx) => ({
          name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : (base.testimonials[idx]?.name || 'دبیر'),
          role: typeof item.role === 'string' ? item.role.trim() : (base.testimonials[idx]?.role || ''),
          school: typeof item.school === 'string' ? item.school.trim() : (base.testimonials[idx]?.school || ''),
          quote: typeof item.quote === 'string' ? item.quote.trim() : (base.testimonials[idx]?.quote || ''),
        }))
    : base.testimonials;

  const faqs: LandingFaqItem[] = Array.isArray(obj.faqs) && obj.faqs.length > 0
    ? obj.faqs
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .slice(0, 10)
        .map((item, idx) => ({
          question: typeof item.question === 'string' && item.question.trim() ? item.question.trim() : (base.faqs[idx]?.question || ''),
          answer: typeof item.answer === 'string' ? item.answer.trim() : (base.faqs[idx]?.answer || ''),
        }))
    : base.faqs;

  const plans: LandingPlanItem[] = Array.isArray(obj.plans) && obj.plans.length > 0
    ? obj.plans
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .slice(0, 4)
        .map((item, idx) => ({
          id: typeof item.id === 'string' && item.id ? item.id : `plan-${idx + 1}`,
          name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : (base.plans[idx]?.name || 'پلن'),
          price: typeof item.price === 'string' ? item.price.trim() : (base.plans[idx]?.price || ''),
          period: typeof item.period === 'string' ? item.period.trim() : (base.plans[idx]?.period || ''),
          description: typeof item.description === 'string' ? item.description.trim() : (base.plans[idx]?.description || ''),
          features: Array.isArray(item.features)
            ? item.features.map((f) => String(f ?? '').trim()).filter(Boolean)
            : (base.plans[idx]?.features || []),
          featured: Boolean(item.featured),
        }))
    : base.plans;

  const rawVis =
    obj.sectionsVisibility && typeof obj.sectionsVisibility === 'object'
      ? (obj.sectionsVisibility as Record<string, unknown>)
      : {};
  const sectionsVisibility: LandingSectionVisibility = {
    interactiveLab: rawVis.interactiveLab === undefined ? true : Boolean(rawVis.interactiveLab),
    specializedTools: rawVis.specializedTools === undefined ? true : Boolean(rawVis.specializedTools),
    headerShowcase: rawVis.headerShowcase === undefined ? true : Boolean(rawVis.headerShowcase),
    features: rawVis.features === undefined ? true : Boolean(rawVis.features),
    steps: rawVis.steps === undefined ? true : Boolean(rawVis.steps),
    mobileApp: rawVis.mobileApp === undefined ? true : Boolean(rawVis.mobileApp),
    plans: rawVis.plans === undefined ? true : Boolean(rawVis.plans),
    testimonials: rawVis.testimonials === undefined ? true : Boolean(rawVis.testimonials),
    faqs: rawVis.faqs === undefined ? true : Boolean(rawVis.faqs),
    finalCta: rawVis.finalCta === undefined ? true : Boolean(rawVis.finalCta),
  };

  return {
    activeTemplate: isValidLandingTemplateId(obj.activeTemplate) ? obj.activeTemplate : base.activeTemplate,
    allowVisitorThemeSwitch:
      obj.allowVisitorThemeSwitch === undefined ? base.allowVisitorThemeSwitch : Boolean(obj.allowVisitorThemeSwitch),
    brandName: str('brandName', base.brandName),
    brandTagline: str('brandTagline', base.brandTagline),
    heroTitle: str('heroTitle', base.heroTitle),
    heroSubtitle: str('heroSubtitle', base.heroSubtitle),
    heroPrimaryCta: str('heroPrimaryCta', base.heroPrimaryCta),
    heroSecondaryCta: str('heroSecondaryCta', base.heroSecondaryCta),
    seoTitle: str('seoTitle', base.seoTitle),
    seoDescription: str('seoDescription', base.seoDescription),
    seoKeywords: strAllowEmpty('seoKeywords', base.seoKeywords),
    canonicalUrl: strAllowEmpty('canonicalUrl', base.canonicalUrl),
    stats,
    features,
    steps,
    mobileSectionTitle: str('mobileSectionTitle', base.mobileSectionTitle),
    mobileSectionSubtitle: str('mobileSectionSubtitle', base.mobileSectionSubtitle),
    bazaarUrl: strAllowEmpty('bazaarUrl', base.bazaarUrl),
    myketUrl: strAllowEmpty('myketUrl', base.myketUrl),
    mobileComingSoon: obj.mobileComingSoon === undefined ? base.mobileComingSoon : Boolean(obj.mobileComingSoon),
    plans,
    testimonials,
    faqs,
    finalCtaTitle: str('finalCtaTitle', base.finalCtaTitle),
    finalCtaSubtitle: str('finalCtaSubtitle', base.finalCtaSubtitle),
    finalCtaButton: str('finalCtaButton', base.finalCtaButton),
    footerPrivacyNote: str('footerPrivacyNote', base.footerPrivacyNote),
    supportContact: str('supportContact', base.supportContact),
    footerAboutText: str('footerAboutText', base.footerAboutText),
    footerPhone: strAllowEmpty('footerPhone', base.footerPhone),
    footerEmail: strAllowEmpty('footerEmail', base.footerEmail),
    footerAddress: strAllowEmpty('footerAddress', base.footerAddress),
    footerHours: strAllowEmpty('footerHours', base.footerHours),
    socialTelegram: strAllowEmpty('socialTelegram', base.socialTelegram),
    socialInstagram: strAllowEmpty('socialInstagram', base.socialInstagram),
    socialEitaa: strAllowEmpty('socialEitaa', base.socialEitaa),
    socialBale: strAllowEmpty('socialBale', base.socialBale),
    socialAparat: strAllowEmpty('socialAparat', base.socialAparat),
    socialLinkedin: strAllowEmpty('socialLinkedin', base.socialLinkedin),
    footerTrustTitle: str('footerTrustTitle', base.footerTrustTitle),
    footerTrustDesc: str('footerTrustDesc', base.footerTrustDesc),
    sectionsVisibility,
  };
}
