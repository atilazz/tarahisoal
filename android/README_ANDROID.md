# اپلیکیشن اندروید طراح سوال (Kotlin + Jetpack Compose)

- **نام بسته (Application ID)**: `com.blpsoftar.tarahsoal`
- **نسخه فعلی**: `v0.111.0` (`versionCode = 111`)
- **الهام طراحی**: تم مدرن **Education App UI** (رنگ اصلی `#517BFE`، مکمل `#334FBB`، هایلایت `#D753F8`، هشدار `#BF694E`)
- **حالت روز و شب**: قابل تغییر آنی در صفحه ورود و تنظیمات
- **زبان**: فارسی (`fa` راست‌به‌چپ پیش‌فرض) و انگلیسی (`en` چپ‌به‌راست)
- **فونت‌های قابل انتخاب**:
  - وزیر (`vazir_regular.ttf` / `vazir_bold.ttf`)
  - لاله‌زار (`lalezar_regular.ttf`)
  - کارا (`kara_regular.ttf` / `kara_bold.ttf` — به دلیل تجاری بودن SG Kara، فونت آزاد ساحل به عنوان جایگزین اولیه قرار داده شده؛ در صورت داشتن لایسنس فونت `SG Kara` کافیست این دو فایل را در مسیر `app/src/main/res/font/` جایگزین کنید)
- **پوشه ذخیره‌سازی خروجی‌ها**: `Downloads/tarahsaol/` یا `Documents/tarahsaol/` (قابل انتخاب در تنظیمات)

## ساخت APK امضاشده خودکار در GitHub Actions

1. در سیستم ویندوز خود اسکریپت `android/generate-keystore-secrets.ps1` را با PowerShell اجرا کنید.
2. فایل `pdfpro-secrets.txt` روی دسکتاپ شما ساخته می‌شود.
3. در مخزن گیت‌هاب به مسیر **Settings → Secrets and variables → Actions** بروید و این ۴ سکرت را اضافه کنید:
   - `ANDROID_KEYSTORE_BASE64`
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS` (`tarahsoal`)
   - `ANDROID_KEY_PASSWORD`
4. هر بار که پروژه با گیت‌هاب سینک شود (یا روی تگ `v0.111.0` پوش شود)، ورک‌فلو `.github/workflows/build-android.yml` به صورت خودکار فایل APK امضاشده با نام `tarahsoal-v0.111.0-release.apk` را می‌سازد و در بخش **Actions → Artifacts** (و برای تگ‌ها در **Releases**) قرار می‌دهد.
5. در صورت نبودن هر یک از ۴ سکرت یا نادرست بودن رمز/Alias، بیلد متوقف می‌شود تا فقط APK امضاشده و معتبر تولید شود.

## اتصال به سرور

از بخش **API** در صفحه ورود یا صفحه **تنظیمات** آدرس پایه سرور خود را وارد کنید:
- نسخه PHP: `https://your-domain.com/api.php/v1/`
- نسخه Node.js (شبیه‌ساز اندروید): `http://10.0.2.2:3000/api/v1/`
