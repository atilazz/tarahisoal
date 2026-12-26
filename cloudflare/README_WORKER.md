# راه‌اندازی رله رایگان Cloudflare Worker برای سرورهای داخل ایران

با این اسکریپت رایگان کلودفلر (۱۰۰٬۰۰۰ درخواست رایگان در روز)، سرور **داخل ایران** شما بدون برخورد به تحریم‌های Google یا Telegram می‌تواند:
1. اعلان‌های **Firebase FCM HTTP v1** را به اپلیکیشن اندروید (`com.blpsoftar.tarahsoal`) برساند.
2. به‌صورت اختیاری، همان اعلان را همزمان در **کانال/گروه تلگرام** نیز منتشر کند.

## مراحل نصب (حدود ۲ دقیقه)

1. وارد پنل رایگان [dash.cloudflare.com](https://dash.cloudflare.com) شوید و به بخش **Workers & Pages** → **Create** → **Create Worker** بروید.
2. نام ورکر را مثلاً `tarahsoal-push-relay` بگذارید و **Deploy** را بزنید.
3. روی **Edit code** کلیک کنید، کل محتوای فایل `fcm-worker.js` را جایگزین کد پیش‌فرض کرده و **Deploy** را بزنید.
4. در صفحه ورکر به **Settings → Variables and Secrets** بروید و مقادیر زیر را به‌عنوان **Secret** اضافه کنید:
   - `WORKER_RELAY_SECRET`: یک رمز تصادفی طولانی (همان رمزی که در پنل مدیر طراح سوال در فیلد «کلید مشترک ورکر» وارد می‌کنید).
   - *(برای Firebase FCM)* `FCM_SERVICE_ACCOUNT_JSON`: کل محتوای فایل JSON دریافت‌شده از Firebase Console → **Project settings → Service accounts → Generate new private key**.
   - *(اختیاری، برای تلگرام)* `TELEGRAM_BOT_TOKEN`: توکن ربات گرفته‌شده از `@BotFather`.
   - *(اختیاری، برای تلگرام)* `TELEGRAM_CHAT_ID`: آی‌دی عددی گروه/کانال یا `@channelname` (ربات را در کانال ادمین کنید).
5. آدرس نهایی ورکر (مثل `https://tarahsoal-push-relay.YOUR-NAME.workers.dev/send`) و همان کلید `WORKER_RELAY_SECRET` را در تب **«اپلیکیشن و نوتیفیکیشن»** پنل مدیر وب ذخیره کنید و روی **«تست اتصال ورکر»** کلیک کنید.

> نکته: حتی قبل از تنظیم Firebase یا تلگرام، خود اپلیکیشن اندروید از طریق سرویس پس‌زمینه `WorkManager` هر چند دقیقه اعلان‌های جدید را مستقیم از سرور ایران شما می‌خواند و در نوار اعلان بالای گوشی نمایش می‌دهد.
