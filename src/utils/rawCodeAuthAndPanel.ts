import { APP_FAVICON_DATA_URI } from './faviconAsset';

const ADMIN_PBKDF2_HASH =
  'pbkdf2$tarrah_soal_php_admin_v33_9f2a4c$7bfe3b2ce64274b12e3c2ef0206268aaf293db92b71abf1123724196fd50944d';

export const AUTH_PHP = `<?php
// هسته احراز هویت، تفکیک کاربران، بانک عمومی، اشتراک همکاران، فضای ۱۰۰ مگابایتی و ۱۵ آواتار

if (!defined('TARRAH_SESSION_TTL_SECONDS')) {
    define('TARRAH_SESSION_TTL_SECONDS', 86400 * 14); // ۱۴ روز (بیش از حداقل ۷۲ ساعت)
}
if (!defined('TARRAH_REM_COOKIE')) {
    define('TARRAH_REM_COOKIE', 'tarrah_rem_v1');
}
function auth_is_https(): bool {
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || ((int)($_SERVER['SERVER_PORT'] ?? 80) === 443)
        || (strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https');
}
function auth_set_remember_cookie(string $token, int $expiresTs): void {
    if (headers_sent()) return;
    @setcookie(TARRAH_REM_COOKIE, $token, [
        'expires' => $expiresTs,
        'path' => '/',
        'httponly' => true,
        'secure' => auth_is_https(),
        'samesite' => 'Lax',
    ]);
    $_COOKIE[TARRAH_REM_COOKIE] = $token;
}
function auth_clear_remember_cookie(): void {
    if (!headers_sent()) {
        @setcookie(TARRAH_REM_COOKIE, '', [
            'expires' => time() - 42000,
            'path' => '/',
            'httponly' => true,
            'secure' => auth_is_https(),
            'samesite' => 'Lax',
        ]);
    }
    unset($_COOKIE[TARRAH_REM_COOKIE]);
}

if (session_status() === PHP_SESSION_NONE) {
    @ini_set('session.gc_maxlifetime', (string)TARRAH_SESSION_TTL_SECONDS);
    @ini_set('session.cookie_lifetime', (string)TARRAH_SESSION_TTL_SECONDS);
    session_set_cookie_params([
        'lifetime' => TARRAH_SESSION_TTL_SECONDS,
        'path' => '/',
        'httponly' => true,
        'secure' => auth_is_https(),
        'samesite' => 'Lax',
    ]);
    session_start();
}

if (!defined('TARRAH_DEFAULT_QUOTA_BYTES')) {
    define('TARRAH_DEFAULT_QUOTA_BYTES', 10 * 1024 * 1024); // 10 MB (Free plan)
}
if (!defined('TARRAH_MAX_SINGLE_UPLOAD_BYTES')) {
    define('TARRAH_MAX_SINGLE_UPLOAD_BYTES', 10 * 1024 * 1024); // 10 MB per file
}
function auth_plan_default_quota_bytes(string $plan): int {
    if ($plan === 'vip') return 100 * 1024 * 1024;
    if ($plan === 'pro') return 50 * 1024 * 1024;
    return 10 * 1024 * 1024;
}
if (!defined('TARRAH_ADMIN_HASH_DEFAULT')) {
    define('TARRAH_ADMIN_HASH_DEFAULT', '${ADMIN_PBKDF2_HASH}');
}

function auth_normalize_digits($str) {
    $fa = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹','٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
    $en = ['0','1','2','3','4','5','6','7','8','9','0','1','2','3','4','5','6','7','8','9'];
    return str_replace($fa, $en, (string)$str);
}

function auth_format_persian_title_digits($str) {
    $s = (string)$str;
    if ($s === '') return '';
    return preg_replace_callback('/[A-Za-z][A-Za-z0-9_]*|[0-9]+|[٠-٩]+/u', function($m) {
        if (preg_match('/^[A-Za-z]/', $m[0])) return $m[0];
        $en = ['0','1','2','3','4','5','6','7','8','9','٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
        $fa = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹','۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'];
        return str_replace($en, $fa, $m[0]);
    }, $s);
}

function auth_normalize_mobile($raw) {
    $d = preg_replace('/[^0-9]/', '', auth_normalize_digits($raw));
    if (strlen($d) === 12 && substr($d, 0, 2) === '98') {
        $d = '0' . substr($d, 2);
    } elseif (strlen($d) === 10 && substr($d, 0, 1) === '9') {
        $d = '0' . $d;
    }
    return preg_match('/^09[0-9]{9}$/', $d) ? $d : '';
}

function auth_normalize_email($raw) {
    $e = strtolower(trim((string)$raw));
    return filter_var($e, FILTER_VALIDATE_EMAIL) ? $e : '';
}

function auth_normalize_national_code($raw) {
    $d = preg_replace('/[^0-9]/', '', auth_normalize_digits($raw));
    return preg_match('/^[0-9]{10}$/', $d) ? $d : '';
}

function auth_normalize_username($raw) {
    return strtolower(trim((string)$raw));
}

function auth_hash_password($plain) {
    return password_hash((string)$plain, PASSWORD_DEFAULT);
}

function auth_verify_password($plain, $stored) {
    $plain = (string)$plain;
    $stored = (string)$stored;
    if ($stored === '') return false;
    if (strpos($stored, 'pbkdf2$') === 0) {
        $parts = explode('$', $stored);
        if (count($parts) !== 3) return false;
        $derived = hash_pbkdf2('sha256', $plain, $parts[1], 100000, 64, false);
        return hash_equals($parts[2], $derived);
    }
    return password_verify($plain, $stored);
}

function auth_csrf_token() {
    if (empty($_SESSION['tarrah_csrf_token'])) {
        $_SESSION['tarrah_csrf_token'] = bin2hex(random_bytes(32));
    }
    return (string)$_SESSION['tarrah_csrf_token'];
}

function auth_csrf_field() {
    return '<input type="hidden" name="csrf_token" value="' . htmlspecialchars(auth_csrf_token(), ENT_QUOTES, 'UTF-8') . '">';
}

function auth_verify_csrf() {
    $sent = (string)($_POST['csrf_token'] ?? $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
    $expected = (string)($_SESSION['tarrah_csrf_token'] ?? '');
    return $sent !== '' && $expected !== '' && hash_equals($expected, $sent);
}

function auth_e($s) {
    return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8');
}

function auth_format_bytes_fa($bytes) {
    $b = max(0, (float)$bytes);
    if ($b < 1024) return jalali_digits_fa((string)(int)$b) . ' بایت';
    if ($b < 1024 * 1024) return jalali_digits_fa(number_format($b / 1024, 1)) . ' کیلوبایت';
    if ($b >= 1000 * 1024 * 1024) {
        $gb = $b / (1024 * 1024 * 1024);
        if ($gb >= 0.97 && $gb <= 1.03) return jalali_digits_fa('1') . ' گیگابایت';
        $formatted = rtrim(rtrim(number_format($gb, 2), '0'), '.');
        return jalali_digits_fa($formatted) . ' گیگابایت';
    }
    $mb = $b / (1024 * 1024);
    $formattedMb = ($mb >= 10 && abs($mb - round($mb)) < 0.05)
        ? (string)(int)round($mb)
        : rtrim(rtrim(number_format($mb, 2), '0'), '.');
    return jalali_digits_fa($formattedMb) . ' مگابایت';
}

function auth_plan_label($plan, $isAdmin = false) {
    if ($isAdmin) return 'مدیر کل';
    if ($plan === 'vip') return 'ویژه';
    if ($plan === 'pro') return 'حرفه‌ای';
    return 'رایگان';
}

function auth_teacher_plan_badge($plan, $role = 'teacher') {
    if ($role === 'super_admin') {
        return '<span class="plan-badge plan-badge-admin">مدیر کل</span>';
    }
    if ($plan === 'vip') {
        return '<span class="plan-badge plan-badge-vip">پلن ویژه</span>';
    }
    if ($plan === 'pro') {
        return '<span class="plan-badge plan-badge-pro">پلن حرفه‌ای</span>';
    }
    return '<span class="plan-badge plan-badge-free">معلم عادی (رایگان)</span>';
}

function tarrah_exam_grade_options() {
    return ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم', 'هفتم', 'هشتم', 'نهم', 'دهم', 'یازدهم', 'دوازدهم'];
}

function tarrah_exam_term_options() {
    return ['مستمر اول', 'پایانی اول', 'مستمر دوم', 'پایانی دوم', 'شهریور'];
}

function tarrah_exam_track_options() {
    return ['دوره اول دبستان', 'دوره دوم دبستان', 'متوسطه اول', 'متوسطه دوم', 'هنرستان'];
}

function tarrah_normalize_exam_grade($raw) {
    $t = trim((string)$raw);
    if ($t === '') return '';
    $t = auth_normalize_digits($t);
    $t = preg_replace('/^(?:پایه|مقطع|کلاس)\\s+/u', '', $t);
    $t = trim(preg_replace('/\\s+/u', ' ', (string)$t));
    $map = [
        '1' => 'اول', 'اول' => 'اول', 'یکم' => 'اول',
        '2' => 'دوم', 'دوم' => 'دوم',
        '3' => 'سوم', 'سوم' => 'سوم',
        '4' => 'چهارم', 'چهارم' => 'چهارم',
        '5' => 'پنجم', 'پنجم' => 'پنجم',
        '6' => 'ششم', 'ششم' => 'ششم',
        '7' => 'هفتم', 'هفتم' => 'هفتم',
        '8' => 'هشتم', 'هشتم' => 'هشتم',
        '9' => 'نهم', 'نهم' => 'نهم',
        '10' => 'دهم', 'دهم' => 'دهم',
        '11' => 'یازدهم', 'یازدهم' => 'یازدهم',
        '12' => 'دوازدهم', 'دوازدهم' => 'دوازدهم',
    ];
    return $map[$t] ?? (in_array($t, tarrah_exam_grade_options(), true) ? $t : '');
}

function tarrah_normalize_exam_term($raw) {
    $t = trim((string)$raw);
    if ($t === '') return '';
    $t = str_replace(['1', '2', '۱', '۲', 'ي', 'ك'], ['اول', 'دوم', 'اول', 'دوم', 'ی', 'ک'], $t);
    $t = trim(preg_replace('/\\s+/u', ' ', $t));
    $map = [
        'مستمر اول' => 'مستمر اول', 'مستمراول' => 'مستمر اول', 'مستمر نوبت اول' => 'مستمر اول',
        'پایانی اول' => 'پایانی اول', 'پایانیاول' => 'پایانی اول', 'نوبت اول' => 'پایانی اول', 'ترم اول' => 'پایانی اول', 'ترم یک' => 'پایانی اول',
        'مستمر دوم' => 'مستمر دوم', 'مستمردوم' => 'مستمر دوم', 'مستمر نوبت دوم' => 'مستمر دوم',
        'پایانی دوم' => 'پایانی دوم', 'پایانیدوم' => 'پایانی دوم', 'نوبت دوم' => 'پایانی دوم', 'ترم دوم' => 'پایانی دوم', 'ترم دو' => 'پایانی دوم',
        'شهریور' => 'شهریور', 'شهریور ماه' => 'شهریور', 'امتحانات شهریور' => 'شهریور',
    ];
    return $map[$t] ?? (in_array($t, tarrah_exam_term_options(), true) ? $t : '');
}

function tarrah_normalize_exam_track($raw) {
    $t = trim((string)$raw);
    if ($t === '') return '';
    $t = str_replace(['1', '2', '۱', '۲', 'ي', 'ك'], ['اول', 'دوم', 'اول', 'دوم', 'ی', 'ک'], $t);
    $t = trim(preg_replace('/\\s+/u', ' ', $t));
    $map = [
        'دوره اول دبستان' => 'دوره اول دبستان', 'دبستان اول' => 'دوره اول دبستان', 'ابتدایی اول' => 'دوره اول دبستان',
        'دوره دوم دبستان' => 'دوره دوم دبستان', 'دبستان دوم' => 'دوره دوم دبستان', 'ابتدایی دوم' => 'دوره دوم دبستان',
        'متوسطه اول' => 'متوسطه اول', 'دوره اول متوسطه' => 'متوسطه اول',
        'متوسطه دوم' => 'متوسطه دوم', 'دوره دوم متوسطه' => 'متوسطه دوم',
        'هنرستان' => 'هنرستان', 'هرستان' => 'هنرستان', 'فنی و حرفه‌ای' => 'هنرستان', 'فنی حرفه ای' => 'هنرستان', 'کاردانش' => 'هنرستان',
    ];
    return $map[$t] ?? (in_array($t, tarrah_exam_track_options(), true) ? $t : '');
}

function auth_today_jalali_full() {
    list($jy, $jm, $jd) = gregorian_to_jalali((int)date('Y'), (int)date('n'), (int)date('j'));
    $months = [1=>'فروردین',2=>'اردیبهشت',3=>'خرداد',4=>'تیر',5=>'مرداد',6=>'شهریور',7=>'مهر',8=>'آبان',9=>'آذر',10=>'دی',11=>'بهمن',12=>'اسفند'];
    $days = ['Sun'=>'یکشنبه','Mon'=>'دوشنبه','Tue'=>'سه‌شنبه','Wed'=>'چهارشنبه','Thu'=>'پنجشنبه','Fri'=>'جمعه','Sat'=>'شنبه'];
    $dow = $days[date('D')] ?? '';
    return trim($dow . ' ' . jalali_digits_fa((string)$jd) . ' ' . ($months[$jm] ?? '') . ' ' . jalali_digits_fa((string)$jy));
}

if (!function_exists('auth_format_jalali_datetime')) {
    function auth_format_jalali_datetime($raw, $withTime = true) {
        $s = trim((string)$raw);
        if ($s === '') return '—';
        if (preg_match('/^(\\d{4})[-\\/](\\d{1,2})[-\\/](\\d{1,2})(?:[T\\s]+(\\d{1,2}):(\\d{2}))?/', $s, $m)) {
            $y = (int)$m[1]; $mo = (int)$m[2]; $d = (int)$m[3];
            $timePart = ($withTime && isset($m[4]) && $m[4] !== '') ? (' · ' . str_pad((string)(int)$m[4], 2, '0', STR_PAD_LEFT) . ':' . $m[5]) : '';
            if ($y >= 1300 && $y <= 1599) {
                return jalali_digits_fa($y . '/' . str_pad((string)$mo, 2, '0', STR_PAD_LEFT) . '/' . str_pad((string)$d, 2, '0', STR_PAD_LEFT) . $timePart);
            }
            if ($y >= 1900 && function_exists('gregorian_to_jalali')) {
                list($jy, $jm, $jd) = gregorian_to_jalali($y, $mo, $d);
                return jalali_digits_fa($jy . '/' . str_pad((string)$jm, 2, '0', STR_PAD_LEFT) . '/' . str_pad((string)$jd, 2, '0', STR_PAD_LEFT) . $timePart);
            }
        }
        $ts = @strtotime($s);
        if ($ts !== false && $ts > 0 && function_exists('gregorian_to_jalali')) {
            list($jy, $jm, $jd) = gregorian_to_jalali((int)date('Y', $ts), (int)date('n', $ts), (int)date('j', $ts));
            $timePart = $withTime ? (' · ' . date('H:i', $ts)) : '';
            return jalali_digits_fa($jy . '/' . str_pad((string)$jm, 2, '0', STR_PAD_LEFT) . '/' . str_pad((string)$jd, 2, '0', STR_PAD_LEFT) . $timePart);
        }
        return jalali_digits_fa($s);
    }
}

function auth_init_schema($pdo, $driver) {
    $authSchemaReady = false;
    try {
        $chkSt = $pdo->query("SELECT meta_key, meta_val FROM app_meta WHERE meta_key IN ('auth_schema_ver', 'admin_user_id')")->fetchAll();
        $chkMap = [];
        foreach ($chkSt as $cr) {
            $chkMap[(string)$cr['meta_key']] = (string)$cr['meta_val'];
        }
        if (($chkMap['auth_schema_ver'] ?? '') === 'v0.77.0') {
            $authSchemaReady = true;
            if (!empty($chkMap['admin_user_id'])) {
                $GLOBALS['TARRAH_ADMIN_ID_CACHED'] = (int)$chkMap['admin_user_id'];
            }
        }
    } catch (Throwable $ignore) {}
    if ($authSchemaReady) {
        return (int)($GLOBALS['TARRAH_ADMIN_ID_CACHED'] ?? 1);
    }
    $autoInc = ($driver === 'mysql') ? 'INT AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
    $longText = ($driver === 'mysql') ? 'LONGTEXT' : 'TEXT';

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS app_meta (
            meta_key VARCHAR(100) PRIMARY KEY,
            meta_val VARCHAR(255) NOT NULL DEFAULT ''
        )
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS saved_bank_presets (
            id {$autoInc},
            user_id INT NOT NULL,
            name VARCHAR(255) NOT NULL,
            header_json {$longText} NOT NULL,
            questions_json {$longText} NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    ");
    try { $pdo->exec("CREATE INDEX idx_saved_bank_presets_user ON saved_bank_presets (user_id)"); } catch (Throwable $ignore) {}

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS users (
            id {$autoInc},
            username VARCHAR(60) NOT NULL DEFAULT '',
            password_hash VARCHAR(255) NOT NULL DEFAULT '',
            first_name VARCHAR(80) NOT NULL DEFAULT '',
            last_name VARCHAR(80) NOT NULL DEFAULT '',
            mobile VARCHAR(20) NOT NULL DEFAULT '',
            email VARCHAR(120) NOT NULL DEFAULT '',
            national_code VARCHAR(15) NOT NULL DEFAULT '',
            job_title VARCHAR(100) NOT NULL DEFAULT 'دبیر',
            school_name VARCHAR(150) NOT NULL DEFAULT '',
            avatar_id VARCHAR(30) NOT NULL DEFAULT 'avatar-1',
            custom_avatar_url VARCHAR(255) NOT NULL DEFAULT '',
            role VARCHAR(20) NOT NULL DEFAULT 'teacher',
            plan VARCHAR(20) NOT NULL DEFAULT 'free',
            storage_quota_bytes BIGINT NOT NULL DEFAULT 10485760,
            header_prefs_json TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS verification_codes (
            id {$autoInc},
            purpose VARCHAR(40) NOT NULL,
            target VARCHAR(140) NOT NULL,
            code_hash VARCHAR(128) NOT NULL,
            expires_at DATETIME NOT NULL,
            used TINYINT NOT NULL DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS colleague_shares (
            id {$autoInc},
            owner_user_id INT NOT NULL,
            target_national_code VARCHAR(15) NOT NULL,
            scope VARCHAR(20) NOT NULL DEFAULT 'all',
            exam_id INT DEFAULT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS user_uploads (
            id {$autoInc},
            user_id INT NOT NULL,
            original_name VARCHAR(200) NOT NULL,
            stored_name VARCHAR(255) NOT NULL,
            mime_type VARCHAR(80) NOT NULL,
            size_bytes INT NOT NULL DEFAULT 0,
            category VARCHAR(20) NOT NULL DEFAULT 'image',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS auth_sessions (
            id {$autoInc},
            user_id INT NOT NULL,
            token_hash VARCHAR(128) NOT NULL,
            expires_at BIGINT NOT NULL DEFAULT 0,
            created_at BIGINT NOT NULL DEFAULT 0,
            updated_at BIGINT NOT NULL DEFAULT 0
        )
    ");

    foreach ([
        "ALTER TABLE users ADD COLUMN header_prefs_json TEXT",
        "ALTER TABLE exams ADD COLUMN owner_user_id INT NOT NULL DEFAULT 0",
        "ALTER TABLE exams ADD COLUMN is_public TINYINT NOT NULL DEFAULT 0",
        "ALTER TABLE exams ADD COLUMN usage_count INT NOT NULL DEFAULT 0",
        "ALTER TABLE exams ADD COLUMN header_repeat_mode VARCHAR(20) NOT NULL DEFAULT 'first'",
        "ALTER TABLE exams ADD COLUMN grader_row_mode VARCHAR(20) NOT NULL DEFAULT 'double'",
        "ALTER TABLE exams ADD COLUMN exam_grade VARCHAR(60) NOT NULL DEFAULT ''",
        "ALTER TABLE exams ADD COLUMN exam_term VARCHAR(60) NOT NULL DEFAULT ''",
        "ALTER TABLE exams ADD COLUMN exam_track VARCHAR(60) NOT NULL DEFAULT ''",
        "ALTER TABLE question_bank ADD COLUMN owner_user_id INT NOT NULL DEFAULT 0",
        "ALTER TABLE question_bank ADD COLUMN is_public TINYINT NOT NULL DEFAULT 0",
        "ALTER TABLE question_bank ADD COLUMN usage_count INT NOT NULL DEFAULT 0",
    ] as $mig) {
        try { $pdo->exec($mig); } catch (Throwable $ignore) {}
    }

    // ایجاد یا همگام‌سازی حساب مدیر کل (rostami)
    $adminUsername = strtolower(trim((string)(getenv('SUPER_ADMIN_USERNAME') ?: 'rostami')));
    if ($adminUsername === '') $adminUsername = 'rostami';
    $envAdminPass = getenv('SUPER_ADMIN_PASSWORD');
    $adminHash = ($envAdminPass !== false && trim((string)$envAdminPass) !== '')
        ? auth_hash_password((string)$envAdminPass)
        : TARRAH_ADMIN_HASH_DEFAULT;

    $stmt = $pdo->prepare("SELECT * FROM users WHERE LOWER(username) = ? LIMIT 1");
    $stmt->execute([$adminUsername]);
    $adminRow = $stmt->fetch();

    if (!$adminRow) {
        $ins = $pdo->prepare("
            INSERT INTO users (
                username, password_hash, first_name, last_name, job_title, school_name,
                avatar_id, role, plan, storage_quota_bytes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'super_admin', 'pro', 107374182400)
        ");
        $ins->execute([
            $adminUsername,
            $adminHash,
            'مدیر کل',
            'رستمی',
            'مدیر کل سامانه طراح سوال',
            'مدیریت مرکزی',
            'avatar-1',
        ]);
        $adminId = (int)$pdo->lastInsertId();
    } else {
        $adminId = (int)$adminRow['id'];
        if (($adminRow['role'] ?? '') !== 'super_admin' || ($adminRow['plan'] ?? '') !== 'pro') {
            $pdo->prepare("UPDATE users SET role = 'super_admin', plan = 'pro', storage_quota_bytes = 107374182400 WHERE id = ?")
                ->execute([$adminId]);
        }
        if ($envAdminPass !== false && trim((string)$envAdminPass) !== '') {
            $pdo->prepare("UPDATE users SET password_hash = ? WHERE id = ?")->execute([$adminHash, $adminId]);
        }
    }

    // اختصاص آزمون‌های آماده اولیه (بدون مالک) به مدیر کل و انتشار در بانک سوالات عمومی
    $pdo->prepare("UPDATE exams SET owner_user_id = ?, is_public = 1 WHERE owner_user_id IS NULL OR owner_user_id = 0")
        ->execute([$adminId]);
    $pdo->prepare("UPDATE question_bank SET owner_user_id = ?, is_public = 1 WHERE owner_user_id IS NULL OR owner_user_id = 0")
        ->execute([$adminId]);

    // ایجاد ایندکس‌های ضروری برای سرعت بالای کوئری‌ها در MySQL و SQLite (فقط یک‌بار هنگام ارتقای نسخه)
    $idxSqlList = [
        "CREATE INDEX idx_exams_owner_pub ON exams (owner_user_id, is_public)",
        "CREATE INDEX idx_questions_exam_order ON questions (exam_id, sort_order, id)",
        "CREATE INDEX idx_qbank_owner_pub ON question_bank (owner_user_id, is_public)",
        "CREATE INDEX idx_shares_target ON colleague_shares (target_national_code, owner_user_id)",
        "CREATE INDEX idx_shares_owner ON colleague_shares (owner_user_id)",
        "CREATE INDEX idx_users_username ON users (username)",
        "CREATE INDEX idx_users_mobile ON users (mobile)",
        "CREATE INDEX idx_users_natcode ON users (national_code)",
        "CREATE INDEX idx_uploads_user ON user_uploads (user_id)",
        "CREATE INDEX idx_verif_lookup ON verification_codes (purpose, target, used)",
        "CREATE INDEX idx_auth_sessions_token ON auth_sessions (token_hash)",
        "CREATE INDEX idx_auth_sessions_user ON auth_sessions (user_id)",
    ];
    foreach ($idxSqlList as $idxSql) {
        try { $pdo->exec($idxSql); } catch (Throwable $ignore) {}
    }

    $upDir = __DIR__ . '/uploads';
    if (!is_dir($upDir)) {
        @mkdir($upDir, 0755, true);
    }
    // ثبت نسخه ساختار دیتابیس تا در درخواست‌های بعدی هیچ کوئری DDL اجرا نشود
    try {
        if ($driver === 'mysql') {
            $pdo->prepare("INSERT INTO app_meta (meta_key, meta_val) VALUES ('schema_ver', ?), ('auth_schema_ver', ?), ('admin_user_id', ?) ON DUPLICATE KEY UPDATE meta_val = VALUES(meta_val)")
                ->execute(['v0.77.0', 'v0.77.0', (string)$adminId]);
        } else {
            $pdo->prepare("INSERT OR REPLACE INTO app_meta (meta_key, meta_val) VALUES ('schema_ver', ?), ('auth_schema_ver', ?), ('admin_user_id', ?)")
                ->execute(['v0.77.0', 'v0.77.0', (string)$adminId]);
        }
    } catch (Throwable $ignore) {}
    $GLOBALS['TARRAH_SCHEMA_READY'] = true;
    $GLOBALS['TARRAH_ADMIN_ID_CACHED'] = $adminId;
    return $adminId;
}

function auth_get_user_last_exam_id($pdo, $userId) {
    $uid = (int)$userId;
    if ($uid <= 0) return 0;
    $cookieKey = 'tarrah_last_exam_u_' . $uid;
    $cookieVal = isset($_COOKIE[$cookieKey]) ? (int)$_COOKIE[$cookieKey] : 0;
    if ($pdo instanceof PDO) {
        try {
            $st = $pdo->prepare("SELECT meta_val FROM app_meta WHERE meta_key = ? LIMIT 1");
            $st->execute(['last_exam_u_' . $uid]);
            $dbVal = (int)($st->fetchColumn() ?: 0);
            if ($dbVal > 0) return $dbVal;
        } catch (Throwable $ignore) {}
    }
    return $cookieVal;
}

function auth_set_user_last_exam_id($pdo, $userId, $examId) {
    $uid = (int)$userId;
    $eid = (int)$examId;
    if ($uid <= 0 || $eid <= 0) return;
    $_SESSION['tarrah_last_builder_exam_id'] = $eid;
    if (!headers_sent()) {
        @setcookie('tarrah_last_exam_u_' . $uid, (string)$eid, time() + 86400 * 60, '/');
    }
    if ($pdo instanceof PDO) {
        try {
            $driver = (string)$pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
            $key = 'last_exam_u_' . $uid;
            if ($driver === 'mysql') {
                $pdo->prepare("INSERT INTO app_meta (meta_key, meta_val) VALUES (?, ?) ON DUPLICATE KEY UPDATE meta_val = VALUES(meta_val)")
                    ->execute([$key, (string)$eid]);
            } else {
                $pdo->prepare("INSERT OR REPLACE INTO app_meta (meta_key, meta_val) VALUES (?, ?)")
                    ->execute([$key, (string)$eid]);
            }
        } catch (Throwable $ignore) {}
    }
}

function auth_user_full_name($user) {
    if (!is_array($user)) return 'کاربر';
    $fn = trim(((string)($user['first_name'] ?? '')) . ' ' . ((string)($user['last_name'] ?? '')));
    if ($fn !== '') return $fn;
    if (!empty($user['username'])) return (string)$user['username'];
    if (!empty($user['mobile'])) return (string)$user['mobile'];
    if (!empty($user['email'])) return (string)$user['email'];
    return 'دبیر جدید';
}

function current_user($pdo) {
    static $cached = false;
    if (!empty($GLOBALS['__API_AUTH_USER__']) && is_array($GLOBALS['__API_AUTH_USER__'])) {
        return $GLOBALS['__API_AUTH_USER__'];
    }
    if ($cached !== false) return $cached;
    $now = time();
    $uid = (int)($_SESSION['tarrah_user_id'] ?? 0);
    // Allow direct Bearer token / ?token= authentication for mobile API exports & media
    if ($uid <= 0) {
        $bHdr = (string)($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
        if ($bHdr === '' && function_exists('getallheaders')) {
            foreach (getallheaders() as $hk => $hv) {
                if (strtolower((string)$hk) === 'authorization') { $bHdr = (string)$hv; break; }
            }
        }
        $bTok = '';
        if (preg_match('/^Bearer\\s+(.+)$/i', trim($bHdr), $bm)) $bTok = trim($bm[1]);
        elseif (!empty($_GET['token'])) $bTok = trim((string)$_GET['token']);
        if ($bTok !== '' && preg_match('/^[a-f0-9]{32,128}$/i', $bTok)) {
            try {
                $tHashApi = hash('sha256', $bTok);
                $stApi = $pdo->prepare("SELECT u.* FROM user_api_tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ? LIMIT 1");
                $stApi->execute([$tHashApi]);
                $uApi = $stApi->fetch(PDO::FETCH_ASSOC);
                if ($uApi) {
                    $_SESSION['tarrah_user_id'] = (int)$uApi['id'];
                    $cached = $uApi;
                    return $cached;
                }
            } catch (Throwable $ignore) {}
        }
    }
    $remRaw = trim((string)($_COOKIE[TARRAH_REM_COOKIE] ?? ''));
    $remRow = null;

    if ($remRaw !== '' && preg_match('/^[a-f0-9]{32,128}$/', $remRaw)) {
        try {
            $tHash = hash('sha256', $remRaw);
            $stTok = $pdo->prepare("SELECT id, user_id, expires_at FROM auth_sessions WHERE token_hash = ? AND expires_at > ? LIMIT 1");
            $stTok->execute([$tHash, $now]);
            $remRow = $stTok->fetch() ?: null;
            if ($uid <= 0 && $remRow) {
                $uid = (int)$remRow['user_id'];
            }
        } catch (Throwable $ignore) {}
    }

    if ($uid <= 0) {
        $cached = null;
        return null;
    }

    $stmt = $pdo->prepare("SELECT * FROM users WHERE id = ? LIMIT 1");
    $stmt->execute([$uid]);
    $row = $stmt->fetch();
    if (!$row) {
        unset($_SESSION['tarrah_user_id']);
        auth_clear_remember_cookie();
        $cached = null;
        return null;
    }

    // بازیابی نشست PHP و تمدید لغزنده کوکی ماندگار (۱۴ روز از آخرین فعالیت)
    $_SESSION['tarrah_user_id'] = (int)$row['id'];
    if (empty($_SESSION['tarrah_csrf_token'])) {
        $_SESSION['tarrah_csrf_token'] = bin2hex(random_bytes(32));
    }
    if ($remRow && (int)$remRow['user_id'] === (int)$row['id']) {
        $expTs = (int)$remRow['expires_at'];
        if ($expTs - $now < (86400 * 13)) {
            $newExp = $now + TARRAH_SESSION_TTL_SECONDS;
            try {
                $pdo->prepare("UPDATE auth_sessions SET expires_at = ?, updated_at = ? WHERE id = ?")
                    ->execute([$newExp, $now, (int)$remRow['id']]);
            } catch (Throwable $ignore) {}
            auth_set_remember_cookie($remRaw, $newExp);
        }
    } elseif ($remRaw === '') {
        // اگر کاربر نشست فعال قدیمی داشت و کوکی ماندگار نداشت، برایش صادر کن
        try {
            $tok = bin2hex(random_bytes(32));
            $tHash = hash('sha256', $tok);
            $newExp = $now + TARRAH_SESSION_TTL_SECONDS;
            $pdo->prepare("INSERT INTO auth_sessions (user_id, token_hash, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
                ->execute([(int)$row['id'], $tHash, $newExp, $now, $now]);
            auth_set_remember_cookie($tok, $newExp);
        } catch (Throwable $ignore) {}
    }

    $cached = $row;
    return $cached;
}

function auth_login_user_session($userId, $pdo = null) {
    session_regenerate_id(true);
    $uid = (int)$userId;
    $_SESSION['tarrah_user_id'] = $uid;
    if (empty($_SESSION['tarrah_csrf_token'])) {
        $_SESSION['tarrah_csrf_token'] = bin2hex(random_bytes(32));
    }
    $db = $pdo ?: ($GLOBALS['pdo'] ?? null);
    if ($db && $uid > 0) {
        try {
            $now = time();
            $exp = $now + TARRAH_SESSION_TTL_SECONDS;
            $oldTok = trim((string)($_COOKIE[TARRAH_REM_COOKIE] ?? ''));
            if ($oldTok !== '') {
                $db->prepare("DELETE FROM auth_sessions WHERE token_hash = ?")->execute([hash('sha256', $oldTok)]);
            }
            $tok = bin2hex(random_bytes(32));
            $tHash = hash('sha256', $tok);
            $db->prepare("DELETE FROM auth_sessions WHERE expires_at > 0 AND expires_at < ?")->execute([$now]);
            $db->prepare("INSERT INTO auth_sessions (user_id, token_hash, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
                ->execute([$uid, $tHash, $exp, $now, $now]);
            auth_set_remember_cookie($tok, $exp);
        } catch (Throwable $ignore) {}
    }
}

function require_login($pdo) {
    $u = current_user($pdo);
    if (!$u) {
        if (!empty($_GET['embed'])) {
            header('Content-Type: text/html; charset=UTF-8');
            echo '<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="UTF-8"><script>try{if(window.top&&window.top!==window.self){window.top.location.replace("login.php");}else{window.location.replace("login.php");}}catch(e){window.location.replace("login.php");}</script></head><body></body></html>';
            exit;
        }
        header('Location: login.php');
        exit;
    }
    return $u;
}

function require_super_admin($pdo) {
    $u = require_login($pdo);
    if (($u['role'] ?? '') !== 'super_admin') {
        http_response_code(403);
        header('Location: panel.php?tab=dashboard');
        exit;
    }
    return $u;
}

function auth_estimate_images_json_bytes($rawJson) {
    if (!$rawJson || $rawJson === '[]') return 0;
    $arr = json_decode((string)$rawJson, true);
    if (!is_array($arr)) return 0;
    $sum = 0;
    foreach ($arr as $img) {
        if (!is_array($img)) continue;
        if (!empty($img['sizeBytes'])) {
            $sum += (int)$img['sizeBytes'];
        } elseif (!empty($img['dataUrl']) && is_string($img['dataUrl'])) {
            $pos = strpos($img['dataUrl'], ',');
            if ($pos !== false) {
                $sum += (int)floor((strlen(substr($img['dataUrl'], $pos + 1)) * 3) / 4);
            }
        }
    }
    return $sum;
}

function compute_user_storage($pdo, $user) {
    $uid = (int)($user['id'] ?? 0);
    $isUnlimited = (($user['role'] ?? '') === 'super_admin');
    $rawQuota = (int)($user['storage_quota_bytes'] ?? 0);
    $quota = $isUnlimited
        ? (100 * 1024 * 1024 * 1024)
        : ($rawQuota > 0 ? $rawQuota : TARRAH_DEFAULT_QUOTA_BYTES);

    $st1 = $pdo->prepare("SELECT COALESCE(SUM(size_bytes), 0) FROM user_uploads WHERE user_id = ?");
    $st1->execute([$uid]);
    $uploadsBytes = (int)$st1->fetchColumn();

    $inlineBytes = 0;
    $st2 = $pdo->prepare("SELECT page_images_json, logo_data_url FROM exams WHERE owner_user_id = ?");
    $st2->execute([$uid]);
    foreach ($st2->fetchAll() as $er) {
        $inlineBytes += auth_estimate_images_json_bytes($er['page_images_json'] ?? '');
        if (!empty($er['logo_data_url']) && strpos((string)$er['logo_data_url'], ',') !== false) {
            $p = strpos((string)$er['logo_data_url'], ',');
            $inlineBytes += (int)floor((strlen(substr((string)$er['logo_data_url'], $p + 1)) * 3) / 4);
        }
    }

    $st3 = $pdo->prepare("SELECT q.images_json FROM questions q INNER JOIN exams e ON e.id = q.exam_id WHERE e.owner_user_id = ? AND q.images_json IS NOT NULL AND q.images_json != '[]'");
    $st3->execute([$uid]);
    foreach ($st3->fetchAll() as $qr) {
        $inlineBytes += auth_estimate_images_json_bytes($qr['images_json'] ?? '');
    }

    $st4 = $pdo->prepare("SELECT images_json FROM question_bank WHERE owner_user_id = ? AND images_json IS NOT NULL AND images_json != '[]'");
    $st4->execute([$uid]);
    foreach ($st4->fetchAll() as $br) {
        $inlineBytes += auth_estimate_images_json_bytes($br['images_json'] ?? '');
    }

    $used = $uploadsBytes + $inlineBytes;
    $pct = $isUnlimited ? 0 : min(100, (int)round(($used / max(1, $quota)) * 100));
    return [
        'used_bytes' => $used,
        'uploads_bytes' => $uploadsBytes,
        'inline_bytes' => $inlineBytes,
        'quota_bytes' => $quota,
        'is_unlimited' => $isUnlimited,
        'percent' => $pct,
    ];
}

function auth_estimate_single_image_bytes($img) {
    if (!is_array($img)) return 0;
    if (!empty($img['sizeBytes'])) return (int)$img['sizeBytes'];
    if (!empty($img['dataUrl']) && is_string($img['dataUrl'])) {
        $pos = strpos($img['dataUrl'], ',');
        if ($pos !== false) {
            return (int)floor((strlen(substr($img['dataUrl'], $pos + 1)) * 3) / 4);
        }
    }
    return 0;
}

function auth_collect_user_exam_images($pdo, $userId) {
    $groups = [];
    $uid = (int)$userId;
    if ($uid > 0) {
        $stEx = $pdo->prepare("SELECT e.id, e.title, e.course_name, e.logo_data_url, e.page_images_json, e.owner_user_id, u.first_name, u.last_name, u.username FROM exams e LEFT JOIN users u ON u.id = e.owner_user_id WHERE e.owner_user_id = ? ORDER BY e.id DESC");
        $stEx->execute([$uid]);
    } else {
        $stEx = $pdo->query("SELECT e.id, e.title, e.course_name, e.logo_data_url, e.page_images_json, e.owner_user_id, u.first_name, u.last_name, u.username FROM exams e LEFT JOIN users u ON u.id = e.owner_user_id ORDER BY e.id DESC");
    }
    $exams = $stEx->fetchAll();

    foreach ($exams as $ex) {
        $eid = (int)$ex['id'];
        $ownerId = (int)($ex['owner_user_id'] ?? 0);
        $ownerName = auth_user_full_name($ex);
        if ($ownerName === '' || $ownerName === 'کاربر') {
            $ownerName = (string)($ex['username'] ?? 'مدیر سامانه');
        }
        $exTitle = (string)($ex['title'] ?: 'آزمون بدون عنوان');
        $courseName = (string)($ex['course_name'] ?? '');
        $items = [];
        $totalBytes = 0;

        $logo = trim((string)($ex['logo_data_url'] ?? ''));
        if ($logo !== '' && strpos($logo, 'data:image/') === 0 && strpos($logo, ',') !== false) {
            $p = strpos($logo, ',');
            $sz = (int)floor((strlen(substr($logo, $p + 1)) * 3) / 4);
            $totalBytes += $sz;
            $items[] = [
                'source' => 'logo',
                'exam_id' => $eid,
                'exam_title' => $exTitle,
                'course_name' => $courseName,
                'owner_user_id' => $ownerId,
                'owner_name' => $ownerName,
                'question_id' => 0,
                'image_index' => 0,
                'image_id' => 'logo',
                'label' => 'لوگوی سربرگ آزمون',
                'caption' => 'سربرگ رسمی',
                'size_bytes' => $sz,
                'data_url' => $logo,
            ];
        }

        $pageImgs = json_decode((string)($ex['page_images_json'] ?? '[]'), true);
        if (is_array($pageImgs)) {
            foreach ($pageImgs as $idx => $pImg) {
                if (!is_array($pImg) || empty($pImg['dataUrl'])) continue;
                $sz = auth_estimate_single_image_bytes($pImg);
                $totalBytes += $sz;
                $items[] = [
                    'source' => 'page',
                    'exam_id' => $eid,
                    'exam_title' => $exTitle,
                    'course_name' => $courseName,
                    'owner_user_id' => $ownerId,
                    'owner_name' => $ownerName,
                    'question_id' => 0,
                    'image_index' => (int)$idx,
                    'image_id' => (string)($pImg['id'] ?? ''),
                    'label' => 'تصویر صفحه برگه',
                    'caption' => trim((string)($pImg['caption'] ?? '')) ?: ('تصویر صفحه ' . jalali_digits_fa((string)($idx + 1))),
                    'size_bytes' => $sz,
                    'data_url' => (string)$pImg['dataUrl'],
                ];
            }
        }

        $stQ = $pdo->prepare("SELECT id, prompt, images_json FROM questions WHERE exam_id = ? ORDER BY sort_order ASC, id ASC");
        $stQ->execute([$eid]);
        $qNum = 0;
        foreach ($stQ->fetchAll() as $qr) {
            $qNum++;
            $qImgs = json_decode((string)($qr['images_json'] ?? '[]'), true);
            if (!is_array($qImgs) || count($qImgs) === 0) continue;
            $promptPreview = mb_substr(trim(strip_tags((string)($qr['prompt'] ?? ''))), 0, 48);
            foreach ($qImgs as $idx => $qImg) {
                if (!is_array($qImg) || empty($qImg['dataUrl'])) continue;
                $sz = auth_estimate_single_image_bytes($qImg);
                $totalBytes += $sz;
                $items[] = [
                    'source' => 'question',
                    'exam_id' => $eid,
                    'exam_title' => $exTitle,
                    'course_name' => $courseName,
                    'owner_user_id' => $ownerId,
                    'owner_name' => $ownerName,
                    'question_id' => (int)$qr['id'],
                    'image_index' => (int)$idx,
                    'image_id' => (string)($qImg['id'] ?? ''),
                    'label' => 'سوال ' . jalali_digits_fa((string)$qNum),
                    'caption' => trim((string)($qImg['caption'] ?? '')) ?: ($promptPreview !== '' ? $promptPreview : ('تصویر ' . jalali_digits_fa((string)($idx + 1)))),
                    'size_bytes' => $sz,
                    'data_url' => (string)$qImg['dataUrl'],
                ];
            }
        }

        if (count($items) > 0) {
            $groups[] = [
                'exam_id' => $eid,
                'exam_title' => $exTitle,
                'course_name' => $courseName,
                'owner_user_id' => $ownerId,
                'owner_name' => $ownerName,
                'total_bytes' => $totalBytes,
                'images' => $items,
            ];
        }
    }
    return $groups;
}

function user_can_read_exam($pdo, $user, $examRow) {
    if (!is_array($examRow) || !is_array($user)) {
        return ['allowed' => false, 'canEdit' => false, 'accessType' => 'none', 'ownerName' => ''];
    }
    $uid = (int)$user['id'];
    $ownerId = (int)($examRow['owner_user_id'] ?? 0);
    $isPublic = !empty($examRow['is_public']);
    $isAdmin = (($user['role'] ?? '') === 'super_admin');

    $ownerName = 'مدیر سامانه';
    if ($ownerId > 0) {
        $uStmt = $pdo->prepare("SELECT first_name, last_name, username FROM users WHERE id = ? LIMIT 1");
        $uStmt->execute([$ownerId]);
        $ou = $uStmt->fetch();
        if ($ou) $ownerName = auth_user_full_name($ou);
    }

    if ($ownerId === $uid) {
        return ['allowed' => true, 'canEdit' => true, 'canDelete' => true, 'isOwnerOrAdmin' => true, 'accessType' => 'owner', 'ownerName' => $ownerName];
    }
    if ($isAdmin) {
        return ['allowed' => true, 'canEdit' => true, 'canDelete' => true, 'isOwnerOrAdmin' => true, 'accessType' => $isPublic ? 'public' : 'admin', 'ownerName' => $ownerName];
    }

    $myNat = trim((string)($user['national_code'] ?? ''));
    if ($myNat !== '') {
        $shStmt = $pdo->prepare("
            SELECT id FROM colleague_shares
            WHERE owner_user_id = ? AND target_national_code = ?
              AND (scope = 'all' OR (scope = 'exam' AND exam_id = ?))
            LIMIT 1
        ");
        $shStmt->execute([$ownerId, $myNat, (int)$examRow['id']]);
        if ($shStmt->fetchColumn()) {
            return ['allowed' => true, 'canEdit' => false, 'canDelete' => false, 'isOwnerOrAdmin' => false, 'accessType' => 'shared', 'ownerName' => $ownerName];
        }
    }

    if ($isPublic) {
        return ['allowed' => true, 'canEdit' => true, 'canDelete' => false, 'isOwnerOrAdmin' => false, 'accessType' => 'public', 'ownerName' => $ownerName];
    }

    return ['allowed' => false, 'canEdit' => false, 'canDelete' => false, 'isOwnerOrAdmin' => false, 'accessType' => 'none', 'ownerName' => $ownerName];
}

function auth_persistent_header_pref_keys() {
    return [
        'province_office', 'district_office', 'school_and_shift', 'exam_title_and_year',
        'teacher_name', 'question_designer', 'class_name',
        'exam_shift', 'start_time', 'duration', 'stamp_text', 'footer_message',
        'show_grader_row', 'grader_row_mode', 'show_header', 'header_template', 'persian_font', 'english_font',
        'answer_sheet_text', 'grading_date', 'questions_column_title',
        'repeat_title_every_page', 'repeat_header_odd_pages', 'header_repeat_mode',
        'exam_density', 'digit_mode', 'question_line_spacing', 'option_line_spacing', 'code_line_spacing',
        'logo_data_url', 'logo_brand_title', 'logo_brand_subtitle',
        'exam_badge_text', 'header_notice_text', 'exam_instruction',
    ];
}

function get_user_header_prefs($pdo, $userId) {
    $uid = (int)$userId;
    if ($uid <= 0) return [];
    try {
        $st = $pdo->prepare("SELECT header_prefs_json FROM users WHERE id = ? LIMIT 1");
        $st->execute([$uid]);
        $raw = trim((string)($st->fetchColumn() ?: ''));
        if ($raw === '') return [];
        $dec = json_decode($raw, true);
        if (!is_array($dec)) return [];
        $allowed = array_flip(auth_persistent_header_pref_keys());
        $clean = [];
        foreach ($dec as $k => $v) {
            if (isset($allowed[$k])) {
                $clean[$k] = $v;
            }
        }
        return $clean;
    } catch (Throwable $ignore) {
        return [];
    }
}

function save_user_header_prefs($pdo, $userId, $partialHeader) {
    $uid = (int)$userId;
    if ($uid <= 0 || !is_array($partialHeader)) return;
    $existing = get_user_header_prefs($pdo, $uid);
    $allowed = array_flip(auth_persistent_header_pref_keys());
    foreach ($partialHeader as $k => $v) {
        if (isset($allowed[$k])) {
            $existing[$k] = $v;
        }
    }
    try {
        $pdo->prepare("UPDATE users SET header_prefs_json = ? WHERE id = ?")
            ->execute([json_encode($existing, JSON_UNESCAPED_UNICODE), $uid]);
    } catch (Throwable $ignore) {}
}

function apply_user_header_prefs_to_exam($examRow, $prefs) {
    if (!is_array($examRow) || !is_array($prefs) || count($prefs) === 0) {
        return $examRow;
    }
    $preservedCourse = $examRow['course_name'] ?? '';
    $preservedGrade = $examRow['grade_level'] ?? '';
    $preservedField = $examRow['field_of_study'] ?? '';
    $preservedExamGrade = $examRow['exam_grade'] ?? '';
    $preservedExamTerm = $examRow['exam_term'] ?? '';
    $preservedExamTrack = $examRow['exam_track'] ?? '';
    $allowed = array_flip(auth_persistent_header_pref_keys());
    foreach ($prefs as $k => $v) {
        if (isset($allowed[$k])) {
            $examRow[$k] = $v;
        }
    }
    $examRow['course_name'] = $preservedCourse;
    $examRow['grade_level'] = $preservedGrade;
    $examRow['field_of_study'] = $preservedField;
    $examRow['exam_grade'] = $preservedExamGrade;
    $examRow['exam_term'] = $preservedExamTerm;
    $examRow['exam_track'] = $preservedExamTrack;
    $rawDate = trim((string)($examRow['exam_date'] ?? ''));
    if ($rawDate === '' || substr($rawDate, -1) === '/') {
        if (function_exists('get_current_persian_date_string')) {
            $examRow['exam_date'] = get_current_persian_date_string();
        }
    }
    return $examRow;
}

function apply_user_header_prefs_to_exam_db($pdo, $examId, $userId) {
    $prefs = get_user_header_prefs($pdo, $userId);
    if (count($prefs) === 0) return;
    $allowed = array_flip(auth_persistent_header_pref_keys());
    $sets = [];
    $vals = [];
    foreach ($prefs as $k => $v) {
        if (isset($allowed[$k])) {
            $sets[] = "{$k} = ?";
            $vals[] = $v;
        }
    }
    if (count($sets) === 0) return;
    $vals[] = (int)$examId;
    try {
        $pdo->prepare("UPDATE exams SET " . implode(', ', $sets) . " WHERE id = ?")->execute($vals);
    } catch (Throwable $ignore) {}
}

function get_accessible_exams($pdo, $user, $scope = 'accessible', $ownerFilterId = 0) {
    $uid = (int)$user['id'];
    $isAdmin = (($user['role'] ?? '') === 'super_admin');
    $myNat = trim((string)($user['national_code'] ?? ''));

    // انتخاب ستون‌های سبک بدون خواندن logo_data_url و page_images_json + شمارش یک‌باره سوالات با JOIN
    $allRows = $pdo->query("
        SELECT e.id, e.title, e.course_name, e.grade_level, e.field_of_study,
               e.exam_grade, e.exam_term, e.exam_track, e.header_template, e.created_at,
               e.owner_user_id, e.is_public, COALESCE(e.usage_count, 0) AS usage_count,
               u.first_name AS owner_first_name, u.last_name AS owner_last_name, u.username AS owner_username,
               COALESCE(u.plan, 'free') AS owner_plan, COALESCE(u.role, 'teacher') AS owner_role,
               COALESCE(qc.cnt, 0) AS q_count
        FROM exams e
        LEFT JOIN users u ON u.id = e.owner_user_id
        LEFT JOIN (SELECT exam_id, COUNT(*) AS cnt FROM questions GROUP BY exam_id) qc ON qc.exam_id = e.id
        ORDER BY e.id DESC
    ")->fetchAll();

    $incomingShares = [];
    if ($myNat !== '') {
        $st = $pdo->prepare("SELECT owner_user_id, scope, exam_id FROM colleague_shares WHERE target_national_code = ?");
        $st->execute([$myNat]);
        $incomingShares = $st->fetchAll();
    }

    $result = [];
    foreach ($allRows as $row) {
        $ownerId = (int)($row['owner_user_id'] ?? 0);
        if ($ownerFilterId > 0 && $isAdmin && $ownerId !== (int)$ownerFilterId) {
            continue;
        }
        $isOwner = ($ownerId === $uid);
        $isPublic = !empty($row['is_public']);
        $isShared = false;
        if (!$isOwner && count($incomingShares) > 0) {
            foreach ($incomingShares as $sh) {
                if ((int)$sh['owner_user_id'] === $ownerId &&
                    ($sh['scope'] === 'all' || ($sh['scope'] === 'exam' && (int)$sh['exam_id'] === (int)$row['id']))) {
                    $isShared = true;
                    break;
                }
            }
        }

        if ($scope === 'mine' && !$isOwner) continue;
        if ($scope === 'public' && !$isPublic) continue;
        if ($scope === 'shared' && !$isShared) continue;
        if ($scope === 'all' && !$isAdmin) continue;
        if ($scope === 'accessible' && !$isOwner && !$isPublic && !$isShared && !$isAdmin) continue;

        $ownerName = trim(((string)($row['owner_first_name'] ?? '')) . ' ' . ((string)($row['owner_last_name'] ?? '')));
        if ($ownerName === '') $ownerName = (string)($row['owner_username'] ?? 'مدیر سامانه');

        $row['q_count'] = (int)($row['q_count'] ?? 0);
        $row['question_count'] = $row['q_count'];
        $row['owner_display_name'] = $ownerName;
        $row['access_type'] = $isOwner ? 'owner' : ($isShared ? 'shared' : ($isPublic ? 'public' : 'admin'));
        $row['can_edit'] = ($isOwner || $isPublic || $isAdmin);
        $row['can_delete'] = ($isOwner || $isAdmin);
        $result[] = $row;
    }
    return $result;
}

function auth_query_exams_page($pdo, $user, array $opts = []) {
    $uid = (int)($user['id'] ?? 0);
    $isAdmin = (($user['role'] ?? '') === 'super_admin');
    $scope = (string)($opts['scope'] ?? 'mine'); // 'mine' | 'public_bank' | 'admin'
    $q = trim((string)($opts['q'] ?? ''));
    $grade = tarrah_normalize_exam_grade($opts['exam_grade'] ?? '');
    $term = tarrah_normalize_exam_term($opts['exam_term'] ?? '');
    $track = tarrah_normalize_exam_track($opts['exam_track'] ?? '');
    $vis = (string)($opts['vis'] ?? 'all'); // 'all' | 'public' | 'private' | 'others'
    $filterUser = (int)($opts['filter_user'] ?? 0);
    $filterTeacher = (int)($opts['filter_teacher'] ?? 0);
    $filterPlan = (string)($opts['filter_plan'] ?? 'all');
    $sortBy = (string)($opts['sort_by'] ?? 'newest');
    $pageParam = (string)($opts['page_param'] ?? 'p');
    $perPageParam = (string)($opts['per_page_param'] ?? 'pp');
    $defaultPerPage = (int)($opts['default_per_page'] ?? 20);

    $allowedSizes = [10, 15, 20, 30, 50];
    $reqPerPage = isset($_GET[$perPageParam]) ? (int)$_GET[$perPageParam] : $defaultPerPage;
    $perPage = in_array($reqPerPage, $allowedSizes, true) ? $reqPerPage : (in_array($defaultPerPage, $allowedSizes, true) ? $defaultPerPage : 20);
    $reqPage = isset($_GET[$pageParam]) ? (int)$_GET[$pageParam] : 1;

    $where = [];
    $params = [];

    if ($scope === 'mine') {
        $where[] = 'e.owner_user_id = ?';
        $params[] = $uid;
    } elseif ($scope === 'public_bank') {
        if ($isAdmin) {
            if ($vis === 'public') {
                $where[] = 'COALESCE(e.is_public, 0) = 1';
            } elseif ($vis === 'private') {
                $where[] = 'COALESCE(e.is_public, 0) = 0';
            } elseif ($vis === 'others') {
                $where[] = 'e.owner_user_id != ?';
                $params[] = $uid;
            }
        } else {
            $where[] = 'COALESCE(e.is_public, 0) = 1';
            $where[] = 'e.owner_user_id != ?';
            $params[] = $uid;
        }
        if ($filterTeacher > 0) {
            $where[] = 'e.owner_user_id = ?';
            $params[] = $filterTeacher;
        }
    } elseif ($scope === 'admin') {
        if (!$isAdmin) {
            $where[] = '1 = 0';
        } else {
            if ($filterUser > 0) {
                $where[] = 'e.owner_user_id = ?';
                $params[] = $filterUser;
            }
            if ($filterPlan === 'super_admin') {
                $where[] = "COALESCE(u.role, 'teacher') = 'super_admin'";
            } elseif (in_array($filterPlan, ['free', 'pro', 'vip'], true)) {
                $where[] = "COALESCE(u.role, 'teacher') != 'super_admin' AND COALESCE(u.plan, 'free') = ?";
                $params[] = $filterPlan;
            }
            if ($vis === 'public') {
                $where[] = 'COALESCE(e.is_public, 0) = 1';
            } elseif ($vis === 'private') {
                $where[] = 'COALESCE(e.is_public, 0) = 0';
            } elseif ($vis === 'others') {
                $where[] = 'e.owner_user_id != ?';
                $params[] = $uid;
            }
        }
    }

    if ($grade !== '') {
        $where[] = "(COALESCE(e.exam_grade, '') = ? OR COALESCE(e.grade_level, '') = ?)";
        $params[] = $grade;
        $params[] = $grade;
    }
    if ($term !== '') {
        $where[] = "COALESCE(e.exam_term, '') = ?";
        $params[] = $term;
    }
    if ($track !== '') {
        $where[] = "(COALESCE(e.exam_track, '') = ? OR COALESCE(e.field_of_study, '') = ?)";
        $params[] = $track;
        $params[] = $track;
    }
    if ($q !== '') {
        $qLow = mb_strtolower($q, 'UTF-8');
        $like = '%' . $qLow . '%';
        $where[] = "(LOWER(COALESCE(e.title, '')) LIKE ? OR LOWER(COALESCE(e.course_name, '')) LIKE ? OR LOWER(COALESCE(e.exam_grade, '')) LIKE ? OR LOWER(COALESCE(e.exam_term, '')) LIKE ? OR LOWER(COALESCE(e.exam_track, '')) LIKE ? OR LOWER(COALESCE(u.first_name, '')) LIKE ? OR LOWER(COALESCE(u.last_name, '')) LIKE ? OR LOWER(COALESCE(u.username, '')) LIKE ?)";
        for ($i = 0; $i < 8; $i++) $params[] = $like;
    }

    $whereSql = count($where) > 0 ? ('WHERE ' . implode(' AND ', $where)) : '';

    $countSql = "SELECT COUNT(*) FROM exams e LEFT JOIN users u ON u.id = e.owner_user_id {$whereSql}";
    $stCount = $pdo->prepare($countSql);
    $stCount->execute($params);
    $totalItems = (int)$stCount->fetchColumn();

    $totalPages = max(1, (int)ceil($totalItems / $perPage));
    $page = max(1, min($totalPages, $reqPage));
    $offset = ($page - 1) * $perPage;

    $orderParts = [];
    if ($scope === 'public_bank' && $isAdmin && $vis === 'all' && $sortBy !== 'teacher_name') {
        $orderParts[] = 'COALESCE(e.is_public, 0) DESC';
    }
    if ($sortBy === 'most_used') {
        $orderParts[] = 'COALESCE(e.usage_count, 0) DESC';
        $orderParts[] = 'e.id DESC';
    } elseif ($sortBy === 'most_questions') {
        $orderParts[] = 'COALESCE(qc.cnt, 0) DESC';
        $orderParts[] = 'e.id DESC';
    } elseif ($sortBy === 'teacher_name') {
        $orderParts[] = "CASE WHEN u.role = 'super_admin' THEN 'سایت طراح سوال' ELSE COALESCE(NULLIF(TRIM(u.first_name), ''), COALESCE(NULLIF(TRIM(u.last_name), ''), COALESCE(u.username, ''))) END ASC";
        $orderParts[] = "COALESCE(u.last_name, '') ASC";
        $orderParts[] = 'e.id DESC';
    } else {
        $orderParts[] = 'e.id DESC';
    }
    $orderSql = 'ORDER BY ' . implode(', ', $orderParts);

    $rowsSql = "
        SELECT e.id, e.title, e.course_name, e.grade_level, e.field_of_study,
               e.exam_grade, e.exam_term, e.exam_track, e.header_template, e.created_at,
               e.owner_user_id, e.is_public, COALESCE(e.usage_count, 0) AS usage_count,
               u.first_name AS owner_first_name, u.last_name AS owner_last_name, u.username AS owner_username,
               COALESCE(u.plan, 'free') AS owner_plan, COALESCE(u.role, 'teacher') AS owner_role,
               COALESCE(qc.cnt, 0) AS q_count
        FROM exams e
        LEFT JOIN users u ON u.id = e.owner_user_id
        LEFT JOIN (SELECT exam_id, COUNT(*) AS cnt FROM questions GROUP BY exam_id) qc ON qc.exam_id = e.id
        {$whereSql}
        {$orderSql}
        LIMIT {$perPage} OFFSET {$offset}
    ";
    $stRows = $pdo->prepare($rowsSql);
    $stRows->execute($params);
    $rows = $stRows->fetchAll();

    foreach ($rows as &$row) {
        $ownerId = (int)($row['owner_user_id'] ?? 0);
        $isOwner = ($ownerId === $uid);
        $isPublic = !empty($row['is_public']);
        $ownerName = trim(((string)($row['owner_first_name'] ?? '')) . ' ' . ((string)($row['owner_last_name'] ?? '')));
        if ($ownerName === '') $ownerName = (string)($row['owner_username'] ?? 'مدیر سامانه');
        $row['q_count'] = (int)($row['q_count'] ?? 0);
        $row['question_count'] = $row['q_count'];
        $row['owner_display_name'] = $ownerName;
        $row['access_type'] = $isOwner ? 'owner' : ($isPublic ? 'public' : 'admin');
        $row['can_edit'] = ($isOwner || $isPublic || $isAdmin);
        $row['can_delete'] = ($isOwner || $isAdmin);
    }
    unset($row);

    return [
        'items' => $rows,
        'page' => $page,
        'per_page' => $perPage,
        'total_items' => $totalItems,
        'total_pages' => $totalPages,
        'start_index' => $totalItems === 0 ? 0 : ($offset + 1),
        'end_index' => min($totalItems, $offset + $perPage),
        'page_param' => $pageParam,
        'per_page_param' => $perPageParam,
    ];
}

function clone_exam_for_user($pdo, $sourceExamId, $user, $customTitle = '', $preserveTitleExact = false) {
    $stmt = $pdo->prepare("SELECT * FROM exams WHERE id = ? LIMIT 1");
    $stmt->execute([(int)$sourceExamId]);
    $src = $stmt->fetch();
    if (!$src) return ['ok' => false, 'error' => 'آزمون مبدا یافت نشد.'];

    $access = user_can_read_exam($pdo, $user, $src);
    if (!$access['allowed']) {
        return ['ok' => false, 'error' => 'شما به این آزمون دسترسی ندارید.'];
    }

    $userPrefs = get_user_header_prefs($pdo, (int)$user['id']);
    $srcEffective = apply_user_header_prefs_to_exam($src, $userPrefs);

    $newTitle = trim((string)$customTitle);
    if ($newTitle === '') {
        $newTitle = $preserveTitleExact ? (string)$src['title'] : ((string)$src['title'] . ' (کپی من)');
    }

    $cols = [
        'title', 'province_office', 'district_office', 'school_and_shift', 'exam_title_and_year',
        'course_name', 'teacher_name', 'exam_date', 'start_time', 'duration', 'total_pages', 'page_number',
        'stamp_text', 'footer_message', 'show_grader_row', 'grader_row_mode', 'show_header', 'header_template',
        'grade_level', 'class_name', 'field_of_study', 'exam_grade', 'exam_term', 'exam_track', 'exam_shift', 'question_designer', 'answer_sheet_text',
        'grading_date', 'questions_column_title', 'repeat_title_every_page', 'repeat_header_odd_pages', 'header_repeat_mode',
        'exam_density', 'digit_mode', 'question_line_spacing', 'option_line_spacing', 'code_line_spacing',
        'persian_font', 'english_font', 'answer_key_config_json', 'logo_data_url', 'logo_brand_title',
        'logo_brand_subtitle', 'exam_badge_text', 'header_notice_text', 'exam_instruction',
        'student_sheet_config_json', 'page_images_json', 'owner_user_id', 'is_public'
    ];
    $vals = [];
    foreach ($cols as $c) {
        if ($c === 'title') $vals[] = $newTitle;
        elseif ($c === 'owner_user_id') $vals[] = (int)$user['id'];
        elseif ($c === 'is_public') $vals[] = 0;
        elseif ($c === 'teacher_name') $vals[] = array_key_exists('teacher_name', $userPrefs) ? $srcEffective['teacher_name'] : auth_user_full_name($user);
        elseif ($c === 'grader_row_mode') $vals[] = trim((string)($srcEffective['grader_row_mode'] ?? '')) ?: (((int)($srcEffective['show_grader_row'] ?? 1) === 0) ? 'none' : 'double');
        elseif ($c === 'header_repeat_mode') $vals[] = trim((string)($srcEffective['header_repeat_mode'] ?? '')) ?: (((int)($srcEffective['repeat_header_odd_pages'] ?? 0) === 1) ? 'odd' : 'first');
        elseif ($c === 'exam_density') $vals[] = trim((string)($srcEffective['exam_density'] ?? '')) ?: 'normal';
        elseif ($c === 'digit_mode') $vals[] = trim((string)($srcEffective['digit_mode'] ?? '')) ?: 'auto';
        elseif (in_array($c, ['question_line_spacing', 'option_line_spacing', 'code_line_spacing'], true)) $vals[] = (string)($srcEffective[$c] ?? '0');
        else $vals[] = $srcEffective[$c] ?? '';
    }
    $placeholders = implode(', ', array_fill(0, count($cols), '?'));
    $insEx = $pdo->prepare("INSERT INTO exams (" . implode(', ', $cols) . ") VALUES ({$placeholders})");
    $insEx->execute($vals);
    $newExamId = (int)$pdo->lastInsertId();

    $qStmt = $pdo->prepare("SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC, id ASC");
    $qStmt->execute([(int)$src['id']]);
    $insQ = $pdo->prepare("
        INSERT INTO questions (
            exam_id, sort_order, prompt, code_block, option_style, option_layout,
            opt1, opt2, opt3, opt4, score, blank_lines,
            images_json, image_layout, after_images_text, after_images_position,
            tables_json, answer_json, matching_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $qIdMap = [];
    foreach ($qStmt->fetchAll() as $q) {
        $insQ->execute([
            $newExamId,
            (int)($q['sort_order'] ?? 0),
            (string)($q['prompt'] ?? ''),
            (string)($q['code_block'] ?? ''),
            (string)($q['option_style'] ?? 'none'),
            (string)($q['option_layout'] ?? 'auto'),
            (string)($q['opt1'] ?? ''),
            (string)($q['opt2'] ?? ''),
            (string)($q['opt3'] ?? ''),
            (string)($q['opt4'] ?? ''),
            (string)($q['score'] ?? '۲'),
            (int)($q['blank_lines'] ?? 0),
            (string)($q['images_json'] ?? '[]'),
            (string)($q['image_layout'] ?? 'row'),
            (string)($q['after_images_text'] ?? ''),
            (string)($q['after_images_position'] ?? 'below'),
            (string)($q['tables_json'] ?? '[]'),
            (string)($q['answer_json'] ?? '{}'),
            (string)($q['matching_json'] ?? ''),
        ]);
        $qIdMap[(int)$q['id']] = (int)$pdo->lastInsertId();
    }

    $pdo->prepare("UPDATE exams SET usage_count = COALESCE(usage_count, 0) + 1 WHERE id = ?")
        ->execute([(int)$src['id']]);

    return ['ok' => true, 'id' => $newExamId, 'q_id_map' => $qIdMap];
}

function auth_is_demo_otp_enabled() {
    global $DEMO_OTP_ENABLED;
    if (isset($DEMO_OTP_ENABLED)) return (bool)$DEMO_OTP_ENABLED;
    return true;
}

function auth_issue_otp($pdo, $purpose, $channel, $target) {
    $code = str_pad((string)random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
    $hash = hash('sha256', $purpose . '|' . $target . '|' . $code);
    $expires = date('Y-m-d H:i:s', time() + 600);
    $pdo->prepare("UPDATE verification_codes SET used = 1 WHERE purpose = ? AND target = ? AND used = 0")
        ->execute([$purpose, $target]);
    $pdo->prepare("INSERT INTO verification_codes (purpose, target, code_hash, expires_at, used) VALUES (?, ?, ?, ?, 0)")
        ->execute([$purpose, $target, $hash, $expires]);

    // ارسال اختیاری به پنل پیامک یا ایمیل در صورت تنظیم در config.php
    global $SMS_API_URL, $SMS_API_KEY, $EMAIL_WEBHOOK_URL, $EMAIL_API_KEY;
    if ($channel === 'mobile' && !empty($SMS_API_URL)) {
        $ctx = stream_context_create([
            'http' => [
                'method' => 'POST',
                'header' => "Content-Type: application/json\\r\\n" . (!empty($SMS_API_KEY) ? "Authorization: Bearer {$SMS_API_KEY}\\r\\n" : ''),
                'content' => json_encode(['to' => $target, 'code' => $code, 'message' => "کد تایید سامانه طراح سوال: {$code}"], JSON_UNESCAPED_UNICODE),
                'timeout' => 5,
            ],
        ]);
        @file_get_contents($SMS_API_URL, false, $ctx);
    } elseif ($channel === 'email' && !empty($EMAIL_WEBHOOK_URL)) {
        $ctx = stream_context_create([
            'http' => [
                'method' => 'POST',
                'header' => "Content-Type: application/json\\r\\n" . (!empty($EMAIL_API_KEY) ? "Authorization: Bearer {$EMAIL_API_KEY}\\r\\n" : ''),
                'content' => json_encode(['to' => $target, 'subject' => 'کد تایید طراح سوال', 'code' => $code], JSON_UNESCAPED_UNICODE),
                'timeout' => 5,
            ],
        ]);
        @file_get_contents($EMAIL_WEBHOOK_URL, false, $ctx);
    }
    return true;
}

function auth_verify_otp($pdo, $purpose, $target, $rawCode) {
    $code = trim(auth_normalize_digits($rawCode));
    if ($code === '') return false;
    if (auth_is_demo_otp_enabled() && $code === '9999') {
        $pdo->prepare("UPDATE verification_codes SET used = 1 WHERE purpose = ? AND target = ? AND used = 0")
            ->execute([$purpose, $target]);
        return true;
    }
    $hash = hash('sha256', $purpose . '|' . $target . '|' . $code);
    $st = $pdo->prepare("
        SELECT id, expires_at FROM verification_codes
        WHERE purpose = ? AND target = ? AND code_hash = ? AND used = 0
        ORDER BY id DESC LIMIT 1
    ");
    $st->execute([$purpose, $target, $hash]);
    $row = $st->fetch();
    if (!$row) return false;
    if (strtotime((string)$row['expires_at']) < time()) return false;
    $pdo->prepare("UPDATE verification_codes SET used = 1 WHERE id = ?")->execute([(int)$row['id']]);
    return true;
}

function auth_detect_upload_mime($bytes) {
    if (strlen($bytes) < 4) return null;
    if (substr($bytes, 0, 8) === "\\x89PNG\\r\\n\\x1a\\n") return ['mime' => 'image/png', 'ext' => 'png'];
    if (substr($bytes, 0, 3) === "\\xff\\xd8\\xff") return ['mime' => 'image/jpeg', 'ext' => 'jpg'];
    if (substr($bytes, 0, 6) === 'GIF87a' || substr($bytes, 0, 6) === 'GIF89a') return ['mime' => 'image/gif', 'ext' => 'gif'];
    if (substr($bytes, 0, 4) === 'RIFF' && substr($bytes, 8, 4) === 'WEBP') return ['mime' => 'image/webp', 'ext' => 'webp'];
    if (substr($bytes, 0, 5) === '%PDF-') return ['mime' => 'application/pdf', 'ext' => 'pdf'];
    return null;
}

function auth_get_preset_avatars() {
    return [
        'avatar-1'  => ['label' => 'دبیر کلاسیک',    'bg' => '#0F766E', 'accent' => '#FDE047', 'skin' => '#F7D2B8', 'hair' => '#1E293B', 'shirt' => '#0D9488', 'glasses' => true,  'scarf' => false],
        'avatar-2'  => ['label' => 'دبیر خانم فیروزه','bg' => '#0E7490', 'accent' => '#67E8F9', 'skin' => '#F8D7C4', 'hair' => '#1E293B', 'shirt' => '#164E63', 'glasses' => false, 'scarf' => true],
        'avatar-3'  => ['label' => 'استاد ریاضی',     'bg' => '#1D4ED8', 'accent' => '#93C5FD', 'skin' => '#F3C9A8', 'hair' => '#334155', 'shirt' => '#1E3A8A', 'glasses' => true,  'scarf' => false],
        'avatar-4'  => ['label' => 'دبیر ادبیات',     'bg' => '#7C3AED', 'accent' => '#DDD6FE', 'skin' => '#F9DCC9', 'hair' => '#3B0764', 'shirt' => '#5B21B6', 'glasses' => false, 'scarf' => true],
        'avatar-5'  => ['label' => 'مدرس کامپیوتر',   'bg' => '#0F172A', 'accent' => '#38BDF8', 'skin' => '#F2C6A5', 'hair' => '#020617', 'shirt' => '#0284C7', 'glasses' => true,  'scarf' => false],
        'avatar-6'  => ['label' => 'دبیر علوم',       'bg' => '#15803D', 'accent' => '#86EFAC', 'skin' => '#F6D1B7', 'hair' => '#14532D', 'shirt' => '#166534', 'glasses' => true,  'scarf' => true],
        'avatar-7'  => ['label' => 'مشاور آموزشی',    'bg' => '#B45309', 'accent' => '#FCD34D', 'skin' => '#F4C9AB', 'hair' => '#451A03', 'shirt' => '#92400E', 'glasses' => false, 'scarf' => false],
        'avatar-8'  => ['label' => 'دبیر زبان',       'bg' => '#BE185D', 'accent' => '#F9A8D4', 'skin' => '#F8D8C6', 'hair' => '#500724', 'shirt' => '#9D174D', 'glasses' => true,  'scarf' => true],
        'avatar-9'  => ['label' => 'مدرس هنرستان',    'bg' => '#334155', 'accent' => '#FB923C', 'skin' => '#EFC19F', 'hair' => '#0F172A', 'shirt' => '#EA580C', 'glasses' => false, 'scarf' => false],
        'avatar-10' => ['label' => 'دبیر فیزیک',      'bg' => '#4338CA', 'accent' => '#A5B4FC', 'skin' => '#F7D4BC', 'hair' => '#1E1B4B', 'shirt' => '#312E81', 'glasses' => true,  'scarf' => false],
        'avatar-11' => ['label' => 'دبیر شیمی',       'bg' => '#047857', 'accent' => '#6EE7B7', 'skin' => '#F9D8C5', 'hair' => '#064E3B', 'shirt' => '#065F46', 'glasses' => false, 'scarf' => true],
        'avatar-12' => ['label' => 'دبیر تاریخ',      'bg' => '#9A3412', 'accent' => '#FDBA74', 'skin' => '#ECC09E', 'hair' => '#431407', 'shirt' => '#7C2D12', 'glasses' => true,  'scarf' => false],
        'avatar-13' => ['label' => 'مدیر مدرسه',      'bg' => '#1E3A8A', 'accent' => '#FDE047', 'skin' => '#F3C8AA', 'hair' => '#1E293B', 'shirt' => '#172554', 'glasses' => true,  'scarf' => false],
        'avatar-14' => ['label' => 'دبیر زیست',       'bg' => '#0F766E', 'accent' => '#5EEAD4', 'skin' => '#F8D7C4', 'hair' => '#134E4A', 'shirt' => '#115E59', 'glasses' => true,  'scarf' => true],
        'avatar-15' => ['label' => 'طراح سوال برتر',  'bg' => '#991B1B', 'accent' => '#FCA5A5', 'skin' => '#F5CEB2', 'hair' => '#1C1917', 'shirt' => '#7F1D1D', 'glasses' => false, 'scarf' => false],
    ];
}

function auth_render_preset_avatar_svg($avatarId, $size = 40) {
    $presets = auth_get_preset_avatars();
    $p = $presets[$avatarId] ?? $presets['avatar-1'];
    $s = (int)$size;
    $scarfSvg = $p['scarf']
        ? '<path d="M18 40 C18 18 46 18 46 40 L48 56 L16 56 Z" fill="' . $p['shirt'] . '" opacity="0.95"/>'
        : '<path d="M21 26 C21 15 43 15 43 26 C41 21 23 21 21 26 Z" fill="' . $p['hair'] . '"/>';
    $glassesSvg = $p['glasses']
        ? '<rect x="23" y="27" width="7.5" height="5" rx="2" fill="none" stroke="#0F172A" stroke-width="1.6"/>'
          . '<rect x="33.5" y="27" width="7.5" height="5" rx="2" fill="none" stroke="#0F172A" stroke-width="1.6"/>'
          . '<line x1="30.5" y1="29.5" x2="33.5" y2="29.5" stroke="#0F172A" stroke-width="1.5"/>'
        : '';
    return '<svg viewBox="0 0 64 64" width="' . $s . '" height="' . $s . '" style="border-radius:9999px;display:block;flex-shrink:0;" aria-hidden="true">'
        . '<circle cx="32" cy="32" r="32" fill="' . $p['bg'] . '"/>'
        . '<circle cx="52" cy="14" r="6" fill="' . $p['accent'] . '" opacity="0.28"/>'
        . '<path d="M12 64 C14 48 22 44 32 44 C42 44 50 48 52 64 Z" fill="' . $p['shirt'] . '"/>'
        . $scarfSvg
        . '<circle cx="32" cy="30" r="11" fill="' . $p['skin'] . '"/>'
        . '<circle cx="27.5" cy="29.5" r="1.4" fill="#0F172A"/>'
        . '<circle cx="36.5" cy="29.5" r="1.4" fill="#0F172A"/>'
        . '<path d="M28.5 34.5 Q32 37.2 35.5 34.5" fill="none" stroke="#7C2D12" stroke-width="1.5" stroke-linecap="round"/>'
        . $glassesSvg
        . '</svg>';
}

function auth_render_user_avatar($user, $size = 40) {
    $s = (int)$size;
    $custom = trim((string)($user['custom_avatar_url'] ?? ''));
    if ($custom !== '' && strpos($custom, 'media.php?id=') === 0) {
        return '<img src="' . auth_e($custom) . '" alt="" width="' . $s . '" height="' . $s . '" loading="lazy" decoding="async" style="width:' . $s . 'px;height:' . $s . 'px;border-radius:9999px;object-fit:cover;display:block;flex-shrink:0;border:2px solid rgba(255,255,255,0.3);">';
    }
    return auth_render_preset_avatar_svg((string)($user['avatar_id'] ?? 'avatar-1'), $s);
}

function auth_get_shared_theme_css() {
    return <<<'CSS'
    :root, [data-ui-theme="aurora-lilac"] {
      --ui-bg: #F6F4FC; --ui-surface: #FFFFFF; --ui-surface-muted: #F1EDFC;
      --ui-border: #E1D8F5; --ui-border-strong: #C9BBED;
      --ui-text: #221A38; --ui-text-muted: #5C5275;
      --ui-primary: #2A2044; --ui-primary-hover: #3B2D5F; --ui-primary-soft: rgba(141,113,244,0.16);
      --ui-accent-lilac: #8D71F4; --ui-accent-warm: #E8844C;
      --ui-card-shadow: 0 1px 3px rgba(34,26,56,0.04), 0 8px 24px rgba(116,85,230,0.05);
      --ui-sidebar-bg: #ECE4FD;
      --ui-sidebar-gradient: linear-gradient(180deg, #E7DDFE 0%, #F1EBFE 54%, #FCEEE5 100%);
      --ui-sidebar-surface: rgba(255,255,255,0.88); --ui-sidebar-border: #D4C6F8;
      --ui-sidebar-text: #221A38; --ui-sidebar-muted: #554A70; --ui-sidebar-active-bg: #FFFFFF; --ui-sidebar-active-text: #221A38;
    }
    [data-ui-theme="aurora-dusk"] {
      --ui-bg: #13101E; --ui-surface: #1D182D; --ui-surface-muted: #261F3A;
      --ui-border: #332A4F; --ui-border-strong: #463B6B;
      --ui-text: #F4F1FC; --ui-text-muted: #B3A8CD;
      --ui-primary: #B7A2FA; --ui-primary-hover: #CAB9FC; --ui-primary-soft: rgba(183,162,250,0.18);
      --ui-accent-lilac: #B7A2FA; --ui-accent-warm: #F2A06B;
      --ui-card-shadow: 0 1px 3px rgba(0,0,0,0.34), 0 8px 24px rgba(0,0,0,0.24);
      --ui-sidebar-bg: #1A142C;
      --ui-sidebar-gradient: linear-gradient(180deg, #1D1634 0%, #22193D 60%, #271B2F 100%);
      --ui-sidebar-surface: #261F3A; --ui-sidebar-border: #3A305B;
      --ui-sidebar-text: #F4F1FC; --ui-sidebar-muted: #B3A8CD; --ui-sidebar-active-bg: #2F264C; --ui-sidebar-active-text: #F4F1FC;
    }
    [data-ui-theme="flip7"] {
      --ui-bg: #F4F9F9; --ui-surface: #FFFFFF; --ui-surface-muted: #ECF6F5;
      --ui-border: #D2E6E5; --ui-border-strong: #9ACDC9;
      --ui-text: #102B2E; --ui-text-muted: #496D70;
      --ui-primary: #0F766E; --ui-primary-hover: #115E59; --ui-primary-soft: #E0F5F3;
      --ui-sidebar-bg: #0D5C57; --ui-sidebar-surface: rgba(255,255,255,0.12); --ui-sidebar-border: rgba(255,255,255,0.16);
      --ui-sidebar-text: #FFFFFF; --ui-sidebar-muted: #B9E5E1; --ui-sidebar-active-bg: #FFD23F; --ui-sidebar-active-text: #102B2E;
    }
    [data-ui-theme="tax-finance"] {
      --ui-bg: #F5F7FA; --ui-surface: #FFFFFF; --ui-surface-muted: #EEF2F8;
      --ui-border: #DCE3EE; --ui-border-strong: #B6C5DC;
      --ui-text: #111827; --ui-text-muted: #52607A;
      --ui-primary: #1B2F6B; --ui-primary-hover: #142454; --ui-primary-soft: #E8EEF9;
      --ui-sidebar-bg: #1B2F6B; --ui-sidebar-surface: rgba(255,255,255,0.11); --ui-sidebar-border: rgba(255,255,255,0.16);
      --ui-sidebar-text: #FFFFFF; --ui-sidebar-muted: #C7D7F7; --ui-sidebar-active-bg: #2A78D6; --ui-sidebar-active-text: #FFFFFF;
    }
    [data-ui-theme="classic"] {
      --ui-bg: #F8FAFC; --ui-surface: #FFFFFF; --ui-surface-muted: #F1F5F9;
      --ui-border: #E2E8F0; --ui-border-strong: #CBD5E1;
      --ui-text: #0F172A; --ui-text-muted: #475569;
      --ui-primary: #0369A1; --ui-primary-hover: #075985; --ui-primary-soft: #E0F2FE;
      --ui-sidebar-bg: #0F172A; --ui-sidebar-surface: rgba(255,255,255,0.1); --ui-sidebar-border: rgba(255,255,255,0.14);
      --ui-sidebar-text: #F8FAFC; --ui-sidebar-muted: #94A3B8; --ui-sidebar-active-bg: #0EA5E9; --ui-sidebar-active-text: #FFFFFF;
    }
    [data-ui-theme="red-broadcast"] {
      --ui-bg: #FAF6F6; --ui-surface: #FFFFFF; --ui-surface-muted: #F7ECEC;
      --ui-border: #EBD5D5; --ui-border-strong: #D9B0B0;
      --ui-text: #1F1214; --ui-text-muted: #6E4E52;
      --ui-primary: #B91C1C; --ui-primary-hover: #991B1B; --ui-primary-soft: #FEE2E2;
      --ui-sidebar-bg: #7F1D1D; --ui-sidebar-surface: rgba(255,255,255,0.11); --ui-sidebar-border: rgba(255,255,255,0.16);
      --ui-sidebar-text: #FFFFFF; --ui-sidebar-muted: #FECACA; --ui-sidebar-active-bg: #FACC15; --ui-sidebar-active-text: #1F1214;
    }
    [data-ui-theme="verdana-health"] {
      --ui-bg: #F3F8F5; --ui-surface: #FFFFFF; --ui-surface-muted: #E9F4EE;
      --ui-border: #CFE5D9; --ui-border-strong: #9AC9B0;
      --ui-text: #0F291E; --ui-text-muted: #48695B;
      --ui-primary: #15803D; --ui-primary-hover: #166534; --ui-primary-soft: #DCFCE7;
      --ui-sidebar-bg: #14532D; --ui-sidebar-surface: rgba(255,255,255,0.11); --ui-sidebar-border: rgba(255,255,255,0.16);
      --ui-sidebar-text: #FFFFFF; --ui-sidebar-muted: #BBF7D0; --ui-sidebar-active-bg: #4ADE80; --ui-sidebar-active-text: #0F291E;
    }
    [data-ui-theme="persian-indigo"] {
      --ui-bg: #F6F5FB; --ui-surface: #FFFFFF; --ui-surface-muted: #EEEBF8;
      --ui-border: #DDD7F1; --ui-border-strong: #BDB2E3;
      --ui-text: #1B1633; --ui-text-muted: #5B537B;
      --ui-primary: #4F46E5; --ui-primary-hover: #4338CA; --ui-primary-soft: #E0E7FF;
      --ui-sidebar-bg: #312E81; --ui-sidebar-surface: rgba(255,255,255,0.11); --ui-sidebar-border: rgba(255,255,255,0.16);
      --ui-sidebar-text: #FFFFFF; --ui-sidebar-muted: #C7D2FE; --ui-sidebar-active-bg: #F59E0B; --ui-sidebar-active-text: #1B1633;
    }
    [data-ui-theme="midnight-slate"] {
      --ui-bg: #0B1220; --ui-surface: #111A2E; --ui-surface-muted: #18233C;
      --ui-border: #263452; --ui-border-strong: #374B73;
      --ui-text: #F1F5F9; --ui-text-muted: #94A3B8;
      --ui-primary: #38BDF8; --ui-primary-hover: #0EA5E9; --ui-primary-soft: rgba(56,189,248,0.16);
      --ui-sidebar-bg: #070C17; --ui-sidebar-surface: rgba(255,255,255,0.08); --ui-sidebar-border: #1E293B;
      --ui-sidebar-text: #F8FAFC; --ui-sidebar-muted: #94A3B8; --ui-sidebar-active-bg: #38BDF8; --ui-sidebar-active-text: #0B1220;
    }
CSS;
}

function auth_icon($name, $size = 18) {
    $s = (int)$size;
    $paths = [
        'layout-grid'    => '<rect width="7" height="7" x="3" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="14" rx="1.5"/><rect width="7" height="7" x="3" y="14" rx="1.5"/>',
        'pen-line'       => '<path d="M12 20h9"/><path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z"/>',
        'book-open'      => '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
        'users'          => '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
        'folder'         => '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
        'award'          => '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
        'user-square'    => '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7 21v-2a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2"/>',
        'shield'         => '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
        'log-out'        => '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
        'calendar'       => '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
        'moon'           => '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
        'sun'            => '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
        'menu'           => '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
        'file-text'      => '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
        'clipboard-list' => '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
        'hard-drive'     => '<line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" x2="6.01" y1="16" y2="16"/><line x1="10" x2="10.01" y1="16" y2="16"/>',
        'printer'        => '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
        'copy'           => '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
        'eye'            => '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
        'trash'          => '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
        'plus'           => '<path d="M5 12h14"/><path d="M12 5v14"/>',
        'upload'         => '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
        'search'         => '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
        'check-circle'   => '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
        'alert-triangle' => '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
        'globe'          => '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
        'lock'           => '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
        'key'            => '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
        'smartphone'     => '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
        'mail'           => '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
        'download'       => '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
        'save'           => '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>',
        'camera'         => '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
        'x'              => '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
        'check'          => '<path d="M20 6 9 17l-5-5"/>',
        'crown'          => '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
        'image'          => '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
        'chevron-down'   => '<path d="m6 9 6 6 6-6"/>',
        'palette'        => '<circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
        'sparkles'       => '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
        'graduation-cap' => '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
        'pencil'         => '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
        'file-word'      => '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M7.5 13l1.4 5 1.6-3.4L12.1 18l1.4-5"/>',
        'file-pdf'       => '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 17v-5h2a1.5 1.5 0 0 1 0 3H9"/><path d="M15 12v5"/>',
        'bell'           => '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
        'external-link'  => '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    ];
    $p = $paths[$name] ?? $paths['file-text'];
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' . $s . '" height="' . $s . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;display:inline-block;vertical-align:middle;" aria-hidden="true">' . $p . '</svg>';
}

function auth_render_theme_switcher_html(bool $onDark = false) {
    $wrapCls = $onDark ? 'tp-wrap tp-on-dark' : 'tp-wrap';
    return '<div class="' . $wrapCls . '" id="tpWrap">'
        . '<button type="button" class="tp-btn" id="tpBtn" aria-expanded="false" title="تغییر پوسته رنگی سامانه">'
        . '<span class="tp-dots" id="tpDots"></span>'
        . '<span id="tpLabel">پوسته</span>'
        . '<span class="tp-chevron" style="display:inline-flex;">' . auth_icon('chevron-down', 14) . '</span></button>'
        . '<div class="tp-menu" id="tpMenu">'
        . '<div class="tp-menu-hdr">انتخاب پوسته رنگی سامانه</div>'
        . '<button type="button" class="tp-opt" data-tid="aurora-lilac"><span><b>یاسی و زردآلویی</b><small>مدرن پیش‌فرض · آرام و دقیق</small></span><span class="tp-dots"><i style="background:#231F30"></i><i style="background:#A792F5"></i><i style="background:#E88B53"></i></span></button>'
        . '<button type="button" class="tp-opt" data-tid="aurora-dusk"><span><b>شبانه یاسی</b><small>حالت شب هماهنگ</small></span><span class="tp-dots"><i style="background:#1C1929"></i><i style="background:#B3A1F8"></i><i style="background:#F0A170"></i></span></button>'
        . '<button type="button" class="tp-opt" data-tid="flip7"><span><b>فیروزه‌ای و طلایی</b><small>پرنشاط و خوانا</small></span><span class="tp-dots"><i style="background:#0F766E"></i><i style="background:#FFD23F"></i></span></button>'
        . '<button type="button" class="tp-opt" data-tid="tax-finance"><span><b>سرمه‌ای دقیق</b><small>رسمی و اداری</small></span><span class="tp-dots"><i style="background:#1B2F6B"></i><i style="background:#2A78D6"></i></span></button>'
        . '<button type="button" class="tp-opt" data-tid="classic"><span><b>آبی کلاسیک</b><small>استاندارد و روشن</small></span><span class="tp-dots"><i style="background:#0369A1"></i><i style="background:#0F172A"></i></span></button>'
        . '<button type="button" class="tp-opt" data-tid="verdana-health"><span><b>سبز زمردی</b><small>آرام و متعادل</small></span><span class="tp-dots"><i style="background:#15803D"></i><i style="background:#4ADE80"></i></span></button>'
        . '<button type="button" class="tp-opt" data-tid="persian-indigo"><span><b>نیلی ایرانی</b><small>ارغوانی و کهربایی</small></span><span class="tp-dots"><i style="background:#4F46E5"></i><i style="background:#F59E0B"></i></span></button>'
        . '<button type="button" class="tp-opt" data-tid="red-broadcast"><span><b>قرمز پرانرژی</b><small>پرتضاد و شاخص</small></span><span class="tp-dots"><i style="background:#B91C1C"></i><i style="background:#FACC15"></i></span></button>'
        . '<button type="button" class="tp-opt" data-tid="midnight-slate"><span><b>شبانه (تاریک)</b><small>مناسب کار در شب</small></span><span class="tp-dots"><i style="background:#0B1220"></i><i style="background:#38BDF8"></i></span></button>'
        . '</div></div>';
}

function auth_render_theme_switcher_js() {
    return <<<'JS'
    (function(){
      var LABELS = {
        'aurora-lilac': ['یاسی و زردآلویی', '#231F30', '#A792F5'],
        'aurora-dusk': ['شبانه یاسی', '#1C1929', '#B3A1F8'],
        'flip7': ['فیروزه‌ای و طلایی', '#0F766E', '#FFD23F'],
        'tax-finance': ['سرمه‌ای دقیق', '#1B2F6B', '#2A78D6'],
        'classic': ['آبی کلاسیک', '#0369A1', '#0F172A'],
        'verdana-health': ['سبز زمردی', '#15803D', '#4ADE80'],
        'persian-indigo': ['نیلی ایرانی', '#4F46E5', '#F59E0B'],
        'red-broadcast': ['قرمز پرانرژی', '#B91C1C', '#FACC15'],
        'midnight-slate': ['شبانه (تاریک)', '#0B1220', '#38BDF8']
      };
      var MOON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
      var SUN_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
      function applyTheme(tid) {
        if (!LABELS[tid]) tid = 'aurora-lilac';
        document.documentElement.setAttribute('data-ui-theme', tid);
        try { localStorage.setItem('exam_builder_ui_theme_v4', tid); } catch(e) {}
        var lbl = document.getElementById('tpLabel');
        var dots = document.getElementById('tpDots');
        if (lbl) lbl.textContent = 'پوسته';
        if (dots) dots.innerHTML = '<i style="background:' + LABELS[tid][1] + '"></i><i style="background:' + LABELS[tid][2] + '"></i>';
        document.querySelectorAll('.tp-opt').forEach(function(el){
          el.classList.toggle('active', el.getAttribute('data-tid') === tid);
        });
        var isDark = (tid === 'aurora-dusk' || tid === 'midnight-slate');
        var qd = document.getElementById('quickDarkToggle');
        if (qd) qd.innerHTML = isDark ? SUN_SVG : MOON_SVG;
        var bf = document.getElementById('builderFrame');
        if (bf && bf.contentWindow) {
          try { bf.contentWindow.postMessage({ type: 'tarrah-theme-sync', theme: tid }, '*'); } catch(e) {}
        }
      }
      var saved = 'aurora-lilac';
      try { saved = localStorage.getItem('exam_builder_ui_theme_v4') || 'aurora-lilac'; } catch(e) {}
      applyTheme(saved);
      var btn = document.getElementById('tpBtn');
      var menu = document.getElementById('tpMenu');
      if (btn && menu) {
        btn.addEventListener('click', function(e){
          e.stopPropagation();
          var open = menu.classList.toggle('open');
          btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
        document.addEventListener('click', function(){ menu.classList.remove('open'); });
        menu.addEventListener('click', function(e){
          var opt = e.target.closest('.tp-opt');
          if (!opt) return;
          applyTheme(opt.getAttribute('data-tid'));
          menu.classList.remove('open');
        });
      }
      var quickDark = document.getElementById('quickDarkToggle');
      if (quickDark) {
        quickDark.addEventListener('click', function(){
          var cur = document.documentElement.getAttribute('data-ui-theme') || 'aurora-lilac';
          if (cur === 'aurora-dusk') applyTheme('aurora-lilac');
          else if (cur === 'midnight-slate') applyTheme('flip7');
          else if (cur === 'aurora-lilac') applyTheme('aurora-dusk');
          else applyTheme('midnight-slate');
        });
      }
    })();
JS;
}

function auth_get_confirm_modal_assets() {
    return <<<'HTML'
<style>
  .tr-cfm-overlay {
    position: fixed;
    inset: 0;
    z-index: 99998;
    display: none;
    align-items: center;
    justify-content: center;
    padding: 16px;
    background: rgba(15, 23, 42, 0.48);
    backdrop-filter: blur(3px);
    -webkit-backdrop-filter: blur(3px);
    direction: rtl;
  }
  .tr-cfm-overlay.open {
    display: flex;
    animation: trCfmFade 140ms ease-out;
  }
  .tr-cfm-card {
    width: 100%;
    max-width: 440px;
    background: #ffffff;
    border-radius: 24px;
    padding: 26px 26px 24px;
    box-shadow: 0 24px 60px -12px rgba(15, 23, 42, 0.3);
    border: 1px solid #f1f5f9;
    text-align: right;
    font-family: 'Vazirmatn', 'Vazir', Tahoma, sans-serif;
    animation: trCfmScale 150ms ease-out;
  }
  .tr-cfm-title {
    margin: 0;
    font-size: 18px;
    font-weight: 800;
    color: #e11d48;
    line-height: 1.45;
  }
  .tr-cfm-desc {
    margin: 12px 0 0;
    font-size: 13.5px;
    line-height: 1.85;
    color: #475569;
    white-space: pre-line;
  }
  .tr-cfm-actions {
    margin-top: 26px;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
  }
  .tr-cfm-btn-cancel {
    min-width: 92px;
    padding: 10px 20px;
    border-radius: 14px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    color: #334155;
    font-family: inherit;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 140ms ease, transform 120ms ease;
  }
  .tr-cfm-btn-cancel:hover { background: #f8fafc; }
  .tr-cfm-btn-cancel:active { transform: scale(0.98); }
  .tr-cfm-btn-ok {
    min-width: 112px;
    padding: 10px 22px;
    border-radius: 14px;
    border: none;
    background: #e11d48;
    color: #ffffff;
    font-family: inherit;
    font-size: 13.5px;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(225, 29, 72, 0.25);
    transition: background 140ms ease, transform 120ms ease;
  }
  .tr-cfm-btn-ok:hover { background: #be123c; }
  .tr-cfm-btn-ok:active { transform: scale(0.98); }
  @keyframes trCfmFade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes trCfmScale { from { opacity: 0; transform: scale(0.95) translateY(6px); } to { opacity: 1; transform: scale(1) translateY(0); } }
</style>
<div class="tr-cfm-overlay" id="trConfirmOverlay" role="dialog" aria-modal="true" aria-labelledby="trConfirmTitle">
  <div class="tr-cfm-card" id="trConfirmCard">
    <h3 class="tr-cfm-title" id="trConfirmTitle">حذف مورد؟</h3>
    <p class="tr-cfm-desc" id="trConfirmDesc">آیا از انجام این عملیات مطمئن هستید؟</p>
    <div class="tr-cfm-actions">
      <button type="button" class="tr-cfm-btn-cancel" id="trConfirmCancel">انصراف</button>
      <button type="button" class="tr-cfm-btn-ok" id="trConfirmOk">حذف</button>
    </div>
  </div>
</div>
<script>
(function(){
  var overlay = document.getElementById('trConfirmOverlay');
  var titleEl = document.getElementById('trConfirmTitle');
  var descEl = document.getElementById('trConfirmDesc');
  var okBtn = document.getElementById('trConfirmOk');
  var cancelBtn = document.getElementById('trConfirmCancel');
  if (!overlay || !okBtn || !cancelBtn) return;

  var pendingCb = null;

  function closeModal() {
    overlay.classList.remove('open');
    document.body.style.overflow = '';
    pendingCb = null;
  }

  window.tarrahConfirm = function(opts) {
    if (!opts) return;
    titleEl.textContent = opts.title || 'آیا مطمئن هستید؟';
    descEl.textContent = opts.desc || 'این عملیات قابل بازگشت نیست.';
    okBtn.textContent = opts.btnLabel || 'حذف';
    pendingCb = typeof opts.onConfirm === 'function' ? opts.onConfirm : null;
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    try { okBtn.focus(); } catch(e) {}
  };

  okBtn.addEventListener('click', function(){
    var cb = pendingCb;
    closeModal();
    if (cb) cb();
  });
  cancelBtn.addEventListener('click', closeModal);
  overlay.addEventListener('mousedown', function(e){
    if (e.target === overlay) closeModal();
  });
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape' && overlay.classList.contains('open')) {
      e.preventDefault();
      closeModal();
    }
  });

  // Auto-intercept any <form data-confirm-title="...">
  document.addEventListener('submit', function(e){
    var form = e.target;
    if (!form || !form.getAttribute) return;
    if (form.getAttribute('data-confirm-passed') === '1') {
      form.removeAttribute('data-confirm-passed');
      return;
    }
    var submitter = e.submitter || null;
    var title = (submitter && submitter.getAttribute('data-confirm-title')) || form.getAttribute('data-confirm-title');
    if (!title) return;
    e.preventDefault();
    var desc = (submitter && submitter.getAttribute('data-confirm-desc')) || form.getAttribute('data-confirm-desc') || 'این عملیات قابل بازگشت نیست.';
    var btnLabel = (submitter && submitter.getAttribute('data-confirm-btn')) || form.getAttribute('data-confirm-btn') || 'حذف';
    window.tarrahConfirm({
      title: title,
      desc: desc,
      btnLabel: btnLabel,
      onConfirm: function(){
        if (submitter && submitter.getAttribute('data-before-confirm')) {
          try { (new Function(submitter.getAttribute('data-before-confirm'))).call(submitter); } catch(err) {}
        }
        var extraAction = submitter && submitter.getAttribute('formaction');
        if (extraAction) form.setAttribute('action', extraAction);
        if (submitter && submitter.name) {
          var hi = form.querySelector('input[data-tr-submitter-hidden="1"]');
          if (!hi) {
            hi = document.createElement('input');
            hi.type = 'hidden';
            hi.setAttribute('data-tr-submitter-hidden', '1');
            form.appendChild(hi);
          }
          hi.name = submitter.name;
          hi.value = submitter.value || '';
        }
        form.setAttribute('data-confirm-passed', '1');
        form.submit();
      }
    });
  }, true);
})();
</script>
HTML;
}

function auth_get_custom_select_css() {
    return <<<'CSS'
    select:not([multiple]):not([size]) {
      appearance: none;
      -webkit-appearance: none;
      -moz-appearance: none;
      font-family: 'Vazirmatn', 'Vazir', Tahoma, sans-serif !important;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: left 10px center;
      padding-left: 30px !important;
      cursor: pointer;
    }
    .tcs-popover {
      position: fixed;
      z-index: 99999;
      background: var(--ui-surface, #ffffff);
      color: var(--ui-text, #0f172a);
      border: 1px solid var(--ui-border-strong, #cbd5e1);
      border-radius: 12px;
      box-shadow: 0 16px 40px -10px rgba(15, 23, 42, 0.22), 0 4px 12px rgba(15, 23, 42, 0.08);
      padding: 5px;
      max-height: 290px;
      overflow-y: auto;
      direction: rtl;
      text-align: right;
      font-family: 'Vazirmatn', 'Vazir', Tahoma, sans-serif;
    }
    .tcs-group-label {
      padding: 6px 10px 4px;
      font-size: 11px;
      font-weight: 700;
      color: var(--ui-text-muted, #64748b);
    }
    .tcs-opt {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 8px 11px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: var(--ui-text, #0f172a);
      font-family: 'Vazirmatn', 'Vazir', Tahoma, sans-serif;
      font-size: 12.5px;
      font-weight: 500;
      line-height: 1.5;
      text-align: right;
      cursor: pointer;
      transition: background-color 110ms ease, color 110ms ease;
    }
    .tcs-opt:hover, .tcs-opt.is-focused {
      background: var(--ui-surface-muted, #f1f5f9);
    }
    .tcs-opt.is-selected {
      background: var(--ui-primary-soft, #e0f5f3);
      color: var(--ui-primary, #0f766e);
      font-weight: 700;
    }
    .tcs-opt:disabled { opacity: 0.45; cursor: not-allowed; }
    .tcs-check { width: 15px; height: 15px; flex-shrink: 0; color: var(--ui-primary, #0f766e); }
CSS;
}

function auth_get_custom_select_js() {
    return <<<'JS'
    (function(){
      if (window.__tarrahCustomSelectsInit) return;
      window.__tarrahCustomSelectsInit = true;
      var activeSelect = null;
      var popover = null;

      function isEligible(el) {
        if (!el || el.tagName !== 'SELECT') return false;
        if (el.multiple || (el.size && el.size > 1) || el.disabled) return false;
        if (el.getAttribute('data-native-select') === 'true') return false;
        return true;
      }

      function closeMenu() {
        if (popover && popover.parentNode) popover.parentNode.removeChild(popover);
        popover = null;
        if (activeSelect) {
          activeSelect.removeAttribute('data-tcs-open');
          activeSelect = null;
        }
      }

      function positionMenu(sel, menu) {
        var r = sel.getBoundingClientRect();
        var vw = window.innerWidth;
        var vh = window.innerHeight;
        var minW = Math.min(Math.max(r.width, 168), vw - 16);
        var maxH = 290;
        var spaceBelow = vh - r.bottom - 10;
        var spaceAbove = r.top - 10;
        var openUp = spaceBelow < 160 && spaceAbove > spaceBelow;
        var availFromRight = r.right - 8;
        menu.style.boxSizing = 'border-box';
        menu.style.minWidth = minW + 'px';
        menu.style.maxHeight = Math.max(120, Math.min(maxH, openUp ? spaceAbove : spaceBelow)) + 'px';
        if (availFromRight >= minW) {
          var rightPx = Math.max(8, vw - r.right);
          menu.style.left = 'auto';
          menu.style.right = rightPx + 'px';
          menu.style.maxWidth = Math.max(minW, Math.min(440, vw - rightPx - 8)) + 'px';
        } else {
          menu.style.right = 'auto';
          menu.style.left = '8px';
          menu.style.maxWidth = Math.max(minW, Math.min(440, vw - 16)) + 'px';
        }
        if (openUp) {
          menu.style.top = 'auto';
          menu.style.bottom = (vh - r.top + 6) + 'px';
        } else {
          menu.style.bottom = 'auto';
          menu.style.top = (r.bottom + 6) + 'px';
        }
      }

      function selectValue(sel, value) {
        if (sel.value !== value) {
          sel.value = value;
          sel.dispatchEvent(new Event('input', { bubbles: true }));
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        closeMenu();
        sel.focus();
      }

      function openMenu(sel) {
        if (activeSelect === sel) { closeMenu(); return; }
        closeMenu();
        activeSelect = sel;
        sel.setAttribute('data-tcs-open', 'true');
        var menu = document.createElement('div');
        menu.className = 'tcs-popover';
        menu.setAttribute('role', 'listbox');

        function appendOpt(opt) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'tcs-opt' + (opt.selected ? ' is-selected' : '');
          btn.disabled = !!opt.disabled;
          var lbl = document.createElement('span');
          lbl.textContent = opt.textContent || opt.label || '';
          lbl.style.overflow = 'hidden';
          lbl.style.textOverflow = 'ellipsis';
          lbl.style.whiteSpace = 'nowrap';
          btn.appendChild(lbl);
          if (opt.selected) {
            var ic = document.createElement('span');
            ic.className = 'tcs-check';
            ic.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
            btn.appendChild(ic);
          }
          btn.addEventListener('mousedown', function(ev) {
            ev.preventDefault();
            ev.stopPropagation();
            if (!opt.disabled) selectValue(sel, opt.value);
          });
          menu.appendChild(btn);
        }

        for (var i = 0; i < sel.children.length; i++) {
          var ch = sel.children[i];
          if (ch.tagName === 'OPTGROUP') {
            var gl = document.createElement('div');
            gl.className = 'tcs-group-label';
            gl.textContent = ch.label || '';
            menu.appendChild(gl);
            for (var j = 0; j < ch.children.length; j++) {
              if (ch.children[j].tagName === 'OPTION') appendOpt(ch.children[j]);
            }
          } else if (ch.tagName === 'OPTION') {
            appendOpt(ch);
          }
        }

        document.body.appendChild(menu);
        popover = menu;
        positionMenu(sel, menu);
        var cur = menu.querySelector('.tcs-opt.is-selected');
        if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
      }

      document.addEventListener('mousedown', function(e) {
        var t = e.target;
        if (popover && popover.contains(t)) return;
        if (isEligible(t)) {
          e.preventDefault();
          t.focus();
          openMenu(t);
          return;
        }
        if (popover) closeMenu();
      }, true);

      document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && popover) {
          e.preventDefault();
          var prev = activeSelect;
          closeMenu();
          if (prev) prev.focus();
          return;
        }
        if (!popover && isEligible(e.target) && (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown')) {
          e.preventDefault();
          openMenu(e.target);
        }
      }, true);

      window.addEventListener('resize', function() { if (popover && activeSelect) positionMenu(activeSelect, popover); });
      window.addEventListener('scroll', function(e) { if (popover && (!e.target || !popover.contains(e.target))) closeMenu(); }, true);
    })();
JS;
}

function auth_get_custom_file_input_css(): string {
    return <<<'CSS'
    .tfi-wrap {
      position: relative;
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      min-height: 44px;
      padding: 5px 8px;
      border-radius: 10px;
      border: 1.5px dashed var(--ui-border-strong, #cbd5e1);
      background: var(--ui-input-bg, #ffffff);
      font-family: 'Vazirmatn', Tahoma, sans-serif;
      cursor: pointer;
      transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
      box-sizing: border-box;
      direction: rtl;
    }
    .tfi-wrap:hover,
    .tfi-wrap.is-dragover {
      border-color: var(--ui-primary, #167974);
      background: var(--ui-primary-soft, #e8f6f5);
    }
    .tfi-wrap:focus-within {
      border-color: var(--ui-primary, #167974);
      box-shadow: 0 0 0 3px var(--ui-primary-soft, rgba(22, 121, 116, 0.14));
    }
    .tfi-wrap.has-file {
      border-style: solid;
      border-color: var(--ui-primary, #167974);
    }
    .tfi-native {
      position: absolute !important;
      inset: 0 !important;
      width: 100% !important;
      height: 100% !important;
      opacity: 0 !important;
      pointer-events: none !important;
      margin: 0 !important;
      padding: 0 !important;
      border: 0 !important;
    }
    .tfi-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 8px;
      background: var(--ui-primary-soft, #e8f6f5);
      border: 1px solid var(--ui-primary, #167974);
      color: var(--ui-primary, #167974);
      font-family: 'Vazirmatn', Tahoma, sans-serif;
      font-size: 12px;
      font-weight: 700;
      white-space: nowrap;
      flex-shrink: 0;
      transition: background-color 0.15s ease, color 0.15s ease;
    }
    .tfi-wrap:hover .tfi-btn {
      background: var(--ui-primary, #167974);
      color: #ffffff;
    }
    .tfi-info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 1px;
      text-align: right;
    }
    .tfi-name {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--ui-text, #0f172a);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .tfi-name.is-empty {
      font-weight: 400;
      color: var(--ui-text-muted, #64748b);
    }
    .tfi-meta {
      font-size: 11px;
      color: var(--ui-text-muted, #64748b);
      font-variant-numeric: tabular-nums;
      display: none;
    }
    .tfi-wrap.has-file .tfi-meta {
      display: block;
    }
    .tfi-clear {
      display: none;
      align-items: center;
      justify-content: center;
      width: 26px;
      height: 26px;
      border-radius: 7px;
      border: 1px solid var(--ui-border, #e2e8f0);
      background: var(--ui-surface, #ffffff);
      color: var(--ui-text-muted, #64748b);
      cursor: pointer;
      flex-shrink: 0;
      padding: 0;
      font-family: 'Vazirmatn', Tahoma, sans-serif;
      transition: background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease;
    }
    .tfi-wrap.has-file .tfi-clear {
      display: inline-flex;
    }
    .tfi-clear:hover {
      background: #fef2f2;
      color: #dc2626;
      border-color: #fecaca;
    }
CSS;
}

function auth_get_custom_file_input_js(): string {
    return <<<'JS'
    (function() {
      if (window.__tarrahCustomFileInputInit) return;
      window.__tarrahCustomFileInputInit = true;

      var faMap = ['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'];
      function toFa(v) {
        return String(v).replace(/[0-9]/g, function(d) { return faMap[parseInt(d, 10)] || d; });
      }
      function fmtBytesFa(b) {
        if (!b || b <= 0) return '۰ بایت';
        if (b < 1024) return toFa(b) + ' بایت';
        if (b < 1024 * 1024) return toFa((b / 1024).toFixed(1)) + ' کیلوبایت';
        return toFa((b / (1024 * 1024)).toFixed(2)) + ' مگابایت';
      }

      function enhanceInput(inp) {
        if (!inp || inp.getAttribute('data-tfi-init') === '1' || inp.getAttribute('data-native-file') === '1') return;
        if (inp.hidden || inp.style.display === 'none') return;
        try {
          if (window.getComputedStyle && window.getComputedStyle(inp).display === 'none') return;
        } catch (e) {}
        inp.setAttribute('data-tfi-init', '1');

        var wrap = document.createElement('div');
        wrap.className = 'tfi-wrap';
        wrap.setAttribute('tabindex', '0');
        wrap.setAttribute('role', 'button');
        wrap.setAttribute('aria-label', inp.getAttribute('data-btn-label') || 'انتخاب فایل');

        var btn = document.createElement('span');
        btn.className = 'tfi-btn';
        btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg><span>' + (inp.getAttribute('data-btn-label') || 'انتخاب فایل') + '</span>';

        var info = document.createElement('div');
        info.className = 'tfi-info';
        var nameEl = document.createElement('span');
        nameEl.className = 'tfi-name is-empty';
        var emptyText = inp.getAttribute('data-empty-label') || 'فایلی انتخاب نشده است';
        nameEl.textContent = emptyText;
        var metaEl = document.createElement('span');
        metaEl.className = 'tfi-meta';
        info.appendChild(nameEl);
        info.appendChild(metaEl);

        var clearBtn = document.createElement('button');
        clearBtn.type = 'button';
        clearBtn.className = 'tfi-clear';
        clearBtn.title = 'حذف فایل انتخاب‌شده';
        clearBtn.setAttribute('aria-label', 'حذف فایل انتخاب‌شده');
        clearBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

        var parent = inp.parentNode;
        if (!parent) return;
        parent.insertBefore(wrap, inp);
        inp.classList.add('tfi-native');
        inp.setAttribute('tabindex', '-1');
        wrap.appendChild(inp);
        wrap.appendChild(btn);
        wrap.appendChild(info);
        wrap.appendChild(clearBtn);

        function syncLabel() {
          var files = inp.files;
          if (files && files.length > 0) {
            wrap.classList.add('has-file');
            nameEl.classList.remove('is-empty');
            if (files.length === 1) {
              nameEl.textContent = files[0].name;
              metaEl.textContent = 'حجم فایل: ' + fmtBytesFa(files[0].size);
            } else {
              var total = 0;
              for (var k = 0; k < files.length; k++) total += (files[k].size || 0);
              nameEl.textContent = toFa(files.length) + ' فایل انتخاب شد';
              metaEl.textContent = 'مجموع حجم: ' + fmtBytesFa(total);
            }
          } else {
            wrap.classList.remove('has-file');
            nameEl.classList.add('is-empty');
            nameEl.textContent = emptyText;
            metaEl.textContent = '';
          }
        }

        inp.addEventListener('change', syncLabel);

        wrap.addEventListener('click', function(ev) {
          if (ev.target === clearBtn || clearBtn.contains(ev.target)) return;
          inp.click();
        });
        wrap.addEventListener('keydown', function(ev) {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            inp.click();
          }
        });
        clearBtn.addEventListener('click', function(ev) {
          ev.preventDefault();
          ev.stopPropagation();
          inp.value = '';
          syncLabel();
          inp.dispatchEvent(new Event('change', { bubbles: true }));
        });
        wrap.addEventListener('dragover', function(ev) {
          ev.preventDefault();
          wrap.classList.add('is-dragover');
        });
        wrap.addEventListener('dragleave', function() {
          wrap.classList.remove('is-dragover');
        });
        wrap.addEventListener('drop', function(ev) {
          ev.preventDefault();
          wrap.classList.remove('is-dragover');
          if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length > 0) {
            try {
              var dt = new DataTransfer();
              for (var d = 0; d < ev.dataTransfer.files.length; d++) dt.items.add(ev.dataTransfer.files[d]);
              inp.files = dt.files;
              inp.dispatchEvent(new Event('change', { bubbles: true }));
            } catch (e) {}
          }
        });

        syncLabel();
      }

      function scanAll() {
        var list = document.querySelectorAll('input[type="file"]');
        for (var i = 0; i < list.length; i++) enhanceInput(list[i]);
      }

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scanAll);
      } else {
        scanAll();
      }
    })();
JS;
}

function auth_get_pagination_css(): string {
    return <<<'CSS'
    .tpg-bar {
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid var(--ui-border, #e2e8f0);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-family: 'Vazirmatn', Tahoma, sans-serif;
      font-size: 12px;
    }
    .tpg-info {
      color: var(--ui-text-muted, #64748b);
      font-variant-numeric: tabular-nums;
    }
    .tpg-info strong {
      color: var(--ui-text, #0f172a);
      font-weight: 700;
    }
    .tpg-controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
    }
    .tpg-perpage {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--ui-text-muted, #64748b);
      margin: 0;
    }
    .tpg-perpage select.inp,
    .tpg-perpage select {
      width: 78px !important;
      min-width: 78px;
      padding: 5px 10px !important;
      font-size: 12px !important;
      font-weight: 600;
      margin: 0;
    }
    .tpg-nav {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      flex-wrap: wrap;
    }
    .tpg-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-width: 32px;
      height: 32px;
      padding: 0 9px;
      border-radius: 8px;
      border: 1px solid var(--ui-border, #e2e8f0);
      background: var(--ui-surface, #ffffff);
      color: var(--ui-text, #0f172a);
      text-decoration: none;
      font-size: 12px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
    }
    .tpg-btn:hover {
      background: var(--ui-surface-muted, #f8fafc);
      border-color: var(--ui-border-strong, #cbd5e1);
    }
    .tpg-btn.is-active {
      background: var(--ui-primary, #167974);
      border-color: var(--ui-primary, #167974);
      color: #ffffff;
      font-weight: 700;
      pointer-events: none;
    }
    .tpg-btn.is-disabled {
      opacity: 0.45;
      pointer-events: none;
    }
    .tpg-dots {
      padding: 0 4px;
      color: var(--ui-text-muted, #64748b);
    }
CSS;
}

function auth_paginate_array(array $items, string $pageParam, string $perPageParam, int $defaultPerPage = 20): array {
    $allowed = [10, 15, 20, 30, 50];
    $reqPerPage = isset($_GET[$perPageParam]) ? (int)$_GET[$perPageParam] : $defaultPerPage;
    $perPage = in_array($reqPerPage, $allowed, true) ? $reqPerPage : (in_array($defaultPerPage, $allowed, true) ? $defaultPerPage : 20);
    $totalItems = count($items);
    $totalPages = max(1, (int)ceil($totalItems / $perPage));
    $reqPage = isset($_GET[$pageParam]) ? (int)$_GET[$pageParam] : 1;
    $page = max(1, min($totalPages, $reqPage));
    $offset = ($page - 1) * $perPage;
    return [
        'items' => array_slice($items, $offset, $perPage),
        'page' => $page,
        'per_page' => $perPage,
        'total_items' => $totalItems,
        'total_pages' => $totalPages,
        'start_index' => $totalItems === 0 ? 0 : ($offset + 1),
        'end_index' => min($totalItems, $offset + $perPage),
        'page_param' => $pageParam,
        'per_page_param' => $perPageParam,
    ];
}

function auth_render_pagination(array $pg, string $baseFile = 'panel.php', string $itemLabel = 'مورد'): string {
    $totalItems = (int)($pg['total_items'] ?? 0);
    if ($totalItems <= 0) return '';
    $page = (int)($pg['page'] ?? 1);
    $perPage = (int)($pg['per_page'] ?? 20);
    $totalPages = (int)($pg['total_pages'] ?? 1);
    $startIdx = (int)($pg['start_index'] ?? 1);
    $endIdx = (int)($pg['end_index'] ?? $totalItems);
    $pageParam = (string)($pg['page_param'] ?? 'p');
    $perPageParam = (string)($pg['per_page_param'] ?? 'pp');
    $allowed = [10, 15, 20, 30, 50];

    $cleanGet = [];
    foreach ($_GET as $k => $v) {
        if (is_string($k) && is_scalar($v)) {
            $cleanGet[$k] = (string)$v;
        }
    }
    $buildUrl = function(int $targetPage) use ($cleanGet, $baseFile, $pageParam, $perPageParam, $perPage): string {
        $q = $cleanGet;
        $q[$pageParam] = (string)$targetPage;
        $q[$perPageParam] = (string)$perPage;
        return $baseFile . '?' . http_build_query($q);
    };

    $html = '<div class="tpg-bar">';
    $html .= '<div class="tpg-info">نمایش <strong>' . jalali_digits_fa((string)$startIdx) . '</strong> تا <strong>' . jalali_digits_fa((string)$endIdx) . '</strong> از <strong>' . jalali_digits_fa((string)$totalItems) . '</strong> ' . auth_e($itemLabel) . '</div>';
    $html .= '<div class="tpg-controls">';

    $html .= '<form method="get" action="' . auth_e($baseFile) . '" class="tpg-perpage">';
    foreach ($cleanGet as $gk => $gv) {
        if ($gk === $pageParam || $gk === $perPageParam) continue;
        $html .= '<input type="hidden" name="' . auth_e($gk) . '" value="' . auth_e($gv) . '">';
    }
    $html .= '<input type="hidden" name="' . auth_e($pageParam) . '" value="1">';
    $html .= '<span>تعداد در صفحه:</span>';
    $html .= '<select class="inp" name="' . auth_e($perPageParam) . '" onchange="this.form.submit();">';
    foreach ($allowed as $sz) {
        $sel = ($sz === $perPage) ? ' selected' : '';
        $html .= '<option value="' . $sz . '"' . $sel . '>' . jalali_digits_fa((string)$sz) . '</option>';
    }
    $html .= '</select></form>';

    if ($totalPages > 1) {
        $html .= '<nav class="tpg-nav" aria-label="صفحه‌بندی">';
        if ($page > 1) {
            $html .= '<a class="tpg-btn" href="' . auth_e($buildUrl($page - 1)) . '">قبلی</a>';
        } else {
            $html .= '<span class="tpg-btn is-disabled">قبلی</span>';
        }

        $pagesToShow = [];
        if ($totalPages <= 7) {
            for ($i = 1; $i <= $totalPages; $i++) $pagesToShow[] = $i;
        } else {
            $pagesToShow[] = 1;
            if ($page > 3) $pagesToShow[] = -1;
            $from = max(2, $page - 1);
            $to = min($totalPages - 1, $page + 1);
            for ($i = $from; $i <= $to; $i++) $pagesToShow[] = $i;
            if ($page < $totalPages - 2) $pagesToShow[] = -1;
            $pagesToShow[] = $totalPages;
        }

        foreach ($pagesToShow as $pNum) {
            if ($pNum === -1) {
                $html .= '<span class="tpg-dots">...</span>';
            } elseif ($pNum === $page) {
                $html .= '<span class="tpg-btn is-active" aria-current="page">' . jalali_digits_fa((string)$pNum) . '</span>';
            } else {
                $html .= '<a class="tpg-btn" href="' . auth_e($buildUrl($pNum)) . '">' . jalali_digits_fa((string)$pNum) . '</a>';
            }
        }

        if ($page < $totalPages) {
            $html .= '<a class="tpg-btn" href="' . auth_e($buildUrl($page + 1)) . '">بعدی</a>';
        } else {
            $html .= '<span class="tpg-btn is-disabled">بعدی</span>';
        }
        $html .= '</nav>';
    }

    $html .= '</div></div>';
    return $html;
}

function auth_default_landing_settings() {
    return [
        'activeTemplate' => 'deep-learning',
        'allowVisitorTemplateSwitch' => true,
        'brandName' => 'طراح سوال',
        'brandTagline' => 'سامانه هوشمند طراحی برگه امتحان استاندارد و بانک سوال مدارس',
        'seoTitle' => 'طراح سوال | سامانه طراحی برگه امتحان استاندارد A4، خروجی Word و PDF و بانک سوالات',
        'seoDescription' => 'طراحی سریع برگه امتحان استاندارد مدارس و هنرستان‌ها با سربرگ رسمی، فرمول ریاضی، جدول کادردار، ورود JSON از هوش مصنوعی، خروجی Word و PDF، بانک سوالات عمومی و اپلیکیشن اندروید.',
        'seoKeywords' => 'طراح سوال, طراحی برگه امتحان, ساخت برگه امتحان ورد, خروجی PDF امتحان, بانک سوالات معلمان, اپلیکیشن طراحی سوال اندروید',
        'canonicalUrl' => '',
        'sectionsVisibility' => [
            'interactiveLab' => true,
            'specializedTools' => true,
            'headerShowcase' => true,
            'features' => true,
            'steps' => true,
            'mobileApp' => true,
            'plans' => true,
            'testimonials' => true,
            'faqs' => true,
            'finalCta' => true,
        ],
        'heroKicker' => 'نسل جدید آزمون‌ساز مدارس، هنرستان‌ها و دبیران کشور',
        'heroTitle' => 'برگه امتحان استاندارد A4 را در چند دقیقه طراحی، بارم‌بندی و چاپ کنید',
        'heroSubtitle' => 'بدون درگیری با به‌هم‌ریختگی ورد؛ سوالات چهارگزینه‌ای، تشریحی، صحیح و غلط، فرمول ریاضی، جدول کادردار و قطعه کد را وارد کنید و خروجی آماده چاپ Word و PDF همراه پاسخ‌نامه تحویل بگیرید.',
        'heroPrimaryCta' => 'ورود به داشبورد',
        'heroSecondaryCta' => 'دانلود اپلیکیشن اندروید',
        'stats' => [
            ['value' => '۵ نوع', 'label' => 'سوال استاندارد و ترکیبی'],
            ['value' => 'A4 دقیق', 'label' => 'خروجی Word، PDF و پاسخ‌نامه'],
            ['value' => '۱۰۰٪ همگام', 'label' => 'وب + اپلیکیشن اندروید'],
        ],
        'featuresHeading' => 'تمام امکانات یک اتاق طراحی سوال حرفه‌ای در یک سامانه یکپارچه',
        'featuresSubheading' => 'هر آنچه دبیران، هنرآموزان و مدیران آموزشی برای طراحی، اشتراک‌گذاری و آرشیو آزمون‌ها نیاز دارند.',
        'features' => [
            [
                'badge' => 'صفحه‌آرایی هوشمند A4',
                'title' => 'سربرگ رسمی آموزش‌وپرورش، کادربندی دقیق و جمع خودکار بارم',
                'description' => 'سربرگ استاندارد با تاریخ روز شمسی، تکرار هوشمند سربرگ در صفحات بعدی، تنظیم ردیف امضای مصحح (دوتایی، تکی یا بدون امضا) و محاسبه خودکار جمع کل بارم برگه.',
            ],
            [
                'badge' => 'خروجی استاندارد Word و PDF',
                'title' => 'خروجی Word قابل ویرایش، PDF آماده چاپ، پاسخ‌نامه تشریحی و پاسخ‌برگ دانش‌آموز',
                'description' => 'تنها با یک کلیک برگه امتحان، پاسخ‌نامه کلیدی و تشریحی و پاسخ‌برگ خام دانش‌آموز را بدون به‌هم‌ریختگی متون دو‌زبانه فارسی-انگلیسی و فرمول‌ها دریافت کنید.',
            ],
            [
                'badge' => 'هوش مصنوعی و ورود JSON',
                'title' => 'دیالوگ هوشمند ورود JSON با پرامپت آماده هوش مصنوعی و کپی-پیست مستقیم',
                'description' => 'پرامپت آماده سامانه را کپی کرده و به هوش مصنوعی بدهید تا سوالات را در قالب استاندارد بسازد؛ سپس متن JSON را مستقیم پیست کنید و به آزمون دلخواه بیفزایید.',
            ],
            [
                'badge' => 'بانک سوال عمومی و اشتراک همکاران',
                'title' => 'بانک سوالات عمومی، آرشیو شخصی و اشتراک‌گذاری امن با کد ملی همکار',
                'description' => 'از بانک سوالات عمومی سامانه استفاده کنید، قالب‌های پرکاربرد خود را ذخیره نمایید و آزمون‌هایتان را فقط با وارد کردن کد ملی همکار با دبیران دیگر به اشتراک بگذارید.',
            ],
        ],
        'stepsHeading' => 'چگونه در ۴ قدم برگه امتحان آماده چاپ تحویل بگیرید؟',
        'stepsSubheading' => 'مسیر شفاف و سریع از ثبت مشخصات سربرگ تا دانلود فایل چاپی بدون هیچ مهارت صفحه‌آرایی.',
        'steps' => [
            ['title' => 'تنظیم سربرگ و مشخصات آزمون', 'description' => 'نام درس، پایه، تاریخ شمسی، فونت و چیدمان ردیف مصحح را در چند ثانیه انتخاب کنید.'],
            ['title' => 'افزودن سوال یا ورود از بانک و JSON', 'description' => 'سوالات را تایپ کنید، فرمول و جدول کادردار بزنید یا مستقیم از بانک سوالات و خروجی هوش مصنوعی ایمپورت کنید.'],
            ['title' => 'بررسی بارم و پیش‌نمایش زنده A4', 'description' => 'جمع بارم، ترتیب صفحات و کیفیت چاپ را در پیش‌نمایش دقیق A4 مشاهده و تایید کنید.'],
            ['title' => 'خروجی Word، PDF و پاسخ‌نامه', 'description' => 'فایل نهایی برگه امتحان، پاسخ‌نامه و پاسخ‌برگ دانش‌آموز را دریافت و در آرشیو حساب خود نگهداری کنید.'],
        ],
        'androidBadge' => 'اپلیکیشن موبایل اندروید (همگام‌سازی خودکار با وب)',
        'androidTitle' => 'آزمون‌هایتان همیشه همراه شما روی گوشی اندروید',
        'androidDescription' => 'با نصب اپلیکیشن اندروید طراح سوال از کافه‌بازار یا مایکت، در هر زمان سوالات جدید ثبت کنید، بانک سوالات را مرور کنید و با همان اشتراک حساب وب خود کار کنید.',
        'cafebazaarLabel' => 'دریافت از کافه‌بازار',
        'cafebazaarUrl' => 'https://cafebazaar.ir',
        'myketLabel' => 'دریافت از مایکت',
        'myketUrl' => 'https://myket.ir',
        'plansHeading' => 'پلن‌های اشتراک شفاف برای دبیران و مدارس',
        'plansSubheading' => 'شروع کاملاً رایگان؛ اشتراک شما به‌صورت همزمان در نسخه وب و اپلیکیشن اندروید فعال است.',
        'plans' => [
            [
                'name' => 'پلن رایگان',
                'price' => 'رایگان همیشگی',
                'highlighted' => false,
                'features' => ['طراحی آزمون و خروجی استاندارد Word و PDF', 'دسترسی به بانک سوالات عمومی', '۱۰ مگابایت فضای آپلود تصاویر سوالات', 'ورود هوشمند سوالات با فرمت JSON'],
            ],
            [
                'name' => 'پلن حرفه‌ای دبیران',
                'price' => '۹۹٬۰۰۰ تومان / ماه',
                'highlighted' => true,
                'features' => ['تمام امکانات پلن رایگان بدون محدودیت', '۵۰ مگابایت فضای اختصاصی تصاویر و فایل‌ها', 'اشتراک‌گذاری نامحدود با همکاران با کد ملی', 'همگام‌سازی کامل با نسخه اندروید'],
            ],
            [
                'name' => 'پلن ویژه مدارس و هنرستان‌ها',
                'price' => '۱۴۹٬۰۰۰ تومان / ماه',
                'highlighted' => false,
                'features' => ['۱۰۰ مگابایت فضای ذخیره‌سازی اختصاصی', 'آرشیو دائمی آزمون‌ها و قالب‌های سوال', 'پشتیبانی اولویت‌دار و مدیریت تیمی', 'دسترسی کامل روی وب و موبایل اندروید'],
            ],
        ],
        'testimonials' => [
            ['quote' => 'قبلاً برای هر امتحان نوبت اول حداقل دو ساعت درگیر به‌هم‌ریختگی جدول‌ها و متن‌های انگلیسی در ورد بودم؛ الان کل برگه و پاسخ‌نامه در ۱۵ دقیقه آماده چاپ است.', 'author' => 'مهدی کریمی', 'role' => 'هنرآموز کامپیوتر هنرستان'],
            ['quote' => 'قابلیت ورود JSON با پرامپت هوش مصنوعی و بانک سوالات عمومی باعث شده برای کلاس‌های مختلف آزمون‌های متنوع و استاندارد طراحی کنم.', 'author' => 'الهام رضایی', 'role' => 'دبیر زبان انگلیسی متوسطه اول'],
        ],
        'faqs' => [
            ['q' => 'آیا خروجی Word و PDF برای متن‌های ترکیبی فارسی، انگلیسی و فرمول ریاضی استاندارد است؟', 'a' => 'بله؛ موتور خروجی طراح سوال به‌صورت اختصاصی برای متون دو‌زبانه فارسی-انگلیسی، پرانتزها، قطعه کد، جدول‌های کادردار و فرمول‌های ریاضی بهینه‌سازی شده است.'],
            ['q' => 'آیا می‌توانم سوالات ساخته‌شده با هوش مصنوعی را مستقیم وارد سامانه کنم؟', 'a' => 'بله؛ در بخش ورود JSON یک پرامپت آماده و نمونه استاندارد قرار گرفته که می‌توانید کپی کنید و خروجی هوش مصنوعی را مستقیم در کادر پیست نمایید.'],
            ['q' => 'آیا حساب کاربری و اشتراک من در نسخه وب و اپلیکیشن اندروید یکی است؟', 'a' => 'بله؛ تمامی آزمون‌ها، بانک سوالات و وضعیت اشتراک شما روی یک حساب کاربری همگام‌سازی می‌شود و هم در وب و هم در اپلیکیشن اندروید (کافه‌بازار و مایکت) در دسترس است.'],
        ],
        'footerNote' => 'سامانه هوشمند طراحی برگه امتحان استاندارد و بانک سوال مدارس و هنرستان‌ها.',
        'footerPhone' => '۰۲۱-۸۸۴۵۱۲۳۰',
        'footerEmail' => 'support@tarrahsoal.ir',
        'footerAddress' => 'تهران، مرکز نوآوری فناوری‌های آموزشی',
        'footerHours' => 'شنبه تا پنج‌شنبه ۸ تا ۱۸',
        'socialTelegram' => '@tarrahsoal',
        'socialInstagram' => '@tarrahsoal',
        'socialEitaa' => '@tarrahsoal',
        'socialBale' => '@tarrahsoal',
        'socialAparat' => 'aparat.com/tarrahsoal',
        'socialLinkedin' => 'linkedin.com/company/tarrahsoal',
        'footerTrustTitle' => 'امنیت و حفاظت از اسناد آموزشی',
        'footerTrustDesc' => 'کلیه فایل‌ها، برگه‌های امتحان و اطلاعات مدارس با رمزنگاری استاندارد محافظت می‌شوند و تنها برای طراح یا همکاران مجاز قابل مشاهده هستند.',
    ];
}

function auth_get_landing_settings($pdo) {
    $def = auth_default_landing_settings();
    try {
        $st = $pdo->prepare("SELECT meta_val FROM app_meta WHERE meta_key = 'landing_v1' LIMIT 1");
        $st->execute();
        $raw = $st->fetchColumn();
        if (is_string($raw) && $raw !== '') {
            $parsed = json_decode($raw, true);
            if (is_array($parsed)) {
                return array_merge($def, $parsed);
            }
        }
    } catch (Throwable $ignore) {}
    return $def;
}

function auth_save_landing_settings($pdo, $driver, $input) {
    $cur = auth_get_landing_settings($pdo);
    $merged = array_merge($cur, is_array($input) ? $input : []);
    $validTpls = ['deep-learning', 'edtech', 'healthtech', 'corporate-radial', 'voxel-isometric', 'sketch-note'];
    if (!in_array((string)($merged['activeTemplate'] ?? ''), $validTpls, true)) {
        $merged['activeTemplate'] = 'deep-learning';
    }
    $merged['allowVisitorTemplateSwitch'] = !empty($merged['allowVisitorTemplateSwitch']);
    if (isset($input['sectionsVisibility']) && is_array($input['sectionsVisibility'])) {
        $baseVis = is_array($cur['sectionsVisibility'] ?? null) ? $cur['sectionsVisibility'] : [];
        $merged['sectionsVisibility'] = array_merge($baseVis, $input['sectionsVisibility']);
    }
    $json = json_encode($merged, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($driver === 'mysql') {
        $pdo->prepare("INSERT INTO app_meta (meta_key, meta_val) VALUES ('landing_v1', ?) ON DUPLICATE KEY UPDATE meta_val = VALUES(meta_val)")
            ->execute([$json]);
    } else {
        $pdo->prepare("INSERT OR REPLACE INTO app_meta (meta_key, meta_val) VALUES ('landing_v1', ?)")
            ->execute([$json]);
    }
    return $merged;
}

// راه‌اندازی خودکار جداول کاربران و مدیر کل
$TARRAH_ADMIN_ID = auth_init_schema($pdo, $DB_DRIVER);
`;

export const LOGOUT_PHP = `<?php
require_once __DIR__ . '/config.php';
$remTok = trim((string)($_COOKIE[TARRAH_REM_COOKIE] ?? ''));
if ($remTok !== '' && isset($pdo)) {
    try {
        $pdo->prepare("DELETE FROM auth_sessions WHERE token_hash = ?")->execute([hash('sha256', $remTok)]);
    } catch (Throwable $ignore) {}
}
auth_clear_remember_cookie();
$_SESSION = [];
if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();
    setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
}
session_destroy();
header('Location: login.php');
exit;
`;

export const MEDIA_PHP = `<?php
require_once __DIR__ . '/config.php';
$user = null;
$bearerHdr = (string)($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
if ($bearerHdr === '' && function_exists('getallheaders')) {
    foreach (getallheaders() as $hk => $hv) {
        if (strtolower((string)$hk) === 'authorization') { $bearerHdr = (string)$hv; break; }
    }
}
$bearerTok = '';
if (preg_match('/^Bearer\\s+(.+)$/i', trim($bearerHdr), $bm)) $bearerTok = trim($bm[1]);
elseif (!empty($_GET['token'])) $bearerTok = trim((string)$_GET['token']);
if ($bearerTok !== '') {
    try {
        $tHash = hash('sha256', $bearerTok);
        $tSt = $pdo->prepare("SELECT u.* FROM user_api_tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = ? LIMIT 1");
        $tSt->execute([$tHash]);
        $tRow = $tSt->fetch(PDO::FETCH_ASSOC);
        if ($tRow) $user = $tRow;
    } catch (Throwable $e) {}
}
if (!$user) {
    $user = require_login($pdo);
}
// آزادسازی فوری قفل سشن تا مرورگر بتواند چندین تصویر را هم‌زمان و موازی دانلود کند
if (session_status() === PHP_SESSION_ACTIVE) {
    @session_write_close();
}

$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
if ($id <= 0) { http_response_code(400); exit('شناسه نامعتبر'); }

$st = $pdo->prepare("SELECT * FROM user_uploads WHERE id = ? LIMIT 1");
$st->execute([$id]);
$row = $st->fetch();
if (!$row) { http_response_code(404); exit('فایل یافت نشد'); }

$canView = ((int)$row['user_id'] === (int)$user['id'])
    || (($user['role'] ?? '') === 'super_admin')
    || (($row['category'] ?? '') === 'avatar');
if (!$canView) { http_response_code(403); exit('دسترسی مجاز نیست'); }

$baseDir = realpath(__DIR__ . '/uploads');
$absPath = $baseDir ? realpath($baseDir . DIRECTORY_SEPARATOR . $row['stored_name']) : false;
if (!$baseDir || !$absPath || strpos($absPath, $baseDir . DIRECTORY_SEPARATOR) !== 0 || !is_file($absPath)) {
    http_response_code(404);
    exit('فایل روی دیسک یافت نشد');
}

$mime = (string)($row['mime_type'] ?? 'application/octet-stream');
$isThumb = !empty($_GET['thumb']) && strpos($mime, 'image/') === 0 && $mime !== 'image/svg+xml' && $mime !== 'image/gif';
$servePath = $absPath;
$serveMime = $mime;

// ساخت و کش بندانگشتی سبک (۲۲۰px) برای لود فوق‌سریع گالری تصاویر
if ($isThumb && function_exists('imagecreatetruecolor') && function_exists('getimagesize')) {
    $srcSize = (int)@filesize($absPath);
    if ($srcSize > 24576) {
        $thumbRoot = __DIR__ . '/storage/thumbs';
        if (!is_dir($thumbRoot)) {
            @mkdir($thumbRoot, 0750, true);
            @file_put_contents($thumbRoot . '/.htaccess', "Require all denied\\nDeny from all\\n");
        }
        $realThumbRoot = realpath($thumbRoot);
        $mtime = (int)@filemtime($absPath);
        $thumbName = 't_' . $id . '_' . $mtime . '.jpg';
        $thumbPath = $realThumbRoot ? ($realThumbRoot . DIRECTORY_SEPARATOR . $thumbName) : '';
        if ($thumbPath && strpos($thumbPath, $realThumbRoot . DIRECTORY_SEPARATOR) === 0) {
            if (!is_file($thumbPath)) {
                $info = @getimagesize($absPath);
                if (is_array($info) && ($info[0] ?? 0) > 0 && ($info[1] ?? 0) > 0) {
                    $ow = (int)$info[0];
                    $oh = (int)$info[1];
                    $srcImg = null;
                    if ($mime === 'image/jpeg' && function_exists('imagecreatefromjpeg')) $srcImg = @imagecreatefromjpeg($absPath);
                    elseif ($mime === 'image/png' && function_exists('imagecreatefrompng')) $srcImg = @imagecreatefrompng($absPath);
                    elseif ($mime === 'image/webp' && function_exists('imagecreatefromwebp')) $srcImg = @imagecreatefromwebp($absPath);
                    if ($srcImg) {
                        $maxW = 220;
                        $ratio = ($ow > $maxW || $oh > $maxW) ? min($maxW / $ow, $maxW / $oh) : 1;
                        $nw = max(1, (int)round($ow * $ratio));
                        $nh = max(1, (int)round($oh * $ratio));
                        $dstImg = @imagecreatetruecolor($nw, $nh);
                        if ($dstImg) {
                            $white = imagecolorallocate($dstImg, 255, 255, 255);
                            imagefill($dstImg, 0, 0, $white);
                            imagecopyresampled($dstImg, $srcImg, 0, 0, 0, 0, $nw, $nh, $ow, $oh);
                            @imagejpeg($dstImg, $thumbPath, 78);
                            imagedestroy($dstImg);
                        }
                        imagedestroy($srcImg);
                    }
                }
            }
            if (is_file($thumbPath) && filesize($thumbPath) > 0) {
                $servePath = $thumbPath;
                $serveMime = 'image/jpeg';
            }
        }
    }
}

$fSize = (int)@filesize($servePath);
$fMtime = (int)@filemtime($servePath);
$etag = '"' . md5($id . '_' . ($isThumb ? 'th_' : '') . $fSize . '_' . $fMtime) . '"';

header('X-Content-Type-Options: nosniff');
header('Cache-Control: private, max-age=604800, immutable');
header('ETag: ' . $etag);
header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $fMtime) . ' GMT');

$ifNoneMatch = trim((string)($_SERVER['HTTP_IF_NONE_MATCH'] ?? ''));
$ifModSince = trim((string)($_SERVER['HTTP_IF_MODIFIED_SINCE'] ?? ''));
if ($ifNoneMatch === $etag || ($ifModSince !== '' && strtotime($ifModSince) >= $fMtime)) {
    http_response_code(304);
    exit;
}

header('Content-Type: ' . $serveMime);
header('Content-Length: ' . $fSize);
readfile($servePath);
exit;
`;

export const LOGIN_PHP = `<?php
require_once __DIR__ . '/config.php';

if (current_user($pdo)) {
    header('Location: panel.php');
    exit;
}

$rawTab = (string)($_GET['tab'] ?? 'mobile');
$tab = in_array($rawTab, ['mobile', 'gmail', 'password', 'register'], true) ? $rawTab : 'mobile';
$errorMsg = '';
$infoMsg = '';
$otpStep = 'input';
$otpTarget = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!auth_verify_csrf()) {
        $errorMsg = 'نشست صفحه منقضی شده است؛ لطفاً دوباره تلاش کنید.';
    } else {
        $action = (string)($_POST['action'] ?? '');

        if ($action === 'request_mobile_otp') {
            $tab = 'mobile';
            $mob = auth_normalize_mobile($_POST['mobile'] ?? '');
            if ($mob === '') {
                $errorMsg = 'شماره موبایل معتبر نیست. مثال: 09123456789';
            } else {
                auth_issue_otp($pdo, 'mobile_login', 'mobile', $mob);
                $otpStep = 'verify';
                $otpTarget = $mob;
                $infoMsg = auth_is_demo_otp_enabled()
                    ? 'کد تایید ارسال شد. (تا زمان اتصال پنل پیامک، کد ۹۹۹۹ برای ورود فعال است)'
                    : 'کد تایید به شماره موبایل شما پیامک شد.';
            }
        } elseif ($action === 'verify_mobile_otp') {
            $tab = 'mobile';
            $mob = auth_normalize_mobile($_POST['mobile'] ?? '');
            $code = (string)($_POST['code'] ?? '');
            $otpStep = 'verify';
            $otpTarget = $mob;
            if ($mob === '' || !auth_verify_otp($pdo, 'mobile_login', $mob, $code)) {
                $errorMsg = 'کد تایید نادرست یا منقضی شده است.';
            } else {
                $st = $pdo->prepare("SELECT * FROM users WHERE mobile = ? LIMIT 1");
                $st->execute([$mob]);
                $u = $st->fetch();
                if (!$u) {
                    $fn = trim((string)($_POST['first_name'] ?? ''));
                    $ln = trim((string)($_POST['last_name'] ?? ''));
                    if ($fn === '') $fn = 'دبیر';
                    $av = 'avatar-' . random_int(1, 15);
                    $ins = $pdo->prepare("INSERT INTO users (username, first_name, last_name, mobile, avatar_id, role, plan, storage_quota_bytes) VALUES (?, ?, ?, ?, ?, 'teacher', 'free', ?)");
                    $ins->execute(['u_' . substr($mob, -6) . '_' . random_int(10, 99), $fn, $ln, $mob, $av, TARRAH_DEFAULT_QUOTA_BYTES]);
                    $uid = (int)$pdo->lastInsertId();
                } else {
                    $uid = (int)$u['id'];
                }
                auth_login_user_session($uid, $pdo);
                header('Location: panel.php');
                exit;
            }
        } elseif ($action === 'request_gmail_otp') {
            $tab = 'gmail';
            $em = auth_normalize_email($_POST['email'] ?? '');
            if ($em === '') {
                $errorMsg = 'لطفاً نشانی جیمیل یا ایمیل معتبر وارد کنید (مثال: name@gmail.com).';
            } else {
                auth_issue_otp($pdo, 'gmail_login', 'email', $em);
                $otpStep = 'verify';
                $otpTarget = $em;
                $infoMsg = auth_is_demo_otp_enabled()
                    ? 'کد تایید به جیمیل ارسال شد. (برای ورود سریع کد ۹۹۹۹ فعال است)'
                    : 'کد تایید به جیمیل شما ارسال شد.';
            }
        } elseif ($action === 'verify_gmail_otp') {
            $tab = 'gmail';
            $em = auth_normalize_email($_POST['email'] ?? '');
            $code = (string)($_POST['code'] ?? '');
            $otpStep = 'verify';
            $otpTarget = $em;
            if ($em === '' || !auth_verify_otp($pdo, 'gmail_login', $em, $code)) {
                $errorMsg = 'کد تایید جیمیل نادرست یا منقضی شده است.';
            } else {
                $st = $pdo->prepare("SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1");
                $st->execute([$em]);
                $u = $st->fetch();
                if (!$u) {
                    $prefix = explode('@', $em)[0];
                    $fn = trim((string)($_POST['first_name'] ?? '')) ?: $prefix;
                    $ln = trim((string)($_POST['last_name'] ?? ''));
                    $av = 'avatar-' . random_int(1, 15);
                    $ins = $pdo->prepare("INSERT INTO users (username, first_name, last_name, email, avatar_id, role, plan, storage_quota_bytes) VALUES (?, ?, ?, ?, ?, 'teacher', 'free', ?)");
                    $ins->execute([preg_replace('/[^a-z0-9._-]/', '', strtolower($prefix)) . '_' . random_int(10, 99), $fn, $ln, $em, $av, TARRAH_DEFAULT_QUOTA_BYTES]);
                    $uid = (int)$pdo->lastInsertId();
                } else {
                    $uid = (int)$u['id'];
                }
                auth_login_user_session($uid, $pdo);
                header('Location: panel.php');
                exit;
            }
        } elseif ($action === 'login_password') {
            $tab = 'password';
            $ident = trim((string)($_POST['identifier'] ?? ''));
            $pass = (string)($_POST['password'] ?? '');
            $identLow = strtolower($ident);
            $identMob = auth_normalize_mobile($ident);
            $st = $pdo->prepare("SELECT * FROM users WHERE LOWER(username) = ? OR LOWER(email) = ? OR (mobile != '' AND mobile = ?) LIMIT 1");
            $st->execute([$identLow, $identLow, $identMob]);
            $u = $st->fetch();
            if (!$u || !auth_verify_password($pass, (string)($u['password_hash'] ?? ''))) {
                $errorMsg = 'نام کاربری یا رمز عبور نادرست است.';
            } else {
                auth_login_user_session((int)$u['id'], $pdo);
                header('Location: panel.php');
                exit;
            }
        } elseif ($action === 'register_password') {
            $tab = 'register';
            $username = auth_normalize_username($_POST['username'] ?? '');
            $pass = (string)($_POST['password'] ?? '');
            $fn = trim((string)($_POST['first_name'] ?? ''));
            $ln = trim((string)($_POST['last_name'] ?? ''));
            $mobRaw = trim((string)($_POST['mobile'] ?? ''));
            $natRaw = trim((string)($_POST['national_code'] ?? ''));
            $mob = $mobRaw !== '' ? auth_normalize_mobile($mobRaw) : '';
            $nat = $natRaw !== '' ? auth_normalize_national_code($natRaw) : '';

            if (!preg_match('/^[a-z0-9._-]{3,32}$/', $username)) {
                $errorMsg = 'نام کاربری باید بین ۳ تا ۳۲ کاراکتر انگلیسی (حروف، عدد، نقطه یا خط تیره) باشد.';
            } elseif (strlen($pass) < 6) {
                $errorMsg = 'رمز عبور باید حداقل ۶ کاراکتر باشد.';
            } elseif ($fn === '') {
                $errorMsg = 'لطفاً نام خود را وارد کنید.';
            } elseif ($mobRaw !== '' && $mob === '') {
                $errorMsg = 'شماره موبایل معتبر نیست (مثال: 09123456789).';
            } elseif ($natRaw !== '' && $nat === '') {
                $errorMsg = 'کد ملی باید دقیقاً ۱۰ رقم باشد.';
            } else {
                $dup = $pdo->prepare("SELECT id FROM users WHERE LOWER(username) = ? LIMIT 1");
                $dup->execute([$username]);
                if ($dup->fetchColumn()) {
                    $errorMsg = 'این نام کاربری قبلاً ثبت شده است.';
                } elseif ($mob !== '' && (function() use ($pdo, $mob){ $s=$pdo->prepare("SELECT id FROM users WHERE mobile=? LIMIT 1"); $s->execute([$mob]); return (bool)$s->fetchColumn(); })()) {
                    $errorMsg = 'این شماره موبایل قبلاً در سامانه ثبت شده است.';
                } elseif ($nat !== '' && (function() use ($pdo, $nat){ $s=$pdo->prepare("SELECT id FROM users WHERE national_code=? LIMIT 1"); $s->execute([$nat]); return (bool)$s->fetchColumn(); })()) {
                    $errorMsg = 'این کد ملی قبلاً در سامانه ثبت شده است.';
                } else {
                    $av = 'avatar-' . random_int(1, 15);
                    $ins = $pdo->prepare("
                        INSERT INTO users (username, password_hash, first_name, last_name, mobile, national_code, avatar_id, role, plan, storage_quota_bytes)
                        VALUES (?, ?, ?, ?, ?, ?, ?, 'teacher', 'free', ?)
                    ");
                    $ins->execute([$username, auth_hash_password($pass), $fn, $ln, $mob, $nat, $av, TARRAH_DEFAULT_QUOTA_BYTES]);
                    auth_login_user_session((int)$pdo->lastInsertId(), $pdo);
                    header('Location: panel.php');
                    exit;
                }
            }
        }
    }
}
?>
<!DOCTYPE html>
<html lang="fa" dir="rtl" data-ui-theme="aurora-lilac">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ورود به سامانه طراح سوال</title>
  <script>if (window.self !== window.top) { try { window.top.location.replace(window.location.href); } catch (e) {} }</script>
  <link rel="icon" type="image/svg+xml" href="${APP_FAVICON_DATA_URI}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet">
  <style>
    <?= auth_get_shared_theme_css() ?>
    * { box-sizing: border-box; }
    html, body, button, input, select, option, optgroup, textarea { font-family: 'Vazirmatn', 'Vazir', Tahoma, sans-serif; }
    body { margin: 0; background: var(--ui-bg); color: var(--ui-text); min-height: 100vh; display: flex; flex-direction: column; }
    .main { flex: 1; display: flex; align-items: center; justify-content: center; padding: 28px 16px; }
    @keyframes loginCardIn { from { opacity: 0; transform: translateY(10px) scale(0.99); } to { opacity: 1; transform: translateY(0) scale(1); } }
    @keyframes tabPaneIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes menuPopIn { from { opacity: 0; transform: translateY(-4px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
    .card { width: 100%; max-width: 1040px; display: grid; grid-template-columns: 5fr 7fr; border-radius: 20px; overflow: hidden; border: 1px solid var(--ui-border); background: var(--ui-surface); box-shadow: 0 18px 48px rgba(15,23,42,0.08); animation: loginCardIn 280ms cubic-bezier(0.22,1,0.36,1) both; }
    .aside { background: var(--ui-sidebar-gradient, var(--ui-sidebar-bg)); color: var(--ui-sidebar-text); padding: 34px 28px; display: flex; flex-direction: column; justify-content: space-between; gap: 24px; border-left: 1px solid var(--ui-sidebar-border); }
    .aside-top-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
    .aside-brand { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .aside-brand img { width: 40px; height: 40px; border-radius: 10px; flex-shrink: 0; box-shadow: 0 4px 12px rgba(0,0,0,0.18); }
    .aside-brand-title { font-size: 17px; font-weight: 800; line-height: 1.3; margin: 0; color: var(--ui-sidebar-text); }
    @keyframes foldWordOpen { 0% { opacity: 0; transform: perspective(420px) rotateX(-82deg) translateY(-10%); } 65% { opacity: 1; transform: perspective(420px) rotateX(10deg) translateY(0); } 100% { opacity: 1; transform: perspective(420px) rotateX(0deg) translateY(0); } }
    .fold-text-root { display: inline-flex; flex-wrap: nowrap; align-items: baseline; gap: 0.24em; perspective: 420px; }
    .fold-text-word { display: inline-block; transform-origin: 50% 0%; backface-visibility: hidden; will-change: transform, opacity; animation: foldWordOpen 580ms cubic-bezier(0.22,1,0.36,1) both; }
    @media (prefers-reduced-motion: reduce) { .fold-text-word { animation: none !important; opacity: 1 !important; transform: none !important; } }
    .aside-brand-sub { font-size: 11.5px; color: var(--ui-sidebar-muted); opacity: 0.9; margin: 2px 0 0; line-height: 1.5; }
    .aside h1 { font-size: 23px; line-height: 1.5; margin: 18px 0 10px; }
    .aside p { font-size: 13.5px; line-height: 1.8; color: var(--ui-sidebar-muted); margin: 0; }
    .feat-list { display: flex; flex-direction: column; gap: 14px; border-top: 1px solid var(--ui-sidebar-border); padding-top: 18px; }
    .feat { display: flex; align-items: flex-start; gap: 12px; }
    .feat-ic { width: 34px; height: 34px; border-radius: 10px; background: var(--ui-sidebar-surface); display: flex; align-items: center; justify-content: center; flex-shrink: 0; font-size: 16px; }
    .feat b { display: block; font-size: 13.5px; margin-bottom: 2px; }
    .feat span { font-size: 12px; color: var(--ui-sidebar-muted); }
    .form-pane { padding: 34px 36px; display: flex; flex-direction: column; justify-content: center; }
    .tabs { position: relative; display: grid; grid-template-columns: repeat(3, 1fr); gap: 0; padding: 5px; background: var(--ui-surface-muted); border: 1px solid var(--ui-border); border-radius: 12px; margin-bottom: 20px; }
    .tabs-slider { position: absolute; top: 5px; bottom: 5px; right: 5px; width: calc((100% - 10px) / 3); border-radius: 9px; background: var(--ui-surface); box-shadow: 0 2px 8px rgba(0,0,0,0.07); transition: transform 260ms cubic-bezier(0.22,1,0.36,1); pointer-events: none; z-index: 0; }
    .tab-a { position: relative; z-index: 1; text-align: center; text-decoration: none; padding: 9px 8px; border-radius: 9px; font-size: 12.5px; font-weight: 700; color: var(--ui-text-muted); transition: color 180ms ease; cursor: pointer; border: none; background: transparent; font-family: inherit; }
    .tab-a.active { color: var(--ui-primary); }
    .tab-pane { display: none; }
    .tab-pane.active { display: block; animation: tabPaneIn 220ms cubic-bezier(0.22,1,0.36,1) both; }
    .alert-err { padding: 11px 14px; border-radius: 12px; background: #FEF2F2; border: 1px solid #FECACA; color: #991B1B; font-size: 12.5px; margin-bottom: 14px; animation: tabPaneIn 200ms ease both; }
    .alert-ok { padding: 11px 14px; border-radius: 12px; background: #ECFDF5; border: 1px solid #A7F3D0; color: #065F46; font-size: 12.5px; margin-bottom: 14px; animation: tabPaneIn 200ms ease both; }
    .fld { margin-bottom: 14px; }
    .fld label { display: block; font-size: 12px; font-weight: 700; margin-bottom: 6px; color: var(--ui-text); }
    .fld input { width: 100%; padding: 11px 13px; border-radius: 11px; border: 1px solid var(--ui-border-strong); background: var(--ui-surface); color: var(--ui-text); font-size: 13.5px; font-family: inherit; outline: none; transition: border-color 150ms ease, box-shadow 150ms ease; }
    .fld input:focus { border-color: var(--ui-primary); box-shadow: 0 0 0 3px var(--ui-primary-soft); }
    .fld .hint { font-size: 11.5px; color: var(--ui-text-muted); margin-top: 6px; line-height: 1.6; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .btn-primary { width: 100%; padding: 12px 16px; border-radius: 12px; border: none; background: var(--ui-primary); color: #fff; font-weight: 800; font-size: 14px; font-family: inherit; cursor: pointer; transition: background 150ms ease, transform 120ms ease; }
    .btn-primary:hover { background: var(--ui-primary-hover); }
    .btn-primary:active { transform: scale(0.99); }
    .sub-link { display: flex; justify-content: space-between; align-items: center; margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--ui-border); font-size: 12.5px; color: var(--ui-text-muted); }
    .sub-link a, .sub-link button { color: var(--ui-primary); font-weight: 700; text-decoration: none; background: none; border: none; font-family: inherit; font-size: inherit; cursor: pointer; padding: 0; }
    .sub-link a:hover, .sub-link button:hover { text-decoration: underline; }
    .tp-wrap { position: relative; flex-shrink: 0; }
    .tp-btn { display: inline-flex; align-items: center; gap: 7px; padding: 7px 11px; border-radius: 10px; border: 1px solid var(--ui-border); background: var(--ui-surface); color: var(--ui-text); font-family: inherit; font-size: 12px; font-weight: 700; cursor: pointer; transition: background 150ms ease, border-color 150ms ease; }
    .tp-on-dark .tp-btn { background: rgba(255,255,255,0.13); border-color: rgba(255,255,255,0.24); color: #ffffff; backdrop-filter: blur(4px); }
    .tp-on-dark .tp-btn:hover { background: rgba(255,255,255,0.22); }
    .tp-on-dark .tp-dots i { border-color: rgba(255,255,255,0.45); }
    [data-ui-theme="aurora-lilac"] .tp-on-dark .tp-btn { background: rgba(255,255,255,0.92); border-color: #C9BBED; color: #221A38; box-shadow: 0 2px 8px rgba(116,85,230,0.08); }
    [data-ui-theme="aurora-lilac"] .tp-on-dark .tp-btn:hover { background: #FFFFFF; border-color: #8D71F4; }
    [data-ui-theme="aurora-lilac"] .tp-on-dark .tp-dots i { border-color: rgba(34,26,56,0.2); }
    [data-ui-theme="aurora-lilac"] .feat-ic { background: rgba(255,255,255,0.92); border: 1px solid #DDD2F7; color: #6F4EE0; box-shadow: 0 2px 8px rgba(116,85,230,0.08); }
    [data-ui-theme="aurora-dusk"] .feat-ic { background: rgba(255,255,255,0.06); border: 1px solid #3E3461; color: #B7A2FA; }
    [data-ui-theme="aurora-dusk"] .btn-primary { color: #171226; }
    .tp-dots { display: inline-flex; gap: 3px; }
    .tp-dots i { width: 10px; height: 10px; border-radius: 999px; display: inline-block; border: 1px solid rgba(0,0,0,0.18); }
    .tp-menu { position: absolute; left: 0; top: calc(100% + 6px); width: 245px; max-width: calc(100vw - 32px); background: var(--ui-surface); border: 1px solid var(--ui-border-strong); border-radius: 12px; box-shadow: 0 14px 36px rgba(0,0,0,0.18); padding: 6px; display: none; flex-direction: column; gap: 3px; z-index: 90; color: var(--ui-text); }
    .tp-menu.open { display: flex; animation: menuPopIn 160ms cubic-bezier(0.22,1,0.36,1) both; }
    .tp-menu-hdr { font-size: 11px; font-weight: 700; color: var(--ui-text-muted); padding: 6px 8px; border-bottom: 1px solid var(--ui-border); }
    .tp-opt { display: flex; align-items: center; justify-content: space-between; padding: 7px 9px; border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--ui-text); cursor: pointer; font-family: inherit; text-align: right; transition: background 130ms ease, border-color 130ms ease; }
    .tp-opt:hover, .tp-opt.active { background: var(--ui-surface-muted); border-color: var(--ui-primary); }
    .tp-opt b { display: block; font-size: 12px; }
    .tp-opt small { font-size: 10.5px; color: var(--ui-text-muted); }
    @media (max-width: 860px) {
      .card { grid-template-columns: 1fr; }
      .aside { padding: 24px 20px; }
      .form-pane { padding: 24px 20px; }
      .grid2 { grid-template-columns: 1fr; }
    }
    <?= auth_get_custom_select_css() ?>
  </style>
</head>
<body>
  <main class="main">
    <div class="card">
      <aside class="aside">
        <div>
          <div class="aside-top-row">
            <div class="aside-brand">
              <img src="favicon.svg" alt="طراح سوال">
              <div>
                <p class="aside-brand-title"><span class="fold-text-root" aria-label="سامانه طراح سوال"><span class="fold-text-word" style="animation-delay:0ms">سامانه</span><span class="fold-text-word" style="animation-delay:95ms">طراح</span><span class="fold-text-word" style="animation-delay:190ms">سوال</span></span></p>
                <p class="aside-brand-sub">مدیریت هوشمند آزمون، بانک سوال و پاسخ‌نامه</p>
              </div>
            </div>
            <?= auth_render_theme_switcher_html(true) ?>
          </div>
          <h1>فضای کاری اختصاصی هر دبیر با بانک سوال استاندارد</h1>
          <p>آزمون‌ها و سوالات شما به‌صورت جداگانه ذخیره می‌شوند و از لحظه ورود به بانک سوالات عمومی سامانه دسترسی دارید.</p>
        </div>
        <div class="feat-list">
          <div class="feat"><div class="feat-ic"><?= auth_icon('book-open', 17) ?></div><div><b>بانک سوالات اختصاصی و عمومی</b><span>استفاده و کپی یک‌کلیکی از بانک سوالات آماده سامانه</span></div></div>
          <div class="feat"><div class="feat-ic"><?= auth_icon('users', 17) ?></div><div><b>اشتراک‌گذاری با همکاران (کد ملی)</b><span>اعطای دسترسی کل آزمون‌ها یا یک آزمون خاص به همکار</span></div></div>
          <div class="feat"><div class="feat-ic"><?= auth_icon('hard-drive', 17) ?></div><div><b>فضای آپلود اختصاصی (۱۰ تا ۱۰۰ مگابایت)</b><span>مدیریت تصاویر امتحانی و ۱۵ آواتار حرفه‌ای</span></div></div>
        </div>
        <div style="font-size:11.5px;opacity:0.8;display:flex;justify-content:space-between;align-items:center;border-top:1px solid var(--ui-sidebar-border);padding-top:14px;">
          <span>پلن‌های رایگان، حرفه‌ای و ویژه</span>
          <span><?= auth_today_jalali_full() ?></span>
        </div>
      </aside>

      <section class="form-pane">
        <div style="margin-bottom:16px;">
          <h2 style="margin:0 0 6px 0;font-size:20px;font-weight:700;">ورود یا ثبت‌نام سریع</h2>
          <p style="margin:0;font-size:12.5px;color:var(--ui-text-muted);">روش دلخواه خود را برای ورود به پنل کاربری انتخاب کنید.</p>
        </div>

        <div class="tabs" id="loginTabsBar" role="tablist">
          <div class="tabs-slider" id="loginTabsSlider"></div>
          <button type="button" data-login-tab="mobile" class="tab-a <?= $tab === 'mobile' ? 'active' : '' ?>" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;"><?= auth_icon('smartphone', 15) ?><span>موبایل</span></button>
          <button type="button" data-login-tab="gmail" class="tab-a <?= $tab === 'gmail' ? 'active' : '' ?>" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;"><?= auth_icon('mail', 15) ?><span>جیمیل</span></button>
          <button type="button" data-login-tab="password" class="tab-a <?= ($tab === 'password' || $tab === 'register') ? 'active' : '' ?>" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;"><?= auth_icon('key', 15) ?><span>نام کاربری</span></button>
        </div>

        <?php if ($errorMsg !== ''): ?><div class="alert-err" id="loginAlertErr"><?= auth_e($errorMsg) ?></div><?php endif; ?>
        <?php if ($infoMsg !== ''): ?><div class="alert-ok" id="loginAlertOk"><?= auth_e($infoMsg) ?></div><?php endif; ?>

        <!-- پنل موبایل -->
        <div class="tab-pane <?= $tab === 'mobile' ? 'active' : '' ?>" data-pane="mobile">
          <?php if ($tab === 'mobile' && $otpStep !== 'input'): ?>
            <form method="post">
              <?= auth_csrf_field() ?>
              <input type="hidden" name="action" value="verify_mobile_otp">
              <input type="hidden" name="mobile" value="<?= auth_e($otpTarget) ?>">
              <div class="fld">
                <label>کد تایید ارسال‌شده به <span dir="ltr"><?= auth_e($otpTarget) ?></span></label>
                <input type="text" name="code" dir="ltr" inputmode="numeric" placeholder="9999" required autofocus style="text-align:center;font-size:18px;letter-spacing:6px;font-weight:800;">
              </div>
              <div class="grid2">
                <div class="fld"><label>نام (برای کاربران جدید)</label><input type="text" name="first_name" placeholder="مثلاً: علی"></div>
                <div class="fld"><label>نام خانوادگی (اختیاری)</label><input type="text" name="last_name" placeholder="مثلاً: محمدی"></div>
              </div>
              <button type="submit" class="btn-primary">تایید و ورود به سامانه</button>
              <div class="sub-link"><span>شماره اشتباه است؟</span><a href="login.php?tab=mobile">تغییر شماره موبایل</a></div>
            </form>
          <?php else: ?>
            <form method="post">
              <?= auth_csrf_field() ?>
              <input type="hidden" name="action" value="request_mobile_otp">
              <div class="fld">
                <label>شماره موبایل</label>
                <input type="tel" name="mobile" dir="ltr" placeholder="09123456789" required value="<?= auth_e($_POST['mobile'] ?? '') ?>">
                <div class="hint">کد تایید پیامکی ارسال می‌شود (در حالت فعلی با کد <b>۹۹۹۹</b> نیز می‌توانید وارد شوید). اگر حساب نداشته باشید، حساب رایگان شما خودکار ساخته می‌شود.</div>
              </div>
              <button type="submit" class="btn-primary">ارسال کد تایید پیامکی</button>
            </form>
          <?php endif; ?>
        </div>

        <!-- پنل جیمیل -->
        <div class="tab-pane <?= $tab === 'gmail' ? 'active' : '' ?>" data-pane="gmail">
          <?php if ($tab === 'gmail' && $otpStep !== 'input'): ?>
            <form method="post">
              <?= auth_csrf_field() ?>
              <input type="hidden" name="action" value="verify_gmail_otp">
              <input type="hidden" name="email" value="<?= auth_e($otpTarget) ?>">
              <div class="fld">
                <label>کد تایید ارسال‌شده به <span dir="ltr"><?= auth_e($otpTarget) ?></span></label>
                <input type="text" name="code" dir="ltr" inputmode="numeric" placeholder="9999" required autofocus style="text-align:center;font-size:18px;letter-spacing:6px;font-weight:800;">
              </div>
              <div class="grid2">
                <div class="fld"><label>نام (اختیاری)</label><input type="text" name="first_name" placeholder="نام شما"></div>
                <div class="fld"><label>نام خانوادگی (اختیاری)</label><input type="text" name="last_name" placeholder="نام خانوادگی"></div>
              </div>
              <button type="submit" class="btn-primary">تایید جیمیل و ورود</button>
              <div class="sub-link"><span>ایمیل اشتباه است؟</span><a href="login.php?tab=gmail">تغییر نشانی جیمیل</a></div>
            </form>
          <?php else: ?>
            <form method="post">
              <?= auth_csrf_field() ?>
              <input type="hidden" name="action" value="request_gmail_otp">
              <div class="fld">
                <label>نشانی جیمیل (Gmail)</label>
                <input type="email" name="email" dir="ltr" placeholder="teacher@gmail.com" required value="<?= auth_e($_POST['email'] ?? '') ?>">
                <div class="hint">کد تایید به جیمیل شما ارسال می‌شود (در حالت فعلی کد <b>۹۹۹۹</b> نیز برای ورود سریع فعال است).</div>
              </div>
              <button type="submit" class="btn-primary">ارسال کد تایید به جیمیل</button>
            </form>
          <?php endif; ?>
        </div>

        <!-- پنل نام کاربری (ورود) -->
        <div class="tab-pane <?= $tab === 'password' ? 'active' : '' ?>" data-pane="password">
          <form method="post">
            <?= auth_csrf_field() ?>
            <input type="hidden" name="action" value="login_password">
            <div class="fld">
              <label>نام کاربری، موبایل یا ایمیل</label>
              <input type="text" name="identifier" dir="ltr" required placeholder="username" value="<?= auth_e($_POST['identifier'] ?? '') ?>">
            </div>
            <div class="fld">
              <label>رمز عبور</label>
              <input type="password" name="password" dir="ltr" required placeholder="••••••••">
            </div>
            <button type="submit" class="btn-primary">ورود به پنل کاربری</button>
            <div class="sub-link"><span>حساب کاربری ندارید؟</span><button type="button" data-login-tab="register">ثبت‌نام سریع با نام کاربری</button></div>
          </form>
        </div>

        <!-- پنل ثبت‌نام سریع -->
        <div class="tab-pane <?= $tab === 'register' ? 'active' : '' ?>" data-pane="register">
          <form method="post">
            <?= auth_csrf_field() ?>
            <input type="hidden" name="action" value="register_password">
            <div class="grid2">
              <div class="fld"><label>نام *</label><input type="text" name="first_name" required value="<?= auth_e($_POST['first_name'] ?? '') ?>"></div>
              <div class="fld"><label>نام خانوادگی</label><input type="text" name="last_name" value="<?= auth_e($_POST['last_name'] ?? '') ?>"></div>
            </div>
            <div class="grid2">
              <div class="fld"><label>نام کاربری انگلیسی *</label><input type="text" name="username" dir="ltr" required placeholder="ali.teacher" value="<?= auth_e($_POST['username'] ?? '') ?>"></div>
              <div class="fld"><label>رمز عبور (حداقل ۶ کاراکتر) *</label><input type="password" name="password" dir="ltr" required minlength="6"></div>
            </div>
            <div class="grid2">
              <div class="fld"><label>شماره موبایل (اختیاری)</label><input type="tel" name="mobile" dir="ltr" placeholder="09123456789" value="<?= auth_e($_POST['mobile'] ?? '') ?>"></div>
              <div class="fld"><label>کد ملی ۱۰ رقمی (برای اشتراک با همکار)</label><input type="text" name="national_code" dir="ltr" inputmode="numeric" placeholder="0012345678" value="<?= auth_e($_POST['national_code'] ?? '') ?>"></div>
            </div>
            <button type="submit" class="btn-primary">ساخت حساب رایگان و ورود</button>
            <div class="sub-link"><span>قبلاً ثبت‌نام کرده‌اید؟</span><button type="button" data-login-tab="password">بازگشت به صفحه ورود</button></div>
          </form>
        </div>
      </section>
    </div>
  </main>
  <script>
    (function(){
      var slider = document.getElementById('loginTabsSlider');
      var tabBtns = document.querySelectorAll('#loginTabsBar .tab-a');
      var panes = document.querySelectorAll('.tab-pane');
      function setLoginPane(name, pushUrl) {
        var topTab = (name === 'register') ? 'password' : name;
        var idx = topTab === 'mobile' ? 0 : (topTab === 'gmail' ? 1 : 2);
        if (slider) slider.style.transform = 'translateX(' + (-idx * 100) + '%)';
        tabBtns.forEach(function(b){
          b.classList.toggle('active', b.getAttribute('data-login-tab') === topTab);
        });
        panes.forEach(function(p){
          var match = p.getAttribute('data-pane') === name;
          p.classList.remove('active');
          if (match) {
            void p.offsetWidth;
            p.classList.add('active');
          }
        });
        if (pushUrl) {
          var err = document.getElementById('loginAlertErr');
          var ok = document.getElementById('loginAlertOk');
          if (err) err.style.display = 'none';
          if (ok) ok.style.display = 'none';
          try { window.history.replaceState(null, '', 'login.php?tab=' + encodeURIComponent(name)); } catch(e) {}
        }
      }
      setLoginPane(<?= json_encode($tab) ?>, false);
      document.querySelectorAll('[data-login-tab]').forEach(function(el){
        el.addEventListener('click', function(e){
          e.preventDefault();
          var target = el.getAttribute('data-login-tab');
          if (target) setLoginPane(target, true);
        });
      });
    })();
    <?= auth_render_theme_switcher_js() ?><?= auth_get_custom_select_js() ?>
  </script>
</body>
</html>
`;

export const PANEL_PHP = `<?php
require_once __DIR__ . '/config.php';
$user = require_login($pdo);
$isAdmin = (($user['role'] ?? '') === 'super_admin');

$allowedTabs = ['dashboard', 'builder', 'public', 'colleagues', 'media', 'plans', 'profile'];
if ($isAdmin) {
    $allowedTabs[] = 'admin';
    $allowedTabs[] = 'landing_themes';
    $allowedTabs[] = 'landing_content';
    $allowedTabs[] = 'landing_footer';
    $allowedTabs[] = 'backups';
    $allowedTabs[] = 'mobile_app';
}
$rawTab = (string)($_GET['tab'] ?? 'dashboard');
$tab = in_array($rawTab, $allowedTabs, true) ? $rawTab : 'dashboard';

$mobileChannelTest = null;
$mobileSendReport = null;
if ($isAdmin) {
    $mAutoInc = ($DB_DRIVER === 'mysql') ? 'INT AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS app_config_kv (config_key VARCHAR(100) PRIMARY KEY, config_value TEXT, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)");
        $pdo->exec("CREATE TABLE IF NOT EXISTS device_push_tokens (id {$mAutoInc}, user_id INT NOT NULL, push_token VARCHAR(512) NOT NULL UNIQUE, platform VARCHAR(40) NOT NULL DEFAULT 'android', app_version_code INT NOT NULL DEFAULT 0, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)");
        $pdo->exec("CREATE TABLE IF NOT EXISTS app_notifications (id {$mAutoInc}, title VARCHAR(200) NOT NULL, body TEXT NOT NULL, target_role VARCHAR(40) NOT NULL DEFAULT 'all', link_url VARCHAR(500) NOT NULL DEFAULT '', fcm_sent INT NOT NULL DEFAULT 0, fcm_failed INT NOT NULL DEFAULT 0, worker_batches INT NOT NULL DEFAULT 0, telegram_status VARCHAR(30) NOT NULL DEFAULT 'skipped', telegram_error VARCHAR(500) NOT NULL DEFAULT '', created_by INT DEFAULT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)");
        foreach ([
            "ALTER TABLE app_notifications ADD COLUMN fcm_failed INT NOT NULL DEFAULT 0",
            "ALTER TABLE app_notifications ADD COLUMN worker_batches INT NOT NULL DEFAULT 0",
            "ALTER TABLE app_notifications ADD COLUMN telegram_status VARCHAR(30) NOT NULL DEFAULT 'skipped'",
            "ALTER TABLE app_notifications ADD COLUMN telegram_error VARCHAR(500) NOT NULL DEFAULT ''",
        ] as $sqlNotifAlt) {
            try { $pdo->exec($sqlNotifAlt); } catch (Throwable $eAlt) {}
        }
    } catch (Throwable $eMobInit) {}
}
function panel_sanitize_notif_target(string $raw): string {
    $s = trim($raw);
    if ($s === '') return '';
    if (preg_match('#^https?://#i', $s)) return substr($s, 0, 500);
    if (preg_match('#^app://(dashboard|home|notifications|exams|builder|bank|colleagues|plans|settings|profile)$#i', $s)) {
        return strtolower($s);
    }
    return '';
}
function panel_notif_target_label(string $raw): string {
    $t = strtolower(trim($raw));
    switch ($t) {
        case 'app://notifications': return 'صندوق اعلان‌ها';
        case 'app://exams':
        case 'app://builder': return 'آزمون‌ها و طراح سوال';
        case 'app://bank': return 'بانک سوالات عمومی';
        case 'app://colleagues': return 'همکاران و اشتراک‌گذاری';
        case 'app://plans': return 'پلن و اشتراک';
        case 'app://settings':
        case 'app://profile': return 'تنظیمات و پروفایل';
        default: return 'صفحه اصلی اپلیکیشن';
    }
}
function panel_validate_worker_url(string $raw): string {
    $s = trim($raw);
    if ($s === '') return '';
    $parts = @parse_url($s);
    if (!is_array($parts)) return '';
    if (strtolower((string)($parts['scheme'] ?? '')) !== 'https') return '';
    if (!empty($parts['user']) || !empty($parts['pass'])) return '';
    $host = strtolower((string)($parts['host'] ?? ''));
    if ($host === '' || $host === 'localhost' || $host === '::1' || substr($host, -6) === '.local') return '';
    if (preg_match('/^(127\\.|10\\.|192\\.168\\.|169\\.254\\.|172\\.(1[6-9]|2\\d|3[0-1])\\.)/', $host)) return '';
    return substr($s, 0, 500);
}
function panel_load_app_config(PDO $pdo): array {
    $defaults = [
        'minAndroidVersionCode' => 1,
        'latestAndroidVersionCode' => 113,
        'forceUpdateEnabled' => false,
        'androidUpdateUrl' => 'https://ts.azmoongram.ir/',
        'androidUpdateMessage' => 'نسخه جدید اپلیکیشن طراح سوال منتشر شده است. لطفاً برای ادامه استفاده به‌روزرسانی کنید.',
        'requireAppSignature' => false,
        'onlyOfficialAppId' => false,
        'appSignatureSecret' => '',
        'fcmDeliveryMode' => 'worker',
        'fcmWorkerUrl' => '',
        'fcmWorkerSecret' => '',
        'telegramRelayEnabled' => true,
        'telegramChatId' => '',
    ];
    try {
        $rows = $pdo->query("SELECT config_key, config_value FROM app_config_kv")->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as $r) {
            $k = (string)$r['config_key'];
            $v = (string)($r['config_value'] ?? '');
            if (!array_key_exists($k, $defaults)) continue;
            if (is_bool($defaults[$k])) $defaults[$k] = ($v === '1' || strtolower($v) === 'true');
            elseif (is_int($defaults[$k])) $defaults[$k] = (int)$v;
            else $defaults[$k] = $v;
        }
    } catch (Throwable $e) {}
    return $defaults;
}
function panel_save_app_config_key(PDO $pdo, string $key, string $val, string $driver): void {
    if ($driver === 'mysql') {
        $st = $pdo->prepare("INSERT INTO app_config_kv (config_key, config_value, updated_at) VALUES (?, ?, NOW()) ON DUPLICATE KEY UPDATE config_value = VALUES(config_value), updated_at = NOW()");
        $st->execute([$key, $val]);
    } else {
        $st = $pdo->prepare("INSERT INTO app_config_kv (config_key, config_value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(config_key) DO UPDATE SET config_value = excluded.config_value, updated_at = CURRENT_TIMESTAMP");
        $st->execute([$key, $val]);
    }
}
$builderExamId = isset($_GET['exam_id']) ? (int)$_GET['exam_id'] : 0;
$builderSubTab = isset($_GET['subtab']) ? trim((string)$_GET['subtab']) : '';
$builderIView = isset($_GET['iview']) ? trim((string)$_GET['iview']) : '';
$builderBankExamId = isset($_GET['bank_exam_id']) ? (int)$_GET['bank_exam_id'] : 0;

$flashOk = trim((string)($_GET['ok'] ?? ($_GET['msg'] ?? '')));
$flashErr = trim((string)($_GET['err'] ?? ''));
$contactStep = '';
$contactChannel = '';
$contactTarget = '';

function panel_redirect($tab, $ok = '', $err = '', $extra = []) {
    $params = array_merge(['tab' => $tab], $extra);
    if ($ok !== '') $params['ok'] = $ok;
    if ($err !== '') $params['err'] = $err;
    header('Location: panel.php?' . http_build_query($params));
    exit;
}

function panel_extract_return_extra() {
    $raw = trim((string)($_POST['return_query'] ?? ''));
    if ($raw === '') return [];
    $parsed = [];
    parse_str($raw, $parsed);
    $safe = [];
    $allowKeys = ['q', 'exam_grade', 'exam_term', 'exam_track', 'sort_by', 'vis', 'filter_teacher', 'filter_user', 'filter_plan', 'p_my', 'pp_my', 'p_pub', 'pp_pub', 'p_exm', 'pp_exm', 'inspect_user'];
    foreach ($allowKeys as $k) {
        if (isset($parsed[$k]) && is_scalar($parsed[$k]) && (string)$parsed[$k] !== '') {
            $safe[$k] = (string)$parsed[$k];
        }
    }
    return $safe;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!auth_verify_csrf()) {
        panel_redirect($tab, '', 'نشست فرم منقضی شده است؛ لطفاً دوباره تلاش کنید.');
    }
    $action = (string)($_POST['action'] ?? '');

    if ($action === 'quick_create_exam') {
        $title = trim((string)($_POST['title'] ?? ''));
        $course = trim((string)($_POST['course_name'] ?? ''));
        $examGrade = tarrah_normalize_exam_grade($_POST['exam_grade'] ?? '');
        $examTerm = tarrah_normalize_exam_term($_POST['exam_term'] ?? '');
        $examTrack = tarrah_normalize_exam_track($_POST['exam_track'] ?? '');
        $isPub = ($isAdmin && !empty($_POST['make_public'])) ? 1 : 0;
        if ($title === '') $title = 'آزمون جدید';
        $ins = $pdo->prepare("
            INSERT INTO exams (
                title, province_office, district_office, school_and_shift, exam_title_and_year,
                course_name, grade_level, field_of_study, exam_grade, exam_term, exam_track,
                teacher_name, exam_date, duration, total_pages, page_number,
                stamp_text, footer_message, show_grader_row, persian_font, english_font,
                owner_user_id, is_public
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '۱', '۱', 'محل مهر مدرسه', 'موفق و پیروز باشید', 1, 'B Mitra', 'Courier New', ?, ?)
        ");
        $ins->execute([
            $title,
            'اداره کل آموزش و پرورش استان',
            'مدیریت آموزش و پرورش شهرستان',
            trim((string)($user['school_name'] ?? '')) ?: 'دبیرستان / هنرستان',
            'امتحانات نوبت اول سال تحصیلی ' . get_current_persian_academic_year(),
            $course,
            $examGrade,
            $examTrack,
            $examGrade,
            $examTerm,
            $examTrack,
            auth_user_full_name($user),
            get_current_persian_date_string(),
            '۷۵ دقیقه',
            (int)$user['id'],
            $isPub,
        ]);
        $newId = (int)$pdo->lastInsertId();
        apply_user_header_prefs_to_exam_db($pdo, $newId, (int)$user['id']);
        panel_redirect('builder', 'آزمون جدید با موفقیت ساخته شد.', '', ['exam_id' => $newId]);
    }

    if ($action === 'clone_exam') {
        $srcId = (int)($_POST['exam_id'] ?? 0);
        $res = clone_exam_for_user($pdo, $srcId, $user);
        if (!$res['ok']) {
            panel_redirect($tab, '', $res['error']);
        }
        panel_redirect('builder', 'نسخه اختصاصی این آزمون در حساب شما ذخیره شد و اکنون قابل ویرایش است.', '', ['exam_id' => (int)$res['id']]);
    }

    if ($action === 'rename_my_exam') {
        $renId = (int)($_POST['exam_id'] ?? 0);
        $newTitle = trim((string)($_POST['title'] ?? ''));
        $extra = panel_extract_return_extra();
        if ($newTitle === '') {
            panel_redirect($tab, '', 'نام آزمون نمی‌تواند خالی باشد.', $extra);
        }
        $st = $pdo->prepare("SELECT id, owner_user_id FROM exams WHERE id = ? LIMIT 1");
        $st->execute([$renId]);
        $ex = $st->fetch();
        if (!$ex || ((int)$ex['owner_user_id'] !== (int)$user['id'] && !$isAdmin)) {
            panel_redirect($tab, '', 'شما فقط می‌توانید نام آزمون‌های شخصی خود را تغییر دهید.', $extra);
        }
        $pdo->prepare("UPDATE exams SET title = ? WHERE id = ?")->execute([mb_substr($newTitle, 0, 160, 'UTF-8'), $renId]);
        panel_redirect($tab, 'نام آزمون با موفقیت تغییر یافت.', '', $extra);
    }

    if ($action === 'delete_my_exam') {
        $delId = (int)($_POST['exam_id'] ?? 0);
        $extra = panel_extract_return_extra();
        $st = $pdo->prepare("SELECT id, owner_user_id FROM exams WHERE id = ? LIMIT 1");
        $st->execute([$delId]);
        $ex = $st->fetch();
        if (!$ex || ((int)$ex['owner_user_id'] !== (int)$user['id'] && !$isAdmin)) {
            panel_redirect($tab, '', 'شما مجاز به حذف این آزمون نیستید.', $extra);
        }
        $pdo->prepare("DELETE FROM questions WHERE exam_id = ?")->execute([$delId]);
        $pdo->prepare("DELETE FROM colleague_shares WHERE exam_id = ?")->execute([$delId]);
        $pdo->prepare("DELETE FROM exams WHERE id = ?")->execute([$delId]);
        panel_redirect($tab, 'آزمون مورد نظر حذف شد.', '', $extra);
    }

    if ($action === 'bulk_delete_my_exams') {
        $rawIds = $_POST['exam_ids'] ?? [];
        if (!is_array($rawIds)) $rawIds = [];
        $ids = array_values(array_unique(array_filter(array_map('intval', $rawIds), function($x){ return $x > 0; })));
        $extra = panel_extract_return_extra();
        if (count($ids) === 0) {
            panel_redirect('dashboard', '', 'هیچ آزمونی انتخاب نشده است.', $extra);
        }
        $placeholders = implode(', ', array_fill(0, count($ids), '?'));
        $params = $ids;
        $ownerSql = '';
        if (!$isAdmin) {
            $ownerSql = ' AND owner_user_id = ?';
            $params[] = (int)$user['id'];
        }
        $stFind = $pdo->prepare("SELECT id FROM exams WHERE id IN ({$placeholders}){$ownerSql}");
        $stFind->execute($params);
        $allowedIds = array_map('intval', $stFind->fetchAll(PDO::FETCH_COLUMN));
        if (count($allowedIds) > 0) {
            $ph2 = implode(', ', array_fill(0, count($allowedIds), '?'));
            $pdo->beginTransaction();
            try {
                $pdo->prepare("DELETE FROM questions WHERE exam_id IN ({$ph2})")->execute($allowedIds);
                $pdo->prepare("DELETE FROM colleague_shares WHERE exam_id IN ({$ph2})")->execute($allowedIds);
                $pdo->prepare("DELETE FROM exams WHERE id IN ({$ph2})")->execute($allowedIds);
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) $pdo->rollBack();
                panel_redirect('dashboard', '', 'خطا در حذف گروهی آزمون‌ها.', $extra);
            }
        }
        panel_redirect('dashboard', jalali_digits_fa((string)count($allowedIds)) . ' آزمون انتخاب‌شده با موفقیت حذف شد.', '', $extra);
    }

    if ($action === 'add_colleague_share') {
        $nat = auth_normalize_national_code($_POST['target_national_code'] ?? '');
        $scope = (($_POST['scope'] ?? 'all') === 'exam') ? 'exam' : 'all';
        $shareExamId = $scope === 'exam' ? (int)($_POST['exam_id'] ?? 0) : null;

        if ($nat === '') {
            panel_redirect('colleagues', '', 'کد ملی همکار باید دقیقاً ۱۰ رقم باشد.');
        }
        if (!empty($user['national_code']) && $nat === (string)$user['national_code']) {
            panel_redirect('colleagues', '', 'نمی‌توانید کد ملی خودتان را وارد کنید.');
        }
        if ($scope === 'exam') {
            $exSt = $pdo->prepare("SELECT id, owner_user_id FROM exams WHERE id = ? LIMIT 1");
            $exSt->execute([$shareExamId]);
            $exRow = $exSt->fetch();
            if (!$exRow || ((int)$exRow['owner_user_id'] !== (int)$user['id'] && !$isAdmin)) {
                panel_redirect('colleagues', '', 'لطفاً یکی از آزمون‌های شخصی خود را انتخاب کنید.');
            }
        }
        $dup = $pdo->prepare("SELECT id FROM colleague_shares WHERE owner_user_id = ? AND target_national_code = ? AND scope = ? AND COALESCE(exam_id, 0) = ?");
        $dup->execute([(int)$user['id'], $nat, $scope, (int)($shareExamId ?? 0)]);
        if ($dup->fetchColumn()) {
            panel_redirect('colleagues', '', 'این سطح دسترسی قبلاً برای این کد ملی ثبت شده است.');
        }
        $pdo->prepare("INSERT INTO colleague_shares (owner_user_id, target_national_code, scope, exam_id) VALUES (?, ?, ?, ?)")
            ->execute([(int)$user['id'], $nat, $scope, $shareExamId]);
        panel_redirect('colleagues', 'دسترسی با موفقیت برای کد ملی ' . jalali_digits_fa($nat) . ' ثبت شد.');
    }

    if ($action === 'revoke_share') {
        $sid = (int)($_POST['share_id'] ?? 0);
        $st = $pdo->prepare("SELECT id, owner_user_id FROM colleague_shares WHERE id = ? LIMIT 1");
        $st->execute([$sid]);
        $row = $st->fetch();
        if ($row && ((int)$row['owner_user_id'] === (int)$user['id'] || $isAdmin)) {
            $pdo->prepare("DELETE FROM colleague_shares WHERE id = ?")->execute([$sid]);
            panel_redirect('colleagues', 'دسترسی همکار لغو شد.');
        }
        panel_redirect('colleagues', '', 'مورد اشتراک‌گذاری یافت نشد.');
    }

    if ($action === 'upload_media' || $action === 'upload_avatar') {
        $retTab = ($action === 'upload_avatar') ? 'profile' : 'media';
        if (empty($_FILES['media_file']['tmp_name']) || !is_uploaded_file($_FILES['media_file']['tmp_name'])) {
            panel_redirect($retTab, '', 'فایلی برای آپلود انتخاب نشده است.');
        }
        $rawBytes = (string)file_get_contents($_FILES['media_file']['tmp_name']);
        $size = strlen($rawBytes);
        if ($size <= 0 || $size > TARRAH_MAX_SINGLE_UPLOAD_BYTES) {
            panel_redirect($retTab, '', 'حجم هر فایل باید کمتر از ۱۰ مگابایت باشد.');
        }
        $det = auth_detect_upload_mime($rawBytes);
        if (!$det) {
            panel_redirect($retTab, '', 'فقط تصاویر استاندارد (PNG, JPG, WebP, GIF) یا فایل PDF مجاز هستند.');
        }
        if ($action === 'upload_avatar' && strpos($det['mime'], 'image/') !== 0) {
            panel_redirect('profile', '', 'برای آواتار پروفایل فقط فایل تصویری مجاز است.');
        }
        $storage = compute_user_storage($pdo, $user);
        if (!$storage['is_unlimited'] && ($storage['used_bytes'] + $size) > $storage['quota_bytes']) {
            panel_redirect($retTab, '', 'سقف فضای ذخیره‌سازی (' . auth_format_bytes_fa($storage['quota_bytes']) . ') شما پر شده است. ابتدا فایل‌ها یا تصاویر قدیمی را حذف کنید.');
        }

        $baseDir = __DIR__ . '/uploads';
        $userDirName = 'u' . (int)$user['id'];
        $userDir = $baseDir . DIRECTORY_SEPARATOR . $userDirName;
        if (!is_dir($userDir)) @mkdir($userDir, 0755, true);

        $fileName = 'f_' . time() . '_' . bin2hex(random_bytes(5)) . '.' . $det['ext'];
        $storedRel = $userDirName . '/' . $fileName;
        $targetAbs = $userDir . DIRECTORY_SEPARATOR . $fileName;
        file_put_contents($targetAbs, $rawBytes);

        $origName = preg_replace('/[^\\p{L}\\p{N}._\\-\\s]/u', '', (string)($_FILES['media_file']['name'] ?? ('file.' . $det['ext'])));
        $origName = mb_substr(trim($origName), 0, 120) ?: ('file.' . $det['ext']);
        $cat = ($action === 'upload_avatar') ? 'avatar' : ($det['mime'] === 'application/pdf' ? 'document' : 'image');

        $pdo->prepare("INSERT INTO user_uploads (user_id, original_name, stored_name, mime_type, size_bytes, category) VALUES (?, ?, ?, ?, ?, ?)")
            ->execute([(int)$user['id'], $origName, $storedRel, $det['mime'], $size, $cat]);
        $upId = (int)$pdo->lastInsertId();

        if ($action === 'upload_avatar') {
            $pdo->prepare("UPDATE users SET custom_avatar_url = ? WHERE id = ?")
                ->execute(['media.php?id=' . $upId, (int)$user['id']]);
            panel_redirect('profile', 'تصویر آواتار اختصاصی شما ذخیره شد.');
        }
        panel_redirect('media', 'فایل «' . $origName . '» با موفقیت آپلود شد.');
    }

    if ($action === 'delete_media') {
        $mid = (int)($_POST['media_id'] ?? 0);
        $retFilter = ($isAdmin && !empty($_POST['return_filter_user'])) ? (int)$_POST['return_filter_user'] : 0;
        $retExtra = $retFilter > 0 ? ['filter_user' => $retFilter] : [];
        $st = $pdo->prepare("SELECT * FROM user_uploads WHERE id = ? LIMIT 1");
        $st->execute([$mid]);
        $row = $st->fetch();
        if (!$row || ((int)$row['user_id'] !== (int)$user['id'] && !$isAdmin)) {
            panel_redirect('media', '', 'شما مجاز به حذف این فایل نیستید.', $retExtra);
        }
        $baseDir = realpath(__DIR__ . '/uploads');
        $absPath = $baseDir ? realpath($baseDir . DIRECTORY_SEPARATOR . $row['stored_name']) : false;
        if ($baseDir && $absPath && strpos($absPath, $baseDir . DIRECTORY_SEPARATOR) === 0 && is_file($absPath)) {
            @unlink($absPath);
        }
        $pdo->prepare("DELETE FROM user_uploads WHERE id = ?")->execute([$mid]);
        $pdo->prepare("UPDATE users SET custom_avatar_url = '' WHERE id = ? AND custom_avatar_url = ?")
            ->execute([(int)$row['user_id'], 'media.php?id=' . $mid]);
        panel_redirect('media', 'فایل حذف و فضای مصرفی آزاد شد.', '', $retExtra);
    }

    if ($action === 'delete_exam_image') {
        $src = (string)($_POST['source'] ?? '');
        $eid = (int)($_POST['exam_id'] ?? 0);
        $qid = (int)($_POST['question_id'] ?? 0);
        $imgIdx = (int)($_POST['image_index'] ?? -1);
        $imgId = trim((string)($_POST['image_id'] ?? ''));
        $retFilter = ($isAdmin && !empty($_POST['return_filter_user'])) ? (int)$_POST['return_filter_user'] : 0;
        $retExtra = $retFilter > 0 ? ['filter_user' => $retFilter] : [];

        $stEx = $pdo->prepare("SELECT id, owner_user_id, page_images_json, logo_data_url FROM exams WHERE id = ? LIMIT 1");
        $stEx->execute([$eid]);
        $exRow = $stEx->fetch();
        if (!$exRow || ((int)$exRow['owner_user_id'] !== (int)$user['id'] && !$isAdmin)) {
            panel_redirect('media', '', 'شما مجاز به حذف تصویر این آزمون نیستید.', $retExtra);
        }

        if ($src === 'logo') {
            $pdo->prepare("UPDATE exams SET logo_data_url = '' WHERE id = ?")->execute([$eid]);
            panel_redirect('media', 'لوگوی سربرگ آزمون حذف و فضای مصرفی آزاد شد.', '', $retExtra);
        }

        if ($src === 'page') {
            $arr = json_decode((string)($exRow['page_images_json'] ?? '[]'), true);
            if (!is_array($arr)) $arr = [];
            $next = [];
            foreach ($arr as $idx => $item) {
                if ($imgId !== '' && is_array($item) && (string)($item['id'] ?? '') === $imgId) continue;
                if ($imgId === '' && (int)$idx === $imgIdx) continue;
                $next[] = $item;
            }
            $pdo->prepare("UPDATE exams SET page_images_json = ? WHERE id = ?")
                ->execute([json_encode(array_values($next), JSON_UNESCAPED_UNICODE), $eid]);
            panel_redirect('media', 'تصویر صفحه از آزمون حذف و فضای مصرفی آزاد شد.', '', $retExtra);
        }

        if ($src === 'question' && $qid > 0) {
            $stQ = $pdo->prepare("SELECT id, images_json FROM questions WHERE id = ? AND exam_id = ? LIMIT 1");
            $stQ->execute([$qid, $eid]);
            $qRow = $stQ->fetch();
            if (!$qRow) {
                panel_redirect('media', '', 'سوال مورد نظر یافت نشد.', $retExtra);
            }
            $arr = json_decode((string)($qRow['images_json'] ?? '[]'), true);
            if (!is_array($arr)) $arr = [];
            $next = [];
            foreach ($arr as $idx => $item) {
                if ($imgId !== '' && is_array($item) && (string)($item['id'] ?? '') === $imgId) continue;
                if ($imgId === '' && (int)$idx === $imgIdx) continue;
                $next[] = $item;
            }
            $pdo->prepare("UPDATE questions SET images_json = ? WHERE id = ? AND exam_id = ?")
                ->execute([json_encode(array_values($next), JSON_UNESCAPED_UNICODE), $qid, $eid]);
            panel_redirect('media', 'تصویر از سوال حذف و فضای مصرفی آزاد شد.', '', $retExtra);
        }
        panel_redirect('media', '', 'اطلاعات تصویر نامعتبر است.', $retExtra);
    }

    if ($action === 'update_profile') {
        $fn = mb_substr(trim((string)($_POST['first_name'] ?? '')), 0, 60);
        $ln = mb_substr(trim((string)($_POST['last_name'] ?? '')), 0, 60);
        $un = auth_normalize_username($_POST['username'] ?? '');
        $natRaw = trim((string)($_POST['national_code'] ?? ''));
        $nat = $natRaw !== '' ? auth_normalize_national_code($natRaw) : '';
        $job = mb_substr(trim((string)($_POST['job_title'] ?? '')), 0, 80);
        $school = mb_substr(trim((string)($_POST['school_name'] ?? '')), 0, 120);
        $av = (string)($_POST['avatar_id'] ?? 'avatar-1');
        $presets = auth_get_preset_avatars();
        if (!isset($presets[$av])) $av = 'avatar-1';
        $clearCustomAv = !empty($_POST['use_preset_avatar']);

        if ($natRaw !== '' && $nat === '') {
            panel_redirect('profile', '', 'کد ملی باید دقیقاً ۱۰ رقم باشد.');
        }
        if ($un !== '' && !preg_match('/^[a-z0-9._-]{3,32}$/', $un)) {
            panel_redirect('profile', '', 'نام کاربری باید بین ۳ تا ۳۲ کاراکتر انگلیسی باشد.');
        }
        if ($un !== '') {
            $d = $pdo->prepare("SELECT id FROM users WHERE LOWER(username) = ? AND id != ? LIMIT 1");
            $d->execute([$un, (int)$user['id']]);
            if ($d->fetchColumn()) panel_redirect('profile', '', 'این نام کاربری توسط شخص دیگری ثبت شده است.');
        }
        if ($nat !== '') {
            $d2 = $pdo->prepare("SELECT id FROM users WHERE national_code = ? AND id != ? LIMIT 1");
            $d2->execute([$nat, (int)$user['id']]);
            if ($d2->fetchColumn()) panel_redirect('profile', '', 'این کد ملی قبلاً ثبت شده است.');
        }

        $sql = "UPDATE users SET first_name=?, last_name=?, username=?, national_code=?, job_title=?, school_name=?, avatar_id=?"
             . ($clearCustomAv ? ", custom_avatar_url=''" : "")
             . " WHERE id=?";
        $pdo->prepare($sql)->execute([$fn, $ln, $un, $nat, $job, $school, $av, (int)$user['id']]);
        panel_redirect('profile', 'مشخصات پروفایل و آواتار با موفقیت ذخیره شد.');
    }

    if ($action === 'request_contact_code') {
        $tab = 'profile';
        $ch = (($_POST['channel'] ?? 'mobile') === 'email') ? 'email' : 'mobile';
        $tgt = ($ch === 'mobile') ? auth_normalize_mobile($_POST['target'] ?? '') : auth_normalize_email($_POST['target'] ?? '');
        if ($tgt === '') {
            $flashErr = ($ch === 'mobile') ? 'شماره موبایل جدید معتبر نیست.' : 'نشانی ایمیل جدید معتبر نیست.';
        } else {
            $col = ($ch === 'mobile') ? 'mobile' : 'email';
            $dup = $pdo->prepare("SELECT id FROM users WHERE {$col} = ? AND id != ? LIMIT 1");
            $dup->execute([$tgt, (int)$user['id']]);
            if ($dup->fetchColumn()) {
                $flashErr = ($ch === 'mobile') ? 'این شماره موبایل برای حساب دیگری ثبت شده است.' : 'این ایمیل برای حساب دیگری ثبت شده است.';
            } else {
                auth_issue_otp($pdo, 'change_' . $ch, $ch, $tgt);
                $contactStep = 'verify';
                $contactChannel = $ch;
                $contactTarget = $tgt;
                $flashOk = 'کد تایید به ' . $tgt . ' ارسال شد. (در حالت فعلی کد ۹۹۹۹ نیز قابل قبول است)';
            }
        }
    }

    if ($action === 'verify_contact_code') {
        $ch = (($_POST['channel'] ?? 'mobile') === 'email') ? 'email' : 'mobile';
        $tgt = ($ch === 'mobile') ? auth_normalize_mobile($_POST['target'] ?? '') : auth_normalize_email($_POST['target'] ?? '');
        $code = (string)($_POST['code'] ?? '');
        if ($tgt === '' || !auth_verify_otp($pdo, 'change_' . $ch, $tgt, $code)) {
            panel_redirect('profile', '', 'کد تایید نادرست یا منقضی شده است.');
        }
        $col = ($ch === 'mobile') ? 'mobile' : 'email';
        $pdo->prepare("UPDATE users SET {$col} = ? WHERE id = ?")->execute([$tgt, (int)$user['id']]);
        panel_redirect('profile', ($ch === 'mobile' ? 'شماره موبایل' : 'نشانی ایمیل') . ' با موفقیت تایید و بروزرسانی شد.');
    }

    if ($action === 'update_password') {
        $cur = (string)($_POST['current_password'] ?? '');
        $newP = (string)($_POST['new_password'] ?? '');
        if (strlen($newP) < 6) {
            panel_redirect('profile', '', 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.');
        }
        if (!empty($user['password_hash']) && !auth_verify_password($cur, (string)$user['password_hash'])) {
            panel_redirect('profile', '', 'رمز عبور فعلی نادرست است.');
        }
        $pdo->prepare("UPDATE users SET password_hash = ? WHERE id = ?")->execute([auth_hash_password($newP), (int)$user['id']]);
        panel_redirect('profile', 'رمز عبور شما با موفقیت ذخیره شد.');
    }

    // اقدامات اختصاصی مدیر کل (rostami)
    if ($isAdmin && $action === 'admin_save_landing') {
        $mode = (string)($_POST['landing_mode'] ?? 'all');
        $payload = [];
        if ($mode === 'themes') {
            $payload['activeTemplate'] = (string)($_POST['activeTemplate'] ?? 'deep-learning');
            $payload['allowVisitorTemplateSwitch'] = !empty($_POST['allowVisitorTemplateSwitch']);
            auth_save_landing_settings($pdo, $DB_DRIVER, $payload);
            panel_redirect('landing_themes', 'تم فعال صفحه اصلی با موفقیت ذخیره شد.');
        } elseif ($mode === 'inline') {
            $payload['activeTemplate'] = (string)($_POST['activeTemplate'] ?? 'deep-learning');
            if (trim((string)($_POST['heroTitle'] ?? '')) !== '') $payload['heroTitle'] = trim((string)$_POST['heroTitle']);
            if (trim((string)($_POST['heroSubtitle'] ?? '')) !== '') $payload['heroSubtitle'] = trim((string)$_POST['heroSubtitle']);
            if (trim((string)($_POST['featuresHeading'] ?? '')) !== '') $payload['featuresHeading'] = trim((string)$_POST['featuresHeading']);
            if (trim((string)($_POST['androidTitle'] ?? '')) !== '') $payload['androidTitle'] = trim((string)$_POST['androidTitle']);
            if (trim((string)($_POST['footerNote'] ?? '')) !== '') $payload['footerNote'] = trim((string)$_POST['footerNote']);
            auth_save_landing_settings($pdo, $DB_DRIVER, $payload);
            panel_redirect('landing_themes', 'تغییرات ویرایش مستقیم روی صفحه با موفقیت ذخیره شد.');
        } elseif ($mode === 'content') {
            $payload = [
                'brandName' => trim((string)($_POST['brandName'] ?? 'طراح سوال')),
                'brandTagline' => trim((string)($_POST['brandTagline'] ?? '')),
                'heroKicker' => trim((string)($_POST['heroKicker'] ?? '')),
                'heroTitle' => trim((string)($_POST['heroTitle'] ?? '')),
                'heroSubtitle' => trim((string)($_POST['heroSubtitle'] ?? '')),
                'heroPrimaryCta' => trim((string)($_POST['heroPrimaryCta'] ?? 'ورود به داشبورد')),
                'heroSecondaryCta' => trim((string)($_POST['heroSecondaryCta'] ?? 'آزمایش زنده امکانات')),
                'featuresHeading' => trim((string)($_POST['featuresHeading'] ?? '')),
                'featuresSubheading' => trim((string)($_POST['featuresSubheading'] ?? '')),
                'androidBadge' => trim((string)($_POST['androidBadge'] ?? '')),
                'androidTitle' => trim((string)($_POST['androidTitle'] ?? '')),
                'androidDescription' => trim((string)($_POST['androidDescription'] ?? '')),
                'cafebazaarLabel' => trim((string)($_POST['cafebazaarLabel'] ?? 'دریافت از کافه‌بازار')),
                'cafebazaarUrl' => trim((string)($_POST['cafebazaarUrl'] ?? '')),
                'myketLabel' => trim((string)($_POST['myketLabel'] ?? 'دریافت از مایکت')),
                'myketUrl' => trim((string)($_POST['myketUrl'] ?? '')),
                'sectionsVisibility' => [
                    'interactiveLab' => !empty($_POST['vis_interactiveLab']),
                    'specializedTools' => !empty($_POST['vis_specializedTools']),
                    'headerShowcase' => !empty($_POST['vis_headerShowcase']),
                    'features' => !empty($_POST['vis_features']),
                    'steps' => !empty($_POST['vis_steps']),
                    'mobileApp' => !empty($_POST['vis_mobileApp']),
                    'plans' => !empty($_POST['vis_plans']),
                    'testimonials' => !empty($_POST['vis_testimonials']),
                    'faqs' => !empty($_POST['vis_faqs']),
                    'finalCta' => !empty($_POST['vis_finalCta']),
                ],
            ];
            auth_save_landing_settings($pdo, $DB_DRIVER, $payload);
            panel_redirect('landing_content', 'محتوا و وضعیت نمایش بخش‌های صفحه اصلی ذخیره شد.');
        } elseif ($mode === 'footer') {
            $payload = [
                'seoTitle' => trim((string)($_POST['seoTitle'] ?? '')),
                'seoDescription' => trim((string)($_POST['seoDescription'] ?? '')),
                'seoKeywords' => trim((string)($_POST['seoKeywords'] ?? '')),
                'canonicalUrl' => trim((string)($_POST['canonicalUrl'] ?? '')),
                'footerNote' => trim((string)($_POST['footerNote'] ?? '')),
                'footerPhone' => trim((string)($_POST['footerPhone'] ?? '')),
                'footerEmail' => trim((string)($_POST['footerEmail'] ?? '')),
                'footerAddress' => trim((string)($_POST['footerAddress'] ?? '')),
                'footerHours' => trim((string)($_POST['footerHours'] ?? '')),
                'socialTelegram' => trim((string)($_POST['socialTelegram'] ?? '')),
                'socialInstagram' => trim((string)($_POST['socialInstagram'] ?? '')),
                'socialEitaa' => trim((string)($_POST['socialEitaa'] ?? '')),
                'socialBale' => trim((string)($_POST['socialBale'] ?? '')),
                'socialAparat' => trim((string)($_POST['socialAparat'] ?? '')),
                'socialLinkedin' => trim((string)($_POST['socialLinkedin'] ?? '')),
                'footerTrustTitle' => trim((string)($_POST['footerTrustTitle'] ?? '')),
                'footerTrustDesc' => trim((string)($_POST['footerTrustDesc'] ?? '')),
            ];
            auth_save_landing_settings($pdo, $DB_DRIVER, $payload);
            panel_redirect('landing_footer', 'تنظیمات سئو و فوتر صفحه اصلی با موفقیت ذخیره شد.');
        } else {
            $payload = [
                'activeTemplate' => (string)($_POST['activeTemplate'] ?? 'deep-learning'),
                'allowVisitorTemplateSwitch' => !empty($_POST['allowVisitorTemplateSwitch']),
                'brandName' => trim((string)($_POST['brandName'] ?? 'طراح سوال')),
                'brandTagline' => trim((string)($_POST['brandTagline'] ?? '')),
                'seoTitle' => trim((string)($_POST['seoTitle'] ?? '')),
                'seoDescription' => trim((string)($_POST['seoDescription'] ?? '')),
                'seoKeywords' => trim((string)($_POST['seoKeywords'] ?? '')),
                'heroKicker' => trim((string)($_POST['heroKicker'] ?? '')),
                'heroTitle' => trim((string)($_POST['heroTitle'] ?? '')),
                'heroSubtitle' => trim((string)($_POST['heroSubtitle'] ?? '')),
                'heroPrimaryCta' => trim((string)($_POST['heroPrimaryCta'] ?? 'ورود به داشبورد')),
                'heroSecondaryCta' => trim((string)($_POST['heroSecondaryCta'] ?? 'آزمایش زنده امکانات')),
                'featuresHeading' => trim((string)($_POST['featuresHeading'] ?? '')),
                'featuresSubheading' => trim((string)($_POST['featuresSubheading'] ?? '')),
                'androidBadge' => trim((string)($_POST['androidBadge'] ?? '')),
                'androidTitle' => trim((string)($_POST['androidTitle'] ?? '')),
                'androidDescription' => trim((string)($_POST['androidDescription'] ?? '')),
                'cafebazaarLabel' => trim((string)($_POST['cafebazaarLabel'] ?? 'دریافت از کافه‌بازار')),
                'cafebazaarUrl' => trim((string)($_POST['cafebazaarUrl'] ?? '')),
                'myketLabel' => trim((string)($_POST['myketLabel'] ?? 'دریافت از مایکت')),
                'myketUrl' => trim((string)($_POST['myketUrl'] ?? '')),
                'footerNote' => trim((string)($_POST['footerNote'] ?? '')),
            ];
            auth_save_landing_settings($pdo, $DB_DRIVER, $payload);
            panel_redirect('landing_themes', 'تنظیمات قالب، متن‌ها و سئوی صفحه اصلی با موفقیت ذخیره شد.');
        }
    }

    if ($isAdmin && $action === 'admin_set_plan') {
        $targetUid = (int)($_POST['user_id'] ?? 0);
        $rawPlan = (string)($_POST['plan'] ?? 'free');
        $nextPlan = in_array($rawPlan, ['free', 'pro', 'vip'], true) ? $rawPlan : 'free';
        $quotaMb = isset($_POST['storage_quota_mb']) ? (int)$_POST['storage_quota_mb'] : 0;
        $quotaBytes = ($quotaMb >= 10) ? ($quotaMb * 1024 * 1024) : auth_plan_default_quota_bytes($nextPlan);
        $pdo->prepare("UPDATE users SET plan = ?, storage_quota_bytes = ? WHERE id = ? AND role != 'super_admin'")
            ->execute([$nextPlan, $quotaBytes, $targetUid]);
        panel_redirect('admin', 'اشتراک و سهمیه فضای کاربر بروزرسانی شد.');
    }

    if ($isAdmin && $action === 'admin_toggle_public') {
        $eid = (int)($_POST['exam_id'] ?? 0);
        $nextPub = !empty($_POST['is_public']) ? 1 : 0;
        $rawRet = (string)($_POST['return_tab'] ?? 'admin');
        $retTab = in_array($rawRet, ['dashboard', 'public', 'admin'], true) ? $rawRet : 'admin';
        $inspectBack = (int)($_POST['inspect_user'] ?? 0);
        $pdo->prepare("UPDATE exams SET is_public = ? WHERE id = ?")->execute([$nextPub, $eid]);
        $extra = panel_extract_return_extra();
        if ($retTab === 'admin' && $inspectBack > 0) $extra['inspect_user'] = $inspectBack;
        panel_redirect($retTab, $nextPub ? 'آزمون در بانک سوالات عمومی منتشر شد.' : 'آزمون از بانک عمومی خارج شد.', '', $extra);
    }

    if ($isAdmin && $action === 'admin_delete_exam') {
        $eid = (int)($_POST['exam_id'] ?? 0);
        $rawRet = (string)($_POST['return_tab'] ?? 'admin');
        $retTab = in_array($rawRet, ['dashboard', 'public', 'admin'], true) ? $rawRet : 'admin';
        $inspectBack = (int)($_POST['inspect_user'] ?? 0);
        $extra = panel_extract_return_extra();
        if ($retTab === 'admin' && $inspectBack > 0) $extra['inspect_user'] = $inspectBack;
        if ($eid <= 0) {
            panel_redirect($retTab, '', 'شناسه آزمون نامعتبر است.', $extra);
        }
        $pdo->prepare("DELETE FROM questions WHERE exam_id = ?")->execute([$eid]);
        $pdo->prepare("DELETE FROM colleague_shares WHERE exam_id = ?")->execute([$eid]);
        $pdo->prepare("DELETE FROM exams WHERE id = ?")->execute([$eid]);
        panel_redirect($retTab, 'آزمون و بانک سوال مورد نظر با موفقیت حذف شد.', '', $extra);
    }

    if ($isAdmin && $action === 'admin_save_mobile_config') {
        $tab = 'mobile_app';
        $minV = max(0, (int)($_POST['minAndroidVersionCode'] ?? 1));
        $latV = max(1, (int)($_POST['latestAndroidVersionCode'] ?? 113));
        panel_save_app_config_key($pdo, 'minAndroidVersionCode', (string)$minV, $DB_DRIVER);
        panel_save_app_config_key($pdo, 'latestAndroidVersionCode', (string)$latV, $DB_DRIVER);
        panel_save_app_config_key($pdo, 'forceUpdateEnabled', !empty($_POST['forceUpdateEnabled']) ? '1' : '0', $DB_DRIVER);
        panel_save_app_config_key($pdo, 'androidUpdateUrl', trim((string)($_POST['androidUpdateUrl'] ?? '')), $DB_DRIVER);
        panel_save_app_config_key($pdo, 'androidUpdateMessage', trim((string)($_POST['androidUpdateMessage'] ?? '')), $DB_DRIVER);
        panel_save_app_config_key($pdo, 'onlyOfficialAppId', !empty($_POST['onlyOfficialAppId']) ? '1' : '0', $DB_DRIVER);
        panel_save_app_config_key($pdo, 'requireAppSignature', !empty($_POST['requireAppSignature']) ? '1' : '0', $DB_DRIVER);
        $sigSec = trim((string)($_POST['appSignatureSecret'] ?? ''));
        if ($sigSec !== '') panel_save_app_config_key($pdo, 'appSignatureSecret', $sigSec, $DB_DRIVER);
        $dMode = (string)($_POST['fcmDeliveryMode'] ?? 'worker');
        if (!in_array($dMode, ['worker', 'telegram'], true)) $dMode = 'worker';
        panel_save_app_config_key($pdo, 'fcmDeliveryMode', $dMode, $DB_DRIVER);
        $rawWu = trim((string)($_POST['fcmWorkerUrl'] ?? ''));
        $validWu = panel_validate_worker_url($rawWu);
        if ($rawWu !== '' && $validWu === '') {
            $flashErr = 'آدرس Cloudflare Worker باید یک آدرس عمومی معتبر با https:// باشد.';
        } else {
            panel_save_app_config_key($pdo, 'fcmWorkerUrl', $validWu, $DB_DRIVER);
            $wSec = trim((string)($_POST['fcmWorkerSecret'] ?? ''));
            if ($wSec !== '') panel_save_app_config_key($pdo, 'fcmWorkerSecret', $wSec, $DB_DRIVER);
            panel_save_app_config_key($pdo, 'telegramRelayEnabled', !empty($_POST['telegramRelayEnabled']) ? '1' : '0', $DB_DRIVER);
            panel_save_app_config_key($pdo, 'telegramChatId', trim((string)($_POST['telegramChatId'] ?? '')), $DB_DRIVER);
            $flashOk = 'تنظیمات دسترسی اپلیکیشن، Cloudflare Worker و تلگرام ذخیره شد.';
        }
    }

    if ($isAdmin && $action === 'admin_test_mobile_channels') {
        $tab = 'mobile_app';
        $mCfgT = panel_load_app_config($pdo);
        $workerRes = ['configured' => false, 'ok' => false, 'latencyMs' => 0, 'telegramReady' => false, 'hasDefaultTelegramChatId' => false, 'error' => ''];
        if (!function_exists('curl_init')) {
            $workerRes['error'] = 'افزونه cURL روی سرور PHP فعال نیست.';
        } else {
            $validWu = panel_validate_worker_url((string)$mCfgT['fcmWorkerUrl']);
            if ($validWu === '') {
                $workerRes['error'] = 'آدرس Cloudflare Worker ثبت نشده است.';
            } else {
                $workerRes['configured'] = true;
                $healthUrl = preg_replace('#/send/?$#i', '/health', $validWu);
                if ($healthUrl === $validWu) {
                    $pu = @parse_url($validWu);
                    $healthUrl = 'https://' . ($pu['host'] ?? '') . (isset($pu['port']) ? ':' . $pu['port'] : '') . '/health';
                }
                $t1 = microtime(true);
                $ch2 = curl_init($healthUrl);
                curl_setopt($ch2, CURLOPT_RETURNTRANSFER, true);
                curl_setopt($ch2, CURLOPT_TIMEOUT, 6);
                curl_setopt($ch2, CURLOPT_CONNECTTIMEOUT, 4);
                curl_setopt($ch2, CURLOPT_HTTPHEADER, ['X-Worker-Secret: ' . (string)$mCfgT['fcmWorkerSecret']]);
                $wResp = @curl_exec($ch2);
                $wCode = (int)curl_getinfo($ch2, CURLINFO_HTTP_CODE);
                $wErr = curl_error($ch2);
                curl_close($ch2);
                $workerRes['latencyMs'] = (int)round((microtime(true) - $t1) * 1000);
                $wData = $wResp ? @json_decode((string)$wResp, true) : null;
                if ($wCode >= 200 && $wCode < 300 && is_array($wData) && !empty($wData['ok'])) {
                    $workerRes['ok'] = true;
                    $workerRes['fcmV1Ready'] = !empty($wData['fcmV1Ready']);
                    $workerRes['telegramReady'] = !empty($wData['telegramReady']);
                    $workerRes['hasDefaultTelegramChatId'] = !empty($wData['hasDefaultTelegramChatId']);
                } else {
                    $workerRes['error'] = is_array($wData) && !empty($wData['error']) ? (string)$wData['error'] : ($wErr !== '' ? $wErr : ('HTTP ' . $wCode));
                }
            }
        }
        $mobileChannelTest = [
            'worker' => $workerRes,
            'telegram' => [
                'enabled' => !empty($mCfgT['telegramRelayEnabled']),
                'hasChatId' => trim((string)$mCfgT['telegramChatId']) !== '' || !empty($workerRes['hasDefaultTelegramChatId']),
                'workerReady' => !empty($workerRes['telegramReady']),
            ],
        ];
        $flashOk = 'تست زنده Cloudflare Worker و وضعیت تلگرام انجام شد.';
    }

    if ($isAdmin && $action === 'admin_send_mobile_notification') {
        $tab = 'mobile_app';
        $nt = trim((string)($_POST['notif_title'] ?? ''));
        $nb = trim((string)($_POST['notif_body'] ?? ''));
        $nr = in_array((string)($_POST['notif_role'] ?? 'all'), ['all', 'teacher', 'admin'], true) ? (string)$_POST['notif_role'] : 'all';
        $nActType = (string)($_POST['notif_action_type'] ?? 'url');
        $rawNl = $nActType === 'app'
            ? (string)($_POST['notif_app_target'] ?? 'app://dashboard')
            : (string)($_POST['notif_link'] ?? '');
        $nl = panel_sanitize_notif_target($rawNl);
        if ($nt === '' || $nb === '') {
            $flashErr = 'عنوان و متن نوتیفیکیشن الزامی است.';
        } else {
            $mCfgS = panel_load_app_config($pdo);
            $dMode = in_array((string)$mCfgS['fcmDeliveryMode'], ['worker', 'telegram'], true) ? (string)$mCfgS['fcmDeliveryMode'] : 'worker';
            $workerUrl = panel_validate_worker_url((string)$mCfgS['fcmWorkerUrl']);
            $sendTg = ($dMode === 'telegram') || !empty($mCfgS['telegramRelayEnabled']);
            $tokens = [];
            if ($dMode === 'worker') {
                try {
                    if ($nr === 'teacher' || $nr === 'admin') {
                        $rSql = $nr === 'admin' ? "u.role IN ('admin','super_admin')" : "u.role = 'teacher'";
                        $stTok = $pdo->query("SELECT d.push_token FROM device_push_tokens d INNER JOIN users u ON u.id = d.user_id WHERE d.id IN (SELECT MAX(id) FROM device_push_tokens GROUP BY user_id) AND {$rSql} ORDER BY d.id DESC LIMIT 500");
                    } else {
                        $stTok = $pdo->query("SELECT push_token FROM device_push_tokens WHERE id IN (SELECT MAX(id) FROM device_push_tokens GROUP BY user_id) ORDER BY id DESC LIMIT 500");
                    }
                    $rawToks = $stTok ? $stTok->fetchAll(PDO::FETCH_COLUMN) : [];
                    $tokens = array_values(array_unique(array_filter(array_map('strval', $rawToks), function($t){ return trim($t) !== ''; })));
                } catch (Throwable $eTok) {}
            }
            $pdo->prepare("INSERT INTO app_notifications (title, body, target_role, link_url, fcm_sent, fcm_failed, worker_batches, telegram_status, telegram_error, created_by) VALUES (?, ?, ?, ?, 0, 0, 0, 'skipped', '', ?)")
                ->execute([$nt, $nb, $nr, $nl, (int)$user['id']]);
            $newNotifId = (int)$pdo->lastInsertId();
            $chRes = [
                'worker' => ['attempted' => false, 'ok' => false, 'sent' => 0, 'failed' => 0, 'batches' => 0, 'latencyMs' => 0, 'error' => ''],
                'telegram' => ['attempted' => false, 'ok' => false, 'sent' => 0, 'error' => ''],
                'inApp' => ['ok' => true],
            ];
            if ($sendTg || !empty($tokens) || $workerUrl !== '') {
                if ($workerUrl === '') {
                    $chRes['worker']['attempted'] = true;
                    $chRes['worker']['error'] = 'آدرس Cloudflare Worker ثبت نشده است.';
                    if ($sendTg) {
                        $chRes['telegram']['attempted'] = true;
                        $chRes['telegram']['error'] = 'برای ارسال تلگرام از Cloudflare Worker، ابتدا آدرس Worker را ثبت کنید.';
                    }
                } elseif (!function_exists('curl_init')) {
                    $chRes['worker']['attempted'] = true;
                    $chRes['worker']['error'] = 'افزونه cURL روی سرور PHP فعال نیست.';
                } else {
                    $chunks = !empty($tokens) ? array_chunk(array_values($tokens), 40) : [[]];
                    $chRes['worker']['attempted'] = true;
                    if ($sendTg) $chRes['telegram']['attempted'] = true;
                    $t0 = microtime(true);
                    $sentTotal = 0; $failedTotal = 0; $batchesOk = 0; $firstErr = '';
                    foreach ($chunks as $idx => $chunk) {
                        $ch = curl_init($workerUrl);
                        curl_setopt($ch, CURLOPT_POST, true);
                        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                        curl_setopt($ch, CURLOPT_TIMEOUT, 8);
                        curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 4);
                        curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json', 'X-Worker-Secret: ' . (string)$mCfgS['fcmWorkerSecret']]);
                        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode(['notificationId' => (string)$newNotifId, 'title' => $nt, 'body' => $nb, 'linkUrl' => $nl, 'tokens' => $chunk, 'telegram' => ['enabled' => ($sendTg && $idx === 0), 'chatId' => (string)$mCfgS['telegramChatId']]], JSON_UNESCAPED_UNICODE));
                        $resp = @curl_exec($ch);
                        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
                        $cErr = curl_error($ch);
                        curl_close($ch);
                        $data = $resp ? @json_decode((string)$resp, true) : null;
                        if ($code >= 200 && $code < 300 && is_array($data) && !empty($data['ok'])) {
                            $batchesOk++;
                            $sentTotal += (int)($data['sent'] ?? 0);
                            $failedTotal += (int)($data['failed'] ?? 0);
                            if (!empty($data['errors']) && is_array($data['errors']) && $firstErr === '') $firstErr = (string)$data['errors'][0];
                            if ($sendTg && $idx === 0) {
                                $tgSent = (int)($data['telegramSent'] ?? 0);
                                $chRes['telegram']['sent'] = $tgSent;
                                $chRes['telegram']['ok'] = $tgSent > 0;
                                if (!empty($data['telegramError'])) {
                                    $chRes['telegram']['error'] = (string)$data['telegramError'];
                                } elseif ($tgSent === 0) {
                                    $chRes['telegram']['error'] = 'TELEGRAM_BOT_TOKEN یا Chat ID در Cloudflare Worker تنظیم نشده است.';
                                }
                            }
                        } else {
                            $firstErr = is_array($data) && !empty($data['error']) ? (string)$data['error'] : ($cErr !== '' ? $cErr : ('Worker HTTP ' . $code));
                            if ($sendTg && $idx === 0) $chRes['telegram']['error'] = $firstErr;
                            break;
                        }
                    }
                    $chRes['worker']['latencyMs'] = (int)round((microtime(true) - $t0) * 1000);
                    $chRes['worker']['batches'] = $batchesOk;
                    $chRes['worker']['sent'] = $sentTotal;
                    $chRes['worker']['failed'] = $failedTotal;
                    $chRes['worker']['ok'] = ($batchesOk > 0 && $firstErr === '');
                    $chRes['worker']['error'] = $firstErr;
                }
            }
            $fcmSentCount = (int)$chRes['worker']['sent'];
            $fcmFailedCount = (int)$chRes['worker']['failed'];
            $workerBatchCount = (int)$chRes['worker']['batches'];
            $tgSentCount = (int)$chRes['telegram']['sent'];
            $tgStatusVal = !empty($chRes['telegram']['attempted']) ? (!empty($chRes['telegram']['ok']) ? 'sent' : 'failed') : 'skipped';
            $tgErrVal = substr((string)$chRes['telegram']['error'], 0, 480);
            $pdo->prepare("UPDATE app_notifications SET fcm_sent = ?, fcm_failed = ?, worker_batches = ?, telegram_status = ?, telegram_error = ? WHERE id = ?")
                ->execute([$fcmSentCount, $fcmFailedCount, $workerBatchCount, $tgStatusVal, $tgErrVal, $newNotifId]);
            $mobileSendReport = $chRes;
            if ($chRes['worker']['error'] !== '' && $fcmSentCount === 0 && $tgSentCount === 0) {
                $flashErr = 'اعلان در صندوق درون‌برنامه‌ای ثبت شد، اما ارسال از طریق Cloudflare Worker خطا داد: ' . $chRes['worker']['error'];
            } elseif ($sendTg && !$chRes['telegram']['ok']) {
                $flashErr = 'اعلان ثبت شد (FCM: ' . $fcmSentCount . ') اما ارسال به تلگرام انجام نشد: ' . $chRes['telegram']['error'];
            } else {
                $flashOk = 'اعلان با موفقیت ثبت شد (ارسال پوش FCM: ' . $fcmSentCount . ' دستگاه' . ($tgSentCount > 0 ? ' • تلگرام: ارسال شد' : '') . ').';
            }
        }
    }

    if ($isAdmin && $action === 'admin_delete_mobile_notification') {
        $tab = 'mobile_app';
        $nid = (int)($_POST['notif_id'] ?? 0);
        if ($nid > 0) {
            $pdo->prepare("DELETE FROM app_notifications WHERE id = ?")->execute([$nid]);
            $flashOk = 'اعلان انتخاب‌شده با موفقیت از تاریخچه حذف شد.';
        }
    }

    if ($isAdmin && $action === 'admin_resend_mobile_notification') {
        $tab = 'mobile_app';
        $nid = (int)($_POST['notif_id'] ?? 0);
        $stOld = $pdo->prepare("SELECT title, body, target_role, link_url FROM app_notifications WHERE id = ? LIMIT 1");
        $stOld->execute([$nid]);
        $oldN = $stOld->fetch(PDO::FETCH_ASSOC);
        if ($oldN) {
            $nt = (string)$oldN['title'];
            $nb = (string)$oldN['body'];
            $nr = in_array((string)$oldN['target_role'], ['all', 'teacher', 'admin'], true) ? (string)$oldN['target_role'] : 'all';
            $nl = panel_sanitize_notif_target((string)($oldN['link_url'] ?? ''));
            $mCfg = panel_load_app_config($pdo);
            $activeMode = in_array((string)$mCfg['fcmDeliveryMode'], ['worker', 'telegram'], true) ? (string)$mCfg['fcmDeliveryMode'] : 'worker';
            $workerUrl = panel_validate_worker_url((string)$mCfg['fcmWorkerUrl']);
            $sendTg = ($activeMode === 'telegram') || !empty($mCfg['telegramRelayEnabled']);
            $tokens = [];
            if ($activeMode === 'worker') {
                try {
                    if ($nr === 'teacher' || $nr === 'admin') {
                        $rSql = $nr === 'admin' ? "u.role IN ('admin','super_admin')" : "u.role = 'teacher'";
                        $stTok = $pdo->query("SELECT d.push_token FROM device_push_tokens d INNER JOIN users u ON u.id = d.user_id WHERE d.id IN (SELECT MAX(id) FROM device_push_tokens GROUP BY user_id) AND {$rSql} ORDER BY d.id DESC LIMIT 500");
                    } else {
                        $stTok = $pdo->query("SELECT push_token FROM device_push_tokens WHERE id IN (SELECT MAX(id) FROM device_push_tokens GROUP BY user_id) ORDER BY id DESC LIMIT 500");
                    }
                    $rawToks = $stTok ? $stTok->fetchAll(PDO::FETCH_COLUMN) : [];
                    $tokens = array_values(array_unique(array_filter(array_map('strval', $rawToks), function($t){ return trim($t) !== ''; })));
                } catch (Throwable $eTok) {}
            }
            $pdo->prepare("INSERT INTO app_notifications (title, body, target_role, link_url, fcm_sent, fcm_failed, worker_batches, telegram_status, telegram_error, created_by) VALUES (?, ?, ?, ?, 0, 0, 0, 'skipped', '', ?)")
                ->execute([$nt, $nb, $nr, $nl, (int)$user['id']]);
            $newResendId = (int)$pdo->lastInsertId();
            $chRes = [
                'worker' => ['attempted' => false, 'ok' => false, 'sent' => 0, 'failed' => 0, 'batches' => 0, 'latencyMs' => 0, 'error' => ''],
                'telegram' => ['attempted' => false, 'ok' => false, 'sent' => 0, 'error' => ''],
                'inApp' => ['ok' => true],
            ];
            if ($sendTg || !empty($tokens) || $workerUrl !== '') {
                if ($workerUrl !== '' && function_exists('curl_init')) {
                    $chunks = !empty($tokens) ? array_chunk(array_values($tokens), 40) : [[]];
                    $chRes['worker']['attempted'] = true;
                    if ($sendTg) $chRes['telegram']['attempted'] = true;
                    $sentTotal = 0; $failedTotal = 0; $batchesOk = 0; $firstErr = '';
                    foreach ($chunks as $idx => $chunk) {
                        $ch = curl_init($workerUrl);
                        curl_setopt($ch, CURLOPT_POST, true);
                        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                        curl_setopt($ch, CURLOPT_TIMEOUT, 8);
                        curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 4);
                        curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json', 'X-Worker-Secret: ' . (string)$mCfg['fcmWorkerSecret']]);
                        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode([
                            'notificationId' => (string)$newResendId,
                            'title' => $nt, 'body' => $nb, 'linkUrl' => $nl, 'tokens' => $chunk,
                            'telegram' => ['enabled' => ($sendTg && $idx === 0), 'chatId' => (string)$mCfg['telegramChatId']],
                        ], JSON_UNESCAPED_UNICODE));
                        $resp = @curl_exec($ch);
                        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
                        $cErr = curl_error($ch);
                        curl_close($ch);
                        $data = $resp ? @json_decode((string)$resp, true) : null;
                        if ($code >= 200 && $code < 300 && is_array($data) && !empty($data['ok'])) {
                            $batchesOk++;
                            $sentTotal += (int)($data['sent'] ?? 0);
                            $failedTotal += (int)($data['failed'] ?? 0);
                            if (!empty($data['errors']) && is_array($data['errors']) && $firstErr === '') $firstErr = (string)$data['errors'][0];
                            if ($sendTg && $idx === 0) {
                                $tgSent = (int)($data['telegramSent'] ?? 0);
                                $chRes['telegram']['sent'] = $tgSent;
                                $chRes['telegram']['ok'] = $tgSent > 0;
                                if (!empty($data['telegramError'])) $chRes['telegram']['error'] = (string)$data['telegramError'];
                            }
                        } else {
                            $firstErr = is_array($data) && !empty($data['error']) ? (string)$data['error'] : ($cErr !== '' ? $cErr : ('Worker HTTP ' . $code));
                            if ($sendTg && $idx === 0) $chRes['telegram']['error'] = $firstErr;
                            break;
                        }
                    }
                    $chRes['worker']['batches'] = $batchesOk;
                    $chRes['worker']['sent'] = $sentTotal;
                    $chRes['worker']['failed'] = $failedTotal;
                    $chRes['worker']['ok'] = ($batchesOk > 0 && $firstErr === '');
                    $chRes['worker']['error'] = $firstErr;
                } else {
                    $chRes['worker']['attempted'] = true;
                    $chRes['worker']['error'] = 'آدرس Cloudflare Worker تنظیم نشده است.';
                }
            }
            $fcmSentCount = (int)$chRes['worker']['sent'];
            $fcmFailedCount = (int)$chRes['worker']['failed'];
            $workerBatchCount = (int)$chRes['worker']['batches'];
            $tgSentCount = (int)$chRes['telegram']['sent'];
            $tgStatusVal = !empty($chRes['telegram']['attempted']) ? (!empty($chRes['telegram']['ok']) ? 'sent' : 'failed') : 'skipped';
            $tgErrVal = substr((string)$chRes['telegram']['error'], 0, 480);
            $pdo->prepare("UPDATE app_notifications SET fcm_sent = ?, fcm_failed = ?, worker_batches = ?, telegram_status = ?, telegram_error = ? WHERE id = ?")
                ->execute([$fcmSentCount, $fcmFailedCount, $workerBatchCount, $tgStatusVal, $tgErrVal, $newResendId]);
            $mobileSendReport = $chRes;
            $flashOk = 'ارسال مجدد اعلان انجام شد (FCM: ' . $fcmSentCount . ' دستگاه' . ($tgSentCount > 0 ? ' • تلگرام: ارسال شد' : '') . ').';
        }
    }

    if ($isAdmin && $action === 'admin_bulk_exam_action') {
        $rawRet = (string)($_POST['return_tab'] ?? 'public');
        $retTab = in_array($rawRet, ['dashboard', 'public', 'admin'], true) ? $rawRet : 'public';
        $extra = panel_extract_return_extra();
        $bulkOp = (string)($_POST['bulk_op'] ?? '');
        $rawIds = $_POST['exam_ids'] ?? [];
        if (!is_array($rawIds)) $rawIds = [];
        $ids = array_values(array_unique(array_filter(array_map('intval', $rawIds), function($x){ return $x > 0; })));
        if (count($ids) === 0) {
            panel_redirect($retTab, '', 'هیچ آزمونی انتخاب نشده است.', $extra);
        }
        if (!in_array($bulkOp, ['make_public', 'make_private', 'delete'], true)) {
            panel_redirect($retTab, '', 'عملیات گروهی نامعتبر است.', $extra);
        }
        $placeholders = implode(', ', array_fill(0, count($ids), '?'));
        $pdo->beginTransaction();
        try {
            if ($bulkOp === 'make_public') {
                $pdo->prepare("UPDATE exams SET is_public = 1 WHERE id IN ({$placeholders})")->execute($ids);
                $msg = jalali_digits_fa((string)count($ids)) . ' آزمون با موفقیت در بانک سوالات عمومی منتشر شد.';
            } elseif ($bulkOp === 'make_private') {
                $pdo->prepare("UPDATE exams SET is_public = 0 WHERE id IN ({$placeholders})")->execute($ids);
                $msg = jalali_digits_fa((string)count($ids)) . ' آزمون از بانک عمومی خارج (خصوصی) شد.';
            } else {
                $pdo->prepare("DELETE FROM questions WHERE exam_id IN ({$placeholders})")->execute($ids);
                $pdo->prepare("DELETE FROM colleague_shares WHERE exam_id IN ({$placeholders})")->execute($ids);
                $pdo->prepare("DELETE FROM exams WHERE id IN ({$placeholders})")->execute($ids);
                $msg = jalali_digits_fa((string)count($ids)) . ' آزمون انتخاب‌شده به‌طور کامل حذف شد.';
            }
            $pdo->commit();
            panel_redirect($retTab, $msg, '', $extra);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            panel_redirect($retTab, '', 'خطا در اجرای عملیات گروهی روی آزمون‌ها.', $extra);
        }
    }

    if ($isAdmin && $action === 'admin_delete_bank_question') {
        $bid = (int)($_POST['bank_id'] ?? 0);
        $inspectBack = (int)($_POST['inspect_user'] ?? 0);
        if ($bid <= 0) {
            panel_redirect('admin', '', 'شناسه سوال بانکی نامعتبر است.');
        }
        $pdo->prepare("DELETE FROM question_bank WHERE id = ?")->execute([$bid]);
        $extra = $inspectBack > 0 ? ['inspect_user' => $inspectBack] : [];
        panel_redirect('admin', 'سوال مورد نظر از بانک سوالات حذف شد.', '', $extra);
    }
}

// شمارش سریع KPI و صفحه‌بندی SQL فقط برای تب فعال (بدون بارگذاری یک‌جای صدها آزمون)
$storage = compute_user_storage($pdo, $user);
$uidInt = (int)$user['id'];

$stMyCnt = $pdo->prepare("SELECT COUNT(*) FROM exams WHERE owner_user_id = ?");
$stMyCnt->execute([$uidInt]);
$myExamsTotalCount = (int)$stMyCnt->fetchColumn();

$stMyQCnt = $pdo->prepare("SELECT COUNT(*) FROM questions q INNER JOIN exams e ON e.id = q.exam_id WHERE e.owner_user_id = ?");
$stMyQCnt->execute([$uidInt]);
$myQuestionsCount = (int)$stMyQCnt->fetchColumn();

$activePublicExamsCount = (int)$pdo->query("SELECT COUNT(*) FROM exams WHERE COALESCE(is_public, 0) = 1")->fetchColumn();
$stOtherPubCnt = $pdo->prepare("SELECT COUNT(*) FROM exams WHERE COALESCE(is_public, 0) = 1 AND owner_user_id != ?");
$stOtherPubCnt->execute([$uidInt]);
$otherPublicExamsCount = (int)$stOtherPubCnt->fetchColumn();
$allSystemExamsCount = $isAdmin ? (int)$pdo->query("SELECT COUNT(*) FROM exams")->fetchColumn() : $activePublicExamsCount;

$searchQ = trim((string)($_GET['q'] ?? ''));
$myExamsPg = ['items' => [], 'page' => 1, 'per_page' => 20, 'total_items' => $myExamsTotalCount, 'total_pages' => 1, 'start_index' => 0, 'end_index' => 0, 'page_param' => 'p_my', 'per_page_param' => 'pp_my'];
if ($tab === 'dashboard') {
    $myExamsPg = auth_query_exams_page($pdo, $user, [
        'scope' => 'mine',
        'q' => $searchQ,
        'sort_by' => 'newest',
        'page_param' => 'p_my',
        'per_page_param' => 'pp_my',
        'default_per_page' => 20,
    ]);
}

$publicSort = (string)($_GET['sort_by'] ?? 'newest');
if (!in_array($publicSort, ['newest', 'most_used', 'most_questions', 'teacher_name'], true)) $publicSort = 'newest';
$publicSearchQ = trim((string)($_GET['q'] ?? ''));
$publicGradeFilter = tarrah_normalize_exam_grade($_GET['exam_grade'] ?? '');
$publicTermFilter = tarrah_normalize_exam_term($_GET['exam_term'] ?? '');
$publicTrackFilter = tarrah_normalize_exam_track($_GET['exam_track'] ?? '');
$publicTeacherFilter = (int)($_GET['filter_teacher'] ?? 0);
$publicVisFilter = (string)($_GET['vis'] ?? 'all');
if (!in_array($publicVisFilter, ['all', 'others', 'public', 'private'], true)) $publicVisFilter = 'all';
$publicTotalAvailableCount = $isAdmin ? $allSystemExamsCount : $otherPublicExamsCount;
$publicBankTeachers = [];
$publicTeacherSelectedLabel = 'همه معلم‌ها';
$publicExamsPg = ['items' => [], 'page' => 1, 'per_page' => 20, 'total_items' => 0, 'total_pages' => 1, 'start_index' => 0, 'end_index' => 0, 'page_param' => 'p_pub', 'per_page_param' => 'pp_pub'];
if ($tab === 'public') {
    if ($isAdmin) {
        $stBankTeachers = $pdo->query("
            SELECT u.id, u.first_name, u.last_name, u.username, COALESCE(u.role, 'teacher') AS role, COUNT(e.id) AS exam_cnt
            FROM exams e
            INNER JOIN users u ON u.id = e.owner_user_id
            GROUP BY u.id, u.first_name, u.last_name, u.username, u.role
            ORDER BY CASE WHEN u.role = 'super_admin' THEN 0 ELSE 1 END ASC, COALESCE(u.first_name, '') ASC, COALESCE(u.last_name, '') ASC
        ");
        $publicBankTeachers = $stBankTeachers ? $stBankTeachers->fetchAll() : [];
    } else {
        $stBankTeachers = $pdo->prepare("
            SELECT u.id, u.first_name, u.last_name, u.username, COALESCE(u.role, 'teacher') AS role, COUNT(e.id) AS exam_cnt
            FROM exams e
            INNER JOIN users u ON u.id = e.owner_user_id
            WHERE COALESCE(e.is_public, 0) = 1 AND e.owner_user_id != ?
            GROUP BY u.id, u.first_name, u.last_name, u.username, u.role
            ORDER BY CASE WHEN u.role = 'super_admin' THEN 0 ELSE 1 END ASC, COALESCE(u.first_name, '') ASC, COALESCE(u.last_name, '') ASC
        ");
        $stBankTeachers->execute([$uidInt]);
        $publicBankTeachers = $stBankTeachers->fetchAll();
    }
    foreach ($publicBankTeachers as $btRow) {
        if ((int)$btRow['id'] === $publicTeacherFilter) {
            $btIsAdm = (($btRow['role'] ?? '') === 'super_admin');
            $btName = $btIsAdm ? 'سایت طراح سوال' : (trim(((string)($btRow['first_name'] ?? '')) . ' ' . ((string)($btRow['last_name'] ?? ''))) ?: (string)($btRow['username'] ?? 'دبیر'));
            $publicTeacherSelectedLabel = $btName . ' (' . jalali_digits_fa((string)$btRow['exam_cnt']) . ')';
            break;
        }
    }
    $publicExamsPg = auth_query_exams_page($pdo, $user, [
        'scope' => 'public_bank',
        'q' => $publicSearchQ,
        'exam_grade' => $publicGradeFilter,
        'exam_term' => $publicTermFilter,
        'exam_track' => $publicTrackFilter,
        'filter_teacher' => $publicTeacherFilter,
        'vis' => $isAdmin ? $publicVisFilter : 'public',
        'sort_by' => $publicSort,
        'page_param' => 'p_pub',
        'per_page_param' => 'pp_pub',
        'default_per_page' => 20,
    ]);
}

$myExamsForSelect = [];
$outgoingShares = [];
$incomingShares = [];
$sharedExams = [];
if ($tab === 'colleagues') {
    $stMySel = $pdo->prepare("SELECT id, title FROM exams WHERE owner_user_id = ? ORDER BY id DESC LIMIT 200");
    $stMySel->execute([$uidInt]);
    $myExamsForSelect = $stMySel->fetchAll();

    $stOut = $pdo->prepare("
        SELECT cs.*, e.title AS exam_title, u.first_name AS target_fn, u.last_name AS target_ln, u.username AS target_un
        FROM colleague_shares cs
        LEFT JOIN exams e ON e.id = cs.exam_id
        LEFT JOIN users u ON u.national_code = cs.target_national_code AND cs.target_national_code != ''
        WHERE cs.owner_user_id = ?
        ORDER BY cs.id DESC
    ");
    $stOut->execute([(int)$user['id']]);
    $outgoingShares = $stOut->fetchAll();

    if (!empty($user['national_code'])) {
        $natCode = (string)$user['national_code'];
        $stIn = $pdo->prepare("
            SELECT cs.*, e.title AS exam_title, u.first_name AS owner_fn, u.last_name AS owner_ln, u.username AS owner_un
            FROM colleague_shares cs
            LEFT JOIN exams e ON e.id = cs.exam_id
            LEFT JOIN users u ON u.id = cs.owner_user_id
            WHERE cs.target_national_code = ?
            ORDER BY cs.id DESC
        ");
        $stIn->execute([$natCode]);
        $incomingShares = $stIn->fetchAll();

        $stShEx = $pdo->prepare("
            SELECT e.*,
                   u.first_name AS owner_fn,
                   u.last_name AS owner_ln,
                   u.username AS owner_un,
                   (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS q_count
            FROM exams e
            LEFT JOIN users u ON u.id = e.owner_user_id
            WHERE e.owner_user_id != ?
              AND EXISTS (
                  SELECT 1 FROM colleague_shares cs
                  WHERE cs.target_national_code = ?
                    AND cs.owner_user_id = e.owner_user_id
                    AND (cs.scope = 'all' OR cs.exam_id IS NULL OR cs.exam_id = 0 OR cs.exam_id = e.id)
              )
            ORDER BY e.id DESC
            LIMIT 200
        ");
        $stShEx->execute([$uidInt, $natCode]);
        $rawShEx = $stShEx->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rawShEx as $sxRow) {
            $ownerLabel = trim(((string)($sxRow['owner_fn'] ?? '')) . ' ' . ((string)($sxRow['owner_ln'] ?? '')));
            if ($ownerLabel === '') $ownerLabel = (string)($sxRow['owner_un'] ?? 'همکار');
            $sxRow['owner_display_name'] = $ownerLabel;
            $sharedExams[] = $sxRow;
        }
    }
}

$mediaFiles = [];
$filteredMediaFiles = [];
$examImageGroups = [];
$examImagesFlat = [];
$filteredExamImages = [];
$mediaTeachers = [];
$mediaTeacherFilter = $isAdmin ? (int)($_GET['filter_user'] ?? 0) : 0;
$mediaUsageFilter = (string)($_GET['usage'] ?? 'all');
if (!in_array($mediaUsageFilter, ['all', 'unused', 'used'], true)) $mediaUsageFilter = 'all';
$scopedMediaInlineBytes = 0;
$unusedMediaCount = 0;
$usedMediaCount = 0;
if ($tab === 'media') {
    if ($isAdmin) {
        $mediaTeachers = $pdo->query("SELECT id, first_name, last_name, username FROM users ORDER BY id ASC")->fetchAll();
        if ($mediaTeacherFilter > 0) {
            $stM = $pdo->prepare("SELECT m.*, u.first_name, u.last_name, u.username FROM user_uploads m LEFT JOIN users u ON u.id = m.user_id WHERE m.user_id = ? ORDER BY m.id DESC");
            $stM->execute([$mediaTeacherFilter]);
        } else {
            $stM = $pdo->query("SELECT m.*, u.first_name, u.last_name, u.username FROM user_uploads m LEFT JOIN users u ON u.id = m.user_id ORDER BY m.id DESC");
        }
        $mediaFiles = $stM->fetchAll();
        $examImageGroups = auth_collect_user_exam_images($pdo, $mediaTeacherFilter > 0 ? $mediaTeacherFilter : 0);
    } else {
        $stM = $pdo->prepare("SELECT * FROM user_uploads WHERE user_id = ? ORDER BY id DESC");
        $stM->execute([(int)$user['id']]);
        $mediaFiles = $stM->fetchAll();
        $examImageGroups = auth_collect_user_exam_images($pdo, (int)$user['id']);
    }

    // 1) Count duplicate/reused embedded exam images by lightweight content fingerprint
    $examImgFpCounts = [];
    foreach ($examImageGroups as $grp) {
        foreach ($grp['images'] as $eImg) {
            $scopedMediaInlineBytes += (int)($eImg['size_bytes'] ?? 0);
            $du = (string)($eImg['data_url'] ?? '');
            $fp = sha1(substr($du, 0, 180) . '|' . strlen($du));
            $eImg['_fp'] = $fp;
            $examImgFpCounts[$fp] = ($examImgFpCounts[$fp] ?? 0) + 1;
            $examImagesFlat[] = $eImg;
        }
    }
    foreach ($examImagesFlat as &$eiRef) {
        $eiRef['use_count'] = (int)($examImgFpCounts[$eiRef['_fp'] ?? ''] ?? 1);
    }
    unset($eiRef);

    // 2) Memory-safe usage count for gallery uploads (media.php?id=X refs + examImage id/caption matches)
    $mediaRefCounts = [];
    if (count($mediaFiles) > 0) {
        try {
            $refRows = $pdo->query("SELECT prompt, options_json, images_json FROM questions WHERE prompt LIKE '%media.php?id=%' OR options_json LIKE '%media.php?id=%' OR images_json LIKE '%media.php?id=%'")->fetchAll();
            foreach ($refRows as $rr) {
                $hay = (string)($rr['prompt'] ?? '') . ' ' . (string)($rr['options_json'] ?? '') . ' ' . (string)($rr['images_json'] ?? '');
                if (preg_match_all('/media\\.php\\?id=(\\d+)/', $hay, $mm)) {
                    foreach ($mm[1] as $midStr) {
                        $mid = (int)$midStr;
                        $mediaRefCounts[$mid] = ($mediaRefCounts[$mid] ?? 0) + 1;
                    }
                }
            }
        } catch (Throwable $e) {
            // ignore optional lookup errors
        }
        foreach ($mediaFiles as &$mfRef) {
            $mid = (int)($mfRef['id'] ?? 0);
            $cnt = (int)($mediaRefCounts[$mid] ?? 0);
            $origLow = mb_strtolower(trim((string)($mfRef['original_name'] ?? '')));
            foreach ($examImagesFlat as $eImgCheck) {
                if (!empty($eImgCheck['image_id']) && (string)$eImgCheck['image_id'] === (string)$mid) {
                    $cnt++;
                } elseif ($origLow !== '' && mb_strtolower(trim((string)($eImgCheck['caption'] ?? ''))) === $origLow) {
                    $cnt++;
                }
            }
            $mfRef['use_count'] = $cnt;
            if ($cnt === 0) $unusedMediaCount++; else $usedMediaCount++;
        }
        unset($mfRef);
    }

    $filteredExamImages = ($mediaUsageFilter === 'unused') ? [] : $examImagesFlat;
    $filteredMediaFiles = [];
    foreach ($mediaFiles as $mf) {
        $uc = (int)($mf['use_count'] ?? 0);
        if ($mediaUsageFilter === 'unused' && $uc !== 0) continue;
        if ($mediaUsageFilter === 'used' && $uc <= 0) continue;
        $filteredMediaFiles[] = $mf;
    }
}

$adminUsers = [];
$adminExamsPg = ['items' => [], 'page' => 1, 'per_page' => 20, 'total_items' => 0, 'total_pages' => 1, 'start_index' => 0, 'end_index' => 0, 'page_param' => 'p_exm', 'per_page_param' => 'pp_exm'];
$adminFilterUser = (int)($_GET['filter_user'] ?? 0);
$adminFilterPlan = (string)($_GET['filter_plan'] ?? 'all');
if (!in_array($adminFilterPlan, ['all', 'free', 'pro', 'vip', 'super_admin'], true)) $adminFilterPlan = 'all';
$adminVisFilter = (string)($_GET['vis'] ?? 'all');
if (!in_array($adminVisFilter, ['all', 'public', 'private'], true)) $adminVisFilter = 'all';
$adminSearchQ = trim((string)($_GET['q'] ?? ''));
$adminSortBy = (string)($_GET['sort_by'] ?? 'most_used');
if (!in_array($adminSortBy, ['most_used', 'most_questions', 'newest'], true)) $adminSortBy = 'most_used';
$inspectedUser = null;
$inspectedExamsPg = ['items' => [], 'page' => 1, 'per_page' => 20, 'total_items' => 0, 'total_pages' => 1, 'start_index' => 0, 'end_index' => 0, 'page_param' => 'p_iex', 'per_page_param' => 'pp_iex'];
$adminStats = ['users' => 0, 'exams' => 0, 'questions' => 0, 'public' => 0];
if ($isAdmin && $tab === 'admin') {
    $adminUsers = $pdo->query("
        SELECT u.*,
               (SELECT COUNT(*) FROM exams e WHERE e.owner_user_id = u.id) AS exam_count,
               (SELECT COUNT(*) FROM questions q INNER JOIN exams e ON e.id = q.exam_id WHERE e.owner_user_id = u.id) AS q_count,
               (SELECT COUNT(*) FROM question_bank qb WHERE qb.owner_user_id = u.id) AS bank_count,
               (COALESCE((SELECT SUM(e.usage_count) FROM exams e WHERE e.owner_user_id = u.id), 0)
                + COALESCE((SELECT SUM(qb.usage_count) FROM question_bank qb WHERE qb.owner_user_id = u.id), 0)) AS total_usage
        FROM users u ORDER BY u.id ASC
    ")->fetchAll();

    $adminExamsPg = auth_query_exams_page($pdo, $user, [
        'scope' => 'admin',
        'q' => $adminSearchQ,
        'filter_user' => $adminFilterUser,
        'filter_plan' => $adminFilterPlan,
        'vis' => $adminVisFilter,
        'sort_by' => $adminSortBy,
        'page_param' => 'p_exm',
        'per_page_param' => 'pp_exm',
        'default_per_page' => 20,
    ]);

    $adminStats['users'] = count($adminUsers);
    $adminStats['exams'] = $allSystemExamsCount;
    $adminStats['questions'] = (int)$pdo->query("SELECT COUNT(*) FROM questions")->fetchColumn();
    $adminStats['public'] = $activePublicExamsCount;

    $inspectUid = (int)($_GET['inspect_user'] ?? 0);
    if ($inspectUid > 0) {
        $stIu = $pdo->prepare("SELECT * FROM users WHERE id = ? LIMIT 1");
        $stIu->execute([$inspectUid]);
        $inspectedUser = $stIu->fetch();
        if ($inspectedUser) {
            $inspectedExamsPg = auth_query_exams_page($pdo, $user, [
                'scope' => 'admin',
                'filter_user' => $inspectUid,
                'sort_by' => 'newest',
                'page_param' => 'p_iex',
                'per_page_param' => 'pp_iex',
                'default_per_page' => 20,
            ]);
        }
    }
}

$pageTitles = [
    'dashboard'       => 'پیشخوان و آزمون‌های من',
    'builder'         => 'طراحی سوال',
    'public'          => 'بانک سوالات عمومی',
    'colleagues'      => 'همکاران و اشتراک‌گذاری',
    'media'           => 'فایل‌ها',
    'plans'           => 'خرید اشتراک',
    'profile'         => 'پروفایل من',
    'admin'           => 'پنل مدیر کل سامانه',
    'landing_themes'  => 'تم صفحه اصلی',
    'landing_content' => 'تغییر محتوا و بخش‌ها',
    'landing_footer'  => 'ویرایش صفحات و فوتر',
];
if ($builderExamId > 0) {
    auth_set_user_last_exam_id($pdo, (int)$user['id'], $builderExamId);
}
$savedLastExamId = (int)($_SESSION['tarrah_last_builder_exam_id'] ?? 0);
if ($savedLastExamId <= 0 && function_exists('auth_get_user_last_exam_id')) {
    $savedLastExamId = auth_get_user_last_exam_id($pdo, (int)$user['id']);
}
$fallbackFirstExamId = 0;
if ($builderExamId <= 0 && $savedLastExamId <= 0) {
    $stFirstEx = $pdo->prepare("SELECT id FROM exams WHERE owner_user_id = ? ORDER BY id DESC LIMIT 1");
    $stFirstEx->execute([$uidInt]);
    $fallbackFirstExamId = (int)$stFirstEx->fetchColumn();
}
$defaultBuilderExamId = $builderExamId > 0
    ? $builderExamId
    : ($savedLastExamId > 0 ? $savedLastExamId : $fallbackFirstExamId);
$allowedBuilderSubTabs = ['questions', 'answers', 'sheet', 'header', 'bank', 'bulk'];
$allowedBuilderViews = ['paper', 'answer_print', 'answer_mobile', 'student_sheet'];
$safeSubTab = in_array($builderSubTab, $allowedBuilderSubTabs, true) ? $builderSubTab : '';
$safeIView = in_array($builderIView, $allowedBuilderViews, true) ? $builderIView : '';
$builderIframeUrl = 'index.php?embed=1&builder=1'
    . ($defaultBuilderExamId > 0 ? '&exam_id=' . $defaultBuilderExamId : '')
    . ($safeSubTab !== '' ? '&tab=' . $safeSubTab : '')
    . ($safeIView !== '' ? '&view=' . $safeIView : '')
    . ($builderBankExamId > 0 ? '&bank_exam=' . $builderBankExamId : '');
$currentReturnQuery = http_build_query(array_filter($_GET, function($v, $k) {
    return is_scalar($v) && !in_array($k, ['tab', 'ok', 'msg', 'err'], true);
}, ARRAY_FILTER_USE_BOTH));
?>
<!DOCTYPE html>
<html lang="fa" dir="rtl" data-ui-theme="aurora-lilac">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><?= auth_e($pageTitles[$tab] ?? 'پنل کاربری') ?> · طراح سوال</title>
  <script>if (window.self !== window.top) { try { window.top.location.replace(window.location.href); } catch (e) {} }</script>
  <link rel="icon" type="image/svg+xml" href="${APP_FAVICON_DATA_URI}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    <?= auth_get_shared_theme_css() ?>
    * { box-sizing: border-box; }
    html, body, button, input, select, option, optgroup, textarea {
      font-family: 'Vazirmatn', 'Vazir', Tahoma, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    body { margin: 0; background: var(--ui-bg); color: var(--ui-text); min-height: 100vh; font-size: 13.5px; }
    .shell { display: flex; min-height: 100vh; }
    .sidebar {
      width: 248px; flex-shrink: 0;
      background: var(--ui-sidebar-bg); color: var(--ui-sidebar-text);
      display: flex; flex-direction: column; justify-content: space-between;
      position: sticky; top: 0; height: 100vh; z-index: 40;
      transition: transform 200ms cubic-bezier(0.16,1,0.3,1), margin 180ms ease;
    }
    .shell.sb-collapsed .sidebar { display: none; }
    .sb-top { padding: 18px 16px 14px; border-bottom: 1px solid var(--ui-sidebar-border); display: flex; align-items: center; gap: 11px; }
    .sb-logo-tile {
      width: 38px; height: 38px; border-radius: 11px; flex-shrink: 0;
      background: var(--ui-sidebar-active-bg); color: var(--ui-sidebar-active-text);
      display: flex; align-items: center; justify-content: center;
    }
    .sb-brand-txt b { display: block; font-size: 14.5px; font-weight: 700; line-height: 1.35; letter-spacing: -0.01em; }
    @keyframes foldWordOpen { 0% { opacity: 0; transform: perspective(420px) rotateX(-82deg) translateY(-10%); } 65% { opacity: 1; transform: perspective(420px) rotateX(10deg) translateY(0); } 100% { opacity: 1; transform: perspective(420px) rotateX(0deg) translateY(0); } }
    .fold-text-root { display: inline-flex; flex-wrap: nowrap; align-items: baseline; gap: 0.24em; perspective: 420px; }
    .fold-text-word { display: inline-block; transform-origin: 50% 0%; backface-visibility: hidden; will-change: transform, opacity; animation: foldWordOpen 580ms cubic-bezier(0.22,1,0.36,1) both; }
    .fold-text-root:hover .fold-text-word { animation-name: foldWordOpen; }
    @media (prefers-reduced-motion: reduce) { .fold-text-word { animation: none !important; opacity: 1 !important; transform: none !important; } }
    .sb-brand-txt small { display: block; font-size: 11px; font-weight: 400; color: var(--ui-sidebar-muted); margin-top: 1px; opacity: 0.9; }
    .sb-nav { padding: 12px 11px; display: flex; flex-direction: column; gap: 3px; overflow-y: auto; flex: 1; }
    .sb-sec { font-size: 11px; font-weight: 500; color: rgba(255,255,255,0.68); padding: 6px 12px 8px; letter-spacing: 0.01em; }
    @keyframes panelReveal { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
    .content > * { animation: panelReveal 220ms cubic-bezier(0.22,1,0.36,1) both; }
    .sb-link {
      display: flex; align-items: center; gap: 10px;
      padding: 9px 13px; border-radius: 12px;
      text-decoration: none; color: rgba(255,255,255,0.9);
      font-size: 13px; font-weight: 500; line-height: 1.4;
      transition: background 180ms ease, color 180ms ease, transform 180ms ease;
      white-space: nowrap;
    }
    .sb-link:hover { background: rgba(255,255,255,0.1); color: #ffffff; transform: translateX(-2px); }
    .sb-link.active {
      background: #FDD835;
      color: #0F172A;
      font-weight: 700;
      box-shadow: 0 4px 14px rgba(0,0,0,0.14);
    }
    .sb-link svg { opacity: 0.92; flex-shrink: 0; }
    .sb-link.active svg { opacity: 1; color: #0F172A; }
    .sb-acc-group { display: flex; flex-direction: column; margin-top: 2px; }
    .sb-acc-btn {
      width: 100%; border: none; background: transparent; cursor: pointer; font-family: inherit;
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      padding: 9px 13px; border-radius: 12px;
      color: rgba(255,255,255,0.9); font-size: 13px; font-weight: 600;
      transition: background 180ms ease, color 180ms ease, box-shadow 180ms ease;
      text-align: right; white-space: nowrap;
    }
    .sb-acc-btn:hover { background: rgba(255,255,255,0.09); color: #ffffff; }
    .sb-acc-group.is-active > .sb-acc-btn {
      background: #FDD835; color: #0F172A; font-weight: 700;
      box-shadow: 0 4px 14px rgba(0,0,0,0.14);
    }
    .sb-acc-btn .sb-acc-title { display: inline-flex; align-items: center; gap: 10px; min-width: 0; }
    .sb-acc-btn .sb-acc-chev {
      display: inline-flex; align-items: center; justify-content: center;
      width: 18px; height: 18px; opacity: 0.8; flex-shrink: 0;
      transition: transform 240ms cubic-bezier(0.22,1,0.36,1);
    }
    .sb-acc-group.is-open > .sb-acc-btn .sb-acc-chev { transform: rotate(180deg); }
    .sb-acc-panel {
      display: grid; grid-template-rows: 0fr; opacity: 0;
      transition: grid-template-rows 260ms cubic-bezier(0.22,1,0.36,1), opacity 200ms ease;
    }
    .sb-acc-group.is-open > .sb-acc-panel { grid-template-rows: 1fr; opacity: 1; }
    .sb-acc-inner { overflow: hidden; }
    .sb-acc-list {
      display: flex; flex-direction: column; gap: 2px;
      margin: 5px 19px 4px 4px; padding-right: 11px;
      border-right: 1.5px solid rgba(255,255,255,0.24);
    }
    .sb-sublink {
      display: flex; align-items: center; gap: 9px;
      padding: 7.5px 11px; border-radius: 10px;
      text-decoration: none; color: rgba(255,255,255,0.82);
      font-size: 12.5px; font-weight: 500;
      transition: background 160ms ease, color 160ms ease, transform 160ms ease;
      white-space: nowrap;
    }
    .sb-sublink:hover { background: rgba(255,255,255,0.1); color: #FFFFFF; transform: translateX(-2px); }
    .sb-sublink.active {
      background: rgba(255,255,255,0.17);
      color: #FFFFFF;
      font-weight: 700;
    }
    .qb-filter-bar {
      display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
      padding: 7px 9px; border-radius: 11px;
      background: var(--ui-surface-muted); border: 1px solid var(--ui-border);
    }
    .qb-filter-bar .qb-search-inp { flex: 1 1 200px; min-width: 165px; }
    .qb-filter-bar .qb-ctrl,
    .qb-filter-bar select.qb-ctrl {
      height: 34px; padding: 0 9px; border-radius: 8px;
      border: 1px solid var(--ui-border-strong); background: var(--ui-surface);
      color: var(--ui-text); font-size: 12px; font-family: inherit;
      outline: none; width: auto; min-width: 125px;
      transition: border-color 140ms ease, box-shadow 140ms ease;
    }
    .qb-filter-bar .qb-ctrl:focus { border-color: var(--ui-primary); box-shadow: 0 0 0 2px rgba(15,118,110,0.12); }
    .qb-filter-bar .qb-btn {
      height: 34px; padding: 0 12px; border-radius: 8px; font-size: 12px; font-weight: 600;
    }
    .qb-teacher-dd { position: relative; min-width: 155px; flex: 0 1 175px; }
    .qb-teacher-trigger {
      width: 100%; height: 34px; padding: 0 9px; border-radius: 8px;
      border: 1px solid var(--ui-border-strong); background: var(--ui-surface);
      color: var(--ui-text); font-size: 12px; font-family: inherit; font-weight: 500;
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
      cursor: pointer; text-align: right; white-space: nowrap;
    }
    .qb-teacher-trigger:hover { border-color: var(--ui-primary); }
    .qb-teacher-trigger span { overflow: hidden; text-overflow: ellipsis; }
    .qb-teacher-menu {
      display: none; position: absolute; right: 0; top: calc(100% + 5px); z-index: 80;
      width: 240px; max-width: 82vw; padding: 6px;
      border-radius: 10px; background: var(--ui-surface);
      border: 1px solid var(--ui-border-strong);
      box-shadow: 0 14px 34px rgba(15,23,42,0.16);
    }
    .qb-teacher-dd.open .qb-teacher-menu { display: block; }
    .qb-teacher-search {
      width: 100%; height: 32px; padding: 0 9px; border-radius: 7px;
      border: 1px solid var(--ui-border-strong); background: var(--ui-surface-muted);
      color: var(--ui-text); font-size: 12px; font-family: inherit;
      outline: none; margin-bottom: 5px;
    }
    .qb-teacher-search:focus { border-color: var(--ui-primary); background: var(--ui-surface); }
    .qb-teacher-list { max-height: 210px; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
    .qb-teacher-opt {
      width: 100%; border: none; background: transparent; color: var(--ui-text);
      font-family: inherit; font-size: 12px; font-weight: 500; text-align: right;
      padding: 6px 8px; border-radius: 7px; cursor: pointer;
      display: flex; align-items: center; justify-content: space-between; gap: 6px;
    }
    .qb-teacher-opt:hover { background: var(--ui-surface-muted); }
    .qb-teacher-opt.active { background: var(--ui-primary-soft); color: var(--ui-primary); font-weight: 700; }
    @media (prefers-reduced-motion: reduce) {
      .sb-acc-panel, .sb-acc-btn .sb-acc-chev, .sb-link, .sb-sublink { transition: none !important; }
    }
    .thm-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
    @media (max-width: 1024px) { .thm-grid { grid-template-columns: 1fr; } }
    .thm-card {
      border-radius: 16px; overflow: hidden; background: var(--ui-surface);
      border: 1.5px solid var(--ui-border); display: flex; flex-direction: column; justify-content: space-between;
      cursor: pointer; transition: all 180ms ease;
    }
    .thm-card.is-active { box-shadow: 0 12px 28px rgba(16, 185, 129, 0.16); }
    .thm-prev { padding: 16px 18px; border-bottom: 1px solid rgba(15,23,42,0.08); }
    .thm-prev-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 14px; }
    .thm-prev-body { display: grid; grid-template-columns: 1.25fr 0.9fr; gap: 14px; align-items: center; }
    .thm-swatches { display: flex; gap: 6px; margin-top: 10px; }
    .thm-swatch { width: 19px; height: 19px; border-radius: 5px; border: 1px solid rgba(15,23,42,0.18); display: inline-block; }
    .thm-info { padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; flex: 1; justify-content: space-between; }
    .thm-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-top: 12px; border-top: 1px solid var(--ui-border); }
    .sb-foot { padding: 12px; border-top: 1px solid var(--ui-sidebar-border); }
    .sb-user {
      display: flex; align-items: center; gap: 10px;
      padding: 9px 10px; border-radius: 12px;
      background: rgba(255,255,255,0.07); margin-bottom: 8px;
      text-decoration: none; color: inherit;
      transition: background 150ms ease;
    }
    .sb-user:hover { background: rgba(255,255,255,0.12); }
    .sb-user b { display: block; font-size: 12.5px; font-weight: 600; line-height: 1.35; }
    .sb-user small { font-size: 11px; font-weight: 400; color: var(--ui-sidebar-muted); }
    .sb-logout {
      display: flex; align-items: center; justify-content: center; gap: 7px;
      padding: 8px 10px; border-radius: 10px;
      border: 1px solid var(--ui-sidebar-border);
      color: rgba(255,255,255,0.86); text-decoration: none;
      font-size: 12px; font-weight: 500;
      transition: background 150ms ease;
    }
    .sb-logout:hover { background: rgba(239,68,68,0.2); color: #fff; }
    .content-wrap { flex: 1; min-width: 0; max-width: 100%; overflow-x: clip; display: flex; flex-direction: column; min-height: 100vh; }
    .topbar {
      position: sticky; top: 0; z-index: 30;
      background: var(--ui-surface); border-bottom: 1px solid var(--ui-border);
      padding: 10px 22px; display: flex; align-items: center; justify-content: space-between; gap: 14px;
    }
    .tb-right { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .tb-left { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .icon-btn {
      width: 34px; height: 34px; padding: 0;
      display: inline-flex; align-items: center; justify-content: center;
      border-radius: 9px; border: 1px solid var(--ui-border);
      background: var(--ui-surface); color: var(--ui-text-muted);
      cursor: pointer; transition: background 140ms ease, color 140ms ease;
    }
    .icon-btn:hover { background: var(--ui-surface-muted); color: var(--ui-text); }
    .date-txt {
      display: inline-flex; align-items: center; gap: 6px;
      font-size: 12px; font-weight: 500; color: var(--ui-text-muted);
      padding: 0 6px; white-space: nowrap; font-variant-numeric: tabular-nums;
    }
    .main-area { padding: 22px 24px; max-width: 1280px; width: 100%; min-width: 0; margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
    .main-area.builder-area {
      padding: 0; max-width: none; margin: 0; flex: 1; display: flex; flex-direction: column; gap: 0;
    }
    .builder-frame {
      width: 100%; flex: 1; min-height: calc(100vh - 58px);
      border: none; display: block; background: var(--ui-bg, #f4f7f6);
    }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
    .kpi {
      background: var(--ui-surface); border: 1px solid var(--ui-border);
      border-radius: 16px; padding: 18px 20px;
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      box-shadow: var(--ui-card-shadow, none);
    }
    .kpi small { display: block; font-size: 12px; color: var(--ui-text-muted); font-weight: 500; }
    .kpi strong { display: block; font-size: 24px; font-weight: 700; margin-top: 4px; color: var(--ui-text); font-variant-numeric: tabular-nums; }
    .kpi-ic {
      width: 42px; height: 42px; border-radius: 12px;
      background: var(--ui-primary-soft); color: var(--ui-primary);
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .box { background: var(--ui-surface); border: 1px solid var(--ui-border); border-radius: 16px; padding: 20px; box-shadow: var(--ui-card-shadow, none); min-width: 0; max-width: 100%; }
    .box form, .box form > div { min-width: 0; max-width: 100%; }
    [data-ui-theme="aurora-lilac"] .sidebar, [data-ui-theme="aurora-dusk"] .sidebar {
      background: var(--ui-sidebar-gradient, var(--ui-sidebar-bg));
      border-left: 1px solid var(--ui-sidebar-border);
      color: var(--ui-sidebar-text);
    }
    [data-ui-theme="aurora-lilac"] .sb-brand-txt b, [data-ui-theme="aurora-dusk"] .sb-brand-txt b { color: var(--ui-sidebar-text); }
    [data-ui-theme="aurora-lilac"] .sb-sec, [data-ui-theme="aurora-dusk"] .sb-sec { color: var(--ui-sidebar-muted); font-weight: 600; }
    [data-ui-theme="aurora-lilac"] .sb-link, [data-ui-theme="aurora-dusk"] .sb-link,
    [data-ui-theme="aurora-lilac"] .sb-acc-btn, [data-ui-theme="aurora-dusk"] .sb-acc-btn {
      color: var(--ui-sidebar-muted);
    }
    [data-ui-theme="aurora-lilac"] .sb-link:hover,
    [data-ui-theme="aurora-lilac"] .sb-acc-btn:hover {
      background: rgba(255,255,255,0.68);
      color: #221A38;
    }
    [data-ui-theme="aurora-dusk"] .sb-link:hover,
    [data-ui-theme="aurora-dusk"] .sb-acc-btn:hover {
      background: rgba(183,162,250,0.12);
      color: #F4F1FC;
    }
    [data-ui-theme="aurora-lilac"] .sb-link.active, [data-ui-theme="aurora-dusk"] .sb-link.active,
    [data-ui-theme="aurora-lilac"] .sb-acc-btn.active, [data-ui-theme="aurora-dusk"] .sb-acc-btn.active,
    [data-ui-theme="aurora-lilac"] .sb-acc-group.is-active > .sb-acc-btn,
    [data-ui-theme="aurora-dusk"] .sb-acc-group.is-active > .sb-acc-btn {
      background: var(--ui-sidebar-active-bg);
      color: var(--ui-sidebar-active-text);
      border: 1px solid var(--ui-border);
      box-shadow: 0 3px 12px rgba(116,85,230,0.1);
      font-weight: 700;
    }
    [data-ui-theme="aurora-lilac"] .sb-link.active svg,
    [data-ui-theme="aurora-lilac"] .sb-acc-group.is-active > .sb-acc-btn svg { color: #E8844C; }
    [data-ui-theme="aurora-dusk"] .sb-link.active svg,
    [data-ui-theme="aurora-dusk"] .sb-acc-group.is-active > .sb-acc-btn svg { color: #F2A06B; }
    [data-ui-theme="aurora-lilac"] .sb-acc-list { border-right-color: #D4C6F8; }
    [data-ui-theme="aurora-dusk"] .sb-acc-list { border-right-color: #3E3461; }
    [data-ui-theme="aurora-lilac"] .sb-sublink, [data-ui-theme="aurora-dusk"] .sb-sublink { color: var(--ui-sidebar-muted); }
    [data-ui-theme="aurora-lilac"] .sb-sublink:hover { color: #221A38; background: rgba(255,255,255,0.62); }
    [data-ui-theme="aurora-dusk"] .sb-sublink:hover { color: #F4F1FC; background: rgba(183,162,250,0.1); }
    [data-ui-theme="aurora-lilac"] .sb-sublink.active, [data-ui-theme="aurora-dusk"] .sb-sublink.active {
      background: var(--ui-surface);
      color: var(--ui-text);
      border: 1px solid var(--ui-border);
      box-shadow: 0 2px 6px rgba(116,85,230,0.08);
    }
    [data-ui-theme="aurora-lilac"] .sb-logout, [data-ui-theme="aurora-dusk"] .sb-logout { color: var(--ui-sidebar-text); background: var(--ui-sidebar-surface); border-color: var(--ui-sidebar-border); }
    [data-ui-theme="aurora-lilac"] .sb-logout:hover { background: #FEF2F2; color: #B91C1C; border-color: #FECACA; }
    [data-ui-theme="aurora-dusk"] .sb-logout:hover { background: rgba(239,68,68,0.18); color: #FCA5A5; border-color: rgba(248,113,113,0.35); }
    [data-ui-theme="aurora-lilac"] .sb-user, [data-ui-theme="aurora-dusk"] .sb-user { background: var(--ui-sidebar-surface); border: 1px solid var(--ui-sidebar-border); color: var(--ui-text); box-shadow: 0 2px 8px rgba(116,85,230,0.06); }
    [data-ui-theme="aurora-lilac"] .sb-user:hover { background: #FFFFFF; }
    [data-ui-theme="aurora-dusk"] .sb-user:hover { background: #31294B; }
    [data-ui-theme="aurora-lilac"] .sb-storage, [data-ui-theme="aurora-dusk"] .sb-storage { background: var(--ui-sidebar-surface); border-color: var(--ui-sidebar-border); color: var(--ui-text); box-shadow: 0 2px 8px rgba(116,85,230,0.06); }
    [data-ui-theme="aurora-lilac"] .sb-storage:hover { background: #FFFFFF; }
    [data-ui-theme="aurora-lilac"] .sb-storage-row { color: #554A70; }
    [data-ui-theme="aurora-lilac"] .sb-storage-row b { color: #221A38; font-weight: 700; }
    [data-ui-theme="aurora-lilac"] .sb-storage-sub { color: #554A70; }
    [data-ui-theme="aurora-lilac"] .sb-storage-track { background: #E3D9FB; }
    [data-ui-theme="aurora-lilac"] .sb-storage-fill { background: linear-gradient(90deg, #8D71F4 0%, #E8844C 100%); }
    [data-ui-theme="aurora-dusk"] .sb-storage-row b { color: #F4F1FC; }
    [data-ui-theme="aurora-dusk"] .sb-storage-track { background: rgba(183,162,250,0.18); }
    [data-ui-theme="aurora-dusk"] .sb-storage-fill { background: linear-gradient(90deg, #B7A2FA 0%, #F2A06B 100%); }
    [data-ui-theme="aurora-lilac"] .sb-close-btn { background: rgba(255,255,255,0.85); color: #221A38; border-color: #C9BBED; }
    [data-ui-theme="aurora-lilac"] .sb-ver { color: #6F6390; opacity: 0.9; }
    [data-ui-theme="aurora-lilac"] .kpi-grid .kpi:nth-child(even) .kpi-ic { background: rgba(232,132,76,0.14); color: #E8844C; }
    [data-ui-theme="aurora-lilac"] .kpi-grid .kpi:nth-child(odd) .kpi-ic { background: rgba(141,113,244,0.16); color: #6F4EE0; }
    [data-ui-theme="aurora-dusk"] .kpi-grid .kpi:nth-child(even) .kpi-ic { background: rgba(242,160,107,0.16); color: #F2A06B; }
    [data-ui-theme="aurora-dusk"] .kpi-grid .kpi:nth-child(odd) .kpi-ic { background: rgba(183,162,250,0.18); color: #B7A2FA; }
    [data-ui-theme="aurora-dusk"] .btn-pri { color: #171226; }
    .notif-stats-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 14px; }
    .notif-stat-tile { border-radius: 14px; border: 1px solid var(--ui-border); background: var(--ui-surface-muted); padding: 12px 14px; }
    .notif-stat-tile small { display: block; font-size: 11px; color: var(--ui-text-muted); font-weight: 600; }
    .notif-stat-tile strong { display: block; font-size: 20px; font-weight: 800; margin-top: 3px; font-variant-numeric: tabular-nums; }
    .notif-chart-box { border-radius: 16px; border: 1px solid var(--ui-border); background: var(--ui-surface-muted); padding: 14px 16px; margin-bottom: 16px; }
    .notif-chart-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; font-size: 11.5px; color: var(--ui-text-muted); }
    .notif-chart-legend { display: inline-flex; gap: 12px; flex-wrap: wrap; align-items: center; }
    .notif-chart-legend i { display: inline-block; width: 9px; height: 9px; border-radius: 3px; margin-left: 5px; vertical-align: middle; }
    .notif-bars { display: flex; align-items: flex-end; gap: 10px; height: 116px; padding-top: 6px; overflow-x: auto; }
    .notif-bar-col { flex: 1 0 38px; max-width: 68px; min-width: 34px; display: flex; flex-direction: column; align-items: center; gap: 5px; background: transparent; border: 0; padding: 0; cursor: pointer; color: inherit; font-family: inherit; }
    .notif-bar-val { font-size: 10px; font-weight: 700; color: var(--ui-text-muted); font-variant-numeric: tabular-nums; }
    .notif-bar-stack { width: 100%; max-width: 30px; height: 76px; border-radius: 8px; background: var(--ui-surface); border: 1px solid var(--ui-border); padding: 3px; display: flex; flex-direction: column-reverse; gap: 2px; justify-content: flex-start; overflow: hidden; }
    .notif-bar-col:hover .notif-bar-stack { border-color: #8D71F4; transform: translateY(-2px); transition: transform 150ms ease, border-color 150ms ease; }
    .notif-bar-seg { width: 100%; border-radius: 4px; min-height: 2px; }
    .notif-bar-lbl { font-size: 10px; color: var(--ui-text-muted); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .notif-toolbar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 14px; }
    .notif-seg { display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 4px; border-radius: 12px; background: var(--ui-surface-muted); border: 1px solid var(--ui-border); }
    .notif-seg button { border: 0; background: transparent; color: var(--ui-text-muted); font-family: inherit; font-size: 11.5px; font-weight: 600; padding: 6px 11px; border-radius: 8px; cursor: pointer; white-space: nowrap; }
    .notif-seg button.active { background: var(--ui-surface); color: var(--ui-text); box-shadow: 0 1px 4px rgba(34,26,56,0.08); }
    .notif-feed { display: grid; grid-template-columns: repeat(auto-fill, minmax(295px, 1fr)); gap: 14px; align-items: stretch; }
    .nh-card {
      width: 100%; height: 100%; border-radius: 16px; border: 1px solid var(--ui-border); background: var(--ui-surface);
      padding: 14px; box-shadow: var(--ui-card-shadow, none); display: flex; flex-direction: column; gap: 10px;
      transition: border-color 150ms ease, box-shadow 150ms ease, transform 150ms ease; min-width: 0;
    }
    .nh-card:hover { border-color: #8D71F4; box-shadow: 0 8px 22px rgba(116,85,230,0.10); transform: translateY(-1px); }
    .nh-card-head { display: flex; align-items: center; gap: 10px; width: 100%; min-width: 0; }
    .nh-app-ic {
      width: 36px; height: 36px; border-radius: 11px; flex-shrink: 0;
      background: linear-gradient(135deg, #8D71F4 0%, #6F4EE0 55%, #E8844C 100%);
      color: #FFFFFF; display: flex; align-items: center; justify-content: center;
      box-shadow: 0 4px 12px rgba(111,78,224,0.22);
    }
    .nh-head-meta { flex: 1; min-width: 0; }
    .nh-title-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
    .nh-app-tag { font-size: 10px; font-weight: 700; color: #6F4EE0; letter-spacing: 0.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    [data-ui-theme="aurora-dusk"] .nh-app-tag { color: #B7A2FA; }
    .nh-time { font-size: 10px; color: var(--ui-text-muted); font-variant-numeric: tabular-nums; white-space: nowrap; flex-shrink: 0; }
    .nh-title { margin: 2px 0 0; font-size: 13.5px; font-weight: 800; color: var(--ui-text); line-height: 1.4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .nh-body {
      font-size: 12.5px; line-height: 1.65; color: var(--ui-text); white-space: pre-wrap; word-break: break-word;
      background: var(--ui-surface-muted); border: 1px solid var(--ui-border); border-radius: 11px; padding: 9px 11px;
      display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; min-height: 44px;
    }
    .nh-link-wrap { min-width: 0; }
    .nh-link-btn { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; font-size: 11px; padding: 4px 9px; border-radius: 8px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    .nh-link-btn span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .nh-foot { margin-top: auto; display: flex; flex-direction: column; gap: 9px; padding-top: 8px; border-top: 1px solid var(--ui-border); }
    .nh-chips { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; font-size: 10.5px; font-variant-numeric: tabular-nums; }
    .nh-chip { display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 7px; font-weight: 700; border: 1px solid var(--ui-border); background: var(--ui-surface-muted); color: var(--ui-text-muted); white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
    .nh-actions { display: flex; align-items: center; gap: 6px; width: 100%; }
    .nh-actions .btn, .nh-actions form { flex: 1; display: flex; }
    .nh-actions form .btn { width: 100%; justify-content: center; }
    .nh-actions .btn { justify-content: center; padding: 6px 8px; font-size: 11px; white-space: nowrap; }
    .nh-chip.ok { background: #ECFDF5; border-color: #A7F3D0; color: #047857; }
    .nh-chip.lilac { background: rgba(141,113,244,0.14); border-color: rgba(141,113,244,0.35); color: #5D3FD3; }
    .nh-chip.err { background: #FEF2F2; border-color: #FECACA; color: #B91C1C; }
    .nh-chip.role { background: rgba(232,132,76,0.14); border-color: rgba(232,132,76,0.35); color: #B35A19; }
    [data-ui-theme="aurora-dusk"] .nh-chip.ok { background: rgba(16,185,129,0.15); border-color: rgba(16,185,129,0.35); color: #6EE7B7; }
    [data-ui-theme="aurora-dusk"] .nh-chip.lilac { background: rgba(183,162,250,0.16); border-color: rgba(183,162,250,0.38); color: #D4C8FC; }
    [data-ui-theme="aurora-dusk"] .nh-chip.err { background: rgba(239,68,68,0.16); border-color: rgba(239,68,68,0.35); color: #FCA5A5; }
    [data-ui-theme="aurora-dusk"] .nh-chip.role { background: rgba(242,160,107,0.16); border-color: rgba(242,160,107,0.38); color: #F7BE94; }
    @media (max-width: 720px) { .notif-stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .notif-feed { grid-template-columns: 1fr; } }
    .notif-modal-ov { position: fixed; inset: 0; z-index: 99990; display: none; align-items: center; justify-content: center; padding: 16px; background: rgba(15,12,24,0.52); backdrop-filter: blur(4px); }
    .notif-modal-ov.open { display: flex; }
    .notif-modal-card { width: 100%; max-width: 540px; border-radius: 18px; background: var(--ui-surface); border: 1px solid var(--ui-border); color: var(--ui-text); padding: 20px; box-shadow: 0 24px 60px rgba(0,0,0,0.28); }
    .box-hdr { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; }
    .box-hdr h3 { margin: 0; font-size: 15px; font-weight: 700; color: var(--ui-text); }
    .box-hdr p { margin: 3px 0 0 0; font-size: 12px; color: var(--ui-text-muted); font-weight: 400; }
    .cards-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
    .exam-card {
      border: 1px solid var(--ui-border); border-radius: 12px; padding: 15px 16px;
      background: var(--ui-surface); display: flex; flex-direction: column; gap: 11px;
      transition: border-color 150ms ease;
    }
    .exam-card:hover { border-color: var(--ui-primary); }
    .exam-title { font-size: 14px; font-weight: 600; color: var(--ui-text); line-height: 1.45; }
    .exam-meta {
      font-size: 12px; color: var(--ui-text-muted); font-weight: 400;
      display: flex; flex-wrap: wrap; align-items: center; gap: 7px;
      font-variant-numeric: tabular-nums;
    }
    .exam-meta .dot { opacity: 0.45; }
    .status-txt { font-size: 11.5px; font-weight: 600; color: var(--ui-primary); white-space: nowrap; }
    .status-txt.pub { color: #059669; }
    .exam-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; padding-top: 10px; border-top: 1px solid var(--ui-border); }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      padding: 7px 12px; border-radius: 9px; font-size: 12px; font-weight: 600;
      font-family: inherit; cursor: pointer; text-decoration: none;
      border: 1px solid var(--ui-border); background: var(--ui-surface); color: var(--ui-text);
      transition: background 140ms ease, border-color 140ms ease; white-space: nowrap;
    }
    .btn:hover { background: var(--ui-surface-muted); }
    .btn-pri { background: var(--ui-primary); color: #fff; border-color: var(--ui-primary); }
    .btn-pri:hover { background: var(--ui-primary-hover); border-color: var(--ui-primary-hover); }
    .btn-danger { color: #B91C1C; border-color: #FECACA; background: transparent; }
    .btn-danger:hover { background: #FEF2F2; }
    .btn-soft { background: var(--ui-primary-soft); color: var(--ui-primary); border-color: transparent; }
    .btn-soft:hover { opacity: 0.9; }
    .inp, select.inp {
      padding: 9px 12px; border-radius: 10px; border: 1px solid var(--ui-border-strong);
      background: var(--ui-surface); color: var(--ui-text); font-size: 13px; font-family: inherit; width: 100%;
      outline: none; transition: border-color 140ms ease;
    }
    .inp:focus, select.inp:focus { border-color: var(--ui-primary); }
    .form-row { display: flex; gap: 10px; flex-wrap: wrap; align-items: flex-end; }
    .form-row > * { flex: 1; min-width: 0; }
    .alert-ok, .alert-err {
      display: flex; align-items: center; gap: 8px;
      padding: 11px 14px; border-radius: 11px; font-size: 12.5px; font-weight: 500;
    }
    .alert-ok { background: #ECFDF5; border: 1px solid #A7F3D0; color: #065F46; }
    .alert-err { background: #FEF2F2; border: 1px solid #FECACA; color: #991B1B; }
    .meter-track { height: 9px; border-radius: 999px; background: var(--ui-surface-muted); border: 1px solid var(--ui-border); overflow: hidden; margin: 10px 0; }
    .meter-fill { height: 100%; background: var(--ui-primary); transition: width 250ms ease; }
    .avatar-grid { display: grid; grid-template-columns: repeat(8, 1fr); gap: 8px; }
    .av-opt { cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px; border-radius: 11px; border: 2px solid transparent; background: var(--ui-surface-muted); transition: border-color 140ms ease; }
    .av-opt input { display: none; }
    .av-opt:has(input:checked) { border-color: var(--ui-primary); background: var(--ui-primary-soft); }
    .tbl-wrap { overflow-x: auto; }
    table.tbl { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    table.tbl th, table.tbl td { padding: 10px 12px; border-bottom: 1px solid var(--ui-border); text-align: right; font-variant-numeric: tabular-nums; }
    table.tbl th { background: var(--ui-surface-muted); color: var(--ui-text-muted); font-weight: 600; font-size: 12px; }
    .tp-wrap { position: relative; }
    .tp-btn { display: inline-flex; align-items: center; gap: 7px; height: 34px; padding: 0 11px; border-radius: 9px; border: 1px solid var(--ui-border); background: var(--ui-surface); color: var(--ui-text); font-family: inherit; font-size: 12px; font-weight: 500; cursor: pointer; white-space: nowrap; }
    .tp-dots { display: inline-flex; gap: 3px; }
    .tp-dots i { width: 9px; height: 9px; border-radius: 999px; display: inline-block; border: 1px solid rgba(0,0,0,0.16); }
    .tp-menu { position: absolute; left: 0; top: calc(100% + 6px); width: 240px; background: var(--ui-surface); border: 1px solid var(--ui-border-strong); border-radius: 12px; box-shadow: 0 12px 32px rgba(0,0,0,0.14); padding: 5px; display: none; flex-direction: column; gap: 2px; z-index: 90; }
    .tp-menu.open { display: flex; }
    .tp-menu-hdr { font-size: 11px; font-weight: 600; color: var(--ui-text-muted); padding: 6px 8px; border-bottom: 1px solid var(--ui-border); }
    .tp-opt { display: flex; align-items: center; justify-content: space-between; padding: 7px 9px; border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--ui-text); cursor: pointer; font-family: inherit; text-align: right; }
    .tp-opt:hover, .tp-opt.active { background: var(--ui-surface-muted); border-color: var(--ui-primary); }
    .tp-opt b { display: block; font-size: 12px; font-weight: 600; }
    .tp-opt small { font-size: 10.5px; color: var(--ui-text-muted); }
    .sb-backdrop { display: none; position: fixed; inset: 0; background: rgba(15,23,42,0.52); backdrop-filter: blur(2px); -webkit-backdrop-filter: blur(2px); z-index: 55; }
    .sb-close-btn {
      display: none; margin-right: auto; width: 32px; height: 32px; border-radius: 9px;
      border: 1px solid var(--ui-sidebar-border); background: rgba(255,255,255,0.08);
      color: #ffffff; font-size: 20px; line-height: 1; cursor: pointer;
      align-items: center; justify-content: center; flex-shrink: 0;
    }
    .sb-close-btn:hover { background: rgba(255,255,255,0.18); }
    @media (max-width: 1024px) {
      .kpi-grid { grid-template-columns: repeat(2, 1fr); }
      .cards-grid { grid-template-columns: 1fr; }
      .avatar-grid { grid-template-columns: repeat(5, 1fr); }
      .sidebar {
        position: fixed; right: 0; top: 0; bottom: 0; height: 100dvh; max-width: 84vw; z-index: 60;
        transform: translateX(100%); visibility: hidden; pointer-events: none;
        box-shadow: -12px 0 36px rgba(0,0,0,0.32);
      }
      .shell.sb-collapsed .sidebar { display: flex; }
      .sidebar.open { transform: translateX(0); visibility: visible; pointer-events: auto; }
      .sb-backdrop.open { display: block; }
      .sb-close-btn { display: inline-flex; }
    }
    @media (max-width: 820px) {
      .main-area { padding: 14px; }
      .date-txt { display: none; }
      .topbar { padding: 10px 12px; gap: 8px; }
      #tpLabel, .tp-chevron { display: none !important; }
      .tp-btn { padding: 0 9px; gap: 4px; }
      .tp-menu { max-width: calc(100vw - 24px); }
    }
    .sb-storage {
      position: relative;
      display: block;
      text-decoration: none;
      color: inherit;
      padding: 9px 11px;
      border-radius: 12px;
      background: rgba(255,255,255,0.07);
      border: 1px solid var(--ui-sidebar-border);
      margin-bottom: 9px;
      transition: background 150ms ease;
    }
    .sb-storage:hover { background: rgba(255,255,255,0.12); }
    .sb-storage-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 11px; color: var(--ui-sidebar-muted); margin-bottom: 6px; font-variant-numeric: tabular-nums; }
    .sb-storage-row b { color: #ffffff; font-weight: 600; }
    .sb-storage-track { width: 100%; height: 6px; border-radius: 999px; background: rgba(255,255,255,0.18); overflow: hidden; }
    .sb-storage-fill { height: 100%; border-radius: 999px; background: var(--ui-sidebar-active-bg); transition: width 260ms ease; }
    .sb-storage-fill.warn { background: #F59E0B; }
    .sb-storage-fill.danger { background: #EF4444; }
    .sb-storage-sub { margin-top: 5px; font-size: 10.5px; color: var(--ui-sidebar-muted); opacity: 0.9; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
    .sb-storage-tip {
      position: absolute;
      bottom: calc(100% + 8px);
      right: 0;
      left: 0;
      padding: 8px 10px;
      border-radius: 10px;
      background: #0F172A;
      color: #F8FAFC;
      font-size: 11px;
      line-height: 1.65;
      font-weight: 500;
      text-align: center;
      box-shadow: 0 12px 28px rgba(0,0,0,0.34);
      border: 1px solid rgba(255,255,255,0.14);
      opacity: 0;
      visibility: hidden;
      transform: translateY(4px);
      transition: opacity 150ms ease, transform 150ms ease, visibility 150ms ease;
      pointer-events: none;
      z-index: 80;
    }
    .sb-storage:hover .sb-storage-tip, .sb-storage:focus-visible .sb-storage-tip {
      opacity: 1;
      visibility: visible;
      transform: translateY(0);
    }
    .sb-ver { margin-top: 8px; text-align: center; font-size: 10.5px; color: var(--ui-sidebar-muted); opacity: 0.72; font-variant-numeric: tabular-nums; }
    .plan-cycle-bar {
      display: inline-flex; flex-wrap: wrap; gap: 5px; padding: 5px;
      border-radius: 12px; background: var(--ui-surface-muted); border: 1px solid var(--ui-border);
    }
    .plan-cycle-btn {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 8px 14px; border-radius: 9px; border: 1px solid transparent;
      background: transparent; color: var(--ui-text-muted);
      font-family: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer;
      transition: all 140ms ease;
    }
    .plan-cycle-btn.active {
      background: var(--ui-surface); color: var(--ui-primary);
      border-color: var(--ui-border); box-shadow: 0 2px 8px rgba(15,23,42,0.06);
    }
    .plan-save-tag {
      font-size: 10.5px; font-weight: 700; padding: 2px 7px; border-radius: 6px;
      background: var(--ui-primary-soft); color: var(--ui-primary);
    }
    table.plan-tbl { width: 100%; border-collapse: collapse; font-size: 13px; }
    table.plan-tbl th, table.plan-tbl td {
      padding: 12px 14px; border-bottom: 1px solid var(--ui-border);
      text-align: center; font-variant-numeric: tabular-nums;
    }
    table.plan-tbl th:first-child, table.plan-tbl td:first-child { text-align: right; font-weight: 600; color: var(--ui-text); width: 28%; }
    table.plan-tbl thead th { background: var(--ui-surface-muted); font-weight: 700; font-size: 13.5px; padding: 15px 14px; }
    table.plan-tbl th.col-hl, table.plan-tbl td.col-hl { background: var(--ui-primary-soft); }
    table.plan-tbl tbody tr.row-hl td { background: rgba(15, 118, 110, 0.05); font-weight: 700; }
    .plan-order-box {
      margin-top: 14px; padding: 14px 16px; border-radius: 12px;
      border: 1px solid var(--ui-primary); background: var(--ui-primary-soft);
      display: none; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
    }
    .plan-order-box.open { display: flex; }
    .exam-img-group { border: 1px solid var(--ui-border); border-radius: 12px; overflow: hidden; margin-bottom: 12px; background: var(--ui-surface); }
    .exam-img-group-hdr { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 11px 14px; background: var(--ui-surface-muted); border-bottom: 1px solid var(--ui-border); }
    .exam-img-list { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; padding: 12px; }
    .plan-badge { display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 600; white-space: nowrap; }
    .plan-badge-free { background: var(--ui-surface-muted); color: var(--ui-text-muted); border: 1px solid var(--ui-border); }
    .plan-badge-pro { background: #DBEAFE; color: #1D4ED8; border: 1px solid #BFDBFE; }
    .plan-badge-vip { background: #FEF3C7; color: #B45309; border: 1px solid #FDE68A; }
    .plan-badge-admin { background: var(--ui-primary-soft); color: var(--ui-primary); border: 1px solid var(--ui-border-strong); }
    .filter-bar { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px; padding: 14px; border-radius: 12px; background: var(--ui-surface-muted); border: 1px solid var(--ui-border); }
    .filter-bar > div { flex: 1; min-width: 170px; }
    @media (max-width: 900px) { .exam-img-list { grid-template-columns: 1fr; } }
    .plan-cards-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-top: 16px; }
    .plan-buy-card { border: 1px solid var(--ui-border); border-radius: 14px; padding: 16px; background: var(--ui-surface); display: flex; flex-direction: column; justify-content: space-between; gap: 12px; }
    .plan-buy-card.is-featured { border: 2px solid var(--ui-primary); }
    .plan-no { color: #dc2626; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; }
    .plan-yes { color: #059669; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; }
    @media (max-width: 820px) { .plan-cards-row { grid-template-columns: 1fr; } }
    .bulk-bar {
      display: none; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
      padding: 10px 14px; border-radius: 11px; margin-bottom: 12px;
      background: var(--ui-primary-soft); border: 1px solid var(--ui-primary);
    }
    .bulk-bar.open { display: flex; }
    .bulk-bar-info { font-size: 12.5px; font-weight: 700; color: var(--ui-primary); display: flex; align-items: center; gap: 8px; }
    .bulk-bar-actions { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
    table.exam-list-tbl { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    table.exam-list-tbl th, table.exam-list-tbl td { padding: 13px 12px; border-bottom: 1px solid var(--ui-border); text-align: right; vertical-align: middle; font-variant-numeric: tabular-nums; }
    table.exam-list-tbl th { background: var(--ui-surface-muted); color: var(--ui-text-muted); font-weight: 700; font-size: 12px; white-space: nowrap; }
    table.exam-list-tbl tbody tr { transition: background 120ms ease; }
    table.exam-list-tbl tbody tr:hover { background: var(--ui-surface-muted); }
    table.exam-list-tbl tbody tr.is-private-warn { background: rgba(245, 158, 11, 0.05); }
    table.exam-list-tbl tbody tr.is-selected { background: rgba(13, 115, 119, 0.07); }
    .ex-chk { width: 16px; height: 16px; accent-color: var(--ui-primary); cursor: pointer; vertical-align: middle; }
    .ex-title-main { font-size: 13.5px; font-weight: 700; color: var(--ui-text); line-height: 1.5; }
    .ex-sub-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin-top: 4px; font-size: 11px; color: var(--ui-text-muted); }
    .ex-tag { display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 5px; font-size: 10.5px; font-weight: 600; background: var(--ui-surface-muted); border: 1px solid var(--ui-border); color: var(--ui-text-muted); }
    .row-actions { display: flex; align-items: center; justify-content: flex-end; gap: 6px; flex-wrap: nowrap; white-space: nowrap; }
    .act-ic {
      width: 32px; height: 32px; padding: 0;
      display: inline-flex; align-items: center; justify-content: center;
      border-radius: 9px; border: 1px solid var(--ui-border-strong);
      background: var(--ui-surface); color: var(--ui-text-muted);
      cursor: pointer; text-decoration: none; flex-shrink: 0;
      transition: background 140ms ease, color 140ms ease, border-color 140ms ease, transform 120ms ease;
    }
    .act-ic:hover { background: var(--ui-surface-muted); color: var(--ui-text); }
    .act-ic.act-pri { background: var(--ui-primary); color: #fff; border-color: var(--ui-primary); }
    .act-ic.act-pri:hover { background: var(--ui-primary-hover); border-color: var(--ui-primary-hover); color: #fff; }
    .act-ic.act-sky { background: #F0F9FF; color: #0369A1; border-color: #BAE6FD; }
    .act-ic.act-sky:hover { background: #E0F2FE; }
    .act-ic.act-emerald { background: #ECFDF5; color: #047857; border-color: #A7F3D0; }
    .act-ic.act-emerald:hover { background: #D1FAE5; }
    .act-ic.act-amber { background: #FFFBEB; color: #B45309; border-color: #FDE68A; }
    .act-ic.act-amber:hover { background: #FEF3C7; }
    .act-ic.act-rose { background: #FFF1F2; color: #BE123C; border-color: #FECDD3; }
    .act-ic.act-rose:hover { background: #FFE4E6; }
    .act-ic.is-busy { opacity: 0.65; pointer-events: none; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .act-tip-bubble {
      position: fixed; z-index: 9999; pointer-events: none;
      padding: 5px 10px; border-radius: 8px;
      background: #0F172A; color: #FFFFFF; font-size: 11px; font-weight: 600;
      white-space: nowrap; box-shadow: 0 8px 20px rgba(15,23,42,0.28);
      transform: translate(-50%, -100%); opacity: 0; transition: opacity 110ms ease;
    }
    .act-tip-bubble.open { opacity: 1; }
    .act-tip-bubble::after {
      content: ''; position: absolute; top: 100%; left: 50%; margin-left: -4px;
      border: 4px solid transparent; border-top-color: #0F172A;
    }
    .btn-xs { padding: 5px 9px; font-size: 11.5px; border-radius: 8px; }
    .btn-pdf { background: #FFF1F2; color: #BE123C; border-color: #FECDD3; }
    .btn-pdf:hover { background: #FFE4E6; }
    .btn-docx { background: #F0F9FF; color: #0369A1; border-color: #BAE6FD; }
    .btn-docx:hover { background: #E0F2FE; }
    .btn.is-busy { opacity: 0.65; pointer-events: none; }
    <?= auth_get_custom_select_css() ?>
    <?= auth_get_custom_file_input_css() ?>
    <?= auth_get_pagination_css() ?>
    /* Holo Media Card + Organic Pastel Frame + Lattice Loader */
    @keyframes ll-wave { 0%, 100% { opacity: 0.2; transform: scale(0.76); } 40% { opacity: 1; transform: scale(1); } }
    .ll-grid { display: grid; grid-template-columns: repeat(3, 7px); grid-template-rows: repeat(3, 7px); gap: 3px; flex-shrink: 0; }
    .ll-cell { width: 7px; height: 7px; border-radius: 2.5px; background: var(--ui-primary, #2ba8a2); opacity: 0.2; will-change: transform, opacity; animation: ll-wave 1.15s cubic-bezier(0.45,0.05,0.55,0.95) infinite; }
    .ll-overlay { position: fixed; inset: 0; z-index: 950; background: rgba(255,255,255,0.72); backdrop-filter: blur(4px); display: none; align-items: center; justify-content: center; }
    .ll-overlay.open { display: flex; }
    .ll-row { display: inline-flex; align-items: center; gap: 12px; padding: 12px 20px; border-radius: 16px; border: 1px solid var(--ui-border, #e2e8f0); background: var(--ui-surface, #fff); box-shadow: 0 12px 32px rgba(15,23,42,0.1); }
    .ll-lbl { font-size: 12.5px; font-weight: 800; color: var(--ui-text, #0f172a); line-height: 1.3; }
    .ll-timer { font-size: 11px; color: var(--ui-text-muted, #64748b); font-variant-numeric: tabular-nums; }
    .usage-seg { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 5px; background: var(--ui-surface-muted); border: 1px solid var(--ui-border); padding: 4px; border-radius: 12px; }
    .usage-seg a { padding: 6px 12px; border-radius: 9px; font-size: 11.5px; font-weight: 700; color: var(--ui-text-muted); text-decoration: none; white-space: nowrap; transition: background 160ms ease, color 160ms ease, box-shadow 160ms ease; }
    .usage-seg a.active { background: var(--ui-surface); color: var(--ui-primary); box-shadow: 0 1px 4px rgba(15,23,42,0.08); }
    .usage-seg a:hover:not(.active) { color: var(--ui-text); }
    .holo-grid { display: grid; grid-template-columns: 1fr; gap: 16px; }
    @media (min-width: 560px) { .holo-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (min-width: 1024px) { .holo-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (min-width: 1320px) { .holo-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    .holo-card {
      position: relative; display: flex; flex-direction: column; justify-content: space-between; gap: 11px;
      background: var(--ui-surface, #fff); border: 1px solid var(--ui-border, #e2e8f0);
      border-radius: 26px; padding: 14px; overflow: hidden;
      box-shadow: 0 10px 28px rgba(15,23,42,0.06), 0 2px 6px rgba(15,23,42,0.03);
      --rx: 0deg; --ry: 0deg; --mx: 50%; --my: 50%;
      transition: transform 280ms cubic-bezier(0.22,1,0.36,1), box-shadow 280ms cubic-bezier(0.22,1,0.36,1), filter 260ms ease, opacity 260ms ease, border-color 220ms ease;
      will-change: transform, opacity;
    }
    .holo-card-sheen {
      pointer-events: none; position: absolute; inset: 0; border-radius: inherit; opacity: 0; z-index: 4;
      background: radial-gradient(260px circle at var(--mx) var(--my), rgba(255,255,255,0.55) 0%, rgba(167,243,208,0.22) 28%, rgba(216,180,254,0.18) 52%, rgba(253,186,116,0.14) 70%, transparent 82%);
      mix-blend-mode: overlay; transition: opacity 220ms ease;
    }
    .holo-stage {
      position: relative; height: 184px; border-radius: 20px; overflow: hidden;
      display: flex; align-items: center; justify-content: center; padding: 14px;
      background:
        radial-gradient(ellipse 68% 62% at 28% 58%, rgba(134,188,152,0.42), transparent 72%),
        radial-gradient(ellipse 64% 66% at 54% 38%, rgba(203,188,228,0.46), transparent 70%),
        radial-gradient(ellipse 62% 58% at 76% 62%, rgba(224,156,128,0.42), transparent 72%),
        linear-gradient(155deg, #f8faf6 0%, #f4f3f7 52%, #faf5f0 100%);
    }
    .holo-stage.v1 {
      background:
        radial-gradient(ellipse 66% 64% at 72% 36%, rgba(125,211,203,0.36), transparent 72%),
        radial-gradient(ellipse 60% 62% at 32% 46%, rgba(196,181,253,0.4), transparent 70%),
        radial-gradient(ellipse 64% 58% at 52% 76%, rgba(251,191,160,0.38), transparent 72%),
        linear-gradient(145deg, #f5faf9 0%, #f5f3fa 55%, #fbf7f3 100%);
    }
    .holo-stage.v2 {
      background:
        radial-gradient(ellipse 64% 62% at 30% 34%, rgba(167,213,182,0.4), transparent 72%),
        radial-gradient(ellipse 66% 60% at 74% 60%, rgba(191,203,240,0.42), transparent 72%),
        radial-gradient(ellipse 58% 60% at 48% 72%, rgba(235,190,175,0.38), transparent 70%),
        linear-gradient(160deg, #f7faf6 0%, #f4f6fb 54%, #faf5f4 100%);
    }
    .holo-img-loader { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; z-index: 0; transition: opacity 200ms ease; }
    .holo-stage.is-loaded .holo-img-loader { opacity: 0; pointer-events: none; }
    .holo-stage img { position: relative; z-index: 1; max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain; border-radius: 10px; opacity: 0; transition: opacity 260ms ease, transform 280ms cubic-bezier(0.22,1,0.36,1); }
    .holo-stage.is-loaded img { opacity: 1; }
    .holo-badge-tr { position: absolute; top: 10px; right: 10px; z-index: 3; max-width: 66%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 2px 9px; border-radius: 999px; background: rgba(255,255,255,0.92); color: var(--ui-primary); border: 1px solid var(--ui-border); font-size: 10px; font-weight: 700; backdrop-filter: blur(4px); }
    .holo-badge-tl { position: absolute; top: 10px; left: 10px; z-index: 3; padding: 2px 9px; border-radius: 999px; font-size: 10px; font-weight: 700; backdrop-filter: blur(4px); }
    .holo-badge-dark { background: rgba(15,23,42,0.75); color: #fff; }
    .holo-badge-zero { background: rgba(254,243,199,0.96); color: #92400e; border: 1px solid #fcd34d; }
    .holo-badge-ok { background: rgba(209,250,229,0.96); color: #065f46; border: 1px solid #6ee7b7; }
    .holo-body { min-width: 0; padding: 0 2px; display: flex; flex-direction: column; gap: 3px; }
    .holo-title { font-size: 14px; font-weight: 800; color: var(--ui-text); line-height: 1.35; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .holo-sub { font-size: 11.5px; color: var(--ui-text-muted); line-height: 1.45; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .holo-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; padding: 10px 2px 0; border-top: 1px solid var(--ui-border); }
    .holo-stat { display: flex; flex-direction: column; min-width: 0; }
    .holo-stat b { font-size: 13.5px; font-weight: 900; color: var(--ui-text); line-height: 1.25; }
    .holo-stat small { font-size: 10.5px; color: var(--ui-text-muted); line-height: 1.2; margin-top: 2px; }
    .holo-actions { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; }
    .holo-pill-btn { display: inline-flex; align-items: center; gap: 5px; padding: 7px 12px; border-radius: 999px; font-size: 11px; font-weight: 800; text-decoration: none; border: none; cursor: pointer; font-family: inherit; white-space: nowrap; transition: background 160ms ease, transform 140ms ease; }
    .holo-pill-pri { background: var(--ui-primary); color: #fff; }
    .holo-pill-pri:hover { background: var(--ui-primary-hover); }
    .holo-pill-del { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; padding: 6px 10px; }
    .holo-pill-del:hover { background: #fee2e2; }
    @media (hover: hover) and (pointer: fine) {
      .holo-grid:hover .holo-card:not(:hover) { filter: blur(2.2px) saturate(0.86); opacity: 0.62; transform: scale(0.985); }
      .holo-card:hover { z-index: 20; border-color: var(--ui-primary); transform: perspective(900px) rotateX(var(--rx)) rotateY(var(--ry)) translateY(-7px) scale(1.035); box-shadow: 0 24px 48px rgba(15,23,42,0.16), 0 8px 18px rgba(43,168,162,0.12); }
      .holo-card:hover .holo-card-sheen { opacity: 1; }
      .holo-card:hover .holo-stage img { transform: scale(1.045); }
    }
    @media (prefers-reduced-motion: reduce) {
      .ll-cell { animation: none !important; opacity: 0.7 !important; transform: none !important; }
      .holo-grid:hover .holo-card:not(:hover), .holo-card:hover { filter: none !important; opacity: 1 !important; transform: none !important; }
      .holo-card-sheen { display: none !important; }
    }
  </style>
</head>
<body>
<div class="sb-backdrop" id="sbBackdrop"></div>
<div class="shell" id="panelShell">
  <aside class="sidebar" id="mainSidebar">
    <div style="display:flex;flex-direction:column;min-height:0;flex:1;">
      <div class="sb-top">
        <img src="favicon.svg" alt="طراح سوال" style="width:40px;height:40px;border-radius:11px;display:block;flex-shrink:0;box-shadow:0 2px 8px rgba(0,0,0,0.22);border:1px solid rgba(255,255,255,0.22);">
        <div class="sb-brand-txt" style="min-width:0;flex:1;">
          <b><span class="fold-text-root" aria-label="سامانه طراح سوال"><span class="fold-text-word" style="animation-delay:0ms">سامانه</span><span class="fold-text-word" style="animation-delay:95ms">طراح</span><span class="fold-text-word" style="animation-delay:190ms">سوال</span></span></b>
          <small>مدیریت هوشمند آزمون‌ها</small>
        </div>
        <button type="button" class="sb-close-btn" id="sbCloseBtn" aria-label="بستن منو">&times;</button>
      </div>
      <?php
        $grpExamsActive = in_array($tab, ['builder', 'public', 'media'], true);
        $grpCollabActive = in_array($tab, ['colleagues', 'plans'], true);
        $grpAdminActive = in_array($tab, ['admin', 'mobile_app', 'landing_themes', 'landing_content', 'landing_footer', 'backups'], true);
      ?>
      <nav class="sb-nav">
        <div class="sb-sec">بخش‌های پنل آموزشی</div>
        <a href="panel.php?tab=dashboard" class="sb-link <?= $tab === 'dashboard' ? 'active' : '' ?>"><?= auth_icon('layout-grid', 17) ?><span>نمای کلی</span></a>

        <div class="sb-acc-group <?= $grpExamsActive ? 'is-active is-open' : 'is-open' ?>" data-sb-group="exams">
          <button type="button" class="sb-acc-btn" aria-expanded="true">
            <span class="sb-acc-title"><?= auth_icon('pen-line', 17) ?><span>آزمون‌ها و طراحی</span></span>
            <span class="sb-acc-chev"><?= auth_icon('chevron-down', 15) ?></span>
          </button>
          <div class="sb-acc-panel"><div class="sb-acc-inner"><div class="sb-acc-list">
            <a href="panel.php?tab=builder<?= $defaultBuilderExamId > 0 ? '&exam_id=' . $defaultBuilderExamId : '' ?>" class="sb-sublink <?= $tab === 'builder' ? 'active' : '' ?>"><?= auth_icon('pen-line', 15) ?><span>طراحی سوال</span></a>
            <a href="panel.php?tab=public" class="sb-sublink <?= $tab === 'public' ? 'active' : '' ?>"><?= auth_icon('book-open', 15) ?><span>بانک سوالات عمومی</span></a>
            <a href="panel.php?tab=media" class="sb-sublink <?= $tab === 'media' ? 'active' : '' ?>"><?= auth_icon('folder', 15) ?><span>فایل‌ها و تصاویر</span></a>
          </div></div></div>
        </div>

        <div class="sb-acc-group <?= $grpCollabActive ? 'is-active is-open' : '' ?>" data-sb-group="collab">
          <button type="button" class="sb-acc-btn" aria-expanded="<?= $grpCollabActive ? 'true' : 'false' ?>">
            <span class="sb-acc-title"><?= auth_icon('users', 17) ?><span>همکاران و اشتراک</span></span>
            <span class="sb-acc-chev"><?= auth_icon('chevron-down', 15) ?></span>
          </button>
          <div class="sb-acc-panel"><div class="sb-acc-inner"><div class="sb-acc-list">
            <a href="panel.php?tab=colleagues" class="sb-sublink <?= $tab === 'colleagues' ? 'active' : '' ?>"><?= auth_icon('users', 15) ?><span>همکاران و اشتراک‌گذاری</span></a>
            <a href="panel.php?tab=plans" class="sb-sublink <?= $tab === 'plans' ? 'active' : '' ?>"><?= auth_icon('award', 15) ?><span>خرید اشتراک</span></a>
            <a href="home.php" class="sb-sublink"><?= auth_icon('globe', 15) ?><span>صفحه اصلی سایت</span></a>
          </div></div></div>
        </div>

        <?php if ($isAdmin): ?>
          <div class="sb-acc-group <?= $grpAdminActive ? 'is-active is-open' : '' ?>" data-sb-group="admin">
            <button type="button" class="sb-acc-btn" aria-expanded="<?= $grpAdminActive ? 'true' : 'false' ?>">
              <span class="sb-acc-title"><?= auth_icon('shield', 17) ?><span>مدیریت سامانه و سایت</span></span>
              <span class="sb-acc-chev"><?= auth_icon('chevron-down', 15) ?></span>
            </button>
            <div class="sb-acc-panel"><div class="sb-acc-inner"><div class="sb-acc-list">
              <a href="panel.php?tab=admin" class="sb-sublink <?= $tab === 'admin' ? 'active' : '' ?>"><?= auth_icon('shield', 15) ?><span>پنل مدیر کل</span></a>
              <a href="panel.php?tab=mobile_app" class="sb-sublink <?= $tab === 'mobile_app' ? 'active' : '' ?>"><?= auth_icon('smartphone', 15) ?><span>اپلیکیشن و نوتیفیکیشن</span></a>
              <a href="panel.php?tab=landing_themes" class="sb-sublink <?= $tab === 'landing_themes' ? 'active' : '' ?>"><?= auth_icon('sparkles', 15) ?><span>تم صفحه اصلی</span></a>
              <a href="panel.php?tab=landing_content" class="sb-sublink <?= $tab === 'landing_content' ? 'active' : '' ?>"><?= auth_icon('layout-grid', 15) ?><span>تغییر محتوا و بخش‌ها</span></a>
              <a href="panel.php?tab=landing_footer" class="sb-sublink <?= $tab === 'landing_footer' ? 'active' : '' ?>"><?= auth_icon('file-text', 15) ?><span>ویرایش صفحات و فوتر</span></a>
              <a href="panel.php?tab=backups" class="sb-sublink <?= $tab === 'backups' ? 'active' : '' ?>"><?= auth_icon('hard-drive', 15) ?><span>پشتیبان‌گیری و بازیابی</span></a>
            </div></div></div>
          </div>
        <?php endif; ?>

        <a href="panel.php?tab=profile" class="sb-link <?= $tab === 'profile' ? 'active' : '' ?>" style="margin-top:2px;"><?= auth_icon('user-square', 17) ?><span>پروفایل من</span></a>
      </nav>
    </div>
    <div class="sb-foot">
      <?php
        $sbUsedTxt = auth_format_bytes_fa($storage['used_bytes']);
        $sbQuotaTxt = auth_format_bytes_fa($storage['quota_bytes']);
        $sbPct = (int)$storage['percent'];
        $sbFillClass = $sbPct >= 90 ? 'danger' : ($sbPct >= 75 ? 'warn' : '');
        $sbTooltipTxt = $storage['is_unlimited']
            ? ('فضای ذخیره‌سازی مدیر کل نامحدود است (مصرف فعلی: ' . $sbUsedTxt . ')')
            : ('شما ' . $sbUsedTxt . ' از ' . $sbQuotaTxt . ' فضای خود را استفاده کرده‌اید');
      ?>
      <a href="panel.php?tab=media" class="sb-storage" title="<?= auth_e($sbTooltipTxt) ?>">
        <div class="sb-storage-tip"><?= auth_e($sbTooltipTxt) ?></div>
        <div class="sb-storage-row">
          <span style="display:inline-flex;align-items:center;gap:5px;"><?= auth_icon('hard-drive', 13) ?><span>فضای مصرفی</span></span>
          <b><?= $storage['is_unlimited'] ? 'نامحدود' : (jalali_digits_fa((string)$sbPct) . '٪') ?></b>
        </div>
        <div class="sb-storage-track">
          <div class="sb-storage-fill <?= $sbFillClass ?>" style="width:<?= $storage['is_unlimited'] ? 100 : max(2, $sbPct) ?>%;<?= $storage['is_unlimited'] ? 'opacity:0.45;' : '' ?>"></div>
        </div>
        <div class="sb-storage-sub"><?= $storage['is_unlimited'] ? ('مصرف فعلی: ' . $sbUsedTxt) : ($sbUsedTxt . ' از ' . $sbQuotaTxt) ?></div>
      </a>
      <a href="panel.php?tab=profile" class="sb-user">
        <?= auth_render_user_avatar($user, 38) ?>
        <div style="min-width:0;">
          <b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><?= auth_e(auth_user_full_name($user)) ?></b>
          <small><?= auth_e($user['job_title'] ?: ($isAdmin ? 'مدیر کل' : 'دبیر')) ?> · <?= auth_e(auth_plan_label((string)($user['plan'] ?? 'free'), $isAdmin)) ?></small>
        </div>
      </a>
      <a href="logout.php" class="sb-logout"><?= auth_icon('log-out', 15) ?><span>خروج از حساب کاربری</span></a>
      <div class="sb-ver" dir="ltr">v0.113.0</div>
    </div>
  </aside>

  <div class="content-wrap">
    <header class="topbar">
      <div class="tb-right">
        <button type="button" class="icon-btn" id="menuToggleBtn" aria-label="باز و بسته کردن منو" title="منو"><?= auth_icon('menu', 18) ?></button>
        <div style="font-weight:700;font-size:14.5px;white-space:nowrap;"><?= auth_e($pageTitles[$tab] ?? 'پنل کاربری') ?></div>
      </div>

      <div class="tb-left">
        <span class="date-txt"><?= auth_icon('calendar', 14) ?><span><?= auth_today_jalali_full() ?></span></span>
        <?= auth_render_theme_switcher_html() ?>
        <button type="button" class="icon-btn" id="quickDarkToggle" title="تغییر حالت شب و روز" aria-label="حالت شب و روز"><?= auth_icon('moon', 16) ?></button>
      </div>
    </header>

    <?php if ($tab === 'builder'): ?>
      <main class="main-area builder-area">
        <?php if ($flashOk !== ''): ?><div class="alert-ok" style="margin:10px 16px 0;"><?= auth_icon('check-circle', 16) ?><span><?= auth_e($flashOk) ?></span></div><?php endif; ?>
        <?php if ($flashErr !== ''): ?><div class="alert-err" style="margin:10px 16px 0;"><?= auth_icon('alert-triangle', 16) ?><span><?= auth_e($flashErr) ?></span></div><?php endif; ?>
        <iframe id="builderFrame" class="builder-frame" src="<?= auth_e($builderIframeUrl) ?>" title="فضای طراحی سوال"></iframe>
      </main>
    <?php else: ?>
    <main class="main-area">
      <?php if ($flashOk !== ''): ?><div class="alert-ok"><?= auth_icon('check-circle', 16) ?><span><?= auth_e($flashOk) ?></span></div><?php endif; ?>
      <?php if ($flashErr !== ''): ?><div class="alert-err"><?= auth_icon('alert-triangle', 16) ?><span><?= auth_e($flashErr) ?></span></div><?php endif; ?>

      <?php if ($tab === 'dashboard'): ?>
        <section class="kpi-grid">
          <div class="kpi"><div><small>آزمون‌های شخصی من</small><strong><?= jalali_digits_fa((string)$myExamsTotalCount) ?></strong></div><div class="kpi-ic"><?= auth_icon('file-text', 19) ?></div></div>
          <div class="kpi"><div><small>مجموع سوالات من</small><strong><?= jalali_digits_fa((string)$myQuestionsCount) ?></strong></div><div class="kpi-ic"><?= auth_icon('clipboard-list', 19) ?></div></div>
          <div class="kpi"><div><small>بانک عمومی در دسترس</small><strong><?= jalali_digits_fa((string)($isAdmin ? $activePublicExamsCount : $otherPublicExamsCount)) ?></strong></div><div class="kpi-ic"><?= auth_icon('book-open', 19) ?></div></div>
          <div class="kpi"><div><small>فضای مصرفی (از <?= $storage['is_unlimited'] ? 'نامحدود' : auth_format_bytes_fa($storage['quota_bytes']) ?>)</small><strong style="font-size:17px;"><?= $storage['is_unlimited'] ? 'نامحدود' : auth_format_bytes_fa($storage['used_bytes']) ?></strong></div><div class="kpi-ic"><?= auth_icon('hard-drive', 19) ?></div></div>
        </section>

        <section class="box">
          <div class="box-hdr">
            <div>
              <h3>ساخت سریع آزمون جدید</h3>
              <p>آزمون جدید در حساب شخصی شما ذخیره شده و بلافاصله در بخش طراحی سوال باز می‌شود.</p>
            </div>
          </div>
          <form method="post" class="form-row">
            <?= auth_csrf_field() ?>
            <input type="hidden" name="action" value="quick_create_exam">
            <div><label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:5px;color:var(--ui-text-muted);">عنوان آزمون</label><input class="inp" type="text" name="title" placeholder="مثلاً: آزمون نوبت اول ریاضی دهم" required></div>
            <div><label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:5px;color:var(--ui-text-muted);">نام درس (اختیاری)</label><input class="inp" type="text" name="course_name" placeholder="مثلاً: ریاضی ۱"></div>
            <div>
              <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:5px;color:var(--ui-text-muted);">مقطع / پایه</label>
              <select class="inp" name="exam_grade">
                <option value="">انتخاب مقطع...</option>
                <?php foreach (tarrah_exam_grade_options() as $gOpt): ?>
                  <option value="<?= auth_e($gOpt) ?>"><?= auth_e($gOpt) ?></option>
                <?php endforeach; ?>
              </select>
            </div>
            <div>
              <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:5px;color:var(--ui-text-muted);">نوع آزمون</label>
              <select class="inp" name="exam_term">
                <option value="">انتخاب نوع...</option>
                <?php foreach (tarrah_exam_term_options() as $tOpt): ?>
                  <option value="<?= auth_e($tOpt) ?>"><?= auth_e($tOpt) ?></option>
                <?php endforeach; ?>
              </select>
            </div>
            <div>
              <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:5px;color:var(--ui-text-muted);">دوره / رشته</label>
              <select class="inp" name="exam_track">
                <option value="">انتخاب دوره / رشته...</option>
                <?php foreach (tarrah_exam_track_options() as $trOpt): ?>
                  <option value="<?= auth_e($trOpt) ?>"><?= auth_e($trOpt) ?></option>
                <?php endforeach; ?>
              </select>
            </div>
            <div style="flex:0 0 auto;"><button type="submit" class="btn btn-pri" style="padding:9px 16px;"><?= auth_icon('plus', 15) ?><span>ایجاد آزمون و شروع طراحی</span></button></div>
          </form>
        </section>

        <section class="box">
          <div class="box-hdr">
            <div>
              <h3>آزمون‌های شخصی من (<?= jalali_digits_fa((string)$myExamsPg['total_items']) ?>)</h3>
              <p>فقط آزمون‌هایی که خودتان ساخته‌اید یا از بانک عمومی در حساب شخصی خود کپی کرده‌اید.</p>
            </div>
            <form method="get" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <input type="hidden" name="tab" value="dashboard">
              <input class="inp" type="text" name="q" value="<?= auth_e($searchQ) ?>" placeholder="جستجو در آزمون‌های من..." style="width:220px;">
              <button class="btn" type="submit"><?= auth_icon('search', 14) ?><span>جستجو</span></button>
              <?php if ($searchQ !== ''): ?><a href="panel.php?tab=dashboard" class="btn">پاک‌کردن</a><?php endif; ?>
            </form>
          </div>
          <?php if ($myExamsPg['total_items'] === 0): ?>
            <div style="padding:28px;text-align:center;border:1px dashed var(--ui-border-strong);border-radius:12px;">
              <p style="margin:0 0 12px;color:var(--ui-text-muted);font-size:13px;"><?= $searchQ !== '' ? 'آزمونی با این عبارت یافت نشد.' : 'هنوز آزمون شخصی نساخته‌اید. می‌توانید از فرم بالا بسازید یا از بانک سوالات عمومی شروع کنید.' ?></p>
              <a href="panel.php?tab=public" class="btn btn-pri"><?= auth_icon('book-open', 15) ?><span>مشاهده بانک سوالات عمومی (<?= jalali_digits_fa((string)$activePublicExamsCount) ?> آزمون)</span></a>
            </div>
          <?php else: ?>
            <div class="bulk-bar" id="bulkBar_dashboard" data-bulk-scope="dashboard">
              <div class="bulk-bar-info"><span id="bulkCount_dashboard">۰</span> آزمون انتخاب شده است</div>
              <div class="bulk-bar-actions">
                <?php if ($isAdmin): ?>
                  <button type="button" class="btn btn-xs btn-pri" onclick="tarrahSubmitBulk('dashboard', 'admin_bulk_exam_action', 'make_public')">عمومی کردن انتخاب‌شده‌ها</button>
                  <button type="button" class="btn btn-xs" onclick="tarrahSubmitBulk('dashboard', 'admin_bulk_exam_action', 'make_private')">خصوصی کردن</button>
                <?php endif; ?>
                <button type="button" class="btn btn-xs btn-danger" onclick="tarrahSubmitBulk('dashboard', '<?= $isAdmin ? 'admin_bulk_exam_action' : 'bulk_delete_my_exams' ?>', 'delete', true)">حذف انتخاب‌شده‌ها</button>
                <button type="button" class="btn btn-xs" onclick="tarrahClearBulk('dashboard')">لغو انتخاب</button>
              </div>
              <form method="post" id="bulkForm_dashboard" style="display:none;">
                <?= auth_csrf_field() ?>
                <input type="hidden" name="action" value="<?= $isAdmin ? 'admin_bulk_exam_action' : 'bulk_delete_my_exams' ?>" id="bulkActionInput_dashboard">
                <input type="hidden" name="bulk_op" value="" id="bulkOpInput_dashboard">
                <input type="hidden" name="return_tab" value="dashboard">
                <input type="hidden" name="return_query" value="<?= auth_e($currentReturnQuery) ?>">
                <div id="bulkIdsWrap_dashboard"></div>
              </form>
            </div>

            <div class="tbl-wrap">
              <table class="tbl exam-list-tbl" data-bulk-table="dashboard">
                <thead>
                  <tr>
                    <th style="width:36px;text-align:center;"><input type="checkbox" class="ex-chk" data-bulk-all="dashboard" aria-label="انتخاب همه آزمون‌های صفحه"></th>
                    <th style="width:42px;text-align:center;">#</th>
                    <th>عنوان آزمون و مشخصات</th>
                    <th style="width:82px;text-align:center;">سوال</th>
                    <th style="width:95px;">وضعیت</th>
                    <th>خروجی و عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  <?php foreach ($myExamsPg['items'] as $idx => $ex): ?>
                    <?php
                      $rowNum = $myExamsPg['start_index'] + $idx;
                      $myG = tarrah_normalize_exam_grade($ex['exam_grade'] ?? ($ex['grade_level'] ?? ''));
                      $myT = tarrah_normalize_exam_term($ex['exam_term'] ?? '');
                      $myTr = tarrah_normalize_exam_track($ex['exam_track'] ?? ($ex['field_of_study'] ?? ''));
                    ?>
                    <tr>
                      <td style="text-align:center;"><input type="checkbox" class="ex-chk" data-bulk-item="dashboard" value="<?= (int)$ex['id'] ?>" aria-label="انتخاب آزمون"></td>
                      <td style="text-align:center;color:var(--ui-text-muted);font-weight:700;"><?= jalali_digits_fa((string)$rowNum) ?></td>
                      <td>
                        <div class="ex-title-main" id="examTitleDisplay_<?= (int)$ex['id'] ?>"><?= auth_e(auth_format_persian_title_digits($ex['title'])) ?></div>
                        <form method="post" id="examRenameForm_<?= (int)$ex['id'] ?>" style="display:none;gap:6px;align-items:center;flex-wrap:wrap;margin-top:4px;">
                          <?= auth_csrf_field() ?>
                          <input type="hidden" name="action" value="rename_my_exam">
                          <input type="hidden" name="exam_id" value="<?= (int)$ex['id'] ?>">
                          <input type="hidden" name="return_query" value="<?= auth_e($currentReturnQuery) ?>">
                          <input type="text" name="title" class="inp" value="<?= auth_e($ex['title']) ?>" maxlength="160" required style="flex:1;min-width:160px;padding:5px 8px;font-size:12px;">
                          <button type="submit" class="btn btn-xs btn-pri">ذخیره</button>
                          <button type="button" class="btn btn-xs" onclick="document.getElementById('examRenameForm_<?= (int)$ex['id'] ?>').style.display='none';document.getElementById('examTitleDisplay_<?= (int)$ex['id'] ?>').style.display='block';">لغو</button>
                        </form>
                        <div class="ex-sub-tags">
                          <span>درس: <?= auth_e(auth_format_persian_title_digits($ex['course_name'] ?: '—')) ?></span>
                          <?php if ($myG !== ''): ?><span class="ex-tag">پایه <?= auth_e($myG) ?></span><?php endif; ?>
                          <?php if ($myT !== ''): ?><span class="ex-tag"><?= auth_e($myT) ?></span><?php endif; ?>
                          <?php if ($myTr !== ''): ?><span class="ex-tag"><?= auth_e($myTr) ?></span><?php endif; ?>
                        </div>
                      </td>
                      <td style="text-align:center;font-weight:700;"><?= jalali_digits_fa((string)($ex['q_count'] ?? 0)) ?></td>
                      <td><span class="status-txt <?= !empty($ex['is_public']) ? 'pub' : '' ?>"><?= !empty($ex['is_public']) ? 'عمومی' : 'شخصی' ?></span></td>
                      <td>
                        <div class="row-actions">
                          <a href="panel.php?tab=builder&exam_id=<?= (int)$ex['id'] ?>" class="act-ic act-pri" data-tip="طراحی و ویرایش سوال" aria-label="طراحی و ویرایش سوال"><?= auth_icon('pen-line', 15) ?></a>
                          <a href="export_word.php?exam_id=<?= (int)$ex['id'] ?>" class="act-ic act-sky" data-tip="دانلود خروجی Word (.docx)" aria-label="دانلود خروجی Word"><?= auth_icon('file-word', 16) ?></a>
                          <button type="button" class="act-ic act-rose" data-tip="دانلود خروجی PDF" aria-label="دانلود خروجی PDF" onclick="tarrahPanelDownloadPdf(<?= (int)$ex['id'] ?>, this)"><?= auth_icon('file-pdf', 16) ?></button>
                          <button type="button" class="act-ic" data-tip="تغییر نام آزمون" aria-label="تغییر نام آزمون" onclick="var f=document.getElementById('examRenameForm_<?= (int)$ex['id'] ?>');var t=document.getElementById('examTitleDisplay_<?= (int)$ex['id'] ?>');var open=f.style.display==='flex';f.style.display=open?'none':'flex';t.style.display=open?'block':'none';if(!open){var inp=f.querySelector('input[name=title]');if(inp){inp.focus();inp.select();}}"><?= auth_icon('pencil', 14) ?></button>
                          <?php if ($isAdmin): ?>
                            <form method="post" style="display:inline;">
                              <?= auth_csrf_field() ?>
                              <input type="hidden" name="action" value="admin_toggle_public">
                              <input type="hidden" name="exam_id" value="<?= (int)$ex['id'] ?>">
                              <input type="hidden" name="return_tab" value="dashboard">
                              <input type="hidden" name="return_query" value="<?= auth_e($currentReturnQuery) ?>">
                              <input type="hidden" name="is_public" value="<?= !empty($ex['is_public']) ? '0' : '1' ?>">
                              <button type="submit" class="act-ic <?= !empty($ex['is_public']) ? 'act-amber' : 'act-emerald' ?>" data-tip="<?= !empty($ex['is_public']) ? 'خصوصی کردن آزمون' : 'انتشار در بانک عمومی' ?>" aria-label="<?= !empty($ex['is_public']) ? 'خصوصی کردن آزمون' : 'انتشار در بانک عمومی' ?>"><?= auth_icon(!empty($ex['is_public']) ? 'lock' : 'globe', 14) ?></button>
                            </form>
                          <?php endif; ?>
                          <form method="post" data-confirm-title="حذف آزمون «<?= auth_e(auth_format_persian_title_digits($ex['title'])) ?>»؟" data-confirm-desc="تمام سوالات، تصاویر و تنظیمات ثبت‌شده در این آزمون به‌طور کامل حذف خواهند شد و این عملیات قابل بازگشت نیست." data-confirm-btn="حذف آزمون" style="display:inline;">
                            <?= auth_csrf_field() ?>
                            <input type="hidden" name="action" value="delete_my_exam">
                            <input type="hidden" name="exam_id" value="<?= (int)$ex['id'] ?>">
                            <input type="hidden" name="return_query" value="<?= auth_e($currentReturnQuery) ?>">
                            <button type="submit" class="act-ic act-rose" data-tip="حذف آزمون" aria-label="حذف آزمون"><?= auth_icon('trash', 14) ?></button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  <?php endforeach; ?>
                </tbody>
              </table>
            </div>
            <?= auth_render_pagination($myExamsPg, 'panel.php', 'آزمون') ?>
          <?php endif; ?>
        </section>

      <?php elseif ($tab === 'public'): ?>
        <section class="box">
          <div class="box-hdr" style="flex-direction:column;align-items:stretch;gap:12px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
              <div>
                <h3>بانک سوالات عمومی سامانه (<?= jalali_digits_fa((string)$publicExamsPg['total_items']) ?> آزمون<?= ($publicSearchQ !== '' || $publicGradeFilter !== '' || $publicTermFilter !== '' || $publicTrackFilter !== '' || $publicTeacherFilter > 0 || ($isAdmin && $publicVisFilter !== 'all')) ? (' از ' . jalali_digits_fa((string)$publicTotalAvailableCount)) : ' آماده' ?>)</h3>
                <p><?= $isAdmin ? 'تمام آزمون‌های بانک و آزمون‌های سایر دبیران در این جدول قابل مشاهده، خروجی PDF/DOCX و انتشار گروهی است.' : 'بانک آزمون‌ها و سوالات سایر دبیران و سایت طراح سوال با قابلیت مشاهده، خروجی PDF/Word و کپی در آزمون‌های شخصی.' ?></p>
              </div>
            </div>
            <form method="get" class="qb-filter-bar" id="publicBankFilterForm">
              <input type="hidden" name="tab" value="public">
              <input type="hidden" name="filter_teacher" id="qbTeacherInput" value="<?= $publicTeacherFilter > 0 ? (int)$publicTeacherFilter : '' ?>">
              <input class="qb-ctrl qb-search-inp" type="text" name="q" value="<?= auth_e($publicSearchQ) ?>" placeholder="جستجو در نام آزمون، درس، طراح...">
              <div class="qb-teacher-dd" id="qbTeacherDd">
                <button type="button" class="qb-teacher-trigger" id="qbTeacherTrigger" aria-expanded="false" title="انتخاب و جستجوی معلم">
                  <span><?= auth_e($publicTeacherSelectedLabel) ?></span>
                  <span style="opacity:.6;font-size:10px;">▾</span>
                </button>
                <div class="qb-teacher-menu" id="qbTeacherMenu">
                  <input type="text" class="qb-teacher-search" id="qbTeacherSearch" placeholder="جستجوی نام معلم..." autocomplete="off">
                  <div class="qb-teacher-list" id="qbTeacherList">
                    <button type="button" class="qb-teacher-opt <?= $publicTeacherFilter === 0 ? 'active' : '' ?>" data-tid="" data-search="همه معلم ها">
                      <span>همه معلم‌ها</span>
                    </button>
                    <?php foreach ($publicBankTeachers as $btRow):
                      $btId = (int)$btRow['id'];
                      $btIsAdm = (($btRow['role'] ?? '') === 'super_admin');
                      $btName = $btIsAdm ? 'سایت طراح سوال' : (trim(((string)($btRow['first_name'] ?? '')) . ' ' . ((string)($btRow['last_name'] ?? ''))) ?: (string)($btRow['username'] ?? 'دبیر'));
                      $btCnt = jalali_digits_fa((string)$btRow['exam_cnt']);
                      $btSearch = mb_strtolower($btName . ' ' . (string)($btRow['username'] ?? ''), 'UTF-8');
                    ?>
                      <button type="button" class="qb-teacher-opt <?= $publicTeacherFilter === $btId ? 'active' : '' ?>" data-tid="<?= $btId ?>" data-search="<?= auth_e($btSearch) ?>">
                        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><?= auth_e($btName) ?></span>
                        <span style="font-size:10.5px;opacity:.65;flex-shrink:0;"><?= $btCnt ?></span>
                      </button>
                    <?php endforeach; ?>
                  </div>
                </div>
              </div>
              <select class="qb-ctrl" name="exam_grade" onchange="this.form.submit();" style="max-width:130px;">
                <option value="">همه مقاطع</option>
                <?php foreach (tarrah_exam_grade_options() as $gOpt): ?>
                  <option value="<?= auth_e($gOpt) ?>" <?= $publicGradeFilter === $gOpt ? 'selected' : '' ?>>پایه <?= auth_e($gOpt) ?></option>
                <?php endforeach; ?>
              </select>
              <select class="qb-ctrl" name="exam_term" onchange="this.form.submit();" style="max-width:135px;">
                <option value="">نوع آزمون</option>
                <?php foreach (tarrah_exam_term_options() as $tOpt): ?>
                  <option value="<?= auth_e($tOpt) ?>" <?= $publicTermFilter === $tOpt ? 'selected' : '' ?>><?= auth_e($tOpt) ?></option>
                <?php endforeach; ?>
              </select>
              <select class="qb-ctrl" name="exam_track" onchange="this.form.submit();" style="max-width:145px;">
                <option value="">دوره و رشته</option>
                <?php foreach (tarrah_exam_track_options() as $trOpt): ?>
                  <option value="<?= auth_e($trOpt) ?>" <?= $publicTrackFilter === $trOpt ? 'selected' : '' ?>><?= auth_e($trOpt) ?></option>
                <?php endforeach; ?>
              </select>
              <?php if ($isAdmin): ?>
                <select class="qb-ctrl" name="vis" onchange="this.form.submit();" style="max-width:140px;">
                  <option value="all" <?= $publicVisFilter === 'all' ? 'selected' : '' ?>>همه وضعیت‌ها</option>
                  <option value="others" <?= $publicVisFilter === 'others' ? 'selected' : '' ?>>فقط دیگران</option>
                  <option value="public" <?= $publicVisFilter === 'public' ? 'selected' : '' ?>>فقط عمومی</option>
                  <option value="private" <?= $publicVisFilter === 'private' ? 'selected' : '' ?>>فقط خصوصی</option>
                </select>
              <?php endif; ?>
              <select class="qb-ctrl" name="sort_by" onchange="this.form.submit();" style="max-width:148px;">
                <option value="newest" <?= $publicSort === 'newest' ? 'selected' : '' ?>>مرتب‌سازی: جدیدترین</option>
                <option value="teacher_name" <?= $publicSort === 'teacher_name' ? 'selected' : '' ?>>مرتب‌سازی: نام معلم</option>
                <option value="most_used" <?= $publicSort === 'most_used' ? 'selected' : '' ?>>مرتب‌سازی: پراستفاده</option>
                <option value="most_questions" <?= $publicSort === 'most_questions' ? 'selected' : '' ?>>مرتب‌سازی: بیشترین سوال</option>
              </select>
              <button class="btn btn-pri qb-btn" type="submit"><?= auth_icon('search', 13) ?><span>جستجو</span></button>
              <?php if ($publicSearchQ !== '' || $publicGradeFilter !== '' || $publicTermFilter !== '' || $publicTrackFilter !== '' || $publicTeacherFilter > 0 || ($isAdmin && $publicVisFilter !== 'all')): ?>
                <a href="panel.php?tab=public" class="btn qb-btn">پاک</a>
              <?php endif; ?>
            </form>
          </div>
          <?php if ($publicExamsPg['total_items'] === 0): ?>
            <div style="padding:28px;text-align:center;border:1px dashed var(--ui-border-strong);border-radius:12px;color:var(--ui-text-muted);font-size:13px;">
              آزمونی مطابق فیلترهای انتخاب‌شده در بانک سوالات عمومی یافت نشد.
              <div style="margin-top:10px;"><a href="panel.php?tab=public" class="btn">نمایش همه آزمون‌ها</a></div>
            </div>
          <?php else: ?>
            <?php if ($isAdmin): ?>
              <div class="bulk-bar" id="bulkBar_public" data-bulk-scope="public">
                <div class="bulk-bar-info"><span id="bulkCount_public">۰</span> آزمون از جدول انتخاب شده است</div>
                <div class="bulk-bar-actions">
                  <button type="button" class="btn btn-xs btn-pri" onclick="tarrahSubmitBulk('public', 'admin_bulk_exam_action', 'make_public')">عمومی کردن انتخاب‌شده‌ها</button>
                  <button type="button" class="btn btn-xs" onclick="tarrahSubmitBulk('public', 'admin_bulk_exam_action', 'make_private')">خصوصی کردن</button>
                  <button type="button" class="btn btn-xs btn-danger" onclick="tarrahSubmitBulk('public', 'admin_bulk_exam_action', 'delete', true)">حذف انتخاب‌شده‌ها</button>
                  <button type="button" class="btn btn-xs" onclick="tarrahClearBulk('public')">لغو انتخاب</button>
                </div>
                <form method="post" id="bulkForm_public" style="display:none;">
                  <?= auth_csrf_field() ?>
                  <input type="hidden" name="action" value="admin_bulk_exam_action" id="bulkActionInput_public">
                  <input type="hidden" name="bulk_op" value="" id="bulkOpInput_public">
                  <input type="hidden" name="return_tab" value="public">
                  <input type="hidden" name="return_query" value="<?= auth_e($currentReturnQuery) ?>">
                  <div id="bulkIdsWrap_public"></div>
                </form>
              </div>
            <?php endif; ?>

            <div class="tbl-wrap">
              <table class="tbl exam-list-tbl" data-bulk-table="public">
                <thead>
                  <tr>
                    <?php if ($isAdmin): ?>
                      <th style="width:36px;text-align:center;"><input type="checkbox" class="ex-chk" data-bulk-all="public" aria-label="انتخاب همه آزمون‌های صفحه"></th>
                    <?php endif; ?>
                    <th style="width:42px;text-align:center;">#</th>
                    <th>عنوان آزمون و مشخصات</th>
                    <th>منتشرکننده</th>
                    <th style="width:92px;text-align:center;">سوال / استفاده</th>
                    <?php if ($isAdmin): ?><th style="width:110px;">وضعیت</th><?php endif; ?>
                    <th>خروجی و عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  <?php foreach ($publicExamsPg['items'] as $idx => $ex): ?>
                    <?php
                      $rowNum = $publicExamsPg['start_index'] + $idx;
                      $exIsPub = !empty($ex['is_public']);
                      $exIsSiteAdmin = (($ex['owner_role'] ?? 'teacher') === 'super_admin');
                      $pubDisplayName = $exIsSiteAdmin ? 'سایت طراح سوال' : (string)($ex['owner_display_name'] ?? '—');
                      $pubG = tarrah_normalize_exam_grade($ex['exam_grade'] ?? ($ex['grade_level'] ?? ''));
                      $pubT = tarrah_normalize_exam_term($ex['exam_term'] ?? '');
                      $pubTr = tarrah_normalize_exam_track($ex['exam_track'] ?? ($ex['field_of_study'] ?? ''));
                    ?>
                    <tr class="<?= (!$exIsPub && $isAdmin) ? 'is-private-warn' : '' ?>">
                      <?php if ($isAdmin): ?>
                        <td style="text-align:center;"><input type="checkbox" class="ex-chk" data-bulk-item="public" value="<?= (int)$ex['id'] ?>" aria-label="انتخاب آزمون"></td>
                      <?php endif; ?>
                      <td style="text-align:center;color:var(--ui-text-muted);font-weight:700;"><?= jalali_digits_fa((string)$rowNum) ?></td>
                      <td>
                        <div class="ex-title-main"><?= auth_e(auth_format_persian_title_digits($ex['title'])) ?></div>
                        <div class="ex-sub-tags">
                          <span><?= auth_e($ex['course_name'] ?: 'عمومی') ?></span>
                          <?php if ($pubG !== ''): ?><span class="ex-tag">پایه <?= auth_e($pubG) ?></span><?php endif; ?>
                          <?php if ($pubT !== ''): ?><span class="ex-tag"><?= auth_e($pubT) ?></span><?php endif; ?>
                          <?php if ($pubTr !== ''): ?><span class="ex-tag"><?= auth_e($pubTr) ?></span><?php endif; ?>
                        </div>
                      </td>
                      <td>
                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                          <span><?= auth_e($pubDisplayName) ?></span>
                          <?php if ($exIsSiteAdmin): ?>
                            <span class="plan-badge plan-badge-admin">سایت طراح سوال</span>
                          <?php else: ?>
                            <?= auth_teacher_plan_badge((string)($ex['owner_plan'] ?? 'free'), (string)($ex['owner_role'] ?? 'teacher')) ?>
                          <?php endif; ?>
                        </div>
                      </td>
                      <td style="text-align:center;">
                        <div><b><?= jalali_digits_fa((string)($ex['q_count'] ?? 0)) ?></b> سوال</div>
                        <div style="font-size:11px;color:var(--ui-text-muted);"><?= jalali_digits_fa((string)($ex['usage_count'] ?? 0)) ?> استفاده</div>
                      </td>
                      <?php if ($isAdmin): ?>
                        <td><span class="status-txt <?= $exIsPub ? 'pub' : '' ?>"<?= !$exIsPub ? ' style="color:#b45309;"' : '' ?>><?= $exIsPub ? 'عمومی (فعال)' : 'غیرفعال (خصوصی)' ?></span></td>
                      <?php endif; ?>
                      <td>
                        <div class="row-actions">
                          <?php if ($isAdmin || (int)($ex['owner_user_id'] ?? 0) === $uidInt): ?>
                            <a href="panel.php?tab=builder&exam_id=<?= (int)$ex['id'] ?>" class="act-ic act-pri" data-tip="استفاده و ویرایش آزمون" aria-label="استفاده و ویرایش آزمون"><?= auth_icon('pen-line', 15) ?></a>
                          <?php else: ?>
                            <a href="panel.php?tab=builder&subtab=bank&bank_exam_id=<?= (int)$ex['id'] ?>" class="act-ic act-pri" data-tip="استفاده در بانک سوالات" aria-label="استفاده در بانک سوالات"><?= auth_icon('book-open', 15) ?></a>
                          <?php endif; ?>
                          <form method="post" style="display:inline;">
                            <?= auth_csrf_field() ?>
                            <input type="hidden" name="action" value="clone_exam">
                            <input type="hidden" name="exam_id" value="<?= (int)$ex['id'] ?>">
                            <button type="submit" class="act-ic" data-tip="کپی در آزمون‌های من" aria-label="کپی در آزمون‌های من"><?= auth_icon('copy', 14) ?></button>
                          </form>
                          <a href="export_word.php?exam_id=<?= (int)$ex['id'] ?>" class="act-ic act-sky" data-tip="دانلود خروجی Word (.docx)" aria-label="دانلود خروجی Word"><?= auth_icon('file-word', 16) ?></a>
                          <button type="button" class="act-ic act-rose" data-tip="دانلود خروجی PDF" aria-label="دانلود خروجی PDF" onclick="tarrahPanelDownloadPdf(<?= (int)$ex['id'] ?>, this)"><?= auth_icon('file-pdf', 16) ?></button>
                          <?php if ($isAdmin): ?>
                            <form method="post" style="display:inline;">
                              <?= auth_csrf_field() ?>
                              <input type="hidden" name="action" value="admin_toggle_public">
                              <input type="hidden" name="exam_id" value="<?= (int)$ex['id'] ?>">
                              <input type="hidden" name="return_tab" value="public">
                              <input type="hidden" name="return_query" value="<?= auth_e($currentReturnQuery) ?>">
                              <input type="hidden" name="is_public" value="<?= $exIsPub ? '0' : '1' ?>">
                              <button type="submit" class="act-ic <?= $exIsPub ? 'act-amber' : 'act-emerald' ?>" data-tip="<?= $exIsPub ? 'خصوصی کردن آزمون' : 'عمومی کردن آزمون' ?>" aria-label="<?= $exIsPub ? 'خصوصی کردن آزمون' : 'عمومی کردن آزمون' ?>"><?= auth_icon($exIsPub ? 'lock' : 'globe', 14) ?></button>
                            </form>
                            <form method="post" data-confirm-title="حذف بانک سوال «<?= auth_e(auth_format_persian_title_digits($ex['title'])) ?>»؟" data-confirm-desc="این بانک سوال عمومی به همراه تمام سوالات آن برای همه کاربران حذف خواهد شد و این عملیات قابل بازگشت نیست." data-confirm-btn="حذف بانک سوال" style="display:inline;">
                              <?= auth_csrf_field() ?>
                              <input type="hidden" name="action" value="admin_delete_exam">
                              <input type="hidden" name="exam_id" value="<?= (int)$ex['id'] ?>">
                              <input type="hidden" name="return_tab" value="public">
                              <input type="hidden" name="return_query" value="<?= auth_e($currentReturnQuery) ?>">
                              <button type="submit" class="act-ic act-rose" data-tip="حذف بانک سوال" aria-label="حذف بانک سوال"><?= auth_icon('trash', 14) ?></button>
                            </form>
                          <?php endif; ?>
                        </div>
                      </td>
                    </tr>
                  <?php endforeach; ?>
                </tbody>
              </table>
            </div>
            <?= auth_render_pagination($publicExamsPg, 'panel.php', 'آزمون') ?>
          <?php endif; ?>
        </section>

      <?php elseif ($tab === 'colleagues'): ?>
        <section class="box">
          <div class="box-hdr">
            <div>
              <h3>اعطای دسترسی به همکار با کد ملی</h3>
              <p>کد ملی ۱۰ رقمی همکار را وارد کنید تا به تمام آزمون‌های شما یا فقط یک آزمون مشخص دسترسی داشته باشد.</p>
            </div>
            <?php if (empty($user['national_code'])): ?>
              <a href="panel.php?tab=profile" class="btn btn-soft"><?= auth_icon('alert-triangle', 14) ?><span>ثبت کد ملی در پروفایل</span></a>
            <?php else: ?>
              <span class="exam-meta">کد ملی شما: <strong style="color:var(--ui-text);" dir="ltr"><?= jalali_digits_fa((string)$user['national_code']) ?></strong></span>
            <?php endif; ?>
          </div>
          <form method="post" class="form-row">
            <?= auth_csrf_field() ?>
            <input type="hidden" name="action" value="add_colleague_share">
            <div>
              <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:5px;color:var(--ui-text-muted);">کد ملی ۱۰ رقمی همکار</label>
              <input class="inp" type="text" name="target_national_code" dir="ltr" inputmode="numeric" placeholder="0012345678" required>
            </div>
            <div>
              <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:5px;color:var(--ui-text-muted);">محدوده دسترسی</label>
              <select class="inp" name="scope" id="shareScopeSelect" onchange="document.getElementById('shareExamWrap').style.display=(this.value==='exam'?'block':'none');">
                <option value="all">دسترسی به تمام آزمون‌ها و سوالات من</option>
                <option value="exam">فقط یک آزمون مشخص</option>
              </select>
            </div>
            <div id="shareExamWrap" style="display:none;">
              <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:5px;color:var(--ui-text-muted);">انتخاب آزمون</label>
              <select class="inp" name="exam_id">
                <?php foreach ($myExamsForSelect as $mx): ?>
                  <option value="<?= (int)$mx['id'] ?>"><?= auth_e($mx['title']) ?></option>
                <?php endforeach; ?>
              </select>
            </div>
            <div style="flex:0 0 auto;"><button type="submit" class="btn btn-pri" style="padding:9px 16px;"><?= auth_icon('plus', 14) ?><span>ثبت دسترسی همکار</span></button></div>
          </form>
        </section>

        <section class="box">
          <div class="box-hdr"><h3>دسترسی‌هایی که به همکاران داده‌اید (<?= jalali_digits_fa((string)count($outgoingShares)) ?>)</h3></div>
          <?php if (count($outgoingShares) === 0): ?>
            <p style="font-size:13px;color:var(--ui-text-muted);margin:0;">هنوز آزمونی را با همکار دیگری به اشتراک نگذاشته‌اید.</p>
          <?php else: ?>
            <?php $outSharesPg = auth_paginate_array($outgoingShares, 'p_out', 'pp_out', 10); ?>
            <div class="tbl-wrap"><table class="tbl">
              <thead><tr><th>کد ملی همکار</th><th>نام همکار</th><th>محدوده دسترسی</th><th>عملیات</th></tr></thead>
              <tbody>
                <?php foreach ($outSharesPg['items'] as $sh): ?>
                  <tr>
                    <td dir="ltr" style="text-align:right;font-weight:600;"><?= auth_e($sh['target_national_code']) ?></td>
                    <td><?= auth_e(trim(($sh['target_fn'] ?? '') . ' ' . ($sh['target_ln'] ?? '')) ?: ($sh['target_un'] ?: 'هنوز ثبت‌نام نکرده')) ?></td>
                    <td><?= ($sh['scope'] === 'exam') ? ('آزمون: ' . auth_e($sh['exam_title'] ?: '—')) : 'تمام آزمون‌های من' ?></td>
                    <td>
                      <form method="post" data-confirm-title="لغو دسترسی همکار؟" data-confirm-desc="پس از لغو دسترسی، این همکار دیگر نمی‌تواند آزمون‌های اشتراکی شما را مشاهده یا استفاده کند." data-confirm-btn="لغو دسترسی" style="display:inline;">
                        <?= auth_csrf_field() ?>
                        <input type="hidden" name="action" value="revoke_share">
                        <input type="hidden" name="share_id" value="<?= (int)$sh['id'] ?>">
                        <button type="submit" class="btn btn-danger"><?= auth_icon('trash', 13) ?><span>لغو</span></button>
                      </form>
                    </td>
                  </tr>
                <?php endforeach; ?>
              </tbody>
            </table></div>
            <?= auth_render_pagination($outSharesPg, 'panel.php', 'همکار') ?>
          <?php endif; ?>
        </section>

        <section class="box">
          <div class="box-hdr"><h3>آزمون‌های اشتراک‌گذاشته‌شده با شما (<?= jalali_digits_fa((string)count($sharedExams)) ?>)</h3></div>
          <?php if (count($sharedExams) === 0): ?>
            <p style="font-size:13px;color:var(--ui-text-muted);margin:0;">همکاری هنوز آزمونی را با کد ملی شما به اشتراک نگذاشته است.</p>
          <?php else: ?>
            <?php $sharedExamsPg = auth_paginate_array($sharedExams, 'p_sh', 'pp_sh', 10); ?>
            <div class="cards-grid">
              <?php foreach ($sharedExamsPg['items'] as $sx): ?>
                <div class="exam-card">
                  <div>
                    <div class="exam-title"><?= auth_e($sx['title']) ?></div>
                    <div class="exam-meta" style="margin-top:5px;">
                      <span>اشتراک از: <?= auth_e($sx['owner_display_name']) ?></span>
                      <span class="dot">·</span>
                      <span><?= jalali_digits_fa((string)($sx['q_count'] ?? 0)) ?> سوال</span>
                    </div>
                  </div>
                  <div class="exam-actions">
                    <a href="panel.php?tab=builder&subtab=bank&bank_exam_id=<?= (int)$sx['id'] ?>" class="btn btn-pri"><?= auth_icon('book-open', 14) ?><span>استفاده در بانک سوالات</span></a>
                    <form method="post" style="display:inline;">
                      <?= auth_csrf_field() ?>
                      <input type="hidden" name="action" value="clone_exam">
                      <input type="hidden" name="exam_id" value="<?= (int)$sx['id'] ?>">
                      <button type="submit" class="btn"><?= auth_icon('copy', 14) ?><span>کپی در آزمون‌های من</span></button>
                    </form>
                  </div>
                </div>
              <?php endforeach; ?>
            </div>
            <?= auth_render_pagination($sharedExamsPg, 'panel.php', 'آزمون') ?>
          <?php endif; ?>
        </section>

      <?php elseif ($tab === 'media'): ?>
        <section class="box">
          <div class="box-hdr">
            <div>
              <h3>فایل‌ها و مدیریت فضای ذخیره‌سازی</h3>
              <p><?= $storage['is_unlimited'] ? ('فضای ذخیره‌سازی مدیر کل نامحدود است (مصرف فعلی: ' . auth_format_bytes_fa($storage['used_bytes']) . ')') : ('شما ' . auth_format_bytes_fa($storage['used_bytes']) . ' از ' . auth_format_bytes_fa($storage['quota_bytes']) . ' فضای خود را استفاده کرده‌اید.') ?></p>
            </div>
            <span class="status-txt"><?= $storage['is_unlimited'] ? 'فضای مدیر کل: نامحدود' : (auth_format_bytes_fa($storage['used_bytes']) . ' از ' . auth_format_bytes_fa($storage['quota_bytes'])) ?></span>
          </div>
          <?php if (!$storage['is_unlimited']): ?>
            <div class="meter-track"><div class="meter-fill" style="width:<?= (int)$storage['percent'] ?>%;"></div></div>
            <div class="exam-meta">
              <span>فایل‌های آپلودی: <strong style="color:var(--ui-text);"><?= auth_format_bytes_fa($storage['uploads_bytes']) ?></strong></span>
              <span class="dot">·</span>
              <span>تصاویر داخل آزمون‌ها و سوالات: <strong style="color:var(--ui-text);"><?= auth_format_bytes_fa($storage['inline_bytes']) ?></strong></span>
              <span class="dot">·</span>
              <span>درصد مصرف: <strong style="color:var(--ui-text);"><?= jalali_digits_fa((string)$storage['percent']) ?>٪</strong></span>
            </div>
          <?php endif; ?>
          <form method="post" enctype="multipart/form-data" class="form-row" style="margin-top:16px;padding-top:16px;border-top:1px solid var(--ui-border);">
            <?= auth_csrf_field() ?>
            <input type="hidden" name="action" value="upload_media">
            <div>
              <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:5px;color:var(--ui-text-muted);">انتخاب تصویر (PNG, JPG, WebP, GIF) یا PDF (حداکثر ۱۰ مگابایت)</label>
              <input class="inp" type="file" name="media_file" accept="image/png,image/jpeg,image/webp,image/gif,application/pdf" required>
            </div>
            <div style="flex:0 0 auto;"><button type="submit" class="btn btn-pri" style="padding:9px 16px;"><?= auth_icon('upload', 14) ?><span>آپلود فایل جدید</span></button></div>
          </form>
        </section>

        <?php if ($isAdmin && count($mediaTeachers) > 0): ?>
          <section class="box">
            <div class="box-hdr" style="margin-bottom:10px;">
              <div>
                <h3>فیلتر تصاویر کل سامانه بر اساس معلم</h3>
                <p>به عنوان مدیر کل می‌توانید همه تصاویر و فایل‌های آپلودی معلمان را مشاهده، فیلتر و مدیریت کنید (۱۰ تصویر در هر صفحه).</p>
              </div>
              <form method="get" action="panel.php" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <input type="hidden" name="tab" value="media">
                <select name="filter_user" class="inp" data-searchable="1" style="min-width:220px;" onchange="this.form.submit();">
                  <option value="0">همه معلمان</option>
                  <?php foreach ($mediaTeachers as $mt): ?>
                    <?php $mtName = auth_user_full_name($mt); ?>
                    <option value="<?= (int)$mt['id'] ?>" <?= $mediaTeacherFilter === (int)$mt['id'] ? 'selected' : '' ?>><?= auth_e($mtName) ?></option>
                  <?php endforeach; ?>
                </select>
                <?php if ($mediaTeacherFilter > 0): ?>
                  <a href="panel.php?tab=media" class="btn">نمایش همه</a>
                <?php endif; ?>
              </form>
            </div>
          </section>
        <?php endif; ?>

        <?php
          $usageBaseQs = 'panel.php?tab=media' . ($mediaTeacherFilter > 0 ? '&filter_user=' . (int)$mediaTeacherFilter : '');
        ?>
        <section class="box" style="padding:14px 18px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div style="font-size:12.5px;font-weight:800;color:var(--ui-text);">فیلتر بر اساس تعداد استفاده:</div>
            <div class="usage-seg" id="mediaUsageFilterBar">
              <a href="<?= auth_e($usageBaseQs . '&usage=all') ?>" class="<?= $mediaUsageFilter === 'all' ? 'active' : '' ?>" data-ll-nav="1">همه (<?= jalali_digits_fa((string)(count($examImagesFlat) + count($mediaFiles))) ?>)</a>
              <a href="<?= auth_e($usageBaseQs . '&usage=unused') ?>" class="<?= $mediaUsageFilter === 'unused' ? 'active' : '' ?>" data-ll-nav="1">بدون استفاده · ۰ (<?= jalali_digits_fa((string)$unusedMediaCount) ?>)</a>
              <a href="<?= auth_e($usageBaseQs . '&usage=used') ?>" class="<?= $mediaUsageFilter === 'used' ? 'active' : '' ?>" data-ll-nav="1">استفاده‌شده (<?= jalali_digits_fa((string)(count($examImagesFlat) + $usedMediaCount)) ?>)</a>
            </div>
          </div>
        </section>

        <?php if ($mediaUsageFilter !== 'unused'): ?>
        <section class="box">
          <div class="box-hdr">
            <div>
              <h3><?= $isAdmin ? 'تصاویر استفاده‌شده در آزمون‌ها و سوالات (کل سامانه)' : 'تصاویر استفاده‌شده در آزمون‌ها و سوالات' ?> (<?= jalali_digits_fa((string)count($filteredExamImages)) ?> تصویر)</h3>
              <p>روی هر کارت نگه دارید تا با جلوه هولوگرافیک بزرگ‌تر شود؛ با حذف هر تصویر فضای آن بلافاصله آزاد می‌شود.</p>
            </div>
            <span class="status-txt">مجموع: <?= auth_format_bytes_fa($scopedMediaInlineBytes) ?></span>
          </div>
          <?php if (count($filteredExamImages) === 0): ?>
            <p style="font-size:13px;color:var(--ui-text-muted);margin:0;">هنوز تصویری داخل سوالات یا سربرگ آزمون‌های این بخش ثبت نشده است.</p>
          <?php else: ?>
            <?php $examImgPg = auth_paginate_array($filteredExamImages, 'p_eximg', 'pp_eximg', 10); ?>
            <div class="holo-grid">
              <?php foreach ($examImgPg['items'] as $eIdx => $eImg): ?>
                <?php $vCls = ($eIdx % 3 === 1) ? 'v1' : (($eIdx % 3 === 2) ? 'v2' : ''); $uCnt = (int)($eImg['use_count'] ?? 1); ?>
                <article class="holo-card" data-holo-card="1">
                  <div class="holo-card-sheen" aria-hidden="true"></div>
                  <div class="holo-stage <?= $vCls ?>" data-holo-stage="1">
                    <?php if ($isAdmin && !empty($eImg['owner_name'])): ?>
                      <span class="holo-badge-tr" title="<?= auth_e($eImg['owner_name']) ?>"><?= auth_e($eImg['owner_name']) ?></span>
                    <?php endif; ?>
                    <span class="holo-badge-tl holo-badge-dark"><?= auth_format_bytes_fa((int)$eImg['size_bytes']) ?></span>
                    <div class="holo-img-loader" aria-hidden="true"><div class="ll-grid"><span class="ll-cell" style="animation-delay:0ms"></span><span class="ll-cell" style="animation-delay:90ms"></span><span class="ll-cell" style="animation-delay:180ms"></span><span class="ll-cell" style="animation-delay:270ms"></span><span class="ll-cell" style="animation-delay:360ms"></span><span class="ll-cell" style="animation-delay:270ms"></span><span class="ll-cell" style="animation-delay:180ms"></span><span class="ll-cell" style="animation-delay:90ms"></span><span class="ll-cell" style="animation-delay:0ms"></span></div></div>
                    <img src="<?= auth_e($eImg['data_url']) ?>" alt="<?= auth_e($eImg['label']) ?>" loading="lazy" decoding="async" fetchpriority="low">
                  </div>
                  <div class="holo-body">
                    <div class="holo-title" title="<?= auth_e($eImg['label'] . ' · ' . $eImg['caption']) ?>"><?= auth_e($eImg['label']) ?> · <?= auth_format_bytes_fa((int)$eImg['size_bytes']) ?></div>
                    <div class="holo-sub" title="<?= auth_e($eImg['exam_title']) ?>"><?= auth_e($eImg['exam_title']) ?> · <?= auth_e($eImg['caption']) ?></div>
                  </div>
                  <div class="holo-foot">
                    <div class="holo-stat">
                      <b><?= jalali_digits_fa((string)$uCnt) ?> بار</b>
                      <small>تعداد استفاده</small>
                    </div>
                    <div class="holo-actions">
                      <a href="panel.php?tab=builder&exam_id=<?= (int)$eImg['exam_id'] ?>" class="holo-pill-btn holo-pill-pri" data-tip="باز کردن آزمون در طراحی سوال"><?= auth_icon('pen-line', 12) ?><span>آزمون</span></a>
                      <form method="post" data-confirm-title="حذف تصویر از آزمون؟" data-confirm-desc="این تصویر از داخل آزمون حذف شده و فضای اشغال‌شده آن بلافاصله آزاد خواهد شد." data-confirm-btn="حذف تصویر" style="margin:0;">
                        <?= auth_csrf_field() ?>
                        <input type="hidden" name="action" value="delete_exam_image">
                        <input type="hidden" name="source" value="<?= auth_e($eImg['source']) ?>">
                        <input type="hidden" name="exam_id" value="<?= (int)$eImg['exam_id'] ?>">
                        <input type="hidden" name="question_id" value="<?= (int)$eImg['question_id'] ?>">
                        <input type="hidden" name="image_index" value="<?= (int)$eImg['image_index'] ?>">
                        <input type="hidden" name="image_id" value="<?= auth_e($eImg['image_id']) ?>">
                        <?php if ($mediaTeacherFilter > 0): ?>
                          <input type="hidden" name="return_filter_user" value="<?= (int)$mediaTeacherFilter ?>">
                        <?php endif; ?>
                        <button type="submit" class="holo-pill-btn holo-pill-del" title="حذف تصویر از آزمون"><?= auth_icon('trash', 12) ?><span>حذف</span></button>
                      </form>
                    </div>
                  </div>
                </article>
              <?php endforeach; ?>
            </div>
            <?= auth_render_pagination($examImgPg, 'panel.php', 'تصویر') ?>
          <?php endif; ?>
        </section>
        <?php endif; ?>

        <section class="box">
          <div class="box-hdr">
            <div>
              <h3><?= $isAdmin ? 'فایل‌های آپلودشده در گالری (کل سامانه)' : 'فایل‌های آپلودشده در گالری' ?> (<?= jalali_digits_fa((string)count($filteredMediaFiles)) ?>)</h3>
              <p>فایل‌هایی که صفر بار استفاده شده‌اند با برچسب کهربایی مشخص می‌شوند تا با یک کلیک آن‌ها را پیدا و حذف کنید.</p>
            </div>
          </div>
          <?php if (count($filteredMediaFiles) === 0): ?>
            <p style="font-size:13px;color:var(--ui-text-muted);margin:0;"><?= $mediaUsageFilter === 'unused' ? 'همه فایل‌های گالری در آزمون‌ها استفاده شده‌اند.' : 'فایلی در این بخش یافت نشد.' ?></p>
          <?php else: ?>
            <?php $mediaFilesPg = auth_paginate_array($filteredMediaFiles, 'p_med', 'pp_med', 10); ?>
            <div class="holo-grid">
              <?php foreach ($mediaFilesPg['items'] as $mIdx => $mf): ?>
                <?php
                  $mfOwnerName = $isAdmin ? auth_user_full_name($mf) : '';
                  $mUc = (int)($mf['use_count'] ?? 0);
                  $mvCls = (($mIdx + 1) % 3 === 1) ? 'v1' : ((($mIdx + 1) % 3 === 2) ? 'v2' : '');
                ?>
                <article class="holo-card" data-holo-card="1">
                  <div class="holo-card-sheen" aria-hidden="true"></div>
                  <div class="holo-stage <?= $mvCls ?>" data-holo-stage="1">
                    <?php if ($isAdmin && $mfOwnerName !== ''): ?>
                      <span class="holo-badge-tr" title="<?= auth_e($mfOwnerName) ?>"><?= auth_e($mfOwnerName) ?></span>
                    <?php endif; ?>
                    <span class="holo-badge-tl <?= $mUc === 0 ? 'holo-badge-zero' : 'holo-badge-ok' ?>"><?= $mUc === 0 ? '۰ استفاده' : (jalali_digits_fa((string)$mUc) . ' استفاده') ?></span>
                    <?php if (strpos((string)$mf['mime_type'], 'image/') === 0): ?>
                      <div class="holo-img-loader" aria-hidden="true"><div class="ll-grid"><span class="ll-cell" style="animation-delay:0ms"></span><span class="ll-cell" style="animation-delay:90ms"></span><span class="ll-cell" style="animation-delay:180ms"></span><span class="ll-cell" style="animation-delay:270ms"></span><span class="ll-cell" style="animation-delay:360ms"></span><span class="ll-cell" style="animation-delay:270ms"></span><span class="ll-cell" style="animation-delay:180ms"></span><span class="ll-cell" style="animation-delay:90ms"></span><span class="ll-cell" style="animation-delay:0ms"></span></div></div>
                      <img src="media.php?id=<?= (int)$mf['id'] ?>&thumb=1" alt="<?= auth_e($mf['original_name']) ?>" loading="lazy" decoding="async" fetchpriority="low">
                    <?php else: ?>
                      <div style="display:flex;flex-direction:column;align-items:center;gap:6px;color:var(--ui-text-muted);"><?= auth_icon('file-text', 38) ?><span style="font-size:11.5px;font-weight:700;">فایل PDF</span></div>
                    <?php endif; ?>
                  </div>
                  <div class="holo-body">
                    <div class="holo-title" title="<?= auth_e($mf['original_name']) ?>"><?= auth_e($mf['original_name']) ?></div>
                    <div class="holo-sub"><?= auth_format_bytes_fa((int)$mf['size_bytes']) ?> · <?= auth_e($mf['mime_type']) ?></div>
                  </div>
                  <div class="holo-foot">
                    <div class="holo-stat">
                      <b><?= auth_format_bytes_fa((int)$mf['size_bytes']) ?></b>
                      <small><?= $mUc === 0 ? 'بدون استفاده' : (jalali_digits_fa((string)$mUc) . ' بار استفاده') ?></small>
                    </div>
                    <div class="holo-actions">
                      <a href="media.php?id=<?= (int)$mf['id'] ?>" target="_blank" class="holo-pill-btn holo-pill-pri"><?= auth_icon('eye', 12) ?><span>مشاهده</span></a>
                      <form method="post" data-confirm-title="حذف فایل «<?= auth_e($mf['original_name']) ?>»؟" data-confirm-desc="این فایل به‌صورت کامل از فضای ذخیره‌سازی شما حذف خواهد شد و قابل بازیابی نیست." data-confirm-btn="حذف فایل" style="margin:0;">
                        <?= auth_csrf_field() ?>
                        <input type="hidden" name="action" value="delete_media">
                        <input type="hidden" name="media_id" value="<?= (int)$mf['id'] ?>">
                        <?php if ($mediaTeacherFilter > 0): ?>
                          <input type="hidden" name="return_filter_user" value="<?= (int)$mediaTeacherFilter ?>">
                        <?php endif; ?>
                        <button type="submit" class="holo-pill-btn holo-pill-del" title="حذف"><?= auth_icon('trash', 12) ?><span>حذف</span></button>
                      </form>
                    </div>
                  </div>
                </article>
              <?php endforeach; ?>
            </div>
            <?= auth_render_pagination($mediaFilesPg, 'panel.php', 'فایل') ?>
          <?php endif; ?>
        </section>

        <div class="ll-overlay" id="mediaLlOverlay" role="status" aria-live="polite">
          <div class="ll-row">
            <div class="ll-grid" aria-hidden="true"><span class="ll-cell" style="animation-delay:0ms"></span><span class="ll-cell" style="animation-delay:90ms"></span><span class="ll-cell" style="animation-delay:180ms"></span><span class="ll-cell" style="animation-delay:270ms"></span><span class="ll-cell" style="animation-delay:360ms"></span><span class="ll-cell" style="animation-delay:270ms"></span><span class="ll-cell" style="animation-delay:180ms"></span><span class="ll-cell" style="animation-delay:90ms"></span><span class="ll-cell" style="animation-delay:0ms"></span></div>
            <div style="display:flex;flex-direction:column;gap:2px;">
              <span class="ll-lbl">در حال بارگذاری تصاویر...</span>
              <span class="ll-timer" id="mediaLlTimer">۰.۰ ثانیه</span>
            </div>
          </div>
        </div>

      <?php elseif ($tab === 'plans'): ?>
        <?php
          $curPlan = $isAdmin ? 'vip' : (string)($user['plan'] ?? 'free');
          $curPlanLabel = auth_plan_label($curPlan, $isAdmin);
          $planRank = ['free' => 0, 'pro' => 1, 'vip' => 2];
          $curRank = $planRank[$curPlan] ?? 0;
        ?>
        <section class="box" style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;border-color:var(--ui-primary);">
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="kpi-ic"><?= auth_icon('crown', 20) ?></div>
            <div>
              <div style="font-size:12px;color:var(--ui-text-muted);">وضعیت اشتراک فعلی حساب شما</div>
              <div style="font-size:16px;font-weight:700;color:var(--ui-text);margin-top:2px;">
                پلن <?= auth_e($curPlanLabel) ?>
                <span style="font-size:12px;font-weight:500;color:var(--ui-primary);margin-right:6px;">
                  <?= $isAdmin ? '· دسترسی کامل مدیریت ارشد' : ($curPlan === 'free' ? '· امکان ارتقا به حرفه‌ای یا ویژه' : ($curPlan === 'pro' ? '· امکان ارتقا به پلن ویژه' : '· بالاترین سطح اشتراک فعال است')) ?>
                </span>
              </div>
            </div>
          </div>
        </section>

        <section class="box">
          <div class="box-hdr" style="align-items:center;">
            <div>
              <h3>مقایسه و خرید اشتراک سامانه طراح سوال</h3>
              <p>دوره پرداخت دلخواه خود را از بالا انتخاب کنید تا قیمت‌های جدول و دکمه‌های خرید به‌صورت آنی تغییر کنند.</p>
            </div>
            <div class="plan-cycle-bar" id="planCycleBar">
              <button type="button" class="plan-cycle-btn active" data-cycle="monthly">ماهانه</button>
              <button type="button" class="plan-cycle-btn" data-cycle="6m">۶ ماهه <span class="plan-save-tag">۳۰٪ تخفیف</span></button>
              <button type="button" class="plan-cycle-btn" data-cycle="12m">یک‌ساله <span class="plan-save-tag">۵۰٪ تخفیف</span></button>
            </div>
          </div>
          <div class="tbl-wrap">
            <table class="plan-tbl">
              <thead>
                <tr>
                  <th>مورد</th>
                  <th class="<?= $curPlan === 'free' ? 'col-hl' : '' ?>">
                    <div>رایگان</div>
                    <div style="font-size:11px;color:var(--ui-text-muted);font-weight:500;margin-top:3px;"><?= $curPlan === 'free' ? 'اشتراک فعلی' : 'پایه' ?></div>
                  </th>
                  <th class="<?= $curPlan === 'pro' ? 'col-hl' : '' ?>">
                    <div>حرفه‌ای <?= $curPlan === 'pro' ? '<span style="font-size:10.5px;color:var(--ui-primary);font-weight:600;">(فعلی)</span>' : '' ?></div>
                    <div id="planProHdrPrice" style="font-size:11px;color:var(--ui-primary);font-weight:600;margin-top:3px;">۹۹٬۰۰۰ تومان ماهانه</div>
                  </th>
                  <th class="<?= $curPlan === 'vip' ? 'col-hl' : '' ?>">
                    <div>ویژه <?= $curPlan === 'vip' ? '<span style="font-size:10.5px;color:var(--ui-primary);font-weight:600;">(فعلی)</span>' : '' ?></div>
                    <div id="planVipHdrPrice" style="font-size:11px;color:var(--ui-primary);font-weight:600;margin-top:3px;">۱۴۹٬۰۰۰ تومان ماهانه</div>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr class="row-hl">
                  <td id="planPriceRowLabel">تعرفه (ماهانه)</td>
                  <td class="<?= $curPlan === 'free' ? 'col-hl' : '' ?>">رایگان</td>
                  <td class="<?= $curPlan === 'pro' ? 'col-hl' : '' ?>" id="planProPriceCell"><strong>۹۹٬۰۰۰ تومان</strong><div style="font-size:11px;color:var(--ui-text-muted);font-weight:400;">پرداخت ماهانه</div></td>
                  <td class="<?= $curPlan === 'vip' ? 'col-hl' : '' ?>" id="planVipPriceCell"><strong>۱۴۹٬۰۰۰ تومان</strong><div style="font-size:11px;color:var(--ui-text-muted);font-weight:400;">پرداخت ماهانه</div></td>
                </tr>
                <tr>
                  <td>فضای ذخیره‌سازی</td>
                  <td class="<?= $curPlan === 'free' ? 'col-hl' : '' ?>">۱۰ مگابایت</td>
                  <td class="<?= $curPlan === 'pro' ? 'col-hl' : '' ?>">۵۰ مگابایت</td>
                  <td class="<?= $curPlan === 'vip' ? 'col-hl' : '' ?>">۱۰۰ مگابایت</td>
                </tr>
                <tr>
                  <td>خروجی ماهانه</td>
                  <td class="<?= $curPlan === 'free' ? 'col-hl' : '' ?>">۵ برگه</td>
                  <td class="<?= $curPlan === 'pro' ? 'col-hl' : '' ?>">۵۰ برگه</td>
                  <td class="<?= $curPlan === 'vip' ? 'col-hl' : '' ?>">۱۵۰ برگه</td>
                </tr>
                <tr>
                  <td>قالب سربرگ</td>
                  <td class="<?= $curPlan === 'free' ? 'col-hl' : '' ?>">۲ قالب عادی</td>
                  <td class="<?= $curPlan === 'pro' ? 'col-hl' : '' ?>">۱۰ قالب</td>
                  <td class="<?= $curPlan === 'vip' ? 'col-hl' : '' ?>">۱۰ قالب</td>
                </tr>
                <tr>
                  <td>بانک سؤال</td>
                  <td class="<?= $curPlan === 'free' ? 'col-hl' : '' ?>">۲</td>
                  <td class="<?= $curPlan === 'pro' ? 'col-hl' : '' ?>">۱۰</td>
                  <td class="<?= $curPlan === 'vip' ? 'col-hl' : '' ?>">بدون محدودیت</td>
                </tr>
                <tr>
                  <td>اشتراک‌گذاری سوال</td>
                  <td class="<?= $curPlan === 'free' ? 'col-hl' : '' ?>"><span class="plan-no"><?= auth_icon('x', 14) ?>ندارد</span></td>
                  <td class="<?= $curPlan === 'pro' ? 'col-hl' : '' ?>">۵ همکار</td>
                  <td class="<?= $curPlan === 'vip' ? 'col-hl' : '' ?>">بدون محدودیت</td>
                </tr>
                <tr>
                  <td>خروجی PDF</td>
                  <td class="<?= $curPlan === 'free' ? 'col-hl' : '' ?>">۱ آزمون کامل</td>
                  <td class="<?= $curPlan === 'pro' ? 'col-hl' : '' ?>">۲۰ آزمون</td>
                  <td class="<?= $curPlan === 'vip' ? 'col-hl' : '' ?>">نامحدود</td>
                </tr>
                <tr>
                  <td>خروجی Word</td>
                  <td class="<?= $curPlan === 'free' ? 'col-hl' : '' ?>">فقط صفحه اول آزمون برای تست</td>
                  <td class="<?= $curPlan === 'pro' ? 'col-hl' : '' ?>">۲۰ آزمون</td>
                  <td class="<?= $curPlan === 'vip' ? 'col-hl' : '' ?>">۴۰ آزمون</td>
                </tr>
                <tr>
                  <td>پاسخنامه و پاسخ‌برگ</td>
                  <td class="<?= $curPlan === 'free' ? 'col-hl' : '' ?>"><span class="plan-no"><?= auth_icon('x', 14) ?>ندارد</span></td>
                  <td class="<?= $curPlan === 'pro' ? 'col-hl' : '' ?>"><span class="plan-yes"><?= auth_icon('check', 14) ?>دارد</span></td>
                  <td class="<?= $curPlan === 'vip' ? 'col-hl' : '' ?>"><span class="plan-yes"><?= auth_icon('check', 14) ?>دارد</span></td>
                </tr>
                <tr>
                  <td>Word و PDF</td>
                  <td class="<?= $curPlan === 'free' ? 'col-hl' : '' ?>"><span class="plan-yes"><?= auth_icon('check', 14) ?>دارد</span></td>
                  <td class="<?= $curPlan === 'pro' ? 'col-hl' : '' ?>"><span class="plan-yes"><?= auth_icon('check', 14) ?>دارد</span></td>
                  <td class="<?= $curPlan === 'vip' ? 'col-hl' : '' ?>"><span class="plan-yes"><?= auth_icon('check', 14) ?>دارد</span></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="plan-cards-row">
            <div class="plan-buy-card">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <strong style="font-size:14px;">پلن رایگان</strong>
                  <span style="font-size:12px;font-weight:700;color:var(--ui-text-muted);">۰ تومان</span>
                </div>
                <p style="margin:6px 0 0;font-size:12px;color:var(--ui-text-muted);">۱۰ مگابایت فضا · ۲ قالب سربرگ عادی · مناسب تست اولیه</p>
              </div>
              <div style="text-align:center;padding:8px 12px;border-radius:10px;background:var(--ui-surface-muted);font-size:12px;font-weight:600;color:var(--ui-text-muted);">
                <?= ($curPlan === 'free' && !$isAdmin) ? 'پلن فعلی شما' : 'سطح پایه' ?>
              </div>
            </div>

            <div class="plan-buy-card is-featured">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <strong style="font-size:14px;color:var(--ui-primary);">پلن حرفه‌ای</strong>
                  <strong id="planCardProPrice" style="font-size:13px;">۹۹٬۰۰۰ تومان</strong>
                </div>
                <p id="planCardProMeta" style="margin:6px 0 0;font-size:12px;color:var(--ui-text-muted);">ماهانه · ۹۹٬۰۰۰ تومان ماهانه · ۵۰ مگابایت فضا</p>
              </div>
              <?php if ($curPlan === 'pro'): ?>
                <button type="button" class="btn btn-pri plan-buy-btn" style="width:100%;justify-content:center;padding:9px 14px;" data-plan="pro" data-action-label="تمدید اشتراک حرفه‌ای">تمدید پلن حرفه‌ای</button>
              <?php elseif ($curRank < 1): ?>
                <button type="button" class="btn btn-pri plan-buy-btn" style="width:100%;justify-content:center;padding:9px 14px;" data-plan="pro" data-action-label="خرید و ارتقا به پلن حرفه‌ای">خرید / ارتقا به حرفه‌ای</button>
              <?php else: ?>
                <div style="text-align:center;padding:8px 12px;border-radius:10px;background:var(--ui-surface-muted);font-size:12px;font-weight:600;color:var(--ui-text-muted);">شامل در پلن ویژه</div>
              <?php endif; ?>
            </div>

            <div class="plan-buy-card">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                  <strong style="font-size:14px;">پلن ویژه</strong>
                  <strong id="planCardVipPrice" style="font-size:13px;color:var(--ui-primary);">۱۴۹٬۰۰۰ تومان</strong>
                </div>
                <p id="planCardVipMeta" style="margin:6px 0 0;font-size:12px;color:var(--ui-text-muted);">ماهانه · ۱۴۹٬۰۰۰ تومان ماهانه · ۱۰۰ مگابایت فضا</p>
              </div>
              <?php if ($curPlan === 'vip' && !$isAdmin): ?>
                <button type="button" class="btn btn-pri plan-buy-btn" style="width:100%;justify-content:center;padding:9px 14px;" data-plan="vip" data-action-label="تمدید اشتراک ویژه">تمدید پلن ویژه</button>
              <?php elseif ($isAdmin): ?>
                <div style="text-align:center;padding:8px 12px;border-radius:10px;background:var(--ui-primary-soft);font-size:12px;font-weight:700;color:var(--ui-primary);">فعال (مدیر کل)</div>
              <?php else: ?>
                <button type="button" class="btn btn-pri plan-buy-btn" style="width:100%;justify-content:center;padding:9px 14px;" data-plan="vip" data-action-label="<?= $curPlan === 'pro' ? 'ارتقا به پلن ویژه' : 'خرید پلن ویژه' ?>"><?= $curPlan === 'pro' ? 'ارتقا به پلن ویژه' : 'خرید پلن ویژه' ?></button>
              <?php endif; ?>
            </div>
          </div>

          <div class="plan-order-box" id="planOrderBox">
            <div>
              <strong id="planOrderTitle" style="display:block;font-size:14px;color:var(--ui-text);">پیش‌فاکتور اشتراک</strong>
              <span id="planOrderDesc" style="font-size:12px;color:var(--ui-text-muted);"></span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="font-size:11.5px;color:var(--ui-primary);font-weight:600;">آماده اتصال به درگاه پرداخت</span>
              <button type="button" class="btn" id="planOrderClose">بستن</button>
            </div>
          </div>
        </section>

      <?php elseif ($tab === 'profile'): ?>
        <section class="box">
          <div class="box-hdr">
            <div>
              <h3>مشخصات فردی و انتخاب آواتار</h3>
              <p>نام، کد ملی ۱۰ رقمی (برای اشتراک با همکاران) و آواتار دلخواه خود را تنظیم کنید.</p>
            </div>
            <?= auth_render_user_avatar($user, 52) ?>
          </div>

          <form method="post" style="display:flex;flex-direction:column;gap:16px;">
            <?= auth_csrf_field() ?>
            <input type="hidden" name="action" value="update_profile">
            <div>
              <div style="font-size:12px;font-weight:600;color:var(--ui-text-muted);margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;">
                <span>انتخاب از ۱۵ آواتار آماده</span>
                <?php if (!empty($user['custom_avatar_url'])): ?>
                  <label style="font-size:11.5px;font-weight:500;cursor:pointer;"><input type="checkbox" name="use_preset_avatar" value="1"> جایگزینی تصویر آپلودی با آواتار انتخابی</label>
                <?php endif; ?>
              </div>
              <div class="avatar-grid">
                <?php foreach (auth_get_preset_avatars() as $aid => $avInfo): ?>
                  <label class="av-opt" title="<?= auth_e($avInfo['label']) ?>">
                    <input type="radio" name="avatar_id" value="<?= auth_e($aid) ?>" <?= (($user['avatar_id'] ?? 'avatar-1') === $aid) ? 'checked' : '' ?>>
                    <?= auth_render_preset_avatar_svg($aid, 42) ?>
                  </label>
                <?php endforeach; ?>
              </div>
            </div>

            <div class="form-row">
              <div><label style="font-size:11.5px;font-weight:600;color:var(--ui-text-muted);display:block;margin-bottom:5px;">نام</label><input class="inp" type="text" name="first_name" value="<?= auth_e($user['first_name'] ?? '') ?>"></div>
              <div><label style="font-size:11.5px;font-weight:600;color:var(--ui-text-muted);display:block;margin-bottom:5px;">نام خانوادگی</label><input class="inp" type="text" name="last_name" value="<?= auth_e($user['last_name'] ?? '') ?>"></div>
              <div><label style="font-size:11.5px;font-weight:600;color:var(--ui-text-muted);display:block;margin-bottom:5px;">نام کاربری</label><input class="inp" type="text" dir="ltr" name="username" value="<?= auth_e($user['username'] ?? '') ?>"></div>
            </div>
            <div class="form-row">
              <div><label style="font-size:11.5px;font-weight:600;color:var(--ui-text-muted);display:block;margin-bottom:5px;">کد ملی ۱۰ رقمی (برای همکاران)</label><input class="inp" type="text" dir="ltr" inputmode="numeric" name="national_code" value="<?= auth_e($user['national_code'] ?? '') ?>" placeholder="0012345678"></div>
              <div><label style="font-size:11.5px;font-weight:600;color:var(--ui-text-muted);display:block;margin-bottom:5px;">سمت / عنوان شغلی</label><input class="inp" type="text" name="job_title" value="<?= auth_e($user['job_title'] ?? 'دبیر') ?>"></div>
              <div><label style="font-size:11.5px;font-weight:600;color:var(--ui-text-muted);display:block;margin-bottom:5px;">نام مدرسه / هنرستان</label><input class="inp" type="text" name="school_name" value="<?= auth_e($user['school_name'] ?? '') ?>"></div>
            </div>
            <div><button type="submit" class="btn btn-pri" style="padding:9px 16px;"><?= auth_icon('save', 14) ?><span>ذخیره مشخصات پروفایل و آواتار</span></button></div>
          </form>

          <form method="post" enctype="multipart/form-data" class="form-row" style="margin-top:18px;padding-top:16px;border-top:1px solid var(--ui-border);">
            <?= auth_csrf_field() ?>
            <input type="hidden" name="action" value="upload_avatar">
            <div>
              <label style="font-size:11.5px;font-weight:600;color:var(--ui-text-muted);display:block;margin-bottom:5px;">یا آپلود تصویر آواتار دلخواه (از سهمیه <?= $storage['is_unlimited'] ? 'فضای نامحدود' : auth_format_bytes_fa($storage['quota_bytes']) ?>)</label>
              <input class="inp" type="file" name="media_file" accept="image/png,image/jpeg,image/webp,image/gif" required>
            </div>
            <div style="flex:0 0 auto;"><button type="submit" class="btn" style="padding:9px 14px;"><?= auth_icon('camera', 14) ?><span>آپلود و تنظیم آواتار</span></button></div>
          </form>
        </section>

        <section class="cards-grid">
          <div class="box">
            <div class="box-hdr">
              <div><h3>تغییر موبایل و ایمیل (با کد تایید)</h3><p>موبایل: <b dir="ltr"><?= auth_e($user['mobile'] ?: 'ثبت نشده') ?></b> · ایمیل: <b dir="ltr"><?= auth_e($user['email'] ?: 'ثبت نشده') ?></b></p></div>
            </div>
            <?php if ($contactStep === 'verify'): ?>
              <form method="post" style="display:flex;flex-direction:column;gap:10px;">
                <?= auth_csrf_field() ?>
                <input type="hidden" name="action" value="verify_contact_code">
                <input type="hidden" name="channel" value="<?= auth_e($contactChannel) ?>">
                <input type="hidden" name="target" value="<?= auth_e($contactTarget) ?>">
                <label style="font-size:12px;font-weight:600;">کد تایید ارسال‌شده به <span dir="ltr"><?= auth_e($contactTarget) ?></span> (کد آزمایشی: ۹۹۹۹)</label>
                <input class="inp" type="text" name="code" dir="ltr" placeholder="9999" required autofocus>
                <button type="submit" class="btn btn-pri">تایید نهایی و ثبت</button>
              </form>
            <?php else: ?>
              <form method="post" style="display:flex;flex-direction:column;gap:10px;">
                <?= auth_csrf_field() ?>
                <input type="hidden" name="action" value="request_contact_code">
                <select class="inp" name="channel">
                  <option value="mobile">ثبت یا تغییر شماره موبایل</option>
                  <option value="email">ثبت یا تغییر نشانی ایمیل / جیمیل</option>
                </select>
                <input class="inp" type="text" name="target" dir="ltr" placeholder="09123456789 یا name@gmail.com" required>
                <button type="submit" class="btn btn-pri">ارسال کد تایید</button>
              </form>
            <?php endif; ?>
          </div>

          <div class="box">
            <div class="box-hdr"><div><h3>تنظیم یا تغییر رمز عبور</h3><p>برای ورود با نام کاربری و رمز عبور</p></div></div>
            <form method="post" style="display:flex;flex-direction:column;gap:10px;">
              <?= auth_csrf_field() ?>
              <input type="hidden" name="action" value="update_password">
              <?php if (!empty($user['password_hash'])): ?>
                <input class="inp" type="password" name="current_password" dir="ltr" placeholder="رمز عبور فعلی" required>
              <?php endif; ?>
              <input class="inp" type="password" name="new_password" dir="ltr" minlength="6" placeholder="رمز عبور جدید (حداقل ۶ کاراکتر)" required>
              <button type="submit" class="btn btn-pri">ذخیره رمز عبور</button>
            </form>
          </div>
        </section>

      <?php elseif (($tab === 'landing_themes' || $tab === 'landing_content' || $tab === 'landing_footer') && $isAdmin): ?>
        <?php
          $landingCfg = auth_get_landing_settings($pdo);
          $curTpl = (string)($landingCfg['activeTemplate'] ?? 'deep-learning');
          $visCfg = is_array($landingCfg['sectionsVisibility'] ?? null) ? $landingCfg['sectionsVisibility'] : [];
          $tplCatalogCards = [
              [
                  'id' => 'deep-learning', 'dark' => true,
                  'name' => 'تم هوش مصنوعی تیره (Deep Learning High-Tech)',
                  'desc' => 'پالت ذغالی تیره (#1A1A1A) با تاکید سبز مهندسی (#76B900) و آبی الکتریکی (#00BFFF)، همراه شبکه عصبی تعاملی.',
                  'kicker' => 'Estilo Deep Learning High-Tech',
                  'headline' => 'طراحی هوشمند آزمون با دقت مهندسی و موتور AI',
                  'widget' => 'شبکه عصبی تعاملی', 'code' => 'EXAM-AI-20',
                  'bg' => 'linear-gradient(135deg,#1A1A1A 0%,#262626 100%)', 'accent' => '#76B900',
                  'swatches' => ['#1A1A1A', '#2A2A2A', '#76B900', '#00BFFF', '#6EFA5F'],
              ],
              [
                  'id' => 'edtech', 'dark' => false,
                  'name' => 'تم آموزشی پویا (EdTech Plataforma)',
                  'desc' => 'پالت پرانرژی نارنجی (#FF6B00)، بنفش (#7C3AED) و آبی (#2563EB) با نوار پیشرفت و کارت‌های تعاملی.',
                  'kicker' => 'EdTech · Gamified Exam Path',
                  'headline' => 'سنجش پرانرژی، پیگیری بارم و صفحه‌آرایی مدرن',
                  'widget' => 'نوار پیشرفت برگه', 'code' => 'AZM-A4-20',
                  'bg' => 'linear-gradient(135deg,#FFFFFF 0%,#FFF7ED 100%)', 'accent' => '#FF6B00',
                  'swatches' => ['#FFFFFF', '#F8FAFC', '#FF6B00', '#7C3AED', '#2563EB'],
              ],
              [
                  'id' => 'healthtech', 'dark' => false,
                  'name' => 'تم پاک و مطمئن (HealthTech Clinical)',
                  'desc' => 'فضای تنفس وسیع، سفید و سبز مطمئن (#0F766E و #10B981) با جداکننده‌های موج‌دار ارگانیک.',
                  'kicker' => 'HealthTech · Clean Precision',
                  'headline' => 'برگه‌های استاندارد A4 با آرامش، نظم و خوانایی کامل',
                  'widget' => 'پیش‌نمایش پاک A4', 'code' => 'STD-A4-01',
                  'bg' => 'linear-gradient(135deg,#FFFFFF 0%,#F0FDFA 100%)', 'accent' => '#0F766E',
                  'swatches' => ['#FFFFFF', '#F0FDFA', '#0F766E', '#10B981', '#0EA5E9'],
              ],
              [
                  'id' => 'corporate-radial', 'dark' => false,
                  'name' => 'تم سازمانی دایره‌ای (Corporate Radial)',
                  'desc' => 'طراحی تخت سازمانی سفید و فیروزه‌ای (#008B8B و #48D1CC) با نمودار نیم‌دایره‌ای فرآیند آزمون.',
                  'kicker' => 'Corporate Radial · 4-Step Arc',
                  'headline' => 'چرخه منظم طراحی، بانک سؤال، کلید و چاپ استاندارد',
                  'widget' => 'نمودار چرخه آزمون', 'code' => 'RAD-PRO-4',
                  'bg' => 'linear-gradient(135deg,#FFFFFF 0%,#F0F9F9 100%)', 'accent' => '#008B8B',
                  'swatches' => ['#FFFFFF', '#F2FAFA', '#008B8B', '#20B2AA', '#48D1CC'],
              ],
              [
                  'id' => 'voxel-isometric', 'dark' => false,
                  'name' => 'تم واکسل سه‌بعدی (Voxel Isometric)',
                  'desc' => 'سبک ایزومتریک مکعبی (#E8F0FE، #448AFF و #FF7043) با جزیره شناور سه‌بعدی و کارت‌های سایه‌دار.',
                  'kicker' => 'Voxel 3D · Isometric Island',
                  'headline' => 'تجربه‌ای مدرن و سه‌بعدی برای مدیریت بانک سؤالات',
                  'widget' => 'جزیره سه‌بعدی Voxel', 'code' => 'VOX-3D-10',
                  'bg' => 'linear-gradient(135deg,#E8F0FE 0%,#F8FAFF 100%)', 'accent' => '#448AFF',
                  'swatches' => ['#E8F0FE', '#FFFFFF', '#448AFF', '#69F0AE', '#FF7043'],
              ],
              [
                  'id' => 'sketch-note', 'dark' => false,
                  'name' => 'تم دفترچه دست‌کشیده (Sketch-Note)',
                  'desc' => 'کاغذ خط‌دار دفترچه (#F4F1EA)، جوهر سرمه‌ای (#0E2A5C) و قرمز (#D12828) با هایلایتر زرد.',
                  'kicker' => 'Sketch-Note · Classroom Paper',
                  'headline' => 'حس صمیمی دفترچه معلم با دقت صفحه‌آرایی دیجیتال',
                  'widget' => 'دفترچه دست‌نویس', 'code' => 'NOTE-20',
                  'bg' => 'repeating-linear-gradient(to bottom,#F4F1EA 0px,#F4F1EA 21px,rgba(14,42,92,0.09) 22px)', 'accent' => '#D12828',
                  'swatches' => ['#F4F1EA', '#FFFFA5', '#0E2A5C', '#D12828', '#333333'],
              ],
          ];
        ?>

        <?php if ($tab === 'landing_themes'): ?>
          <form method="post" style="display:flex;flex-direction:column;gap:18px;">
            <?= auth_csrf_field() ?>
            <input type="hidden" name="action" value="admin_save_landing">
            <input type="hidden" name="landing_mode" value="themes">

            <section class="box" style="margin-bottom:0;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;">
                <div>
                  <h3 style="margin:0;font-size:16px;font-weight:800;">انتخاب و پیش‌نمایش تم صفحه اصلی</h3>
                  <p style="margin:4px 0 0;font-size:12.5px;color:var(--ui-text-muted);">از میان ۶ تم اختصاصی صفحه اول سایت را انتخاب کنید و مستقیماً روی صفحه ویرایش نمایید.</p>
                </div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <a href="home.php" target="_blank" class="btn">پیش‌نمایش صفحه اصلی</a>
                  <a href="home.php?inline_edit=1" target="_blank" class="btn" style="background:#ECFDF5;border-color:#A7F3D0;color:#047857;font-weight:800;">ویرایش مستقیم روی صفحه</a>
                  <button type="submit" class="btn" style="background:#10B981;border-color:#10B981;color:#FFFFFF;font-weight:800;padding:8px 18px;">ذخیره تنظیمات</button>
                </div>
              </div>
            </section>

            <div class="thm-grid">
              <?php foreach ($tplCatalogCards as $tc): ?>
                <?php $isAct = ($curTpl === $tc['id']); $isDark = !empty($tc['dark']); ?>
                <label class="thm-card <?= $isAct ? 'is-active' : '' ?>" style="border-color:<?= $isAct ? auth_e($tc['accent']) : 'var(--ui-border)' ?>;border-width:<?= $isAct ? '2px' : '1.5px' ?>;">
                  <input type="radio" name="activeTemplate" value="<?= auth_e($tc['id']) ?>" <?= $isAct ? 'checked' : '' ?> style="display:none;" onchange="this.closest('form').submit()">
                  <div class="thm-prev" style="background:<?= auth_e($tc['bg']) ?>;">
                    <div class="thm-prev-top">
                      <span style="display:inline-flex;align-items:center;gap:7px;">
                        <span style="width:9px;height:9px;border-radius:50%;background:<?= auth_e($tc['accent']) ?>;display:inline-block;"></span>
                        <strong style="font-size:12px;color:<?= $isDark ? '#FFFFFF' : '#0F172A' ?>;"><?= auth_e((string)($landingCfg['brandName'] ?? 'طراح سوال')) ?></strong>
                        <span style="font-size:10px;padding:2px 7px;border-radius:6px;border:1px solid <?= $isDark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.12)' ?>;background:<?= $isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.9)' ?>;color:<?= $isDark ? '#E2E8F0' : '#475569' ?>;"><?= $isDark ? 'تیره' : 'روشن' ?></span>
                      </span>
                      <span style="padding:4px 10px;border-radius:7px;background:<?= auth_e($tc['accent']) ?>;color:#FFFFFF;font-size:10.5px;font-weight:800;">ورود به پنل</span>
                    </div>
                    <div class="thm-prev-body">
                      <div>
                        <div dir="ltr" style="font-size:10px;font-weight:700;color:<?= auth_e($tc['accent']) ?>;text-align:right;margin-bottom:4px;"><?= auth_e($tc['kicker']) ?></div>
                        <div style="font-size:12.5px;font-weight:800;line-height:1.5;color:<?= $isDark ? '#FFFFFF' : '#0F172A' ?>;margin-bottom:8px;"><?= auth_e($tc['headline']) ?></div>
                        <div style="display:flex;align-items:center;justify-content:space-between;padding:4px;border-radius:7px;border:1px solid <?= $isDark ? '#4A4A4A' : '#CBD5E1' ?>;background:<?= $isDark ? '#2A2A2A' : '#FFFFFF' ?>;">
                          <span dir="ltr" style="font-family:monospace;font-size:10px;color:<?= $isDark ? '#BDBDBD' : '#64748B' ?>;padding:0 6px;"><?= auth_e($tc['code']) ?></span>
                          <span style="padding:3px 9px;border-radius:5px;background:<?= auth_e($tc['accent']) ?>;color:#FFFFFF;font-size:10px;font-weight:800;">شروع</span>
                        </div>
                        <div class="thm-swatches">
                          <?php foreach ($tc['swatches'] as $sw): ?>
                            <span class="thm-swatch" style="background:<?= auth_e($sw) ?>;"></span>
                          <?php endforeach; ?>
                        </div>
                      </div>
                      <div style="display:flex;flex-direction:column;gap:6px;">
                        <div style="min-height:92px;border-radius:11px;border:1px solid <?= $isDark ? '#4A4A4A' : 'rgba(148,163,184,0.3)' ?>;background:<?= $isDark ? '#242424' : 'rgba(255,255,255,0.92)' ?>;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:10px;">
                          <div style="width:36px;height:36px;border-radius:50%;border:2px solid <?= auth_e($tc['accent']) ?>;display:flex;align-items:center;justify-content:center;">
                            <span style="width:12px;height:12px;border-radius:3px;background:<?= auth_e($tc['accent']) ?>;display:block;"></span>
                          </div>
                          <span style="font-size:10.5px;font-weight:800;color:<?= auth_e($tc['accent']) ?>;text-align:center;"><?= auth_e($tc['widget']) ?></span>
                        </div>
                        <span style="font-size:10px;color:<?= $isDark ? '#BDBDBD' : '#64748B' ?>;text-align:left;">فونت وزیرمتن</span>
                      </div>
                    </div>
                  </div>
                  <div class="thm-info">
                    <div>
                      <div style="font-size:14px;font-weight:800;margin-bottom:5px;"><?= auth_e($tc['name']) ?></div>
                      <div style="font-size:12px;color:var(--ui-text-muted);line-height:1.7;"><?= auth_e($tc['desc']) ?></div>
                    </div>
                    <div class="thm-foot">
                      <?php if ($isAct): ?>
                        <span style="font-size:12px;font-weight:800;color:<?= auth_e($tc['accent']) ?>;">✓ تم فعال کنونی</span>
                        <span style="padding:5px 14px;border-radius:9px;background:<?= auth_e($tc['accent']) ?>;color:#FFFFFF;font-size:11.5px;font-weight:800;">فعال است</span>
                      <?php else: ?>
                        <span style="font-size:12px;color:var(--ui-text-muted);">آماده فعال‌سازی</span>
                        <span style="padding:5px 14px;border-radius:9px;border:1px solid var(--ui-border-strong);font-size:11.5px;font-weight:800;">انتخاب این تم</span>
                      <?php endif; ?>
                    </div>
                  </div>
                </label>
              <?php endforeach; ?>
            </div>
          </form>

        <?php elseif ($tab === 'landing_content'): ?>
          <form method="post" style="display:flex;flex-direction:column;gap:18px;">
            <?= auth_csrf_field() ?>
            <input type="hidden" name="action" value="admin_save_landing">
            <input type="hidden" name="landing_mode" value="content">

            <section class="box" style="margin-bottom:0;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                <div>
                  <h3 style="margin:0;font-size:16px;font-weight:800;">تغییر محتوا و مدیریت بخش‌های صفحه اصلی</h3>
                  <p style="margin:4px 0 0;font-size:12.5px;color:var(--ui-text-muted);">بخش‌های دلخواه را فعال یا غیرفعال کنید و متون هیرو، امکانات و لینک کافه‌بازار و مایکت را ویرایش نمایید.</p>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <a href="home.php?inline_edit=1" target="_blank" class="btn" style="background:#ECFDF5;border-color:#A7F3D0;color:#047857;font-weight:800;">ویرایش مستقیم روی صفحه</a>
                  <button type="submit" class="btn" style="background:#10B981;border-color:#10B981;color:#FFFFFF;font-weight:800;padding:8px 18px;">ذخیره محتوا و بخش‌ها</button>
                </div>
              </div>
            </section>

            <section class="box" style="margin-bottom:0;">
              <div class="box-hdr"><div><h3>۱. فعال یا غیرفعال‌سازی بخش‌های صفحه اصلی</h3><p>تیک هر بخش را بردارید تا در صفحه اصلی نمایش داده نشود.</p></div></div>
              <?php
                $visMeta = [
                    'interactiveLab' => 'آزمایشگاه زنده امکانات سامانه (شبیه‌ساز A4 و JSON)',
                    'specializedTools' => 'ابزارهای تخصصی طراح سؤال (نمودار ریاضی/فیزیک، پاسخ‌برگ، بانک)',
                    'headerShowcase' => 'نمایش نمونه سربرگ‌های رسمی (کلاسیک، مدرن و لوگودار)',
                    'features' => 'معرفی امکانات کلیدی سامانه',
                    'steps' => 'مراحل ۴ گانه طراحی آزمون',
                    'mobileApp' => 'بخش دانلود اپلیکیشن اندروید (کافه‌بازار و مایکت)',
                    'plans' => 'پلن‌ها و اشتراک معلمان',
                    'testimonials' => 'دیدگاه دبیران و هنرآموزان',
                    'faqs' => 'سؤالات متداول (FAQ)',
                    'finalCta' => 'کارت دعوت به اقدام پایانی',
                ];
              ?>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;">
                <?php foreach ($visMeta as $vk => $vl): ?>
                  <?php $vOn = !array_key_exists($vk, $visCfg) || !empty($visCfg[$vk]); ?>
                  <label style="display:flex;align-items:center;gap:9px;padding:11px 13px;border-radius:11px;border:1px solid var(--ui-border);background:var(--ui-surface-muted);cursor:pointer;font-size:12.5px;font-weight:700;">
                    <input type="checkbox" name="vis_<?= auth_e($vk) ?>" value="1" <?= $vOn ? 'checked' : '' ?>>
                    <span><?= auth_e($vl) ?></span>
                  </label>
                <?php endforeach; ?>
              </div>
            </section>

            <section class="box" style="margin-bottom:0;">
              <div class="box-hdr"><div><h3>۲. متون بخش معرفی (Hero) و امکانات</h3></div></div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;">
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">نام برند</label><input class="inp" type="text" name="brandName" value="<?= auth_e((string)($landingCfg['brandName'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">شعار کوتاه زیر برند</label><input class="inp" type="text" name="brandTagline" value="<?= auth_e((string)($landingCfg['brandTagline'] ?? '')) ?>"></div>
                <div style="grid-column:1 / -1;"><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">برچسب بالای تیتر اول</label><input class="inp" type="text" name="heroKicker" value="<?= auth_e((string)($landingCfg['heroKicker'] ?? '')) ?>"></div>
                <div style="grid-column:1 / -1;"><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">تیتر اصلی صفحه (H1)</label><input class="inp" type="text" name="heroTitle" value="<?= auth_e((string)($landingCfg['heroTitle'] ?? '')) ?>"></div>
                <div style="grid-column:1 / -1;"><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">توضیح زیر تیتر اصلی</label><textarea class="inp" name="heroSubtitle" rows="3"><?= auth_e((string)($landingCfg['heroSubtitle'] ?? '')) ?></textarea></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">متن دکمه اصلی ورود</label><input class="inp" type="text" name="heroPrimaryCta" value="<?= auth_e((string)($landingCfg['heroPrimaryCta'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">متن دکمه دوم</label><input class="inp" type="text" name="heroSecondaryCta" value="<?= auth_e((string)($landingCfg['heroSecondaryCta'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">عنوان بخش امکانات</label><input class="inp" type="text" name="featuresHeading" value="<?= auth_e((string)($landingCfg['featuresHeading'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">توضیح بخش امکانات</label><input class="inp" type="text" name="featuresSubheading" value="<?= auth_e((string)($landingCfg['featuresSubheading'] ?? '')) ?>"></div>
              </div>
            </section>

            <section class="box" style="margin-bottom:0;">
              <div class="box-hdr"><div><h3>۳. بخش دانلود اپلیکیشن اندروید (کافه‌بازار و مایکت)</h3></div></div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;">
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">برچسب بخش اندروید</label><input class="inp" type="text" name="androidBadge" value="<?= auth_e((string)($landingCfg['androidBadge'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">عنوان بخش اندروید</label><input class="inp" type="text" name="androidTitle" value="<?= auth_e((string)($landingCfg['androidTitle'] ?? '')) ?>"></div>
                <div style="grid-column:1 / -1;"><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">توضیح اپلیکیشن اندروید</label><textarea class="inp" name="androidDescription" rows="2"><?= auth_e((string)($landingCfg['androidDescription'] ?? '')) ?></textarea></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">عنوان دکمه کافه‌بازار</label><input class="inp" type="text" name="cafebazaarLabel" value="<?= auth_e((string)($landingCfg['cafebazaarLabel'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">لینک دانلود کافه‌بازار</label><input class="inp" type="url" dir="ltr" name="cafebazaarUrl" value="<?= auth_e((string)($landingCfg['cafebazaarUrl'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">عنوان دکمه مایکت</label><input class="inp" type="text" name="myketLabel" value="<?= auth_e((string)($landingCfg['myketLabel'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">لینک دانلود مایکت</label><input class="inp" type="url" dir="ltr" name="myketUrl" value="<?= auth_e((string)($landingCfg['myketUrl'] ?? '')) ?>"></div>
              </div>
            </section>
          </form>

        <?php else: ?>
          <form method="post" style="display:flex;flex-direction:column;gap:18px;">
            <?= auth_csrf_field() ?>
            <input type="hidden" name="action" value="admin_save_landing">
            <input type="hidden" name="landing_mode" value="footer">

            <section class="box" style="margin-bottom:0;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                <div>
                  <h3 style="margin:0;font-size:16px;font-weight:800;">ویرایش صفحات، تنظیمات سئو (SEO) و فوتر</h3>
                  <p style="margin:4px 0 0;font-size:12.5px;color:var(--ui-text-muted);">عنوان، توضیحات متا، کلمات کلیدی و متن فوتر صفحه اصلی را تنظیم کنید.</p>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <a href="home.php" target="_blank" class="btn">پیش‌نمایش صفحه اصلی</a>
                  <button type="submit" class="btn" style="background:#10B981;border-color:#10B981;color:#FFFFFF;font-weight:800;padding:8px 18px;">ذخیره تنظیمات سئو و فوتر</button>
                </div>
              </div>
            </section>

            <section class="box" style="margin-bottom:0;">
              <div style="padding:14px 16px;border-radius:12px;border:1px solid var(--ui-border);background:var(--ui-surface-muted);margin-bottom:16px;">
                <div style="font-size:11px;font-weight:700;color:var(--ui-text-muted);margin-bottom:4px;">پیش‌نمایش نمایش سایت در نتایج گوگل</div>
                <div dir="ltr" style="font-family:monospace;font-size:11.5px;color:#059669;text-align:right;"><?= auth_e((string)($landingCfg['canonicalUrl'] ?: 'https://ts.azmoongram.ir/')) ?></div>
                <div style="font-size:15px;font-weight:800;color:#1D4ED8;margin:3px 0;"><?= auth_e((string)($landingCfg['seoTitle'] ?? '')) ?></div>
                <div style="font-size:12.5px;color:var(--ui-text-muted);line-height:1.7;"><?= auth_e((string)($landingCfg['seoDescription'] ?? '')) ?></div>
              </div>

              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;">
                <div style="grid-column:1 / -1;"><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">عنوان سئو (Title Tag)</label><input class="inp" type="text" name="seoTitle" value="<?= auth_e((string)($landingCfg['seoTitle'] ?? '')) ?>"></div>
                <div style="grid-column:1 / -1;"><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">توضیحات متا (Meta Description)</label><textarea class="inp" name="seoDescription" rows="2"><?= auth_e((string)($landingCfg['seoDescription'] ?? '')) ?></textarea></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">کلمات کلیدی سئو (با کاما جدا کنید)</label><input class="inp" type="text" name="seoKeywords" value="<?= auth_e((string)($landingCfg['seoKeywords'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">آدرس کانونیکال (Canonical URL)</label><input class="inp" type="url" dir="ltr" name="canonicalUrl" value="<?= auth_e((string)($landingCfg['canonicalUrl'] ?? '')) ?>" placeholder="https://ts.azmoongram.ir/"></div>
                <div style="grid-column:1 / -1;"><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">متن فوتر صفحه اصلی</label><textarea class="inp" name="footerNote" rows="2"><?= auth_e((string)($landingCfg['footerNote'] ?? '')) ?></textarea></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">تلفن پشتیبانی فوتر</label><input class="inp" type="text" name="footerPhone" value="<?= auth_e((string)($landingCfg['footerPhone'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">ایمیل پشتیبانی فوتر</label><input class="inp" type="text" dir="ltr" name="footerEmail" value="<?= auth_e((string)($landingCfg['footerEmail'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">نشانی دفتر فوتر</label><input class="inp" type="text" name="footerAddress" value="<?= auth_e((string)($landingCfg['footerAddress'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">ساعات پاسخگویی فوتر</label><input class="inp" type="text" name="footerHours" value="<?= auth_e((string)($landingCfg['footerHours'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">تلگرام</label><input class="inp" type="text" dir="ltr" name="socialTelegram" value="<?= auth_e((string)($landingCfg['socialTelegram'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">اینستاگرام</label><input class="inp" type="text" dir="ltr" name="socialInstagram" value="<?= auth_e((string)($landingCfg['socialInstagram'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">ایتا</label><input class="inp" type="text" dir="ltr" name="socialEitaa" value="<?= auth_e((string)($landingCfg['socialEitaa'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">بله</label><input class="inp" type="text" dir="ltr" name="socialBale" value="<?= auth_e((string)($landingCfg['socialBale'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">آپارات</label><input class="inp" type="text" dir="ltr" name="socialAparat" value="<?= auth_e((string)($landingCfg['socialAparat'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">لینکدین</label><input class="inp" type="text" dir="ltr" name="socialLinkedin" value="<?= auth_e((string)($landingCfg['socialLinkedin'] ?? '')) ?>"></div>
                <div><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">عنوان کارت اعتماد و امنیت فوتر</label><input class="inp" type="text" name="footerTrustTitle" value="<?= auth_e((string)($landingCfg['footerTrustTitle'] ?? '')) ?>"></div>
                <div style="grid-column:1 / -1;"><label style="display:block;font-size:12px;font-weight:700;margin-bottom:5px;">توضیح کارت اعتماد و امنیت فوتر</label><textarea class="inp" name="footerTrustDesc" rows="2"><?= auth_e((string)($landingCfg['footerTrustDesc'] ?? '')) ?></textarea></div>
              </div>
            </section>
          </form>
        <?php endif; ?>

      <?php elseif ($tab === 'backups' && $isAdmin): ?>
        <style>
          .bkp-alert { display:none; align-items:center; justify-content:space-between; gap:10px; padding:11px 14px; border-radius:12px; font-size:12.5px; font-weight:700; margin-bottom:14px; border:1px solid transparent; }
          .bkp-alert.show { display:flex; }
          .bkp-alert.err { background:#FEF2F2; color:#991B1B; border-color:#FECACA; }
          .bkp-alert.ok { background:#ECFDF5; color:#065F46; border-color:#A7F3D0; }
          .bkp-prog { display:none; background:var(--ui-surface); border:1px solid var(--ui-primary); border-radius:16px; padding:14px 16px; margin-bottom:14px; }
          .bkp-prog.show { display:block; }
          .bkp-bar-bg { height:8px; border-radius:999px; background:var(--ui-surface-muted); overflow:hidden; margin-top:9px; }
          .bkp-bar-fill { height:100%; border-radius:999px; background:var(--ui-primary); width:4%; transition:width .2s ease; }
          .bkp-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; align-items:start; }
          @media (max-width:1050px) { .bkp-grid { grid-template-columns:1fr; } }
          .bkp-list { max-height:420px; overflow-y:auto; border-top:1px solid var(--ui-border); }
          .bkp-row { display:flex; align-items:flex-start; gap:10px; padding:12px 14px; border-bottom:1px solid var(--ui-border); cursor:pointer; }
          .bkp-row:hover { background:var(--ui-surface-muted); }
          .bkp-row.sel { background:color-mix(in srgb, var(--ui-primary) 8%, var(--ui-surface)); }
          .bkp-row-item { padding:13px 14px; border-bottom:1px solid var(--ui-border); }
          .bkp-row-item:hover { background:var(--ui-surface-muted); }
          .bkp-badge { display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:8px; font-size:10.5px; font-weight:700; background:var(--ui-surface-muted); color:var(--ui-text-muted); }
          .bkp-badge.ok { background:#ECFDF5; color:#047857; }
          .bkp-badge.warn { background:#FFFBEB; color:#B45309; }
          .bkp-badge.err { background:#FEF2F2; color:#B91C1C; }
          .bkp-badge.pub { background:#ECFDF5; color:#047857; }
          .bkp-chip { border:none; background:transparent; padding:5px 10px; font-size:11px; font-weight:700; color:var(--ui-text-muted); border-radius:8px; cursor:pointer; font-family:inherit; }
          .bkp-chip.active { background:var(--ui-surface); color:var(--ui-primary); box-shadow:0 1px 2px rgba(0,0,0,.08); }
          .bkp-modal-bg { display:none; position:fixed; inset:0; z-index:999; background:rgba(15,23,42,.5); align-items:center; justify-content:center; padding:16px; }
          .bkp-modal-bg.open { display:flex; }
          .bkp-modal { width:100%; max-width:480px; background:var(--ui-surface); border:1px solid var(--ui-border); border-radius:18px; overflow:hidden; box-shadow:0 24px 60px rgba(0,0,0,.22); }
          .bkp-opt { display:flex; align-items:flex-start; gap:9px; padding:11px 12px; border:1px solid var(--ui-border-strong); border-radius:12px; cursor:pointer; margin-bottom:8px; }
          .bkp-opt.active { border-color:var(--ui-primary); background:color-mix(in srgb, var(--ui-primary) 7%, var(--ui-surface)); }
          .bkp-opt.danger { border-color:#FCA5A5; background:#FEF2F2; }
        </style>

        <div id="bkpErr" class="bkp-alert err"><span id="bkpErrTxt"></span><button type="button" class="btn" id="bkpErrClose" style="padding:3px 8px;">بستن</button></div>
        <div id="bkpOk" class="bkp-alert ok"><span id="bkpOkTxt"></span><button type="button" class="btn" id="bkpOkClose" style="padding:3px 8px;">بستن</button></div>

        <section class="kpi-grid">
          <div class="kpi"><div><small>کل آزمون‌های سامانه</small><strong id="bkpStatExams">—</strong></div><div class="kpi-ic"><?= auth_icon('file-text', 19) ?></div></div>
          <div class="kpi"><div><small>مجموع سوالات آزمون‌ها</small><strong id="bkpStatQs">—</strong></div><div class="kpi-ic"><?= auth_icon('clipboard-list', 19) ?></div></div>
          <div class="kpi"><div><small>آیتم‌های بانک سوال</small><strong id="bkpStatBank">—</strong></div><div class="kpi-ic"><?= auth_icon('shield', 19) ?></div></div>
          <div class="kpi"><div><small>بکاپ‌های روی هاست</small><strong id="bkpStatCount">—</strong></div><div class="kpi-ic"><?= auth_icon('hard-drive', 19) ?></div></div>
        </section>

        <div id="bkpProgCard" class="bkp-prog">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div>
              <div id="bkpProgTitle" style="font-size:13px;font-weight:800;color:var(--ui-text);"></div>
              <div id="bkpProgSub" style="font-size:11.5px;color:var(--ui-text-muted);margin-top:2px;"></div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <strong id="bkpProgPct" style="font-size:13px;color:var(--ui-primary);">0%</strong>
              <button type="button" id="bkpCancelBtn" class="btn" style="display:none;padding:5px 10px;color:#B91C1C;border-color:#FECACA;">توقف</button>
            </div>
          </div>
          <div class="bkp-bar-bg"><div id="bkpProgBar" class="bkp-bar-fill"></div></div>
        </div>

        <section class="box" style="margin-bottom:14px;">
          <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:14px;flex-wrap:wrap;">
            <div style="flex:1;min-width:260px;">
              <h3 style="margin:0 0 4px;display:flex;align-items:center;gap:7px;"><?= auth_icon('hard-drive', 17) ?><span>پشتیبان‌گیری سریع و بدون هنگی (ذخیره روی هاست)</span></h3>
              <p style="margin:0 0 10px;font-size:12px;color:var(--ui-text-muted);">ساخت و بازیابی به‌صورت تکه‌تکه در پس‌زمینه انجام می‌شود تا روی هاست‌های ضعیف و با تصاویر حجیم هم بدون خطا اجرا شود.</p>
              <label style="display:block;font-size:11.5px;font-weight:700;margin-bottom:4px;color:var(--ui-text-muted);">نام دلخواه نسخه پشتیبان (اختیاری)</label>
              <input id="bkpNameInp" class="inp" type="text" placeholder="مثلاً: پشتیبان کامل خرداد ۱۴۰۵" style="max-width:420px;">
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <button type="button" id="bkpFullBtn" class="btn btn-pri" style="padding:10px 16px;font-weight:800;"><?= auth_icon('save', 15) ?><span>پشتیبان کامل از همه</span></button>
              <button type="button" id="bkpUploadBtn" class="btn" style="padding:10px 14px;font-weight:700;"><?= auth_icon('upload', 15) ?><span>آپلود فایل پشتیبان</span></button>
              <button type="button" id="bkpReloadBtn" class="btn" style="padding:10px 12px;" title="به‌روزرسانی"><?= auth_icon('search', 14) ?><span>تازه‌سازی</span></button>
              <input type="file" id="bkpFileInp" accept=".jsonl,.ndjson,.json,.gz" style="display:none;">
            </div>
          </div>
        </section>

        <div class="bkp-grid">
          <section class="box" style="padding:0;overflow:hidden;margin:0;">
            <div style="padding:14px 16px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
                <div>
                  <h3 style="margin:0;">پشتیبان‌گیری انتخابی</h3>
                  <p style="margin:2px 0 0;font-size:11.5px;color:var(--ui-text-muted);">آزمون‌های مورد نظر را جستجو و انتخاب کنید.</p>
                </div>
                <label style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border:1px solid var(--ui-border-strong);border-radius:10px;background:var(--ui-surface-muted);font-size:11.5px;font-weight:700;cursor:pointer;">
                  <input type="checkbox" id="bkpIncludeBank" checked>
                  <span>شامل بانک سوالات (<span id="bkpBankCntLbl">۰</span>)</span>
                </label>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">
                <input id="bkpExamSearch" class="inp" type="text" placeholder="جستجو در نام آزمون، درس، معلم، پایه..." style="flex:1;min-width:170px;">
                <div style="display:inline-flex;gap:2px;padding:3px;border-radius:10px;background:var(--ui-surface-muted);border:1px solid var(--ui-border-strong);">
                  <button type="button" class="bkp-chip active" data-vis="all">همه</button>
                  <button type="button" class="bkp-chip" data-vis="public">عمومی</button>
                  <button type="button" class="bkp-chip" data-vis="private">خصوصی</button>
                </div>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:11.5px;">
                <div style="display:flex;gap:10px;align-items:center;">
                  <button type="button" id="bkpSelAllBtn" style="border:none;background:none;color:var(--ui-primary);font-weight:700;cursor:pointer;font-family:inherit;padding:0;">انتخاب موارد این صفحه</button>
                  <button type="button" id="bkpSelClearBtn" style="border:none;background:none;color:#DC2626;font-weight:700;cursor:pointer;font-family:inherit;padding:0;">پاک کردن انتخاب</button>
                </div>
                <span id="bkpSelInfo" style="color:var(--ui-text-muted);font-weight:700;">انتخاب‌شده: ۰ آزمون</span>
              </div>
            </div>
            <div id="bkpExamList" class="bkp-list"></div>
            <div id="bkpExamPager" style="padding:8px 14px;border-top:1px solid var(--ui-border);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:11.5px;background:var(--ui-surface);">
              <button type="button" id="bkpPagePrev" class="btn" style="padding:4px 10px;font-size:11px;">قبلی</button>
              <span id="bkpPageInfo" style="color:var(--ui-text-muted);font-weight:700;">صفحه ۱ از ۱</span>
              <button type="button" id="bkpPageNext" class="btn" style="padding:4px 10px;font-size:11px;">بعدی</button>
            </div>
            <div style="padding:12px 14px;border-top:1px solid var(--ui-border);background:var(--ui-surface-muted);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <span id="bkpFooterSel" style="font-size:11.5px;color:var(--ui-text-muted);font-weight:700;"></span>
              <button type="button" id="bkpSelectedBtn" class="btn btn-pri" style="padding:8px 14px;font-weight:800;"><?= auth_icon('save', 14) ?><span>ساخت پشتیبان از انتخاب‌شده‌ها</span></button>
            </div>
          </section>

          <section class="box" style="padding:0;overflow:hidden;margin:0;">
            <div style="padding:14px 16px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
                <div>
                  <h3 style="margin:0;">نسخه‌های پشتیبان ذخیره‌شده</h3>
                  <p style="margin:2px 0 0;font-size:11.5px;color:var(--ui-text-muted);">دانلود، بازیابی (ایمپورت) یا حذف دائمی از هاست.</p>
                </div>
                <span id="bkpTotalBadge" class="bkp-badge">۰ نسخه</span>
              </div>
              <input id="bkpSavedSearch" class="inp" type="text" placeholder="جستجو در نام نسخه‌های پشتیبان...">
            </div>
            <div id="bkpSavedList" class="bkp-list" style="max-height:480px;"></div>
          </section>
        </div>

        <div id="bkpRestoreModal" class="bkp-modal-bg">
          <div class="bkp-modal">
            <div style="padding:14px 16px;border-bottom:1px solid var(--ui-border);display:flex;align-items:center;justify-content:space-between;">
              <strong style="font-size:13.5px;">بازیابی نسخه پشتیبان</strong>
              <button type="button" id="bkpRestoreClose" class="btn" style="padding:4px 8px;">بستن</button>
            </div>
            <div style="padding:16px;">
              <div id="bkpRestoreMeta" style="padding:10px 12px;border-radius:10px;background:var(--ui-surface-muted);font-size:12px;margin-bottom:12px;"></div>
              <div style="font-size:12px;font-weight:700;margin-bottom:6px;">روش بازیابی:</div>
              <label class="bkp-opt active" id="bkpModeMergeLbl">
                <input type="radio" name="bkpRstMode" value="merge" checked>
                <div><strong style="display:block;font-size:12px;">افزودن به داده‌های فعلی (پیشنهادی و امن)</strong><small style="color:var(--ui-text-muted);font-size:11px;">هیچ آزمون یا سوالی حذف نمی‌شود.</small></div>
              </label>
              <label class="bkp-opt" id="bkpModeReplaceLbl">
                <input type="radio" name="bkpRstMode" value="replace">
                <div><strong style="display:block;font-size:12px;color:#B91C1C;">جایگزینی کامل بخش‌های انتخاب‌شده</strong><small style="color:#991B1B;font-size:11px;">داده‌های فعلی بخش انتخاب‌شده قبل از بازیابی حذف می‌شوند.</small></div>
              </label>
              <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:10px;font-size:12px;font-weight:700;">
                <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="bkpRstExams" checked><span>آزمون‌ها و سوالات</span></label>
                <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="bkpRstBank" checked><span>بانک سوالات</span></label>
              </div>
            </div>
            <div style="padding:12px 16px;border-top:1px solid var(--ui-border);background:var(--ui-surface-muted);display:flex;justify-content:flex-end;gap:8px;">
              <button type="button" id="bkpRestoreCancel" class="btn" style="padding:8px 14px;">انصراف</button>
              <button type="button" id="bkpRestoreConfirm" class="btn btn-pri" style="padding:8px 16px;font-weight:800;">شروع بازیابی</button>
            </div>
          </div>
        </div>

        <div id="bkpDelModal" class="bkp-modal-bg">
          <div class="bkp-modal" style="max-width:410px;">
            <div style="padding:14px 16px;border-bottom:1px solid var(--ui-border);font-size:13.5px;font-weight:800;">حذف نسخه پشتیبان</div>
            <div id="bkpDelTxt" style="padding:16px;font-size:12.5px;line-height:1.8;"></div>
            <div style="padding:12px 16px;border-top:1px solid var(--ui-border);background:var(--ui-surface-muted);display:flex;justify-content:flex-end;gap:8px;">
              <button type="button" id="bkpDelCancel" class="btn" style="padding:8px 14px;">انصراف</button>
              <button type="button" id="bkpDelConfirm" class="btn" style="padding:8px 16px;background:#DC2626;color:#fff;border-color:#DC2626;font-weight:800;">حذف دائمی</button>
            </div>
          </div>
        </div>

        <script>
          (function(){
            var CSRF = <?= json_encode(auth_csrf_token()) ?>;
            var PAGE_SIZE = 50;
            var searchTimer = null;
            var state = { exams: [], backups: [], totals: null, vis: 'all', page: 1, totalPages: 1, totalFiltered: 0, selected: {}, cancelBuild: false, busy: false, restoreTarget: null, deleteTarget: null };
            function el(id){ return document.getElementById(id); }
            function faNum(n){
              return String(n).replace(/[0-9]/g, function(d){ return '۰۱۲۳۴۵۶۷۸۹'[Number(d)]; });
            }
            function fmtBytes(b){
              var s = Math.max(0, Number(b) || 0);
              if (s < 1024) return faNum(Math.round(s)) + ' بایت';
              if (s < 1048576) return faNum((s / 1024).toFixed(1).replace(/\\.0$/, '').replace('.', '/')) + ' کیلوبایت';
              return faNum((s / 1048576).toFixed(2).replace(/\\.00$/, '').replace('.', '/')) + ' مگابایت';
            }
            function showErr(msg){
              el('bkpErrTxt').textContent = msg || 'خطای نامشخص.';
              el('bkpErr').classList.add('show');
              el('bkpOk').classList.remove('show');
            }
            function showOk(msg){
              el('bkpOkTxt').textContent = msg || '';
              el('bkpOk').classList.add('show');
              el('bkpErr').classList.remove('show');
            }
            function setProg(show, title, sub, pct, showCancel){
              el('bkpProgCard').classList.toggle('show', !!show);
              if (!show) return;
              el('bkpProgTitle').textContent = title || '';
              el('bkpProgSub').textContent = sub || '';
              var p = Math.max(0, Math.min(100, Number(pct) || 0));
              el('bkpProgPct').textContent = faNum(p) + '٪';
              el('bkpProgBar').style.width = Math.max(3, p) + '%';
              el('bkpCancelBtn').style.display = showCancel ? 'inline-flex' : 'none';
            }
            function setBusy(b){
              state.busy = !!b;
              ['bkpFullBtn','bkpUploadBtn','bkpReloadBtn','bkpSelectedBtn','bkpNameInp'].forEach(function(id){
                var node = el(id);
                if (node) node.disabled = state.busy;
              });
            }
            function apiPost(action, body){
              return fetch('backups.php?action=' + encodeURIComponent(action), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF },
                body: JSON.stringify(body || {})
              }).then(function(r){
                return r.json().catch(function(){ return {}; }).then(function(d){
                  if (!r.ok) throw new Error(d.error || 'خطا در ارتباط با سرور.');
                  return d;
                });
              });
            }
            function applyPager(pg){
              pg = pg || {};
              state.page = Math.max(1, Number(pg.page) || 1);
              state.totalPages = Math.max(1, Number(pg.totalPages) || 1);
              state.totalFiltered = Math.max(0, Number(pg.total) || 0);
              var prev = el('bkpPagePrev'), next = el('bkpPageNext'), info = el('bkpPageInfo');
              if (info) info.textContent = 'صفحه ' + faNum(state.page) + ' از ' + faNum(state.totalPages) + ' (' + faNum(state.totalFiltered) + ' آزمون)';
              if (prev) prev.disabled = state.page <= 1;
              if (next) next.disabled = state.page >= state.totalPages;
            }
            function loadOverview(){
              var q = (el('bkpExamSearch').value || '').trim();
              var url = 'backups.php?action=overview&page=' + encodeURIComponent(state.page) + '&limit=' + PAGE_SIZE + '&vis=' + encodeURIComponent(state.vis) + '&q=' + encodeURIComponent(q);
              return fetch(url, { headers: { 'X-Requested-With': 'XMLHttpRequest' } })
                .then(function(r){ return r.json().then(function(d){ if (!r.ok) throw new Error(d.error || 'خطا در بارگذاری.'); return d; }); })
                .then(function(d){
                  state.totals = d.totals || {};
                  state.exams = Array.isArray(d.exams) ? d.exams : [];
                  state.backups = Array.isArray(d.backups) ? d.backups : [];
                  el('bkpStatExams').textContent = faNum(state.totals.exams || 0);
                  el('bkpStatQs').textContent = faNum(state.totals.questions || 0);
                  el('bkpStatBank').textContent = faNum(state.totals.bankItems || 0);
                  el('bkpStatCount').textContent = faNum(state.totals.backups || 0) + ' (' + fmtBytes(state.totals.backupsBytes || 0) + ')';
                  el('bkpBankCntLbl').textContent = faNum(state.totals.bankItems || 0);
                  el('bkpTotalBadge').textContent = faNum(state.backups.length) + ' نسخه';
                  applyPager(d.examPagination);
                  renderExams();
                  renderBackups();
                })
                .catch(function(err){ showErr(err.message); });
            }
            function loadExamsPage(targetPage){
              state.page = Math.max(1, Number(targetPage) || 1);
              var q = (el('bkpExamSearch').value || '').trim();
              var url = 'backups.php?action=exams&page=' + encodeURIComponent(state.page) + '&limit=' + PAGE_SIZE + '&vis=' + encodeURIComponent(state.vis) + '&q=' + encodeURIComponent(q);
              return fetch(url, { headers: { 'X-Requested-With': 'XMLHttpRequest' } })
                .then(function(r){ return r.json().then(function(d){ if (!r.ok) throw new Error(d.error || 'خطا در بارگذاری.'); return d; }); })
                .then(function(d){
                  state.exams = Array.isArray(d.exams) ? d.exams : [];
                  applyPager(d.pagination);
                  renderExams();
                })
                .catch(function(err){ showErr(err.message); });
            }
            function updateSelSummary(){
              var keys = Object.keys(state.selected);
              var cnt = keys.length, qs = 0;
              keys.forEach(function(k){ qs += Number(state.selected[k] || 0); });
              var incB = el('bkpIncludeBank').checked;
              el('bkpSelInfo').textContent = 'انتخاب‌شده: ' + faNum(cnt) + ' آزمون (' + faNum(qs) + ' سوال)';
              el('bkpFooterSel').textContent = (cnt > 0 || incB) ? ('آماده برای ' + faNum(cnt) + ' آزمون' + (incB ? ' + بانک سوالات' : '')) : 'موردی انتخاب نشده است.';
              el('bkpSelectedBtn').disabled = state.busy || (cnt === 0 && !incB);
            }
            function renderExams(){
              var wrap = el('bkpExamList');
              wrap.textContent = '';
              var list = state.exams;
              if (!list.length){
                var emp = document.createElement('div');
                emp.style.cssText = 'padding:28px;text-align:center;font-size:12px;color:var(--ui-text-muted);';
                emp.textContent = 'آزمونی با این جستجو پیدا نشد.';
                wrap.appendChild(emp);
                updateSelSummary();
                return;
              }
              list.forEach(function(ex){
                var isSel = Object.prototype.hasOwnProperty.call(state.selected, ex.id);
                var row = document.createElement('label');
                row.className = 'bkp-row' + (isSel ? ' sel' : '');
                var cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = isSel;
                cb.style.marginTop = '4px';
                cb.addEventListener('change', function(){
                  if (cb.checked) state.selected[ex.id] = Number(ex.questionCount || 0);
                  else delete state.selected[ex.id];
                  row.classList.toggle('sel', cb.checked);
                  updateSelSummary();
                });
                var body = document.createElement('div');
                body.style.cssText = 'flex:1;min-width:0;';
                var top = document.createElement('div');
                top.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:8px;';
                var ttl = document.createElement('strong');
                ttl.style.cssText = 'font-size:12.5px;line-height:1.5;min-width:0;flex:1;';
                ttl.textContent = ex.title || 'بدون عنوان';
                var bd = document.createElement('span');
                bd.className = 'bkp-badge' + (ex.isPublic ? ' pub' : '');
                bd.style.flexShrink = '0';
                bd.textContent = ex.isPublic ? 'عمومی' : 'خصوصی';
                top.appendChild(ttl);
                top.appendChild(bd);
                var meta = document.createElement('div');
                meta.style.cssText = 'font-size:11px;color:var(--ui-text-muted);margin-top:3px;';
                var parts = [];
                if (ex.courseName) parts.push('درس: ' + ex.courseName);
                if (ex.teacherName) parts.push('دبیر: ' + ex.teacherName);
                if (ex.examGrade) parts.push('پایه: ' + ex.examGrade);
                if (ex.examTerm) parts.push('نوبت: ' + ex.examTerm);
                meta.textContent = parts.join(' · ');
                body.appendChild(top);
                if (parts.length) body.appendChild(meta);
                var qbd = document.createElement('span');
                qbd.className = 'bkp-badge';
                qbd.style.cssText = 'flex-shrink:0;margin-top:2px;';
                qbd.textContent = faNum(ex.questionCount || 0) + ' سوال';
                row.appendChild(cb);
                row.appendChild(body);
                row.appendChild(qbd);
                wrap.appendChild(row);
              });
              updateSelSummary();
            }
            function renderBackups(){
              var wrap = el('bkpSavedList');
              wrap.textContent = '';
              var q = (el('bkpSavedSearch').value || '').trim().toLowerCase();
              var list = state.backups.filter(function(b){
                if (!q) return true;
                return [b.name, b.id, b.createdBy].join(' ').toLowerCase().indexOf(q) !== -1;
              });
              if (!list.length){
                var emp = document.createElement('div');
                emp.style.cssText = 'padding:34px 16px;text-align:center;font-size:12px;color:var(--ui-text-muted);';
                emp.textContent = 'هنوز نسخه پشتیبانی روی هاست ذخیره نشده است.';
                wrap.appendChild(emp);
                return;
              }
              list.forEach(function(b){
                var card = document.createElement('div');
                card.className = 'bkp-row-item';
                var head = document.createElement('div');
                head.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';
                var nm = document.createElement('strong');
                nm.style.fontSize = '12.5px';
                nm.textContent = b.name || b.id;
                var st = document.createElement('span');
                st.className = 'bkp-badge ' + (b.status === 'completed' ? 'ok' : (b.status === 'error' ? 'err' : 'warn'));
                st.textContent = b.status === 'completed' ? 'آماده' : (b.status === 'building' ? 'در حال ساخت' : (b.status === 'cancelled' ? 'متوقف‌شده' : 'خطا'));
                var eng = document.createElement('span');
                eng.className = 'bkp-badge';
                eng.textContent = b.engine === 'node' ? 'وب' : (b.engine === 'upload' ? 'آپلودی' : 'PHP');
                head.appendChild(nm);
                head.appendChild(st);
                head.appendChild(eng);

                var info = document.createElement('div');
                info.style.cssText = 'font-size:11px;color:var(--ui-text-muted);margin:4px 0 8px;';
                var c = b.counts || {};
                info.textContent = fmtBytes(b.sizeBytes || 0) + ' · ' + faNum(c.exams || 0) + ' آزمون · ' + faNum(c.questions || 0) + ' سوال · ' + faNum(c.bankItems || 0) + ' بانک';

                var acts = document.createElement('div');
                acts.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;';
                if (b.status === 'completed') {
                  var rBtn = document.createElement('button');
                  rBtn.type = 'button';
                  rBtn.className = 'btn btn-pri';
                  rBtn.style.cssText = 'padding:5px 10px;font-size:11.5px;';
                  rBtn.textContent = 'بازیابی (ایمپورت)';
                  rBtn.addEventListener('click', function(){ openRestore(b); });
                  acts.appendChild(rBtn);

                  var dl = document.createElement('a');
                  dl.className = 'btn';
                  dl.style.cssText = 'padding:5px 10px;font-size:11.5px;text-decoration:none;';
                  dl.href = 'backups.php?action=download&id=' + encodeURIComponent(b.id);
                  dl.textContent = 'دانلود';
                  acts.appendChild(dl);
                }
                var delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'btn';
                delBtn.style.cssText = 'padding:5px 10px;font-size:11.5px;color:#B91C1C;border-color:#FECACA;margin-right:auto;';
                delBtn.textContent = 'حذف';
                delBtn.addEventListener('click', function(){ openDelete(b); });
                acts.appendChild(delBtn);

                card.appendChild(head);
                card.appendChild(info);
                card.appendChild(acts);
                wrap.appendChild(card);
              });
            }
            async function runBackup(selectAll){
              if (state.busy) return;
              var ids = Object.keys(state.selected).map(Number).filter(function(v){ return v > 0; });
              var incB = selectAll ? true : el('bkpIncludeBank').checked;
              if (!selectAll && !ids.length && !incB) {
                showErr('حداقل یک آزمون یا بانک سوالات را انتخاب کنید.');
                return;
              }
              setBusy(true);
              state.cancelBuild = false;
              try {
                var started = await apiPost('start', {
                  name: (el('bkpNameInp').value || '').trim(),
                  selectAll: !!selectAll,
                  examIds: selectAll ? [] : ids,
                  includeBank: incB
                });
                var cur = started.backup;
                setProg(true, 'در حال ساخت نسخه پشتیبان «' + cur.name + '»', 'شروع فرایند...', cur.progressPercent, true);
                while (cur.status === 'building') {
                  if (state.cancelBuild) {
                    await apiPost('cancel', { id: cur.id });
                    setProg(false);
                    showOk('ساخت نسخه پشتیبان متوقف شد.');
                    await loadOverview();
                    return;
                  }
                  var st = await apiPost('step', { id: cur.id });
                  cur = st.backup;
                  var pr = cur.processed || {}, cn = cur.counts || {};
                  setProg(true, 'در حال ساخت «' + cur.name + '»',
                    faNum(pr.exams || 0) + '/' + faNum(cn.exams || 0) + ' آزمون · ' +
                    faNum(pr.questions || 0) + '/' + faNum(cn.questions || 0) + ' سوال · ' +
                    faNum(pr.bankItems || 0) + '/' + faNum(cn.bankItems || 0) + ' بانک · ' +
                    fmtBytes(cur.sizeBytes || 0),
                    cur.progressPercent, true);
                  if (st.done || cur.status !== 'building') break;
                }
                setProg(false);
                if (cur.status === 'completed') {
                  el('bkpNameInp').value = '';
                  showOk('نسخه پشتیبان «' + cur.name + '» با موفقیت روی هاست ذخیره شد (' + fmtBytes(cur.sizeBytes || 0) + ').');
                }
                await loadOverview();
              } catch (err) {
                setProg(false);
                showErr(err.message);
                await loadOverview();
              } finally {
                setBusy(false);
                updateSelSummary();
              }
            }
            function openRestore(b){
              state.restoreTarget = b;
              var c = b.counts || {};
              el('bkpRestoreMeta').textContent = b.name + ' — ' + faNum(c.exams || 0) + ' آزمون، ' + faNum(c.questions || 0) + ' سوال، ' + faNum(c.bankItems || 0) + ' بانک (' + fmtBytes(b.sizeBytes || 0) + ')';
              el('bkpRstExams').checked = (c.exams > 0 || c.questions > 0 || b.engine === 'upload');
              el('bkpRstBank').checked = (c.bankItems > 0);
              document.querySelector('input[name="bkpRstMode"][value="merge"]').checked = true;
              el('bkpRestoreModal').classList.add('open');
            }
            function openDelete(b){
              state.deleteTarget = b;
              el('bkpDelTxt').textContent = 'آیا از حذف دائمی نسخه پشتیبان «' + (b.name || b.id) + '» از هاست مطمئن هستید؟';
              el('bkpDelModal').classList.add('open');
            }
            async function doRestore(){
              var b = state.restoreTarget;
              if (!b) return;
              var modeEl = document.querySelector('input[name="bkpRstMode"]:checked');
              var mode = modeEl ? modeEl.value : 'merge';
              var rExams = el('bkpRstExams').checked;
              var rBank = el('bkpRstBank').checked;
              if (!rExams && !rBank) { showErr('حداقل یک بخش را برای بازیابی انتخاب کنید.'); return; }
              el('bkpRestoreModal').classList.remove('open');
              setBusy(true);
              try {
                var started = await apiPost('restore_start', { id: b.id, mode: mode, restoreExams: rExams, restoreBank: rBank });
                var job = started.job;
                setProg(true, 'در حال بازیابی «' + b.name + '»', 'آماده‌سازی...', job.progressPercent, false);
                while (job.status === 'running') {
                  var st = await apiPost('restore_step', { id: b.id, jobId: job.id });
                  job = st.job;
                  var rr = job.restored || {};
                  setProg(true, 'در حال بازیابی «' + b.name + '»',
                    faNum(rr.exams || 0) + ' آزمون · ' + faNum(rr.questions || 0) + ' سوال · ' + faNum(rr.bankItems || 0) + ' بانک',
                    job.progressPercent, false);
                  if (st.done || job.status !== 'running') break;
                }
                setProg(false);
                if (job.status === 'completed') {
                  var res = job.restored || {};
                  showOk('بازیابی با موفقیت انجام شد: ' + faNum(res.exams || 0) + ' آزمون، ' + faNum(res.questions || 0) + ' سوال و ' + faNum(res.bankItems || 0) + ' بانک.');
                }
                await loadOverview();
              } catch (err) {
                setProg(false);
                showErr(err.message);
              } finally {
                setBusy(false);
                updateSelSummary();
              }
            }
            async function doUpload(file){
              if (!file || state.busy) return;
              setBusy(true);
              try {
                var started = await apiPost('upload_start', { filename: file.name, name: (el('bkpNameInp').value || '').trim() });
                var uploadId = started.uploadId;
                var chunkSize = 1536 * 1024;
                var offset = 0;
                setProg(true, 'در حال آپلود «' + file.name + '»', 'آپلود تکه‌تکه...', 2, false);
                while (offset < file.size) {
                  var slice = file.slice(offset, offset + chunkSize);
                  var buf = await slice.arrayBuffer();
                  var bytes = new Uint8Array(buf);
                  var bin = '';
                  for (var i = 0; i < bytes.length; i += 32768) {
                    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
                  }
                  await apiPost('upload_chunk', { uploadId: uploadId, chunkBase64: btoa(bin) });
                  offset += slice.size;
                  setProg(true, 'در حال آپلود «' + file.name + '»', fmtBytes(offset) + ' از ' + fmtBytes(file.size), Math.round((offset / Math.max(1, file.size)) * 99), false);
                }
                var fin = await apiPost('upload_finish', { uploadId: uploadId });
                setProg(false);
                el('bkpNameInp').value = '';
                showOk('فایل پشتیبان «' + fin.backup.name + '» با موفقیت بارگذاری شد.');
                await loadOverview();
              } catch (err) {
                setProg(false);
                showErr(err.message);
              } finally {
                setBusy(false);
                updateSelSummary();
              }
            }

            el('bkpErrClose').addEventListener('click', function(){ el('bkpErr').classList.remove('show'); });
            el('bkpOkClose').addEventListener('click', function(){ el('bkpOk').classList.remove('show'); });
            el('bkpFullBtn').addEventListener('click', function(){ runBackup(true); });
            el('bkpSelectedBtn').addEventListener('click', function(){ runBackup(false); });
            el('bkpCancelBtn').addEventListener('click', function(){ state.cancelBuild = true; });
            el('bkpReloadBtn').addEventListener('click', loadOverview);
            el('bkpUploadBtn').addEventListener('click', function(){ el('bkpFileInp').click(); });
            el('bkpFileInp').addEventListener('change', function(e){
              var f = e.target.files && e.target.files[0];
              e.target.value = '';
              if (f) doUpload(f);
            });
            el('bkpIncludeBank').addEventListener('change', updateSelSummary);
            el('bkpExamSearch').addEventListener('input', function(){
              if (searchTimer) clearTimeout(searchTimer);
              searchTimer = setTimeout(function(){ loadExamsPage(1); }, 250);
            });
            el('bkpSavedSearch').addEventListener('input', renderBackups);
            el('bkpSelAllBtn').addEventListener('click', function(){
              state.exams.forEach(function(ex){ state.selected[ex.id] = Number(ex.questionCount || 0); });
              renderExams();
            });
            el('bkpSelClearBtn').addEventListener('click', function(){ state.selected = {}; renderExams(); });
            el('bkpPagePrev').addEventListener('click', function(){ if (state.page > 1) loadExamsPage(state.page - 1); });
            el('bkpPageNext').addEventListener('click', function(){ if (state.page < state.totalPages) loadExamsPage(state.page + 1); });
            document.querySelectorAll('.bkp-chip').forEach(function(btn){
              btn.addEventListener('click', function(){
                state.vis = btn.getAttribute('data-vis') || 'all';
                document.querySelectorAll('.bkp-chip').forEach(function(b){ b.classList.toggle('active', b === btn); });
                loadExamsPage(1);
              });
            });
            el('bkpRestoreClose').addEventListener('click', function(){ el('bkpRestoreModal').classList.remove('open'); });
            el('bkpRestoreCancel').addEventListener('click', function(){ el('bkpRestoreModal').classList.remove('open'); });
            el('bkpRestoreConfirm').addEventListener('click', doRestore);
            el('bkpDelCancel').addEventListener('click', function(){ el('bkpDelModal').classList.remove('open'); });
            el('bkpDelConfirm').addEventListener('click', async function(){
              var b = state.deleteTarget;
              if (!b) return;
              el('bkpDelModal').classList.remove('open');
              try {
                await apiPost('delete', { id: b.id });
                showOk('نسخه پشتیبان «' + b.name + '» حذف شد.');
                await loadOverview();
              } catch (err) {
                showErr(err.message);
              }
            });
            loadOverview();
          })();
        </script>

      <?php elseif ($tab === 'mobile_app' && $isAdmin): ?>
        <?php
          $mCfg = panel_load_app_config($pdo);
          $mNotifs = [];
          $mWorkerConfigured = panel_validate_worker_url((string)$mCfg['fcmWorkerUrl']) !== '';
          $mActiveMode = in_array((string)$mCfg['fcmDeliveryMode'], ['worker', 'telegram'], true) ? (string)$mCfg['fcmDeliveryMode'] : 'worker';
          try { $mNotifs = $pdo->query("SELECT * FROM app_notifications ORDER BY id DESC LIMIT 100")->fetchAll(PDO::FETCH_ASSOC); } catch (Throwable $e) {}
          $mStatTotal = count($mNotifs);
          $mStatFcm = 0; $mStatTg = 0; $mStatErr = 0;
          foreach ($mNotifs as $_mn) {
            $mStatFcm += (int)($_mn['fcm_sent'] ?? 0);
            if ((string)($_mn['telegram_status'] ?? '') === 'sent') $mStatTg++;
            if ((int)($_mn['fcm_failed'] ?? 0) > 0 || (string)($_mn['telegram_status'] ?? '') === 'failed') $mStatErr++;
          }
        ?>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
          <div style="display:inline-flex;gap:6px;padding:5px;border-radius:12px;background:var(--ui-surface-muted);border:1px solid var(--ui-border);">
            <a href="panel.php?tab=admin" class="btn" style="padding:7px 14px;">معلمان، آزمون‌ها و بانک عمومی</a>
            <a href="panel.php?tab=mobile_app" class="btn btn-pri" style="padding:7px 14px;"><?= auth_icon('smartphone', 14) ?><span>اپلیکیشن و نوتیفیکیشن</span></a>
            <a href="panel.php?tab=landing_themes" class="btn" style="padding:7px 14px;">مدیریت صفحه اصلی</a>
          </div>
          <div style="display:inline-flex;gap:8px;flex-wrap:wrap;">
            <?php if (file_exists(__DIR__ . '/cloudflare/fcm-worker.js')): ?>
              <a href="cloudflare/fcm-worker.js" download="tarahsoal-fcm-worker.js" class="btn" style="padding:7px 12px;font-size:12px;">دانلود اسکریپت Cloudflare Worker</a>
            <?php endif; ?>
            <?php if (file_exists(__DIR__ . '/telegram/serverless-fcm-bot.js')): ?>
              <a href="telegram/serverless-fcm-bot.js" download="tarahsoal-telegram-serverless.js" class="btn" style="padding:7px 12px;font-size:12px;">دانلود بات Telegram Serverless</a>
            <?php endif; ?>
          </div>
        </div>

        <?php
          $mDevicesCount = 0;
          try { $mDevicesCount = (int)$pdo->query("SELECT COUNT(*) FROM device_push_tokens")->fetchColumn(); } catch (Throwable $eDc) {}
        ?>
        <section class="kpi-grid">
          <div class="kpi"><div><small>حداقل نسخه مجاز اندروید</small><strong dir="ltr"><?= (int)$mCfg['minAndroidVersionCode'] ?></strong></div><div class="kpi-ic"><?= auth_icon('shield', 19) ?></div></div>
          <div class="kpi"><div><small>آخرین نسخه منتشرشده</small><strong dir="ltr"><?= (int)$mCfg['latestAndroidVersionCode'] ?></strong></div><div class="kpi-ic"><?= auth_icon('smartphone', 19) ?></div></div>
          <div class="kpi"><div><small>دستگاه‌های ثبت‌شده FCM</small><strong><?= jalali_digits_fa((string)$mDevicesCount) ?></strong></div><div class="kpi-ic"><?= auth_icon('users', 19) ?></div></div>
          <div class="kpi"><div><small>اعلان‌های ثبت‌شده</small><strong><?= jalali_digits_fa((string)count($mNotifs)) ?></strong></div><div class="kpi-ic"><?= auth_icon('mail', 19) ?></div></div>
        </section>

        <section class="box">
          <div class="box-hdr">
            <div>
              <h3>تست زنده Cloudflare Worker (FCM v1 + تلگرام)</h3>
              <p>اتصال سرور به رله Cloudflare Worker، آمادگی Secret مربوط به Firebase (<code dir="ltr">FCM_SERVICE_ACCOUNT_JSON</code>) و توکن تلگرام را بررسی کنید.</p>
            </div>
            <form method="post" style="margin:0;">
              <?= auth_csrf_field() ?>
              <input type="hidden" name="action" value="admin_test_mobile_channels">
              <button type="submit" class="btn btn-pri" style="padding:8px 16px;">تست زنده کلودفلر و تلگرام</button>
            </form>
          </div>
          <?php if ($mobileChannelTest): ?>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;">
              <div style="padding:12px;border-radius:12px;border:1px solid <?= (!empty($mobileChannelTest['worker']['ok']) && !empty($mobileChannelTest['worker']['fcmV1Ready'])) ? '#10b981' : '#f59e0b' ?>;background:var(--ui-surface-muted);">
                <b style="font-size:13px;">۱. رله Cloudflare Worker (FCM HTTP v1)</b>
                <div style="font-size:12px;margin-top:4px;"><?= !empty($mobileChannelTest['worker']['ok']) ? ('متصل (' . (int)$mobileChannelTest['worker']['latencyMs'] . 'ms) • FCM v1: ' . (!empty($mobileChannelTest['worker']['fcmV1Ready']) ? 'آماده' : 'FCM_SERVICE_ACCOUNT_JSON در Secrets ورکر نیست')) : ('وضعیت: ' . auth_e((string)$mobileChannelTest['worker']['error'])) ?></div>
              </div>
              <div style="padding:12px;border-radius:12px;border:1px solid <?= (!empty($mobileChannelTest['telegram']['workerReady']) && !empty($mobileChannelTest['telegram']['hasChatId'])) ? '#0ea5e9' : '#f59e0b' ?>;background:var(--ui-surface-muted);">
                <b style="font-size:13px;">۲. تلگرام (از طریق Cloudflare Worker)</b>
                <div style="font-size:12px;margin-top:4px;">
                  <?php if (empty($mobileChannelTest['telegram']['enabled'])): ?>
                    تیک ارسال به تلگرام خاموش است
                  <?php elseif (empty($mobileChannelTest['telegram']['workerReady'])): ?>
                    TELEGRAM_BOT_TOKEN در Secrets ورکر تنظیم نشده است
                  <?php elseif (empty($mobileChannelTest['telegram']['hasChatId'])): ?>
                    Telegram Chat ID خالی است
                  <?php else: ?>
                    آماده ارسال آنی از طریق Cloudflare Worker
                  <?php endif; ?>
                </div>
              </div>
            </div>
          <?php endif; ?>
        </section>

        <section class="box">
          <div class="box-hdr">
            <div>
              <h3>ارسال نوتیفیکیشن به اپلیکیشن اندروید و کانال تلگرام</h3>
              <p>اعلان‌ها حتی وقتی اپ بسته است از طریق Cloudflare Worker → Firebase FCM v1 (دسته‌های ۴۰تایی) ارسال می‌شوند و همزمان به تلگرام هم می‌روند.</p>
            </div>
          </div>
          <form method="post" onsubmit="var b=this.querySelector('button[type=submit]');if(b){b.disabled=true;b.style.opacity='0.65';}">
            <?= auth_csrf_field() ?>
            <input type="hidden" name="action" value="admin_send_mobile_notification">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-bottom:12px;">
              <div><label style="font-size:12px;font-weight:600;display:block;margin-bottom:5px;">عنوان اعلان</label><input class="inp" type="text" name="notif_title" required placeholder="مثلاً: انتشار نسخه جدید v0.113.0"></div>
              <div><label style="font-size:12px;font-weight:600;display:block;margin-bottom:5px;">گروه هدف</label><select class="inp" name="notif_role"><option value="all">همه کاربران</option><option value="teacher">فقط دبیران</option><option value="admin">فقط مدیران</option></select></div>
              <div><label style="font-size:12px;font-weight:600;display:block;margin-bottom:5px;">مقصد کلیک روی اعلان</label><select class="inp" name="notif_action_type" id="notifActionTypeSel" onchange="var isApp=this.value==='app';document.getElementById('notifUrlWrap').style.display=isApp?'none':'block';document.getElementById('notifAppWrap').style.display=isApp?'block':'none';"><option value="url">باز کردن لینک سایت در مرورگر</option><option value="app">باز کردن صفحه داخل اپلیکیشن</option></select></div>
              <div id="notifUrlWrap"><label style="font-size:12px;font-weight:600;display:block;margin-bottom:5px;">لینک اختیاری (https://)</label><input class="inp" type="url" dir="ltr" name="notif_link" placeholder="https://ts.azmoongram.ir/"></div>
              <div id="notifAppWrap" style="display:none;"><label style="font-size:12px;font-weight:600;display:block;margin-bottom:5px;">صفحه مقصد در اپلیکیشن</label><select class="inp" name="notif_app_target"><option value="app://dashboard">صفحه اصلی / داشبورد اپ</option><option value="app://notifications">صندوق اعلان‌های اپ</option><option value="app://exams">آزمون‌ها و طراح سوال</option><option value="app://bank">بانک سوالات عمومی</option><option value="app://colleagues">همکاران و اشتراک‌گذاری</option><option value="app://plans">پلن و اشتراک</option><option value="app://settings">تنظیمات و پروفایل</option></select></div>
            </div>
            <div style="margin-bottom:12px;"><label style="font-size:12px;font-weight:600;display:block;margin-bottom:5px;">متن پیام</label><textarea class="inp" name="notif_body" rows="3" required placeholder="توضیحات پیام یا لینک دانلود نسخه جدید..."></textarea></div>
            <button type="submit" class="btn btn-pri" style="padding:10px 20px;">ارسال نوتیفیکیشن</button>
          </form>
          <?php if ($mobileSendReport): ?>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin-top:14px;">
              <div style="padding:10px;border-radius:10px;border:1px solid #10b981;background:var(--ui-surface-muted);font-size:12px;"><b>صندوق درون‌برنامه‌ای</b><div>ثبت و آماده تحویل</div></div>
              <div style="padding:10px;border-radius:10px;border:1px solid <?= !empty($mobileSendReport['worker']['ok']) ? '#10b981' : (!empty($mobileSendReport['worker']['attempted']) ? '#f43f5e' : 'var(--ui-border)') ?>;background:var(--ui-surface-muted);font-size:12px;"><b>Cloudflare Worker → FCM</b><div><?= !empty($mobileSendReport['worker']['attempted']) ? (!empty($mobileSendReport['worker']['ok']) ? ('ارسال شد: ' . (int)$mobileSendReport['worker']['sent'] . ' دستگاه (' . (int)$mobileSendReport['worker']['batches'] . ' دسته)') : auth_e((string)$mobileSendReport['worker']['error'])) : 'ارسال نشد' ?></div></div>
              <div style="padding:10px;border-radius:10px;border:1px solid <?= !empty($mobileSendReport['telegram']['ok']) ? '#0ea5e9' : (!empty($mobileSendReport['telegram']['attempted']) ? '#f43f5e' : 'var(--ui-border)') ?>;background:var(--ui-surface-muted);font-size:12px;"><b>تلگرام (از طریق کلودفلر)</b><div><?= !empty($mobileSendReport['telegram']['attempted']) ? (!empty($mobileSendReport['telegram']['ok']) ? 'ارسال شد به کانال/گروه' : auth_e((string)$mobileSendReport['telegram']['error'])) : 'تیک ارسال تلگرام خاموش است' ?></div></div>
            </div>
          <?php endif; ?>
        </section>

        <section class="box">
          <div class="box-hdr">
            <div>
              <h3>دسترسی نسخه گوشی، آپدیت اجباری، امنیت API و تنظیمات Cloudflare Worker</h3>
              <p>اگر نسخه کاربر کمتر از حداقل نسخه مجاز باشد، اپلیکیشن با خطای HTTP 426 مسدود شده و پنجره به‌روزرسانی اجباری نمایش داده می‌شود.</p>
            </div>
          </div>
          <form method="post">
            <?= auth_csrf_field() ?>
            <input type="hidden" name="action" value="admin_save_mobile_config">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;margin-bottom:14px;">
              <div><label style="font-size:12px;font-weight:600;display:block;margin-bottom:5px;">حداقل versionCode مجاز</label><input class="inp" type="number" dir="ltr" name="minAndroidVersionCode" value="<?= (int)$mCfg['minAndroidVersionCode'] ?>"></div>
              <div><label style="font-size:12px;font-weight:600;display:block;margin-bottom:5px;">آخرین versionCode منتشرشده</label><input class="inp" type="number" dir="ltr" name="latestAndroidVersionCode" value="<?= (int)$mCfg['latestAndroidVersionCode'] ?>"></div>
              <div><label style="font-size:12px;font-weight:600;display:block;margin-bottom:5px;">لینک دانلود آپدیت</label><input class="inp" type="url" dir="ltr" name="androidUpdateUrl" value="<?= auth_e((string)$mCfg['androidUpdateUrl']) ?>"></div>
              <div><label style="font-size:12px;font-weight:600;display:block;margin-bottom:5px;">مسیر پیش‌فرض ارسال</label><select class="inp" name="fcmDeliveryMode">
                <option value="worker" <?= $mActiveMode === 'worker' ? 'selected' : '' ?>>رله Cloudflare Worker (FCM v1 + تلگرام)</option>
                <option value="telegram" <?= $mActiveMode === 'telegram' ? 'selected' : '' ?>>فقط تلگرام (از طریق Cloudflare Worker)</option>
              </select></div>
            </div>
            <div style="margin-bottom:12px;"><label style="font-size:12px;font-weight:600;display:block;margin-bottom:5px;">پیام پنجره آپدیت اجباری</label><input class="inp" type="text" name="androidUpdateMessage" value="<?= auth_e((string)$mCfg['androidUpdateMessage']) ?>"></div>
            <div style="display:flex;gap:18px;flex-wrap:wrap;margin-bottom:16px;font-size:12.5px;">
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" name="forceUpdateEnabled" value="1" <?= !empty($mCfg['forceUpdateEnabled']) ? 'checked' : '' ?>>فعال‌سازی قفل آپدیت اجباری (HTTP 426)</label>
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" name="onlyOfficialAppId" value="1" <?= !empty($mCfg['onlyOfficialAppId']) ? 'checked' : '' ?>>فقط شناسه اپلیکیشن رسمی (com.blpsoftar.tarahsoal)</label>
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" name="requireAppSignature" value="1" <?= !empty($mCfg['requireAppSignature']) ? 'checked' : '' ?>>اجبار امضای امنیتی HMAC-SHA256</label>
              <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" name="telegramRelayEnabled" value="1" <?= !empty($mCfg['telegramRelayEnabled']) ? 'checked' : '' ?>>فعال‌سازی ارسال همزمان به تلگرام (پیش‌فرض روی Cloudflare Worker)</label>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-bottom:14px;">
              <div><label style="font-size:12px;font-weight:600;display:block;margin-bottom:5px;">آدرس Cloudflare Worker (https://)</label><input class="inp" type="url" dir="ltr" name="fcmWorkerUrl" value="<?= auth_e((string)$mCfg['fcmWorkerUrl']) ?>" placeholder="https://tarahsoal-fcm.yourname.workers.dev/send"></div>
              <div><label style="font-size:12px;font-weight:600;display:block;margin-bottom:5px;">کلید مشترک Worker (اختیاری برای تغییر)</label><input class="inp" type="password" dir="ltr" name="fcmWorkerSecret" placeholder="<?= $mCfg['fcmWorkerSecret'] !== '' ? 'ثبت شده — برای تغییر وارد کنید' : 'X-Worker-Secret' ?>"></div>
              <div><label style="font-size:12px;font-weight:600;display:block;margin-bottom:5px;">Telegram Chat ID (کانال یا گروه)</label><input class="inp" type="text" dir="ltr" name="telegramChatId" value="<?= auth_e((string)$mCfg['telegramChatId']) ?>" placeholder="@channel_name یا -100..."></div>
              <div><label style="font-size:12px;font-weight:600;display:block;margin-bottom:5px;">کلید HMAC اختصاصی اپ (برای تغییر)</label><input class="inp" type="password" dir="ltr" name="appSignatureSecret" placeholder="<?= $mCfg['appSignatureSecret'] !== '' ? 'ثبت شده — برای تغییر وارد کنید' : 'خالی = بدون تغییر' ?>"></div>
            </div>
            <button type="submit" class="btn btn-pri" style="padding:10px 22px;">ذخیره تنظیمات اپلیکیشن</button>
          </form>
        </section>

        <section class="box">
          <div class="box-hdr">
            <div>
              <h3>تاریخچه نوتیفیکیشن‌های ارسال‌شده</h3>
              <p style="font-variant-numeric:tabular-nums;">
                نمایش <b id="nhShownCount"><?= jalali_digits_fa((string)$mStatTotal) ?></b> از <?= jalali_digits_fa((string)$mStatTotal) ?> اعلان · نمایش کارتی فشرده
              </p>
            </div>
            <button type="button" class="btn" id="nhResetBtn" style="display:none;padding:6px 12px;font-size:11.5px;">پاک کردن فیلترها</button>
          </div>

          <div class="notif-stats-grid">
            <div class="notif-stat-tile">
              <small>کل اعلان‌های ثبت‌شده</small>
              <strong style="color:var(--ui-text);"><?= jalali_digits_fa((string)$mStatTotal) ?></strong>
            </div>
            <div class="notif-stat-tile">
              <small>تحویل موفق FCM</small>
              <strong style="color:#7C62E8;"><?= jalali_digits_fa((string)$mStatFcm) ?></strong>
            </div>
            <div class="notif-stat-tile">
              <small>ارسال موفق تلگرام</small>
              <strong style="color:#0D9468;"><?= jalali_digits_fa((string)$mStatTg) ?></strong>
            </div>
            <div class="notif-stat-tile">
              <small>اعلان‌های دارای خطا</small>
              <strong style="color:<?= $mStatErr > 0 ? '#E55365' : 'var(--ui-text-muted)' ?>;"><?= jalali_digits_fa((string)$mStatErr) ?></strong>
            </div>
          </div>

          <?php if (!empty($mNotifs)):
            $chartItems = array_reverse(array_slice($mNotifs, 0, 12));
            $maxChartTotal = 1;
            foreach ($chartItems as $_ci) {
              $_tot = (int)($_ci['fcm_sent'] ?? 0) + ((string)($_ci['telegram_status'] ?? '') === 'sent' ? 1 : 0) + (int)($_ci['fcm_failed'] ?? 0) + ((string)($_ci['telegram_status'] ?? '') === 'failed' ? 1 : 0);
              if ($_tot > $maxChartTotal) $maxChartTotal = $_tot;
            }
          ?>
            <div class="notif-chart-box">
              <div class="notif-chart-head">
                <b style="color:var(--ui-text);font-size:12.5px;">نمودار تحویل ۱۲ اعلان اخیر</b>
                <div class="notif-chart-legend">
                  <span><i style="background:#7C62E8;"></i>FCM موفق</span>
                  <span><i style="background:#10B981;"></i>تلگرام</span>
                  <span><i style="background:#E55365;"></i>خطا</span>
                </div>
              </div>
              <div class="notif-bars">
                <?php foreach ($chartItems as $_ci):
                  $_id = (int)$_ci['id'];
                  $_t = (string)$_ci['title'];
                  $_b = (string)$_ci['body'];
                  $_r = (string)($_ci['target_role'] ?? 'all');
                  $_rFa = $_r === 'all' ? 'همه کاربران' : ($_r === 'teacher' ? 'معلمان' : 'مدیران');
                  $_l = (string)($_ci['link_url'] ?? '');
                  $_f = (int)($_ci['fcm_sent'] ?? 0);
                  $_fl = (int)($_ci['fcm_failed'] ?? 0);
                  $_bt = (int)($_ci['worker_batches'] ?? 0);
                  $_tg = (string)($_ci['telegram_status'] ?? 'skipped');
                  $_tgE = (string)($_ci['telegram_error'] ?? '');
                  $_dt = auth_format_jalali_datetime((string)($_ci['created_at'] ?? ''));
                  $_tgOk = $_tg === 'sent' ? 1 : 0;
                  $_errCnt = $_fl + ($_tg === 'failed' ? 1 : 0);
                  $_sum = $_f + $_tgOk + $_errCnt;
                  $_hFcm = $_f > 0 ? max(6, (int)round(($_f / $maxChartTotal) * 68)) : 0;
                  $_hTg = $_tgOk > 0 ? max(6, (int)round(($_tgOk / $maxChartTotal) * 68)) : 0;
                  $_hErr = $_errCnt > 0 ? max(6, (int)round(($_errCnt / $maxChartTotal) * 68)) : 0;
                  $_lbl = mb_strlen($_t, 'UTF-8') > 8 ? mb_substr($_t, 0, 8, 'UTF-8') . '…' : $_t;
                ?>
                  <button type="button" class="notif-bar-col" title="<?= auth_e($_t) ?>"
                    data-nh-detail="1"
                    data-id="<?= $_id ?>"
                    data-title="<?= auth_e($_t) ?>"
                    data-body="<?= auth_e($_b) ?>"
                    data-role-fa="<?= auth_e($_rFa) ?>"
                    data-date="<?= auth_e($_dt) ?>"
                    data-link="<?= auth_e($_l) ?>"
                    data-fcm="<?= $_f ?>"
                    data-fail="<?= $_fl ?>"
                    data-batch="<?= $_bt ?>"
                    data-tg="<?= auth_e($_tg) ?>"
                    data-tg-err="<?= auth_e($_tgE) ?>">
                    <span class="notif-bar-val"><?= jalali_digits_fa((string)$_sum) ?></span>
                    <div class="notif-bar-stack">
                      <?php if ($_hFcm > 0): ?><span class="notif-bar-seg" style="height:<?= $_hFcm ?>px;background:#7C62E8;"></span><?php endif; ?>
                      <?php if ($_hTg > 0): ?><span class="notif-bar-seg" style="height:<?= $_hTg ?>px;background:#10B981;"></span><?php endif; ?>
                      <?php if ($_hErr > 0): ?><span class="notif-bar-seg" style="height:<?= $_hErr ?>px;background:#E55365;"></span><?php endif; ?>
                    </div>
                    <span class="notif-bar-lbl"><?= auth_e($_lbl) ?></span>
                  </button>
                <?php endforeach; ?>
              </div>
            </div>
          <?php endif; ?>

          <div class="notif-toolbar">
            <input type="text" class="inp" id="nhSearchInp" placeholder="جستجو در عنوان یا متن اعلان..." style="flex:1 1 260px;min-width:200px;">
            <div class="notif-seg" id="nhRoleSeg">
              <button type="button" class="active" data-role="any">همه مخاطبان</button>
              <button type="button" data-role="all">همه کاربران</button>
              <button type="button" data-role="teacher">معلمان</button>
              <button type="button" data-role="admin">مدیران</button>
            </div>
            <div class="notif-seg" id="nhChSeg">
              <button type="button" class="active" data-ch="any">همه وضعیت‌ها</button>
              <button type="button" data-ch="fcm">FCM موفق</button>
              <button type="button" data-ch="telegram">تلگرام</button>
              <button type="button" data-ch="error">دارای خطا</button>
            </div>
          </div>

          <div class="notif-feed" id="nhFeed">
            <?php if (empty($mNotifs)): ?>
              <div style="grid-column:1 / -1;text-align:center;color:var(--ui-text-muted);padding:34px 16px;border-radius:14px;border:1px dashed var(--ui-border);background:var(--ui-surface-muted);">هنوز نوتیفیکیشنی ارسال نشده است.</div>
            <?php else: foreach ($mNotifs as $mn):
              $mnId = (int)$mn['id'];
              $mnTitle = (string)$mn['title'];
              $mnBody = (string)$mn['body'];
              $mnRole = (string)($mn['target_role'] ?? 'all');
              $mnRoleFa = $mnRole === 'all' ? 'همه کاربران' : ($mnRole === 'teacher' ? 'معلمان' : 'مدیران');
              $mnLink = panel_sanitize_notif_target((string)($mn['link_url'] ?? ''));
              $mnSafeLink = preg_match('#^https?://#i', $mnLink) ? $mnLink : '';
              $mnIsAppLink = (strpos($mnLink, 'app://') === 0);
              $mnFcm = (int)($mn['fcm_sent'] ?? 0);
              $mnFail = (int)($mn['fcm_failed'] ?? 0);
              $mnBatch = (int)($mn['worker_batches'] ?? 0);
              $mnTg = (string)($mn['telegram_status'] ?? 'skipped');
              $mnTgErr = (string)($mn['telegram_error'] ?? '');
              $mnHasErr = ($mnFail > 0 || $mnTg === 'failed') ? '1' : '0';
              $mnDate = auth_format_jalali_datetime((string)($mn['created_at'] ?? ''));
            ?>
              <article class="nh-card nh-row"
                  data-role="<?= auth_e($mnRole) ?>"
                  data-fcm="<?= $mnFcm > 0 ? '1' : '0' ?>"
                  data-tg="<?= $mnTg === 'sent' ? '1' : '0' ?>"
                  data-err="<?= $mnHasErr ?>"
                  data-search="<?= auth_e(mb_strtolower($mnTitle . ' ' . $mnBody, 'UTF-8')) ?>">
                <div class="nh-card-head">
                  <div class="nh-app-ic" aria-hidden="true"><?= auth_icon('bell', 17) ?></div>
                  <div class="nh-head-meta">
                    <div class="nh-title-row">
                      <span class="nh-app-tag">طراح سوال</span>
                      <span class="nh-time" dir="rtl"><?= auth_e($mnDate) ?></span>
                    </div>
                    <h4 class="nh-title" title="<?= auth_e($mnTitle) ?>"><?= auth_e($mnTitle) ?></h4>
                  </div>
                </div>

                <div class="nh-body" title="<?= auth_e($mnBody) ?>"><?= auth_e($mnBody) ?></div>

                <?php if ($mnSafeLink !== ''): ?>
                  <div class="nh-link-wrap">
                    <a href="<?= auth_e($mnSafeLink) ?>" target="_blank" rel="noopener noreferrer" dir="ltr" class="btn btn-soft nh-link-btn" title="<?= auth_e($mnSafeLink) ?>"><?= auth_icon('external-link', 12) ?><span><?= auth_e($mnSafeLink) ?></span></a>
                  </div>
                <?php elseif ($mnIsAppLink): ?>
                  <div class="nh-link-wrap">
                    <span class="nh-chip lilac"><?= auth_icon('smartphone', 12) ?><span>اپ: <?= auth_e(panel_notif_target_label($mnLink)) ?></span></span>
                  </div>
                <?php endif; ?>

                <div class="nh-foot">
                  <div class="nh-chips">
                    <span class="nh-chip role"><?= auth_e($mnRoleFa) ?></span>
                    <span class="nh-chip <?= $mnFcm > 0 ? 'lilac' : '' ?>">FCM: <?= jalali_digits_fa((string)$mnFcm) ?></span>
                    <?php if ($mnFail > 0): ?>
                      <span class="nh-chip err">خطا: <?= jalali_digits_fa((string)$mnFail) ?></span>
                    <?php endif; ?>
                    <span class="nh-chip <?= $mnTg === 'sent' ? 'ok' : ($mnTg === 'failed' ? 'err' : '') ?>">تلگرام: <?= $mnTg === 'sent' ? 'موفق' : ($mnTg === 'failed' ? 'خطا' : 'خاموش') ?></span>
                  </div>

                  <div class="nh-actions">
                    <button type="button" class="btn"
                      data-nh-detail="1"
                      data-id="<?= $mnId ?>"
                      data-title="<?= auth_e($mnTitle) ?>"
                      data-body="<?= auth_e($mnBody) ?>"
                      data-role-fa="<?= auth_e($mnRoleFa) ?>"
                      data-date="<?= auth_e($mnDate) ?>"
                      data-link="<?= auth_e($mnLink) ?>"
                      data-fcm="<?= $mnFcm ?>"
                      data-fail="<?= $mnFail ?>"
                      data-batch="<?= $mnBatch ?>"
                      data-tg="<?= auth_e($mnTg) ?>"
                      data-tg-err="<?= auth_e($mnTgErr) ?>"><?= auth_icon('eye', 13) ?><span>جزئیات</span></button>
                    <form method="post" data-confirm-title="ارسال مجدد اعلان؟" data-confirm-desc="این اعلان دوباره از طریق Cloudflare Worker و کانال‌های فعال ارسال خواهد شد." data-confirm-btn="ارسال مجدد">
                      <?= auth_csrf_field() ?>
                      <input type="hidden" name="action" value="admin_resend_mobile_notification">
                      <input type="hidden" name="notif_id" value="<?= $mnId ?>">
                      <button type="submit" class="btn btn-pri"><?= auth_icon('upload', 13) ?><span>ارسال مجدد</span></button>
                    </form>
                    <form method="post" data-confirm-title="حذف اعلان از تاریخچه؟" data-confirm-desc="اعلان انتخاب‌شده از تاریخچه و صندوق درون‌برنامه‌ای حذف می‌شود." data-confirm-btn="حذف اعلان">
                      <?= auth_csrf_field() ?>
                      <input type="hidden" name="action" value="admin_delete_mobile_notification">
                      <input type="hidden" name="notif_id" value="<?= $mnId ?>">
                      <button type="submit" class="btn btn-danger"><?= auth_icon('trash', 13) ?><span>حذف</span></button>
                    </form>
                  </div>
                </div>
              </article>
            <?php endforeach; endif; ?>
            <div id="nhEmptyRow" style="display:none;grid-column:1 / -1;text-align:center;color:var(--ui-text-muted);padding:30px;border-radius:14px;border:1px dashed var(--ui-border);background:var(--ui-surface-muted);">اعلانی با این جستجو یا فیلتر یافت نشد.</div>
          </div>
        </section>

        <div class="notif-modal-ov" id="nhDetailModal">
          <div class="notif-modal-card">
            <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;border-bottom:1px solid var(--ui-border);padding-bottom:12px;margin-bottom:12px;">
              <div>
                <h4 id="nhMdTitle" style="margin:0;font-size:15px;font-weight:700;"></h4>
                <div id="nhMdMeta" style="font-size:11.5px;color:var(--ui-text-muted);margin-top:4px;font-variant-numeric:tabular-nums;"></div>
              </div>
              <button type="button" class="icon-btn" id="nhMdClose" aria-label="بستن"><?= auth_icon('x', 16) ?></button>
            </div>
            <div id="nhMdBody" style="background:var(--ui-surface-muted);border:1px solid var(--ui-border);border-radius:12px;padding:12px;font-size:13px;line-height:1.7;white-space:pre-wrap;margin-bottom:12px;"></div>
            <div id="nhMdLinkWrap" style="display:none;margin-bottom:12px;"><a id="nhMdLink" href="#" target="_blank" rel="noopener noreferrer" dir="ltr" style="font-size:12px;color:var(--ui-primary);word-break:break-all;"></a></div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:12px;margin-bottom:14px;font-variant-numeric:tabular-nums;">
              <div style="padding:10px;border-radius:10px;background:var(--ui-surface-muted);border:1px solid var(--ui-border);"><div style="color:var(--ui-text-muted);font-size:11px;">صندوق داخلی</div><div style="font-weight:700;color:#108a5f;margin-top:3px;">ثبت‌شده</div></div>
              <div style="padding:10px;border-radius:10px;background:var(--ui-surface-muted);border:1px solid var(--ui-border);"><div style="color:var(--ui-text-muted);font-size:11px;">FCM کلودفلر</div><div id="nhMdFcm" style="font-weight:700;margin-top:3px;"></div></div>
              <div style="padding:10px;border-radius:10px;background:var(--ui-surface-muted);border:1px solid var(--ui-border);"><div style="color:var(--ui-text-muted);font-size:11px;">تلگرام</div><div id="nhMdTg" style="font-weight:700;margin-top:3px;"></div></div>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;">
              <button type="button" class="btn" id="nhMdClose2">بستن</button>
            </div>
          </div>
        </div>
        <script>
        (function(){
          var q = document.getElementById('nhSearchInp');
          var roleSeg = document.getElementById('nhRoleSeg');
          var chSeg = document.getElementById('nhChSeg');
          var resetBtn = document.getElementById('nhResetBtn');
          var shownEl = document.getElementById('nhShownCount');
          var emptyRow = document.getElementById('nhEmptyRow');
          var rows = Array.prototype.slice.call(document.querySelectorAll('.nh-row'));
          var rFilt = 'any', cFilt = 'any';
          function toFa(n){ return String(n).replace(/\\d/g, function(d){ return '۰۱۲۳۴۵۶۷۸۹'[d]; }); }
          function applyFilt(){
            var term = q ? q.value.trim().toLowerCase() : '';
            var vis = 0;
            rows.forEach(function(tr){
              var ok = true;
              if (rFilt !== 'any' && tr.getAttribute('data-role') !== rFilt) ok = false;
              if (cFilt === 'fcm' && tr.getAttribute('data-fcm') !== '1') ok = false;
              if (cFilt === 'telegram' && tr.getAttribute('data-tg') !== '1') ok = false;
              if (cFilt === 'error' && tr.getAttribute('data-err') !== '1') ok = false;
              if (term && (tr.getAttribute('data-search') || '').indexOf(term) === -1) ok = false;
              tr.style.display = ok ? '' : 'none';
              if (ok) vis++;
            });
            if (shownEl) shownEl.textContent = toFa(vis);
            if (emptyRow) emptyRow.style.display = (rows.length > 0 && vis === 0) ? '' : 'none';
            if (resetBtn) resetBtn.style.display = (term || rFilt !== 'any' || cFilt !== 'any') ? '' : 'none';
          }
          if (q) q.addEventListener('input', applyFilt);
          if (roleSeg) roleSeg.addEventListener('click', function(e){
            var b = e.target.closest('button'); if (!b) return;
            rFilt = b.getAttribute('data-role');
            roleSeg.querySelectorAll('button').forEach(function(x){ x.classList.toggle('active', x === b); });
            applyFilt();
          });
          if (chSeg) chSeg.addEventListener('click', function(e){
            var b = e.target.closest('button'); if (!b) return;
            cFilt = b.getAttribute('data-ch');
            chSeg.querySelectorAll('button').forEach(function(x){ x.classList.toggle('active', x === b); });
            applyFilt();
          });
          if (resetBtn) resetBtn.addEventListener('click', function(){
            if (q) q.value = '';
            rFilt = 'any'; cFilt = 'any';
            roleSeg.querySelectorAll('button').forEach(function(x, i){ x.classList.toggle('active', i === 0); });
            chSeg.querySelectorAll('button').forEach(function(x, i){ x.classList.toggle('active', i === 0); });
            applyFilt();
          });
          var ov = document.getElementById('nhDetailModal');
          function closeMd(){ if (ov) ov.classList.remove('open'); }
          var c1 = document.getElementById('nhMdClose'), c2 = document.getElementById('nhMdClose2');
          if (c1) c1.addEventListener('click', closeMd);
          if (c2) c2.addEventListener('click', closeMd);
          if (ov) ov.addEventListener('click', function(e){ if (e.target === ov) closeMd(); });
          document.querySelectorAll('[data-nh-detail]').forEach(function(btn){
            btn.addEventListener('click', function(){
              document.getElementById('nhMdTitle').textContent = btn.getAttribute('data-title') || '';
              document.getElementById('nhMdMeta').textContent = (btn.getAttribute('data-date') || '') + ' · ' + (btn.getAttribute('data-role-fa') || '');
              document.getElementById('nhMdBody').textContent = btn.getAttribute('data-body') || '';
              var fcm = Number(btn.getAttribute('data-fcm') || 0), fail = Number(btn.getAttribute('data-fail') || 0), bt = Number(btn.getAttribute('data-batch') || 0);
              document.getElementById('nhMdFcm').textContent = toFa(fcm) + ' موفق' + (fail > 0 ? ' · ' + toFa(fail) + ' خطا' : '') + (bt > 0 ? ' (' + toFa(bt) + ' دسته)' : '');
              var tg = btn.getAttribute('data-tg') || 'skipped', tgErr = btn.getAttribute('data-tg-err') || '';
              document.getElementById('nhMdTg').textContent = tg === 'sent' ? 'ارسال شد' : (tg === 'failed' ? ('خطا: ' + (tgErr || 'نامشخص')) : 'غیرفعال');
              var lnk = (btn.getAttribute('data-link') || '').trim();
              var lw = document.getElementById('nhMdLinkWrap'), la = document.getElementById('nhMdLink');
              var appLabels = { 'app://dashboard': 'صفحه اصلی اپلیکیشن', 'app://home': 'صفحه اصلی اپلیکیشن', 'app://notifications': 'صندوق اعلان‌ها', 'app://exams': 'آزمون‌ها و طراح سوال', 'app://builder': 'آزمون‌ها و طراح سوال', 'app://bank': 'بانک سوالات عمومی', 'app://colleagues': 'همکاران و اشتراک‌گذاری', 'app://plans': 'پلن و اشتراک', 'app://settings': 'تنظیمات و پروفایل', 'app://profile': 'تنظیمات و پروفایل' };
              if (/^https?:\\/\\//i.test(lnk)) { la.href = lnk; la.style.pointerEvents = ''; la.setAttribute('dir', 'ltr'); la.textContent = lnk; lw.style.display = 'block'; }
              else if (/^app:\\/\\//i.test(lnk)) { la.removeAttribute('href'); la.style.pointerEvents = 'none'; la.setAttribute('dir', 'rtl'); la.textContent = 'باز کردن در اپلیکیشن: ' + (appLabels[lnk.toLowerCase()] || 'صفحه اصلی'); lw.style.display = 'block'; }
              else { lw.style.display = 'none'; }
              if (ov) ov.classList.add('open');
            });
          });
        })();
        </script>

      <?php elseif ($tab === 'admin' && $isAdmin): ?>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
          <div style="display:inline-flex;gap:6px;padding:5px;border-radius:12px;background:var(--ui-surface-muted);border:1px solid var(--ui-border);">
            <a href="panel.php?tab=admin" class="btn btn-pri" style="padding:7px 14px;">معلمان، آزمون‌ها و بانک عمومی</a>
            <a href="panel.php?tab=mobile_app" class="btn" style="padding:7px 14px;"><?= auth_icon('smartphone', 14) ?><span>اپلیکیشن و نوتیفیکیشن</span></a>
            <a href="panel.php?tab=landing_themes" class="btn" style="padding:7px 14px;">مدیریت صفحه اصلی (۶ تم)</a>
            <a href="panel.php?tab=backups" class="btn" style="padding:7px 14px;"><?= auth_icon('hard-drive', 14) ?><span>پشتیبان‌گیری و بازیابی</span></a>
          </div>
          <a href="home.php" target="_blank" class="btn" style="padding:7px 14px;"><?= auth_icon('globe', 14) ?><span>مشاهده زنده صفحه اصلی</span></a>
        </div>
        <section class="kpi-grid">
          <div class="kpi"><div><small>کل کاربران ثبت‌نامی</small><strong><?= jalali_digits_fa((string)$adminStats['users']) ?></strong></div><div class="kpi-ic"><?= auth_icon('users', 19) ?></div></div>
          <div class="kpi"><div><small>کل آزمون‌های سامانه</small><strong><?= jalali_digits_fa((string)$adminStats['exams']) ?></strong></div><div class="kpi-ic"><?= auth_icon('file-text', 19) ?></div></div>
          <div class="kpi"><div><small>مجموع کل سوالات</small><strong><?= jalali_digits_fa((string)$adminStats['questions']) ?></strong></div><div class="kpi-ic"><?= auth_icon('clipboard-list', 19) ?></div></div>
          <div class="kpi"><div><small>بانک‌های سوال عمومی</small><strong><?= jalali_digits_fa((string)$adminStats['public']) ?></strong></div><div class="kpi-ic"><?= auth_icon('globe', 19) ?></div></div>
        </section>

        <section class="box">
          <div class="box-hdr">
            <div><h3>ساخت بانک سوال عمومی جدید</h3><p>آزمونی که اینجا بسازید به‌صورت عمومی برای همه دبیران سامانه در دسترس خواهد بود.</p></div>
          </div>
          <form method="post" class="form-row">
            <?= auth_csrf_field() ?>
            <input type="hidden" name="action" value="quick_create_exam">
            <input type="hidden" name="make_public" value="1">
            <div><input class="inp" type="text" name="title" placeholder="عنوان بانک سوال عمومی جدید..." required></div>
            <div><input class="inp" type="text" name="course_name" placeholder="نام درس..."></div>
            <div style="flex:0 0 auto;"><button type="submit" class="btn btn-pri" style="padding:9px 16px;"><?= auth_icon('plus', 14) ?><span>ایجاد بانک عمومی</span></button></div>
          </form>
        </section>

        <?php if ($inspectedUser): ?>
          <section class="box" style="border-color:var(--ui-primary);">
            <div class="box-hdr">
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                <?= auth_render_user_avatar($inspectedUser, 42) ?>
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <h3 style="margin:0;">آزمون‌ها و بانک سوال «<?= auth_e(auth_user_full_name($inspectedUser)) ?>»</h3>
                    <?= auth_teacher_plan_badge((string)($inspectedUser['plan'] ?? 'free'), (string)($inspectedUser['role'] ?? 'teacher')) ?>
                  </div>
                  <p>نام کاربری: <?= auth_e($inspectedUser['username'] ?: '—') ?> · موبایل: <?= auth_e($inspectedUser['mobile'] ?: '—') ?> · کد ملی: <?= auth_e($inspectedUser['national_code'] ?: '—') ?></p>
                </div>
              </div>
              <a href="panel.php?tab=admin" class="btn"><?= auth_icon('x', 14) ?><span>بستن</span></a>
            </div>
            <p style="font-size:12.5px;font-weight:600;margin:0 0 10px;color:var(--ui-text-muted);">آزمون‌های این معلم: <?= jalali_digits_fa((string)$inspectedExamsPg['total_items']) ?> آزمون</p>
            <?php if ($inspectedExamsPg['total_items'] > 0): ?>
              <div class="tbl-wrap"><table class="tbl exam-list-tbl">
                <thead><tr><th style="width:42px;text-align:center;">#</th><th>عنوان آزمون</th><th style="width:82px;text-align:center;">سوال</th><th style="width:90px;">وضعیت</th><th>خروجی و عملیات</th></tr></thead>
                <tbody>
                <?php foreach ($inspectedExamsPg['items'] as $iIdx => $iex): ?>
                  <tr>
                    <td style="text-align:center;color:var(--ui-text-muted);"><?= jalali_digits_fa((string)($inspectedExamsPg['start_index'] + $iIdx)) ?></td>
                    <td>
                      <div class="ex-title-main"><?= auth_e(auth_format_persian_title_digits($iex['title'])) ?></div>
                      <div class="ex-sub-tags"><span><?= jalali_digits_fa((string)($iex['usage_count'] ?? 0)) ?> بار استفاده</span></div>
                    </td>
                    <td style="text-align:center;font-weight:700;"><?= jalali_digits_fa((string)($iex['q_count'] ?? 0)) ?></td>
                    <td><span class="status-txt <?= !empty($iex['is_public']) ? 'pub' : '' ?>"><?= !empty($iex['is_public']) ? 'عمومی' : 'شخصی' ?></span></td>
                    <td>
                      <div class="row-actions">
                        <a href="panel.php?tab=builder&exam_id=<?= (int)$iex['id'] ?>" class="act-ic act-pri" data-tip="طراحی و ویرایش سوال" aria-label="طراحی و ویرایش سوال"><?= auth_icon('pen-line', 15) ?></a>
                        <a href="export_word.php?exam_id=<?= (int)$iex['id'] ?>" class="act-ic act-sky" data-tip="دانلود خروجی Word (.docx)" aria-label="دانلود خروجی Word"><?= auth_icon('file-word', 16) ?></a>
                        <button type="button" class="act-ic act-rose" data-tip="دانلود خروجی PDF" aria-label="دانلود خروجی PDF" onclick="tarrahPanelDownloadPdf(<?= (int)$iex['id'] ?>, this)"><?= auth_icon('file-pdf', 16) ?></button>
                        <form method="post" style="display:inline;">
                          <?= auth_csrf_field() ?>
                          <input type="hidden" name="action" value="admin_toggle_public">
                          <input type="hidden" name="exam_id" value="<?= (int)$iex['id'] ?>">
                          <input type="hidden" name="inspect_user" value="<?= (int)$inspectedUser['id'] ?>">
                          <input type="hidden" name="return_query" value="<?= auth_e($currentReturnQuery) ?>">
                          <input type="hidden" name="is_public" value="<?= !empty($iex['is_public']) ? '0' : '1' ?>">
                          <button type="submit" class="act-ic <?= !empty($iex['is_public']) ? 'act-amber' : 'act-emerald' ?>" data-tip="<?= !empty($iex['is_public']) ? 'خصوصی کردن آزمون' : 'عمومی کردن آزمون' ?>" aria-label="<?= !empty($iex['is_public']) ? 'خصوصی کردن آزمون' : 'عمومی کردن آزمون' ?>"><?= auth_icon(!empty($iex['is_public']) ? 'lock' : 'globe', 14) ?></button>
                        </form>
                        <form method="post" data-confirm-title="حذف آزمون «<?= auth_e(auth_format_persian_title_digits($iex['title'])) ?>»؟" data-confirm-desc="تمام سوالات و اطلاعات این آزمون به‌صورت کامل از سیستم حذف خواهد شد و قابل بازگشت نیست." data-confirm-btn="حذف آزمون" style="display:inline;">
                          <?= auth_csrf_field() ?>
                          <input type="hidden" name="action" value="admin_delete_exam">
                          <input type="hidden" name="exam_id" value="<?= (int)$iex['id'] ?>">
                          <input type="hidden" name="inspect_user" value="<?= (int)$inspectedUser['id'] ?>">
                          <input type="hidden" name="return_query" value="<?= auth_e($currentReturnQuery) ?>">
                          <button type="submit" class="act-ic act-rose" data-tip="حذف آزمون" aria-label="حذف آزمون"><?= auth_icon('trash', 14) ?></button>
                        </form>
                      </div>
                    </td>
                  </tr>
                <?php endforeach; ?>
                </tbody>
              </table></div>
              <?= auth_render_pagination($inspectedExamsPg, 'panel.php', 'آزمون') ?>
            <?php endif; ?>
          </section>
        <?php endif; ?>

        <section class="box">
          <div class="box-hdr">
            <div>
              <h3>فهرست معلمان و وضعیت اشتراک (<?= jalali_digits_fa((string)count($adminUsers)) ?> کاربر)</h3>
              <p>مشخصات هر معلم، نوع پلن (عادی رایگان / حرفه‌ای / ویژه)، میزان استفاده از سوالات و تفکیک بانک‌ها</p>
            </div>
          </div>
          <?php $adminUsersPg = auth_paginate_array($adminUsers, 'p_usr', 'pp_usr', 20); ?>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>معلم / کاربر</th><th>نوع پلن</th><th>موبایل / ایمیل</th><th>آزمون / سوال / استفاده</th><th>تنظیم پلن و فضا</th><th>عملیات</th></tr></thead>
            <tbody>
              <?php foreach ($adminUsersPg['items'] as $au): ?>
                <tr>
                  <td>
                    <div style="display:flex;align-items:center;gap:8px;">
                      <?= auth_render_user_avatar($au, 32) ?>
                      <div><b style="font-weight:600;"><?= auth_e(auth_user_full_name($au)) ?></b><div style="font-size:11px;color:var(--ui-text-muted);" dir="ltr"><?= auth_e($au['username'] ?: ($au['national_code'] ?: '—')) ?></div></div>
                    </div>
                  </td>
                  <td><?= auth_teacher_plan_badge((string)($au['plan'] ?? 'free'), (string)($au['role'] ?? 'teacher')) ?></td>
                  <td dir="ltr" style="text-align:right;"><?= auth_e($au['mobile'] ?: ($au['email'] ?: '—')) ?></td>
                  <td><?= jalali_digits_fa((string)$au['exam_count']) ?> آزمون · <?= jalali_digits_fa((string)$au['q_count']) ?> سوال · <b><?= jalali_digits_fa((string)($au['total_usage'] ?? 0)) ?></b> استفاده</td>
                  <td>
                    <?php if (($au['role'] ?? '') === 'super_admin'): ?>
                      <span class="status-txt">مدیر کل</span>
                    <?php else: ?>
                      <?php $auQuotaMb = max(10, (int)round(((int)($au['storage_quota_bytes'] ?? TARRAH_DEFAULT_QUOTA_BYTES)) / (1024 * 1024))); ?>
                      <form method="post" style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                        <?= auth_csrf_field() ?>
                        <input type="hidden" name="action" value="admin_set_plan">
                        <input type="hidden" name="user_id" value="<?= (int)$au['id'] ?>">
                        <select class="inp" name="plan" style="width:98px;padding:5px 8px;font-size:11.5px;">
                          <option value="free" <?= ($au['plan'] ?? 'free') === 'free' ? 'selected' : '' ?>>رایگان</option>
                          <option value="pro" <?= ($au['plan'] ?? 'free') === 'pro' ? 'selected' : '' ?>>حرفه‌ای</option>
                          <option value="vip" <?= ($au['plan'] ?? 'free') === 'vip' ? 'selected' : '' ?>>ویژه</option>
                        </select>
                        <select class="inp" name="storage_quota_mb" style="width:112px;padding:5px 8px;font-size:11.5px;">
                          <option value="10" <?= $auQuotaMb <= 10 ? 'selected' : '' ?>>۱۰ مگابایت</option>
                          <option value="50" <?= ($auQuotaMb > 10 && $auQuotaMb <= 50) ? 'selected' : '' ?>>۵۰ مگابایت</option>
                          <option value="100" <?= ($auQuotaMb > 50 && $auQuotaMb <= 100) ? 'selected' : '' ?>>۱۰۰ مگابایت</option>
                          <option value="250" <?= ($auQuotaMb > 100 && $auQuotaMb <= 250) ? 'selected' : '' ?>>۲۵۰ مگابایت</option>
                          <option value="500" <?= ($auQuotaMb > 250 && $auQuotaMb <= 500) ? 'selected' : '' ?>>۵۰۰ مگابایت</option>
                          <option value="1024" <?= $auQuotaMb > 500 ? 'selected' : '' ?>>۱ گیگابایت</option>
                        </select>
                        <button type="submit" class="btn btn-soft" style="padding:5px 9px;font-size:11.5px;">ذخیره</button>
                      </form>
                    <?php endif; ?>
                  </td>
                  <td><div class="row-actions"><a href="panel.php?tab=admin&inspect_user=<?= (int)$au['id'] ?>" class="act-ic act-pri" data-tip="مشاهده سوالات و آزمون‌های معلم" aria-label="مشاهده سوالات"><?= auth_icon('eye', 15) ?></a></div></td>
                </tr>
              <?php endforeach; ?>
            </tbody>
          </table></div>
          <?= auth_render_pagination($adminUsersPg, 'panel.php', 'کاربر') ?>
        </section>

        <section class="box">
          <div class="box-hdr">
            <div>
              <h3>بررسی و فیلتر آزمون‌ها و بانک‌های سوال سامانه</h3>
              <p>آزمون‌ها و بانک‌ها را بر اساس جستجو، نویسنده، وضعیت انتشار و میزان استفاده فیلتر و به‌صورت تکی یا گروهی مدیریت کنید.</p>
            </div>
          </div>
          <form method="get" class="filter-bar" style="margin-bottom:16px;">
            <input type="hidden" name="tab" value="admin">
            <div>
              <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:5px;color:var(--ui-text-muted);">جستجو در عنوان یا درس</label>
              <input class="inp" type="text" name="q" value="<?= auth_e($adminSearchQ) ?>" placeholder="جستجو..." style="padding:7px 10px;font-size:12px;">
            </div>
            <div>
              <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:5px;color:var(--ui-text-muted);">نویسنده / معلم</label>
              <select class="inp" name="filter_user" style="padding:7px 10px;font-size:12px;">
                <option value="0">همه معلمان و مدیران</option>
                <?php foreach ($adminUsers as $fu): ?>
                  <option value="<?= (int)$fu['id'] ?>" <?= $adminFilterUser === (int)$fu['id'] ? 'selected' : '' ?>>
                    <?= auth_e(auth_user_full_name($fu)) ?> (<?= auth_e(($fu['role'] ?? '') === 'super_admin' ? 'مدیر کل' : auth_plan_label((string)($fu['plan'] ?? 'free'))) ?>)
                  </option>
                <?php endforeach; ?>
              </select>
            </div>
            <div>
              <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:5px;color:var(--ui-text-muted);">نوع اشتراک معلم</label>
              <select class="inp" name="filter_plan" style="padding:7px 10px;font-size:12px;">
                <option value="all" <?= $adminFilterPlan === 'all' ? 'selected' : '' ?>>همه پلن‌ها</option>
                <option value="free" <?= $adminFilterPlan === 'free' ? 'selected' : '' ?>>معلم عادی (رایگان)</option>
                <option value="pro" <?= $adminFilterPlan === 'pro' ? 'selected' : '' ?>>پلن حرفه‌ای</option>
                <option value="vip" <?= $adminFilterPlan === 'vip' ? 'selected' : '' ?>>پلن ویژه</option>
                <option value="super_admin" <?= $adminFilterPlan === 'super_admin' ? 'selected' : '' ?>>مدیر کل</option>
              </select>
            </div>
            <div>
              <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:5px;color:var(--ui-text-muted);">وضعیت انتشار</label>
              <select class="inp" name="vis" style="padding:7px 10px;font-size:12px;">
                <option value="all" <?= $adminVisFilter === 'all' ? 'selected' : '' ?>>همه (عمومی و خصوصی)</option>
                <option value="public" <?= $adminVisFilter === 'public' ? 'selected' : '' ?>>فقط عمومی</option>
                <option value="private" <?= $adminVisFilter === 'private' ? 'selected' : '' ?>>فقط خصوصی</option>
              </select>
            </div>
            <div>
              <label style="font-size:11.5px;font-weight:600;display:block;margin-bottom:5px;color:var(--ui-text-muted);">مرتب‌سازی</label>
              <select class="inp" name="sort_by" style="padding:7px 10px;font-size:12px;">
                <option value="most_used" <?= $adminSortBy === 'most_used' ? 'selected' : '' ?>>پراستفاده‌ترین</option>
                <option value="most_questions" <?= $adminSortBy === 'most_questions' ? 'selected' : '' ?>>بیشترین تعداد سوال</option>
                <option value="newest" <?= $adminSortBy === 'newest' ? 'selected' : '' ?>>جدیدترین</option>
              </select>
            </div>
            <div style="flex:0 0 auto;display:flex;gap:6px;">
              <button type="submit" class="btn btn-pri" style="padding:8px 14px;"><?= auth_icon('search', 14) ?><span>اعمال فیلتر</span></button>
              <?php if ($adminSearchQ !== '' || $adminFilterUser > 0 || $adminFilterPlan !== 'all' || $adminVisFilter !== 'all' || $adminSortBy !== 'most_used'): ?>
                <a href="panel.php?tab=admin" class="btn" style="padding:8px 12px;">پاک کردن</a>
              <?php endif; ?>
            </div>
          </form>

          <div class="box-hdr" style="margin-bottom:10px;">
            <h3>مدیریت همه آزمون‌ها و بانک‌های سوال سامانه (<?= jalali_digits_fa((string)$adminExamsPg['total_items']) ?>)</h3>
          </div>

          <div class="bulk-bar" id="bulkBar_admin" data-bulk-scope="admin">
            <div class="bulk-bar-info"><span id="bulkCount_admin">۰</span> آزمون انتخاب شده است</div>
            <div class="bulk-bar-actions">
              <button type="button" class="btn btn-xs btn-pri" onclick="tarrahSubmitBulk('admin', 'admin_bulk_exam_action', 'make_public')">عمومی کردن انتخاب‌شده‌ها</button>
              <button type="button" class="btn btn-xs" onclick="tarrahSubmitBulk('admin', 'admin_bulk_exam_action', 'make_private')">خصوصی کردن</button>
              <button type="button" class="btn btn-xs btn-danger" onclick="tarrahSubmitBulk('admin', 'admin_bulk_exam_action', 'delete', true)">حذف انتخاب‌شده‌ها</button>
              <button type="button" class="btn btn-xs" onclick="tarrahClearBulk('admin')">لغو انتخاب</button>
            </div>
            <form method="post" id="bulkForm_admin" style="display:none;">
              <?= auth_csrf_field() ?>
              <input type="hidden" name="action" value="admin_bulk_exam_action" id="bulkActionInput_admin">
              <input type="hidden" name="bulk_op" value="" id="bulkOpInput_admin">
              <input type="hidden" name="return_tab" value="admin">
              <input type="hidden" name="return_query" value="<?= auth_e($currentReturnQuery) ?>">
              <div id="bulkIdsWrap_admin"></div>
            </form>
          </div>

          <div class="tbl-wrap"><table class="tbl exam-list-tbl" data-bulk-table="admin">
            <thead>
              <tr>
                <th style="width:36px;text-align:center;"><input type="checkbox" class="ex-chk" data-bulk-all="admin" aria-label="انتخاب همه آزمون‌های صفحه"></th>
                <th style="width:42px;text-align:center;">#</th>
                <th>عنوان آزمون / بانک سوال</th>
                <th>معلم نویسنده و نوع پلن</th>
                <th style="width:92px;text-align:center;">سوال / استفاده</th>
                <th style="width:105px;">وضعیت</th>
                <th>خروجی و عملیات</th>
              </tr>
            </thead>
            <tbody>
              <?php if ($adminExamsPg['total_items'] === 0): ?>
                <tr><td colspan="7" style="text-align:center;color:var(--ui-text-muted);padding:18px;">موردی با فیلتر انتخابی یافت نشد.</td></tr>
              <?php else: ?>
                <?php foreach ($adminExamsPg['items'] as $idx => $ae): ?>
                  <?php $aeRowNum = $adminExamsPg['start_index'] + $idx; ?>
                  <tr class="<?= empty($ae['is_public']) ? 'is-private-warn' : '' ?>">
                    <td style="text-align:center;"><input type="checkbox" class="ex-chk" data-bulk-item="admin" value="<?= (int)$ae['id'] ?>" aria-label="انتخاب آزمون"></td>
                    <td style="text-align:center;color:var(--ui-text-muted);font-weight:700;"><?= jalali_digits_fa((string)$aeRowNum) ?></td>
                    <td>
                      <div class="ex-title-main"><?= auth_e(auth_format_persian_title_digits($ae['title'])) ?></div>
                      <?php if (!empty($ae['course_name'])): ?>
                        <div class="ex-sub-tags"><span><?= auth_e($ae['course_name']) ?></span></div>
                      <?php endif; ?>
                    </td>
                    <td>
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span><?= auth_e($ae['owner_display_name']) ?></span>
                        <?= auth_teacher_plan_badge((string)($ae['owner_plan'] ?? 'free'), (string)($ae['owner_role'] ?? 'teacher')) ?>
                      </div>
                    </td>
                    <td style="text-align:center;">
                      <div><b><?= jalali_digits_fa((string)($ae['q_count'] ?? 0)) ?></b> سوال</div>
                      <div style="font-size:11px;color:var(--ui-text-muted);"><?= jalali_digits_fa((string)($ae['usage_count'] ?? 0)) ?> بار</div>
                    </td>
                    <td><span class="status-txt <?= !empty($ae['is_public']) ? 'pub' : '' ?>"><?= !empty($ae['is_public']) ? 'بانک عمومی' : 'خصوصی' ?></span></td>
                    <td>
                      <div class="row-actions">
                        <a href="panel.php?tab=builder&exam_id=<?= (int)$ae['id'] ?>" class="act-ic act-pri" data-tip="طراحی و ویرایش سوال" aria-label="طراحی و ویرایش سوال"><?= auth_icon('pen-line', 15) ?></a>
                        <a href="export_word.php?exam_id=<?= (int)$ae['id'] ?>" class="act-ic act-sky" data-tip="دانلود خروجی Word (.docx)" aria-label="دانلود خروجی Word"><?= auth_icon('file-word', 16) ?></a>
                        <button type="button" class="act-ic act-rose" data-tip="دانلود خروجی PDF" aria-label="دانلود خروجی PDF" onclick="tarrahPanelDownloadPdf(<?= (int)$ae['id'] ?>, this)"><?= auth_icon('file-pdf', 16) ?></button>
                        <form method="post" style="display:inline;">
                          <?= auth_csrf_field() ?>
                          <input type="hidden" name="action" value="admin_toggle_public">
                          <input type="hidden" name="exam_id" value="<?= (int)$ae['id'] ?>">
                          <input type="hidden" name="return_tab" value="admin">
                          <input type="hidden" name="return_query" value="<?= auth_e($currentReturnQuery) ?>">
                          <input type="hidden" name="is_public" value="<?= !empty($ae['is_public']) ? '0' : '1' ?>">
                          <button type="submit" class="act-ic <?= !empty($ae['is_public']) ? 'act-amber' : 'act-emerald' ?>" data-tip="<?= !empty($ae['is_public']) ? 'خصوصی کردن آزمون' : 'عمومی کردن آزمون' ?>" aria-label="<?= !empty($ae['is_public']) ? 'خصوصی کردن آزمون' : 'عمومی کردن آزمون' ?>"><?= auth_icon(!empty($ae['is_public']) ? 'lock' : 'globe', 14) ?></button>
                        </form>
                        <form method="post" data-confirm-title="حذف آزمون «<?= auth_e(auth_format_persian_title_digits($ae['title'])) ?>»؟" data-confirm-desc="تمام سوالات و اطلاعات این آزمون به‌صورت کامل از سیستم حذف خواهد شد و قابل بازگشت نیست." data-confirm-btn="حذف آزمون" style="display:inline;">
                          <?= auth_csrf_field() ?>
                          <input type="hidden" name="action" value="admin_delete_exam">
                          <input type="hidden" name="exam_id" value="<?= (int)$ae['id'] ?>">
                          <input type="hidden" name="return_tab" value="admin">
                          <input type="hidden" name="return_query" value="<?= auth_e($currentReturnQuery) ?>">
                          <button type="submit" class="act-ic act-rose" data-tip="حذف کامل آزمون" aria-label="حذف کامل آزمون"><?= auth_icon('trash', 14) ?></button>
                        </form>
                      </div>
                    </td>
                  </tr>
                <?php endforeach; ?>
              <?php endif; ?>
            </tbody>
          </table></div>
          <?= auth_render_pagination($adminExamsPg, 'panel.php', 'آزمون') ?>
        </section>
      <?php endif; ?>
    </main>
    <?php endif; ?>
  </div>
</div>

<script>
  <?= auth_render_theme_switcher_js() ?>
  (function(){
    var btn = document.getElementById('menuToggleBtn');
    var closeBtn = document.getElementById('sbCloseBtn');
    var shell = document.getElementById('panelShell');
    var sb = document.getElementById('mainSidebar');
    var bd = document.getElementById('sbBackdrop');
    function closeDrawer() {
      if (sb) sb.classList.remove('open');
      if (bd) bd.classList.remove('open');
      document.body.style.overflow = '';
    }
    if (btn && sb && bd && shell) {
      btn.addEventListener('click', function(){
        if (window.innerWidth <= 1024) {
          var willOpen = !sb.classList.contains('open');
          sb.classList.toggle('open', willOpen);
          bd.classList.toggle('open', willOpen);
          document.body.style.overflow = willOpen ? 'hidden' : '';
        } else {
          shell.classList.toggle('sb-collapsed');
        }
      });
      bd.addEventListener('click', closeDrawer);
      if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
      sb.querySelectorAll('.sb-link, .sb-sublink').forEach(function(link){
        link.addEventListener('click', function(){
          if (window.innerWidth <= 1024) closeDrawer();
        });
      });
      sb.querySelectorAll('.sb-acc-group').forEach(function(grp){
        var toggle = grp.querySelector('.sb-acc-btn');
        if (!toggle) return;
        toggle.addEventListener('click', function(){
          var willOpen = !grp.classList.contains('is-open');
          grp.classList.toggle('is-open', willOpen);
          toggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        });
      });
      document.addEventListener('keydown', function(e){
        if (e.key === 'Escape' && sb.classList.contains('open')) closeDrawer();
      });
      window.addEventListener('resize', function(){
        if (window.innerWidth > 1024) closeDrawer();
      });
    }
    var qbDd = document.getElementById('qbTeacherDd');
    var qbTrigger = document.getElementById('qbTeacherTrigger');
    var qbSearch = document.getElementById('qbTeacherSearch');
    var qbInput = document.getElementById('qbTeacherInput');
    var qbForm = document.getElementById('publicBankFilterForm');
    if (qbDd && qbTrigger && qbInput && qbForm) {
      qbTrigger.addEventListener('click', function(e){
        e.stopPropagation();
        var open = !qbDd.classList.contains('open');
        qbDd.classList.toggle('open', open);
        qbTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (open && qbSearch) {
          qbSearch.value = '';
          qbDd.querySelectorAll('.qb-teacher-opt').forEach(function(o){ o.style.display = 'flex'; });
          setTimeout(function(){ qbSearch.focus(); }, 20);
        }
      });
      if (qbSearch) {
        qbSearch.addEventListener('input', function(){
          var qv = String(qbSearch.value || '').trim().toLowerCase();
          qbDd.querySelectorAll('.qb-teacher-opt').forEach(function(o){
            var s = String(o.getAttribute('data-search') || '').toLowerCase();
            o.style.display = (!qv || s.indexOf(qv) !== -1) ? 'flex' : 'none';
          });
        });
        qbSearch.addEventListener('click', function(e){ e.stopPropagation(); });
      }
      qbDd.querySelectorAll('.qb-teacher-opt').forEach(function(opt){
        opt.addEventListener('click', function(){
          qbInput.value = opt.getAttribute('data-tid') || '';
          qbDd.classList.remove('open');
          qbForm.submit();
        });
      });
      document.addEventListener('click', function(e){
        if (!qbDd.contains(e.target)) {
          qbDd.classList.remove('open');
          qbTrigger.setAttribute('aria-expanded', 'false');
        }
      });
    }
    var cycleBar = document.getElementById('planCycleBar');
    var currentCycle = 'monthly';
    var CYCLE_META = {
      monthly: { label: 'ماهانه', sub: 'پرداخت ماهانه' },
      '6m': { label: '۶ ماهه · ۳۰٪ تخفیف', sub: '' },
      '12m': { label: 'یک‌ساله · ۵۰٪ تخفیف', sub: '' }
    };
    var PRICE_DETAIL = {
      pro: {
        monthly: { total: '۹۹٬۰۰۰ تومان', monthly: '۹۹٬۰۰۰ تومان ماهانه', full: '۹۹٬۰۰۰ تومان (ماهانه)' },
        '6m': { total: '۴۱۵٬۸۰۰ تومان', monthly: '۶۹٬۳۰۰ تومان ماهانه', full: '۴۱۵٬۸۰۰ تومان (۶ ماهه · ۳۰٪ تخفیف)' },
        '12m': { total: '۵۹۴٬۰۰۰ تومان', monthly: '۴۹٬۵۰۰ تومان ماهانه', full: '۵۹۴٬۰۰۰ تومان (یک‌ساله · ۵۰٪ تخفیف)' }
      },
      vip: {
        monthly: { total: '۱۴۹٬۰۰۰ تومان', monthly: '۱۴۹٬۰۰۰ تومان ماهانه', full: '۱۴۹٬۰۰۰ تومان (ماهانه)' },
        '6m': { total: '۶۲۵٬۸۰۰ تومان', monthly: '۱۰۴٬۳۰۰ تومان ماهانه', full: '۶۲۵٬۸۰۰ تومان (۶ ماهه · ۳۰٪ تخفیف)' },
        '12m': { total: '۸۹۴٬۰۰۰ تومان', monthly: '۷۴٬۵۰۰ تومان ماهانه', full: '۸۹۴٬۰۰۰ تومان (یک‌ساله · ۵۰٪ تخفیف)' }
      }
    };
    var PRICE_MAP = {
      pro: { monthly: PRICE_DETAIL.pro.monthly.full, '6m': PRICE_DETAIL.pro['6m'].full, '12m': PRICE_DETAIL.pro['12m'].full },
      vip: { monthly: PRICE_DETAIL.vip.monthly.full, '6m': PRICE_DETAIL.vip['6m'].full, '12m': PRICE_DETAIL.vip['12m'].full }
    };
    function syncPlanPrices(cy) {
      var cm = CYCLE_META[cy] || CYCLE_META.monthly;
      var pd = PRICE_DETAIL.pro[cy] || PRICE_DETAIL.pro.monthly;
      var vd = PRICE_DETAIL.vip[cy] || PRICE_DETAIL.vip.monthly;
      var lbl = document.getElementById('planPriceRowLabel');
      var ph = document.getElementById('planProHdrPrice');
      var vh = document.getElementById('planVipHdrPrice');
      var pc = document.getElementById('planProPriceCell');
      var vc = document.getElementById('planVipPriceCell');
      var cp = document.getElementById('planCardProPrice');
      var cpm = document.getElementById('planCardProMeta');
      var cv = document.getElementById('planCardVipPrice');
      var cvm = document.getElementById('planCardVipMeta');
      if (lbl) lbl.textContent = 'تعرفه (' + cm.label + ')';
      if (ph) ph.textContent = pd.monthly;
      if (vh) vh.textContent = vd.monthly;
      if (pc) pc.innerHTML = '<strong>' + pd.total + '</strong><div style="font-size:11px;color:var(--ui-text-muted);font-weight:400;">' + (cy === 'monthly' ? 'پرداخت ماهانه' : pd.monthly) + '</div>';
      if (vc) vc.innerHTML = '<strong>' + vd.total + '</strong><div style="font-size:11px;color:var(--ui-text-muted);font-weight:400;">' + (cy === 'monthly' ? 'پرداخت ماهانه' : vd.monthly) + '</div>';
      if (cp) cp.textContent = pd.total;
      if (cpm) cpm.textContent = cm.label + ' · ' + pd.monthly + ' · ۵۰ مگابایت فضا';
      if (cv) cv.textContent = vd.total;
      if (cvm) cvm.textContent = cm.label + ' · ' + vd.monthly + ' · ۱۰۰ مگابایت فضا';
    }
    if (cycleBar) {
      cycleBar.addEventListener('click', function(e){
        var b = e.target.closest('.plan-cycle-btn');
        if (!b) return;
        currentCycle = b.getAttribute('data-cycle') || 'monthly';
        cycleBar.querySelectorAll('.plan-cycle-btn').forEach(function(el){
          el.classList.toggle('active', el === b);
        });
        syncPlanPrices(currentCycle);
      });
    }
    var orderBox = document.getElementById('planOrderBox');
    var orderTitle = document.getElementById('planOrderTitle');
    var orderDesc = document.getElementById('planOrderDesc');
    var orderClose = document.getElementById('planOrderClose');
    if (orderBox) {
      document.querySelectorAll('.plan-buy-btn').forEach(function(btn){
        btn.addEventListener('click', function(){
          var p = btn.getAttribute('data-plan') || 'pro';
          var lbl = btn.getAttribute('data-action-label') || 'خرید اشتراک';
          var pTxt = (PRICE_MAP[p] && PRICE_MAP[p][currentCycle]) ? PRICE_MAP[p][currentCycle] : '';
          if (orderTitle) orderTitle.textContent = lbl + ' — مبلغ قابل پرداخت: ' + pTxt;
          if (orderDesc) orderDesc.textContent = 'سفارش شما با تعرفه انتخابی ثبت اولیه شد. در مرحله بعد پس از اتصال درگاه پرداخت آنلاین، فعال‌سازی اشتراک به‌صورت خودکار انجام خواهد شد.';
          orderBox.classList.add('open');
          orderBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      });
      if (orderClose) {
        orderClose.addEventListener('click', function(){ orderBox.classList.remove('open'); });
      }
    }

    function toFaDigitsLocal(val) {
      var map = {'0':'۰','1':'۱','2':'۲','3':'۳','4':'۴','5':'۵','6':'۶','7':'۷','8':'۸','9':'۹'};
      return String(val).replace(/[0-9]/g, function(ch){ return map[ch] || ch; });
    }
    function syncBulkScope(scope) {
      var items = Array.prototype.slice.call(document.querySelectorAll('input[data-bulk-item="' + scope + '"]'));
      var master = document.querySelector('input[data-bulk-all="' + scope + '"]');
      var bar = document.getElementById('bulkBar_' + scope);
      var cntEl = document.getElementById('bulkCount_' + scope);
      var checkedCount = 0;
      items.forEach(function(chk){
        var tr = chk.closest('tr');
        if (tr) tr.classList.toggle('is-selected', !!chk.checked);
        if (chk.checked) checkedCount++;
      });
      if (master) {
        master.checked = items.length > 0 && checkedCount === items.length;
        master.indeterminate = checkedCount > 0 && checkedCount < items.length;
      }
      if (cntEl) cntEl.textContent = toFaDigitsLocal(checkedCount);
      if (bar) bar.classList.toggle('open', checkedCount > 0);
    }
    document.querySelectorAll('input[data-bulk-all]').forEach(function(master){
      master.addEventListener('change', function(){
        var scope = master.getAttribute('data-bulk-all');
        var checked = !!master.checked;
        document.querySelectorAll('input[data-bulk-item="' + scope + '"]').forEach(function(chk){
          chk.checked = checked;
        });
        syncBulkScope(scope);
      });
    });
    document.querySelectorAll('input[data-bulk-item]').forEach(function(chk){
      chk.addEventListener('change', function(){
        syncBulkScope(chk.getAttribute('data-bulk-item'));
      });
    });
    window.tarrahClearBulk = function(scope) {
      document.querySelectorAll('input[data-bulk-item="' + scope + '"]').forEach(function(chk){
        chk.checked = false;
      });
      syncBulkScope(scope);
    };
    window.tarrahSubmitBulk = function(scope, actionName, bulkOp, needConfirm) {
      var form = document.getElementById('bulkForm_' + scope);
      var wrap = document.getElementById('bulkIdsWrap_' + scope);
      var actInp = document.getElementById('bulkActionInput_' + scope);
      var opInp = document.getElementById('bulkOpInput_' + scope);
      if (!form || !wrap || !actInp || !opInp) return;
      var checked = Array.prototype.slice.call(document.querySelectorAll('input[data-bulk-item="' + scope + '"]:checked'));
      if (checked.length === 0) return;
      var executeSubmit = function() {
        wrap.innerHTML = '';
        actInp.value = actionName;
        opInp.value = bulkOp;
        checked.forEach(function(chk){
          var h = document.createElement('input');
          h.type = 'hidden';
          h.name = 'exam_ids[]';
          h.value = chk.value;
          wrap.appendChild(h);
        });
        form.submit();
      };
      if (needConfirm && typeof window.tarrahOpenConfirm === 'function') {
        window.tarrahOpenConfirm({
          title: 'حذف ' + toFaDigitsLocal(checked.length) + ' آزمون انتخاب‌شده؟',
          desc: 'تمام سوالات و فایل‌های ثبت‌شده برای این آزمون‌ها به‌صورت کامل حذف می‌شوند و قابل بازگشت نیست.',
          btnLabel: 'حذف انتخاب‌شده‌ها',
          onConfirm: executeSubmit
        });
        return;
      }
      executeSubmit();
    };

    var activePdfJob = null;
    window.tarrahPanelDownloadPdf = function(examId, btnEl) {
      if (!examId) return;
      if (activePdfJob && activePdfJob.cleanup) {
        activePdfJob.cleanup();
      }
      var origHtml = btnEl ? btnEl.innerHTML : '';
      var origTip = btnEl ? btnEl.getAttribute('data-tip') : '';
      if (btnEl) {
        btnEl.classList.add('is-busy');
        btnEl.setAttribute('data-tip', 'در حال ساخت PDF...');
        btnEl.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="animation:spin 0.9s linear infinite;"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>';
      }
      var iframe = document.createElement('iframe');
      iframe.style.cssText = 'position:fixed;left:-9999px;top:0;width:900px;height:1200px;opacity:0;pointer-events:none;border:0;';
      iframe.src = 'index.php?embed=1&builder=1&exam_id=' + encodeURIComponent(String(examId)) + '&auto_pdf=1&no_track=1';
      var done = false;
      var timer = setTimeout(cleanup, 35000);
      function onMsg(ev) {
        var d = ev && ev.data;
        if (d && d.type === 'tarrah-auto-pdf-done' && Number(d.examId) === Number(examId)) {
          setTimeout(cleanup, 600);
        }
      }
      function cleanup() {
        if (done) return;
        done = true;
        clearTimeout(timer);
        window.removeEventListener('message', onMsg);
        if (iframe && iframe.parentNode) iframe.parentNode.removeChild(iframe);
        if (btnEl) {
          btnEl.classList.remove('is-busy');
          btnEl.innerHTML = origHtml;
          if (origTip) btnEl.setAttribute('data-tip', origTip);
        }
        activePdfJob = null;
      }
      activePdfJob = { cleanup: cleanup };
      window.addEventListener('message', onMsg);
      document.body.appendChild(iframe);
    };

    var tipEl = null;
    function getTipEl() {
      if (!tipEl) {
        tipEl = document.createElement('div');
        tipEl.className = 'act-tip-bubble';
        tipEl.setAttribute('role', 'tooltip');
        document.body.appendChild(tipEl);
      }
      return tipEl;
    }
    function showActTip(target) {
      var msg = target && target.getAttribute('data-tip');
      if (!msg) return;
      var rect = target.getBoundingClientRect();
      var el = getTipEl();
      el.textContent = msg;
      el.style.left = (rect.left + rect.width / 2) + 'px';
      el.style.top = (rect.top - 8) + 'px';
      el.classList.add('open');
    }
    function hideActTip() {
      if (tipEl) tipEl.classList.remove('open');
    }
    document.addEventListener('mouseover', function(e){
      var t = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
      if (t) showActTip(t);
    });
    document.addEventListener('mouseout', function(e){
      var t = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
      if (t) hideActTip();
    });
    document.addEventListener('focusin', function(e){
      var t = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
      if (t) showActTip(t);
    });
    document.addEventListener('focusout', hideActTip);
    window.addEventListener('scroll', hideActTip, true);

    // Holo Card tilt/sheen + per-image Lattice reveal + filter Lattice overlay
    (function initHoloMediaGallery() {
      var stages = document.querySelectorAll('[data-holo-stage="1"]');
      stages.forEach(function(stage) {
        var img = stage.querySelector('img');
        if (!img) { stage.classList.add('is-loaded'); return; }
        if (img.complete && img.naturalWidth > 0) {
          stage.classList.add('is-loaded');
        } else {
          img.addEventListener('load', function(){ stage.classList.add('is-loaded'); }, { once: true });
          img.addEventListener('error', function(){ stage.classList.add('is-loaded'); }, { once: true });
        }
      });

      var finePtr = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (finePtr && !reduced) {
        document.querySelectorAll('[data-holo-card="1"]').forEach(function(card) {
          var raf = null;
          card.addEventListener('pointermove', function(e) {
            if (e.pointerType !== 'mouse') return;
            var cx = e.clientX, cy = e.clientY;
            if (raf) cancelAnimationFrame(raf);
            raf = requestAnimationFrame(function() {
              var r = card.getBoundingClientRect();
              if (!r.width || !r.height) return;
              var px = Math.min(1, Math.max(0, (cx - r.left) / r.width));
              var py = Math.min(1, Math.max(0, (cy - r.top) / r.height));
              card.style.setProperty('--rx', ((0.5 - py) * 9).toFixed(2) + 'deg');
              card.style.setProperty('--ry', ((px - 0.5) * 9).toFixed(2) + 'deg');
              card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
              card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
            });
          });
          card.addEventListener('pointerleave', function() {
            if (raf) { cancelAnimationFrame(raf); raf = null; }
            card.style.setProperty('--rx', '0deg');
            card.style.setProperty('--ry', '0deg');
            card.style.setProperty('--mx', '50%');
            card.style.setProperty('--my', '50%');
          });
        });
      }

      var overlay = document.getElementById('mediaLlOverlay');
      var timerEl = document.getElementById('mediaLlTimer');
      if (overlay) {
        var faD = '۰۱۲۳۴۵۶۷۸۹';
        function showMediaLl() {
          overlay.classList.add('open');
          var t0 = Date.now();
          setInterval(function() {
            if (!timerEl) return;
            var tenths = Math.floor((Date.now() - t0) / 100);
            var s = String(Math.floor(tenths / 10)) + '.' + String(tenths % 10);
            timerEl.textContent = s.replace(/[0-9]/g, function(d){ return faD[Number(d)]; }) + ' ثانیه';
          }, 100);
        }
        document.querySelectorAll('[data-ll-nav="1"], .pg-bar a').forEach(function(a) {
          a.addEventListener('click', showMediaLl);
        });
      }
    })();
  })();
  <?= auth_get_custom_select_js() ?>
  <?= auth_get_custom_file_input_js() ?>
</script>
<?= auth_get_confirm_modal_assets() ?>
</body>
</html>
`;
