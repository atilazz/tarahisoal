import { APP_FAVICON_DATA_URI } from './faviconAsset';

/**
 * صفحه اصلی و لندینگ سئو-محور نسخه PHP (home.php)
 * شامل هر ۵ قالب اختصاصی (EdTech، HealthTech، Corporate Radial، Voxel Isometric، Sketch-Note)،
 * متاتگ‌های کامل سئو (OpenGraph، Twitter Card، Schema.org JSON-LD WebApplication + FAQPage)،
 * بخش دانلود اپلیکیشن اندروید (کافه‌بازار و مایکت) و اتصال کامل به تنظیمات مدیر کل.
 */
export const HOME_PHP = `<?php
require_once __DIR__ . '/config.php';
if (!function_exists('current_user') && is_file(__DIR__ . '/auth.php')) {
    require_once __DIR__ . '/auth.php';
}
if (!function_exists('jalali_digits_fa')) {
    function jalali_digits_fa($str) {
        return strtr((string)$str, ['0'=>'۰','1'=>'۱','2'=>'۲','3'=>'۳','4'=>'۴','5'=>'۵','6'=>'۶','7'=>'۷','8'=>'۸','9'=>'۹']);
    }
}

$currentUser = function_exists('current_user') ? current_user($pdo) : null;
$isLoggedIn = is_array($currentUser);
$isAdmin = $isLoggedIn && (($currentUser['role'] ?? '') === 'super_admin');
$inlineEditMode = $isAdmin && !empty($_GET['inline_edit']);

$cfg = function_exists('auth_get_landing_settings') ? auth_get_landing_settings($pdo) : [];
$validTemplates = ['deep-learning', 'edtech', 'healthtech', 'corporate-radial', 'voxel-isometric', 'sketch-note'];
$activeTpl = in_array((string)($cfg['activeTemplate'] ?? 'deep-learning'), $validTemplates, true)
    ? (string)$cfg['activeTemplate']
    : 'deep-learning';

// پیش‌نمایش قالب با ?tpl= فقط برای مدیر کل مجاز است
if ($isAdmin && isset($_GET['tpl']) && in_array((string)$_GET['tpl'], $validTemplates, true)) {
    $activeTpl = (string)$_GET['tpl'];
}

$visRaw = is_array($cfg['sectionsVisibility'] ?? null) ? $cfg['sectionsVisibility'] : [];
$vis = [
    'interactiveLab' => !array_key_exists('interactiveLab', $visRaw) || !empty($visRaw['interactiveLab']),
    'specializedTools' => !array_key_exists('specializedTools', $visRaw) || !empty($visRaw['specializedTools']),
    'headerShowcase' => !array_key_exists('headerShowcase', $visRaw) || !empty($visRaw['headerShowcase']),
    'features' => !array_key_exists('features', $visRaw) || !empty($visRaw['features']),
    'steps' => !array_key_exists('steps', $visRaw) || !empty($visRaw['steps']),
    'mobileApp' => !array_key_exists('mobileApp', $visRaw) || !empty($visRaw['mobileApp']),
    'plans' => !array_key_exists('plans', $visRaw) || !empty($visRaw['plans']),
    'testimonials' => !array_key_exists('testimonials', $visRaw) || !empty($visRaw['testimonials']),
    'faqs' => !array_key_exists('faqs', $visRaw) || !empty($visRaw['faqs']),
    'finalCta' => !array_key_exists('finalCta', $visRaw) || !empty($visRaw['finalCta']),
];

$dashboardUrl = $isLoggedIn ? 'panel.php?tab=dashboard' : 'login.php';
$adminEditUrl = 'panel.php?tab=landing_themes';
$siteTitle = trim((string)($cfg['seoTitle'] ?? 'طراح سوال | سامانه هوشمند طراحی برگه امتحان استاندارد و بانک سوال'));
$siteDesc = trim((string)($cfg['seoDescription'] ?? 'طراحی برگه امتحان استاندارد A4، خروجی Word و PDF، بانک سوالات عمومی و ورود هوشمند سوالات با JSON.'));
$siteKeywords = trim((string)($cfg['seoKeywords'] ?? 'طراح سوال, طراحی برگه امتحان, بانک سوالات, خروجی ورد امتحان, آزمون ساز'));
$brandName = trim((string)($cfg['brandName'] ?? 'طراح سوال'));
$brandTagline = trim((string)($cfg['brandTagline'] ?? 'سامانه هوشمند طراحی برگه امتحان استاندارد'));

$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$host = $_SERVER['HTTP_HOST'] ?? 'localhost';
$canonicalUrl = trim((string)($cfg['canonicalUrl'] ?? ''));
if ($canonicalUrl === '') {
    $canonicalUrl = $scheme . '://' . $host . '/';
}

$faqItems = is_array($cfg['faqs'] ?? null) ? $cfg['faqs'] : [];
$featureItems = is_array($cfg['features'] ?? null) ? $cfg['features'] : [];
$stepItems = is_array($cfg['steps'] ?? null) ? $cfg['steps'] : [];
$planItems = is_array($cfg['plans'] ?? null) ? $cfg['plans'] : [];
$testimonialItems = is_array($cfg['testimonials'] ?? null) ? $cfg['testimonials'] : [];
$statsItems = is_array($cfg['stats'] ?? null) ? $cfg['stats'] : [];

$jsonLdWebApp = [
    '@context' => 'https://schema.org',
    '@type' => 'WebApplication',
    'name' => $brandName,
    'applicationCategory' => 'EducationalApplication',
    'operatingSystem' => 'Web, Android',
    'inLanguage' => 'fa',
    'url' => $canonicalUrl,
    'description' => $siteDesc,
    'offers' => [
        '@type' => 'Offer',
        'price' => '0',
        'priceCurrency' => 'IRR',
    ],
];

$faqEntities = [];
foreach ($faqItems as $fq) {
    $qText = trim((string)($fq['q'] ?? ''));
    $aText = trim((string)($fq['a'] ?? ''));
    if ($qText !== '' && $aText !== '') {
        $faqEntities[] = [
            '@type' => 'Question',
            'name' => $qText,
            'acceptedAnswer' => [
                '@type' => 'Answer',
                'text' => $aText,
            ],
        ];
    }
}
$jsonLdFaq = [
    '@context' => 'https://schema.org',
    '@type' => 'FAQPage',
    'mainEntity' => $faqEntities,
];

$tplCatalog = [
    ['id' => 'deep-learning', 'name' => 'Deep Learning هوش مصنوعی تیره', 'swatch' => '#76B900', 'swatch2' => '#00BFFF'],
    ['id' => 'edtech', 'name' => 'EdTech یادگیری پویا', 'swatch' => '#FF6B00', 'swatch2' => '#7C3AED'],
    ['id' => 'healthtech', 'name' => 'HealthTech مینیمال آرام', 'swatch' => '#0F766E', 'swatch2' => '#10B981'],
    ['id' => 'corporate-radial', 'name' => 'Corporate Radial فرآیندی', 'swatch' => '#008B8B', 'swatch2' => '#48D1CC'],
    ['id' => 'voxel-isometric', 'name' => 'Voxel Isometric سه‌بعدی', 'swatch' => '#448AFF', 'swatch2' => '#69F0AE'],
    ['id' => 'sketch-note', 'name' => 'Sketch-Note دفتر دست‌نویس', 'swatch' => '#0E2A5C', 'swatch2' => '#D12828'],
];

$bazaarUrl = trim((string)($cfg['cafebazaarUrl'] ?? 'https://cafebazaar.ir'));
$myketUrl = trim((string)($cfg['myketUrl'] ?? 'https://myket.ir'));
if ($bazaarUrl === '') $bazaarUrl = '#android-app';
if ($myketUrl === '') $myketUrl = '#android-app';
?>
<!DOCTYPE html>
<html lang="fa" dir="rtl" data-tpl="<?= auth_e($activeTpl) ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><?= auth_e($siteTitle) ?></title>
  <meta name="description" content="<?= auth_e($siteDesc) ?>">
  <meta name="keywords" content="<?= auth_e($siteKeywords) ?>">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="<?= auth_e($canonicalUrl) ?>">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="fa_IR">
  <meta property="og:site_name" content="<?= auth_e($brandName) ?>">
  <meta property="og:title" content="<?= auth_e($siteTitle) ?>">
  <meta property="og:description" content="<?= auth_e($siteDesc) ?>">
  <meta property="og:url" content="<?= auth_e($canonicalUrl) ?>">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="<?= auth_e($siteTitle) ?>">
  <meta name="twitter:description" content="<?= auth_e($siteDesc) ?>">
  <link rel="icon" type="image/svg+xml" href="${APP_FAVICON_DATA_URI}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@300;400;500;600;700;800;900&family=Roboto+Mono:wght@400;600;700&family=Poppins:wght@600;700&family=Nunito:wght@600;700&family=Patrick+Hand&display=swap" rel="stylesheet">
  <script type="application/ld+json"><?= json_encode($jsonLdWebApp, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?></script>
  <?php if (!empty($faqEntities)): ?>
  <script type="application/ld+json"><?= json_encode($jsonLdFaq, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?></script>
  <?php endif; ?>
  <style>
    :root {
      --lp-bg: #F8FAFC;
      --lp-surface: #FFFFFF;
      --lp-surface-alt: #F1F5F9;
      --lp-text: #1E293B;
      --lp-muted: #475569;
      --lp-border: #E2E8F0;
      --lp-pri: #FF6B00;
      --lp-pri-hover: #E55E00;
      --lp-sec: #7C3AED;
      --lp-ter: #2563EB;
      --lp-accent: #FFC107;
      --lp-radius: 18px;
      --lp-btn-radius: 12px;
      --lp-shadow: 0 12px 30px rgba(15, 23, 42, 0.07);
      --lp-card-border: 1px solid var(--lp-border);
      --lp-font: 'Vazirmatn', 'Poppins', Tahoma, sans-serif;
    }

    html[data-tpl="deep-learning"] {
      --lp-bg: #1A1A1A;
      --lp-surface: #2A2A2A;
      --lp-surface-alt: #212121;
      --lp-text: #FFFFFF;
      --lp-muted: #BDBDBD;
      --lp-border: #4A4A4A;
      --lp-pri: #76B900;
      --lp-pri-hover: #649E00;
      --lp-sec: #00BFFF;
      --lp-ter: #6EFA5F;
      --lp-accent: #76B900;
      --lp-radius: 8px;
      --lp-btn-radius: 8px;
      --lp-shadow: 0 14px 36px rgba(0, 0, 0, 0.38);
      --lp-card-border: 1px solid #4A4A4A;
    }
    html[data-tpl="deep-learning"] .lp-header {
      background: rgba(26, 26, 26, 0.94);
      border-bottom-color: #4A4A4A;
    }
    html[data-tpl="deep-learning"] .tpl-bar {
      background: #222222;
      border-bottom-color: #4A4A4A;
    }
    html[data-tpl="deep-learning"] .lp-btn-pri {
      color: #1A1A1A;
    }
    html[data-tpl="deep-learning"] .lp-hero {
      background:
        radial-gradient(circle at 82% 18%, rgba(118, 185, 0, 0.14), transparent 48%),
        radial-gradient(circle at 18% 76%, rgba(0, 191, 255, 0.11), transparent 46%),
        #1A1A1A;
    }

    html[data-tpl="edtech"] {
      --lp-bg: #F8FAFC;
      --lp-surface: #FFFFFF;
      --lp-surface-alt: #FFF7ED;
      --lp-text: #1E293B;
      --lp-muted: #475569;
      --lp-border: #E2E8F0;
      --lp-pri: #FF6B00;
      --lp-pri-hover: #E05D00;
      --lp-sec: #7C3AED;
      --lp-ter: #2563EB;
      --lp-accent: #FFC107;
      --lp-radius: 22px;
      --lp-btn-radius: 12px;
      --lp-shadow: 0 14px 32px rgba(15, 23, 42, 0.07);
      --lp-card-border: 1px solid #E2E8F0;
    }

    html[data-tpl="healthtech"] {
      --lp-bg: #FFFFFF;
      --lp-surface: #FFFFFF;
      --lp-surface-alt: #F0FDF9;
      --lp-text: #132A2E;
      --lp-muted: #4B6368;
      --lp-border: #D9EFEA;
      --lp-pri: #0F766E;
      --lp-pri-hover: #115E59;
      --lp-sec: #10B981;
      --lp-ter: #0EA5E9;
      --lp-accent: #CCFBF1;
      --lp-radius: 24px;
      --lp-btn-radius: 16px;
      --lp-shadow: 0 10px 28px rgba(15, 118, 110, 0.07);
      --lp-card-border: 1px solid #D9EFEA;
    }

    html[data-tpl="corporate-radial"] {
      --lp-bg: #FFFFFF;
      --lp-surface: #FFFFFF;
      --lp-surface-alt: #F2FAFA;
      --lp-text: #333333;
      --lp-muted: #5C6B73;
      --lp-border: #D4EAEB;
      --lp-pri: #008B8B;
      --lp-pri-hover: #007070;
      --lp-sec: #20B2AA;
      --lp-ter: #48D1CC;
      --lp-accent: #E0F5F5;
      --lp-radius: 10px;
      --lp-btn-radius: 9999px;
      --lp-shadow: 0 2px 10px rgba(0, 139, 139, 0.06);
      --lp-card-border: 1px solid #D4EAEB;
    }

    html[data-tpl="voxel-isometric"] {
      --lp-bg: #E8F0FE;
      --lp-surface: #FFFFFF;
      --lp-surface-alt: #F5F9FF;
      --lp-text: #3E2723;
      --lp-muted: #5D4037;
      --lp-border: #5D4037;
      --lp-pri: #448AFF;
      --lp-pri-hover: #2979FF;
      --lp-sec: #66BB6A;
      --lp-ter: #FF7043;
      --lp-accent: #69F0AE;
      --lp-radius: 18px;
      --lp-btn-radius: 14px;
      --lp-shadow: 0 6px 0 #5D4037;
      --lp-card-border: 2px solid #5D4037;
    }

    html[data-tpl="sketch-note"] {
      --lp-bg: #F4F1EA;
      --lp-surface: #FCFBF7;
      --lp-surface-alt: #F7F3E8;
      --lp-text: #0E2A5C;
      --lp-muted: #333333;
      --lp-border: #0E2A5C;
      --lp-pri: #0E2A5C;
      --lp-pri-hover: #183E80;
      --lp-sec: #D12828;
      --lp-ter: #1E56A0;
      --lp-accent: #FFFFA5;
      --lp-radius: 14px 20px 16px 22px;
      --lp-btn-radius: 12px 16px 14px 12px;
      --lp-shadow: 4px 4px 0 rgba(14, 42, 92, 0.22);
      --lp-card-border: 2px solid #0E2A5C;
    }

    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      min-height: 100dvh;
      font-family: var(--lp-font);
      background-color: var(--lp-bg);
      color: var(--lp-text);
      line-height: 1.75;
      overflow-x: hidden;
    }

    html[data-tpl="sketch-note"] body {
      background-image: repeating-linear-gradient(
        to bottom,
        transparent 0px,
        transparent 31px,
        rgba(14, 42, 92, 0.08) 31px,
        rgba(14, 42, 92, 0.08) 32px
      );
    }

    a { color: inherit; text-decoration: none; }
    button { font-family: inherit; }
    .container { max-width: 1200px; margin: 0 auto; padding: 0 20px; }

    /* Top Bar (Strict 3-Zone Contract) */
    .lp-header {
      position: sticky;
      top: 0;
      z-index: 50;
      background: rgba(255, 255, 255, 0.94);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--lp-border);
    }
    html[data-tpl="sketch-note"] .lp-header {
      background: rgba(244, 241, 234, 0.96);
      border-bottom: 2px dashed rgba(14, 42, 92, 0.35);
    }
    .lp-header-in {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      height: 68px;
    }
    .lp-brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      font-weight: 900;
      font-size: 18px;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .lp-brand img { width: 36px; height: 36px; border-radius: 10px; flex-shrink: 0; }
    .lp-nav {
      display: flex;
      align-items: center;
      gap: 24px;
      font-size: 13.5px;
      font-weight: 600;
      color: var(--lp-muted);
    }
    .lp-nav a { transition: color 160ms ease; white-space: nowrap; }
    .lp-nav a:hover { color: var(--lp-pri); }
    .lp-header-cta {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }
    .lp-btn-pri {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 10px 20px;
      border-radius: var(--lp-btn-radius);
      background: var(--lp-pri);
      color: #FFFFFF;
      font-size: 13.5px;
      font-weight: 800;
      border: 2px solid transparent;
      cursor: pointer;
      white-space: nowrap;
      transition: transform 150ms ease, background 150ms ease, box-shadow 150ms ease;
    }
    .lp-btn-pri:hover { background: var(--lp-pri-hover); transform: translateY(-1px); }
    html[data-tpl="voxel-isometric"] .lp-btn-pri {
      border-color: #5D4037;
      box-shadow: 0 4px 0 #5D4037;
    }
    html[data-tpl="voxel-isometric"] .lp-btn-pri:hover {
      transform: translateY(-2px);
      box-shadow: 0 6px 0 #5D4037;
    }
    .lp-btn-sec {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 10px 18px;
      border-radius: var(--lp-btn-radius);
      background: var(--lp-surface);
      color: var(--lp-text);
      border: var(--lp-card-border);
      font-size: 13.5px;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
      transition: background 150ms ease, border-color 150ms ease;
    }
    .lp-btn-sec:hover { background: var(--lp-surface-alt); border-color: var(--lp-pri); }

    /* Below-Header Template Switcher Ribbon */
    .tpl-bar {
      background: var(--lp-surface);
      border-bottom: 1px solid var(--lp-border);
      padding: 10px 0;
    }
    .tpl-bar-in {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .tpl-bar-label {
      font-size: 12px;
      font-weight: 800;
      color: var(--lp-muted);
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .tpl-list {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .tpl-btn {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 6px 12px;
      border-radius: 10px;
      border: 1px solid var(--lp-border);
      background: var(--lp-surface);
      color: var(--lp-text);
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      transition: all 150ms ease;
    }
    .tpl-btn.is-active {
      border-color: var(--lp-pri);
      background: var(--lp-surface-alt);
      color: var(--lp-pri);
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
    }
    .tpl-dot {
      width: 11px;
      height: 11px;
      border-radius: 50%;
      display: inline-block;
      border: 1px solid rgba(15, 23, 42, 0.15);
    }

    /* Hero */
    .lp-hero { padding: 64px 0 56px; position: relative; }
    .hero-grid {
      display: grid;
      grid-template-columns: 1.05fr 0.95fr;
      gap: 44px;
      align-items: center;
    }
    .hero-kicker {
      display: inline-block;
      font-size: 12.5px;
      font-weight: 800;
      color: var(--lp-pri);
      margin-bottom: 14px;
      letter-spacing: -0.01em;
    }
    html[data-tpl="sketch-note"] .hero-kicker {
      background: #FFFFA5;
      color: #0E2A5C;
      padding: 2px 10px;
      border-radius: 4px;
    }
    .hero-h1 {
      margin: 0 0 18px;
      font-size: clamp(28px, 3.6vw, 44px);
      font-weight: 900;
      line-height: 1.35;
      color: var(--lp-text);
    }
    html[data-tpl="sketch-note"] .hero-h1 {
      text-decoration: underline;
      text-decoration-color: rgba(209, 40, 40, 0.45);
      text-underline-offset: 8px;
    }
    .hero-sub {
      margin: 0 0 28px;
      font-size: 15.5px;
      color: var(--lp-muted);
      line-height: 1.9;
      max-width: 560px;
    }
    .hero-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 30px;
    }
    .hero-stats {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    .stat-card {
      background: var(--lp-surface);
      border: var(--lp-card-border);
      border-radius: var(--lp-radius);
      padding: 14px 16px;
      box-shadow: var(--lp-shadow);
    }
    .stat-val {
      display: block;
      font-size: 20px;
      font-weight: 900;
      color: var(--lp-pri);
      line-height: 1.3;
    }
    .stat-lbl {
      display: block;
      font-size: 11.5px;
      color: var(--lp-muted);
      margin-top: 2px;
    }

    /* Template-Specific Hero Visual Wrappers */
    .hero-visual {
      background: var(--lp-surface);
      border: var(--lp-card-border);
      border-radius: var(--lp-radius);
      padding: 20px;
      box-shadow: var(--lp-shadow);
      position: relative;
    }
    html[data-tpl="sketch-note"] .hero-visual::before {
      content: "";
      position: absolute;
      top: -11px;
      left: 50%;
      transform: translateX(-50%) rotate(-2deg);
      width: 96px;
      height: 22px;
      background: rgba(255, 255, 165, 0.88);
      border: 1px solid rgba(14, 42, 92, 0.25);
    }
    .tpl-vis { display: none; }
    html[data-tpl="deep-learning"] .tpl-vis[data-vis="deep-learning"],
    html[data-tpl="edtech"] .tpl-vis[data-vis="edtech"],
    html[data-tpl="healthtech"] .tpl-vis[data-vis="healthtech"],
    html[data-tpl="corporate-radial"] .tpl-vis[data-vis="corporate-radial"],
    html[data-tpl="voxel-isometric"] .tpl-vis[data-vis="voxel-isometric"],
    html[data-tpl="sketch-note"] .tpl-vis[data-vis="sketch-note"] {
      display: block;
    }
    .wave-div { display: none; width: 100%; line-height: 0; }
    html[data-tpl="healthtech"] .wave-div { display: block; }

    /* Interactive Playground & Neural Network */
    .nn-stage {
      background: #242424;
      border: 1px solid #4A4A4A;
      border-radius: 8px;
      padding: 18px;
      color: #FFFFFF;
    }
    .nn-node { cursor: pointer; transition: transform 150ms ease, filter 150ms ease; }
    .nn-node:hover { filter: drop-shadow(0 0 8px rgba(118, 185, 0, 0.75)); }
    .nn-readout {
      margin-top: 12px;
      padding: 10px 12px;
      background: #1A1A1A;
      border: 1px solid #4A4A4A;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 12px;
      flex-wrap: wrap;
    }
    .lab-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
    .lab-tab-btn {
      padding: 9px 15px;
      border-radius: var(--lp-btn-radius);
      border: 1px solid var(--lp-border);
      background: var(--lp-surface);
      color: var(--lp-text);
      font-size: 12.5px;
      font-weight: 800;
      cursor: pointer;
      transition: all 150ms ease;
    }
    .lab-tab-btn.is-active {
      background: var(--lp-pri);
      border-color: var(--lp-pri);
      color: #FFFFFF;
    }
    html[data-tpl="deep-learning"] .lab-tab-btn.is-active { color: #1A1A1A; }
    .lab-panel {
      display: none;
      background: var(--lp-surface);
      border: var(--lp-card-border);
      border-radius: var(--lp-radius);
      padding: 24px;
      box-shadow: var(--lp-shadow);
    }
    .lab-panel.is-active { display: grid; grid-template-columns: 1fr 1.15fr; gap: 22px; align-items: start; }
    .lab-chip-group { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
    .lab-chip {
      padding: 6px 11px;
      border-radius: 8px;
      border: 1px solid var(--lp-border);
      background: var(--lp-surface-alt);
      color: var(--lp-text);
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
    }
    .lab-chip.is-on { background: var(--lp-pri); border-color: var(--lp-pri); color: #FFFFFF; }
    html[data-tpl="deep-learning"] .lab-chip.is-on { color: #1A1A1A; }
    .mini-a4 {
      background: #FFFFFF;
      color: #1E293B;
      border: 1.5px solid #CBD5E1;
      border-radius: 8px;
      padding: 16px;
      font-size: 12px;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12);
    }
    .mini-a4-hdr { border: 1.5px solid #334155; padding: 10px; border-radius: 4px; margin-bottom: 12px; }
    .mini-a4-hdr.style-modern { border: 2px solid #0F766E; background: #F0FDFA; border-radius: 10px; }
    .mini-a4-hdr.style-tech { border: 2px solid #1E293B; background: #F8FAFC; }
    .lab-input, .lab-textarea {
      width: 100%;
      padding: 9px 12px;
      border-radius: 8px;
      border: 1px solid var(--lp-border);
      background: var(--lp-bg);
      color: var(--lp-text);
      font-family: inherit;
      font-size: 12.5px;
    }
    .lab-bank-item {
      padding: 12px;
      border-radius: 10px;
      border: 1px solid var(--lp-border);
      background: var(--lp-surface-alt);
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
    }
    .inline-edit-el {
      outline: 2px dashed #10B981;
      outline-offset: 4px;
      border-radius: 6px;
      cursor: text;
    }
    .inline-save-bar {
      position: fixed;
      bottom: 18px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 99;
      background: #0F172A;
      color: #FFFFFF;
      border: 1px solid #10B981;
      border-radius: 14px;
      padding: 10px 16px;
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      box-shadow: 0 16px 38px rgba(0, 0, 0, 0.35);
      font-size: 12.5px;
    }
    @media (max-width: 900px) {
      .lab-panel.is-active { grid-template-columns: 1fr; }
    }

    /* Sections */
    .lp-sec { padding: 64px 0; }
    .lp-sec-alt { background: var(--lp-surface-alt); border-top: 1px solid var(--lp-border); border-bottom: 1px solid var(--lp-border); }
    .sec-head { max-width: 680px; margin-bottom: 40px; }
    .sec-head h2 {
      margin: 0 0 10px;
      font-size: clamp(22px, 2.7vw, 32px);
      font-weight: 900;
      line-height: 1.4;
    }
    .sec-head p { margin: 0; font-size: 14.5px; color: var(--lp-muted); }

    /* Zig-Zag Alternating Feature Rows (Zero 3-equal-column AI slop) */
    .feat-rows { display: flex; flex-direction: column; gap: 28px; }
    .feat-row {
      display: grid;
      grid-template-columns: 1.15fr 0.85fr;
      gap: 28px;
      align-items: center;
      background: var(--lp-surface);
      border: var(--lp-card-border);
      border-radius: var(--lp-radius);
      padding: 28px;
      box-shadow: var(--lp-shadow);
    }
    .feat-row.is-rev { grid-template-columns: 0.85fr 1.15fr; }
    .feat-row.is-rev .feat-copy { order: 2; }
    .feat-row.is-rev .feat-art { order: 1; }
    .feat-tag {
      display: inline-block;
      font-size: 12px;
      font-weight: 800;
      color: var(--lp-sec);
      margin-bottom: 8px;
    }
    html[data-tpl="sketch-note"] .feat-tag {
      background: #FFFFA5;
      color: #0E2A5C;
      padding: 1px 8px;
    }
    .feat-copy h3 { margin: 0 0 10px; font-size: 20px; font-weight: 800; line-height: 1.45; }
    .feat-copy p { margin: 0; font-size: 14px; color: var(--lp-muted); line-height: 1.9; }
    .feat-art {
      background: var(--lp-surface-alt);
      border: 1px solid var(--lp-border);
      border-radius: 14px;
      padding: 18px;
      min-height: 170px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    /* Asymmetric 2-Column Process Trail / Interactive Radial */
    .steps-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px;
    }
    .step-card {
      background: var(--lp-surface);
      border: var(--lp-card-border);
      border-radius: var(--lp-radius);
      padding: 22px;
      box-shadow: var(--lp-shadow);
      display: flex;
      gap: 16px;
      align-items: flex-start;
    }
    .step-num {
      width: 40px;
      height: 40px;
      border-radius: 12px;
      background: var(--lp-pri);
      color: #FFFFFF;
      font-weight: 900;
      font-size: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .step-card h3 { margin: 0 0 6px; font-size: 16px; font-weight: 800; }
    .step-card p { margin: 0; font-size: 13.5px; color: var(--lp-muted); line-height: 1.8; }

    /* Android App Download Section (Cafe Bazaar & Myket) */
    .android-box {
      background: var(--lp-surface);
      border: var(--lp-card-border);
      border-radius: var(--lp-radius);
      padding: 36px;
      box-shadow: var(--lp-shadow);
      display: grid;
      grid-template-columns: 1.2fr 0.8fr;
      gap: 32px;
      align-items: center;
    }
    .store-btns {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      margin-top: 22px;
    }
    .store-btn {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      padding: 12px 20px;
      border-radius: 14px;
      color: #FFFFFF;
      font-weight: 800;
      min-width: 205px;
      transition: transform 150ms ease, opacity 150ms ease;
    }
    .store-btn:hover { transform: translateY(-2px); opacity: 0.95; }
    .store-bazaar { background: #1B9E4B; }
    .store-myket { background: #1D70B8; }
    .store-btn small { display: block; font-size: 11px; font-weight: 500; opacity: 0.92; line-height: 1.3; }
    .store-btn strong { display: block; font-size: 15px; line-height: 1.35; }

    /* Plans & Testimonials (Asymmetric 12-col split) */
    .plans-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 20px;
    }
    .plan-card {
      background: var(--lp-surface);
      border: var(--lp-card-border);
      border-radius: var(--lp-radius);
      padding: 26px 22px;
      box-shadow: var(--lp-shadow);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 18px;
    }
    .plan-card.is-hl {
      border: 2px solid var(--lp-pri);
      transform: translateY(-4px);
    }
    .plan-name { font-size: 17px; font-weight: 900; margin: 0 0 6px; }
    .plan-price { font-size: 24px; font-weight: 900; color: var(--lp-pri); margin: 0 0 14px; }
    .plan-ul { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px; font-size: 13px; color: var(--lp-muted); }
    .plan-ul li { display: flex; align-items: center; gap: 8px; }
    .plan-check { color: var(--lp-sec); font-weight: 900; }

    .testi-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
    .testi-card {
      background: var(--lp-surface);
      border: var(--lp-card-border);
      border-radius: var(--lp-radius);
      padding: 24px;
      box-shadow: var(--lp-shadow);
    }
    .testi-q { margin: 0 0 14px; font-size: 14px; line-height: 1.9; color: var(--lp-text); }
    .testi-who { font-size: 12.5px; color: var(--lp-muted); font-weight: 700; }

    /* FAQ Accordion */
    .faq-list { display: flex; flex-direction: column; gap: 12px; max-width: 860px; }
    .faq-item {
      background: var(--lp-surface);
      border: var(--lp-card-border);
      border-radius: 14px;
      overflow: hidden;
    }
    .faq-item summary {
      padding: 16px 20px;
      font-size: 14.5px;
      font-weight: 800;
      cursor: pointer;
      list-style: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .faq-item summary::-webkit-details-marker { display: none; }
    .faq-body {
      padding: 0 20px 18px;
      font-size: 13.5px;
      color: var(--lp-muted);
      line-height: 1.9;
      border-top: 1px solid var(--lp-border);
      padding-top: 12px;
    }

    /* Specialized Tools 2x2 Bento + Header Showcase + Rich 5-Column Footer */
    .stools-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
    .stools-card {
      background: var(--lp-surface);
      border: var(--lp-card-border);
      border-radius: var(--lp-radius);
      padding: 22px;
      box-shadow: var(--lp-shadow);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 18px;
    }
    .stools-qtypes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .stools-qbtn {
      padding: 11px 14px;
      border-radius: 10px;
      border: 1px solid var(--lp-border);
      background: var(--lp-surface-alt);
      color: var(--lp-text);
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 800;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .stools-qbtn.is-on { border-color: #EF4444; background: rgba(239, 68, 68, 0.14); }
    .stools-bank-row {
      width: 100%;
      padding: 11px 14px;
      border-radius: 10px;
      border: 1px solid var(--lp-border);
      background: var(--lp-surface-alt);
      color: var(--lp-text);
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 800;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .stools-bank-row.is-on { border-color: #EF4444; background: rgba(239, 68, 68, 0.12); }
    .stools-bubble {
      width: 22px;
      height: 22px;
      border-radius: 999px;
      border: 2px solid var(--lp-border);
      background: transparent;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
    }
    .stools-bubble.is-on { border-color: #EA580C; background: rgba(234, 88, 12, 0.18); }
    .stools-bubble.is-on::after { content: ""; width: 9px; height: 9px; border-radius: 999px; background: #EA580C; }
    .hdr-show-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
    .hdr-show-card {
      background: var(--lp-surface);
      border: var(--lp-card-border);
      border-radius: var(--lp-radius);
      padding: 16px;
      box-shadow: var(--lp-shadow);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 14px;
    }
    .hdr-mini-sheet {
      background: #FFFFFF;
      color: #0F172A;
      border-radius: 8px;
      padding: 12px;
      font-size: 10.5px;
      line-height: 1.65;
    }

    /* Rich 5-Column Footer */
    .lp-footer {
      background: #111317;
      border-top: 1px solid #27272C;
      padding: 52px 0 28px;
      font-size: 13px;
      color: #A1A1AA;
    }
    .lp-footer-grid {
      display: grid;
      grid-template-columns: 1.7fr 1fr 1fr 1fr 1fr;
      gap: 28px;
      align-items: start;
    }
    .lp-footer h4 { margin: 0 0 12px; color: #FFFFFF; font-size: 14px; font-weight: 800; }
    .lp-footer ul { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 9px; font-size: 12.5px; }
    .lp-footer ul a { color: #CBD5E1; transition: color 150ms ease; }
    .lp-footer ul a:hover { color: #FFFFFF; }
    .lp-social-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 12px; }
    .lp-social-icon {
      position: relative;
      width: 40px;
      height: 40px;
      border-radius: 12px;
      border: 1px solid #2C2F38;
      background: #191B20;
      color: #CBD5E1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: transform 180ms ease, background-color 180ms ease, border-color 180ms ease, color 180ms ease, box-shadow 180ms ease;
    }
    .lp-social-icon svg { width: 18px; height: 18px; display: block; }
    .lp-social-icon::after {
      content: attr(data-tooltip);
      position: absolute;
      bottom: calc(100% + 8px);
      left: 50%;
      transform: translateX(-50%) translateY(4px);
      background: #090A0D;
      color: #FFFFFF;
      border: 1px solid #334155;
      padding: 4px 9px;
      border-radius: 8px;
      font-size: 10.5px;
      font-weight: 700;
      white-space: nowrap;
      opacity: 0;
      pointer-events: none;
      transition: opacity 150ms ease, transform 150ms ease;
      box-shadow: 0 8px 20px rgba(0,0,0,0.4);
    }
    .lp-social-icon:hover { transform: translateY(-4px) scale(1.05); }
    .lp-social-icon:hover::after { opacity: 1; transform: translateX(-50%) translateY(0); }
    .lp-soc-tg:hover { background: rgba(34,158,217,0.16); border-color: #229ED9; color: #229ED9; box-shadow: 0 8px 20px -4px rgba(34,158,217,0.45); }
    .lp-soc-ig:hover { background: rgba(225,48,108,0.16); border-color: #E1306C; color: #E1306C; box-shadow: 0 8px 20px -4px rgba(225,48,108,0.45); }
    .lp-soc-ei:hover { background: rgba(249,115,22,0.16); border-color: #F97316; color: #F97316; box-shadow: 0 8px 20px -4px rgba(249,115,22,0.45); }
    .lp-soc-bl:hover { background: rgba(16,185,129,0.16); border-color: #10B981; color: #10B981; box-shadow: 0 8px 20px -4px rgba(16,185,129,0.45); }
    .lp-soc-ap:hover { background: rgba(236,72,153,0.16); border-color: #EC4899; color: #EC4899; box-shadow: 0 8px 20px -4px rgba(236,72,153,0.45); }
    .lp-soc-li:hover { background: rgba(10,102,194,0.16); border-color: #0A66C2; color: #0A66C2; box-shadow: 0 8px 20px -4px rgba(10,102,194,0.45); }
    .lp-trust-box {
      border: 1px solid #2C2F38;
      background: #191B20;
      border-radius: 16px;
      padding: 18px 14px;
      text-align: center;
    }
    .lp-footer-bottom {
      margin-top: 34px;
      padding-top: 18px;
      border-top: 1px solid #27272C;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      flex-wrap: wrap;
      font-size: 12px;
    }

    @media (max-width: 960px) {
      .hero-grid, .feat-row, .feat-row.is-rev, .android-box, .plans-grid, .steps-grid, .testi-grid, .stools-grid, .hdr-show-grid, .lp-footer-grid {
        grid-template-columns: 1fr;
      }
      .feat-row.is-rev .feat-copy, .feat-row.is-rev .feat-art { order: initial; }
      .lp-nav { display: none; }
      .plan-card.is-hl { transform: none; }
    }
  </style>
</head>
<body>
  <header class="lp-header">
    <div class="container lp-header-in">
      <a href="home.php" class="lp-brand">
        <img src="favicon.svg" alt="<?= auth_e($brandName) ?>">
        <span><?= auth_e($brandName) ?></span>
      </a>
      <nav class="lp-nav" aria-label="ناوبری صفحه اصلی">
        <?php if ($vis['interactiveLab']): ?><a href="#interactive-lab">آزمایشگاه زنده</a><?php endif; ?>
        <?php if ($vis['features']): ?><a href="#features">امکانات سامانه</a><?php endif; ?>
        <?php if ($vis['steps']): ?><a href="#how-it-works">نحوه کارکرد</a><?php endif; ?>
        <?php if ($vis['mobileApp']): ?><a href="#android-app">نسخه اندروید</a><?php endif; ?>
        <?php if ($vis['plans']): ?><a href="#plans">پلن‌ها</a><?php endif; ?>
        <?php if ($vis['faqs']): ?><a href="#faq">پرسش‌های متداول</a><?php endif; ?>
      </nav>
      <div class="lp-header-cta">
        <?php if ($isAdmin): ?>
          <a href="<?= auth_e($adminEditUrl) ?>" class="lp-btn-sec">مدیریت قالب و محتوا</a>
        <?php endif; ?>
        <a href="<?= auth_e($dashboardUrl) ?>" class="lp-btn-pri">
          <span><?= $isLoggedIn ? 'ورود به داشبورد' : auth_e((string)($cfg['heroPrimaryCta'] ?? 'ورود به داشبورد')) ?></span>
        </a>
      </div>
    </div>
  </header>

  <main>
    <!-- HERO -->
    <section class="lp-hero">
      <div class="container hero-grid">
        <div>
          <span class="hero-kicker"><?= auth_e((string)($cfg['heroKicker'] ?? $brandTagline)) ?></span>
          <h1 class="hero-h1 <?= $inlineEditMode ? 'inline-edit-el' : '' ?>" <?= $inlineEditMode ? 'contenteditable="true" data-inline-field="heroTitle"' : '' ?>><?= auth_e((string)($cfg['heroTitle'] ?? 'طراحی برگه امتحان استاندارد، در چند دقیقه بدون دردسر صفحه‌آرایی')) ?></h1>
          <p class="hero-sub <?= $inlineEditMode ? 'inline-edit-el' : '' ?>" <?= $inlineEditMode ? 'contenteditable="true" data-inline-field="heroSubtitle"' : '' ?>><?= auth_e((string)($cfg['heroSubtitle'] ?? $siteDesc)) ?></p>
          <div class="hero-actions">
            <a href="<?= auth_e($dashboardUrl) ?>" class="lp-btn-pri"><?= auth_e((string)($cfg['heroPrimaryCta'] ?? 'ورود به داشبورد')) ?></a>
            <a href="#interactive-lab" class="lp-btn-sec"><?= auth_e((string)($cfg['heroSecondaryCta'] ?? 'آزمایش زنده امکانات')) ?></a>
          </div>
          <?php if (!empty($statsItems)): ?>
          <div class="hero-stats">
            <?php foreach (array_slice($statsItems, 0, 3) as $st): ?>
              <div class="stat-card">
                <span class="stat-val"><?= auth_e((string)($st['value'] ?? '')) ?></span>
                <span class="stat-lbl"><?= auth_e((string)($st['label'] ?? '')) ?></span>
              </div>
            <?php endforeach; ?>
          </div>
          <?php endif; ?>
        </div>

        <div class="hero-visual" aria-label="پیش‌نمایش تصویری سامانه طراح سوال">
          <!-- 0. Deep Learning High-Tech Interactive Neural Network Visual -->
          <div class="tpl-vis" data-vis="deep-learning">
            <div class="nn-stage">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;font-size:11.5px;color:#BDBDBD;">
                <span style="font-family:'Roboto Mono',monospace;color:#76B900;font-weight:700;">EXAM_ENGINE // NEURAL PIPELINE</span>
                <span style="font-family:'Roboto Mono',monospace;color:#00BFFF;">A4 · 600DPI · AI-JSON</span>
              </div>
              <svg viewBox="0 0 440 245" width="100%" height="auto" role="img" aria-label="شبکه عصبی تعاملی موتور طراحی آزمون">
                <g stroke="#4A4A4A" stroke-width="1.5">
                  <line x1="60" y1="55" x2="170" y2="45"/><line x1="60" y1="55" x2="170" y2="122"/><line x1="60" y1="55" x2="170" y2="200"/>
                  <line x1="60" y1="122" x2="170" y2="45"/><line x1="60" y1="122" x2="170" y2="122"/><line x1="60" y1="122" x2="170" y2="200"/>
                  <line x1="60" y1="190" x2="170" y2="45"/><line x1="60" y1="190" x2="170" y2="122"/><line x1="60" y1="190" x2="170" y2="200"/>
                  <line x1="170" y1="45" x2="285" y2="82" stroke="#76B900" stroke-opacity="0.7"/>
                  <line x1="170" y1="122" x2="285" y2="82" stroke="#00BFFF" stroke-opacity="0.7"/>
                  <line x1="170" y1="122" x2="285" y2="165" stroke="#76B900" stroke-opacity="0.7"/>
                  <line x1="170" y1="200" x2="285" y2="165" stroke="#00BFFF" stroke-opacity="0.7"/>
                  <line x1="285" y1="82" x2="385" y2="122" stroke="#6EFA5F" stroke-width="2.2"/>
                  <line x1="285" y1="165" x2="385" y2="122" stroke="#00BFFF" stroke-width="2.2"/>
                </g>
                <g class="nn-node" data-nn-layer="input">
                  <circle cx="60" cy="55" r="14" fill="#1A1A1A" stroke="#00BFFF" stroke-width="2"/>
                  <circle cx="60" cy="122" r="14" fill="#1A1A1A" stroke="#00BFFF" stroke-width="2"/>
                  <circle cx="60" cy="190" r="14" fill="#1A1A1A" stroke="#00BFFF" stroke-width="2"/>
                  <text x="60" y="232" text-anchor="middle" fill="#BDBDBD" font-size="11">ورودی AI / JSON</text>
                </g>
                <g class="nn-node" data-nn-layer="parse">
                  <circle cx="170" cy="45" r="16" fill="#2A2A2A" stroke="#76B900" stroke-width="2.4"/>
                  <circle cx="170" cy="122" r="16" fill="#2A2A2A" stroke="#76B900" stroke-width="2.4"/>
                  <circle cx="170" cy="200" r="16" fill="#2A2A2A" stroke="#76B900" stroke-width="2.4"/>
                  <text x="170" y="232" text-anchor="middle" fill="#76B900" font-size="11" font-weight="700">فرمول و جدول</text>
                </g>
                <g class="nn-node" data-nn-layer="score">
                  <circle cx="285" cy="82" r="18" fill="#2A2A2A" stroke="#00BFFF" stroke-width="2.5"/>
                  <circle cx="285" cy="165" r="18" fill="#2A2A2A" stroke="#6EFA5F" stroke-width="2.5"/>
                  <text x="285" y="232" text-anchor="middle" fill="#00BFFF" font-size="11" font-weight="700">موتور بارم و کلید</text>
                </g>
                <g class="nn-node" data-nn-layer="export">
                  <circle cx="385" cy="122" r="22" fill="#76B900" stroke="#6EFA5F" stroke-width="2.5"/>
                  <text x="385" y="126" text-anchor="middle" fill="#1A1A1A" font-size="12" font-weight="900">A4</text>
                  <text x="385" y="232" text-anchor="middle" fill="#FFFFFF" font-size="11" font-weight="700">Word + PDF</text>
                </g>
              </svg>
              <div class="nn-readout" id="nnReadout">
                <span id="nnReadoutTitle" style="color:#76B900;font-weight:800;">لایه خروجی استاندارد A4 آماده است</span>
                <span id="nnReadoutMetric" dir="ltr" style="font-family:'Roboto Mono',monospace;color:#00BFFF;">DOCX + PDF + KEY · 20/20</span>
              </div>
            </div>
          </div>
          <!-- 1. EdTech Hero Visual -->
          <div class="tpl-vis" data-vis="edtech">
            <svg viewBox="0 0 460 320" width="100%" height="auto" role="img" aria-label="نمای پیش‌نمایش طراح سوال با قالب EdTech">
              <rect x="10" y="14" width="440" height="292" rx="22" fill="#FFF7ED" stroke="#FDBA74" stroke-width="2"/>
              <rect x="34" y="38" width="392" height="44" rx="12" fill="#FFFFFF" stroke="#E2E8F0"/>
              <circle cx="62" cy="60" r="10" fill="#FF6B00"/>
              <rect x="86" y="52" width="160" height="10" rx="5" fill="#1E293B"/>
              <rect x="330" y="49" width="76" height="22" rx="11" fill="#7C3AED"/>
              <rect x="34" y="98" width="236" height="180" rx="16" fill="#FFFFFF" stroke="#E2E8F0"/>
              <rect x="52" y="118" width="140" height="12" rx="6" fill="#2563EB"/>
              <rect x="52" y="142" width="200" height="8" rx="4" fill="#94A3B8"/>
              <rect x="52" y="158" width="175" height="8" rx="4" fill="#CBD5E1"/>
              <rect x="52" y="182" width="88" height="28" rx="8" fill="#FFF7ED" stroke="#FF6B00"/>
              <rect x="150" y="182" width="88" height="28" rx="8" fill="#F5F3FF" stroke="#7C3AED"/>
              <rect x="52" y="224" width="186" height="12" rx="6" fill="#E2E8F0"/>
              <rect x="52" y="224" width="148" height="12" rx="6" fill="#FF6B00"/>
              <rect x="286" y="98" width="140" height="82" rx="16" fill="#7C3AED"/>
              <rect x="304" y="118" width="72" height="10" rx="5" fill="#FFFFFF"/>
              <rect x="304" y="138" width="104" height="24" rx="8" fill="#FFC107"/>
              <rect x="286" y="194" width="140" height="84" rx="16" fill="#2563EB"/>
              <rect x="304" y="214" width="90" height="10" rx="5" fill="#FFFFFF"/>
              <rect x="304" y="236" width="104" height="22" rx="8" fill="#93C5FD"/>
            </svg>
          </div>

          <!-- 2. HealthTech Hero Visual -->
          <div class="tpl-vis" data-vis="healthtech">
            <svg viewBox="0 0 460 320" width="100%" height="auto" role="img" aria-label="نمای پیش‌نمایش مینیمال و استاندارد A4">
              <rect x="12" y="12" width="436" height="296" rx="24" fill="#F0FDF9" stroke="#CCFBF1" stroke-width="2"/>
              <rect x="54" y="34" width="352" height="252" rx="16" fill="#FFFFFF" stroke="#99F6E4" stroke-width="1.5"/>
              <rect x="80" y="58" width="300" height="46" rx="10" fill="#F0FDF9" stroke="#0F766E"/>
              <rect x="170" y="74" width="120" height="12" rx="6" fill="#0F766E"/>
              <rect x="80" y="122" width="220" height="10" rx="5" fill="#132A2E"/>
              <rect x="80" y="142" width="290" height="8" rx="4" fill="#94A3B8"/>
              <rect x="80" y="160" width="260" height="8" rx="4" fill="#CBD5E1"/>
              <rect x="80" y="188" width="300" height="70" rx="12" fill="#F8FAFC" stroke="#D9EFEA"/>
              <circle cx="108" cy="223" r="14" fill="#10B981"/>
              <path d="M102 223 L106 227 L115 218" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
              <rect x="136" y="211" width="160" height="10" rx="5" fill="#0F766E"/>
              <rect x="136" y="229" width="210" height="8" rx="4" fill="#64748B"/>
            </svg>
          </div>

          <!-- 3. Corporate Radial Process Visual -->
          <div class="tpl-vis" data-vis="corporate-radial">
            <svg viewBox="0 0 460 300" width="100%" height="auto" role="img" aria-label="نمودار چرخه فرآیند طراحی تا چاپ برگه امتحان">
              <path d="M 70 235 A 160 160 0 0 1 390 235" fill="none" stroke="#D4EAEB" stroke-width="18" stroke-linecap="round"/>
              <path d="M 70 235 A 160 160 0 0 1 310 95" fill="none" stroke="#008B8B" stroke-width="18" stroke-linecap="round"/>
              <circle cx="230" cy="235" r="56" fill="#008B8B"/>
              <text x="230" y="232" text-anchor="middle" fill="#FFFFFF" font-size="14" font-weight="800">چرخه آزمون</text>
              <text x="230" y="252" text-anchor="middle" fill="#E0F5F5" font-size="11">A4 + Word + PDF</text>
              <circle cx="78" cy="210" r="22" fill="#FFFFFF" stroke="#008B8B" stroke-width="3"/>
              <text x="78" y="215" text-anchor="middle" fill="#008B8B" font-size="14" font-weight="800">۱</text>
              <circle cx="155" cy="95" r="22" fill="#FFFFFF" stroke="#20B2AA" stroke-width="3"/>
              <text x="155" y="100" text-anchor="middle" fill="#008B8B" font-size="14" font-weight="800">۲</text>
              <circle cx="305" cy="95" r="22" fill="#FFFFFF" stroke="#20B2AA" stroke-width="3"/>
              <text x="305" y="100" text-anchor="middle" fill="#008B8B" font-size="14" font-weight="800">۳</text>
              <circle cx="382" cy="210" r="22" fill="#FFFFFF" stroke="#48D1CC" stroke-width="3"/>
              <text x="382" y="215" text-anchor="middle" fill="#008B8B" font-size="14" font-weight="800">۴</text>
            </svg>
          </div>

          <!-- 4. Voxel Isometric Floating Island Visual -->
          <div class="tpl-vis" data-vis="voxel-isometric">
            <svg viewBox="0 0 460 320" width="100%" height="auto" role="img" aria-label="جزیره سه‌بعدی ایزومتریک طراحی سوال">
              <polygon points="230,270 70,195 230,120 390,195" fill="#66BB6A" stroke="#5D4037" stroke-width="3"/>
              <polygon points="70,195 230,270 230,298 70,223" fill="#8D6E63" stroke="#5D4037" stroke-width="3"/>
              <polygon points="390,195 230,270 230,298 390,223" fill="#6D4C41" stroke="#5D4037" stroke-width="3"/>
              <polygon points="230,130 148,168 230,206 312,168" fill="#FFFFFF" stroke="#5D4037" stroke-width="3"/>
              <polygon points="148,168 230,206 230,224 148,186" fill="#448AFF" stroke="#5D4037" stroke-width="3"/>
              <polygon points="312,168 230,206 230,224 312,186" fill="#2962FF" stroke="#5D4037" stroke-width="3"/>
              <polygon points="150,82 110,100 150,118 190,100" fill="#69F0AE" stroke="#5D4037" stroke-width="2.5"/>
              <polygon points="110,100 150,118 150,146 110,128" fill="#00E676" stroke="#5D4037" stroke-width="2.5"/>
              <polygon points="190,100 150,118 150,146 190,128" fill="#00C853" stroke="#5D4037" stroke-width="2.5"/>
              <polygon points="324,72 288,89 324,106 360,89" fill="#FFAB91" stroke="#5D4037" stroke-width="2.5"/>
              <polygon points="288,89 324,106 324,132 288,115" fill="#FF7043" stroke="#5D4037" stroke-width="2.5"/>
              <polygon points="360,89 324,106 324,132 360,115" fill="#F4511E" stroke="#5D4037" stroke-width="2.5"/>
            </svg>
          </div>

          <!-- 5. Sketch-Note Visual -->
          <div class="tpl-vis" data-vis="sketch-note">
            <svg viewBox="0 0 460 320" width="100%" height="auto" role="img" aria-label="دفترچه یادداشت دست‌نویس طراحی سوال">
              <rect x="24" y="20" width="412" height="280" rx="14" fill="#FCFBF7" stroke="#0E2A5C" stroke-width="2.5"/>
              <line x1="68" y1="20" x2="68" y2="300" stroke="#D12828" stroke-width="1.5" stroke-dasharray="4 4"/>
              <rect x="108" y="48" width="260" height="24" rx="4" fill="#FFFFA5"/>
              <text x="238" y="65" text-anchor="middle" fill="#0E2A5C" font-size="14" font-weight="800">برگه امتحان استاندارد بدون به هم ریختگی</text>
              <path d="M 96 108 Q 220 102 382 109" fill="none" stroke="#0E2A5C" stroke-width="2"/>
              <path d="M 96 144 Q 210 139 360 145" fill="none" stroke="#0E2A5C" stroke-width="1.8"/>
              <rect x="96" y="176" width="130" height="86" rx="10" fill="#FFFFFF" stroke="#0E2A5C" stroke-width="2" stroke-dasharray="6 4"/>
              <text x="161" y="216" text-anchor="middle" fill="#D12828" font-size="13" font-weight="800">Word + PDF</text>
              <text x="161" y="238" text-anchor="middle" fill="#333333" font-size="11">چاپ دقیق A4</text>
              <rect x="248" y="176" width="146" height="86" rx="10" fill="#FFFFA5" stroke="#0E2A5C" stroke-width="2"/>
              <text x="321" y="216" text-anchor="middle" fill="#0E2A5C" font-size="13" font-weight="800">بانک سوال + JSON</text>
              <text x="321" y="238" text-anchor="middle" fill="#333333" font-size="11">ورود مستقیم از AI</text>
            </svg>
          </div>
        </div>
      </div>
    </section>

    <div class="wave-div" aria-hidden="true">
      <svg viewBox="0 0 1440 60" width="100%" height="44" preserveAspectRatio="none">
        <path d="M0,32 C360,68 1080,-8 1440,34 L1440,60 L0,60 Z" fill="#F0FDF9"/>
      </svg>
    </div>

    <!-- INTERACTIVE PLAYGROUND -->
    <?php if ($vis['interactiveLab']): ?>
    <section id="interactive-lab" class="lp-sec">
      <div class="container">
        <div class="sec-head">
          <h2>آزمایشگاه زنده امکانات سامانه</h2>
          <p>پیش از ورود به پنل، سربرگ A4، مبدل هوشمند AI به JSON، جستجوی بانک سؤالات و خروجی‌های Word و PDF را مستقیماً همین‌جا امتحان کنید.</p>
        </div>

        <div class="lab-tabs" id="labTabs">
          <button type="button" class="lab-tab-btn is-active" data-lab-tab="a4">۱. شبیه‌ساز زنده برگه A4</button>
          <button type="button" class="lab-tab-btn" data-lab-tab="json">۲. تبدیل زنده AI به JSON</button>
          <button type="button" class="lab-tab-btn" data-lab-tab="bank">۳. جستجو در بانک سؤالات</button>
          <button type="button" class="lab-tab-btn" data-lab-tab="export">۴. بررسی خروجی Word و PDF</button>
        </div>

        <!-- Tab 1: Live A4 Simulator -->
        <div class="lab-panel is-active" data-lab-panel="a4">
          <div style="display:flex;flex-direction:column;gap:14px;">
            <div>
              <strong style="font-size:12.5px;">قالب سربرگ A4:</strong>
              <div class="lab-chip-group" data-a4-group="header">
                <button type="button" class="lab-chip is-on" data-val="official">رسمی آموزش‌وپرورش</button>
                <button type="button" class="lab-chip" data-val="modern">مدرن کارتی</button>
                <button type="button" class="lab-chip" data-val="tech">هنرستانی / فنی</button>
              </div>
            </div>
            <div>
              <strong style="font-size:12.5px;">تکرار سربرگ در صفحات:</strong>
              <div class="lab-chip-group" data-a4-group="repeat">
                <button type="button" class="lab-chip is-on" data-val="فقط صفحه اول">فقط صفحه اول</button>
                <button type="button" class="lab-chip" data-val="همه صفحات">همه صفحات</button>
                <button type="button" class="lab-chip" data-val="صفحات فرد">صفحات فرد</button>
              </div>
            </div>
            <div>
              <strong style="font-size:12.5px;">ردیف امضای مصحح:</strong>
              <div class="lab-chip-group" data-a4-group="grader">
                <button type="button" class="lab-chip is-on" data-val="double">دوتایی متقارن</button>
                <button type="button" class="lab-chip" data-val="single">تکی وسط‌چین</button>
                <button type="button" class="lab-chip" data-val="none">بدون امضا</button>
              </div>
            </div>
            <a href="<?= auth_e($dashboardUrl) ?>" class="lp-btn-pri" style="align-self:flex-start;">باز کردن ویرایشگر کامل A4</a>
          </div>

          <div class="mini-a4" id="miniA4Paper">
            <div class="mini-a4-hdr" id="miniA4Hdr">
              <div style="display:flex;justify-content:space-between;font-weight:800;border-bottom:1px solid #CBD5E1;padding-bottom:6px;margin-bottom:6px;">
                <span>باسمه تعالی — آزمون نوبت اول</span>
                <span id="miniA4RepeatTag" style="font-size:11px;color:#0F766E;">تکرار: فقط صفحه اول</span>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:11px;">
                <span>نام و نام خانوادگی: ..........................</span>
                <span>پایه و رشته: ................................</span>
                <span>نام درس: .......................................</span>
                <span>تاریخ آزمون: تاریخ شمسی روز</span>
              </div>
            </div>
            <div style="font-size:11.5px;line-height:1.9;border-bottom:1px dashed #CBD5E1;padding-bottom:8px;margin-bottom:8px;">
              <div><strong>۱.</strong> خروجی تابع <code dir="ltr">len([10, 20, 30])</code> در پایتون کدام است؟ <span style="float:left;font-weight:800;">(۱ نمره)</span></div>
              <div style="display:flex;gap:14px;color:#475569;margin-top:4px;"><span>الف) ۲</span><span>ب) ۳</span><span>ج) ۴</span><span>د) خطا</span></div>
            </div>
            <div id="miniA4GraderRow" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:11px;background:#F8FAFC;border:1px solid #CBD5E1;padding:6px 8px;border-radius:4px;">
              <span>نمره مصحح اول و امضا: ................</span>
              <span>نمره مصحح دوم و امضا: ................</span>
            </div>
          </div>
        </div>

        <!-- Tab 2: Live AI JSON Converter -->
        <div class="lab-panel" data-lab-panel="json">
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div class="lab-chip-group" id="jsonPresets">
              <button type="button" class="lab-chip is-on" data-jpreset="mcq">نمونه چهارگزینه‌ای</button>
              <button type="button" class="lab-chip" data-jpreset="tf">نمونه صحیح و غلط</button>
              <button type="button" class="lab-chip" data-jpreset="desc">نمونه تشریحی</button>
            </div>
            <textarea id="labJsonInput" class="lab-textarea" rows="7" dir="ltr" style="font-family:'Roboto Mono',monospace;font-size:11.5px;"></textarea>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="lp-btn-pri" id="labParseJsonBtn">تبدیل زنده به سؤال</button>
              <button type="button" class="lp-btn-sec" id="labCopyJsonBtn">کپی JSON</button>
            </div>
          </div>
          <div id="labJsonPreview" style="padding:16px;border-radius:10px;border:1px solid var(--lp-border);background:var(--lp-surface-alt);min-height:190px;font-size:13px;line-height:1.9;"></div>
        </div>

        <!-- Tab 3: Searchable Question Bank -->
        <div class="lab-panel" data-lab-panel="bank">
          <div style="display:flex;flex-direction:column;gap:10px;">
            <label style="font-size:12.5px;font-weight:800;">جستجوی زنده در نمونه بانک سؤالات عمومی:</label>
            <input type="text" id="labBankSearch" class="lab-input" placeholder="مثلاً: پایتون، معادله، شبکه، انگلیسی...">
            <div style="font-size:12px;color:var(--lp-muted);">در داشبورد می‌توانید سؤالات را مستقیماً به آزمون اضافه کنید یا تمپلیت شخصی بسازید.</div>
          </div>
          <div id="labBankList" style="display:flex;flex-direction:column;gap:10px;"></div>
        </div>

        <!-- Tab 4: Export Inspector -->
        <div class="lab-panel" data-lab-panel="export">
          <div style="display:flex;flex-direction:column;gap:8px;" id="labExportTabs">
            <button type="button" class="lab-chip is-on" data-exp="docx" style="text-align:right;padding:10px 14px;">خروجی Word استاندارد (.docx / .doc)</button>
            <button type="button" class="lab-chip" data-exp="pdf" style="text-align:right;padding:10px 14px;">چاپ و PDF دقیق میلی‌متری A4</button>
            <button type="button" class="lab-chip" data-exp="key" style="text-align:right;padding:10px 14px;">کلید پاسخ تستی و تشریحی خودکار</button>
            <button type="button" class="lab-chip" data-exp="sheet" style="text-align:right;padding:10px 14px;">پاسخ‌برگ کنکوری اپتیکال و تشریحی</button>
          </div>
          <div id="labExportPreview" style="padding:18px;border-radius:10px;border:1px solid var(--lp-border);background:var(--lp-surface-alt);line-height:1.9;font-size:13.5px;"></div>
        </div>
      </div>
    </section>
    <?php endif; ?>

    <!-- SPECIALIZED QUESTION DESIGNER TOOLS (2x2 INTERACTIVE BENTO) -->
    <?php if ($vis['specializedTools']): ?>
    <section id="specialized-tools" class="lp-sec">
      <div class="container">
        <div class="sec-head">
          <div style="font-size:12.5px;font-weight:800;color:#F59E0B;margin-bottom:6px;">ابزارهای تخصصی طراح سؤال</div>
          <h2>هر آنچه برای طراحی سؤال دقیق و برگه استاندارد نیاز دارید.</h2>
          <p>پیش‌نمایش تعاملی قابلیت‌های اصلی استودیوی طراحی آزمون و بانک سؤالات سامانه:</p>
        </div>
        <div class="stools-grid">
          <div class="stools-card">
            <div>
              <div class="stools-qtypes" id="stoolsQTypes">
                <button type="button" class="stools-qbtn" data-qtype="چهارگزینه‌ای با چیدمان افقی/ستونی و کلید پاسخ خودکار"><span>چندگزینه‌ای (تستی)</span><span>☰</span></button>
                <button type="button" class="stools-qbtn is-on" data-qtype="فضای پاسخ تشریحی + میز تصحیح دبیر و خطوط تنظیم‌پذیر"><span>تشریحی کامل</span><span>☰</span></button>
                <button type="button" class="stools-qbtn" data-qtype="سؤالات صحیح و غلط فارسی یا True/False انگلیسی با ثبت سریع بارم"><span>صحیح و غلط</span><span>✓</span></button>
                <button type="button" class="stools-qbtn" data-qtype="قطعه کد چپ‌چین، جدول بردردار و درج تصویر کنار سؤال"><span>کدنویسی و تصویر</span><span>&lt;/&gt;</span></button>
              </div>
              <div id="stoolsQHint" style="text-align:center;font-size:12px;color:var(--lp-muted);margin-top:12px;">فضای پاسخ تشریحی + میز تصحیح دبیر و خطوط تنظیم‌پذیر</div>
            </div>
            <div style="border-top:1px solid var(--lp-border);padding-top:14px;">
              <h3 style="margin:0 0 6px;font-size:16px;font-weight:900;">انواع سؤال در یک آزمون</h3>
              <p style="margin:0;font-size:13px;color:var(--lp-muted);line-height:1.8;">سؤالات تستی، صحیح/غلط، تشریحی، وصل‌کردنی و کدی را به‌دلخواه کنار هم قرار دهید و برای هرکدام بارم و کلید مجزا تعریف کنید.</p>
            </div>
          </div>

          <div class="stools-card">
            <div style="border:1px solid var(--lp-border);border-radius:12px;padding:14px;background:var(--lp-surface-alt);">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
                <div style="display:flex;gap:6px;">
                  <button type="button" class="lab-chip is-on" id="stoolsBtnParabola">نمودار تابع</button>
                  <button type="button" class="lab-chip" id="stoolsBtnWave">موج فیزیک</button>
                </div>
                <span id="stoolsFormulaLbl" dir="ltr" style="font-family:'Roboto Mono',monospace;font-size:12px;font-weight:800;color:#F59E0B;">y = x² - 4x + 3</span>
              </div>
              <svg viewBox="0 0 320 120" style="width:100%;height:115px;">
                <line x1="36" y1="86" x2="284" y2="86" stroke="#64748B" stroke-width="1.4"/>
                <line x1="160" y1="14" x2="160" y2="110" stroke="#64748B" stroke-width="1.4"/>
                <g id="stoolsSvgParabola">
                  <path d="M 102 22 Q 160 152 218 22" fill="none" stroke="#EF4444" stroke-width="2.6" stroke-linecap="round"/>
                  <circle cx="131" cy="86" r="3.6" fill="#F97316"/>
                  <circle cx="189" cy="86" r="3.6" fill="#F97316"/>
                  <circle cx="160" cy="87" r="4.2" fill="#FACC15"/>
                </g>
                <g id="stoolsSvgWave" style="display:none;">
                  <path d="M 48 64 C 72 16, 96 16, 120 64 C 144 112, 168 112, 192 64 C 216 16, 240 16, 264 64" fill="none" stroke="#38BDF8" stroke-width="2.6" stroke-linecap="round"/>
                  <circle cx="84" cy="28" r="3.6" fill="#FACC15"/>
                  <circle cx="156" cy="100" r="3.6" fill="#F97316"/>
                </g>
              </svg>
            </div>
            <div style="border-top:1px solid var(--lp-border);padding-top:14px;">
              <h3 style="margin:0 0 6px;font-size:16px;font-weight:900;">نمودار تابع، شکل و فرمول</h3>
              <p style="margin:0;font-size:13px;color:var(--lp-muted);line-height:1.8;">با ابزار رسم داخلی سامانه، نمودار توابع ریاضی، شکل هندسی، مدار فیزیک و مدل اتمی شیمی را مستقیم کنار متن سؤال قرار دهید.</p>
            </div>
          </div>

          <div class="stools-card">
            <div style="display:flex;flex-direction:column;gap:8px;" id="stoolsBankList">
              <button type="button" class="stools-bank-row is-on" data-bank-sel="1"><span>✓ ریاضی و آمار</span><span style="color:var(--lp-muted);font-size:11.5px;">۴۸ سؤال</span></button>
              <button type="button" class="stools-bank-row is-on" data-bank-sel="1"><span>✓ فیزیک و آزمایشگاه</span><span style="color:var(--lp-muted);font-size:11.5px;">۳۶ سؤال</span></button>
              <button type="button" class="stools-bank-row" data-bank-sel="0"><span>○ برنامه‌نویسی و شبکه</span><span style="color:var(--lp-muted);font-size:11.5px;">۶۴ سؤال</span></button>
              <div id="stoolsBankCount" style="text-align:center;font-size:12px;color:var(--lp-muted);margin-top:4px;">۲ دسته درسی برای افزودن به برگه انتخاب شد</div>
            </div>
            <div style="border-top:1px solid var(--lp-border);padding-top:14px;">
              <h3 style="margin:0 0 6px;font-size:16px;font-weight:900;">بانک سؤالات و تمپلیت آماده</h3>
              <p style="margin:0;font-size:13px;color:var(--lp-muted);line-height:1.8;">سؤالات و قالب‌های پرتکرار خود را یک‌بار ذخیره کنید و در آزمون‌های بعدی با یک کلیک اضافه نمایید.</p>
            </div>
          </div>

          <div class="stools-card">
            <div style="border:1px solid var(--lp-border);border-radius:12px;padding:14px;background:var(--lp-surface-alt);max-width:340px;width:100%;margin:0 auto;">
              <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:800;margin-bottom:10px;">
                <span style="color:var(--lp-muted);">کلید تعاملی پاسخ‌برگ</span>
                <span dir="ltr" style="font-family:'Roboto Mono',monospace;color:#EA580C;">A4 · B Mitra</span>
              </div>
              <div id="stoolsBubbles" style="display:flex;flex-direction:column;gap:9px;">
                <?php $defBub = [0, 2, 3, 0]; $faR = ['۱','۲','۳','۴']; foreach ($defBub as $rIdx => $selOpt): ?>
                  <div style="display:flex;align-items:center;justify-content:space-between;" data-brow="<?= $rIdx ?>">
                    <strong style="font-size:12px;width:18px;text-align:center;"><?= $faR[$rIdx] ?></strong>
                    <div style="display:flex;gap:10px;" dir="ltr">
                      <?php for ($o = 0; $o < 4; $o++): ?>
                        <button type="button" class="stools-bubble <?= $o === $selOpt ? 'is-on' : '' ?>" data-bopt="<?= $o ?>" aria-label="سؤال <?= $rIdx + 1 ?> گزینه <?= $o + 1 ?>"></button>
                      <?php endfor; ?>
                    </div>
                  </div>
                <?php endforeach; ?>
              </div>
            </div>
            <div style="border-top:1px solid var(--lp-border);padding-top:14px;">
              <h3 style="margin:0 0 6px;font-size:16px;font-weight:900;">پاسخ‌برگ اپتیکال و کلید خودکار</h3>
              <p style="margin:0;font-size:13px;color:var(--lp-muted);line-height:1.8;">روی دایره‌ها کلیک کنید؛ پاسخ‌برگ کنکوری A4 و کلید سؤالات هم‌زمان با طراحی آزمون آماده می‌شود.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
    <?php endif; ?>

    <!-- OFFICIAL EXAM HEADER TEMPLATES SHOWCASE (CLASSIC + 2 POPULAR) -->
    <?php if ($vis['headerShowcase']): ?>
    <section id="header-showcase" class="lp-sec lp-sec-alt">
      <div class="container">
        <div class="sec-head">
          <div style="font-size:12.5px;font-weight:800;color:var(--lp-pri);margin-bottom:6px;">نمونه سربرگ‌های رسمی و استاندارد A4</div>
          <h2>سربرگ کلاسیک آموزش‌وپرورش و ۲ قالب محبوب دبیران و هنرستان‌ها</h2>
          <p>۱۱ قالب آماده سربرگ با تاریخ شمسی خودکار، تکرار سربرگ در صفحات و ردیف امضای مصحح (دوتایی، تکی یا بدون امضا) در تمام خروجی‌های PDF و Word.</p>
        </div>
        <div class="hdr-show-grid">
          <article class="hdr-show-card">
            <div class="hdr-mini-sheet" style="border:2px solid #0F172A;">
              <div style="text-align:center;font-weight:900;border-bottom:1px solid #0F172A;padding-bottom:4px;margin-bottom:6px;">باسمه تعالی — آزمون نوبت اول آموزش و پرورش</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;border-bottom:1px solid #0F172A;padding-bottom:5px;margin-bottom:5px;">
                <span>نام و نام خانوادگی: ............</span><span>پایه و رشته: دوازدهم ریاضی</span>
                <span>نام درس: حسابان ۲</span><span>تاریخ: روز · مدت: ۹۰ دقیقه</span>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:9.5px;color:#475569;">
                <span>نمره و امضای مصحح اول: ......</span><span>نمره تجدیدنظر و امضا: ......</span>
              </div>
            </div>
            <div>
              <h3 style="margin:0 0 4px;font-size:14.5px;font-weight:900;">۱. سربرگ کلاسیک رسمی آموزش‌وپرورش</h3>
              <p style="margin:0;font-size:12.5px;color:var(--lp-muted);line-height:1.7;">کادر رسمی دوخطی با ردیف مشخصات کامل، جدول بارم و بخش امضای مصحح اول و دوم.</p>
            </div>
          </article>

          <article class="hdr-show-card">
            <div class="hdr-mini-sheet" style="border:1px solid #CBD5E1;padding:0;overflow:hidden;">
              <div style="background:#0F172A;color:#FFFFFF;padding:8px 10px;display:flex;justify-content:space-between;font-weight:900;">
                <span>آزمون هماهنگ جامع — دبیرستان نمونه</span>
                <span style="background:#10B981;color:#0F172A;padding:1px 6px;border-radius:4px;font-size:9.5px;">بارم: ۲۰</span>
              </div>
              <div style="padding:9px;display:grid;grid-template-columns:1fr 1fr;gap:4px;background:#F8FAFC;">
                <span>نام و نام خانوادگی: ............</span><span>نام درس: فیزیک دوازدهم</span>
                <span>پایه و رشته: تجربی</span><span>مدت آزمون: ۷۵ دقیقه</span>
              </div>
            </div>
            <div>
              <h3 style="margin:0 0 4px;font-size:14.5px;font-weight:900;">۲. سربرگ مدرن کارتی (نوار شاخص)</h3>
              <p style="margin:0;font-size:12.5px;color:var(--lp-muted);line-height:1.7;">چیدمان مدرن با نوار عنوان متمایز و کارت مشخصات تمیز مناسب مدارس و آزمون‌های آزمایشی.</p>
            </div>
          </article>

          <article class="hdr-show-card">
            <div class="hdr-mini-sheet" style="border:2px double #065F46;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid #A7F3D0;padding-bottom:6px;margin-bottom:6px;">
                <span style="width:30px;height:30px;border:1px solid #065F46;border-radius:6px;background:#ECFDF5;display:inline-flex;align-items:center;justify-content:center;font-weight:900;font-size:9px;color:#065F46;">لوگو</span>
                <span style="text-align:center;font-weight:900;flex:1;">هنرستان فنی و حرفه‌ای<br><small style="font-weight:500;color:#475569;">ارزشیابی پودمانی شبکه و نرم‌افزار</small></span>
                <span style="font-size:9px;color:#475569;">صفحه ۱ از ۲</span>
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
                <span>نام هنرجو: ............</span><span>درس: تولید و توسعه وب</span>
              </div>
            </div>
            <div>
              <h3 style="margin:0 0 4px;font-size:14.5px;font-weight:900;">۳. سربرگ رسمی لوگودار هنرستان و مدرسه</h3>
              <p style="margin:0;font-size:12.5px;color:var(--lp-muted);line-height:1.7;">دارای جایگاه اختصاصی لوگوی مدرسه و هنرستان همراه با شماره‌گذاری خودکار صفحات.</p>
            </div>
          </article>
        </div>
      </div>
    </section>
    <?php endif; ?>

    <!-- FEATURES (Alternating Zig-Zag Rows) -->
    <?php if ($vis['features']): ?>
    <section id="features" class="lp-sec lp-sec-alt">
      <div class="container">
        <div class="sec-head">
          <h2 class="<?= $inlineEditMode ? 'inline-edit-el' : '' ?>" <?= $inlineEditMode ? 'contenteditable="true" data-inline-field="featuresHeading"' : '' ?>><?= auth_e((string)($cfg['featuresHeading'] ?? 'تمام ابزارهایی که یک دبیر برای طراحی برگه امتحان نیاز دارد')) ?></h2>
          <p><?= auth_e((string)($cfg['featuresSubheading'] ?? 'از فرمول‌نویسی و جداول کادردار تا بانک سوالات عمومی، اشتراک‌گذاری با همکاران و خروجی استاندارد A4')) ?></p>
        </div>

        <div class="feat-rows">
          <?php foreach ($featureItems as $idx => $feat): ?>
            <article class="feat-row <?= ($idx % 2 === 1) ? 'is-rev' : '' ?>">
              <div class="feat-copy">
                <span class="feat-tag"><?= auth_e((string)($feat['badge'] ?? ('ویژگی ' . jalali_digits_fa((string)($idx + 1))))) ?></span>
                <h3><?= auth_e((string)($feat['title'] ?? '')) ?></h3>
                <p><?= auth_e((string)($feat['description'] ?? '')) ?></p>
              </div>
              <div class="feat-art" aria-hidden="true">
                <svg viewBox="0 0 280 150" width="260" height="140">
                  <rect x="14" y="14" width="252" height="122" rx="14" fill="var(--lp-surface)" stroke="var(--lp-border)" stroke-width="2"/>
                  <rect x="34" y="34" width="90" height="14" rx="7" fill="var(--lp-pri)"/>
                  <rect x="34" y="60" width="208" height="9" rx="4.5" fill="var(--lp-border)"/>
                  <rect x="34" y="78" width="176" height="9" rx="4.5" fill="var(--lp-border)"/>
                  <rect x="34" y="100" width="84" height="20" rx="8" fill="var(--lp-sec)" opacity="0.28"/>
                  <rect x="130" y="100" width="84" height="20" rx="8" fill="var(--lp-ter)" opacity="0.28"/>
                </svg>
              </div>
            </article>
          <?php endforeach; ?>
        </div>
      </div>
    </section>
    <?php endif; ?>

    <!-- HOW IT WORKS (4 Steps) -->
    <?php if ($vis['steps']): ?>
    <section id="how-it-works" class="lp-sec">
      <div class="container">
        <div class="sec-head">
          <h2><?= auth_e((string)($cfg['stepsHeading'] ?? 'چگونه در ۴ قدم برگه امتحان استاندارد آماده کنید؟')) ?></h2>
          <p><?= auth_e((string)($cfg['stepsSubheading'] ?? 'فرآیند ساده و منظم از تعریف سربرگ تا تحویل فایل چاپی بدون نیاز به تنظیمات دستی ورد')) ?></p>
        </div>

        <div class="steps-grid">
          <?php foreach ($stepItems as $sIdx => $stp): ?>
            <div class="step-card">
              <div class="step-num"><?= jalali_digits_fa((string)($sIdx + 1)) ?></div>
              <div>
                <h3><?= auth_e((string)($stp['title'] ?? '')) ?></h3>
                <p><?= auth_e((string)($stp['description'] ?? '')) ?></p>
              </div>
            </div>
          <?php endforeach; ?>
        </div>
      </div>
    </section>
    <?php endif; ?>

    <!-- ANDROID APP DOWNLOAD (CAFE BAZAAR & MYKET) -->
    <?php if ($vis['mobileApp']): ?>
    <section id="android-app" class="lp-sec lp-sec-alt">
      <div class="container">
        <div class="android-box">
          <div>
            <span class="hero-kicker"><?= auth_e((string)($cfg['androidBadge'] ?? 'نسخه موبایل اندروید (همگام با وب)')) ?></span>
            <h2 class="<?= $inlineEditMode ? 'inline-edit-el' : '' ?>" <?= $inlineEditMode ? 'contenteditable="true" data-inline-field="androidTitle"' : '' ?> style="margin:0 0 12px;font-size:clamp(22px,2.5vw,30px);font-weight:900;"><?= auth_e((string)($cfg['androidTitle'] ?? 'طراحی سوال و مدیریت آزمون‌ها در گوشی اندروید')) ?></h2>
            <p style="margin:0;font-size:14.5px;color:var(--lp-muted);line-height:1.9;"><?= auth_e((string)($cfg['androidDescription'] ?? 'با نصب اپلیکیشن اندروید طراح سوال، به تمام آزمون‌ها، بانک سوالات و اشتراک خود به‌صورت همزمان روی موبایل و وب دسترسی دارید.')) ?></p>
            <div class="store-btns">
              <a href="<?= auth_e($bazaarUrl) ?>" target="_blank" rel="noopener noreferrer" class="store-btn store-bazaar">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8h12l-1 11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>
                <span>
                  <small>دریافت نسخه اندروید از</small>
                  <strong><?= auth_e((string)($cfg['cafebazaarLabel'] ?? 'کافه‌بازار')) ?></strong>
                </span>
              </a>
              <a href="<?= auth_e($myketUrl) ?>" target="_blank" rel="noopener noreferrer" class="store-btn store-myket">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="6,4 20,12 6,20"/></svg>
                <span>
                  <small>دریافت نسخه اندروید از</small>
                  <strong><?= auth_e((string)($cfg['myketLabel'] ?? 'مایکت')) ?></strong>
                </span>
              </a>
            </div>
          </div>

          <div style="display:flex;justify-content:center;">
            <svg viewBox="0 0 220 340" width="210" height="320" role="img" aria-label="پیش‌نمایش اپلیکیشن اندروید طراح سوال">
              <rect x="16" y="10" width="188" height="320" rx="28" fill="#1E293B"/>
              <rect x="26" y="24" width="168" height="292" rx="20" fill="var(--lp-bg)"/>
              <rect x="82" y="32" width="56" height="6" rx="3" fill="#CBD5E1"/>
              <rect x="38" y="52" width="144" height="54" rx="12" fill="var(--lp-pri)"/>
              <rect x="52" y="66" width="84" height="10" rx="5" fill="#FFFFFF"/>
              <rect x="52" y="84" width="112" height="8" rx="4" fill="rgba(255,255,255,0.75)"/>
              <rect x="38" y="120" width="144" height="58" rx="12" fill="var(--lp-surface)" stroke="var(--lp-border)"/>
              <rect x="52" y="136" width="96" height="9" rx="4.5" fill="var(--lp-text)"/>
              <rect x="52" y="154" width="116" height="7" rx="3.5" fill="var(--lp-muted)"/>
              <rect x="38" y="190" width="144" height="58" rx="12" fill="var(--lp-surface)" stroke="var(--lp-border)"/>
              <rect x="52" y="206" width="88" height="9" rx="4.5" fill="var(--lp-sec)"/>
              <rect x="52" y="224" width="116" height="7" rx="3.5" fill="var(--lp-muted)"/>
              <rect x="38" y="264" width="144" height="36" rx="10" fill="var(--lp-ter)"/>
            </svg>
          </div>
        </div>
      </div>
    </section>
    <?php endif; ?>

    <!-- PLANS -->
    <?php if ($vis['plans'] && !empty($planItems)): ?>
    <section id="plans" class="lp-sec">
      <div class="container">
        <div class="sec-head">
          <h2><?= auth_e((string)($cfg['plansHeading'] ?? 'پلن‌های شفاف برای دبیران و مدارس')) ?></h2>
          <p><?= auth_e((string)($cfg['plansSubheading'] ?? 'شروع کاملاً رایگان؛ هر زمان نیاز داشتید اشتراک خود را روی وب و اپلیکیشن اندروید ارتقا دهید.')) ?></p>
        </div>

        <div class="plans-grid">
          <?php foreach ($planItems as $pl): ?>
            <div class="plan-card <?= !empty($pl['highlighted']) ? 'is-hl' : '' ?>">
              <div>
                <h3 class="plan-name"><?= auth_e((string)($pl['name'] ?? '')) ?></h3>
                <div class="plan-price"><?= auth_e((string)($pl['price'] ?? '')) ?></div>
                <ul class="plan-ul">
                  <?php foreach ((array)($pl['features'] ?? []) as $pf): ?>
                    <li><span class="plan-check">✓</span><span><?= auth_e((string)$pf) ?></span></li>
                  <?php endforeach; ?>
                </ul>
              </div>
              <a href="<?= auth_e($dashboardUrl) ?>" class="<?= !empty($pl['highlighted']) ? 'lp-btn-pri' : 'lp-btn-sec' ?>" style="width:100%;">شروع با این پلن</a>
            </div>
          <?php endforeach; ?>
        </div>
      </div>
    </section>
    <?php endif; ?>

    <!-- TESTIMONIALS -->
    <?php if ($vis['testimonials'] && !empty($testimonialItems)): ?>
    <section class="lp-sec lp-sec-alt">
      <div class="container">
        <div class="sec-head">
          <h2>تجربه دبیران و مدیران آموزشی</h2>
          <p>بازخورد واقعی همکاران آموزشی پس از استفاده از سامانه طراح سوال در امتحانات نوبت اول و دوم</p>
        </div>
        <div class="testi-grid">
          <?php foreach ($testimonialItems as $tm): ?>
            <blockquote class="testi-card" style="margin:0;">
              <p class="testi-q">«<?= auth_e((string)($tm['quote'] ?? '')) ?>»</p>
              <footer class="testi-who"><?= auth_e((string)($tm['author'] ?? '')) ?> — <?= auth_e((string)($tm['role'] ?? '')) ?></footer>
            </blockquote>
          <?php endforeach; ?>
        </div>
      </div>
    </section>
    <?php endif; ?>

    <!-- FAQ -->
    <?php if ($vis['faqs'] && !empty($faqItems)): ?>
    <section id="faq" class="lp-sec">
      <div class="container">
        <div class="sec-head">
          <h2>پرسش‌های متداول</h2>
          <p>پاسخ سریع به پرتکرارترین سوالات درباره طراحی برگه امتحان، خروجی Word و PDF، بانک سوال و اپلیکیشن اندروید</p>
        </div>
        <div class="faq-list">
          <?php foreach ($faqItems as $fIdx => $fq): ?>
            <details class="faq-item" <?= $fIdx === 0 ? 'open' : '' ?>>
              <summary>
                <span><?= auth_e((string)($fq['q'] ?? '')) ?></span>
                <span aria-hidden="true">+</span>
              </summary>
              <div class="faq-body"><?= auth_e((string)($fq['a'] ?? '')) ?></div>
            </details>
          <?php endforeach; ?>
        </div>
      </div>
    </section>
    <?php endif; ?>
  </main>

  <footer class="lp-footer">
    <div class="container">
      <div class="lp-footer-grid">
        <div>
          <div style="font-size:19px;font-weight:900;color:#FFFFFF;margin-bottom:10px;"><?= auth_e($brandName) ?></div>
          <p class="<?= $inlineEditMode ? 'inline-edit-el' : '' ?>" <?= $inlineEditMode ? 'contenteditable="true" data-inline-field="footerNote"' : '' ?> style="margin:0 0 14px;line-height:1.85;font-size:12.5px;">
            <?= auth_e((string)($cfg['footerAboutText'] ?? $cfg['footerNote'] ?? 'سامانه جامع طراحی برگه امتحانی رسمی A4، بانک سؤال هوشمند، کلید پاسخ و خروجی استاندارد Word و PDF ویژه مدارس، هنرستان‌ها و دبیران.')) ?>
          </p>
          <?php
            $lpFooterEmail = trim((string)($cfg['footerEmail'] ?? ''));
            if ($lpFooterEmail === '' || strtolower($lpFooterEmail) === 'support@azmoongram.ir') {
                $lpFooterEmail = 'support@tarrahsoal.ir';
            }
            $lpSocUrl = function ($rawVal, $fallback, $base) {
                $v = trim((string)$rawVal);
                if ($v === '' || stripos($v, 'azmoongram') !== false) $v = $fallback;
                if (preg_match('/^https?:\\/\\//i', $v)) return $v;
                if (preg_match('/^[a-z0-9.-]+\\.[a-z]{2,}\\//i', $v)) return 'https://' . $v;
                return $base . ltrim($v, '@');
            };
          ?>
          <div style="display:flex;flex-direction:column;gap:6px;font-size:12px;">
            <div dir="ltr" style="text-align:right;font-family:'Roboto Mono',monospace;"><?= auth_e((string)($cfg['footerPhone'] ?? '۰۲۱-۶۵۴۰۱۲۳۴')) ?></div>
            <div dir="ltr" style="text-align:right;font-family:'Roboto Mono',monospace;"><?= auth_e($lpFooterEmail) ?></div>
            <div><?= auth_e((string)($cfg['footerAddress'] ?? 'تهران، بلوار کشاورز، مجتمع نوآوری فناوری‌های آموزشی، واحد ۱۲')) ?></div>
            <div><?= auth_e((string)($cfg['footerHours'] ?? 'شنبه تا پنجشنبه، ساعت ۸:۰۰ تا ۱۸:۰۰')) ?></div>
          </div>
          <div style="margin-top:14px;font-size:11.5px;font-weight:700;">شبکه‌های اجتماعی طراح سوال</div>
          <div class="lp-social-row">
            <a class="lp-social-icon lp-soc-tg" href="<?= auth_e($lpSocUrl($cfg['socialTelegram'] ?? '', '@tarrahsoal', 'https://t.me/')) ?>" target="_blank" rel="noopener noreferrer" aria-label="تلگرام طراح سوال" data-tooltip="تلگرام طراح سوال">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.9 4.6c.3-1.1-.6-2-1.7-1.6L2.9 9.7c-1.2.5-1.1 2.2.1 2.6l4.4 1.4 1.7 5.2c.3 1 1.6 1.3 2.3.5l2.5-2.5 4.3 3.1c.9.7 2.2.2 2.4-.9l1.3-14.5zM9.6 13.6l8.3-5.2-6.5 6.4-.3 3.1-1.3-3.9-.2-.4z"/></svg>
            </a>
            <a class="lp-social-icon lp-soc-ig" href="<?= auth_e($lpSocUrl($cfg['socialInstagram'] ?? '', '@tarrahsoal', 'https://instagram.com/')) ?>" target="_blank" rel="noopener noreferrer" aria-label="اینستاگرام طراح سوال" data-tooltip="اینستاگرام طراح سوال">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>
            </a>
            <a class="lp-social-icon lp-soc-ei" href="<?= auth_e($lpSocUrl($cfg['socialEitaa'] ?? '', '@tarrahsoal', 'https://eitaa.com/')) ?>" target="_blank" rel="noopener noreferrer" aria-label="ایتا طراح سوال" data-tooltip="ایتا طراح سوال">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c4.97 0 9 3.69 9 8.25 0 4.56-4.03 8.25-9 8.25-1.26 0-2.46-.24-3.55-.67L4 20.5l1.15-3.6C3.8 15.45 3 13.45 3 11.25 3 6.69 7.03 3 12 3z"/><path d="M8.5 11.5c1.2-2.2 4.6-2.8 6.5-1.3-1.4 1-2.5 2.3-2.5 3.8"/></svg>
            </a>
            <a class="lp-social-icon lp-soc-bl" href="<?= auth_e($lpSocUrl($cfg['socialBale'] ?? '', '@tarrahsoal', 'https://ble.ir/')) ?>" target="_blank" rel="noopener noreferrer" aria-label="بله طراح سوال" data-tooltip="بله طراح سوال">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-2.9-.38-4.12-1.05L3 20.5l1.55-5.1A8.46 8.46 0 0 1 4 11.5a8.5 8.5 0 0 1 17 0z"/><path d="M8.8 11.8l2.2 2.2 4.4-4.4"/></svg>
            </a>
            <a class="lp-social-icon lp-soc-ap" href="<?= auth_e($lpSocUrl($cfg['socialAparat'] ?? '', 'aparat.com/tarrahsoal', 'https://aparat.com/')) ?>" target="_blank" rel="noopener noreferrer" aria-label="آپارات طراح سوال" data-tooltip="آپارات طراح سوال">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="9.2" cy="9.2" r="1.4" fill="currentColor" stroke="none"/><circle cx="14.8" cy="9.2" r="1.4" fill="currentColor" stroke="none"/><circle cx="9.2" cy="14.8" r="1.4" fill="currentColor" stroke="none"/><circle cx="14.8" cy="14.8" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/></svg>
            </a>
            <a class="lp-social-icon lp-soc-li" href="<?= auth_e($lpSocUrl($cfg['socialLinkedin'] ?? '', 'linkedin.com/company/tarrahsoal', 'https://linkedin.com/company/')) ?>" target="_blank" rel="noopener noreferrer" aria-label="لینکدین طراح سوال" data-tooltip="لینکدین طراح سوال">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5C4.14 3.5 3.25 4.39 3.25 5.5C3.25 6.6 4.14 7.5 5.25 7.5C6.35 7.5 7.25 6.6 7.25 5.5C7.25 4.39 6.35 3.5 5.25 3.5ZM20.44 13.02C20.44 9.88 18.76 8.22 16.22 8.22C14.37 8.22 13.45 9.24 13 9.98V8.5H9.63C9.68 9.48 9.63 19.5 9.63 19.5H13V13.36C13 13.02 13.03 12.69 13.13 12.45C13.4 11.78 14.01 11.09 15.05 11.09C16.39 11.09 17.05 12.11 17.05 13.6V19.5H20.44V13.02Z"/></svg>
            </a>
          </div>
        </div>

        <div>
          <h4>آموزش و راهنما</h4>
          <ul>
            <li><a href="#how-it-works">آموزش نحوه استفاده</a></li>
            <li><a href="#specialized-tools">ابزارهای تخصصی طراح سؤال</a></li>
            <li><a href="#header-showcase">نمونه سربرگ‌های رسمی</a></li>
            <li><a href="#interactive-lab">آزمایش زنده سامانه</a></li>
            <li><a href="#faq">سؤالات متداول</a></li>
          </ul>
        </div>

        <div>
          <h4>تعرفه‌ها و تخفیف‌ها</h4>
          <ul>
            <li><a href="#plans">هزینه‌ها و تعرفه‌ها</a></li>
            <li><a href="#plans">تخفیف برای مدارس و هنرستان‌ها</a></li>
            <li><a href="#plans">تخفیف برای دبیران</a></li>
            <li><a href="#android-app">اپلیکیشن اندروید</a></li>
          </ul>
        </div>

        <div>
          <h4>ارتباط و قوانین</h4>
          <ul>
            <li><a href="#top">ارتباط و تماس با ما</a></li>
            <li><a href="#faq">قوانین و مقررات</a></li>
            <li><a href="#faq">حریم خصوصی و امنیت</a></li>
            <li><a href="<?= auth_e($dashboardUrl) ?>" style="color:#F59E0B;font-weight:800;">ورود به داشبورد</a></li>
          </ul>
        </div>

        <div>
          <div class="lp-trust-box">
            <div style="width:40px;height:40px;border-radius:11px;margin:0 auto 10px;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.45);color:#F59E0B;display:flex;align-items:center;justify-content:center;font-weight:900;">✓</div>
            <div style="color:#FFFFFF;font-weight:900;font-size:13px;margin-bottom:6px;"><?= auth_e((string)($cfg['footerTrustTitle'] ?? 'تضمین امنیت جلسه')) ?></div>
            <div style="font-size:11.5px;line-height:1.7;"><?= auth_e((string)($cfg['footerTrustDesc'] ?? 'کنترل زمان سرور و رمزنگاری استاندارد')) ?></div>
          </div>
        </div>
      </div>

      <div class="lp-footer-bottom">
        <span>© <?= auth_e($brandName) ?> — تمامی حقوق محفوظ است.</span>
        <span dir="ltr" style="font-family:'Roboto Mono',monospace;">v0.106.0</span>
      </div>
    </div>
  </footer>

  <?php if ($inlineEditMode): ?>
  <form method="post" action="panel.php?tab=landing_themes" id="inlineSaveForm" class="inline-save-bar">
    <?= auth_csrf_field() ?>
    <input type="hidden" name="action" value="admin_save_landing">
    <input type="hidden" name="landing_mode" value="inline">
    <input type="hidden" name="activeTemplate" id="inlineTplInput" value="<?= auth_e($activeTpl) ?>">
    <input type="hidden" name="heroTitle" id="inlineField_heroTitle" value="">
    <input type="hidden" name="heroSubtitle" id="inlineField_heroSubtitle" value="">
    <input type="hidden" name="featuresHeading" id="inlineField_featuresHeading" value="">
    <input type="hidden" name="androidTitle" id="inlineField_androidTitle" value="">
    <input type="hidden" name="footerNote" id="inlineField_footerNote" value="">
    <span>حالت ویرایش مستقیم فعال است — روی متن‌های خط‌چین کلیک و تایپ کنید</span>
    <button type="submit" style="background:#10B981;color:#0F172A;border:none;border-radius:9px;padding:7px 14px;font-weight:900;cursor:pointer;font-family:inherit;">ذخیره تغییرات روی سایت</button>
    <a href="panel.php?tab=landing_themes" style="color:#E2E8F0;text-decoration:none;padding:6px 10px;border:1px solid #475569;border-radius:9px;">بازگشت به پنل</a>
  </form>
  <?php endif; ?>

  <script>
    (function(){
      var bar = document.getElementById('tplSwitcherBar');
      if (bar) {
        var btns = bar.querySelectorAll('[data-switch-tpl]');
        btns.forEach(function(btn){
          btn.addEventListener('click', function(){
            var next = btn.getAttribute('data-switch-tpl');
            if (!next) return;
            document.documentElement.setAttribute('data-tpl', next);
            btns.forEach(function(b){ b.classList.toggle('is-active', b === btn); });
            var inp = document.getElementById('inlineTplInput');
            if (inp) inp.value = next;
            try {
              var u = new URL(window.location.href);
              u.searchParams.set('tpl', next);
              window.history.replaceState({}, '', u.toString());
            } catch (e) {}
          });
        });
      }

      // Interactive Neural Network Layer Inspector
      var nnInfo = {
        input: ['لایه ورودی: متن، تصویر، PDF و JSON هوش مصنوعی', 'INPUT // 5 TYPES'],
        parse: ['لایه پردازش: فرمول ریاضی KaTeX، قطعه کد چپ‌چین و جدول بردردار', 'PARSER // RTL+LTR'],
        score: ['لایه سنجش: جمع خودکار بارم ۲۰ نمره‌ای و تولید کلید پاسخ', 'AUTO-SCORE // 20.0'],
        export: ['لایه خروجی: فایل Word (.docx)، PDF دقیق A4 و پاسخ‌برگ کنکوری', 'EXPORT // 600 DPI']
      };
      document.querySelectorAll('.nn-node').forEach(function(node){
        node.addEventListener('click', function(){
          var key = node.getAttribute('data-nn-layer') || 'export';
          var pair = nnInfo[key] || nnInfo.export;
          var tEl = document.getElementById('nnReadoutTitle');
          var mEl = document.getElementById('nnReadoutMetric');
          if (tEl) tEl.textContent = pair[0];
          if (mEl) mEl.textContent = pair[1];
        });
      });

      // Interactive 4-Tab Playground
      var labTabs = document.querySelectorAll('[data-lab-tab]');
      var labPanels = document.querySelectorAll('[data-lab-panel]');
      labTabs.forEach(function(btn){
        btn.addEventListener('click', function(){
          var id = btn.getAttribute('data-lab-tab');
          labTabs.forEach(function(b){ b.classList.toggle('is-active', b === btn); });
          labPanels.forEach(function(p){ p.classList.toggle('is-active', p.getAttribute('data-lab-panel') === id); });
        });
      });

      // Tab 1: A4 Simulator
      document.querySelectorAll('[data-a4-group]').forEach(function(grp){
        var type = grp.getAttribute('data-a4-group');
        grp.querySelectorAll('.lab-chip').forEach(function(ch){
          ch.addEventListener('click', function(){
            grp.querySelectorAll('.lab-chip').forEach(function(c){ c.classList.toggle('is-on', c === ch); });
            var val = ch.getAttribute('data-val') || '';
            if (type === 'header') {
              var hdr = document.getElementById('miniA4Hdr');
              if (hdr) hdr.className = 'mini-a4-hdr' + (val === 'modern' ? ' style-modern' : (val === 'tech' ? ' style-tech' : ''));
            } else if (type === 'repeat') {
              var tag = document.getElementById('miniA4RepeatTag');
              if (tag) tag.textContent = 'تکرار: ' + val;
            } else if (type === 'grader') {
              var row = document.getElementById('miniA4GraderRow');
              if (row) {
                if (val === 'none') {
                  row.style.display = 'none';
                } else if (val === 'single') {
                  row.style.display = 'grid';
                  row.style.gridTemplateColumns = '1fr';
                  row.innerHTML = '<span style="text-align:center;">نمره و امضای مصحح: ..............................</span>';
                } else {
                  row.style.display = 'grid';
                  row.style.gridTemplateColumns = '1fr 1fr';
                  row.innerHTML = '<span>نمره مصحح اول و امضا: ................</span><span>نمره مصحح دوم و امضا: ................</span>';
                }
              }
            }
          });
        });
      });

      // Tab 2: Live AI JSON Converter
      var jsonSamples = {
        mcq: JSON.stringify({question_type:'multiple_choice',question_text:'کدام تگ HTML برای تعریف عنوان اصلی صفحه استفاده می‌شود؟',options:['<h1>','<p>','<div>','<span>'],correct_answer:'<h1>',score:1}, null, 2),
        tf: JSON.stringify({question_type:'true_false',question_text:'در زبان SQL دستور SELECT برای خواندن اطلاعات از جدول به کار می‌رود.',correct_answer:'صحیح',score:0.5}, null, 2),
        desc: JSON.stringify({question_type:'descriptive',question_text:'تفاوت حافظه RAM و حافظه جانبی (SSD) را در دو مورد بنویسید.',correct_answer:'RAM فرار و پرسرعت است؛ SSD دائمی است.',answer_lines:3,score:2}, null, 2)
      };
      var jsonInput = document.getElementById('labJsonInput');
      var jsonPrev = document.getElementById('labJsonPreview');
      function renderJsonPreview() {
        if (!jsonInput || !jsonPrev) return;
        try {
          var obj = JSON.parse(jsonInput.value);
          var opts = Array.isArray(obj.options) ? '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px;">' + obj.options.map(function(o, i){ return '<div style="padding:6px 10px;border:1px solid var(--lp-border);border-radius:6px;">' + (i + 1) + ') ' + String(o).replace(/</g,'&lt;') + '</div>'; }).join('') + '</div>' : '';
          jsonPrev.innerHTML = '<div style="font-weight:800;color:var(--lp-pri);margin-bottom:6px;">پیش‌نمایش زنده سؤال واردشده (' + (obj.score || 1) + ' نمره)</div><div>' + String(obj.question_text || '').replace(/</g,'&lt;') + '</div>' + opts + '<div style="margin-top:10px;font-size:12px;color:var(--lp-sec);font-weight:700;">کلید پاسخ: ' + String(obj.correct_answer || '—').replace(/</g,'&lt;') + '</div>';
        } catch (err) {
          jsonPrev.innerHTML = '<div style="color:#EF4444;font-weight:700;">فرمت JSON معتبر نیست — لطفاً ساختار براکت و کاما را بررسی کنید.</div>';
        }
      }
      if (jsonInput) {
        jsonInput.value = jsonSamples.mcq;
        renderJsonPreview();
        document.querySelectorAll('[data-jpreset]').forEach(function(btn){
          btn.addEventListener('click', function(){
            document.querySelectorAll('[data-jpreset]').forEach(function(b){ b.classList.toggle('is-on', b === btn); });
            var k = btn.getAttribute('data-jpreset') || 'mcq';
            jsonInput.value = jsonSamples[k] || jsonSamples.mcq;
            renderJsonPreview();
          });
        });
        var parseBtn = document.getElementById('labParseJsonBtn');
        if (parseBtn) parseBtn.addEventListener('click', renderJsonPreview);
        var copyBtn = document.getElementById('labCopyJsonBtn');
        if (copyBtn) copyBtn.addEventListener('click', function(){
          try { navigator.clipboard.writeText(jsonInput.value); copyBtn.textContent = 'کپی شد!'; setTimeout(function(){ copyBtn.textContent = 'کپی JSON'; }, 1400); } catch (e) {}
        });
      }

      // Tab 3: Searchable Bank
      var bankData = [
        {cat:'کامپیوتر / پایتون', score:'۱.۵ نمره', q:'خروجی حلقه for i in range(1, 5): print(i * 2) چیست؟'},
        {cat:'ریاضی متوسطه', score:'۲ نمره', q:'معادله درجه دوم x² - 5x + 6 = 0 را به روش تجزیه حل کنید.'},
        {cat:'شبکه و سخت‌افزار', score:'۱ نمره', q:'وظیفه پروتکل DNS در شبکه اینترنت چیست و روی چه پورتی کار می‌کند؟'},
        {cat:'زبان انگلیسی', score:'۰.۵ نمره', q:'کدام گزینه جمله She ___ to school every day را کامل می‌کند؟ (go / goes)'}
      ];
      var bankListEl = document.getElementById('labBankList');
      var bankSearchEl = document.getElementById('labBankSearch');
      function renderBank(q) {
        if (!bankListEl) return;
        var term = String(q || '').trim().toLowerCase();
        var rows = bankData.filter(function(item){ return !term || (item.cat + ' ' + item.q).toLowerCase().indexOf(term) !== -1; });
        bankListEl.innerHTML = rows.length ? rows.map(function(item){
          return '<div class="lab-bank-item"><div><div style="font-size:11px;font-weight:800;color:var(--lp-pri);">' + item.cat + ' · ' + item.score + '</div><div style="font-size:13px;margin-top:4px;">' + item.q + '</div></div><button type="button" class="lab-chip" data-copy-q="' + item.q.replace(/"/g,'&quot;') + '">کپی</button></div>';
        }).join('') : '<div style="font-size:12.5px;color:var(--lp-muted);">موردی با این عبارت پیدا نشد.</div>';
        bankListEl.querySelectorAll('[data-copy-q]').forEach(function(b){
          b.addEventListener('click', function(){
            try { navigator.clipboard.writeText(b.getAttribute('data-copy-q') || ''); b.textContent = 'کپی شد'; setTimeout(function(){ b.textContent = 'کپی'; }, 1200); } catch (e) {}
          });
        });
      }
      if (bankListEl) {
        renderBank('');
        if (bankSearchEl) bankSearchEl.addEventListener('input', function(){ renderBank(bankSearchEl.value); });
      }

      // Tab 4: Export Inspector
      var expData = {
        docx: '<strong>خروجی Word استاندارد (.docx و .doc):</strong><br>تولید مستقیم فایل قابل ویرایش با کادر میلی‌متری A4، راست‌به‌چپ استاندارد فارسی، چپ‌چین خودکار قطعات کد و فرمول، و بدون به‌هم‌ریختگی جداول در تمام نسخه‌های Microsoft Word.',
        pdf: '<strong>چاپ و PDF دقیق A4:</strong><br>کنترل کامل حاشیه‌ها، صفحه‌بندی بدون بریدگی وسط سؤال، تکرار هوشمند سربرگ در صفحات دلخواه و پشتیبانی از فونت‌های B Mitra، B Nazanin و Vazirmatn.',
        key: '<strong>کلید پاسخ تستی و تشریحی:</strong><br>تولید خودکار کلید نهایی آزمون همراه با بارم هر سؤال و توضیح پاسخ برای تحویل به دفتر مدرسه یا آرشیو دبیر.',
        sheet: '<strong>پاسخ‌برگ کنکوری و تشریحی دانش‌آموز:</strong><br>پاسخ‌برگ تستی اپتیکال شماره‌دار (گزینه‌های ۱ تا ۴) و پاسخ‌برگ تشریحی خط‌کشی‌شده آماده چاپ مجزا.'
      };
      var expPrev = document.getElementById('labExportPreview');
      if (expPrev) {
        expPrev.innerHTML = expData.docx;
        document.querySelectorAll('[data-exp]').forEach(function(btn){
          btn.addEventListener('click', function(){
            document.querySelectorAll('[data-exp]').forEach(function(b){ b.classList.toggle('is-on', b === btn); });
            var k = btn.getAttribute('data-exp') || 'docx';
            expPrev.innerHTML = expData[k] || expData.docx;
          });
        });
      }

      // Specialized Tools Bento Interactions
      var qTypeBox = document.getElementById('stoolsQTypes');
      var qHintEl = document.getElementById('stoolsQHint');
      if (qTypeBox) {
        qTypeBox.querySelectorAll('.stools-qbtn').forEach(function(btn){
          btn.addEventListener('click', function(){
            qTypeBox.querySelectorAll('.stools-qbtn').forEach(function(b){ b.classList.toggle('is-on', b === btn); });
            if (qHintEl) qHintEl.textContent = btn.getAttribute('data-qtype') || '';
          });
        });
      }
      var btnPar = document.getElementById('stoolsBtnParabola');
      var btnWav = document.getElementById('stoolsBtnWave');
      var svgPar = document.getElementById('stoolsSvgParabola');
      var svgWav = document.getElementById('stoolsSvgWave');
      var fLbl = document.getElementById('stoolsFormulaLbl');
      if (btnPar && btnWav) {
        btnPar.addEventListener('click', function(){
          btnPar.classList.add('is-on'); btnWav.classList.remove('is-on');
          if (svgPar) svgPar.style.display = '';
          if (svgWav) svgWav.style.display = 'none';
          if (fLbl) fLbl.textContent = 'y = x² - 4x + 3';
        });
        btnWav.addEventListener('click', function(){
          btnWav.classList.add('is-on'); btnPar.classList.remove('is-on');
          if (svgPar) svgPar.style.display = 'none';
          if (svgWav) svgWav.style.display = '';
          if (fLbl) fLbl.textContent = 'y = 2·sin(ωt)';
        });
      }
      var bankListWrap = document.getElementById('stoolsBankList');
      var bankCntEl = document.getElementById('stoolsBankCount');
      if (bankListWrap) {
        bankListWrap.querySelectorAll('.stools-bank-row').forEach(function(row){
          row.addEventListener('click', function(){
            var on = row.classList.toggle('is-on');
            row.setAttribute('data-bank-sel', on ? '1' : '0');
            var firstSpan = row.querySelector('span');
            if (firstSpan) firstSpan.textContent = (on ? '✓ ' : '○ ') + firstSpan.textContent.replace(/^[✓○]\s*/, '');
            var c = bankListWrap.querySelectorAll('.stools-bank-row.is-on').length;
            var faN = ['۰','۱','۲','۳'][c] || String(c);
            if (bankCntEl) bankCntEl.textContent = c > 0 ? (faN + ' دسته درسی برای افزودن به برگه انتخاب شد') : 'روی هر درس کلیک کنید تا انتخاب شود';
          });
        });
      }
      var bubWrap = document.getElementById('stoolsBubbles');
      if (bubWrap) {
        bubWrap.querySelectorAll('[data-brow]').forEach(function(row){
          row.querySelectorAll('.stools-bubble').forEach(function(b){
            b.addEventListener('click', function(){
              row.querySelectorAll('.stools-bubble').forEach(function(x){ x.classList.toggle('is-on', x === b); });
            });
          });
        });
      }

      // Inline Edit Form Sync
      var inlineForm = document.getElementById('inlineSaveForm');
      if (inlineForm) {
        inlineForm.addEventListener('submit', function(){
          document.querySelectorAll('[data-inline-field]').forEach(function(el){
            var k = el.getAttribute('data-inline-field');
            var hidden = document.getElementById('inlineField_' + k);
            if (hidden) hidden.value = (el.textContent || '').trim();
          });
        });
      }
    })();
  </script>
</body>
</html>
`;
