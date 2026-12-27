/**
 * REST API v1 برای نسخه PHP (api.php)
 * جهت اتصال مستقیم اپلیکیشن موبایل اندروید (Kotlin) به سرور PHP شما.
 * پشتیبانی همزمان از مسیر PATH_INFO (/api.php/v1/...) و پارامتر ?route=/v1/...
 */
export const API_PHP = `<?php
@ini_set('display_errors', '0');
error_reporting(E_ALL & ~E_NOTICE & ~E_WARNING & ~E_DEPRECATED);
header('Content-Type: application/json; charset=utf-8');

// مدیریت امن CORS (بدون wildcard در کنار credentials)
$reqOrigin = isset($_SERVER['HTTP_ORIGIN']) ? (string)$_SERVER['HTTP_ORIGIN'] : '';
if ($reqOrigin !== '' && preg_match('#^https?://#i', $reqOrigin)) {
    header('Access-Control-Allow-Origin: ' . $reqOrigin);
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Authorization, Content-Type, Accept, X-Client-Platform, X-Client-Version, X-App-Id, X-App-Version-Code, X-App-Timestamp, X-App-Signature, X-HTTP-Method-Override');
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/auth.php';

function api_json_out(array $payload, int $status = 200): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function api_read_json_body(): array {
    $raw = file_get_contents('php://input');
    if (!is_string($raw) || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function api_ensure_tokens_table(PDO $pdo, string $driver): void {
    static $done = false;
    if ($done) return;
    $done = true;
    $autoInc = ($driver === 'mysql') ? 'INT AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS user_api_tokens (
            id {$autoInc},
            user_id INT NOT NULL,
            token_hash VARCHAR(128) NOT NULL UNIQUE,
            expires_at DATETIME NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    ");
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS app_config_kv (
            config_key VARCHAR(100) PRIMARY KEY,
            config_value TEXT,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    ");
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS device_push_tokens (
            id {$autoInc},
            user_id INT NOT NULL,
            push_token VARCHAR(512) NOT NULL UNIQUE,
            platform VARCHAR(40) NOT NULL DEFAULT 'android',
            app_version_code INT NOT NULL DEFAULT 0,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    ");
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS app_notifications (
            id {$autoInc},
            title VARCHAR(200) NOT NULL,
            body TEXT NOT NULL,
            target_role VARCHAR(40) NOT NULL DEFAULT 'all',
            link_url VARCHAR(500) NOT NULL DEFAULT '',
            fcm_sent INT NOT NULL DEFAULT 0,
            fcm_failed INT NOT NULL DEFAULT 0,
            worker_batches INT NOT NULL DEFAULT 0,
            telegram_status VARCHAR(30) NOT NULL DEFAULT 'skipped',
            telegram_error VARCHAR(500) NOT NULL DEFAULT '',
            created_by INT DEFAULT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    ");
    $notifAlters = [
        "ALTER TABLE app_notifications ADD COLUMN fcm_failed INT NOT NULL DEFAULT 0",
        "ALTER TABLE app_notifications ADD COLUMN worker_batches INT NOT NULL DEFAULT 0",
        "ALTER TABLE app_notifications ADD COLUMN telegram_status VARCHAR(30) NOT NULL DEFAULT 'skipped'",
        "ALTER TABLE app_notifications ADD COLUMN telegram_error VARCHAR(500) NOT NULL DEFAULT ''",
    ];
    foreach ($notifAlters as $sqlN) {
        try { $pdo->exec($sqlN); } catch (Throwable $eN) {}
    }
}

function api_ensure_exam_columns(PDO $pdo): void {
    static $checked = false;
    if ($checked) return;
    $checked = true;
    $needed = [
        'exam_grade' => "ALTER TABLE exams ADD COLUMN exam_grade VARCHAR(60) NOT NULL DEFAULT ''",
        'exam_term' => "ALTER TABLE exams ADD COLUMN exam_term VARCHAR(60) NOT NULL DEFAULT ''",
        'exam_track' => "ALTER TABLE exams ADD COLUMN exam_track VARCHAR(60) NOT NULL DEFAULT ''",
        'show_header' => "ALTER TABLE exams ADD COLUMN show_header TINYINT NOT NULL DEFAULT 1",
        'show_grader_row' => "ALTER TABLE exams ADD COLUMN show_grader_row TINYINT NOT NULL DEFAULT 1",
        'grader_row_mode' => "ALTER TABLE exams ADD COLUMN grader_row_mode VARCHAR(20) NOT NULL DEFAULT 'double'",
        'header_repeat_mode' => "ALTER TABLE exams ADD COLUMN header_repeat_mode VARCHAR(20) NOT NULL DEFAULT 'first'",
        'repeat_header_odd_pages' => "ALTER TABLE exams ADD COLUMN repeat_header_odd_pages TINYINT NOT NULL DEFAULT 0",
        'question_line_spacing' => "ALTER TABLE exams ADD COLUMN question_line_spacing VARCHAR(12) NOT NULL DEFAULT '0'",
        'option_line_spacing' => "ALTER TABLE exams ADD COLUMN option_line_spacing VARCHAR(12) NOT NULL DEFAULT '0'",
        'code_line_spacing' => "ALTER TABLE exams ADD COLUMN code_line_spacing VARCHAR(12) NOT NULL DEFAULT '0'",
        'logo_data_url' => "ALTER TABLE exams ADD COLUMN logo_data_url MEDIUMTEXT",
        'logo_brand_title' => "ALTER TABLE exams ADD COLUMN logo_brand_title VARCHAR(255) NOT NULL DEFAULT ''",
        'logo_brand_subtitle' => "ALTER TABLE exams ADD COLUMN logo_brand_subtitle VARCHAR(255) NOT NULL DEFAULT ''",
        'exam_badge_text' => "ALTER TABLE exams ADD COLUMN exam_badge_text VARCHAR(255) NOT NULL DEFAULT ''",
        'header_notice_text' => "ALTER TABLE exams ADD COLUMN header_notice_text TEXT",
        'exam_instruction' => "ALTER TABLE exams ADD COLUMN exam_instruction TEXT",
        'is_public' => "ALTER TABLE exams ADD COLUMN is_public TINYINT NOT NULL DEFAULT 0",
        'owner_user_id' => "ALTER TABLE exams ADD COLUMN owner_user_id INT DEFAULT NULL",
        'exam_density' => "ALTER TABLE exams ADD COLUMN exam_density VARCHAR(20) NOT NULL DEFAULT 'normal'",
        'digit_mode' => "ALTER TABLE exams ADD COLUMN digit_mode VARCHAR(20) NOT NULL DEFAULT 'auto'",
        'persian_font' => "ALTER TABLE exams ADD COLUMN persian_font VARCHAR(80) NOT NULL DEFAULT 'B Mitra'",
        'english_font' => "ALTER TABLE exams ADD COLUMN english_font VARCHAR(80) NOT NULL DEFAULT 'Courier New'",
        'questions_column_title' => "ALTER TABLE exams ADD COLUMN questions_column_title VARCHAR(255) NOT NULL DEFAULT 'سوالات'",
        'footer_message' => "ALTER TABLE exams ADD COLUMN footer_message VARCHAR(255) NOT NULL DEFAULT 'موفق و پیروز باشید'",
        'stamp_text' => "ALTER TABLE exams ADD COLUMN stamp_text VARCHAR(100) NOT NULL DEFAULT 'محل مهر مدرسه'",
        'grading_date' => "ALTER TABLE exams ADD COLUMN grading_date VARCHAR(50) NOT NULL DEFAULT ''",
        'answer_sheet_text' => "ALTER TABLE exams ADD COLUMN answer_sheet_text VARCHAR(100) NOT NULL DEFAULT 'دارد / ندارد'",
        'question_designer' => "ALTER TABLE exams ADD COLUMN question_designer VARCHAR(150) NOT NULL DEFAULT ''",
        'exam_shift' => "ALTER TABLE exams ADD COLUMN exam_shift VARCHAR(100) NOT NULL DEFAULT 'صبح / عصر'",
        'field_of_study' => "ALTER TABLE exams ADD COLUMN field_of_study VARCHAR(100) NOT NULL DEFAULT ''",
        'class_name' => "ALTER TABLE exams ADD COLUMN class_name VARCHAR(100) NOT NULL DEFAULT ''",
        'start_time' => "ALTER TABLE exams ADD COLUMN start_time VARCHAR(50) NOT NULL DEFAULT ''",
        'header_template' => "ALTER TABLE exams ADD COLUMN header_template VARCHAR(30) NOT NULL DEFAULT 'classic'",
    ];
    foreach ($needed as $col => $sql) {
        try {
            $pdo->query("SELECT {$col} FROM exams LIMIT 1");
        } catch (Throwable $e) {
            try { $pdo->exec($sql); } catch (Throwable $e2) {}
        }
    }
    // Upgrade logo_data_url to MEDIUMTEXT on MySQL so logos > 64KB never fail with HTTP 500
    try {
        $drv = strtolower((string)$pdo->getAttribute(PDO::ATTR_DRIVER_NAME));
        if ($drv === 'mysql') {
            $pdo->exec("ALTER TABLE exams MODIFY COLUMN logo_data_url MEDIUMTEXT");
        }
    } catch (Throwable $e3) {}
}

function api_ensure_question_columns(PDO $pdo): void {
    static $qChecked = false;
    if ($qChecked) return;
    $qChecked = true;
    $qNeeded = [
        'body_html' => "ALTER TABLE questions ADD COLUMN body_html TEXT",
        'option_style' => "ALTER TABLE questions ADD COLUMN option_style VARCHAR(20) NOT NULL DEFAULT 'abcd_fa'",
        'option_layout' => "ALTER TABLE questions ADD COLUMN option_layout VARCHAR(20) NOT NULL DEFAULT 'auto'",
        'images_json' => "ALTER TABLE questions ADD COLUMN images_json TEXT",
        'image_layout' => "ALTER TABLE questions ADD COLUMN image_layout VARCHAR(20) NOT NULL DEFAULT 'row'",
        'after_images_text' => "ALTER TABLE questions ADD COLUMN after_images_text TEXT",
        'after_images_position' => "ALTER TABLE questions ADD COLUMN after_images_position VARCHAR(20) NOT NULL DEFAULT 'below'",
        'tables_json' => "ALTER TABLE questions ADD COLUMN tables_json TEXT",
        'matching_json' => "ALTER TABLE questions ADD COLUMN matching_json TEXT",
        'answer_json' => "ALTER TABLE questions ADD COLUMN answer_json TEXT",
    ];
    foreach ($qNeeded as $col => $sql) {
        try {
            $pdo->query("SELECT {$col} FROM questions LIMIT 1");
        } catch (Throwable $e) {
            try { $pdo->exec($sql); } catch (Throwable $e2) {}
        }
    }
}

function api_norm_grade($v): string {
    return function_exists('tarrah_normalize_exam_grade') ? (string)tarrah_normalize_exam_grade($v) : trim((string)$v);
}
function api_norm_term($v): string {
    return function_exists('tarrah_normalize_exam_term') ? (string)tarrah_normalize_exam_term($v) : trim((string)$v);
}
function api_norm_track($v): string {
    return function_exists('tarrah_normalize_exam_track') ? (string)tarrah_normalize_exam_track($v) : trim((string)$v);
}

function api_get_header_value(string $name): string {
    $serverKey = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
    if (!empty($_SERVER[$serverKey])) {
        return trim((string)$_SERVER[$serverKey]);
    }
    if (function_exists('getallheaders')) {
        foreach (getallheaders() as $k => $v) {
            if (strtolower((string)$k) === strtolower($name)) {
                return trim((string)$v);
            }
        }
    }
    return '';
}

function api_validate_worker_url(string $raw): string {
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

function api_load_app_config(PDO $pdo): array {
    $defaults = [
        'minAndroidVersionCode' => 1,
        'latestAndroidVersionCode' => 114,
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

function api_save_app_config_key(PDO $pdo, string $key, string $val, string $driver): void {
    if ($driver === 'mysql') {
        $st = $pdo->prepare("INSERT INTO app_config_kv (config_key, config_value, updated_at) VALUES (?, ?, NOW()) ON DUPLICATE KEY UPDATE config_value = VALUES(config_value), updated_at = NOW()");
        $st->execute([$key, $val]);
    } else {
        $st = $pdo->prepare("INSERT INTO app_config_kv (config_key, config_value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(config_key) DO UPDATE SET config_value = excluded.config_value, updated_at = CURRENT_TIMESTAMP");
        $st->execute([$key, $val]);
    }
}

function api_serialize_header_from_row(array $exam): array {
    return [
        'courseName' => (string)($exam['course_name'] ?? ''),
        'gradeLevel' => (string)($exam['grade_level'] ?? ''),
        'examGrade' => (string)($exam['exam_grade'] ?? ''),
        'examTerm' => (string)($exam['exam_term'] ?? ''),
        'examTrack' => (string)($exam['exam_track'] ?? ''),
        'teacherName' => (string)($exam['teacher_name'] ?? ''),
        'examDate' => (string)($exam['exam_date'] ?? ''),
        'startTime' => (string)($exam['start_time'] ?? ''),
        'duration' => (string)($exam['duration'] ?? ''),
        'headerTemplate' => (string)($exam['header_template'] ?? 'classic'),
        'showHeader' => !isset($exam['show_header']) || (int)$exam['show_header'] === 1,
        'headerRepeatMode' => (string)($exam['header_repeat_mode'] ?? 'first'),
        'graderRowMode' => (string)($exam['grader_row_mode'] ?? 'double'),
        'examInstruction' => (string)($exam['exam_instruction'] ?? ''),
        'provinceOffice' => (string)($exam['province_office'] ?? ''),
        'districtOffice' => (string)($exam['district_office'] ?? ''),
        'schoolAndShift' => (string)($exam['school_and_shift'] ?? ''),
        'examTitleAndYear' => (string)($exam['exam_title_and_year'] ?? ''),
        'className' => (string)($exam['class_name'] ?? ''),
        'fieldOfStudy' => (string)($exam['field_of_study'] ?? ''),
        'examShift' => (string)($exam['exam_shift'] ?? ''),
        'questionDesigner' => (string)($exam['question_designer'] ?? ''),
        'answerSheetText' => (string)($exam['answer_sheet_text'] ?? ''),
        'gradingDate' => (string)($exam['grading_date'] ?? ''),
        'stampText' => (string)($exam['stamp_text'] ?? ''),
        'footerMessage' => (string)($exam['footer_message'] ?? ''),
        'questionsColumnTitle' => (string)($exam['questions_column_title'] ?? 'سوالات'),
        'persianFont' => (string)($exam['persian_font'] ?? 'B Mitra'),
        'englishFont' => (string)($exam['english_font'] ?? 'Courier New'),
        'examDensity' => (string)($exam['exam_density'] ?? 'normal'),
        'digitMode' => (string)($exam['digit_mode'] ?? 'auto'),
        'questionLineSpacing' => (float)($exam['question_line_spacing'] ?? 0),
        'optionLineSpacing' => (float)($exam['option_line_spacing'] ?? 0),
        'codeLineSpacing' => (float)($exam['code_line_spacing'] ?? 0),
        'logoDataUrl' => (string)($exam['logo_data_url'] ?? ''),
        'logoBrandTitle' => (string)($exam['logo_brand_title'] ?? ''),
        'logoBrandSubtitle' => (string)($exam['logo_brand_subtitle'] ?? ''),
        'examBadgeText' => (string)($exam['exam_badge_text'] ?? ''),
        'headerNoticeText' => (string)($exam['header_notice_text'] ?? ''),
    ];
}

function api_generate_minimal_pdf(string $title, array $lines): string {
    // Pure-PHP zero-dependency PDF 1.4 generator (safe ASCII-transliterated fallback when mPDF/Dompdf are absent)
    $pdfEscape = function(string $s): string {
        $bs = chr(92);
        return str_replace([$bs, '(', ')', "\\r", "\\n"], [$bs . $bs, $bs . '(', $bs . ')', ' ', ' '], $s);
    };
    $safeLines = [];
    $safeLines[] = 'Tarrah Soal A4 Export - ' . date('Y-m-d H:i');
    $safeLines[] = 'Title: ' . (preg_match('/^[\\x20-\\x7E]+$/', $title) ? $title : 'Exam Sheet');
    $safeLines[] = str_repeat('-', 70);
    foreach ($lines as $ln) {
        $clean = trim(strip_tags((string)$ln));
        if ($clean === '') continue;
        $ascii = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $clean);
        if (!is_string($ascii) || trim($ascii) === '') continue;
        foreach (str_split($ascii, 88) as $chunk) {
            $safeLines[] = $chunk;
        }
    }
    $perPage = 44;
    $pages = array_chunk($safeLines, $perPage);
    if (empty($pages)) $pages = [['Tarrah Soal Export']];

    $objects = [];
    $pageIds = [];
    $nextId = 4; // 1=Catalog, 2=Pages, 3=Font
    foreach ($pages as $pgLines) {
        $content = "BT /F1 10 Tf 40 800 Td 15 TL\\n";
        foreach ($pgLines as $line) {
            $content .= '(' . $pdfEscape($line) . ") Tj T*\\n";
        }
        $content .= "ET";
        $contentId = $nextId++;
        $pageId = $nextId++;
        $objects[$contentId] = "<< /Length " . strlen($content) . " >>\\nstream\\n" . $content . "\\nendstream";
        $objects[$pageId] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents {$contentId} 0 R >>";
        $pageIds[] = $pageId . ' 0 R';
    }
    $objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
    $objects[2] = "<< /Type /Pages /Kids [ " . implode(' ', $pageIds) . " ] /Count " . count($pageIds) . " >>";
    $objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
    ksort($objects);

    $pdf = "%PDF-1.4\\n";
    $offsets = [0 => 0];
    foreach ($objects as $id => $body) {
        $offsets[$id] = strlen($pdf);
        $pdf .= "{$id} 0 obj\\n{$body}\\nendobj\\n";
    }
    $xrefPos = strlen($pdf);
    $count = count($objects) + 1;
    $pdf .= "xref\\n0 {$count}\\n";
    $pdf .= "0000000000 65535 f \\n";
    for ($i = 1; $i < $count; $i++) {
        $pdf .= sprintf("%010d 00000 n \\n", $offsets[$i] ?? 0);
    }
    $pdf .= "trailer\\n<< /Size {$count} /Root 1 0 R >>\\nstartxref\\n{$xrefPos}\\n%%EOF";
    return $pdf;
}

function api_issue_token(PDO $pdo, int $userId): array {
    $token = bin2hex(random_bytes(32));
    $hash = hash('sha256', $token);
    $expiresAt = date('Y-m-d H:i:s', time() + (30 * 86400));
    $st = $pdo->prepare("INSERT INTO user_api_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)");
    $st->execute([$userId, $hash, $expiresAt]);
    return ['token' => $token, 'expiresAt' => $expiresAt];
}

function api_get_bearer_token(): string {
    $hdr = '';
    if (!empty($_SERVER['HTTP_AUTHORIZATION'])) {
        $hdr = (string)$_SERVER['HTTP_AUTHORIZATION'];
    } elseif (!empty($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
        $hdr = (string)$_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    } elseif (function_exists('getallheaders')) {
        $all = getallheaders();
        foreach ($all as $k => $v) {
            if (strtolower((string)$k) === 'authorization') {
                $hdr = (string)$v;
                break;
            }
        }
    }
    if (preg_match('/^Bearer\\s+(.+)$/i', trim($hdr), $m)) {
        return trim($m[1]);
    }
    if (!empty($_GET['token'])) {
        return trim((string)$_GET['token']);
    }
    return '';
}

function api_require_user(PDO $pdo): array {
    $token = api_get_bearer_token();
    if ($token === '') {
        api_json_out(['ok' => false, 'error' => 'توکن احراز هویت ارسال نشده است.'], 401);
    }
    $hash = hash('sha256', $token);
    $st = $pdo->prepare("
        SELECT t.expires_at, u.*
        FROM user_api_tokens t
        JOIN users u ON u.id = t.user_id
        WHERE t.token_hash = ?
        LIMIT 1
    ");
    $st->execute([$hash]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    if (!$row || strtotime((string)$row['expires_at']) < time()) {
        api_json_out(['ok' => false, 'error' => 'نشست شما منقضی شده است. مجدداً وارد شوید.'], 401);
    }
    $row['_token_hash'] = $hash;
    return $row;
}

function api_serialize_user(array $u): array {
    $full = trim(((string)($u['first_name'] ?? '')) . ' ' . ((string)($u['last_name'] ?? '')));
    if ($full === '') $full = (string)($u['username'] ?? $u['mobile'] ?? 'دبیر');
    return [
        'id' => (string)$u['id'],
        'username' => (string)($u['username'] ?? ''),
        'firstName' => (string)($u['first_name'] ?? ''),
        'lastName' => (string)($u['last_name'] ?? ''),
        'fullName' => $full,
        'mobile' => (string)($u['mobile'] ?? ''),
        'email' => (string)($u['email'] ?? ''),
        'jobTitle' => (string)($u['job_title'] ?? 'دبیر'),
        'schoolName' => (string)($u['school_name'] ?? ''),
        'role' => (string)($u['role'] ?? 'teacher'),
        'plan' => (string)($u['plan'] ?? 'free'),
        'storageQuotaBytes' => (int)($u['storage_quota_bytes'] ?? 10485760),
    ];
}

function api_normalize_question(array $raw): array {
    $qType = strtolower(trim((string)($raw['question_type'] ?? $raw['type'] ?? '')));
    $prompt = trim((string)($raw['prompt'] ?? $raw['question_text'] ?? ''));
    $code = trim((string)($raw['codeBlock'] ?? $raw['code_block'] ?? $raw['code_text'] ?? ''));
    $opts = is_array($raw['options'] ?? null) ? array_values($raw['options']) : [];
    $style = trim((string)($raw['optionStyle'] ?? $raw['option_style'] ?? ''));
    if ($style === '') {
        if ($qType === 'true_false') $style = 'tf_fa';
        elseif ($qType === 'multiple_choice' || count($opts) > 0) $style = 'abcd_fa';
        else $style = 'none';
    }
    $o1 = $style === 'tf_fa' ? 'صحیح' : ($style === 'tf_en' ? 'True' : trim((string)($opts[0] ?? '')));
    $o2 = $style === 'tf_fa' ? 'غلط' : ($style === 'tf_en' ? 'False' : trim((string)($opts[1] ?? '')));
    $o3 = ($style === 'tf_fa' || $style === 'tf_en') ? '' : trim((string)($opts[2] ?? ''));
    $o4 = ($style === 'tf_fa' || $style === 'tf_en') ? '' : trim((string)($opts[3] ?? ''));
    $layout = trim((string)($raw['optionLayout'] ?? $raw['option_layout'] ?? $raw['options_layout'] ?? 'auto'));
    if (!in_array($layout, ['auto', 'row', 'grid', 'stack'], true)) $layout = 'auto';
    $score = trim((string)($raw['score'] ?? '1'));
    if ($score === '') $score = '1';
    $blankLines = max(0, min(30, (int)($raw['blankLines'] ?? $raw['blank_lines'] ?? $raw['answer_lines'] ?? 0)));
    $matchingJson = isset($raw['matching']) && is_array($raw['matching'])
        ? json_encode($raw['matching'], JSON_UNESCAPED_UNICODE)
        : '';
    $answerObj = [];
    if (isset($raw['answer']) && is_array($raw['answer'])) {
        $answerObj = $raw['answer'];
    } elseif (isset($raw['correct_answer']) || isset($raw['explanation'])) {
        $ca = trim((string)($raw['correct_answer'] ?? ''));
        $expl = trim((string)($raw['explanation'] ?? ''));
        if ($style !== 'none') {
            $allO = [$o1, $o2, $o3, $o4];
            $idx = array_search($ca, $allO, true);
            $answerObj = ['kind' => 'mcq', 'correctOption' => ($idx === false ? null : (int)$idx), 'answerText' => $expl];
        } else {
            $answerObj = ['kind' => 'descriptive', 'answerText' => trim($ca . ($expl !== '' ? "\\n" . $expl : ''))];
        }
    }
    $answerJson = !empty($answerObj) ? json_encode($answerObj, JSON_UNESCAPED_UNICODE) : '';
    $rawBodyHtml = trim((string)($raw['bodyHtml'] ?? $raw['body_html'] ?? ''));
    $bodyHtml = $rawBodyHtml !== '' ? preg_replace('#<script\\b[^>]*>.*?</script>#is', '', $rawBodyHtml) : '';
    $imagesJson = isset($raw['images']) && is_array($raw['images'])
        ? json_encode(array_values($raw['images']), JSON_UNESCAPED_UNICODE)
        : '';
    $tablesJson = isset($raw['tables']) && is_array($raw['tables'])
        ? json_encode(array_values($raw['tables']), JSON_UNESCAPED_UNICODE)
        : '';
    $imgLayout = in_array((string)($raw['imageLayout'] ?? 'row'), ['row', 'stack', 'free'], true) ? (string)$raw['imageLayout'] : 'row';
    $afterImgText = trim((string)($raw['afterImagesText'] ?? ''));
    $afterImgPos = in_array((string)($raw['afterImagesPosition'] ?? 'below'), ['below', 'beside'], true) ? (string)$raw['afterImagesPosition'] : 'below';
    return [
        'prompt' => $prompt,
        'body_html' => $bodyHtml,
        'code_block' => $code,
        'option_style' => $style,
        'option_layout' => $layout,
        'opt1' => $o1,
        'opt2' => $o2,
        'opt3' => $o3,
        'opt4' => $o4,
        'score' => $score,
        'blank_lines' => $blankLines,
        'images_json' => $imagesJson,
        'image_layout' => $imgLayout,
        'after_images_text' => $afterImgText,
        'after_images_position' => $afterImgPos,
        'tables_json' => $tablesJson,
        'matching_json' => $matchingJson,
        'answer_json' => $answerJson,
    ];
}

$dbDriver = isset($DB_DRIVER) ? (string)$DB_DRIVER : 'sqlite';
api_ensure_tokens_table($pdo, $dbDriver);
api_ensure_exam_columns($pdo);
api_ensure_question_columns($pdo);
$appCfg = api_load_app_config($pdo);

$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$overrideMethod = strtoupper(api_get_header_value('X-HTTP-Method-Override'));
if ($method === 'POST' && in_array($overrideMethod, ['PUT', 'PATCH', 'DELETE'], true)) {
    $method = $overrideMethod;
} elseif ($method === 'POST' && !empty($_GET['_method'])) {
    $qm = strtoupper((string)$_GET['_method']);
    if (in_array($qm, ['PUT', 'PATCH', 'DELETE'], true)) $method = $qm;
}

$route = '';
if (!empty($_GET['route'])) {
    $route = (string)$_GET['route'];
} elseif (!empty($_SERVER['PATH_INFO'])) {
    $route = (string)$_SERVER['PATH_INFO'];
} else {
    $uri = (string)parse_url((string)($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH);
    $pos = strpos($uri, 'api.php');
    if ($pos !== false) {
        $route = substr($uri, $pos + 7);
    } elseif (($posApi = strpos($uri, '/api/v1')) !== false) {
        $route = substr($uri, $posApi + 7);
    }
}
$route = '/' . trim($route, '/');
if (strpos($route, '/v1/') === 0) {
    $route = substr($route, 3);
} elseif ($route === '/v1') {
    $route = '/';
}

// Version gate + optional official-app HMAC guard (skips /health and admin web endpoints)
$clientPlatform = strtolower(api_get_header_value('X-Client-Platform'));
$clientVersionCode = (int)api_get_header_value('X-App-Version-Code');
$clientAppId = api_get_header_value('X-App-Id');
$isPublicExportGet = ($method === 'GET' && preg_match('#^/exams/\\d+/export/[a-z_]+$#', $route));
if ($route !== '/health' && $route !== '/' && !$isPublicExportGet) {
    if (!empty($appCfg['forceUpdateEnabled']) && $clientPlatform === 'android-native' && (int)$appCfg['minAndroidVersionCode'] > 0 && $clientVersionCode < (int)$appCfg['minAndroidVersionCode']) {
        api_json_out([
            'ok' => false,
            'code' => 'UPDATE_REQUIRED',
            'minVersionCode' => (int)$appCfg['minAndroidVersionCode'],
            'latestVersionCode' => (int)$appCfg['latestAndroidVersionCode'],
            'updateUrl' => (string)$appCfg['androidUpdateUrl'],
            'error' => (string)$appCfg['androidUpdateMessage'],
        ], 426);
    }
    if (!empty($appCfg['onlyOfficialAppId']) && $clientPlatform === 'android-native' && $clientAppId !== 'com.blpsoftar.tarahsoal') {
        api_json_out(['ok' => false, 'code' => 'UNAUTHORIZED_APP', 'error' => 'دسترسی فقط از طریق اپلیکیشن رسمی طراح سوال مجاز است.'], 403);
    }
    if (!empty($appCfg['requireAppSignature']) && !empty($appCfg['appSignatureSecret']) && $clientPlatform === 'android-native') {
        $ts = api_get_header_value('X-App-Timestamp');
        $sig = api_get_header_value('X-App-Signature');
        $tsNum = (int)$ts;
        if ($ts === '' || $sig === '' || abs(time() - $tsNum) > 300) {
            api_json_out(['ok' => false, 'code' => 'INVALID_SIGNATURE', 'error' => 'امضای امنیتی درخواست نامعتبر یا منقضی است.'], 403);
        }
        $expected = hash_hmac('sha256', $method . '|' . $route . '|' . $ts, (string)$appCfg['appSignatureSecret']);
        if (!hash_equals($expected, strtolower($sig))) {
            api_json_out(['ok' => false, 'code' => 'INVALID_SIGNATURE', 'error' => 'امضای امنیتی اپلیکیشن تایید نشد.'], 403);
        }
    }
}

// 1. Health (+ safe public app version policy)
if ($method === 'GET' && ($route === '/health' || $route === '/')) {
    api_json_out([
        'ok' => true,
        'service' => 'tarrah-soal-php-rest-api',
        'apiVersion' => 'v1',
        'appVersion' => 'v0.114.0',
        'serverTime' => date('c'),
        'appPolicy' => [
            'minAndroidVersionCode' => (int)$appCfg['minAndroidVersionCode'],
            'latestAndroidVersionCode' => (int)$appCfg['latestAndroidVersionCode'],
            'forceUpdateEnabled' => !empty($appCfg['forceUpdateEnabled']),
            'androidUpdateUrl' => (string)$appCfg['androidUpdateUrl'],
            'androidUpdateMessage' => (string)$appCfg['androidUpdateMessage'],
            'requireAppSignature' => !empty($appCfg['requireAppSignature']),
        ],
    ]);
}

// 2. Request OTP
if ($method === 'POST' && $route === '/auth/request-otp') {
    $body = api_read_json_body();
    $targetRaw = trim((string)($body['target'] ?? ''));
    $mobile = function_exists('auth_normalize_mobile') ? auth_normalize_mobile($targetRaw) : '';
    $email = ($mobile === '' && filter_var($targetRaw, FILTER_VALIDATE_EMAIL)) ? strtolower($targetRaw) : '';
    $target = $mobile !== '' ? $mobile : $email;
    if ($target === '') {
        api_json_out(['ok' => false, 'error' => 'شماره موبایل یا ایمیل معتبر وارد کنید.'], 400);
    }
    $demoOn = !empty($DEMO_OTP_ENABLED);
    $code = $demoOn ? '9999' : (string)random_int(100000, 999999);
    $exp = date('Y-m-d H:i:s', time() + 300);
    $pdo->prepare("INSERT INTO verification_codes (purpose, target, code_hash, expires_at, used) VALUES ('login_api', ?, ?, ?, 0)")
        ->execute([$target, hash('sha256', $code), $exp]);
    api_json_out([
        'ok' => true,
        'target' => $target,
        'expiresInSeconds' => 300,
        'demoMode' => $demoOn,
        'message' => $demoOn ? 'کد تایید آزمایشی ارسال شد (کد: 9999).' : 'کد تایید ارسال شد.',
    ]);
}

// 3. Verify OTP
if ($method === 'POST' && $route === '/auth/verify-otp') {
    $body = api_read_json_body();
    $targetRaw = trim((string)($body['target'] ?? ''));
    $code = trim((string)($body['code'] ?? ''));
    $mobile = function_exists('auth_normalize_mobile') ? auth_normalize_mobile($targetRaw) : '';
    $email = ($mobile === '' && filter_var($targetRaw, FILTER_VALIDATE_EMAIL)) ? strtolower($targetRaw) : '';
    $target = $mobile !== '' ? $mobile : $email;
    if ($target === '' || $code === '') {
        api_json_out(['ok' => false, 'error' => 'موبایل/ایمیل و کد تایید الزامی است.'], 400);
    }
    $valid = (!empty($DEMO_OTP_ENABLED) && $code === '9999');
    if (!$valid) {
        $st = $pdo->prepare("SELECT id, expires_at FROM verification_codes WHERE target = ? AND code_hash = ? AND used = 0 ORDER BY id DESC LIMIT 1");
        $st->execute([$target, hash('sha256', $code)]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if ($row && strtotime((string)$row['expires_at']) >= time()) {
            $valid = true;
            $pdo->prepare("UPDATE verification_codes SET used = 1 WHERE id = ?")->execute([(int)$row['id']]);
        }
    }
    if (!$valid) {
        api_json_out(['ok' => false, 'error' => 'کد تایید نادرست یا منقضی است.'], 401);
    }
    if ($mobile !== '') {
        $st = $pdo->prepare("SELECT * FROM users WHERE mobile = ? LIMIT 1");
        $st->execute([$mobile]);
    } else {
        $st = $pdo->prepare("SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1");
        $st->execute([$email]);
    }
    $user = $st->fetch(PDO::FETCH_ASSOC);
    if (!$user) {
        $uname = $mobile !== '' ? ('u' . substr($mobile, -8)) : substr(explode('@', $email)[0], 0, 24);
        $pdo->prepare("INSERT INTO users (username, password_hash, first_name, last_name, mobile, email, role, plan, storage_quota_bytes) VALUES (?, '', ?, ?, ?, ?, 'teacher', 'free', 10485760)")
            ->execute([$uname, trim((string)($body['firstName'] ?? 'دبیر')), trim((string)($body['lastName'] ?? '')), $mobile, $email]);
        $uid = (int)$pdo->lastInsertId();
        $st2 = $pdo->prepare("SELECT * FROM users WHERE id = ?");
        $st2->execute([$uid]);
        $user = $st2->fetch(PDO::FETCH_ASSOC);
    }
    $issued = api_issue_token($pdo, (int)$user['id']);
    api_json_out(['ok' => true, 'token' => $issued['token'], 'expiresAt' => $issued['expiresAt'], 'user' => api_serialize_user($user)]);
}

// 4. Password Login
if ($method === 'POST' && $route === '/auth/login') {
    $body = api_read_json_body();
    $ident = trim((string)($body['identifier'] ?? $body['username'] ?? ''));
    $pass = (string)($body['password'] ?? '');
    if ($ident === '' || $pass === '') {
        api_json_out(['ok' => false, 'error' => 'نام کاربری و رمز عبور الزامی است.'], 400);
    }
    $mobile = function_exists('auth_normalize_mobile') ? auth_normalize_mobile($ident) : '';
    $st = $pdo->prepare("SELECT * FROM users WHERE LOWER(username) = ? OR (mobile != '' AND mobile = ?) OR (email != '' AND LOWER(email) = ?) LIMIT 1");
    $st->execute([strtolower($ident), $mobile !== '' ? $mobile : '__none__', strtolower($ident)]);
    $user = $st->fetch(PDO::FETCH_ASSOC);
    if (!$user || empty($user['password_hash']) || !password_verify($pass, (string)$user['password_hash'])) {
        api_json_out(['ok' => false, 'error' => 'نام کاربری یا رمز عبور نادرست است.'], 401);
    }
    $issued = api_issue_token($pdo, (int)$user['id']);
    api_json_out(['ok' => true, 'token' => $issued['token'], 'expiresAt' => $issued['expiresAt'], 'user' => api_serialize_user($user)]);
}

// 5. Register
if ($method === 'POST' && $route === '/auth/register') {
    $body = api_read_json_body();
    $username = strtolower(trim((string)($body['username'] ?? '')));
    $pass = (string)($body['password'] ?? '');
    if (strlen($username) < 3 || strlen($pass) < 6) {
        api_json_out(['ok' => false, 'error' => 'نام کاربری حداقل ۳ و رمز عبور حداقل ۶ کاراکتر باشد.'], 400);
    }
    $chk = $pdo->prepare("SELECT id FROM users WHERE LOWER(username) = ? LIMIT 1");
    $chk->execute([$username]);
    if ($chk->fetchColumn()) {
        api_json_out(['ok' => false, 'error' => 'این نام کاربری قبلاً ثبت شده است.'], 409);
    }
    $mobile = function_exists('auth_normalize_mobile') ? auth_normalize_mobile((string)($body['mobile'] ?? '')) : '';
    $email = filter_var((string)($body['email'] ?? ''), FILTER_VALIDATE_EMAIL) ? strtolower((string)$body['email']) : '';
    $pdo->prepare("INSERT INTO users (username, password_hash, first_name, last_name, mobile, email, role, plan, storage_quota_bytes) VALUES (?, ?, ?, ?, ?, ?, 'teacher', 'free', 10485760)")
        ->execute([$username, password_hash($pass, PASSWORD_DEFAULT), trim((string)($body['firstName'] ?? 'دبیر')), trim((string)($body['lastName'] ?? '')), $mobile, $email]);
    $uid = (int)$pdo->lastInsertId();
    $st = $pdo->prepare("SELECT * FROM users WHERE id = ?");
    $st->execute([$uid]);
    $user = $st->fetch(PDO::FETCH_ASSOC);
    $issued = api_issue_token($pdo, $uid);
    api_json_out(['ok' => true, 'token' => $issued['token'], 'expiresAt' => $issued['expiresAt'], 'user' => api_serialize_user($user)], 201);
}

// 6. Plans & Landing (Public)
if ($method === 'GET' && $route === '/plans') {
    api_json_out([
        'ok' => true,
        'plans' => [
            ['id' => 'free', 'name' => 'معلم عادی (رایگان)', 'priceRials' => 0, 'priceDisplay' => 'رایگان', 'period' => 'همیشگی', 'quotaMb' => 10, 'featured' => false, 'features' => ['طراحی نامحدود سؤالات ۵ گانه', '۱۱ قالب سربرگ رسمی A4', 'ورود JSON هوش مصنوعی', 'خروجی Word و PDF']],
            ['id' => 'pro', 'name' => 'پلن حرفه‌ای دبیران', 'priceRials' => 1900000, 'priceDisplay' => '۱۹۰,۰۰۰ تومان', 'period' => 'ماهانه', 'quotaMb' => 50, 'featured' => true, 'features' => ['۵۰ مگابایت فضای ذخیره', 'دسترسی کامل به بانک عمومی', 'همگام‌سازی وب و اندروید', 'اشتراک‌گذاری با همکاران']],
            ['id' => 'vip', 'name' => 'پلن ویژه مدارس و هنرستان‌ها', 'priceRials' => 9500000, 'priceDisplay' => '۹۵۰,۰۰۰ تومان', 'period' => 'سال تحصیلی', 'quotaMb' => 100, 'featured' => false, 'features' => ['۱۰۰ مگابایت فضای اختصاصی', 'سربرگ اختصاصی لوگودار', 'پشتیبانی اولویت‌دار', 'خرید از وب، بازار و مایکت']],
        ],
    ]);
}

if ($method === 'GET' && $route === '/landing') {
    $cfg = function_exists('auth_get_landing_settings') ? auth_get_landing_settings($pdo) : [];
    api_json_out(['ok' => true, 'settings' => $cfg]);
}

if ($method === 'GET' && $route === '/changelog') {
    api_json_out([
        'ok' => true,
        'entries' => [
            [
                'version' => '0.114.0',
                'date' => '1405/10/06',
                'titleFa' => 'اشتراک خودکار اپ روی تاپیک tarahsoal_all و پشتیبانی topic در کلودفلر ورکر',
                'titleEn' => 'Auto-subscribe to tarahsoal_all topic & Cloudflare Worker topic support',
                'itemsFa' => [
                    'اشتراک خودکار اپلیکیشن روی تاپیک tarahsoal_all و ساخت کانال tarahsoal_announcements_v2 با اولویت بالا هنگام اجرا',
                    'درخواست مجوز POST_NOTIFICATIONS در اندروید ۱۳+ و خواندن مستقیم linkUrl از داده‌های FCM',
                    'پشتیبانی اختیاری از ارسال به topic در کلودفلر ورکر بدون تغییر در ارسال توکنی فعلی سایت',
                ],
                'itemsEn' => [
                    'Auto-subscribed the app to tarahsoal_all and created IMPORTANCE_HIGH channel tarahsoal_announcements_v2 on startup',
                    'Requested POST_NOTIFICATIONS early on Android 13+ and handled FCM data.linkUrl taps',
                    'Added optional topic sending to Cloudflare Worker without changing the site token-based flow',
                ],
            ],
            [
                'version' => '0.113.0',
                'date' => '1405/10/05',
                'titleFa' => 'نمایش کارتی فشرده تاریخچه اعلان‌ها و تبدیل تمام تاریخ‌ها به شمسی',
                'titleEn' => 'Compact notification card grid & Shamsi (Jalali) dates',
                'itemsFa' => [
                    'تبدیل تاریخچه اعلان‌ها در پنل وب و PHP به کارت ویو فشرده و واکنش‌گرا در چند ستون',
                    'تبدیل تمام تاریخ‌های نمایشی اعلان‌ها، پشتیبان‌ها و آزمون‌ها به تقویم شمسی با ارقام فارسی',
                ],
                'itemsEn' => [
                    'Converted notification history into a compact multi-column card grid in React & PHP panels',
                    'Converted displayed notification, backup, and exam dates to Shamsi (Jalali) format',
                ],
            ],
            [
                'version' => '0.112.0',
                'date' => '1405/10/05',
                'titleFa' => 'رفع مشکل لینک در ارسال مجدد اعلان و امکان باز کردن صفحات داخل اپلیکیشن',
                'titleEn' => 'Fixed resend notification links & added in-app destination targets',
                'itemsFa' => [
                    'رفع مشکل پریدن لینک و باز شدن اپ به‌جای سایت در ارسال مجدد نوتیفیکیشن',
                    'باز شدن قطعی لینک‌های وب در مرورگر گوشی و پشتیبانی از باز کردن صفحات داخل اپلیکیشن (app://)',
                    'عدم درج لینک‌های داخلی app:// در پیام‌های تلگرام و نمایش برچسب مقصد در تاریخچه اعلان‌ها',
                ],
                'itemsEn' => [
                    'Fixed resend notifications losing their link and opening the app instead of the browser',
                    'Ensured external web links open in the browser and supported in-app app:// screen targets',
                    'Skipped internal app:// targets in Telegram messages and showed readable destination badges',
                ],
            ],
            [
                'version' => '0.111.0',
                'date' => '1405/10/05',
                'titleFa' => 'رفع کرش همکاران، تم یاسی غنی‌تر، جداسازی db.config.php، تاریخچه تمام‌عرض با نمودار و حذف اعلان تکراری',
                'titleEn' => 'Colleagues crash fix, richer lilac UI, db.config.php split, phone-style notification feed & deduplication',
                'itemsFa' => [
                    'رفع خطای توقف صفحه همکاران و اشتراک‌گذاری با کوئری ایمن آزمون‌های اشتراکی ($sharedExams)',
                    'غنی‌تر کردن تم یاسی و زردآلویی، خوانایی دکمه «پوسته»، کارت فضای مصرفی و رفع بریدگی افقی فرم‌ها',
                    'جداسازی اطلاعات دیتابیس در db.config.php و بازطراحی تاریخچه اعلان‌ها با کارت تمام‌عرض گوشی و نمودار تحویل',
                    'جلوگیری از ارسال و نمایش تکراری اعلان‌ها (حداکثر ۱ بار برای هر کاربر) در سرور، کلودفلر ورکر و اندروید',
                ],
                'itemsEn' => [
                    'Fixed the Colleagues tab PHP 8 crash by safely querying shared exams ($sharedExams)',
                    'Enriched Aurora Lilac/Dusk contrast, fixed Theme button readability, storage card text, and horizontal form clipping',
                    'Separated DB credentials into db.config.php and rebuilt notification history as full-width phone-style cards with delivery chart',
                    'Enforced 1-per-user notification deduplication across server, Cloudflare Worker, and Android app',
                ],
            ],
            [
                'version' => '0.110.0',
                'date' => '1405/10/05',
                'titleFa' => 'بازطراحی ظاهر مدرن یاسی و زردآلویی و سازماندهی کامل تاریخچه اعلان‌ها',
                'titleEn' => 'Aurora Lilac & Dusk UI redesign and organized notification history',
                'itemsFa' => [
                    'افزودن تم پیش‌فرض «یاسی و زردآلویی» و حالت شب هماهنگ «شبانه یاسی» در نسخه وب، پنل PHP و طراح سؤال (با حفظ ۷ تم قبلی)',
                    'بازطراحی منوها، کارت‌ها، دکمه‌ها و جداول مدیریت بدون تغییر در خروجی‌های HTML، PDF، Word و A4',
                    'افزودن جستجو، فیلتر مخاطب و کانال، آمار خلاصه، جزئیات کامل، ارسال مجدد و حذف اعلان‌ها در تاریخچه',
                ],
                'itemsEn' => [
                    'Added default Aurora Lilac theme and paired Aurora Dusk dark mode across React web, PHP panel, and exam builder',
                    'Refreshed menus, cards, buttons, and admin tables without touching HTML, PDF, Word, or A4 outputs',
                    'Added search, audience/channel filters, summary stats, details modal, resend, and delete for notification history',
                ],
            ],
            [
                'version' => '0.109.0',
                'date' => '1405/10/05',
                'titleFa' => 'فعال‌سازی کامل Firebase FCM HTTP v1 از طریق Cloudflare Worker (اعلان آنی با اپ بسته)',
                'titleEn' => 'Enabled full Firebase FCM HTTP v1 via Cloudflare Worker (instant closed-app push)',
                'itemsFa' => [
                    'افزودن Firebase Cloud Messaging و سرویس TarahMessagingService در اندروید با پشتیبانی از سکرت Google_Service در GitHub Actions',
                    'ثبت خودکار توکن دستگاه و دریافت اعلان با اولویت بالا (کانال tarahsoal_announcements_v2) حتی وقتی برنامه کاملاً بسته است',
                    'ارسال دسته‌ای ۴۰تایی توکن‌ها از سرور به Cloudflare Worker و سپس Firebase FCM HTTP v1 بدون تماس مستقیم سرور ایران با گوگل',
                ],
                'itemsEn' => [
                    'Added Firebase Cloud Messaging & TarahMessagingService in Android with automatic Google_Service secret handling in GitHub Actions',
                    'Synced device FCM tokens automatically and enabled high-priority push delivery (tarahsoal_announcements_v2) even when app is closed',
                    'Enabled 40-token batch relay to Cloudflare Worker and Firebase FCM HTTP v1 with no direct Google calls from the server',
                ],
            ],
            [
                'version' => '0.108.0',
                'date' => '1405/10/05',
                'titleFa' => 'حذف کامل Direct FCM، پیش‌فرض Cloudflare Worker و تلگرام روی کلودفلر و ارتقای اعلان زنده گوشی',
                'titleEn' => 'Removed Direct FCM, defaulted to Cloudflare Worker + Telegram via Worker, upgraded Android live notifications',
                'itemsFa' => [
                    'حذف کامل مسیر مستقیم Google FCM و تنظیمات قدیمی آن از پنل مدیر و API',
                    'پیش‌فرض کردن Cloudflare Worker برای رله و ارسال تلگرام از طریق کلودفلر با پیام خطای شفاف',
                    'ارتقای دریافت اعلان اندروید با چک فوری ON_RESUME، چک ۳۰ ثانیه‌ای هنگام باز بودن اپ، صدا/لرزش و نمایش بج خوانده‌نشده',
                ],
                'itemsEn' => [
                    'Completely removed Direct Google FCM and legacy credential fields from admin panel and API',
                    'Defaulted relay and Telegram delivery to Cloudflare Worker with explicit actionable error reporting',
                    'Upgraded Android direct notification polling with ON_RESUME + 30s foreground checks, sound/vibration, and unread badge',
                ],
            ],
            [
                'version' => '0.107.0',
                'date' => '1405/10/05',
                'titleFa' => 'رفع فوری خطای 500 در api.php و حالت آفلاین اپ، و افزودن تب کامل «اپلیکیشن و نوتیفیکیشن» در پنل مدیر PHP',
                'titleEn' => 'Hotfix for fatal PHP 500 syntax error causing offline mode, and added full Mobile App & Notifications tab to PHP Admin Panel',
                'itemsFa' => [
                    'رفع خطای سینتکس بحرانی در api.php (تابع PDF جایگزین) که باعث خطای HTTP 500 در ذخیره سربرگ، ویرایش سوال و آفلاین شدن اپلیکیشن موبایل می‌شد',
                    'افزودن ارتقای خودکار ستون‌های جدول questions و exams (شامل logo_data_url به MEDIUMTEXT در MySQL) و مسیر جایگزین POST برای ویرایش سوال',
                    'رفع سازگاری با PHP 7.4 (جایگزینی str_contains) و افزودن بررسی دقیق regex آدرس Worker',
                    'افزودن تب کامل «اپلیکیشن و نوتیفیکیشن» در پنل مدیر وب نسخه PHP (panel.php?tab=mobile_app) برای دسترسی نسخه گوشی، آپدیت اجباری، تست زنده ۳ مسیر و ارسال نوتیفیکیشن',
                ],
                'itemsEn' => [
                    'Fixed fatal PHP syntax error in api_generate_minimal_pdf that caused HTTP 500 on header save, question edit, and Android offline fallback',
                    'Added auto-migration for missing questions/exams columns (including MySQL MEDIUMTEXT logo_data_url) and POST fallback for question updates',
                    'Removed PHP 8-only str_contains calls for PHP 7.4 compatibility and hardened SSRF IP regex escaping',
                    'Added full Mobile App & Notifications tab in PHP Admin Panel (panel.php?tab=mobile_app) with force-update, 3-channel test, and push broadcast',
                ],
            ],
            [
                'version' => '0.106.0',
                'date' => '1405/10/05',
                'titleFa' => 'سه مسیر ارسال نوتیفیکیشن، تست زنده، دسته‌بندی ۴۰تایی ورکر و بات سرورلس تلگرام',
                'titleEn' => '3-channel push delivery, live test probe, 40-token Worker batching & Telegram Serverless bot',
                'itemsFa' => [
                    'افزودن تست زنده هر سه مسیر (FCM مستقیم، Cloudflare Worker و Telegram Serverless)',
                    'دسته‌بندی ۴۰تایی توکن‌ها روی رله کلودفلر ورکر برای رعایت سقف ۵۰ درخواست در هر اجرا',
                    'افزودن ارسال جایگزین خودکار (Auto-Fallback) با تایم‌اوت کوتاه و گزارش تایید کانال‌ها',
                ],
                'itemsEn' => [
                    'Added live probe for Direct FCM, Cloudflare Worker, and Telegram Serverless',
                    'Added 40-token Worker batching for Cloudflare free-tier subrequest limits',
                    'Added non-blocking Auto-Fallback cascade and per-channel confirmation report',
                ],
            ],
            [
                'version' => '0.105.0',
                'date' => '1405/10/05',
                'titleFa' => 'رله کلودفلر ورکر برای FCM/تلگرام (سرور ایران)، اعلان مستقیم اندروید و رفع خطای بیلد',
                'titleEn' => 'Cloudflare Worker relay for FCM/Telegram, direct Android notifications & build fix',
                'itemsFa' => [
                    'پشتیبانی کامل از رله رایگان Cloudflare Worker برای ارسال FCM v1 و پیام تلگرام از سرور ایران',
                    'افزودن تست اتصال زنده ورکر و کنترل‌های کامل در پنل مدیر وب',
                    'افزودن اعلان پس‌زمینه مستقیم WorkManager در اندروید و رفع خطای کامپایل EduTagBadge',
                ],
                'itemsEn' => [
                    'Added Cloudflare Worker relay support for FCM v1 and optional Telegram forwarding from Iran servers',
                    'Added live Worker health test endpoint and Admin Panel controls',
                    'Added direct Android WorkManager background notifications and fixed EduTagBadge compile error',
                ],
            ],
            [
                'version' => '0.104.0',
                'date' => '1405/10/05',
                'titleFa' => 'رفع ذخیره سربرگ و سینک A4، PDF سمت سرور، امنیت API، به‌روزرسانی اجباری و نوتیفیکیشن',
                'titleEn' => 'Header save & A4 sync, server-side PDF, API security, force update & push notifications',
                'itemsFa' => [
                    'رفع مشکل ذخیره‌نشدن سربرگ و افزودن مسیر پشتیبان POST و PATCH برای هاست‌های محدودکننده PUT',
                    'افزودن تولید و دانلود مستقیم PDF آزمون، پاسخ‌نامه و برگ پاسخ سمت سرور',
                    'افزودن امنیت اختصاصی اپلیکیشن (شناسه اپ، امضای HMAC-SHA256 اختیاری و پنجره ۵ دقیقه‌ای ضدتکرار)',
                    'افزودن کنترل حداقل نسخه و قفل به‌روزرسانی اجباری (HTTP 426) و ارسال/دریافت نوتیفیکیشن‌های اپ',
                ],
                'itemsEn' => [
                    'Fixed header save persistence and added POST/PATCH update fallbacks for hosts blocking PUT',
                    'Added server-side PDF export for exam, answer key, and student sheet',
                    'Added official app API guard (App ID, optional HMAC-SHA256 with 5-min anti-replay window)',
                    'Added minimum version force-update gating (HTTP 426) and app notification broadcasts',
                ],
            ],
            [
                'version' => '0.103.0',
                'date' => '1405/10/05',
                'titleFa' => 'خروجی PDF مستقیم A4، ذخیره شناور و پیش‌نمایش زنده سربرگ، لودینگ مکعبی، لیزی لود و ۳ تم جدید',
                'titleEn' => 'Direct A4 PDF export, floating header Save & live preview, Building Cube loader, infinite scroll & 3 new themes',
                'itemsFa' => [
                    'افزودن خروجی مستقیم PDF برگه آزمون، پاسخ‌نامه کلید و برگ پاسخ دانش‌آموز مستقیماً از برگه A4 سرور روی گوشی',
                    'توقف ذخیره خودکار سربرگ هنگام انتخاب قالب، افزودن دکمه شناور ذخیره سربرگ و پیش‌نمایش زنده در تب A4',
                    'جایگزینی تمام لودینگ‌های اپ با انیمیشن سه‌بعدی Building Cube و متن فارسی',
                    'رفع کامل همپوشانی کیبورد در صفحات ورود، کد تایید و ثبت‌نام با imePadding و اسکرول خودکار',
                    'پیاده‌سازی لیزی لود بی‌نهایت (۱۲تایی) در داشبورد، آرشیو فایل‌ها، انتخابگر تصویر و بانک سوالات',
                    'ادغام آزمون‌های شخصی و سایت در بانک سوالات با برچسب تکی، منوی انتخاب پایه، انتخابگر جستجوپذیر جدیدترین-بالا و افزودن کل آزمون',
                    'افزودن سه تم رنگی جدید فقط در اندروید: تم طلایی، تم انرژی‌ک و تم شادی',
                ],
                'itemsEn' => [
                    'Added direct on-device A4 PDF export from server-rendered HTML',
                    'Stopped header auto-save on template tap, added floating Save bar and live draft A4 preview',
                    'Replaced app-wide spinners with 3D Building Cube loader with Persian labels',
                    'Fixed soft keyboard overlapping OTP, password, and register inputs',
                    'Added infinite-scroll lazy loading across Dashboard, Media Library, Archive Picker, and Question Bank',
                    'Merged personal and site exams in Question Bank with grade dropdown, searchable newest-first target picker, and one-tap Add Whole Exam',
                    'Added 3 Android-only themes in Settings: Golden, Energetic, and Joy',
                ],
            ],
            [
                'version' => '0.102.0',
                'date' => '1405/10/05',
                'titleFa' => 'ویرایشگر دیداری بلوکی (WYSIWYG) در اندروید برای فارسی، انگلیسی و پاسخ + اصلاح عرض ستون بارم',
                'titleEn' => 'Native Visual Block WYSIWYG Editor in Android + Compact Score Column',
                'itemsFa' => [
                    'ساخت ویرایشگر دیداری بلوکی در اندروید برای نمایش ویژوال جدول، وصل‌کردنی، تصویر و فرمول به‌جای کد خام',
                    'امکان نوشتن و درج متن و بلوک قبل، بین و بعد از هر آیتم در بخش‌های فارسی، انگلیسی و پاسخ‌نامه',
                    'دکمه‌های آیکونی بدون شکستگی خط روی تمام بلوک‌ها + کلیک برای ویرایش ویژوال فرمول، جدول و وصل‌کردنی',
                    'اصلاح عرض ستون‌های ردیف و بارم و حذف فاصله اضافه اطراف جدول در پیش‌نمایش زنده A4 اندروید',
                    'اصلاح نوار وضعیت بالای گوشی (Status Bar) با حالت نیمه‌شفاف و آیکون‌های تطبیقی روشن/تاریک',
                ],
                'itemsEn' => [
                    'Built native VisualBlockRichEditor in Android replacing raw tokens with visual cards',
                    'Guaranteed editable text slots before, between, and after every block in Persian, English, and answer fields',
                    'Added compact icon actions and tap-to-edit visual dialogs for tables, matching, and formulas',
                    'Tightened Row/Score column sizing and spacing around tables in Android live A4 preview',
                    'Fixed Android status bar translucency and adaptive dark/light icon contrast',
                ],
            ],
            [
                'version' => '0.101.0',
                'date' => '1405/10/05',
                'titleFa' => 'درج جدول و وصل‌کردنی دقیقاً در محل نشانگر داخل متن، کشیدن و رها کردن و دکمه خط بعد',
                'titleEn' => 'Cursor-aware inline table & matching insertion, drag-and-drop reordering & after-line caret jump',
                'itemsFa' => [
                    'درج جدول معمولی و جدول وصل‌کردنی دقیقاً در محل نشانگر داخل متن سوال در وب، PHP و اندروید',
                    'انتقال جدول وصل‌کردنی ([[MATCHING]]) به داخل ادیتور با کارت ویژوال قابل کشیدن و رها کردن و حذف تکرار در پایین سوال',
                    'افزودن دکمه‌های بالا/پایین، ویرایش، حذف و «↳ خط بعد» برای ادامه فوری تایپ پس از جدول',
                    'اصلاح شناسه‌های فرم در پکیج PHP و همگام‌سازی پیش‌نمایش زنده و چاپ با توکن [[MATCHING]]',
                ],
                'itemsEn' => [
                    'Inserted tables and matching blocks at the exact caret position across Web, PHP, and Android',
                    'Moved matching blocks ([[MATCHING]]) inline inside editors as draggable visual cards without duplication',
                    'Added up/down, edit, delete, and after-line caret jump buttons on every table and matching card',
                    'Fixed PHP form element IDs and synced live preview and print output with inline [[MATCHING]] tokens',
                ],
            ],
            [
                'version' => '0.100.0',
                'date' => '1405/10/05',
                'titleFa' => 'آیکون دایره‌ای، انتخابگر آرشیو سایت، فونت واقعی خروجی، پیش‌نمایش زنده تک‌سوال A4 و کارت ویژوال وصل‌کردنی',
                'titleEn' => 'Circular icon, archive-first picker, real export fonts, live single-question A4 preview, visual matching cards',
                'itemsFa' => [
                    'دایره‌ای کردن آیکون اصلی فایل نصبی اندروید و افزودن انتخابگر آرشیو تصاویر سایت قبل از آپلود از گوشی',
                    'بارگذاری واقعی فونت‌های فارسی در خروجی‌های HTML/A4 سرور و افزودن انتخابگر فونت در موبایل',
                    'اصلاح درج دقیق فرمول، تصویر و جدول در محل نشانگر داخل متن سوال و افزودن پیش‌نمایش زنده تک‌سوال A4 با زوم دوانگشتی',
                    'افزودن کارت ویژوال قابل ویرایش جدول وصل‌کردنی در وب، PHP و اندروید',
                ],
                'itemsEn' => [
                    'Set circular APK launcher icon and archive-first image picker before device upload',
                    'Loaded real Persian webfonts in server HTML/A4 exports and added mobile font selectors',
                    'Fixed cursor-aware insertion and added live unsaved single-question A4 preview with pinch-to-zoom',
                    'Added visual editable matching table cards across React web, PHP, and Android',
                ],
            ],
            [
                'version' => '0.98.0',
                'date' => '1405/10/05',
                'titleFa' => 'رفع خطای HTTP 200 خروجی و A4، درج تصویر داخل جدول، حذف همه تصاویر با صفحه‌بندی ۱۰تایی و ابزارک آیکونی',
                'titleEn' => 'Fix HTTP 200 export/A4 bug, table cell images, full media delete & pagination, inline icon toolbars',
                'itemsFa' => [
                    'پاک‌سازی بافر خروجی و خاموش‌کردن هشدارهای PHP در api.php و رفع خطای HTTP 200 در دریافت خروجی و پیش‌نمایش A4 اندروید',
                    'افزودن امکان حذف مستقیم تصاویر داخل آزمون‌ها از DELETE /media/{id} و صفحه‌بندی ۱۰ تصویر در هر صفحه',
                    'افزودن دکمه درج تصویر درون سلول جدول و نوار ابزارک آیکونی فشرده در سوال، کد، پاسخ‌نامه و گزینه‌ها',
                    'محدودسازی ورود/خروجی JSON در همه پنل‌ها و خروجی HTML در موبایل صرفاً به مدیر کل',
                ],
                'itemsEn' => [
                    'Cleared output buffers and disabled stray PHP warnings in api.php; fixed HTTP 200 discard bug in Android',
                    'Enabled deleting embedded exam images via DELETE /media/{id} and 10-per-page media pagination',
                    'Added image insertion inside table cells and compact icon-only toolbars with tooltips',
                    'Restricted JSON import/export across all panels and HTML exports on mobile to super admin',
                ],
            ],
            [
                'version' => '0.97.0',
                'date' => '1405/10/04',
                'titleFa' => 'رفع کلید سشن خروجی api.php، پیش‌نمایش دقیق A4 سرور و تجمیع تصاویر در /media',
                'titleEn' => 'Fixed api.php Export Bridge, Server A4 Preview & Full Media Library Aggregation',
                'itemsFa' => [
                    'اصلاح کلید سشن به tarrah_user_id و افزودن احراز هویت Bearer/?token= در auth.php',
                    'پشتیبانی از حالت پیش‌نمایش inline در خروجی‌های HTML برای نمایش دقیق در WebView اندروید',
                    'تجمیع تصاویر آپلود شده و تصاویر داخل آزمون‌ها در /media با لینک media.php?id=',
                ],
                'itemsEn' => [
                    'Fixed session key to tarrah_user_id and added Bearer/?token= auth in auth.php',
                    'Added inline preview support for HTML exports used by Android A4 preview',
                    'Aggregated user_uploads and embedded exam images in /media with media.php?id= URLs',
                ],
                'tags' => ['android', 'web', 'docx', 'ui'],
            ],
            [
                'version' => '0.96.0',
                'date' => '1405/10/04',
                'titleFa' => 'آیکون جدید + تجربه کاربری حرفه‌ای الهام‌گرفته از وردپرس + ذخیره کامل سربرگ در API',
                'titleEn' => 'New Launcher Icons + WordPress-Inspired Native UX + Full Header API Persistence',
                'itemsFa' => [
                    'افزودن آیکون‌های رسمی مربعی و دایره‌ای (و Adaptive Icon) برای اپلیکیشن اندروید و وب',
                    'ذخیره کامل فیلدهای لوگو، تکرار سربرگ و کادر مصحح در روت PUT /exams/:id نسخه PHP API',
                    'بازطراحی داشبورد و ویرایشگر سوال با استاندارد حرفه‌ای و روان شبیه اپ WordPress Android',
                    'نوار ابزار چسبان و دسترس‌پذیر، وضعیت زنده ذخیره در سربرگ و منوی عملیات سریع روی هر آزمون',
                ],
                'itemsEn' => [
                    'Added official square, round, and adaptive launcher icons for Android and web favicon',
                    'Persisted logo_data_url, header_repeat_mode, and grader_row_mode in PHP API PUT /exams/:id',
                    'Polished Dashboard and Question Editor with WordPress Android-grade clarity and responsiveness',
                    'Added sticky quick formatting toolbar, live save status indicator, and exam overflow actions',
                ],
                'tags' => ['android', 'web', 'ui', 'editor'],
            ],
            [
                'version' => '0.94.0',
                'date' => '1405/10/04',
                'titleFa' => 'ویرایشگر تمام‌صفحه، رندر جدول و تصاویر، زوم A4 و رفع حاشیه بالای صفحات',
                'titleEn' => 'Full-Screen Editor, Real Tables & Images, Zoomable A4 & Full-Bleed Edge-to-Edge',
                'itemsFa' => [
                    'تمام‌صفحه شدن کامل برنامه و منوی کشویی، فارسی‌سازی اعداد و ترجمه نام پلن‌ها',
                    'منوهای کشویی رسمی پایه، نوبت و دوره، لیست آکاردئونی سوالات و ویرایشگر تمام‌صفحه',
                    'رندر کامل جداول ساختاریافته و خطی، تصاویر و زوم دو‌انگشتی برگه A4',
                ],
                'itemsEn' => [
                    'Full edge-to-edge layout, Persian digits, localized plan names, and official dropdowns',
                    'Collapsible accordion questions list and full-screen Question Editor',
                    'Real native table/image rendering and pinch-to-zoom A4 paper preview',
                ],
                'tags' => ['android', 'editor', 'ui'],
            ],
            [
                'version' => '0.93.0',
                'date' => '1405/10/03',
                'titleFa' => 'نسخه کامل اندروید (۱۰۰٪ امکانات وب) + انیمیشن‌های زنده + رفع بک و سوییچ',
                'titleEn' => 'Full Web Parity Android App + Lively Animations + Back & Switch Fixes',
                'itemsFa' => [
                    'اجرای کامل ویرایشگر حرفه‌ای، فرمول‌ها، جدول‌ها، تصاویر/برشگر، ۱۱ سربرگ A4 و پنل مدیر کل داخل اپ اندروید',
                    'افزودن منوی کشویی سایدبار، نوار پایین انیمیشنی و مرکز خروجی (Word، Excel، PDF، JSON، HTML)',
                    'افزودن انیمیشن‌های نرم و زنده در جابه‌جایی صفحات، کارت‌ها و دکمه‌ها',
                    'افزودن خروجی اکسل (CSV UTF-8 BOM) در بسته PHP و اندروید',
                    'اصلاح دکمه Back (دوبار بک برای خروج) و رنگ دکمه Switch در حالت روز',
                ],
                'itemsEn' => [
                    'Full website editor, KaTeX math, tables, cropper, 11 A4 headers, and Admin Console',
                    'Animated Sidebar Drawer, bouncy Bottom Bar, and Export Center',
                    'Lively spring animations across pages, cards, and buttons',
                    'UTF-8 BOM Excel CSV export in PHP and Android',
                    'Fixed double-back-to-exit and Switch Day mode contrast',
                ],
                'tags' => ['android', 'web', 'ui'],
            ],
            [
                'version' => '0.91.0',
                'date' => '1405/10/03',
                'titleFa' => 'رفع خطای ۴۰۴ و ۴۰۵ در اتصال اپ اندروید به هاست PHP',
                'titleEn' => 'Fix 404/405 when connecting Android app to PHP host',
                'itemsFa' => [
                    'اصلاح نرمال‌سازی آدرس api.php/v1/ در اپلیکیشن اندروید (حذف تکرار اشتباه /api/v1/)',
                    'افزودن فایل .htaccess به بسته PHP برای پشتیبانی همزمان از /api/v1 و /api.php/v1 و عبور هدر Authorization',
                    'اصلاح دکمه تست اتصال در صفحه ورود و تنظیمات اپ اندروید برای نمایش دقیق نتیجه',
                ],
                'itemsEn' => [
                    'Fixed api.php/v1/ URL normalization in Android ApiConfig',
                    'Added .htaccess rewrite rule in PHP package for /api/v1 and Authorization header forwarding',
                    'Fixed Test Connection dialog race condition in Android app',
                ],
                'tags' => ['android', 'web'],
            ],
            [
                'version' => '0.90.0',
                'date' => '1405/10/03',
                'titleFa' => 'فعال‌سازی بیلد اجباری امضاشده در گیت‌هاب اکشنز',
                'titleEn' => 'Strict Signed Release APK in GitHub Actions',
                'itemsFa' => [
                    'حذف فالبک Debug و اجباری کردن ۴ سکرت امضای گیت‌هاب',
                    'اعتبارسنجی کلید با keytool و بررسی امضای نهایی با apksigner',
                    'هماهنگی اسکریپت PowerShell با O=BLPSoftar و مسیر tarahsoal-secrets.txt',
                ],
                'itemsEn' => [
                    'Removed Debug fallback; strictly requires all 4 signing secrets',
                    'Added keytool validation and apksigner V1/V2/V3 verification',
                    'Updated PowerShell helper to O=BLPSoftar and tarahsoal-secrets.txt',
                ],
                'tags' => ['android', 'ci'],
            ],
            [
                'version' => '0.89.0',
                'date' => '1405/10/03',
                'titleFa' => 'نسخه کامل اندروید کاتلین + تم آموزشی + بیلد خودکار گیت‌هاب',
                'titleEn' => 'Complete Android Kotlin App + Education Theme + GitHub Actions',
                'itemsFa' => [
                    'طراحی کامل اپلیکیشن اندروید با شناسه com.blpsoftar.tarahsoal بر اساس تم Education App UI',
                    'سه فونت فارسی قابل انتخاب: وزیر، لاله‌زار و کارا',
                    'حالت روز و شب و دو زبان فارسی (RTL) و انگلیسی (LTR)',
                    'ذخیره‌سازی فایل‌ها در Downloads/tarahsaol یا Documents/tarahsaol',
                    'پنل کامل مدیر کل در اندروید و بیلد خودکار APK امضاشده در گیت‌هاب اکشنز',
                ],
                'itemsEn' => [
                    'Full Android Kotlin app (com.blpsoftar.tarahsoal) with Education App UI theme',
                    'Selectable Vazir, Lalezar, and Kara fonts + Day/Night + FA/EN',
                    'Exports saved to Downloads/tarahsaol or Documents/tarahsaol',
                    'Super Admin console + GitHub Actions signed APK workflow',
                ],
                'tags' => ['android', 'web', 'ci'],
            ],
            [
                'version' => '0.88.0',
                'date' => '1405/10/02',
                'titleFa' => 'رفع فاصله اضافه کنار متن‌های بولد در Word موبایل',
                'titleEn' => 'Fixed DOCX phantom spacing next to bold text in Office Mobile',
                'itemsFa' => ['حذف کاراکترهای مخفی LRM در بخش‌های انگلیسی و اصلاح w:bCs'],
                'itemsEn' => ['Removed stray LRM marks inside LTR runs and omitted w:bCs on Latin runs'],
                'tags' => ['web', 'docx'],
            ],
        ],
    ]);
}

// --- Protected Endpoints ---
$user = api_require_user($pdo);
$uid = (int)$user['id'];
$isAdmin = (($user['role'] ?? '') === 'super_admin');

if ($method === 'GET' && $route === '/auth/me') {
    api_json_out(['ok' => true, 'user' => api_serialize_user($user)]);
}

if ($method === 'PUT' && $route === '/auth/me') {
    $body = api_read_json_body();
    $fn = array_key_exists('firstName', $body) ? trim((string)$body['firstName']) : (string)($user['first_name'] ?? '');
    $ln = array_key_exists('lastName', $body) ? trim((string)$body['lastName']) : (string)($user['last_name'] ?? '');
    $em = array_key_exists('email', $body) ? trim((string)$body['email']) : (string)($user['email'] ?? '');
    $jt = array_key_exists('jobTitle', $body) ? trim((string)$body['jobTitle']) : (string)($user['job_title'] ?? 'دبیر');
    $sn = array_key_exists('schoolName', $body) ? trim((string)$body['schoolName']) : (string)($user['school_name'] ?? '');
    $pass = isset($body['password']) ? (string)$body['password'] : '';
    if (strlen($pass) >= 6) {
        $pdo->prepare("UPDATE users SET first_name = ?, last_name = ?, email = ?, job_title = ?, school_name = ?, password_hash = ? WHERE id = ?")
            ->execute([$fn, $ln, $em, $jt, $sn, password_hash($pass, PASSWORD_DEFAULT), $uid]);
    } else {
        $pdo->prepare("UPDATE users SET first_name = ?, last_name = ?, email = ?, job_title = ?, school_name = ? WHERE id = ?")
            ->execute([$fn, $ln, $em, $jt, $sn, $uid]);
    }
    $stU = $pdo->prepare("SELECT * FROM users WHERE id = ? LIMIT 1");
    $stU->execute([$uid]);
    $updatedUser = $stU->fetch(PDO::FETCH_ASSOC);
    api_json_out(['ok' => true, 'user' => api_serialize_user($updatedUser ?: $user)]);
}

if ($method === 'POST' && $route === '/auth/logout') {
    $pdo->prepare("DELETE FROM user_api_tokens WHERE token_hash = ?")->execute([(string)$user['_token_hash']]);
    api_json_out(['ok' => true]);
}

// Exams list & create
if ($method === 'GET' && $route === '/exams') {
    if ($isAdmin) {
        $st = $pdo->query("SELECT e.*, (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS q_cnt FROM exams e ORDER BY e.id DESC LIMIT 200");
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    } else {
        $st = $pdo->prepare("SELECT e.*, (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS q_cnt FROM exams e WHERE e.owner_user_id = ? ORDER BY e.id DESC LIMIT 200");
        $st->execute([$uid]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
    }
    $out = [];
    foreach ($rows as $r) {
        $out[] = [
            'id' => (string)$r['id'],
            'title' => (string)$r['title'],
            'courseName' => (string)($r['course_name'] ?? ''),
            'gradeLevel' => (string)($r['grade_level'] ?? ''),
            'examGrade' => (string)($r['exam_grade'] ?? ''),
            'examTerm' => (string)($r['exam_term'] ?? ''),
            'examTrack' => (string)($r['exam_track'] ?? ''),
            'examDate' => (string)($r['exam_date'] ?? ''),
            'headerTemplate' => (string)($r['header_template'] ?? 'classic'),
            'examDensity' => (string)($r['exam_density'] ?? 'normal'),
            'digitMode' => (string)($r['digit_mode'] ?? 'auto'),
            'isPublic' => ((int)($r['is_public'] ?? 0) === 1),
            'questionCount' => (int)($r['q_cnt'] ?? 0),
            'updatedAt' => (string)($r['created_at'] ?? ''),
        ];
    }
    api_json_out(['ok' => true, 'exams' => $out]);
}

if ($method === 'POST' && $route === '/exams') {
    $body = api_read_json_body();
    $title = trim((string)($body['title'] ?? 'آزمون جدید'));
    if ($title === '') $title = 'آزمون جدید';
    $h = is_array($body['header'] ?? null) ? $body['header'] : [];
    $exGrade = api_norm_grade($h['examGrade'] ?? ($body['examGrade'] ?? ($h['gradeLevel'] ?? '')));
    $exTerm = api_norm_term($h['examTerm'] ?? ($body['examTerm'] ?? ''));
    $exTrack = api_norm_track($h['examTrack'] ?? ($body['examTrack'] ?? ($h['fieldOfStudy'] ?? '')));
    $st = $pdo->prepare("
        INSERT INTO exams (
            title, province_office, district_office, school_and_shift, exam_title_and_year,
            course_name, grade_level, field_of_study, exam_grade, exam_term, exam_track,
            teacher_name, exam_date, duration, header_template,
            exam_density, digit_mode, question_line_spacing, option_line_spacing, code_line_spacing,
            owner_user_id, is_public
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    ");
    $st->execute([
        $title,
        (string)($h['provinceOffice'] ?? 'اداره کل آموزش و پرورش'),
        (string)($h['districtOffice'] ?? 'مدیریت آموزش و پرورش'),
        (string)($h['schoolAndShift'] ?? ''),
        (string)($h['examTitleAndYear'] ?? ('امتحانات سال تحصیلی ' . get_current_persian_academic_year())),
        (string)($h['courseName'] ?? ''),
        (string)($h['gradeLevel'] ?? $exGrade),
        (string)($h['fieldOfStudy'] ?? $exTrack),
        $exGrade,
        $exTerm,
        $exTrack,
        (string)($h['teacherName'] ?? ''),
        (string)($h['examDate'] ?? get_current_persian_date_string()),
        (string)($h['duration'] ?? '۹۰ دقیقه'),
        (string)($h['headerTemplate'] ?? 'classic'),
        in_array((string)($h['examDensity'] ?? 'normal'), ['compact', 'normal', 'spacious'], true) ? (string)$h['examDensity'] : 'normal',
        in_array((string)($h['digitMode'] ?? 'auto'), ['auto', 'persian', 'english'], true) ? (string)$h['digitMode'] : 'auto',
        (float)($h['questionLineSpacing'] ?? 0),
        (float)($h['optionLineSpacing'] ?? 0),
        (float)($h['codeLineSpacing'] ?? 0),
        $uid,
    ]);
    $newId = (int)$pdo->lastInsertId();
    api_json_out(['ok' => true, 'id' => (string)$newId, 'title' => $title, 'examGrade' => $exGrade, 'examTerm' => $exTerm, 'examTrack' => $exTrack], 201);
}

// Public Bank & Clone
if ($method === 'GET' && $route === '/public-bank') {
    $qTerm = mb_strtolower(trim((string)($_GET['q'] ?? '')), 'UTF-8');
    $fGrade = api_norm_grade($_GET['examGrade'] ?? ($_GET['exam_grade'] ?? ''));
    $fTerm = api_norm_term($_GET['examTerm'] ?? ($_GET['exam_term'] ?? ''));
    $fTrack = api_norm_track($_GET['examTrack'] ?? ($_GET['exam_track'] ?? ''));
    $rows = $pdo->query("SELECT e.*, COALESCE(u.role, 'teacher') AS owner_role, u.first_name AS owner_fn, u.last_name AS owner_ln, (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS q_cnt FROM exams e LEFT JOIN users u ON u.id = e.owner_user_id WHERE e.is_public = 1 ORDER BY e.id DESC LIMIT 200")->fetchAll(PDO::FETCH_ASSOC);
    $items = [];
    foreach ($rows as $r) {
        $g = api_norm_grade($r['exam_grade'] ?? ($r['grade_level'] ?? ''));
        $t = api_norm_term($r['exam_term'] ?? '');
        $tr = api_norm_track($r['exam_track'] ?? ($r['field_of_study'] ?? ''));
        if ($fGrade !== '' && $g !== $fGrade) continue;
        if ($fTerm !== '' && $t !== $fTerm) continue;
        if ($fTrack !== '' && $tr !== $fTrack) continue;
        $ownerRole = (string)($r['owner_role'] ?? 'teacher');
        $pubName = ($ownerRole === 'super_admin') ? 'سایت طراح سوال' : trim(((string)($r['owner_fn'] ?? '')) . ' ' . ((string)($r['owner_ln'] ?? '')));
        $hay = mb_strtolower((string)$r['title'] . ' ' . (string)($r['course_name'] ?? '') . ' ' . $g . ' ' . $t . ' ' . $tr . ' ' . $pubName, 'UTF-8');
        if ($qTerm !== '' && mb_strpos($hay, $qTerm, 0, 'UTF-8') === false) continue;
        $items[] = [
            'id' => (string)$r['id'],
            'title' => (string)$r['title'],
            'courseName' => (string)($r['course_name'] ?? ''),
            'gradeLevel' => (string)($r['grade_level'] ?? ''),
            'examGrade' => $g,
            'examTerm' => $t,
            'examTrack' => $tr,
            'publisherName' => $pubName,
            'ownerRole' => $ownerRole,
            'questionCount' => (int)($r['q_cnt'] ?? 0),
        ];
    }
    api_json_out(['ok' => true, 'items' => $items]);
}

if ($method === 'POST' && preg_match('#^/public-bank/(\\d+)/clone$#', $route, $m)) {
    $srcId = (int)$m[1];
    $st = $pdo->prepare("SELECT * FROM exams WHERE id = ? AND is_public = 1 LIMIT 1");
    $st->execute([$srcId]);
    $src = $st->fetch(PDO::FETCH_ASSOC);
    if (!$src) api_json_out(['ok' => false, 'error' => 'آزمون عمومی یافت نشد.'], 404);
    $pdo->prepare("INSERT INTO exams (title, province_office, district_office, school_and_shift, exam_title_and_year, course_name, grade_level, field_of_study, exam_grade, exam_term, exam_track, teacher_name, exam_date, duration, header_template, owner_user_id, is_public) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)")
        ->execute([$src['title'] . ' (کپی)', $src['province_office'], $src['district_office'], $src['school_and_shift'], $src['exam_title_and_year'], $src['course_name'], (string)($src['grade_level'] ?? ''), (string)($src['field_of_study'] ?? ''), (string)($src['exam_grade'] ?? ''), (string)($src['exam_term'] ?? ''), (string)($src['exam_track'] ?? ''), $src['teacher_name'], get_current_persian_date_string(), $src['duration'], $src['header_template'], $uid]);
    $newId = (int)$pdo->lastInsertId();
    $qSt = $pdo->prepare("SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC, id ASC");
    $qSt->execute([$srcId]);
    $qs = $qSt->fetchAll(PDO::FETCH_ASSOC);
    $insQ = $pdo->prepare("INSERT INTO questions (exam_id, sort_order, prompt, body_html, code_block, option_style, option_layout, opt1, opt2, opt3, opt4, score, blank_lines, matching_json, answer_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    foreach ($qs as $idx => $qr) {
        $insQ->execute([$newId, $idx, $qr['prompt'], (string)($qr['body_html'] ?? ''), $qr['code_block'], $qr['option_style'], $qr['option_layout'], $qr['opt1'], $qr['opt2'], $qr['opt3'], $qr['opt4'], $qr['score'], (int)$qr['blank_lines'], $qr['matching_json'] ?? '', $qr['answer_json'] ?? '']);
    }
    api_json_out(['ok' => true, 'id' => (string)$newId, 'questionCount' => count($qs)], 201);
}

// Single Exam & Questions (+ Exports + POST /update fallback for hosts blocking PUT)
if (preg_match('#^/exams/(\\d+)(?:/(update|questions|reorder-questions|import-json|export/[a-z_]+)(?:/(\\d+)(?:/(update))?)?)?$#', $route, $m)) {
    $examId = (int)$m[1];
    $sub = $m[2] ?? '';
    $qId = isset($m[3]) ? (int)$m[3] : 0;
    $qAction = $m[4] ?? '';

    $st = $pdo->prepare("SELECT * FROM exams WHERE id = ? LIMIT 1");
    $st->execute([$examId]);
    $exam = $st->fetch(PDO::FETCH_ASSOC);
    if (!$exam) api_json_out(['ok' => false, 'error' => 'آزمون یافت نشد.'], 404);
    $isOwner = ((int)($exam['owner_user_id'] ?? 0) === $uid || $isAdmin);

    if ($sub === '' && $method === 'GET') {
        if (!$isOwner && (int)($exam['is_public'] ?? 0) !== 1) api_json_out(['ok' => false, 'error' => 'عدم دسترسی.'], 403);
        $qSt = $pdo->prepare("SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC, id ASC");
        $qSt->execute([$examId]);
        $qRows = $qSt->fetchAll(PDO::FETCH_ASSOC);
        $qs = [];
        foreach ($qRows as $r) {
            $qs[] = [
                'id' => (string)$r['id'],
                'prompt' => (string)$r['prompt'],
                'codeBlock' => (string)$r['code_block'],
                'optionStyle' => (string)$r['option_style'],
                'optionLayout' => (string)$r['option_layout'],
                'options' => [(string)$r['opt1'], (string)$r['opt2'], (string)$r['opt3'], (string)$r['opt4']],
                'score' => (string)$r['score'],
                'blankLines' => (int)$r['blank_lines'],
                'images' => json_decode((string)($r['images_json'] ?? '[]'), true) ?: [],
                'imageLayout' => (string)($r['image_layout'] ?? 'row'),
                'afterImagesText' => (string)($r['after_images_text'] ?? ''),
                'afterImagesPosition' => (string)($r['after_images_position'] ?? 'below'),
                'tables' => json_decode((string)($r['tables_json'] ?? '[]'), true) ?: [],
                'matching' => json_decode((string)($r['matching_json'] ?? '{}'), true) ?: [],
                'answer' => json_decode((string)($r['answer_json'] ?? '{}'), true) ?: [],
            ];
        }
        api_json_out([
            'ok' => true,
            'exam' => [
                'id' => (string)$exam['id'],
                'title' => (string)$exam['title'],
                'header' => api_serialize_header_from_row($exam),
                'isPublic' => ((int)($exam['is_public'] ?? 0) === 1),
                'questions' => $qs,
            ],
        ]);
    }

    if (preg_match('#^export/([a-z_]+)$#', $sub, $em) && $method === 'GET') {
        $fmt = $em[1];
        $qStmt2 = $pdo->prepare("SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC, id ASC");
        $qStmt2->execute([$examId]);
        $rows2 = $qStmt2->fetchAll(PDO::FETCH_ASSOC);
        $safeTitle = preg_replace('/[\\\\\\/:*?"<>|\\s]+/u', '_', (string)($exam['title'] ?? 'exam'));
        if ($safeTitle === '') $safeTitle = 'exam_' . $examId;

        if ($fmt === 'excel' || $fmt === 'csv') {
            header('Content-Type: text/csv; charset=utf-8');
            header("Content-Disposition: attachment; filename=\\"" . $safeTitle . ".csv\\"; filename*=UTF-8''" . rawurlencode($safeTitle . '.csv'));
            echo "\\xEF\\xBB\\xBF";
            $out = fopen('php://output', 'w');
            fputcsv($out, ['ردیف', 'متن سوال', 'کد / متن انگلیسی', 'نوع سوال', 'گزینه ۱', 'گزینه ۲', 'گزینه ۳', 'گزینه ۴', 'بارم', 'پاسخ']);
            $i2 = 1;
            foreach ($rows2 as $rq) {
                $ad = json_decode((string)($rq['answer_json'] ?? '{}'), true) ?: [];
                $at = trim((string)($ad['answerText'] ?? ($ad['text'] ?? ($ad['correctOption'] ?? ''))));
                fputcsv($out, [
                    $i2++,
                    trim(strip_tags((string)($rq['prompt'] ?? ''))),
                    trim(strip_tags((string)($rq['code_block'] ?? ''))),
                    (string)($rq['option_style'] ?? 'none'),
                    trim(strip_tags((string)($rq['opt1'] ?? ''))),
                    trim(strip_tags((string)($rq['opt2'] ?? ''))),
                    trim(strip_tags((string)($rq['opt3'] ?? ''))),
                    trim(strip_tags((string)($rq['opt4'] ?? ''))),
                    (string)($rq['score'] ?? ''),
                    trim(strip_tags($at)),
                ]);
            }
            fclose($out);
            exit;
        }
        if ($fmt === 'json') {
            if (!$isAdmin) api_json_out(['ok' => false, 'error' => 'خروجی JSON فقط برای مدیر کل مجاز است.'], 403);
            header('Content-Type: application/json; charset=utf-8');
            header("Content-Disposition: attachment; filename=\\"" . $safeTitle . ".json\\"; filename*=UTF-8''" . rawurlencode($safeTitle . '.json'));
            echo json_encode(['format' => 'school-exam-v1', 'title' => (string)$exam['title'], 'questions' => $rows2], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
            exit;
        }
        if ($fmt === 'pdf' || $fmt === 'answer_pdf' || $fmt === 'sheet_pdf') {
            $htmlScript = $fmt === 'answer_pdf' ? 'export_answer_html.php' : ($fmt === 'sheet_pdf' ? 'export_sheet_html.php' : 'export_html.php');
            $renderedHtml = '';
            if (file_exists(__DIR__ . '/' . $htmlScript)) {
                if (session_status() !== PHP_SESSION_ACTIVE) { @session_start(); }
                $_SESSION['tarrah_user_id'] = (int)$authUser['id'];
                $_SESSION['user_id'] = (int)$authUser['id'];
                $GLOBALS['__API_AUTH_USER__'] = $authUser;
                $_GET['exam_id'] = $examId;
                $_GET['inline'] = '1';
                ob_start();
                require __DIR__ . '/' . $htmlScript;
                $renderedHtml = (string)ob_get_clean();
            }
            $pdfBytes = '';
            $autoload = __DIR__ . '/vendor/autoload.php';
            if (file_exists($autoload)) {
                @require_once $autoload;
                if ($renderedHtml !== '' && class_exists('\\\\Mpdf\\\\Mpdf')) {
                    try {
                        $mpdf = new \\Mpdf\\Mpdf(['mode' => 'utf-8', 'format' => 'A4', 'autoScriptToLang' => true, 'autoLangToFont' => true]);
                        $mpdf->SetDirectionality('rtl');
                        $mpdf->WriteHTML($renderedHtml);
                        $pdfBytes = (string)$mpdf->Output('', 'S');
                    } catch (Throwable $ePdf) {}
                } elseif ($renderedHtml !== '' && class_exists('\\\\Dompdf\\\\Dompdf')) {
                    try {
                        $dp = new \\Dompdf\\Dompdf(['isRemoteEnabled' => false, 'defaultFont' => 'DejaVu Sans']);
                        $dp->loadHtml($renderedHtml, 'UTF-8');
                        $dp->setPaper('A4', 'portrait');
                        $dp->render();
                        $pdfBytes = (string)$dp->output();
                    } catch (Throwable $ePdf2) {}
                }
            }
            if ($pdfBytes === '') {
                $lines = [];
                $lines[] = 'Course: ' . (string)($exam['course_name'] ?? '');
                $lines[] = 'Grade: ' . (string)($exam['exam_grade'] ?? ($exam['grade_level'] ?? ''));
                $lines[] = 'Teacher: ' . (string)($exam['teacher_name'] ?? '');
                $lines[] = 'Duration: ' . (string)($exam['duration'] ?? '');
                $lines[] = '';
                foreach ($rows2 as $idxPdf => $rqPdf) {
                    $lines[] = 'Q' . ($idxPdf + 1) . ' [' . ($rqPdf['score'] ?? '1') . ']: ' . (string)($rqPdf['prompt'] ?? '');
                    if (!empty($rqPdf['code_block'])) $lines[] = '   ' . (string)$rqPdf['code_block'];
                    foreach (['opt1', 'opt2', 'opt3', 'opt4'] as $okIdx => $okCol) {
                        if (!empty($rqPdf[$okCol])) $lines[] = '   (' . ($okIdx + 1) . ') ' . (string)$rqPdf[$okCol];
                    }
                }
                $pdfBytes = api_generate_minimal_pdf((string)($exam['title'] ?? 'Exam'), $lines);
            }
            while (ob_get_level() > 0) { @ob_end_clean(); }
            if (function_exists('header_remove')) { @header_remove('Content-Type'); }
            header('Content-Type: application/pdf');
            header('Cache-Control: no-store, no-cache, must-revalidate');
            header("Content-Disposition: attachment; filename=\\"" . $safeTitle . ".pdf\\"; filename*=UTF-8''" . rawurlencode($safeTitle . '.pdf'));
            header('Content-Length: ' . strlen($pdfBytes));
            echo $pdfBytes;
            exit;
        }
        // Delegate Word/HTML/Answer Key/Student Sheet exports via internal PHP session bridge
        $scriptMap = [
            'docx' => 'export_word.php',
            'doc' => 'export_word.php',
            'html' => 'export_html.php',
            'answer_docx' => 'export_answer_word.php',
            'answer_html' => 'export_answer_html.php',
            'sheet_docx' => 'export_sheet_word.php',
            'sheet_html' => 'export_sheet_html.php',
        ];
        if (isset($scriptMap[$fmt]) && file_exists(__DIR__ . '/' . $scriptMap[$fmt])) {
            if (session_status() !== PHP_SESSION_ACTIVE) { @session_start(); }
            $_SESSION['tarrah_user_id'] = (int)$authUser['id'];
            $_SESSION['user_id'] = (int)$authUser['id'];
            $GLOBALS['__API_AUTH_USER__'] = $authUser;
            $_GET['exam_id'] = $examId;
            if ($fmt === 'doc') $_GET['format'] = 'doc';
            while (ob_get_level() > 0) { @ob_end_clean(); }
            if (function_exists('header_remove')) { @header_remove('Content-Type'); }
            header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
            header('Pragma: no-cache');
            require __DIR__ . '/' . $scriptMap[$fmt];
            exit;
        }
        api_json_out(['ok' => false, 'error' => 'فرمت خروجی پشتیبانی نمی‌شود.'], 400);
    }

    if (!$isOwner) api_json_out(['ok' => false, 'error' => 'شما مجوز تغییر این آزمون را ندارید.'], 403);

    if (($sub === '' && ($method === 'PUT' || $method === 'PATCH')) || ($sub === 'update' && ($method === 'POST' || $method === 'PUT'))) {
        $body = api_read_json_body();
        $h = is_array($body['header'] ?? null) ? $body['header'] : [];
        $nextTitle = trim((string)($body['title'] ?? $exam['title']));
        if ($nextTitle === '') $nextTitle = (string)$exam['title'];
        $allowedTpls = function_exists('get_allowed_header_templates')
            ? get_allowed_header_templates()
            : ['none', 'classic', 'highschool', 'logo_exam', 'formal_double_frame', 'classic_circle_num', 'modern_rounded_card', 'academic_double_rule', 'formal_side_student', 'minimal_dashed_box', 'timeline_modern'];
        $rawTpl = trim((string)($h['headerTemplate'] ?? ($exam['header_template'] ?? 'classic')));
        $headerTpl = in_array($rawTpl, $allowedTpls, true) ? $rawTpl : 'classic';
        $showHeaderVal = ($headerTpl === 'none') ? 0 : (array_key_exists('showHeader', $h) ? (!empty($h['showHeader']) ? 1 : 0) : (int)($exam['show_header'] ?? 1));
        $density = in_array((string)($h['examDensity'] ?? ($exam['exam_density'] ?? 'normal')), ['compact', 'normal', 'spacious'], true) ? (string)($h['examDensity'] ?? ($exam['exam_density'] ?? 'normal')) : 'normal';
        $dMode = in_array((string)($h['digitMode'] ?? ($exam['digit_mode'] ?? 'auto')), ['auto', 'persian', 'english'], true) ? (string)($h['digitMode'] ?? ($exam['digit_mode'] ?? 'auto')) : 'auto';
        $repeatMode = in_array((string)($h['headerRepeatMode'] ?? ($exam['header_repeat_mode'] ?? 'first')), ['first', 'odd', 'all', 'none'], true) ? (string)($h['headerRepeatMode'] ?? ($exam['header_repeat_mode'] ?? 'first')) : 'first';
        $repeatOddVal = ($repeatMode === 'odd') ? 1 : 0;
        $graderMode = in_array((string)($h['graderRowMode'] ?? ($exam['grader_row_mode'] ?? 'double')), ['none', 'single', 'double'], true) ? (string)($h['graderRowMode'] ?? ($exam['grader_row_mode'] ?? 'double')) : 'double';
        $showGraderVal = ($graderMode !== 'none') ? 1 : 0;
        $logoUrl = array_key_exists('logoDataUrl', $h) ? (string)$h['logoDataUrl'] : (string)($exam['logo_data_url'] ?? '');
        $exGrade = array_key_exists('examGrade', $h) ? api_norm_grade($h['examGrade']) : (array_key_exists('examGrade', $body) ? api_norm_grade($body['examGrade']) : (string)($exam['exam_grade'] ?? ''));
        $exTerm = array_key_exists('examTerm', $h) ? api_norm_term($h['examTerm']) : (array_key_exists('examTerm', $body) ? api_norm_term($body['examTerm']) : (string)($exam['exam_term'] ?? ''));
        $exTrack = array_key_exists('examTrack', $h) ? api_norm_track($h['examTrack']) : (array_key_exists('examTrack', $body) ? api_norm_track($body['examTrack']) : (string)($exam['exam_track'] ?? ''));
        try {
            $pdo->prepare("UPDATE exams SET title = ?, course_name = ?, grade_level = ?, exam_grade = ?, exam_term = ?, exam_track = ?, teacher_name = ?, exam_date = ?, start_time = ?, duration = ?, header_template = ?, show_header = ?, header_repeat_mode = ?, repeat_header_odd_pages = ?, grader_row_mode = ?, show_grader_row = ?, exam_instruction = ?, province_office = ?, district_office = ?, school_and_shift = ?, exam_title_and_year = ?, class_name = ?, field_of_study = ?, exam_shift = ?, question_designer = ?, answer_sheet_text = ?, grading_date = ?, stamp_text = ?, footer_message = ?, questions_column_title = ?, persian_font = ?, english_font = ?, exam_density = ?, digit_mode = ?, question_line_spacing = ?, option_line_spacing = ?, code_line_spacing = ?, is_public = ?, logo_data_url = ?, logo_brand_title = ?, logo_brand_subtitle = ?, exam_badge_text = ?, header_notice_text = ? WHERE id = ?")
                ->execute([
                    $nextTitle,
                    (string)($h['courseName'] ?? ($exam['course_name'] ?? '')),
                    (string)($h['gradeLevel'] ?? ($exam['grade_level'] ?? '')),
                    $exGrade,
                    $exTerm,
                    $exTrack,
                    (string)($h['teacherName'] ?? ($exam['teacher_name'] ?? '')),
                    (string)($h['examDate'] ?? ($exam['exam_date'] ?? '')),
                    (string)($h['startTime'] ?? ($exam['start_time'] ?? '')),
                    (string)($h['duration'] ?? ($exam['duration'] ?? '')),
                    $headerTpl,
                    $showHeaderVal,
                    $repeatMode,
                    $repeatOddVal,
                    $graderMode,
                    $showGraderVal,
                    (string)($h['examInstruction'] ?? ($exam['exam_instruction'] ?? '')),
                    (string)($h['provinceOffice'] ?? ($exam['province_office'] ?? '')),
                    (string)($h['districtOffice'] ?? ($exam['district_office'] ?? '')),
                    (string)($h['schoolAndShift'] ?? ($exam['school_and_shift'] ?? '')),
                    (string)($h['examTitleAndYear'] ?? ($exam['exam_title_and_year'] ?? '')),
                    (string)($h['className'] ?? ($exam['class_name'] ?? '')),
                    (string)($h['fieldOfStudy'] ?? ($exam['field_of_study'] ?? '')),
                    (string)($h['examShift'] ?? ($exam['exam_shift'] ?? '')),
                    (string)($h['questionDesigner'] ?? ($exam['question_designer'] ?? '')),
                    (string)($h['answerSheetText'] ?? ($exam['answer_sheet_text'] ?? '')),
                    (string)($h['gradingDate'] ?? ($exam['grading_date'] ?? '')),
                    (string)($h['stampText'] ?? ($exam['stamp_text'] ?? '')),
                    (string)($h['footerMessage'] ?? ($exam['footer_message'] ?? '')),
                    (string)($h['questionsColumnTitle'] ?? ($exam['questions_column_title'] ?? 'سوالات')),
                    (string)($h['persianFont'] ?? ($exam['persian_font'] ?? 'B Mitra')),
                    (string)($h['englishFont'] ?? ($exam['english_font'] ?? 'Courier New')),
                    $density,
                    $dMode,
                    (float)($h['questionLineSpacing'] ?? ($exam['question_line_spacing'] ?? 0)),
                    (float)($h['optionLineSpacing'] ?? ($exam['option_line_spacing'] ?? 0)),
                    (float)($h['codeLineSpacing'] ?? ($exam['code_line_spacing'] ?? 0)),
                    array_key_exists('isPublic', $body) ? (!empty($body['isPublic']) ? 1 : 0) : (int)($exam['is_public'] ?? 0),
                    $logoUrl,
                    (string)($h['logoBrandTitle'] ?? ($exam['logo_brand_title'] ?? '')),
                    (string)($h['logoBrandSubtitle'] ?? ($exam['logo_brand_subtitle'] ?? '')),
                    (string)($h['examBadgeText'] ?? ($exam['exam_badge_text'] ?? '')),
                    (string)($h['headerNoticeText'] ?? ($exam['header_notice_text'] ?? '')),
                    $examId,
                ]);
        } catch (Throwable $eUpd) {
            api_json_out(['ok' => false, 'error' => 'خطا در ذخیره سربرگ در دیتابیس: ' . $eUpd->getMessage()], 500);
        }
        $stFresh = $pdo->prepare("SELECT * FROM exams WHERE id = ? LIMIT 1");
        $stFresh->execute([$examId]);
        $freshExam = $stFresh->fetch(PDO::FETCH_ASSOC) ?: $exam;
        api_json_out([
            'ok' => true,
            'id' => (string)$examId,
            'title' => (string)($freshExam['title'] ?? $nextTitle),
            'header' => api_serialize_header_from_row($freshExam),
        ]);
    }

    if ($sub === '' && $method === 'DELETE') {
        $pdo->prepare("DELETE FROM exams WHERE id = ?")->execute([$examId]);
        api_json_out(['ok' => true, 'deleted' => true]);
    }

    if ($sub === 'questions' && $qId === 0 && $method === 'POST') {
        $nq = api_normalize_question(api_read_json_body());
        if ($nq['prompt'] === '' && $nq['code_block'] === '' && $nq['body_html'] === '' && $nq['images_json'] === '' && $nq['tables_json'] === '') api_json_out(['ok' => false, 'error' => 'متن سؤال خالی است.'], 400);
        try {
            $maxOrd = (int)$pdo->query("SELECT COALESCE(MAX(sort_order), -1) FROM questions WHERE exam_id = " . (int)$examId)->fetchColumn();
            $pdo->prepare("INSERT INTO questions (exam_id, sort_order, prompt, body_html, code_block, option_style, option_layout, opt1, opt2, opt3, opt4, score, blank_lines, images_json, image_layout, after_images_text, after_images_position, tables_json, matching_json, answer_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
                ->execute([$examId, $maxOrd + 1, $nq['prompt'], $nq['body_html'], $nq['code_block'], $nq['option_style'], $nq['option_layout'], $nq['opt1'], $nq['opt2'], $nq['opt3'], $nq['opt4'], $nq['score'], $nq['blank_lines'], $nq['images_json'], $nq['image_layout'], $nq['after_images_text'], $nq['after_images_position'], $nq['tables_json'], $nq['matching_json'], $nq['answer_json']]);
            api_json_out(['ok' => true, 'id' => (string)$pdo->lastInsertId()], 201);
        } catch (Throwable $eQIns) {
            api_json_out(['ok' => false, 'error' => 'خطا در افزودن سؤال به دیتابیس: ' . $eQIns->getMessage()], 500);
        }
    }

    if ($sub === 'questions' && $qId > 0 && (($qAction === '' && ($method === 'PUT' || $method === 'PATCH')) || ($qAction === 'update' && ($method === 'POST' || $method === 'PUT')))) {
        $nq = api_normalize_question(api_read_json_body());
        try {
            $pdo->prepare("UPDATE questions SET prompt = ?, body_html = ?, code_block = ?, option_style = ?, option_layout = ?, opt1 = ?, opt2 = ?, opt3 = ?, opt4 = ?, score = ?, blank_lines = ?, images_json = ?, image_layout = ?, after_images_text = ?, after_images_position = ?, tables_json = ?, matching_json = ?, answer_json = ? WHERE id = ? AND exam_id = ?")
                ->execute([$nq['prompt'], $nq['body_html'], $nq['code_block'], $nq['option_style'], $nq['option_layout'], $nq['opt1'], $nq['opt2'], $nq['opt3'], $nq['opt4'], $nq['score'], $nq['blank_lines'], $nq['images_json'], $nq['image_layout'], $nq['after_images_text'], $nq['after_images_position'], $nq['tables_json'], $nq['matching_json'], $nq['answer_json'], $qId, $examId]);
            api_json_out(['ok' => true, 'id' => (string)$qId]);
        } catch (Throwable $eQUpd) {
            api_json_out(['ok' => false, 'error' => 'خطا در ویرایش سؤال در دیتابیس: ' . $eQUpd->getMessage()], 500);
        }
    }

    if ($sub === 'questions' && $qId > 0 && $method === 'DELETE') {
        $pdo->prepare("DELETE FROM questions WHERE id = ? AND exam_id = ?")->execute([$qId, $examId]);
        api_json_out(['ok' => true, 'deleted' => true]);
    }

    if ($sub === 'reorder-questions' && $method === 'POST') {
        if (!$isOwner) api_json_out(['ok' => false, 'error' => 'عدم دسترسی.'], 403);
        $body = api_read_json_body();
        $ids = isset($body['questionIds']) && is_array($body['questionIds']) ? $body['questionIds'] : [];
        $cleanIds = [];
        foreach ($ids as $rawId) {
            $idNum = (int)$rawId;
            if ($idNum > 0 && !in_array($idNum, $cleanIds, true)) {
                $cleanIds[] = $idNum;
            }
        }
        if (empty($cleanIds)) {
            api_json_out(['ok' => false, 'error' => 'لیست ترتیب سؤالات خالی یا نامعتبر است.'], 400);
        }
        try {
            $pdo->beginTransaction();
            $upd = $pdo->prepare("UPDATE questions SET sort_order = ? WHERE id = ? AND exam_id = ?");
            foreach ($cleanIds as $idx => $idNum) {
                $upd->execute([$idx, $idNum, $examId]);
            }
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            api_json_out(['ok' => false, 'error' => 'خطا در ذخیره ترتیب سؤالات.'], 500);
        }
        api_json_out(['ok' => true, 'count' => count($cleanIds), 'message' => 'ترتیب سؤالات ذخیره شد.']);
    }

    if ($sub === 'import-json' && $method === 'POST') {
        if (!$isAdmin) api_json_out(['ok' => false, 'error' => 'ورود JSON فقط برای مدیر کل مجاز است.'], 403);
        $body = api_read_json_body();
        $list = isset($body['questions']) && is_array($body['questions']) ? $body['questions'] : $body;
        if (!is_array($list) || empty($list)) api_json_out(['ok' => false, 'error' => 'لیست سؤالات JSON معتبر نیست.'], 400);
        $maxOrd = (int)$pdo->query("SELECT COALESCE(MAX(sort_order), -1) FROM questions WHERE exam_id = " . (int)$examId)->fetchColumn();
        $insQ = $pdo->prepare("INSERT INTO questions (exam_id, sort_order, prompt, body_html, code_block, option_style, option_layout, opt1, opt2, opt3, opt4, score, blank_lines, matching_json, answer_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
        $cnt = 0;
        foreach (array_slice($list, 0, 120) as $idx => $rawQ) {
            if (!is_array($rawQ)) continue;
            $nq = api_normalize_question($rawQ);
            if ($nq['prompt'] === '' && $nq['code_block'] === '' && $nq['body_html'] === '') continue;
            $insQ->execute([$examId, $maxOrd + 1 + $idx, $nq['prompt'], $nq['body_html'], $nq['code_block'], $nq['option_style'], $nq['option_layout'], $nq['opt1'], $nq['opt2'], $nq['opt3'], $nq['opt4'], $nq['score'], $nq['blank_lines'], $nq['matching_json'], $nq['answer_json']]);
            $cnt++;
        }
        api_json_out(['ok' => true, 'importedCount' => $cnt], 201);
    }
}

// --- Super Admin Endpoints ---
if (strpos($route, '/admin/') === 0) {
    if (!$isAdmin) {
        api_json_out(['ok' => false, 'error' => 'دسترسی ویژه مدیر کل است.'], 403);
    }
    if ($method === 'GET' && $route === '/admin/overview') {
        $totalUsers = (int)$pdo->query("SELECT COUNT(*) FROM users")->fetchColumn();
        $totalAdmins = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE role = 'super_admin'")->fetchColumn();
        $totalExams = (int)$pdo->query("SELECT COUNT(*) FROM exams")->fetchColumn();
        $publicExams = (int)$pdo->query("SELECT COUNT(*) FROM exams WHERE is_public = 1")->fetchColumn();
        $totalQuestions = (int)$pdo->query("SELECT COUNT(*) FROM questions")->fetchColumn();
        $totalStorage = 0;
        try {
            $totalStorage = (int)$pdo->query("SELECT COALESCE(SUM(size_bytes), 0) FROM user_uploads")->fetchColumn();
        } catch (Throwable $e) {
            try {
                $totalStorage = (int)$pdo->query("SELECT COALESCE(SUM(size_bytes), 0) FROM user_files")->fetchColumn();
            } catch (Throwable $e2) {
                $totalStorage = 0;
            }
        }
        api_json_out([
            'ok' => true,
            'overview' => [
                'totalUsers' => $totalUsers,
                'totalAdmins' => $totalAdmins,
                'totalExams' => $totalExams,
                'publicExams' => $publicExams,
                'totalQuestions' => $totalQuestions,
                'totalStorageBytes' => $totalStorage,
                'serverVersion' => 'v0.114.0',
            ],
        ]);
    }
    if ($method === 'GET' && $route === '/admin/users') {
        $q = mb_strtolower(trim((string)($_GET['q'] ?? '')), 'UTF-8');
        $rows = $pdo->query("SELECT u.*, (SELECT COUNT(*) FROM exams e WHERE e.owner_user_id = u.id) AS exam_count FROM users u ORDER BY u.id DESC LIMIT 300")->fetchAll(PDO::FETCH_ASSOC);
        $out = [];
        foreach ($rows as $r) {
            $hay = mb_strtolower(((string)($r['username'] ?? '')) . ' ' . ((string)($r['first_name'] ?? '')) . ' ' . ((string)($r['last_name'] ?? '')) . ' ' . ((string)($r['mobile'] ?? '')) . ' ' . ((string)($r['email'] ?? '')), 'UTF-8');
            if ($q !== '' && mb_strpos($hay, $q, 0, 'UTF-8') === false) continue;
            $ser = api_serialize_user($r);
            $ser['examCount'] = (int)($r['exam_count'] ?? 0);
            $out[] = $ser;
        }
        api_json_out(['ok' => true, 'users' => $out]);
    }
    if (preg_match('#^/admin/users/(\\d+)$#', $route, $m)) {
        $targetId = (int)$m[1];
        if ($method === 'PUT') {
            $stT = $pdo->prepare("SELECT * FROM users WHERE id = ? LIMIT 1");
            $stT->execute([$targetId]);
            $tRow = $stT->fetch(PDO::FETCH_ASSOC);
            if (!$tRow) api_json_out(['ok' => false, 'error' => 'کاربر یافت نشد.'], 404);
            $body = api_read_json_body();
            $role = in_array((string)($body['role'] ?? ''), ['teacher', 'super_admin'], true) ? (string)$body['role'] : (string)$tRow['role'];
            $plan = in_array((string)($body['plan'] ?? ''), ['free', 'pro', 'vip'], true) ? (string)$body['plan'] : (string)$tRow['plan'];
            $quota = isset($body['storageQuotaBytes']) && (int)$body['storageQuotaBytes'] > 0 ? (int)$body['storageQuotaBytes'] : (int)($tRow['storage_quota_bytes'] ?? 10485760);
            $pdo->prepare("UPDATE users SET role = ?, plan = ?, storage_quota_bytes = ? WHERE id = ?")->execute([$role, $plan, $quota, $targetId]);
            $stT->execute([$targetId]);
            api_json_out(['ok' => true, 'user' => api_serialize_user($stT->fetch(PDO::FETCH_ASSOC))]);
        }
        if ($method === 'DELETE') {
            if ($targetId === $uid) api_json_out(['ok' => false, 'error' => 'امکان حذف حساب فعلی مدیر کل وجود ندارد.'], 400);
            $pdo->prepare("DELETE FROM users WHERE id = ?")->execute([$targetId]);
            api_json_out(['ok' => true, 'deleted' => true]);
        }
    }
    if ($method === 'GET' && $route === '/admin/exams') {
        $q = mb_strtolower(trim((string)($_GET['q'] ?? '')), 'UTF-8');
        $rows = $pdo->query("SELECT e.*, u.first_name AS u_fn, u.last_name AS u_ln, u.username AS u_un, (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS q_cnt FROM exams e LEFT JOIN users u ON u.id = e.owner_user_id ORDER BY e.id DESC LIMIT 300")->fetchAll(PDO::FETCH_ASSOC);
        $out = [];
        foreach ($rows as $r) {
            $ownerName = trim(((string)($r['u_fn'] ?? '')) . ' ' . ((string)($r['u_ln'] ?? '')));
            if ($ownerName === '') $ownerName = (string)($r['u_un'] ?? 'دبیر');
            $hay = mb_strtolower((string)$r['title'] . ' ' . $ownerName . ' ' . (string)($r['course_name'] ?? ''), 'UTF-8');
            if ($q !== '' && mb_strpos($hay, $q, 0, 'UTF-8') === false) continue;
            $out[] = [
                'id' => (string)$r['id'],
                'title' => (string)$r['title'],
                'courseName' => (string)($r['course_name'] ?? ''),
                'gradeLevel' => (string)($r['grade_level'] ?? ''),
                'examTerm' => (string)($r['exam_term'] ?? ''),
                'ownerId' => (string)($r['owner_user_id'] ?? ''),
                'ownerName' => $ownerName,
                'isPublic' => ((int)($r['is_public'] ?? 0) === 1),
                'questionCount' => (int)($r['q_cnt'] ?? 0),
                'updatedAt' => (string)($r['created_at'] ?? ''),
            ];
        }
        api_json_out(['ok' => true, 'exams' => $out]);
    }
    if (preg_match('#^/admin/exams/(\\d+)$#', $route, $m) && $method === 'PUT') {
        $eid = (int)$m[1];
        $stE = $pdo->prepare("SELECT * FROM exams WHERE id = ? LIMIT 1");
        $stE->execute([$eid]);
        $ex = $stE->fetch(PDO::FETCH_ASSOC);
        if (!$ex) api_json_out(['ok' => false, 'error' => 'آزمون یافت نشد.'], 404);
        $body = api_read_json_body();
        $nextPub = array_key_exists('isPublic', $body) ? (!empty($body['isPublic']) ? 1 : 0) : (int)($ex['is_public'] ?? 0);
        $nextTitle = isset($body['title']) && trim((string)$body['title']) !== '' ? trim((string)$body['title']) : (string)$ex['title'];
        $pdo->prepare("UPDATE exams SET title = ?, is_public = ? WHERE id = ?")->execute([$nextTitle, $nextPub, $eid]);
        api_json_out(['ok' => true, 'exam' => ['id' => (string)$eid, 'title' => $nextTitle, 'isPublic' => ($nextPub === 1)]]);
    }
    if ($route === '/admin/landing') {
        if ($method === 'GET') {
            $cfg = function_exists('auth_get_landing_settings') ? auth_get_landing_settings($pdo) : [];
            api_json_out(['ok' => true, 'settings' => $cfg]);
        }
        if ($method === 'PUT') {
            $body = api_read_json_body();
            $settings = is_array($body['settings'] ?? null) ? $body['settings'] : $body;
            if (function_exists('auth_save_landing_settings')) {
                auth_save_landing_settings($pdo, $settings);
            }
            api_json_out(['ok' => true, 'settings' => function_exists('auth_get_landing_settings') ? auth_get_landing_settings($pdo) : $settings]);
        }
    }
    if ($route === '/admin/backups') {
        if ($method === 'GET') {
            $bDir = __DIR__ . '/backups';
            $list = [];
            if (is_dir($bDir)) {
                foreach (scandir($bDir) ?: [] as $f) {
                    if ($f === '.' || $f === '..' || !preg_match('/\\.(json|zip|sql|db)$/i', $f)) continue;
                    $full = $bDir . '/' . $f;
                    $list[] = [
                        'id' => $f,
                        'fileName' => $f,
                        'sizeBytes' => (int)@filesize($full),
                        'createdAt' => date('c', (int)@filemtime($full)),
                    ];
                }
            }
            usort($list, fn($a, $b) => strcmp($b['createdAt'], $a['createdAt']));
            api_json_out(['ok' => true, 'backups' => $list]);
        }
        if ($method === 'POST') {
            $bDir = __DIR__ . '/backups';
            if (!is_dir($bDir)) @mkdir($bDir, 0755, true);
            $fname = 'tarahsoal_backup_' . date('Ymd_His') . '.json';
            $users = $pdo->query("SELECT id, username, first_name, last_name, mobile, email, role, plan FROM users")->fetchAll(PDO::FETCH_ASSOC);
            $exams = $pdo->query("SELECT * FROM exams")->fetchAll(PDO::FETCH_ASSOC);
            $qs = $pdo->query("SELECT * FROM questions")->fetchAll(PDO::FETCH_ASSOC);
            $payload = json_encode(['exportedAt' => date('c'), 'users' => $users, 'exams' => $exams, 'questions' => $qs], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
            @file_put_contents($bDir . '/' . $fname, $payload);
            api_json_out(['ok' => true, 'backup' => ['id' => $fname, 'fileName' => $fname, 'sizeBytes' => strlen((string)$payload), 'createdAt' => date('c')]]);
        }
    }
}

// Media Library (authenticated teacher/admin — reads primary web table user_uploads with legacy fallback)
if (preg_match('#^/media/(\\d+)/file$#', $route, $m) && $method === 'GET') {
    $mid = (int)$m[1];
    $row = null;
    try {
        $stF = $pdo->prepare("SELECT * FROM user_uploads WHERE id = ? LIMIT 1");
        $stF->execute([$mid]);
        $row = $stF->fetch(PDO::FETCH_ASSOC) ?: null;
    } catch (Throwable $e) { $row = null; }
    if (!$row) {
        try {
            $stF2 = $pdo->prepare("SELECT * FROM user_files WHERE id = ? LIMIT 1");
            $stF2->execute([$mid]);
            $row = $stF2->fetch(PDO::FETCH_ASSOC) ?: null;
        } catch (Throwable $e2) { $row = null; }
    }
    if (!$row) api_json_out(['ok' => false, 'error' => 'فایل یافت نشد.'], 404);
    $canView = ((int)($row['user_id'] ?? 0) === $uid) || $isAdmin || ((string)($row['category'] ?? '') === 'avatar');
    if (!$canView) api_json_out(['ok' => false, 'error' => 'عدم دسترسی به فایل.'], 403);
    $stored = (string)($row['stored_name'] ?? $row['file_name'] ?? '');
    $baseDir = realpath(__DIR__ . '/uploads');
    $absPath = ($baseDir && $stored !== '') ? realpath($baseDir . DIRECTORY_SEPARATOR . basename($stored)) : false;
    if (!$baseDir || !$absPath || strpos($absPath, $baseDir . DIRECTORY_SEPARATOR) !== 0 || !is_file($absPath)) {
        api_json_out(['ok' => false, 'error' => 'فایل روی سرور یافت نشد.'], 404);
    }
    $mime = (string)($row['mime_type'] ?? 'image/png');
    header('Content-Type: ' . $mime);
    header('Content-Length: ' . filesize($absPath));
    header('Cache-Control: private, max-age=86400');
    readfile($absPath);
    exit;
}
if ($route === '/media' && $method === 'GET') {
    $rows = [];
    $isLegacy = false;
    try {
        $stM = $isAdmin
            ? $pdo->query("SELECT * FROM user_uploads ORDER BY id DESC LIMIT 300")
            : $pdo->prepare("SELECT * FROM user_uploads WHERE user_id = ? ORDER BY id DESC LIMIT 300");
        if (!$isAdmin) { $stM->execute([$uid]); }
        $rows = $stM->fetchAll(PDO::FETCH_ASSOC);
    } catch (Throwable $e) {
        $isLegacy = true;
        try {
            $stM2 = $isAdmin
                ? $pdo->query("SELECT * FROM user_files ORDER BY id DESC LIMIT 300")
                : $pdo->prepare("SELECT * FROM user_files WHERE user_id = ? ORDER BY id DESC LIMIT 300");
            if (!$isAdmin) { $stM2->execute([$uid]); }
            $rows = $stM2->fetchAll(PDO::FETCH_ASSOC);
        } catch (Throwable $e2) {
            $rows = [];
        }
    }
    $items = [];
    $used = 0;
    $seenFp = [];
    foreach ($rows as $r) {
        $sz = (int)($r['size_bytes'] ?? 0);
        $used += $sz;
        $rid = (int)$r['id'];
        // Prefer media.php?id= (no PATH_INFO required on shared hosts, supports ?thumb=1 and ?token=)
        $url = (!$isLegacy)
            ? ('media.php?id=' . $rid . '&thumb=1')
            : (string)($r['public_url'] ?? ('api.php?route=/v1/media/' . $rid . '/file'));
        $items[] = [
            'id' => 'up_' . $rid,
            'fileName' => (string)($r['original_name'] ?? $r['file_name'] ?? 'image.png'),
            'url' => $url,
            'dataUrl' => '',
            'mimeType' => (string)($r['mime_type'] ?? 'image/png'),
            'sizeBytes' => $sz,
            'usageCount' => (int)($r['usage_count'] ?? 0),
            'createdAt' => (string)($r['created_at'] ?? ''),
            'source' => 'upload',
            'examTitle' => '',
        ];
        $seenFp['media.php?id=' . $rid] = true;
    }

    // Aggregate embedded images inside user's exams & questions (matching the web panel!)
    if (function_exists('auth_collect_user_exam_images')) {
        try {
            $groups = auth_collect_user_exam_images($pdo, $isAdmin ? 0 : $uid);
            $seq = 0;
            foreach ($groups as $grp) {
                $exTitle = (string)($grp['exam_title'] ?? 'آزمون');
                foreach (($grp['images'] ?? []) as $eImg) {
                    $du = trim((string)($eImg['data_url'] ?? ''));
                    if ($du === '') continue;
                    $fp = sha1(substr($du, 0, 180) . '|' . strlen($du));
                    if (isset($seenFp[$fp])) continue;
                    $seenFp[$fp] = true;
                    $seq++;
                    $sz = (int)($eImg['size_bytes'] ?? 0);
                    $used += $sz;
                    $lbl = trim((string)($eImg['caption'] ?? ''));
                    if ($lbl === '') $lbl = (string)($eImg['label'] ?? 'تصویر آزمون');
                    $srcKind = (string)($eImg['source'] ?? 'question');
                    $exIdVal = (int)($eImg['exam_id'] ?? 0);
                    $qIdVal = (int)($eImg['question_id'] ?? 0);
                    $imgIdxVal = (int)($eImg['image_index'] ?? 0);
                    $items[] = [
                        'id' => 'ex_' . $exIdVal . '_' . $srcKind . '_' . $qIdVal . '_' . $imgIdxVal,
                        'fileName' => $lbl,
                        'url' => (strpos($du, 'data:image/') === 0) ? '' : $du,
                        'dataUrl' => (strpos($du, 'data:image/') === 0) ? $du : '',
                        'mimeType' => 'image/png',
                        'sizeBytes' => $sz,
                        'usageCount' => 1,
                        'createdAt' => '',
                        'source' => 'exam',
                        'examTitle' => $exTitle,
                    ];
                }
            }
        } catch (Throwable $e) {}
    }

    api_json_out([
        'ok' => true,
        'items' => $items,
        'usedBytes' => $used,
        'quotaBytes' => (int)($authUser['storage_quota_bytes'] ?? 10485760),
    ]);
}
if ($route === '/media/upload' && $method === 'POST') {
    $body = api_read_json_body();
    $name = trim((string)($body['fileName'] ?? 'image.png'));
    $dataUrl = (string)($body['dataUrl'] ?? '');
    if ($dataUrl === '') api_json_out(['ok' => false, 'error' => 'داده تصویر ارسال نشده است.'], 400);
    $mime = 'image/png';
    $b64 = $dataUrl;
    if (strpos($dataUrl, ',') !== false) {
        [$meta, $b64] = explode(',', $dataUrl, 2);
        if (preg_match('#data:([^;]+);#', $meta, $mm)) $mime = $mm[1];
    }
    $bytes = base64_decode($b64, true);
    if ($bytes === false || strlen($bytes) === 0) api_json_out(['ok' => false, 'error' => 'فرمت تصویر نامعتبر است.'], 400);
    $ext = (strpos($mime, 'jpeg') !== false || strpos($mime, 'jpg') !== false) ? 'jpg' : 'png';
    $uDir = __DIR__ . '/uploads';
    if (!is_dir($uDir)) @mkdir($uDir, 0755, true);
    $storedName = 'img_' . $uid . '_' . time() . '_' . bin2hex(random_bytes(3)) . '.' . $ext;
    @file_put_contents($uDir . '/' . $storedName, $bytes);
    $fid = $storedName;
    $pubUrl = 'uploads/' . $storedName;
    try {
        $pdo->prepare("INSERT INTO user_uploads (user_id, original_name, stored_name, mime_type, size_bytes, category, created_at) VALUES (?, ?, ?, ?, ?, 'image', ?)")
            ->execute([$uid, $name, $storedName, $mime, strlen($bytes), date('Y-m-d H:i:s')]);
        $fid = (string)$pdo->lastInsertId();
        $pubUrl = 'media.php?id=' . $fid . '&thumb=1';
    } catch (Throwable $e) {
        try {
            $pdo->prepare("INSERT INTO user_files (user_id, original_name, file_name, public_url, mime_type, size_bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
                ->execute([$uid, $name, $storedName, $pubUrl, $mime, strlen($bytes), date('c')]);
            $fid = (string)$pdo->lastInsertId();
        } catch (Throwable $e2) {}
    }
    api_json_out(['ok' => true, 'item' => ['id' => 'up_' . $fid, 'fileName' => $name, 'url' => $pubUrl, 'dataUrl' => '', 'mimeType' => $mime, 'sizeBytes' => strlen($bytes), 'usageCount' => 0, 'createdAt' => date('c'), 'source' => 'upload', 'examTitle' => '']], 201);
}
if (preg_match('#^/media/([^/]+)$#', $route, $m) && $method === 'DELETE') {
    $mid = (string)$m[1];
    // Handle embedded exam image deletion: ex_{examId}_{logo|page|question}_{questionId}_{imageIndex}
    if (preg_match('/^ex_(\\d+)_(logo|page|question)_(\\d+)_(\\d+)$/', $mid, $em)) {
        $eid = (int)$em[1];
        $src = $em[2];
        $qid = (int)$em[3];
        $imgIdx = (int)$em[4];
        $stEx = $pdo->prepare("SELECT id, owner_user_id, page_images_json, logo_data_url FROM exams WHERE id = ? LIMIT 1");
        $stEx->execute([$eid]);
        $exRow = $stEx->fetch(PDO::FETCH_ASSOC);
        if (!$exRow || (!$isAdmin && (int)$exRow['owner_user_id'] !== $uid)) {
            api_json_out(['ok' => false, 'error' => 'شما مجاز به حذف تصویر این آزمون نیستید.'], 403);
        }
        if ($src === 'logo') {
            $pdo->prepare("UPDATE exams SET logo_data_url = '' WHERE id = ?")->execute([$eid]);
            api_json_out(['ok' => true, 'deleted' => true]);
        }
        if ($src === 'page') {
            $arr = json_decode((string)($exRow['page_images_json'] ?? '[]'), true);
            if (!is_array($arr)) $arr = [];
            $next = [];
            foreach ($arr as $idx => $item) {
                if ((int)$idx === $imgIdx) continue;
                $next[] = $item;
            }
            $pdo->prepare("UPDATE exams SET page_images_json = ? WHERE id = ?")
                ->execute([json_encode(array_values($next), JSON_UNESCAPED_UNICODE), $eid]);
            api_json_out(['ok' => true, 'deleted' => true]);
        }
        if ($src === 'question' && $qid > 0) {
            $stQ = $pdo->prepare("SELECT id, images_json FROM questions WHERE id = ? AND exam_id = ? LIMIT 1");
            $stQ->execute([$qid, $eid]);
            $qRow = $stQ->fetch(PDO::FETCH_ASSOC);
            if (!$qRow) api_json_out(['ok' => false, 'error' => 'سوال مورد نظر یافت نشد.'], 404);
            $arr = json_decode((string)($qRow['images_json'] ?? '[]'), true);
            if (!is_array($arr)) $arr = [];
            $next = [];
            foreach ($arr as $idx => $item) {
                if ((int)$idx === $imgIdx) continue;
                $next[] = $item;
            }
            $pdo->prepare("UPDATE questions SET images_json = ? WHERE id = ? AND exam_id = ?")
                ->execute([json_encode(array_values($next), JSON_UNESCAPED_UNICODE), $qid, $eid]);
            api_json_out(['ok' => true, 'deleted' => true]);
        }
        api_json_out(['ok' => false, 'error' => 'شناسه تصویر نامعتبر است.'], 400);
    }

    if (strpos($mid, 'up_') === 0) $mid = substr($mid, 3);
    $deleted = false;
    try {
        $stD = $pdo->prepare("SELECT * FROM user_uploads WHERE id = ? LIMIT 1");
        $stD->execute([$mid]);
        $row = $stD->fetch(PDO::FETCH_ASSOC);
        if ($row) {
            if (!$isAdmin && (int)$row['user_id'] !== $uid) {
                api_json_out(['ok' => false, 'error' => 'شما مجاز به حذف این فایل نیستید.'], 403);
            }
            $pdo->prepare("DELETE FROM user_uploads WHERE id = ?")->execute([$row['id']]);
            if (!empty($row['stored_name'])) @unlink(__DIR__ . '/uploads/' . basename((string)$row['stored_name']));
            $pdo->prepare("UPDATE users SET custom_avatar_url = '' WHERE id = ? AND custom_avatar_url = ?")
                ->execute([(int)$row['user_id'], 'media.php?id=' . (int)$row['id']]);
            $deleted = true;
        }
    } catch (Throwable $e) {
        try {
            $stD2 = $pdo->prepare("SELECT * FROM user_files WHERE id = ? LIMIT 1");
            $stD2->execute([$mid]);
            $row2 = $stD2->fetch(PDO::FETCH_ASSOC);
            if ($row2) {
                if (!$isAdmin && (int)$row2['user_id'] !== $uid) {
                    api_json_out(['ok' => false, 'error' => 'شما مجاز به حذف این فایل نیستید.'], 403);
                }
                $pdo->prepare("DELETE FROM user_files WHERE id = ?")->execute([$row2['id']]);
                if (!empty($row2['file_name'])) @unlink(__DIR__ . '/uploads/' . basename((string)$row2['file_name']));
                $deleted = true;
            }
        } catch (Throwable $e2) {}
    }
    api_json_out(['ok' => true, 'deleted' => $deleted]);
}

// Colleagues & Sharing
if ($route === '/shares' && $method === 'GET') {
    $outgoing = [];
    $incoming = [];
    try {
        $stO = $pdo->prepare("SELECT s.*, e.title AS exam_title, u.first_name, u.last_name, u.username FROM exam_shares s JOIN exams e ON e.id = s.exam_id JOIN users u ON u.id = s.shared_with_user_id WHERE s.owner_user_id = ? ORDER BY s.id DESC");
        $stO->execute([$uid]);
        foreach ($stO->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $outgoing[] = [
                'id' => (string)$r['id'],
                'examId' => (string)$r['exam_id'],
                'examTitle' => (string)$r['exam_title'],
                'colleagueName' => trim(($r['first_name'] ?? '') . ' ' . ($r['last_name'] ?? '')) ?: (string)($r['username'] ?? ''),
                'permission' => (string)($r['permission'] ?? 'view'),
                'direction' => 'outgoing',
            ];
        }
        $stI = $pdo->prepare("SELECT s.*, e.title AS exam_title, u.first_name, u.last_name, u.username FROM exam_shares s JOIN exams e ON e.id = s.exam_id JOIN users u ON u.id = s.owner_user_id WHERE s.shared_with_user_id = ? ORDER BY s.id DESC");
        $stI->execute([$uid]);
        foreach ($stI->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $incoming[] = [
                'id' => (string)$r['id'],
                'examId' => (string)$r['exam_id'],
                'examTitle' => (string)$r['exam_title'],
                'colleagueName' => trim(($r['first_name'] ?? '') . ' ' . ($r['last_name'] ?? '')) ?: (string)($r['username'] ?? ''),
                'permission' => (string)($r['permission'] ?? 'view'),
                'direction' => 'incoming',
            ];
        }
    } catch (Throwable $e) {}
    api_json_out(['ok' => true, 'outgoing' => $outgoing, 'incoming' => $incoming]);
}
if ($route === '/shares' && $method === 'POST') {
    $body = api_read_json_body();
    $exId = (int)($body['examId'] ?? 0);
    $targetUser = trim((string)($body['targetIdentifier'] ?? ''));
    $perm = in_array((string)($body['permission'] ?? 'view'), ['view', 'edit'], true) ? (string)$body['permission'] : 'view';
    if ($exId <= 0 || $targetUser === '') api_json_out(['ok' => false, 'error' => 'آزمون و نام همکار الزامی است.'], 400);
    $stU = $pdo->prepare("SELECT id, first_name, last_name, username FROM users WHERE username = ? OR mobile = ? OR email = ? LIMIT 1");
    $stU->execute([$targetUser, $targetUser, $targetUser]);
    $tu = $stU->fetch(PDO::FETCH_ASSOC);
    if (!$tu) api_json_out(['ok' => false, 'error' => 'همکار مورد نظر یافت نشد.'], 404);
    try {
        $pdo->prepare("INSERT INTO exam_shares (exam_id, owner_user_id, shared_with_user_id, permission, created_at) VALUES (?, ?, ?, ?, ?)")
            ->execute([$exId, $uid, (int)$tu['id'], $perm, date('c')]);
        api_json_out(['ok' => true, 'id' => (string)$pdo->lastInsertId()], 201);
    } catch (Throwable $e) {
        api_json_out(['ok' => false, 'error' => 'این آزمون قبلاً به اشتراک گذاشته شده است.'], 409);
    }
}
if (preg_match('#^/shares/(\\d+)$#', $route, $m) && $method === 'DELETE') {
    try {
        $pdo->prepare("DELETE FROM exam_shares WHERE id = ? AND (owner_user_id = ? OR shared_with_user_id = ?)")->execute([(int)$m[1], $uid, $uid]);
    } catch (Throwable $e) {}
    api_json_out(['ok' => true, 'deleted' => true]);
}

// Device push token registration & user notifications
if ($route === '/devices/register-token' && $method === 'POST') {
    $body = api_read_json_body();
    $tok = trim((string)($body['token'] ?? ''));
    $plat = trim((string)($body['platform'] ?? 'android'));
    $verCode = (int)($body['appVersionCode'] ?? 0);
    if ($tok === '' || strlen($tok) < 10) {
        api_json_out(['ok' => false, 'error' => 'توکن دستگاه نامعتبر است.'], 400);
    }
    // Keep strictly the latest active token per user so nobody ever receives duplicate pushes
    try {
        $pdo->prepare("DELETE FROM device_push_tokens WHERE user_id = ? AND push_token != ?")->execute([$uid, $tok]);
    } catch (Throwable $eDel) {}
    if ($dbDriver === 'mysql') {
        $pdo->prepare("INSERT INTO device_push_tokens (user_id, push_token, platform, app_version_code, updated_at) VALUES (?, ?, ?, ?, NOW()) ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), app_version_code = VALUES(app_version_code), updated_at = NOW()")
            ->execute([$uid, $tok, $plat, $verCode]);
    } else {
        $pdo->prepare("INSERT INTO device_push_tokens (user_id, push_token, platform, app_version_code, updated_at) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(push_token) DO UPDATE SET user_id = excluded.user_id, app_version_code = excluded.app_version_code, updated_at = CURRENT_TIMESTAMP")
            ->execute([$uid, $tok, $plat, $verCode]);
    }
    api_json_out(['ok' => true, 'registered' => true]);
}

if ($route === '/notifications' && $method === 'GET') {
    $roleFilter = $isAdmin ? "('all', 'teacher', 'admin')" : "('all', 'teacher')";
    $rowsN = $pdo->query("SELECT id, title, body, target_role, link_url, created_at FROM app_notifications WHERE target_role IN {$roleFilter} ORDER BY id DESC LIMIT 30")->fetchAll(PDO::FETCH_ASSOC);
    $outN = [];
    foreach ($rowsN as $rn) {
        $outN[] = [
            'id' => (string)$rn['id'],
            'title' => (string)$rn['title'],
            'body' => (string)$rn['body'],
            'targetRole' => (string)$rn['target_role'],
            'linkUrl' => (string)($rn['link_url'] ?? ''),
            'createdAt' => (string)($rn['created_at'] ?? ''),
        ];
    }
    api_json_out(['ok' => true, 'notifications' => $outN]);
}

// Admin Mobile App Config & Push Broadcast
if ($route === '/admin/app-config' && $isAdmin) {
    if ($method === 'GET') {
        $deviceCount = 0;
        try { $deviceCount = (int)$pdo->query("SELECT COUNT(*) FROM device_push_tokens")->fetchColumn(); } catch (Throwable $e) {}
        api_json_out([
            'ok' => true,
            'config' => [
                'minAndroidVersionCode' => (int)$appCfg['minAndroidVersionCode'],
                'latestAndroidVersionCode' => (int)$appCfg['latestAndroidVersionCode'],
                'forceUpdateEnabled' => !empty($appCfg['forceUpdateEnabled']),
                'androidUpdateUrl' => (string)$appCfg['androidUpdateUrl'],
                'androidUpdateMessage' => (string)$appCfg['androidUpdateMessage'],
                'requireAppSignature' => !empty($appCfg['requireAppSignature']),
                'onlyOfficialAppId' => !empty($appCfg['onlyOfficialAppId']),
                'hasAppSignatureSecret' => trim((string)$appCfg['appSignatureSecret']) !== '',
                'fcmDeliveryMode' => in_array((string)$appCfg['fcmDeliveryMode'], ['worker', 'telegram'], true) ? (string)$appCfg['fcmDeliveryMode'] : 'worker',
                'fcmWorkerUrl' => (string)$appCfg['fcmWorkerUrl'],
                'hasFcmWorkerSecret' => trim((string)$appCfg['fcmWorkerSecret']) !== '',
                'telegramRelayEnabled' => !empty($appCfg['telegramRelayEnabled']),
                'telegramChatId' => (string)$appCfg['telegramChatId'],
                'registeredDevices' => $deviceCount,
            ],
        ]);
    }
    if ($method === 'PUT' || $method === 'POST') {
        $b = api_read_json_body();
        if (isset($b['minAndroidVersionCode'])) api_save_app_config_key($pdo, 'minAndroidVersionCode', (string)max(0, (int)$b['minAndroidVersionCode']), $dbDriver);
        if (isset($b['latestAndroidVersionCode'])) api_save_app_config_key($pdo, 'latestAndroidVersionCode', (string)max(1, (int)$b['latestAndroidVersionCode']), $dbDriver);
        if (array_key_exists('forceUpdateEnabled', $b)) api_save_app_config_key($pdo, 'forceUpdateEnabled', !empty($b['forceUpdateEnabled']) ? '1' : '0', $dbDriver);
        if (isset($b['androidUpdateUrl'])) api_save_app_config_key($pdo, 'androidUpdateUrl', trim((string)$b['androidUpdateUrl']), $dbDriver);
        if (isset($b['androidUpdateMessage'])) api_save_app_config_key($pdo, 'androidUpdateMessage', trim((string)$b['androidUpdateMessage']), $dbDriver);
        if (array_key_exists('requireAppSignature', $b)) api_save_app_config_key($pdo, 'requireAppSignature', !empty($b['requireAppSignature']) ? '1' : '0', $dbDriver);
        if (array_key_exists('onlyOfficialAppId', $b)) api_save_app_config_key($pdo, 'onlyOfficialAppId', !empty($b['onlyOfficialAppId']) ? '1' : '0', $dbDriver);
        if (isset($b['appSignatureSecret']) && trim((string)$b['appSignatureSecret']) !== '') api_save_app_config_key($pdo, 'appSignatureSecret', trim((string)$b['appSignatureSecret']), $dbDriver);
        if (isset($b['fcmDeliveryMode']) && in_array((string)$b['fcmDeliveryMode'], ['worker', 'telegram'], true)) api_save_app_config_key($pdo, 'fcmDeliveryMode', (string)$b['fcmDeliveryMode'], $dbDriver);
        if (array_key_exists('fcmWorkerUrl', $b)) {
            $rawWu = trim((string)$b['fcmWorkerUrl']);
            $validWu = api_validate_worker_url($rawWu);
            if ($rawWu !== '' && $validWu === '') api_json_out(['ok' => false, 'error' => 'آدرس Cloudflare Worker باید یک آدرس عمومی معتبر با https:// باشد.'], 400);
            api_save_app_config_key($pdo, 'fcmWorkerUrl', $validWu, $dbDriver);
        }
        if (isset($b['fcmWorkerSecret']) && trim((string)$b['fcmWorkerSecret']) !== '') api_save_app_config_key($pdo, 'fcmWorkerSecret', trim((string)$b['fcmWorkerSecret']), $dbDriver);
        if (array_key_exists('telegramRelayEnabled', $b)) api_save_app_config_key($pdo, 'telegramRelayEnabled', !empty($b['telegramRelayEnabled']) ? '1' : '0', $dbDriver);
        if (isset($b['telegramChatId'])) api_save_app_config_key($pdo, 'telegramChatId', trim((string)$b['telegramChatId']), $dbDriver);
        api_json_out(['ok' => true, 'saved' => true]);
    }
}

if ($route === '/admin/app-config/test-worker' && $method === 'POST' && $isAdmin) {
    $b = api_read_json_body();
    $wUrl = trim((string)($b['fcmWorkerUrl'] ?? ''));
    if ($wUrl === '') $wUrl = (string)$appCfg['fcmWorkerUrl'];
    $wSecret = trim((string)($b['fcmWorkerSecret'] ?? ''));
    if ($wSecret === '') $wSecret = (string)$appCfg['fcmWorkerSecret'];
    $validWu = api_validate_worker_url($wUrl);
    if ($validWu === '') api_json_out(['ok' => false, 'error' => 'آدرس Cloudflare Worker نامعتبر است (فقط https:// عمومی مجاز است).'], 400);
    $healthUrl = preg_replace('#/send/?$#i', '/health', $validWu);
    if ($healthUrl === $validWu) {
        $p = @parse_url($validWu);
        $healthUrl = 'https://' . ($p['host'] ?? '') . (isset($p['port']) ? ':' . $p['port'] : '') . '/health';
    }
    if (!function_exists('curl_init')) api_json_out(['ok' => false, 'error' => 'افزونه cURL روی سرور PHP فعال نیست.']);
    $t0 = microtime(true);
    $ch = curl_init($healthUrl);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_TIMEOUT, 6);
    curl_setopt($ch, CURLOPT_HTTPHEADER, ['X-Worker-Secret: ' . $wSecret]);
    $resp = @curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);
    $latencyMs = (int)round((microtime(true) - $t0) * 1000);
    $data = $resp ? @json_decode((string)$resp, true) : null;
    if ($code >= 200 && $code < 300 && is_array($data) && !empty($data['ok'])) {
        api_json_out([
            'ok' => true,
            'latencyMs' => $latencyMs,
            'fcmV1Ready' => !empty($data['fcmV1Ready']),
            'fcmLegacyReady' => !empty($data['fcmLegacyReady']),
            'telegramReady' => !empty($data['telegramReady']),
        ]);
    }
    api_json_out([
        'ok' => false,
        'latencyMs' => $latencyMs,
        'error' => is_array($data) && !empty($data['error']) ? (string)$data['error'] : ($err !== '' ? $err : ('HTTP ' . $code)),
    ]);
}

if ($route === '/admin/app-config/test-channels' && $method === 'POST' && $isAdmin) {
    $b = api_read_json_body();
    $workerRes = ['configured' => false, 'ok' => false, 'latencyMs' => 0, 'telegramReady' => false, 'hasDefaultTelegramChatId' => false, 'error' => ''];

    if (!function_exists('curl_init')) {
        $workerRes['error'] = 'افزونه cURL روی سرور PHP فعال نیست.';
    } else {
        // Cloudflare Worker probe (6s timeout)
        $wUrl = trim((string)($b['fcmWorkerUrl'] ?? ''));
        if ($wUrl === '') $wUrl = (string)$appCfg['fcmWorkerUrl'];
        $wSecret = trim((string)($b['fcmWorkerSecret'] ?? ''));
        if ($wSecret === '') $wSecret = (string)$appCfg['fcmWorkerSecret'];
        $validWu = api_validate_worker_url($wUrl);
        if ($validWu === '') {
            $workerRes['error'] = 'آدرس Cloudflare Worker ثبت نشده است.';
        } else {
            $workerRes['configured'] = true;
            $healthUrl = preg_replace('#/send/?$#i', '/health', $validWu);
            if ($healthUrl === $validWu) {
                $p = @parse_url($validWu);
                $healthUrl = 'https://' . ($p['host'] ?? '') . (isset($p['port']) ? ':' . $p['port'] : '') . '/health';
            }
            $t1 = microtime(true);
            $ch2 = curl_init($healthUrl);
            curl_setopt($ch2, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch2, CURLOPT_TIMEOUT, 6);
            curl_setopt($ch2, CURLOPT_CONNECTTIMEOUT, 4);
            curl_setopt($ch2, CURLOPT_HTTPHEADER, ['X-Worker-Secret: ' . $wSecret]);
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

    api_json_out([
        'ok' => true,
        'worker' => $workerRes,
        'telegram' => [
            'enabled' => !empty($appCfg['telegramRelayEnabled']),
            'hasChatId' => trim((string)$appCfg['telegramChatId']) !== '' || !empty($workerRes['hasDefaultTelegramChatId']),
            'workerReady' => !empty($workerRes['telegramReady']),
        ],
    ]);
}

if ($route === '/admin/notifications' && $method === 'GET' && $isAdmin) {
    $rowsN = $pdo->query("SELECT * FROM app_notifications ORDER BY id DESC LIMIT 100")->fetchAll(PDO::FETCH_ASSOC);
    $itemsN = [];
    foreach ($rowsN as $rn) {
        $itemsN[] = [
            'id' => (string)$rn['id'],
            'title' => (string)$rn['title'],
            'body' => (string)$rn['body'],
            'targetRole' => (string)$rn['target_role'],
            'linkUrl' => (string)($rn['link_url'] ?? ''),
            'fcmSent' => (int)($rn['fcm_sent'] ?? 0),
            'fcmFailed' => (int)($rn['fcm_failed'] ?? 0),
            'workerBatches' => (int)($rn['worker_batches'] ?? 0),
            'telegramStatus' => (string)($rn['telegram_status'] ?? 'skipped'),
            'telegramError' => (string)($rn['telegram_error'] ?? ''),
            'createdAt' => (string)($rn['created_at'] ?? ''),
        ];
    }
    api_json_out(['ok' => true, 'notifications' => $itemsN]);
}

if (preg_match('#^/admin/notifications/(\d+)$#', $route, $mDel) && $method === 'DELETE' && $isAdmin) {
    $nid = (int)$mDel[1];
    $st = $pdo->prepare("DELETE FROM app_notifications WHERE id = ?");
    $st->execute([$nid]);
    api_json_out(['ok' => true, 'deletedId' => (string)$nid]);
}

if ($route === '/admin/notifications/send' && $method === 'POST' && $isAdmin) {
    $b = api_read_json_body();
    $nt = trim((string)($b['title'] ?? ''));
    $nb = trim((string)($b['body'] ?? ''));
    $nr = in_array((string)($b['targetRole'] ?? 'all'), ['all', 'teacher', 'admin'], true) ? (string)$b['targetRole'] : 'all';
    $nl = trim((string)($b['linkUrl'] ?? ''));
    if ($nl !== '') {
        if (preg_match('#^https?://#i', $nl)) {
            $nl = substr($nl, 0, 500);
        } elseif (preg_match('#^app://(dashboard|home|notifications|exams|builder|bank|colleagues|plans|settings|profile)$#i', $nl)) {
            $nl = strtolower($nl);
        } else {
            $nl = '';
        }
    }
    if ($nt === '' || $nb === '') api_json_out(['ok' => false, 'error' => 'عنوان و متن پیام الزامی است.'], 400);

    $deliveryMode = in_array((string)$appCfg['fcmDeliveryMode'], ['worker', 'telegram'], true) ? (string)$appCfg['fcmDeliveryMode'] : 'worker';
    $workerUrl = api_validate_worker_url((string)$appCfg['fcmWorkerUrl']);
    $sendTelegram = ($deliveryMode === 'telegram') || !empty($appCfg['telegramRelayEnabled']);
    $tokens = [];
    if ($deliveryMode === 'worker') {
        try {
            $rawToks = $pdo->query("SELECT push_token FROM device_push_tokens WHERE id IN (SELECT MAX(id) FROM device_push_tokens GROUP BY user_id) ORDER BY id DESC LIMIT 500")->fetchAll(PDO::FETCH_COLUMN);
            $tokens = array_values(array_unique(array_filter(array_map('trim', $rawToks))));
        } catch (Throwable $eTok) {}
    }

    $pdo->prepare("INSERT INTO app_notifications (title, body, target_role, link_url, fcm_sent, fcm_failed, worker_batches, telegram_status, telegram_error, created_by) VALUES (?, ?, ?, ?, 0, 0, 0, 'skipped', '', ?)")
        ->execute([$nt, $nb, $nr, $nl, $uid]);
    $newNotifId = (int)$pdo->lastInsertId();

    $channelResults = [
        'worker' => ['attempted' => false, 'ok' => false, 'sent' => 0, 'failed' => 0, 'batches' => 0, 'latencyMs' => 0, 'error' => ''],
        'telegram' => ['attempted' => false, 'ok' => false, 'sent' => 0, 'error' => ''],
        'inApp' => ['ok' => true],
    ];

    if ($sendTelegram || !empty($tokens) || $workerUrl !== '') {
        if ($workerUrl === '') {
            $channelResults['worker']['attempted'] = true;
            $channelResults['worker']['error'] = 'آدرس Cloudflare Worker تنظیم نشده است.';
            if ($sendTelegram) {
                $channelResults['telegram']['attempted'] = true;
                $channelResults['telegram']['error'] = 'ارسال تلگرام به‌صورت پیش‌فرض از Cloudflare Worker انجام می‌شود — آدرس Worker را ثبت کنید.';
            }
        } elseif (!function_exists('curl_init')) {
            $channelResults['worker']['attempted'] = true;
            $channelResults['worker']['error'] = 'افزونه cURL روی سرور PHP فعال نیست.';
        } else {
            $chunks = !empty($tokens) ? array_chunk(array_values($tokens), 40) : [[]];
            $channelResults['worker']['attempted'] = true;
            if ($sendTelegram) $channelResults['telegram']['attempted'] = true;
            $t0 = microtime(true);
            $sentTotal = 0;
            $failedTotal = 0;
            $batchesOk = 0;
            $firstErr = '';
            foreach ($chunks as $idx => $chunk) {
                $ch = curl_init($workerUrl);
                curl_setopt($ch, CURLOPT_POST, true);
                curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                curl_setopt($ch, CURLOPT_TIMEOUT, 8);
                curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 4);
                curl_setopt($ch, CURLOPT_HTTPHEADER, [
                    'Content-Type: application/json',
                    'X-Worker-Secret: ' . (string)$appCfg['fcmWorkerSecret'],
                ]);
                curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode([
                    'notificationId' => (string)$newNotifId,
                    'title' => $nt,
                    'body' => $nb,
                    'linkUrl' => $nl,
                    'tokens' => $chunk,
                    'telegram' => [
                        'enabled' => ($sendTelegram && $idx === 0),
                        'chatId' => (string)$appCfg['telegramChatId'],
                    ],
                ], JSON_UNESCAPED_UNICODE));
                $resp = @curl_exec($ch);
                $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
                $curlErr = curl_error($ch);
                curl_close($ch);
                $data = $resp ? @json_decode((string)$resp, true) : null;
                if ($code >= 200 && $code < 300 && is_array($data) && !empty($data['ok'])) {
                    $batchesOk++;
                    $sentTotal += (int)($data['sent'] ?? 0);
                    $failedTotal += (int)($data['failed'] ?? 0);
                    if (!empty($data['errors']) && is_array($data['errors']) && $firstErr === '') {
                        $firstErr = (string)$data['errors'][0];
                    }
                    if ($sendTelegram && $idx === 0) {
                        $tgSent = (int)($data['telegramSent'] ?? 0);
                        $channelResults['telegram']['sent'] = $tgSent;
                        $channelResults['telegram']['ok'] = $tgSent > 0;
                        if (!empty($data['telegramError'])) {
                            $channelResults['telegram']['error'] = (string)$data['telegramError'];
                        } elseif ($tgSent === 0) {
                            $channelResults['telegram']['error'] = 'TELEGRAM_BOT_TOKEN یا Chat ID در Cloudflare Worker تنظیم نشده است.';
                        }
                    }
                } else {
                    $firstErr = is_array($data) && !empty($data['error']) ? (string)$data['error'] : ($curlErr !== '' ? $curlErr : ('Worker HTTP ' . $code));
                    if ($sendTelegram && $idx === 0) $channelResults['telegram']['error'] = $firstErr;
                    break;
                }
            }
            $channelResults['worker']['latencyMs'] = (int)round((microtime(true) - $t0) * 1000);
            $channelResults['worker']['batches'] = $batchesOk;
            $channelResults['worker']['sent'] = $sentTotal;
            $channelResults['worker']['failed'] = $failedTotal;
            $channelResults['worker']['ok'] = ($batchesOk > 0 && $firstErr === '');
            $channelResults['worker']['error'] = $firstErr;
        }
    }

    $fcmSent = (int)$channelResults['worker']['sent'];
    $fcmFailed = (int)$channelResults['worker']['failed'];
    $workerBatches = (int)$channelResults['worker']['batches'];
    $telegramSent = (int)$channelResults['telegram']['sent'];
    $telegramStatus = !empty($channelResults['telegram']['attempted'])
        ? (!empty($channelResults['telegram']['ok']) ? 'sent' : 'failed')
        : 'skipped';
    $telegramError = substr((string)$channelResults['telegram']['error'], 0, 480);
    $relayError = $channelResults['worker']['error'] !== '' ? $channelResults['worker']['error'] : $channelResults['telegram']['error'];

    $pdo->prepare("UPDATE app_notifications SET fcm_sent = ?, fcm_failed = ?, worker_batches = ?, telegram_status = ?, telegram_error = ? WHERE id = ?")
        ->execute([$fcmSent, $fcmFailed, $workerBatches, $telegramStatus, $telegramError, $newNotifId]);
    api_json_out([
        'ok' => true,
        'id' => (string)$newNotifId,
        'fcmSent' => $fcmSent,
        'fcmFailed' => $fcmFailed,
        'workerBatches' => $workerBatches,
        'telegramSent' => $telegramSent,
        'telegramStatus' => $telegramStatus,
        'telegramError' => $telegramError,
        'deliveryMode' => $deliveryMode,
        'relayError' => $relayError,
        'channelResults' => $channelResults,
    ], 201);
}

api_json_out(['ok' => false, 'error' => 'مسیر API یافت نشد: ' . $route], 404);
`;
