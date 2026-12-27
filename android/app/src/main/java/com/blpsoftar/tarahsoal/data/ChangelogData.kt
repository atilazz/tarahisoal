package com.blpsoftar.tarahsoal.data

object ChangelogData {
    val entries: List<ChangelogEntry> = listOf(
        ChangelogEntry(
            version = "0.114.0",
            date = "۱۴۰۵/۱۰/۰۶",
            titleFa = "اشتراک خودکار روی تاپیک tarahsoal_all و خواندن لینک از payload فایربیس",
            titleEn = "Auto-subscribe to tarahsoal_all topic & FCM linkUrl handling",
            itemsFa = listOf(
                "اشتراک خودکار دستگاه روی تاپیک tarahsoal_all هنگام اجرای اپ و هنگام تولید توکن جدید",
                "ساخت کانال اعلان tarahsoal_announcements_v2 با اولویت بالا و درخواست مجوز POST_NOTIFICATIONS در اندروید ۱۳+",
                "خواندن مستقیم linkUrl از داده‌های FCM هنگام کلیک روی اعلان در حالت بسته یا پس‌زمینه"
            ),
            itemsEn = listOf(
                "Automatically subscribed devices to the tarahsoal_all topic on app launch and token refresh",
                "Ensured IMPORTANCE_HIGH channel tarahsoal_announcements_v2 and early POST_NOTIFICATIONS prompt on Android 13+",
                "Added direct handling for FCM data.linkUrl / url extras when tapping background notifications"
            )
        ),
        ChangelogEntry(
            version = "0.113.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "نمایش کارتی فشرده تاریخچه اعلان‌ها و تبدیل تاریخ‌ها به شمسی",
            titleEn = "Compact notification card grid & Shamsi (Jalali) dates",
            itemsFa = listOf(
                "تبدیل تاریخچه اعلان‌های پنل وب و PHP به کارت ویو فشرده و منظم در چند ستون با دکمه‌های هم‌تراز",
                "تبدیل تمام تاریخ‌های اعلان‌ها، پشتیبان‌ها و آزمون‌ها به تاریخ شمسی با ارقام فارسی در وب، PHP و اندروید"
            ),
            itemsEn = listOf(
                "Redesigned notification history as a compact multi-column card grid in React & PHP panels",
                "Converted notification, backup, and exam timestamps to Shamsi (Jalali) format with Persian digits across all platforms"
            )
        ),
        ChangelogEntry(
            version = "0.112.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "رفع مشکل لینک در ارسال مجدد اعلان و امکان باز کردن صفحات داخل اپلیکیشن",
            titleEn = "Fixed resend notification links & added in-app screen targets",
            itemsFa = listOf(
                "رفع باگ باز شدن اپ به‌جای سایت و پریدن لینک در ارسال مجدد نوتیفیکیشن با استفاده از buildTapIntent مشترک بین FCM و WorkManager",
                "باز شدن مستقیم لینک‌های https:// در مرورگر خارجی گوشی بدون بازگشت به اپلیکیشن",
                "پشتیبانی از باز کردن صفحات مشخص داخل اپ (داشبورد، اعلان‌ها، طراح سؤال، بانک عمومی، همکاران، اشتراک‌ها و تنظیمات) با لینک‌های app://"
            ),
            itemsEn = listOf(
                "Fixed resend notifications dropping their link and opening the app by unifying FCM and WorkManager tap intents",
                "Forced external https:// links to open cleanly in the phone browser via CATEGORY_BROWSABLE",
                "Added direct routing for in-app app:// notification targets (dashboard, notifications, builder, public bank, colleagues, plans, settings)"
            )
        ),
        ChangelogEntry(
            version = "0.111.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "جلوگیری از اعلان تکراری، رفع خطای همکاران، تم یاسی غنی‌تر و تاریخچه تمام‌عرض با نمودار",
            titleEn = "Notification deduplication, colleagues fix, richer lilac UI & full-width feed",
            itemsFa = listOf(
                "جلوگیری قطعی از نمایش تکراری نوتیفیکیشن بین Firebase FCM و WorkManager با کلید یکتای notificationId و تگ گروهی",
                "رفع کرش صفحه همکاران، بهبود کنتراست دکمه «پوسته»، تم یاسی غنی‌تر و تاریخچه تمام‌عرض شبیه نوتیفیکیشن گوشی با نمودار",
                "جداسازی فایل دائمی db.config.php از config.php برای آپدیت بی‌دردسر هاست"
            ),
            itemsEn = listOf(
                "Prevented duplicate notifications across FCM and WorkManager using persistent notificationId dedupe and collapse tags",
                "Fixed colleagues page crash, theme button contrast, richer lilac sidebar/login, and full-width phone-style notification history chart",
                "Separated persistent db.config.php from config.php for safe host updates"
            )
        ),
        ChangelogEntry(
            version = "0.110.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "بازطراحی ظاهر مدرن یاسی و زردآلویی وب و پنل + سازماندهی تاریخچه اعلان‌ها",
            titleEn = "Aurora Lilac & Dusk web redesign & organized notification history",
            itemsFa = listOf(
                "افزودن تم پیش‌فرض «یاسی و زردآلویی» و حالت شب هماهنگ «شبانه یاسی» با حفظ کامل ۷ تم قبلی در وب و پنل PHP",
                "بازطراحی کارت‌ها، منوها، جداول و نوار آمار بدون هیچ تغییری در خروجی‌های HTML، PDF و A4",
                "سازماندهی تاریخچه اعلان‌ها با جستجو، فیلتر کانال و مخاطب، جزئیات کامل، ارسال مجدد و حذف ایمن"
            ),
            itemsEn = listOf(
                "Added default Aurora Lilac theme and paired Aurora Dusk dark mode while keeping all 7 existing themes",
                "Refreshed cards, menus, tables, and KPI bars with zero changes to HTML, PDF, or A4 outputs",
                "Organized notification history with search, channel/role filters, details modal, resend, and safe delete"
            )
        ),
        ChangelogEntry(
            version = "0.109.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "پشتیبانی کامل Firebase FCM از طریق کلودفلر (دریافت اعلان حتی با اپ بسته)",
            titleEn = "Full Firebase FCM via Cloudflare Worker (Instant closed-app push)",
            itemsFa = listOf(
                "افزودن Firebase Cloud Messaging و سرویس TarahMessagingService با خواندن خودکار سکرت Google_Service در بیلد گیت‌هاب",
                "ثبت خودکار توکن FCM دستگاه در سرور و دریافت اعلان فوری روی کانال با اولویت بالا (صدا و لرزش) حتی وقتی برنامه بسته است",
                "ارسال دسته‌ای ۴۰تایی از طریق رله Cloudflare Worker بدون تماس مستقیم سرور ایران با گوگل و حفظ WorkManager به‌عنوان پشتیبان"
            ),
            itemsEn = listOf(
                "Integrated Firebase Cloud Messaging & TarahMessagingService with automatic Google_Service secret handling in GitHub Actions",
                "Auto-synced device FCM tokens and enabled high-priority push notifications (sound/vibration) even when the app is closed",
                "Relayed 40-token batches through Cloudflare Worker with no direct Google calls from the server and kept WorkManager fallback"
            )
        ),
        ChangelogEntry(
            version = "0.108.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "حذف Direct FCM، پیش‌فرض Cloudflare Worker + تلگرام و دریافت فوری اعلان روی گوشی",
            titleEn = "Removed Direct FCM, Cloudflare Worker + Telegram default & instant phone notifications",
            itemsFa = listOf(
                "حذف کامل مسیر مستقیم Google FCM و تمرکز روی Cloudflare Worker و ارسال تلگرام از طریق کلودفلر",
                "افزودن بررسی فوری اعلان هنگام بازگشت به برنامه (ON_RESUME) و هر ۳۰ ثانیه در حالت باز بودن اپلیکیشن بدون نیاز به Firebase",
                "افزودن اعلان با اولویت بالا (صدا و لرزش)، تفکیک اعلان‌های خوانده‌نشده در آیکون زنگوله و دکمه فعال‌سازی مجوز اعلان در گوشی"
            ),
            itemsEn = listOf(
                "Removed Direct Google FCM completely; standardized on Cloudflare Worker and Telegram via Worker",
                "Added instant ON_RESUME and 30s foreground notification polling without Firebase dependency",
                "Added high-priority heads-up alerts with sound/vibration, accurate unread bell badge, and notification permission prompt"
            )
        ),
        ChangelogEntry(
            version = "0.107.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "رفع خطای 500 و حالت آفلاین، ذخیره مطمئن سوال/سربرگ و تب نوتیفیکیشن در پنل PHP",
            titleEn = "HTTP 500 & offline mode fix, reliable question/header saves & PHP admin notifications tab",
            itemsFa = listOf(
                "رفع خطای بحرانی HTTP 500 در سرور api.php که باعث نمایش حالت آفلاین و شکست ذخیره سربرگ و ویرایش سوال می‌شد",
                "افزودن مسیر پشتیبان POST برای ویرایش سوال در هاست‌هایی که متد PUT را محدود می‌کنند",
                "تازه‌سازی فوری پیش‌نمایش برگه A4 هنگام تغییر قالب سربرگ و افزودن تب کامل «اپلیکیشن و نوتیفیکیشن» در پنل مدیر وب PHP"
            ),
            itemsEn = listOf(
                "Fixed fatal HTTP 500 syntax error in api.php causing offline fallback and failed header/question saves",
                "Added POST update fallback for question edits on hosts restricting PUT requests",
                "Ensured A4 preview refreshes immediately on header template change and added PHP admin notifications tab"
            )
        ),
        ChangelogEntry(
            version = "0.106.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "ارسال سه‌مسیره نوتیفیکیشن، تست زنده مسیرها، بات سرورلس تلگرام و گزارش تایید",
            titleEn = "3-channel push delivery, live connectivity probe, Telegram Serverless bot & delivery report",
            itemsFa = listOf(
                "افزودن تست زنده اتصال هر سه مسیر ارسال نوتیفیکیشن (مستقیم گوگل FCM، رله کلودفلر ورکر و بات سرورلس تلگرام) در پنل وب",
                "دسته‌بندی ۴۰تایی ارسال روی رله کلودفلر ورکر برای رعایت سقف ۵۰ درخواست در نسخه رایگان و جلوگیری از افت پیام",
                "افزودن حالت جایگزین خودکار (Auto-Fallback) با تایم‌اوت کوتاه ضد-هنگی و نمایش گزارش تایید لحظه‌ای به تفکیک هر کانال"
            ),
            itemsEn = listOf(
                "Added live connectivity probe across Direct FCM, Cloudflare Worker, and Telegram Serverless in the Web Admin Panel",
                "Added 40-token batching for Cloudflare Worker free-tier subrequest limits",
                "Added Auto-Fallback cascade with short non-blocking timeouts and per-channel confirmation reports"
            )
        ),
        ChangelogEntry(
            version = "0.105.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "رله کلودفلر ورکر (FCM و تلگرام)، نوتیفیکیشن پس‌زمینه مستقیم و رفع خطای بیلد",
            titleEn = "Cloudflare Worker relay (FCM/Telegram), direct background notifications & build fix",
            itemsFa = listOf(
                "رفع خطای کامپایل نسخه قبل روی برچسب‌های EduTagBadge در نوار بالای ویرایشگر آزمون",
                "افزودن سرویس پس‌زمینه مستقیم WorkManager و مجوز POST_NOTIFICATIONS برای دریافت اعلان‌ها مستقیم از سرور ایران در نوار بالای گوشی حتی بدون Firebase",
                "هماهنگی کامل با رله رایگان Cloudflare Worker برای ارسال FCM HTTP v1 و پیام همزمان به کانال تلگرام از سرورهای ایران"
            ),
            itemsEn = listOf(
                "Fixed Gradle compileReleaseKotlin error on EduTagBadge arguments in ExamEditorScreen top bar",
                "Added direct WorkManager background polling and POST_NOTIFICATIONS permission so announcements appear in Android status tray without Firebase",
                "Integrated Cloudflare Worker relay for FCM HTTP v1 and optional Telegram forwarding from Iranian servers"
            )
        ),
        ChangelogEntry(
            version = "0.104.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "ذخیره سربرگ و سینک A4، PDF سمت سرور، برچسب‌های پایه/دوره، رفرش، دراپ‌داون نوع سوال، امنیت API و نوتیفیکیشن",
            titleEn = "Header save & A4 sync, server-side PDF, top bar tags, refresh button, question dropdowns, API security & notifications",
            itemsFa = listOf(
                "رفع کامل ذخیره‌نشدن سربرگ در سرور و همگام‌نشدن تب A4 با اعتبارسنجی دقیق پاسخ، مسیر پشتیبان POST و باطل‌سازی کش پیش‌نمایش",
                "انتقال تولید فایل PDF آزمون، پاسخ‌نامه و برگ پاسخ به سرور و دانلود مستقیم در اپلیکیشن اندروید بدون معطلی",
                "جایگزینی متن «ذخیره‌شده روی سرور» در بالای ویرایشگر آزمون با برچسب‌های پایه، دوره و نوبت آزمون",
                "افزودن دکمه بازخوانی (Refresh) داخل نوار بالای ویرایشگر آزمون برای تازه‌سازی سوالات و سربرگ بدون خروج",
                "تبدیل انتخاب نوع سوال به منوی بازشو (تشریحی / چهارگزینه‌ای / درست و نادرست) با زیرمنوی برچسب‌های فارسی و انگلیسی",
                "پشتیبانی از امنیت اتصال اختصاصی اپ (شناسه اپ و امضای HMAC-SHA256 اختیاری)، پنجره دیالوگ به‌روزرسانی اجباری (HTTP 426) و صندوق نوتیفیکیشن‌ها در نوار بالا"
            ),
            itemsEn = listOf(
                "Fixed header save persistence and live A4 sync with strict response checks, POST fallback, and WebView cache busting",
                "Moved PDF generation for Exam, Answer Key, and Student Sheet to the server for instant direct download on Android",
                "Replaced Saved on server subtitle in Exam Editor top bar with compact Grade, Track, and Term tags",
                "Added in-editor Refresh button to reload questions, header, and A4 preview without leaving the screen",
                "Converted question type selector to dropdowns (Descriptive / MCQ / True-False) with Persian and English label style sub-dropdowns",
                "Added official app headers with optional HMAC-SHA256 signing, blocking Force Update dialog (HTTP 426), and top-bar Notifications inbox"
            )
        ),
        ChangelogEntry(
            version = "0.103.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "خروجی PDF مستقیم A4، ذخیره شناور و پیش‌نمایش زنده سربرگ، لودینگ مکعبی، لیزی لود و ۳ تم جدید",
            titleEn = "Direct A4 PDF export, floating header Save & live preview, Building Cube loader, infinite scroll & 3 new themes",
            itemsFa = listOf(
                "افزودن خروجی مستقیم PDF برای برگه آزمون، پاسخ‌نامه کلید و برگ پاسخ دانش‌آموز مستقیماً از برگه A4 سرور روی گوشی",
                "توقف ذخیره خودکار سربرگ هنگام تغییر قالب، افزودن نوار شناور «ذخیره سربرگ» و نمایش پیش‌نمایش زنده تغییرات ذخیره‌نشده در تب A4",
                "جایگزینی تمام لودینگ‌های اپ (برگه A4، آرشیو فایل‌ها، لیست‌ها و دیالوگ‌ها) با انیمیشن سه‌بعدی Building Cube و متن فارسی",
                "رفع کامل همپوشانی کیبورد با فیلد کد تایید، رمز عبور و ثبت‌نام با imePadding و اسکرول خودکار به فیلد فعال",
                "تبدیل داشبورد، آرشیو فایل‌ها، انتخابگر آرشیو تصویر و بانک سوالات به لیزی لود بی‌نهایت (۱۲تایی) بدون نیاز به دکمه صفحه قبل/بعد",
                "ادغام آزمون‌های شخصی کاربر با بانک سوالات سایت با نشانگر تکی (بانک سوالات سایت / شخصی)، انتخاب پایه با منوی بازشو تمام‌دید، انتخابگر جستجوپذیر جدیدترین-بالا برای ۱۰۰+ آزمون و دکمه «افزودن کل آزمون»",
                "افزودن سه تم رنگی جدید فقط در تنظیمات اندروید: تم طلایی (فیروزه‌ای و طلایی)، تم انرژی‌ک (قرمز پرانرژی) و تم شادی (EdTech)"
            ),
            itemsEn = listOf(
                "Added direct on-device PDF export for Exam, Answer Key, and Student Sheet generated from server A4 HTML",
                "Stopped header auto-save on template tap, added floating Save bar inside Header tab, and enabled live unsaved draft preview in A4 tab",
                "Replaced loading spinners app-wide with an isometric 3D Building Cube animation and contextual Persian labels",
                "Fixed soft keyboard overlapping OTP code, password, and registration inputs with imePadding and bring-into-view",
                "Converted Dashboard, Media Library, Archive Picker, and Question Bank to smooth infinite-scroll lazy loading",
                "Merged personal and site exams in Question Bank with a single source badge, full-width grade dropdown, searchable newest-first target exam picker for 100+ exams, and one-tap Add Whole Exam",
                "Added 3 Android-only color themes in Settings: Golden, Energetic, and Joy (EdTech palette)"
            )
        ),
        ChangelogEntry(
            version = "0.102.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "ویرایشگر دیداری بلوکی (عین سایت) در فارسی، انگلیسی و پاسخ + اصلاح بارم",
            titleEn = "Visual WYSIWYG block editor in Persian, English & answer + compact score column",
            itemsFa = listOf(
                "حذف نمایش کد خام جدول، وصل‌کردنی، تصویر و فرمول از داخل ادیتور و نمایش کارت دیداری قابل کلیک عین سایت",
                "امکان تایپ و افزودن متن، جدول، فرمول و وصل‌کردنی قبل، بین و بعد از هر بخش در فارسی و انگلیسی",
                "افزودن دکمه‌های آیکونی مرتب (بالا، پایین، ویرایش، حذف) روی همه بلوک‌ها بدون شکستن متن دکمه‌ها",
                "افزودن دکمه وصل‌کردنی به بخش انگلیسی و اصلاح اندازه ستون ردیف و بارم در پیش‌نمایش زنده A4",
                "اصلاح شفافیت و رنگ آیکون‌های نوار وضعیت بالای گوشی تا ساعت، آنتن و باتری در همه صفحات واضح دیده شوند"
            ),
            itemsEn = listOf(
                "Replaced raw inline markup with visual clickable cards for tables, matching, images, and formulas",
                "Guaranteed editable text lines before, between, and after every block in both Persian and English",
                "Added compact non-wrapping up/down, edit, and delete icon actions on every visual block",
                "Added matching button to English toolbar and tightened Row/Score column sizing in live A4 preview",
                "Fixed status bar translucency and adaptive icon contrast so clock and indicators stay visible on all screens"
            )
        ),
        ChangelogEntry(
            version = "0.101.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "درج جدول و وصل‌کردنی در محل نشانگر داخل متن، جابه‌جایی و دکمه خط بعد",
            titleEn = "Cursor-aware inline table & matching blocks, move controls & after-line button",
            itemsFa = listOf(
                "درج جدول معمولی و جدول وصل‌کردنی دقیقاً در محل نشانگر داخل متن سوال (بین دو خط)",
                "نمایش توکن [[MATCHING]] در محل دقیق داخل متن در پیش‌نمایش زنده تک‌سوال و برگه A4 بدون تکرار در پایین",
                "افزودن دکمه‌های بالا/پایین، خط بعد، ویرایش و حذف روی کارت هر جدول و جدول وصل‌کردنی",
                "افزودن دکمه انتقال به داخل متن برای آزمون‌های قدیمی که جدول وصل‌کردنی آن‌ها بیرون از متن است"
            ),
            itemsEn = listOf(
                "Inserted tables and matching blocks directly at the cursor position inside the question prompt",
                "Rendered inline [[MATCHING]] tokens in live single-question and A4 paper previews without bottom duplication",
                "Added move up/down, next-line cursor jump, edit, and delete controls on every table and matching card",
                "Added move-into-prompt button for legacy exams with external matching blocks"
            )
        ),
        ChangelogEntry(
            version = "0.100.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "جابجایی سوالات با کشیدن و رها کردن (ذخیره در سرور) و رفع خطای کامپایل",
            titleEn = "Drag-and-drop question reordering with server save & build fixes",
            itemsFa = listOf(
                "امکان گرفتن دستگیره کنار هر سوال و تغییر ترتیب با کشیدن و رها کردن (همراه با ویبره و جلوه بصری)",
                "ذخیره دائمی ترتیب جدید سوالات در سرور از طریق کشیدن/رها کردن و دکمه‌های بالا/پایین",
                "رفع خطای کامپایل کاتلین در پیش‌نمایش A4 و ویرایشگر متن سوال"
            ),
            itemsEn = listOf(
                "Added long-press drag-and-drop handle to reorder questions with haptic feedback",
                "Saved new question order persistently on the server for both drag-and-drop and arrow buttons",
                "Fixed Kotlin compile errors in A4PaperPreview and RichTextEditor"
            )
        ),
        ChangelogEntry(
            version = "0.99.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "آیکون دایره‌ای، آرشیو سایت، فونت واقعی، پیش‌نمایش زنده تک‌سوال A4 و وصل‌کردنی ویژوال",
            titleEn = "Circular icon, archive picker, real fonts, live single-question A4 preview & visual matching",
            itemsFa = listOf(
                "دایره‌ای کردن آیکون اصلی فایل نصبی (APK) و لانچر اندروید",
                "باز شدن آرشیو تصاویر سایت قبل از آپلود از گوشی همراه با جستجو و صفحه‌بندی ۱۰تایی",
                "اعمال واقعی فونت‌های فارسی و انگلیسی انتخابی در خروجی سرور و افزودن انتخابگر فونت در سربرگ موبایل",
                "اصلاح درج دقیق فرمول، تصویر و جدول در محل نشانگر داخل متن سوال",
                "افزودن پیش‌نمایش زنده برگه A4 برای تک‌سوال پایین ویرایشگر با زوم دوانگشتی بدون نیاز به ذخیره",
                "نمایش کارت ویژوال و قابل ویرایش جدول وصل‌کردنی در بخش سوال و کد/انگلیسی"
            ),
            itemsEn = listOf(
                "Set circular icon as primary Android installer/launcher icon",
                "Opened server image archive picker before device upload with search and 10/page pagination",
                "Applied selected Persian and English fonts in server exports and added mobile font selectors",
                "Fixed cursor-aware formula, image, and table insertion in main prompt",
                "Added live unsaved single-question A4 preview with two-finger pinch-to-zoom",
                "Added visual editable matching table cards in prompt and code/English sections"
            )
        ),
        ChangelogEntry(
            version = "0.98.0",
            date = "۱۴۰۵/۱۰/۰۵",
            titleFa = "رفع خطای HTTP 200 در خروجی و A4، درج تصویر در جدول، حذف همه تصاویر و ابزارک آیکونی",
            titleEn = "Fix HTTP 200 export/A4 bug, table cell images, full media delete & pagination, inline icon toolbars",
            itemsFa = listOf(
                "رفع قطعی خطای HTTP 200 در دریافت خروجی‌های سرور و پیش‌نمایش دقیق برگه A4",
                "افزودن درج تصویر مستقیم داخل سلول‌های جدول همراه با پیش‌نمایش بندانگشتی",
                "امکان حذف همه تصاویر کاربر از کتابخانه فایل‌ها و افزودن صفحه‌بندی ۱۰ تصویر در هر صفحه",
                "افزودن نوار ابزارک فشرده آیکونی (با تولتیپ متنی) در سوال، گزینه‌ها، متن انگلیسی/کد و پاسخ‌نامه",
                "محدودسازی خروجی‌های HTML و ورود/خروجی JSON صرفاً به مدیر کل"
            ),
            itemsEn = listOf(
                "Fixed HTTP 200 error discarding valid server export and A4 preview responses",
                "Added direct image insertion inside table cells with thumbnail previews",
                "Enabled deleting all user images (uploads and exam images) with 10-per-page pagination",
                "Added compact icon-only toolbars with tooltips to prompt, options, code block, and answer",
                "Restricted HTML exports and JSON import/export to super admin only"
            )
        ),
        ChangelogEntry(
            version = "0.97.0",
            date = "1405/10/04",
            titleFa = "پیش‌نمایش دقیق A4 از سرور، استودیو کامل فرمول (Σ)، رفع واقعی ۴۰۴ خروجی و گالری کامل تصاویر",
            titleEn = "Exact Server A4 Preview, Full Math/Chem Formula Studio, Export 404 Fix & Full Media Library",
            itemsFa = listOf(
                "رفع خطای کلید سشن در پل خروجی api.php و پشتیبانی مستقیم از Bearer Token در اسکریپت‌های خروجی سرور",
                "افزودن پیش‌نمایش دقیق A4 مستقیماً از سرور با زوم دو انگشتی و نمایش تمام صفحات و سربرگ واقعی",
                "رفع مشکل برش سوالات در پیش‌نمایش آفلاین A4 (نمایش کامل تمام ۱۳+ سوال)",
                "نمایش کامل تمام تصاویر (آپلودها + تصاویر داخل آزمون‌ها) با فیلتر و رفع خطای بارگذاری بندانگشتی",
                "بازسازی کامل پنجره فرمول (Σ) با ۶ دسته، جستجو، تبدیل هوشمند Word/ChatGPT/Unicode و پیش‌نمایش زنده",
                "حذف گزینه‌های «ذخیره JSON» از صفحه سوالات و منوی آزمون موبایل"
            ),
            itemsEn = listOf(
                "Fixed session key mismatch in api.php export bridge and added Bearer/?token= auth in auth.php",
                "Added exact server-rendered A4 HTML preview with native pinch-to-zoom and all pages",
                "Fixed native offline A4 preview clipping so every question renders completely",
                "Aggregated user uploads and embedded exam images in Media Library with reliable thumbnails",
                "Upgraded Math/Physics/Chemistry formula studio (Σ) with 6 categories, search, smart paste converter",
                "Removed Save JSON actions from mobile questions and exam cards"
            ),
            tags = listOf("android", "web", "editor", "docx", "ui")
        ),
        ChangelogEntry(
            version = "0.96.0",
            date = "1405/10/04",
            titleFa = "استودیوهای جدول، فرمول و رسم شکل/مدار + اصلاح زوم A4، خروجی ۴۰۴، گالری و بانک سوال",
            titleEn = "Visual Table, Formula & Shape/Graph Studios + Fixed A4 Pinch-Zoom, Export 404, Media & Question Picker",
            itemsFa = listOf(
                "رفع کامل تداخل اسکرول در برگه A4: زوم و زوم‌اوت روان با دو انگشت و جابجایی با یک انگشت",
                "بازسازی دقیق سربرگ کلاسیک مدارس و قالب تایم‌لاین مدرن مطابق نسخه وب",
                "رفع خطای ۴۰۴ خروجی‌ها در api.php و افزودن مسیرهای جایگزین خودکار در اپلیکیشن",
                "رفع نمایش فایل‌ها و تصاویر آپلود شده (اتصال به جدول user_uploads و احراز هویت Bearer Token)",
                "امکان مشاهده و انتخاب تکی سوالات در بانک سوالات عمومی و افزودن به هر آزمون دلخواه",
                "حذف نوار سفید بالای صفحات، محدود کردن تنظیمات سرور به مدیر کل با نمایش چپ‌چین و مرتب",
                "افزودن ویرایشگر بصری جدول (پشتیبانی کامل از [[TABLE]] داخل codeBlock و متن)، استودیو فرمول ریاضی و طراح شکل، مدار و نمودار سهمی"
            ),
            itemsEn = listOf(
                "Fixed two-finger pinch-to-zoom and single-finger pan on A4 paper preview",
                "Rebuilt classic Ministry of Education grid and timeline_modern layouts to match web exactly",
                "Fixed 404 export regex bug in api.php plus multi-route export fallbacks on Android",
                "Fixed media gallery loading by querying user_uploads and sending Bearer token auth for images",
                "Added individual question browser and multi-select import inside Public Question Bank",
                "Unified edge-to-edge top bar styling and restricted Server URL settings card strictly to Super Admin",
                "Added Visual Table Editor (including [[TABLE]] inside codeBlock), Math Formula Editor, and Shape/Circuit/Parabola Studio"
            ),
            tags = listOf("android", "web", "editor", "ui", "bank")
        ),
        ChangelogEntry(
            version = "0.95.0",
            date = "1405/10/04",
            titleFa = "آیکون‌های رسمی جدید + تجربه کاربری حرفه‌ای شبیه وردپرس + ذخیره کامل سربرگ",
            titleEn = "New Launcher Icons + WordPress-Inspired UX + Full Header Persistence",
            itemsFa = listOf(
                "افزودن آیکون‌های رسمی مربعی، دایره‌ای و Adaptive Icon مطابق لوگوی ارسالی و نمایش لوگو در ورود، منو و داشبورد",
                "بازطراحی داشبورد با سبک مرتب و حرفه‌ای WordPress Android: هدر هویتی، نوار آمار یکپارچه، دسترسی سریع، فیلتر وضعیت و منوی عملیات آزمون",
                "افزودن نشانگر زنده وضعیت همگام‌سازی/ذخیره سربرگ و نوار ابزار چسبان سریع داخل ویرایشگر تمام‌صفحه سوال",
                "به‌روزرسانی هم‌زمان نسخه وب و PHP API (پشتیبانی کامل از ذخیره logo_data_url، header_repeat_mode و grader_row_mode)"
            ),
            itemsEn = listOf(
                "Added official square, round, and adaptive launcher icons and in-app brand logos",
                "Upgraded Dashboard with WordPress Android-grade identity card, stats strip, quick actions, filters, and overflow menu",
                "Added live sync/save status indicator and sticky bottom quick-insert toolbar inside the Question Editor",
                "Synced web and PHP API to v0.95.0 with full persistence for logo_data_url, header_repeat_mode, and grader_row_mode"
            ),
            tags = listOf("android", "web", "ui", "editor")
        ),
        ChangelogEntry(
            version = "0.94.0",
            date = "1405/10/04",
            titleFa = "ویرایشگر تمام‌صفحه، رندر جدول و تصاویر، زوم A4 و رفع حاشیه بالای صفحات",
            titleEn = "Full-Screen Editor, Real Tables & Images, Zoomable A4 & Full-Bleed Edge-to-Edge",
            itemsFa = listOf(
                "تمام‌صفحه شدن کامل برنامه و منوی کشویی (حذف حاشیه سفید بالای نوار وضعیت و دراور)",
                "اصلاح زیرعنوان دبیر در داشبورد (نمایش فقط نقش: دبیر یا مدیر کل)، فارسی‌سازی تمام اعداد و ترجمه پلن (رایگان، حرفه‌ای و...)",
                "افزودن منوهای کشویی رسمی پایه تحصیلی، نوبت و دوره در ساخت آزمون و ویرایش سربرگ با پیش‌فرض کلاسیک مدارس",
                "تبدیل ویرایشگر سوال به صفحه کامل حرفه‌ای با نوار ابزار قالب‌بندی، پیش‌نمایش زنده، برشگر تصویر، جدول‌ساز و وصل‌کردنی",
                "نمایش آکاردئونی و جمع‌شده لیست سوالات با انیمیشن باز و بسته شدن نرم",
                "رندر کامل و واقعی جداول ساختاریافته (rows/cells) و خطی ([[TABLE ...]]) و تمام تصاویر (dataUrl، url و {{IMG:...}})",
                "اصلاح ذخیره سربرگ روی سرور و هم‌خوان‌سازی digitMode با مقادیر مجاز PHP API",
                "مقیاس‌بندی واقعی برگه A4 متناسب با صفحه گوشی همراه با زوم و پن دو‌انگشتی (Pinch-to-Zoom)"
            ),
            itemsEn = listOf(
                "Full edge-to-edge layout across all screens, drawer, and login with zero white status-bar gap",
                "Dashboard hero shows role only, Persian digits throughout, and localized plan badges",
                "Official Grade, Term, and Track dropdowns in exam creation and header editor defaulting to classic",
                "Full-screen Question Editor with formatting toolbar, live preview, image cropper, table & matching builders",
                "Animated collapsible accordion list for exam questions",
                "Native rendering of structured PHP tables (rows/cells), inline [[TABLE ...]], and images (dataUrl/url/{{IMG:...}})",
                "Fixed header saving on server and aligned digitMode values with PHP API",
                "Fit-to-width authentic A4 paper preview with smooth pinch-to-zoom and pan"
            ),
            tags = listOf("android", "editor", "ui")
        ),
        ChangelogEntry(
            version = "0.93.0",
            date = "1405/10/04",
            titleFa = "بازسازی ۱۰۰٪ نیتیو Kotlin + Jetpack Compose (بدون WebView)",
            titleEn = "100% Pure Native Kotlin + Jetpack Compose Rebuild (Zero WebView)",
            itemsFa = listOf(
                "حذف کامل WebView و پیاده‌سازی ۱۰۰٪ نیتیو تمام بخش‌های سایت با Kotlin و Jetpack Compose",
                "موتور رندر نیتیو فرمول‌های ریاضی LaTeX و نوار ابزار نمادها + ویرایشگر متنی با بولد، زیرخط، لیست، Undo/Redo و بلوک کد LTR",
                "برشگر نیتیو تصویر (مربع، دایره شفاف PNG، ۴:۳، ۱۶:۹ و بزرگ‌نمایی) با اتصال به کتابخانه تصاویر",
                "پیش‌نمایش زنده نیتیو برگه A4 با تمام ۱۱ قالب سربرگ رسمی، پاسخ‌نامه کلید و برگ پاسخ دانش‌آموز + خروجی واقعی از سرور",
                "صفحات نیتیو کتابخانه تصاویر، همکاران و اشتراک‌گذاری، مدیریت صفحه اصلی CMS (۶ تم، محتوا، فوتر) و پشتیبان‌گیری",
                "کش آفلاین JSON برای مشاهده آخرین آزمون‌ها، بانک سوال، تصاویر و تنظیمات در زمان قطع اینترنت"
            ),
            itemsEn = listOf(
                "Removed WebView completely and rebuilt every website screen in pure Kotlin + Jetpack Compose",
                "Native LaTeX math AST renderer, quick symbol toolbar, and RichTextEditor with Undo/Redo, bold/underline, lists, and LTR code",
                "Native Canvas image cropper (1:1, transparent Circle PNG, 4:3, 16:9, zoom/pan)",
                "Live pure-native A4 preview with all 11 official headers, answer key, student sheet, and real server-side exports",
                "Native Media Library, Colleagues & Sharing, Landing CMS (6 themes, content, footer), and Backups screens",
                "Local JSON offline caching for exams, question bank, media, shares, and settings"
            ),
            tags = listOf("android", "editor", "ui", "web")
        ),
        ChangelogEntry(
            version = "0.92.0",
            date = "1405/10/03",
            titleFa = "نسخه کامل اندروید (۱۰۰٪ امکانات وب) + انیمیشن‌های زنده + رفع بک و سوییچ",
            titleEn = "Full Web Parity Android App + Lively Animations + Back & Switch Fixes",
            itemsFa = listOf(
                "اجرای کامل ویرایشگر حرفه‌ای، فرمول‌ها، جدول‌ها، تصاویر/برشگر، ۱۱ سربرگ A4 و پنل مدیر کل داخل اپ اندروید",
                "افزودن منوی کشویی سایدبار با تمام ۱۲ بخش، نوار پایین انیمیشنی و مرکز خروجی (Word، Excel، PDF، JSON، HTML)",
                "افزودن انیمیشن‌های نرم و زنده در جابه‌جایی صفحات، کارت‌ها، دکمه‌ها، لودر و نوار پیشرفت وب و اندروید",
                "افزودن خروجی اکسل (CSV UTF-8 BOM) با ذخیره در پوشه tarahsaol",
                "اصلاح دکمه Back برای بازگشت به صفحه قبلی و خروج با دوبار بک همراه با هشدار",
                "اصلاح رنگ دکمه Switch در حالت روز برای نمایش کاملاً واضح"
            ),
            itemsEn = listOf(
                "Full website editor, KaTeX math, tables, image cropper, 11 A4 headers, and Admin Console",
                "Added animated Sidebar Drawer (all 12 sections), bouncy Bottom Bar, and Export Center",
                "Added lively spring animations across cards, transitions, loader, buttons, and web pages",
                "Added UTF-8 BOM Excel CSV export saving directly to tarahsaol/",
                "Fixed hierarchical Back navigation with double-back-to-exit warning Toast",
                "Fixed Switch contrast in Day (Light) mode"
            ),
            tags = listOf("android", "web", "ui", "editor")
        ),
        ChangelogEntry(
            version = "0.91.0",
            date = "1405/10/03",
            titleFa = "رفع خطای ۴۰۴ و ۴۰۵ در اتصال اپ اندروید به هاست PHP",
            titleEn = "Fix 404/405 when connecting Android app to PHP host",
            itemsFa = listOf(
                "اصلاح نرمال‌سازی آدرس api.php/v1/ در اپلیکیشن اندروید (حذف تکرار اشتباه /api/v1/)",
                "افزودن فایل .htaccess به بسته PHP برای پشتیبانی همزمان از /api/v1 و /api.php/v1 و عبور هدر Authorization",
                "اصلاح دکمه تست اتصال در صفحه ورود و تنظیمات اپ اندروید برای نمایش دقیق نتیجه"
            ),
            itemsEn = listOf(
                "Fixed api.php/v1/ URL normalization in Android ApiConfig",
                "Added .htaccess rewrite rule in PHP package for /api/v1 and Authorization header forwarding",
                "Fixed Test Connection dialog race condition in Android app"
            ),
            tags = listOf("android", "web")
        ),
        ChangelogEntry(
            version = "0.90.0",
            date = "1405/10/03",
            titleFa = "فعال‌سازی بیلد اجباری امضاشده در گیت‌هاب اکشنز",
            titleEn = "Strict Signed Release APK in GitHub Actions",
            itemsFa = listOf(
                "حذف فالبک Debug و اجباری کردن ۴ سکرت امضای گیت‌هاب",
                "اعتبارسنجی کلید با keytool و بررسی امضای نهایی با apksigner",
                "هماهنگی اسکریپت PowerShell با O=BLPSoftar و مسیر tarahsoal-secrets.txt"
            ),
            itemsEn = listOf(
                "Removed Debug fallback; strictly requires all 4 signing secrets",
                "Added keytool validation and apksigner V1/V2/V3 verification",
                "Updated PowerShell helper to O=BLPSoftar and tarahsoal-secrets.txt"
            ),
            tags = listOf("android", "ci")
        ),
        ChangelogEntry(
            version = "0.89.0",
            date = "1405/10/03",
            titleFa = "نسخه کامل اندروید کاتلین + تم آموزشی + بیلد خودکار گیت‌هاب",
            titleEn = "Complete Android Kotlin App + Education Theme + GitHub Actions",
            itemsFa = listOf(
                "طراحی کامل اپلیکیشن اندروید با شناسه com.blpsoftar.tarahsoal بر اساس تم Education App UI",
                "پشتیبانی از سه فونت فارسی قابل انتخاب: وزیر، لاله‌زار و کارا",
                "حالت روز و شب (روشن/تاریک) و دو زبان فارسی (RTL) و انگلیسی (LTR)",
                "ذخیره‌سازی فایل‌های خروجی در پوشه Downloads/tarahsaol یا Documents/tarahsaol",
                "پنل کامل مدیر کل (آمار، مدیریت کاربران، آزمون‌ها و خروجی پشتیبان) در اندروید",
                "اتوماسیون گیت‌هاب اکشنز برای ساخت APK امضاشده با نام نسخه و اسکریپت ساخت Keystore",
                "افزودن بخش تاریخچه تغییرات (Changelog) در وب و اندروید"
            ),
            itemsEn = listOf(
                "Full Android Kotlin Jetpack Compose app (com.blpsoftar.tarahsoal) with Education App UI theme",
                "Three selectable Persian fonts: Vazir, Lalezar, and Kara",
                "Day/Night theme switcher and bilingual Persian (RTL) / English (LTR) support",
                "Exports saved to Downloads/tarahsaol or Documents/tarahsaol",
                "Full Super Admin console inside the Android app",
                "GitHub Actions workflow for signed versioned APKs + PowerShell keystore helper",
                "In-app and web Changelog viewer"
            ),
            tags = listOf("android", "web", "ci")
        ),
        ChangelogEntry(
            version = "0.88.0",
            date = "1405/10/02",
            titleFa = "رفع فاصله اضافه کنار متن‌های بولد در Word موبایل",
            titleEn = "Fixed DOCX phantom spacing next to bold text in Office Mobile",
            itemsFa = listOf(
                "حذف کاراکترهای مخفی LRM از داخل بخش‌های انگلیسی در خروجی DOCX",
                "اصلاح نشانه‌گذاری w:bCs برای متن‌های کاملاً لاتین"
            ),
            itemsEn = listOf(
                "Removed stray U+200E LRM marks inside LTR DOCX runs",
                "Omitted w:bCs on pure Latin runs for clean Office Mobile rendering"
            ),
            tags = listOf("web", "docx")
        ),
        ChangelogEntry(
            version = "0.87.0",
            date = "1405/10/01",
            titleFa = "ویرایشگر دیداری WYSIWYG برای بلوک کد و متن انگلیسی",
            titleEn = "WYSIWYG editor for code & English text blocks",
            itemsFa = listOf(
                "تبدیل کادر ساده کد/متن انگلیسی به ویرایشگر دیداری با بولد و زیرخط واقعی",
                "محافظت از نام‌های دوآندرلاین پایتون مثل __init__ و __name__"
            ),
            itemsEn = listOf(
                "Upgraded code_block editor to rich WYSIWYG with bold & underline",
                "Preserved Python dunder tokens like __init__ and __name__"
            ),
            tags = listOf("web", "editor")
        ),
        ChangelogEntry(
            version = "0.86.0",
            date = "1405/09/30",
            titleFa = "اصلاح رندر بولد و زیرخط داخل جدول‌ها و بلوک کد",
            titleEn = "Fixed bold + underline rendering in tables and code blocks",
            itemsFa = listOf(
                "رفع قرمز شدن ترکیب **__word__** داخل سلول‌های جدول",
                "افزودن دکمه B و U به نوار ابزار بلوک کد"
            ),
            itemsEn = listOf(
                "Fixed **__word__** turning red inside table cells",
                "Added Bold and Underline buttons to the code block toolbar"
            ),
            tags = listOf("web", "editor")
        ),
        ChangelogEntry(
            version = "0.85.0",
            date = "1405/09/29",
            titleFa = "بازطراحی صفحه فایل‌ها و تصاویر با افکت هولوکارت",
            titleEn = "Redesigned media library with HoloCard hover and usage filters",
            itemsFa = listOf(
                "نمایش تعداد دفعات استفاده از هر تصویر و فیلتر تصاویر استفاده‌نشده",
                "افزودن لودر Lattice Loader هنگام بارگذاری تصاویر"
            ),
            itemsEn = listOf(
                "Added image usage counter and unused filter",
                "Added Lattice Loader animation during image loading"
            ),
            tags = listOf("web", "ui")
        ),
        ChangelogEntry(
            version = "0.84.0",
            date = "1405/09/28",
            titleFa = "رفع خطاهای بانک سوال و حذف گزینه‌های خالی",
            titleEn = "Fixed question bank persistence and empty options rendering",
            itemsFa = listOf(
                "رفع مشکل عدم ذخیره سوالات افزوده‌شده از بانک سوال",
                "حذف رندر خودکار گزینه‌های خالی و ردیف سرستون خالی جدول"
            ),
            itemsEn = listOf(
                "Fixed question bank add-to-exam persistence bug",
                "Hidden empty multiple-choice options and empty table header rows"
            ),
            tags = listOf("web", "bank")
        )
    )
}
