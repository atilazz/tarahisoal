export interface AppChangelogEntry {
  version: string;
  date: string;
  titleFa: string;
  titleEn: string;
  itemsFa: string[];
  itemsEn: string[];
  tags: Array<'android' | 'web' | 'ci' | 'docx' | 'editor' | 'ui' | 'bank'>;
}

export const APP_CHANGELOG: AppChangelogEntry[] = [
  {
    version: '0.97.0',
    date: '1405/10/04',
    titleFa: 'پیش‌نمایش دقیق A4 از سرور، استودیو کامل فرمول (Σ)، رفع واقعی ۴۰۴ خروجی و تجمیع کامل گالری تصاویر',
    titleEn: 'Exact Server A4 Preview, Full Math/Chem Formula Studio (Σ), Real Export 404 Fix & Full Media Gallery',
    itemsFa: [
      'رفع خطای کلید سشن در پل خروجی api.php (tarrah_user_id) و افزودن احراز هویت مستقیم Bearer/?token= در auth.php',
      'پشتیبانی از پیش‌نمایش دقیق برگه A4 مستقیماً از سرور (همه صفحات، سربرگ رسمی، فرمول، جدول و تصاویر) با زوم دو انگشتی',
      'رفع باگ برش ارتفاع در پیش‌نمایش آفلاین A4 تا تمام ۱۳+ سؤال نمایش داده شوند',
      'تجمیع تصاویر آپلود شده و تصاویر داخل آزمون‌ها در /media (مطابق پنل وب) با استفاده از media.php?id= و نمایش بی‌نقص بندانگشتی',
      'بازسازی کامل پنجره فرمول (Σ) با ۶ دسته، جستجو، مبدل هوشمند Word/ChatGPT/Unicode/شیمی و پیش‌نمایش زنده',
      'حذف دکمه‌های «ذخیره JSON» از بخش سوالات و منوی آزمون در نسخه موبایل',
    ],
    itemsEn: [
      'Fixed session key bug in api.php export bridge (tarrah_user_id) and added Bearer/?token= auth in auth.php',
      'Added exact server-rendered A4 preview WebView (all pages, exact header, KaTeX, tables, images) with pinch-to-zoom',
      'Fixed native offline A4 clipping bug using unbounded wrapContentHeight',
      'Aggregated both user_uploads and embedded exam images in /media matching web library with media.php?id= URLs',
      'Rebuilt Math/Physics/Chemistry formula studio (Σ) with 6 categories, search, smart Unicode/Word/Chem converter',
      'Removed Save JSON actions from mobile questions and exam overflow menu',
    ],
    tags: ['android', 'web', 'editor', 'docx', 'ui'],
  },
  {
    version: '0.96.0',
    date: '1405/10/04',
    titleFa: 'استودیوهای جدول، فرمول و شکل/مدار + رفع ۴۰۴ خروجی و نمایش تصاویر در API',
    titleEn: 'Visual Table/Formula/Graph Studios + Export 404 & Media Auth API Fixes',
    itemsFa: [
      'رفع خطای ۴۰۴ روت خروجی /exams/:id/export/:fmt در api.php',
      'اتصال کامل روت‌های /media و /media/:id/file به جدول user_uploads با پشتیبانی Bearer Token در media.php',
      'به‌روزرسانی کامل اپ اندروید: زوم دو انگشتی A4، قالب دقیق کلاسیک و تایم‌لاین، انتخاب تکی سوالات در بانک عمومی و استودیوهای جدول/فرمول/مدار/سهمی',
      'محدود کردن تنظیمات آدرس سرور به مدیر کل و یکپارچه‌سازی نوار بالای صفحات',
    ],
    itemsEn: [
      'Fixed 404 route matching bug on /exams/:id/export/:fmt in api.php',
      'Wired /media and /media/:id/file endpoints to user_uploads with Bearer Token auth support in media.php',
      'Upgraded Android app with smooth A4 pinch-to-zoom, exact classic & timeline_modern headers, Public Bank question picker, and Visual Table/Formula/Shape/Graph studios',
      'Restricted Server URL settings to Super Admin with clean LTR card layout and seamless edge-to-edge top bar',
    ],
    tags: ['android', 'web', 'editor', 'ui', 'bank'],
  },
  {
    version: '0.95.0',
    date: '1405/10/04',
    titleFa: 'آیکون‌های رسمی جدید + طراحی الهام‌گرفته از WordPress + ذخیره کامل سربرگ در API',
    titleEn: 'New Launcher Icons + WordPress-Inspired Native UX + Full Header API Persistence',
    itemsFa: [
      'افزودن آیکون‌های رسمی مربعی، دایره‌ای و Adaptive Icon در اندروید و وب',
      'افزودن ذخیره کامل لوگو، تکرار سربرگ و کادر مصحح در روت PUT /exams/:id نسخه PHP API',
      'بازطراحی داشبورد و ویرایشگر سوال با استاندارد حرفه‌ای، سریع و مرتب شبیه اپ WordPress Android',
      'افزودن شبکه دسترسی سریع، فیلتر وضعیت آزمون‌ها، منوی عملیات سریع و نشانگر زنده ذخیره در ویرایشگر',
    ],
    itemsEn: [
      'Added official square, round, and adaptive launcher icons for Android and web favicon',
      'Persisted logo_data_url, header_repeat_mode, and grader_row_mode in PHP API PUT /exams/:id',
      'Refined Dashboard and Question Editor with WordPress Android-grade clarity and speed',
      'Added Quick Action grid, status filter chips, exam overflow menu, and live save status pill',
    ],
    tags: ['android', 'web', 'ui', 'editor'],
  },
  {
    version: '0.94.0',
    date: '1405/10/04',
    titleFa: 'ویرایشگر تمام‌صفحه، رندر جدول و تصاویر، زوم A4 و رفع حاشیه بالای صفحات',
    titleEn: 'Full-Screen Editor, Real Tables & Images, Zoomable A4 & Full-Bleed Edge-to-Edge',
    itemsFa: [
      'تمام‌صفحه شدن کامل برنامه و منوی کشویی (حذف حاشیه سفید بالای نوار وضعیت و دراور)',
      'نمایش فقط نقش کاربر در داشبورد، فارسی‌سازی اعداد و ترجمه پلن (رایگان، حرفه‌ای و...)',
      'منوهای کشویی رسمی پایه، نوبت و دوره، لیست آکاردئونی سوالات و ویرایشگر تمام‌صفحه',
      'رندر واقعی جداول و تصاویر و پیش‌نمایش استاندارد A4 با زوم دو‌انگشتی (Pinch-to-Zoom)',
    ],
    itemsEn: [
      'Full edge-to-edge layout across all screens, drawer, and login',
      'Dashboard role-only subtitle, Persian digits, and localized plan badges',
      'Official dropdowns, animated collapsible questions list, and full-screen Question Editor',
      'Real native table/image rendering and pinch-to-zoom A4 paper preview',
    ],
    tags: ['android', 'editor', 'ui'],
  },
  {
    version: '0.93.0',
    date: '1405/10/04',
    titleFa: 'بازسازی ۱۰۰٪ نیتیو Kotlin + Jetpack Compose (بدون WebView)',
    titleEn: '100% Pure Native Kotlin + Jetpack Compose Rebuild (Zero WebView)',
    itemsFa: [
      'حذف کامل WebView و پیاده‌سازی ۱۰۰٪ نیتیو تمام بخش‌های سایت با Kotlin و Jetpack Compose',
      'موتور رندر نیتیو فرمول‌های ریاضی LaTeX، ویرایشگر متنی با Undo/Redo و برشگر نیتیو تصویر (مربع، دایره شفاف، ۴:۳، ۱۶:۹)',
      'پیش‌نمایش زنده نیتیو برگه A4 با ۱۱ سربرگ رسمی، پاسخ‌نامه کلید و برگ پاسخ دانش‌آموز + خروجی واقعی از سرور',
      'صفحات نیتیو کتابخانه تصاویر، همکاران و اشتراک‌گذاری، مدیریت صفحه اصلی CMS (۶ تم، محتوا، فوتر) و پشتیبان‌گیری',
      'گسترش REST API v1 (در PHP و Node.js) برای پشتیبانی کامل از رسانه، اشتراک، CMS، پشتیبان و خروجی‌ها + کش آفلاین',
    ],
    itemsEn: [
      'Removed WebView completely and rebuilt every website screen in pure Kotlin + Jetpack Compose',
      'Added native LaTeX AST math renderer, RichTextEditor with Undo/Redo, and native Canvas image cropper',
      'Added live pure-native A4 preview (11 official headers, answer key, student sheet) and real server-side exports',
      'Added native Media Library, Colleagues, Landing CMS (6 themes, content, footer), and Backups screens',
      'Extended REST API v1 (PHP & Node.js) with media, shares, landing CMS, backups, and exports + offline cache',
    ],
    tags: ['android', 'editor', 'ui', 'web'],
  },
  {
    version: '0.92.0',
    date: '1405/10/03',
    titleFa: 'نسخه کامل اندروید (۱۰۰٪ امکانات وب) + انیمیشن‌های زنده + رفع بک و سوییچ',
    titleEn: 'Full Web Parity Android App + Lively Animations + Back & Switch Fixes',
    itemsFa: [
      'اجرای کامل ویرایشگر حرفه‌ای، فرمول‌ها، جدول‌ها، تصاویر/برشگر، ۱۱ سربرگ A4 و پنل مدیر کل داخل اپ اندروید',
      'افزودن منوی کشویی سایدبار با تمام ۱۲ بخش، نوار پایین انیمیشنی و مرکز خروجی (Word، Excel، PDF، JSON، HTML)',
      'افزودن انیمیشن‌های نرم و زنده در جابه‌جایی صفحات، کارت‌ها، دکمه‌ها، لودر و نوار پیشرفت وب و اندروید',
      'افزودن خروجی اکسل (CSV UTF-8 BOM) در بسته PHP و اندروید با ذخیره در پوشه tarahsaol',
      'اصلاح دکمه Back برای بازگشت به صفحه قبلی و خروج با دوبار بک همراه با هشدار',
      'اصلاح رنگ دکمه Switch در حالت روز برای نمایش کاملاً واضح در تم روشن',
    ],
    itemsEn: [
      'Full website editor, KaTeX math, tables, image cropper, 11 A4 headers, and Admin Console inside Android app',
      'Added animated Sidebar Drawer (all 12 sections), bouncy Bottom Bar, and Quick Export Center',
      'Added lively spring animations across cards, transitions, loader, buttons, and web pages',
      'Added UTF-8 BOM Excel CSV export in PHP package and Android app saving to tarahsaol/',
      'Fixed hierarchical Back navigation with double-back-to-exit warning Toast',
      'Fixed Switch contrast in Day (Light) mode across Theme and Settings',
    ],
    tags: ['android', 'web', 'ui', 'editor'],
  },
  {
    version: '0.91.0',
    date: '1405/10/03',
    titleFa: 'رفع خطای ۴۰۴ و ۴۰۵ در اتصال اپ اندروید به هاست PHP',
    titleEn: 'Fix 404/405 when connecting Android app to PHP host',
    itemsFa: [
      'اصلاح نرمال‌سازی آدرس api.php/v1/ در اپلیکیشن اندروید (حذف تکرار اشتباه /api/v1/)',
      'افزودن فایل .htaccess به بسته PHP برای پشتیبانی همزمان از /api/v1 و /api.php/v1 و عبور هدر Authorization',
      'اصلاح دکمه تست اتصال در صفحه ورود و تنظیمات اپ اندروید برای نمایش دقیق نتیجه',
    ],
    itemsEn: [
      'Fixed api.php/v1/ URL normalization in Android ApiConfig',
      'Added .htaccess rewrite rule in PHP package for /api/v1 and Authorization header forwarding',
      'Fixed Test Connection dialog race condition in Android app',
    ],
    tags: ['android', 'web'],
  },
  {
    version: '0.90.0',
    date: '1405/10/03',
    titleFa: 'فعال‌سازی بیلد اجباری امضاشده در گیت‌هاب اکشنز',
    titleEn: 'Strict Signed Release APK in GitHub Actions',
    itemsFa: [
      'حذف فالبک Debug و اجباری کردن ۴ سکرت امضای گیت‌هاب',
      'اعتبارسنجی کلید با keytool و بررسی امضای نهایی V1/V2/V3 با apksigner',
      'هماهنگی اسکریپت PowerShell با O=BLPSoftar و مسیر tarahsoal-secrets.txt',
    ],
    itemsEn: [
      'Removed Debug fallback; strictly requires all 4 signing secrets',
      'Added keytool validation and apksigner V1/V2/V3 verification',
      'Updated PowerShell helper to O=BLPSoftar and tarahsoal-secrets.txt',
    ],
    tags: ['android', 'ci'],
  },
  {
    version: '0.89.0',
    date: '1405/10/03',
    titleFa: 'نسخه کامل اندروید کاتلین + تم آموزشی + بیلد خودکار گیت‌هاب',
    titleEn: 'Complete Android Kotlin App + Education Theme + GitHub Actions',
    itemsFa: [
      'طراحی کامل اپلیکیشن اندروید با شناسه com.blpsoftar.tarahsoal بر اساس تم Education App UI',
      'پشتیبانی از سه فونت فارسی قابل انتخاب: وزیر، لاله‌زار و کارا',
      'حالت روز و شب (روشن/تاریک) و دو زبان فارسی (RTL) و انگلیسی (LTR)',
      'ذخیره‌سازی فایل‌های خروجی در پوشه Downloads/tarahsaol یا Documents/tarahsaol',
      'پنل کامل مدیر کل (آمار، مدیریت کاربران، آزمون‌ها و خروجی پشتیبان) در اندروید',
      'اتوماسیون گیت‌هاب اکشنز برای ساخت APK امضاشده با نام نسخه و اسکریپت ساخت Keystore',
      'افزودن بخش تاریخچه تغییرات (Changelog) در وب و اندروید',
    ],
    itemsEn: [
      'Full Android Kotlin Jetpack Compose app (com.blpsoftar.tarahsoal) with Education App UI theme',
      'Three selectable Persian fonts: Vazir, Lalezar, and Kara',
      'Day/Night theme switcher and bilingual Persian (RTL) / English (LTR) support',
      'Exports saved to Downloads/tarahsaol or Documents/tarahsaol',
      'Full Super Admin console inside the Android app',
      'GitHub Actions workflow for signed versioned APKs + PowerShell keystore helper',
      'In-app and web Changelog viewer',
    ],
    tags: ['android', 'web', 'ci'],
  },
  {
    version: '0.88.0',
    date: '1405/10/02',
    titleFa: 'رفع فاصله اضافه کنار متن‌های بولد در Word موبایل',
    titleEn: 'Fixed DOCX phantom spacing next to bold text in Office Mobile',
    itemsFa: [
      'حذف کاراکترهای مخفی LRM از داخل بخش‌های انگلیسی در خروجی DOCX',
      'اصلاح نشانه‌گذاری w:bCs برای متن‌های کاملاً لاتین',
    ],
    itemsEn: [
      'Removed stray U+200E LRM marks inside LTR DOCX runs',
      'Omitted w:bCs on pure Latin runs for clean Office Mobile rendering',
    ],
    tags: ['web', 'docx'],
  },
  {
    version: '0.87.0',
    date: '1405/10/01',
    titleFa: 'ویرایشگر دیداری WYSIWYG برای بلوک کد و متن انگلیسی',
    titleEn: 'WYSIWYG editor for code & English text blocks',
    itemsFa: [
      'تبدیل کادر ساده کد/متن انگلیسی به ویرایشگر دیداری با بولد و زیرخط واقعی',
      'محافظت از نام‌های دوآندرلاین پایتون مثل __init__ و __name__',
    ],
    itemsEn: [
      'Upgraded code_block editor to rich WYSIWYG with bold & underline',
      'Preserved Python dunder tokens like __init__ and __name__',
    ],
    tags: ['web', 'editor'],
  },
  {
    version: '0.86.0',
    date: '1405/09/30',
    titleFa: 'اصلاح رندر بولد و زیرخط داخل جدول‌ها و بلوک کد',
    titleEn: 'Fixed bold + underline rendering in tables and code blocks',
    itemsFa: [
      'رفع قرمز شدن ترکیب **__word__** داخل سلول‌های جدول',
      'افزودن دکمه B و U به نوار ابزار بلوک کد',
    ],
    itemsEn: [
      'Fixed **__word__** turning red inside table cells',
      'Added Bold and Underline buttons to the code block toolbar',
    ],
    tags: ['web', 'editor'],
  },
  {
    version: '0.85.0',
    date: '1405/09/29',
    titleFa: 'بازطراحی صفحه فایل‌ها و تصاویر با افکت هولوکارت',
    titleEn: 'Redesigned media library with HoloCard hover and usage filters',
    itemsFa: [
      'نمایش تعداد دفعات استفاده از هر تصویر و فیلتر تصاویر استفاده‌نشده',
      'افزودن لودر Lattice Loader هنگام بارگذاری تصاویر',
    ],
    itemsEn: [
      'Added image usage counter and unused filter',
      'Added Lattice Loader animation during image loading',
    ],
    tags: ['web', 'ui'],
  },
  {
    version: '0.84.0',
    date: '1405/09/28',
    titleFa: 'رفع خطاهای بانک سوال و حذف گزینه‌های خالی',
    titleEn: 'Fixed question bank persistence and empty options rendering',
    itemsFa: [
      'رفع مشکل عدم ذخیره سوالات افزوده‌شده از بانک سوال',
      'حذف رندر خودکار گزینه‌های خالی و ردیف سرستون خالی جدول',
    ],
    itemsEn: [
      'Fixed question bank add-to-exam persistence bug',
      'Hidden empty multiple-choice options and empty table header rows',
    ],
    tags: ['web', 'bank'],
  },
];
