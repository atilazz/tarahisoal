export const BACKUPS_PHP = `<?php
/**
 * سامانه طراح سوال — سرویس پشتیبان‌گیری و بازیابی تکه‌تکه (ویژه مدیر کل)
 * فرمت خروجی: JSONL (هر رکورد یک خط) — کم‌مصرف، سریع، بدون هنگی حتی با تصاویر حجیم
 */
require_once __DIR__ . '/config.php';

@ini_set('memory_limit', '256M');
@set_time_limit(120);

$user = current_user($pdo);
if (!$user) {
    http_response_code(401);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'برای دسترسی به این بخش ابتدا وارد حساب کاربری خود شوید.'], JSON_UNESCAPED_UNICODE);
    exit;
}
if (($user['role'] ?? '') !== 'super_admin') {
    http_response_code(403);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'این بخش فقط برای مدیر کل سامانه در دسترس است.'], JSON_UNESCAPED_UNICODE);
    exit;
}

define('TARRAH_BACKUP_FORMAT', 'tarrah-soal-backup-v1');
define('TARRAH_MAX_CHUNK_BYTES', 1500000);
define('TARRAH_MAX_EXAMS_STEP', 6);
define('TARRAH_MAX_QUESTIONS_STEP', 16);
define('TARRAH_MAX_BANK_STEP', 20);
define('TARRAH_MAX_RESTORE_LINES', 20);

function bkp_json($data, $code = 200) {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function bkp_read_input() {
    $raw = file_get_contents('php://input');
    if (is_string($raw) && $raw !== '') {
        $parsed = json_decode($raw, true);
        if (is_array($parsed)) return $parsed;
    }
    return $_POST;
}

function bkp_verify_csrf($input) {
    $token = '';
    if (!empty($_SERVER['HTTP_X_CSRF_TOKEN'])) {
        $token = (string)$_SERVER['HTTP_X_CSRF_TOKEN'];
    } elseif (isset($input['csrf_token'])) {
        $token = (string)$input['csrf_token'];
    } elseif (isset($_POST['csrf_token'])) {
        $token = (string)$_POST['csrf_token'];
    }
    $sess = function_exists('auth_csrf_token')
        ? (string)auth_csrf_token()
        : (string)($_SESSION['tarrah_csrf_token'] ?? $_SESSION['csrf_token'] ?? '');
    if ($sess === '' || $token === '' || !hash_equals($sess, $token)) {
        bkp_json(['error' => 'توکن امنیتی نامعتبر است. لطفاً صفحه را تازه‌سازی کنید.'], 403);
    }
}

function bkp_storage_dir() {
    $storageRoot = __DIR__ . '/storage';
    if (!is_dir($storageRoot)) {
        @mkdir($storageRoot, 0755, true);
    }
    $dir = $storageRoot . '/backups';
    if (!is_dir($dir)) {
        @mkdir($dir, 0750, true);
    }
    $ht = $dir . '/.htaccess';
    if (!file_exists($ht)) {
        @file_put_contents($ht, "Require all denied\\nDeny from all\\n");
    }
    $idx = $dir . '/index.php';
    if (!file_exists($idx)) {
        @file_put_contents($idx, "<?php http_response_code(403); exit;\\n");
    }
    return realpath($dir) ?: $dir;
}

function bkp_valid_id($id, $prefix) {
    if (!is_string($id)) return false;
    return (bool)preg_match('/^' . preg_quote($prefix, '/') . '_[a-zA-Z0-9_-]{6,64}$/', $id);
}

function bkp_confined_path($baseDir, $fileName) {
    $realBase = rtrim(realpath($baseDir) ?: $baseDir, '/\\\\');
    $safeName = basename($fileName);
    $full = $realBase . DIRECTORY_SEPARATOR . $safeName;
    if (strpos($full, $realBase . DIRECTORY_SEPARATOR) !== 0) {
        bkp_json(['error' => 'مسیر فایل نامعتبر است.'], 400);
    }
    return $full;
}

function bkp_make_id($prefix) {
    return $prefix . '_' . base_convert((string)time(), 10, 36) . '_' . bin2hex(random_bytes(5));
}

function bkp_clean_name($raw, $fallbackPrefix = 'پشتیبان') {
    $s = is_string($raw) ? trim(preg_replace('/[\\x00-\\x1f\\x7f<>:"\\/\\\\\\\\|?*]+/u', ' ', $raw)) : '';
    $s = trim(preg_replace('/\\s+/u', ' ', $s));
    if ($s !== '') {
        if (function_exists('mb_substr')) return mb_substr($s, 0, 120, 'UTF-8');
        return substr($s, 0, 120);
    }
    return $fallbackPrefix . ' ' . date('Y-m-d H:i');
}

function bkp_read_meta($baseDir, $id) {
    if (!bkp_valid_id($id, 'bkp')) return null;
    $p = bkp_confined_path($baseDir, $id . '.meta.json');
    if (!is_file($p)) return null;
    $data = json_decode((string)@file_get_contents($p), true);
    return is_array($data) ? $data : null;
}

function bkp_write_meta($baseDir, $meta) {
    $p = bkp_confined_path($baseDir, $meta['id'] . '.meta.json');
    $tmp = $p . '.tmp';
    @file_put_contents($tmp, json_encode($meta, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX);
    @rename($tmp, $p);
}

function bkp_public_meta($meta) {
    return [
        'id' => (string)($meta['id'] ?? ''),
        'name' => (string)($meta['name'] ?? ''),
        'filename' => (string)($meta['filename'] ?? ''),
        'format' => (string)($meta['format'] ?? TARRAH_BACKUP_FORMAT),
        'engine' => (string)($meta['engine'] ?? 'php'),
        'status' => (string)($meta['status'] ?? 'error'),
        'createdAt' => (string)($meta['createdAt'] ?? ''),
        'updatedAt' => (string)($meta['updatedAt'] ?? ''),
        'completedAt' => (string)($meta['completedAt'] ?? ''),
        'createdBy' => (string)($meta['createdBy'] ?? ''),
        'includeBank' => !empty($meta['includeBank']),
        'selectAll' => !empty($meta['selectAll']),
        'counts' => $meta['counts'] ?? ['exams' => 0, 'questions' => 0, 'bankItems' => 0],
        'processed' => $meta['processed'] ?? ['exams' => 0, 'questions' => 0, 'bankItems' => 0],
        'sizeBytes' => (int)($meta['sizeBytes'] ?? 0),
        'error' => isset($meta['error']) ? (string)$meta['error'] : null,
        'progressPercent' => (($meta['status'] ?? '') === 'completed') ? 100 : (int)($meta['progressPercent'] ?? 0),
    ];
}

function bkp_compute_progress($processed, $counts) {
    $total = (int)($counts['exams'] ?? 0) + (int)($counts['questions'] ?? 0) + (int)($counts['bankItems'] ?? 0);
    if ($total <= 0) return 100;
    $done = (int)($processed['exams'] ?? 0) + (int)($processed['questions'] ?? 0) + (int)($processed['bankItems'] ?? 0);
    if ($done > $total) $done = $total;
    return min(100, (int)round(($done / $total) * 100));
}

function bkp_list_backups($baseDir) {
    $items = [];
    $files = @glob($baseDir . '/*.meta.json') ?: [];
    foreach ($files as $f) {
        $base = basename($f);
        $id = substr($base, 0, -strlen('.meta.json'));
        $meta = bkp_read_meta($baseDir, $id);
        if (!$meta) continue;
        $dataPath = bkp_confined_path($baseDir, $id . '.jsonl');
        if (is_file($dataPath)) {
            $meta['sizeBytes'] = (int)@filesize($dataPath);
        }
        $items[] = $meta;
    }
    usort($items, function ($a, $b) {
        return strcmp((string)($b['createdAt'] ?? ''), (string)($a['createdAt'] ?? ''));
    });
    return $items;
}

function bkp_table_columns($pdo, $driver, $table) {
    $allowedTables = ['exams', 'questions', 'question_bank'];
    if (!in_array($table, $allowedTables, true)) return [];
    $cols = [];
    try {
        if ($driver === 'mysql') {
            $stmt = $pdo->query("SHOW COLUMNS FROM \`{$table}\`");
            foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
                $name = (string)($row['Field'] ?? '');
                if ($name !== '' && preg_match('/^[a-zA-Z_][a-zA-Z0-9_]*$/', $name)) {
                    $cols[$name] = true;
                }
            }
        } else {
            $stmt = $pdo->query("PRAGMA table_info(\\"{$table}\\")");
            foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
                $name = (string)($row['name'] ?? '');
                if ($name !== '' && preg_match('/^[a-zA-Z_][a-zA-Z0-9_]*$/', $name)) {
                    $cols[$name] = true;
                }
            }
        }
    } catch (Throwable $ignore) {}
    return $cols;
}

function bkp_read_jsonl_chunk($filePath, $startOffset, $maxLines, $maxBytes) {
    $totalBytes = (int)@filesize($filePath);
    if ($startOffset >= $totalBytes) {
        return ['lines' => [], 'nextOffset' => $totalBytes, 'totalBytes' => $totalBytes, 'eof' => true];
    }
    $fp = @fopen($filePath, 'rb');
    if (!$fp) {
        return ['lines' => [], 'nextOffset' => $startOffset, 'totalBytes' => $totalBytes, 'eof' => true];
    }
    @fseek($fp, $startOffset);
    $lines = [];
    $bytesRead = 0;
    while (!feof($fp) && count($lines) < $maxLines) {
        $line = fgets($fp);
        if ($line === false) break;
        $lineLen = strlen($line);
        $trimmed = trim($line);
        if ($trimmed !== '') {
            $lines[] = $trimmed;
        }
        $bytesRead += $lineLen;
        if (count($lines) > 0 && $bytesRead >= $maxBytes) {
            break;
        }
    }
    $nextOffset = (int)@ftell($fp);
    $eof = ($nextOffset >= $totalBytes) || feof($fp);
    @fclose($fp);
    return ['lines' => $lines, 'nextOffset' => $nextOffset, 'totalBytes' => $totalBytes, 'eof' => $eof];
}

function bkp_scan_jsonl($filePath) {
    $counts = ['exams' => 0, 'questions' => 0, 'bankItems' => 0];
    $manifestName = '';
    $engine = 'upload';
    $valid = false;
    $fp = @fopen($filePath, 'rb');
    if (!$fp) return ['counts' => $counts, 'manifestName' => '', 'engine' => 'upload', 'valid' => false];
    while (($line = fgets($fp)) !== false) {
        $trimmed = trim($line);
        if ($trimmed === '') continue;
        $rec = json_decode($trimmed, true);
        if (!is_array($rec)) continue;
        $t = (string)($rec['__type'] ?? '');
        if ($t === 'manifest') {
            $valid = true;
            if (!empty($rec['name']) && is_string($rec['name'])) $manifestName = trim($rec['name']);
            if (!empty($rec['engine']) && ($rec['engine'] === 'php' || $rec['engine'] === 'node')) $engine = $rec['engine'];
        } elseif ($t === 'exam') {
            $counts['exams']++;
            $valid = true;
        } elseif ($t === 'question') {
            $counts['questions']++;
            $valid = true;
        } elseif ($t === 'bank') {
            $counts['bankItems']++;
            $valid = true;
        }
    }
    @fclose($fp);
    return ['counts' => $counts, 'manifestName' => $manifestName, 'engine' => $engine, 'valid' => $valid];
}

function bkp_convert_legacy_json($srcPath, $dstJsonlPath, $displayName) {
    $raw = (string)@file_get_contents($srcPath);
    $parsed = json_decode($raw, true);
    if (!is_array($parsed)) {
        throw new RuntimeException('فایل JSON قابل خواندن نیست.');
    }
    $fp = @fopen($dstJsonlPath, 'wb');
    if (!$fp) throw new RuntimeException('امکان ذخیره فایل پشتیبان وجود ندارد.');
    $counts = ['exams' => 0, 'questions' => 0, 'bankItems' => 0];
    $manifest = [
        '__type' => 'manifest',
        'format' => TARRAH_BACKUP_FORMAT,
        'name' => $displayName,
        'created_at' => gmdate('c'),
        'engine' => 'upload',
        'counts' => $counts,
    ];
    fwrite($fp, json_encode($manifest, JSON_UNESCAPED_UNICODE) . "\\n");

    $writeExam = function ($ex, $seq) use ($fp, &$counts) {
        $key = 'ex_' . $seq;
        $qs = isset($ex['questions']) && is_array($ex['questions']) ? $ex['questions'] : [];
        unset($ex['questions']);
        fwrite($fp, json_encode(['__type' => 'exam', 'key' => $key, 'data' => $ex], JSON_UNESCAPED_UNICODE) . "\\n");
        $counts['exams']++;
        foreach ($qs as $q) {
            if (is_array($q)) {
                fwrite($fp, json_encode(['__type' => 'question', 'exam_key' => $key, 'data' => $q], JSON_UNESCAPED_UNICODE) . "\\n");
                $counts['questions']++;
            }
        }
    };

    if (isset($parsed['exams']) && is_array($parsed['exams'])) {
        $seq = 1;
        foreach ($parsed['exams'] as $ex) {
            if (is_array($ex)) $writeExam($ex, $seq++);
        }
    }
    if (isset($parsed['bank_items']) && is_array($parsed['bank_items'])) {
        foreach ($parsed['bank_items'] as $b) {
            if (is_array($b)) {
                fwrite($fp, json_encode(['__type' => 'bank', 'data' => $b], JSON_UNESCAPED_UNICODE) . "\\n");
                $counts['bankItems']++;
            }
        }
    } elseif (isset($parsed['question_bank']) && is_array($parsed['question_bank'])) {
        foreach ($parsed['question_bank'] as $b) {
            if (is_array($b)) {
                fwrite($fp, json_encode(['__type' => 'bank', 'data' => $b], JSON_UNESCAPED_UNICODE) . "\\n");
                $counts['bankItems']++;
            }
        }
    }
    if (isset($parsed['questions']) && is_array($parsed['questions']) && !isset($parsed['exams'])) {
        $writeExam($parsed, 1);
    }
    if (array_keys($parsed) === range(0, count($parsed) - 1)) {
        $seq = 1;
        foreach ($parsed as $item) {
            if (!is_array($item)) continue;
            $t = $item['__type'] ?? '';
            if ($t === 'exam' || $t === 'question' || $t === 'bank' || $t === 'manifest') {
                fwrite($fp, json_encode($item, JSON_UNESCAPED_UNICODE) . "\\n");
                if ($t === 'exam') $counts['exams']++;
                if ($t === 'question') $counts['questions']++;
                if ($t === 'bank') $counts['bankItems']++;
            } elseif (isset($item['questions']) && is_array($item['questions'])) {
                $writeExam($item, $seq++);
            }
        }
    }
    fclose($fp);
    return $counts;
}

function bkp_user_exists($pdo, $uid) {
    $id = (int)$uid;
    if ($id <= 0) return false;
    try {
        $st = $pdo->prepare('SELECT id FROM users WHERE id = ? LIMIT 1');
        $st->execute([$id]);
        return (bool)$st->fetchColumn();
    } catch (Throwable $ignore) {
        return false;
    }
}

$baseDir = bkp_storage_dir();
$action = (string)($_GET['action'] ?? $_POST['action'] ?? 'overview');
$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));

// Download stream (GET)
if ($action === 'download') {
    $id = (string)($_GET['id'] ?? '');
    $meta = bkp_read_meta($baseDir, $id);
    if (!$meta) {
        http_response_code(404);
        echo 'نسخه پشتیبان یافت نشد.';
        exit;
    }
    $dataPath = bkp_confined_path($baseDir, $id . '.jsonl');
    if (!is_file($dataPath)) {
        http_response_code(404);
        echo 'فایل پشتیبان روی سرور یافت نشد.';
        exit;
    }
    if (ob_get_level() > 0) @ob_end_clean();
    header('Content-Type: application/x-ndjson; charset=utf-8');
    header('Content-Disposition: attachment; filename="' . $id . '.jsonl"');
    header('Content-Length: ' . (string)filesize($dataPath));
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    readfile($dataPath);
    exit;
}

function bkp_query_exams_page($pdo, $page, $limit, $q, $vis) {
    $safeLimit = max(10, min(100, (int)$limit));
    $safePage = max(1, (int)$page);
    $where = [];
    $params = [];
    if ($vis === 'public') {
        $where[] = 'COALESCE(e.is_public, 0) = 1';
    } elseif ($vis === 'private') {
        $where[] = 'COALESCE(e.is_public, 0) = 0';
    }
    $qTrim = trim((string)$q);
    if ($qTrim !== '') {
        $like = '%' . $qTrim . '%';
        $where[] = '(e.title LIKE ? OR e.course_name LIKE ? OR e.teacher_name LIKE ? OR e.exam_grade LIKE ? OR e.exam_term LIKE ? OR e.exam_track LIKE ?)';
        for ($i = 0; $i < 6; $i++) $params[] = $like;
    }
    $whereSql = !empty($where) ? ('WHERE ' . implode(' AND ', $where)) : '';

    $cntStmt = $pdo->prepare("SELECT COUNT(*) FROM exams e {$whereSql}");
    $cntStmt->execute($params);
    $total = (int)$cntStmt->fetchColumn();
    $totalPages = max(1, (int)ceil($total / $safeLimit));
    if ($safePage > $totalPages) $safePage = $totalPages;
    $offset = ($safePage - 1) * $safeLimit;

    $sql = "
        SELECT e.id, e.title, e.course_name, e.teacher_name, e.exam_grade, e.exam_term, e.exam_track,
               COALESCE(e.is_public, 0) AS is_public, e.created_at,
               COALESCE(qc.cnt, 0) AS question_count
        FROM exams e
        LEFT JOIN (SELECT exam_id, COUNT(*) AS cnt FROM questions GROUP BY exam_id) qc ON qc.exam_id = e.id
        {$whereSql}
        ORDER BY e.id DESC
        LIMIT {$safeLimit} OFFSET {$offset}
    ";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $exams = [];
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $exams[] = [
            'id' => (int)$r['id'],
            'title' => (string)($r['title'] ?? 'بدون عنوان'),
            'courseName' => (string)($r['course_name'] ?? ''),
            'teacherName' => (string)($r['teacher_name'] ?? ''),
            'examGrade' => (string)($r['exam_grade'] ?? ''),
            'examTerm' => (string)($r['exam_term'] ?? ''),
            'examTrack' => (string)($r['exam_track'] ?? ''),
            'isPublic' => ((int)($r['is_public'] ?? 0) === 1),
            'questionCount' => (int)($r['question_count'] ?? 0),
            'createdAt' => (string)($r['created_at'] ?? ''),
        ];
    }
    return [
        'exams' => $exams,
        'pagination' => [
            'page' => $safePage,
            'pageSize' => $safeLimit,
            'total' => $total,
            'totalPages' => $totalPages,
        ],
    ];
}

// Paginated exams list (GET) — capped at 50-100 per page so even 10,000+ exams stay instant
if ($action === 'exams') {
    try {
        $page = isset($_GET['page']) ? (int)$_GET['page'] : 1;
        $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 50;
        $q = (string)($_GET['q'] ?? '');
        $vis = (string)($_GET['vis'] ?? 'all');
        bkp_json(bkp_query_exams_page($pdo, $page, $limit, $q, $vis));
    } catch (Throwable $e) {
        bkp_json(['error' => 'خطا در خواندن لیست آزمون‌ها: ' . $e->getMessage()], 500);
    }
}

// Overview (GET)
if ($action === 'overview') {
    try {
        $page = isset($_GET['page']) ? (int)$_GET['page'] : 1;
        $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 50;
        $q = (string)($_GET['q'] ?? '');
        $vis = (string)($_GET['vis'] ?? 'all');
        $examPage = bkp_query_exams_page($pdo, $page, $limit, $q, $vis);

        $totalExams = (int)$pdo->query('SELECT COUNT(*) FROM exams')->fetchColumn();
        $totalQuestions = (int)$pdo->query('SELECT COUNT(*) FROM questions')->fetchColumn();
        $totalBank = 0;
        try {
            $totalBank = (int)$pdo->query('SELECT COUNT(*) FROM question_bank')->fetchColumn();
        } catch (Throwable $ignore) {}
        $backupsRaw = bkp_list_backups($baseDir);
        $backups = array_map('bkp_public_meta', $backupsRaw);
        $backupsBytes = 0;
        foreach ($backups as $b) $backupsBytes += (int)($b['sizeBytes'] ?? 0);

        bkp_json([
            'totals' => [
                'exams' => $totalExams,
                'questions' => $totalQuestions,
                'bankItems' => $totalBank,
                'backups' => count($backups),
                'backupsBytes' => $backupsBytes,
            ],
            'exams' => $examPage['exams'],
            'examPagination' => $examPage['pagination'],
            'backups' => $backups,
        ]);
    } catch (Throwable $e) {
        bkp_json(['error' => 'خطا در خواندن اطلاعات پشتیبان‌گیری: ' . $e->getMessage()], 500);
    }
}

if ($method !== 'POST') {
    bkp_json(['error' => 'متد درخواست مجاز نیست.'], 405);
}

$input = bkp_read_input();
bkp_verify_csrf($input);

// START BACKUP
if ($action === 'start') {
    try {
        $selectAll = !isset($input['selectAll']) || !empty($input['selectAll']);
        $includeBank = !isset($input['includeBank']) || !empty($input['includeBank']);
        $examIds = [];
        if ($selectAll) {
            $examIds = array_map('intval', $pdo->query('SELECT id FROM exams ORDER BY id ASC')->fetchAll(PDO::FETCH_COLUMN));
        } elseif (!empty($input['examIds']) && is_array($input['examIds'])) {
            $wanted = array_values(array_unique(array_filter(array_map('intval', $input['examIds']), function ($v) {
                return $v > 0;
            })));
            if (!empty($wanted)) {
                $existing = array_flip(array_map('intval', $pdo->query('SELECT id FROM exams')->fetchAll(PDO::FETCH_COLUMN)));
                foreach ($wanted as $wid) {
                    if (isset($existing[$wid])) $examIds[] = $wid;
                }
            }
        }
        if (empty($examIds) && !$includeBank) {
            bkp_json(['error' => 'حداقل یک آزمون یا بانک سوالات را انتخاب کنید.'], 400);
        }

        $qCount = 0;
        if (!empty($examIds)) {
            $stCnt = $pdo->prepare('SELECT COUNT(*) FROM questions WHERE exam_id = ?');
            foreach ($examIds as $eid) {
                $stCnt->execute([$eid]);
                $qCount += (int)$stCnt->fetchColumn();
            }
        }
        $bankCount = 0;
        if ($includeBank) {
            try {
                $bankCount = (int)$pdo->query('SELECT COUNT(*) FROM question_bank')->fetchColumn();
            } catch (Throwable $ignore) {}
        }

        $id = bkp_make_id('bkp');
        $now = gmdate('c');
        $name = bkp_clean_name($input['name'] ?? '', $selectAll ? 'پشتیبان کامل سامانه' : ('پشتیبان انتخابی (' . count($examIds) . ' آزمون)'));
        $meta = [
            'id' => $id,
            'name' => $name,
            'filename' => $id . '.jsonl',
            'format' => TARRAH_BACKUP_FORMAT,
            'engine' => 'php',
            'status' => 'building',
            'createdAt' => $now,
            'updatedAt' => $now,
            'createdBy' => (string)(auth_user_full_name($user) ?: ($user['username'] ?? 'مدیر کل')),
            'includeBank' => $includeBank,
            'selectAll' => $selectAll,
            'counts' => ['exams' => count($examIds), 'questions' => $qCount, 'bankItems' => $bankCount],
            'processed' => ['exams' => 0, 'questions' => 0, 'bankItems' => 0],
            'sizeBytes' => 0,
            'progressPercent' => 0,
            'buildState' => [
                'phase' => !empty($examIds) ? 'exams' : ($includeBank ? 'bank' : 'done'),
                'examIndex' => 0,
                'questionOffset' => 0,
                'bankOffset' => 0,
                'examIds' => $examIds,
                'examKeyMap' => [],
                'nextExamSeq' => 1,
                'includeBank' => $includeBank,
                'processedExams' => 0,
                'processedQuestions' => 0,
                'processedBank' => 0,
            ],
        ];
        $dataPath = bkp_confined_path($baseDir, $id . '.jsonl');
        $manifestLine = json_encode([
            '__type' => 'manifest',
            'format' => TARRAH_BACKUP_FORMAT,
            'id' => $id,
            'name' => $name,
            'created_at' => $now,
            'engine' => 'php',
            'select_all' => $selectAll,
            'include_bank' => $includeBank,
            'counts' => $meta['counts'],
        ], JSON_UNESCAPED_UNICODE) . "\\n";
        @file_put_contents($dataPath, $manifestLine, LOCK_EX);
        $meta['sizeBytes'] = (int)@filesize($dataPath);
        bkp_write_meta($baseDir, $meta);
        bkp_json(['backup' => bkp_public_meta($meta)]);
    } catch (Throwable $e) {
        bkp_json(['error' => 'خطا در شروع ساخت پشتیبان: ' . $e->getMessage()], 500);
    }
}

// STEP BACKUP
if ($action === 'step') {
    $id = (string)($input['id'] ?? '');
    $meta = bkp_read_meta($baseDir, $id);
    if (!$meta) bkp_json(['error' => 'نسخه پشتیبان یافت نشد.'], 404);
    if (($meta['status'] ?? '') !== 'building' || empty($meta['buildState'])) {
        bkp_json(['backup' => bkp_public_meta($meta), 'done' => (($meta['status'] ?? '') === 'completed')]);
    }
    try {
        $dataPath = bkp_confined_path($baseDir, $id . '.jsonl');
        $st = $meta['buildState'];
        $lines = [];
        $bytesAcc = 0;

        if ($st['phase'] === 'exams') {
            $stmt = $pdo->prepare('SELECT * FROM exams WHERE id = ? LIMIT 1');
            $count = 0;
            $examIds = $st['examIds'];
            while ($st['examIndex'] < count($examIds) && $count < TARRAH_MAX_EXAMS_STEP && $bytesAcc < TARRAH_MAX_CHUNK_BYTES) {
                $eid = (int)$examIds[$st['examIndex']];
                $st['examIndex']++;
                $stmt->execute([$eid]);
                $row = $stmt->fetch(PDO::FETCH_ASSOC);
                if ($row) {
                    $key = 'ex_' . $st['nextExamSeq']++;
                    $st['examKeyMap'][(string)$eid] = $key;
                    $line = json_encode(['__type' => 'exam', 'key' => $key, 'data' => $row], JSON_UNESCAPED_UNICODE);
                    $lines[] = $line;
                    $bytesAcc += strlen($line) + 1;
                    $st['processedExams']++;
                    $count++;
                }
            }
            if ($st['examIndex'] >= count($examIds)) {
                $st['phase'] = !empty($examIds) ? 'questions' : (!empty($st['includeBank']) ? 'bank' : 'done');
                $st['examIndex'] = 0;
                $st['questionOffset'] = 0;
            }
        } elseif ($st['phase'] === 'questions') {
            $stmt = $pdo->prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC, id ASC LIMIT ? OFFSET ?');
            $count = 0;
            $examIds = $st['examIds'];
            while ($st['examIndex'] < count($examIds) && $count < TARRAH_MAX_QUESTIONS_STEP && $bytesAcc < TARRAH_MAX_CHUNK_BYTES) {
                $eid = (int)$examIds[$st['examIndex']];
                $key = (string)($st['examKeyMap'][(string)$eid] ?? '');
                $remain = max(1, TARRAH_MAX_QUESTIONS_STEP - $count);
                $stmt->bindValue(1, $eid, PDO::PARAM_INT);
                $stmt->bindValue(2, $remain, PDO::PARAM_INT);
                $stmt->bindValue(3, (int)$st['questionOffset'], PDO::PARAM_INT);
                $stmt->execute();
                $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
                if (empty($rows)) {
                    $st['examIndex']++;
                    $st['questionOffset'] = 0;
                    continue;
                }
                foreach ($rows as $row) {
                    $line = json_encode(['__type' => 'question', 'exam_key' => $key, 'data' => $row], JSON_UNESCAPED_UNICODE);
                    $lines[] = $line;
                    $bytesAcc += strlen($line) + 1;
                    $st['processedQuestions']++;
                    $st['questionOffset']++;
                    $count++;
                    if ($bytesAcc >= TARRAH_MAX_CHUNK_BYTES) break;
                }
            }
            if ($st['examIndex'] >= count($examIds)) {
                $st['phase'] = !empty($st['includeBank']) ? 'bank' : 'done';
            }
        } elseif ($st['phase'] === 'bank') {
            $rows = [];
            try {
                $stmt = $pdo->prepare('SELECT * FROM question_bank ORDER BY id ASC LIMIT ? OFFSET ?');
                $stmt->bindValue(1, TARRAH_MAX_BANK_STEP, PDO::PARAM_INT);
                $stmt->bindValue(2, (int)$st['bankOffset'], PDO::PARAM_INT);
                $stmt->execute();
                $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
            } catch (Throwable $ignore) {}
            if (empty($rows)) {
                $st['phase'] = 'done';
            } else {
                foreach ($rows as $row) {
                    $line = json_encode(['__type' => 'bank', 'data' => $row], JSON_UNESCAPED_UNICODE);
                    $lines[] = $line;
                    $bytesAcc += strlen($line) + 1;
                    $st['processedBank']++;
                    $st['bankOffset']++;
                    if ($bytesAcc >= TARRAH_MAX_CHUNK_BYTES) break;
                }
            }
        }

        if (!empty($lines)) {
            @file_put_contents($dataPath, implode("\\n", $lines) . "\\n", FILE_APPEND | LOCK_EX);
        }

        $meta['processed'] = [
            'exams' => (int)$st['processedExams'],
            'questions' => (int)$st['processedQuestions'],
            'bankItems' => (int)$st['processedBank'],
        ];
        $meta['sizeBytes'] = is_file($dataPath) ? (int)@filesize($dataPath) : 0;
        $meta['updatedAt'] = gmdate('c');
        $meta['progressPercent'] = bkp_compute_progress($meta['processed'], $meta['counts']);

        if ($st['phase'] === 'done') {
            $meta['status'] = 'completed';
            $meta['completedAt'] = $meta['updatedAt'];
            $meta['progressPercent'] = 100;
            unset($meta['buildState']);
        } else {
            $meta['buildState'] = $st;
        }
        bkp_write_meta($baseDir, $meta);
        bkp_json(['backup' => bkp_public_meta($meta), 'done' => ($meta['status'] === 'completed')]);
    } catch (Throwable $e) {
        $meta['status'] = 'error';
        $meta['error'] = $e->getMessage();
        $meta['updatedAt'] = gmdate('c');
        unset($meta['buildState']);
        bkp_write_meta($baseDir, $meta);
        bkp_json(['error' => $meta['error'], 'backup' => bkp_public_meta($meta)], 500);
    }
}

// CANCEL BACKUP
if ($action === 'cancel') {
    $id = (string)($input['id'] ?? '');
    $meta = bkp_read_meta($baseDir, $id);
    if (!$meta) bkp_json(['error' => 'نسخه پشتیبان یافت نشد.'], 404);
    if (($meta['status'] ?? '') === 'building') {
        $meta['status'] = 'cancelled';
        $meta['updatedAt'] = gmdate('c');
        unset($meta['buildState']);
        bkp_write_meta($baseDir, $meta);
    }
    bkp_json(['backup' => bkp_public_meta($meta)]);
}

// DELETE BACKUP
if ($action === 'delete') {
    $id = (string)($input['id'] ?? '');
    if (!bkp_valid_id($id, 'bkp')) bkp_json(['error' => 'شناسه پشتیبان نامعتبر است.'], 400);
    foreach (['.meta.json', '.jsonl'] as $ext) {
        $p = bkp_confined_path($baseDir, $id . $ext);
        if (is_file($p)) @unlink($p);
    }
    bkp_json(['deleted' => true, 'id' => $id]);
}

// UPLOAD CHUNKED: upload_start / upload_chunk / upload_finish
if ($action === 'upload_start') {
    $orig = trim((string)($input['filename'] ?? 'backup.jsonl'));
    $lower = strtolower($orig);
    $okExt = (substr($lower, -6) === '.jsonl' || substr($lower, -7) === '.ndjson' || substr($lower, -5) === '.json' || substr($lower, -3) === '.gz');
    if (!$okExt) {
        bkp_json(['error' => 'فرمت فایل باید .jsonl، .json یا .gz باشد.'], 400);
    }
    $isGzip = (substr($lower, -3) === '.gz');
    $stripped = $isGzip ? substr($lower, 0, -3) : $lower;
    $isJsonLegacy = (substr($stripped, -5) === '.json' && substr($stripped, -6) !== '.jsonl');
    $uploadId = bkp_make_id('upl');
    $backupId = bkp_make_id('bkp');
    $partPath = bkp_confined_path($baseDir, $uploadId . '.part');
    @file_put_contents($partPath, '');
    $cleanDefault = preg_replace('/\\.(jsonl|ndjson|json|gz)$/i', '', $orig);
    $job = [
        'id' => $uploadId,
        'backupId' => $backupId,
        'displayName' => bkp_clean_name($input['name'] ?? $cleanDefault, 'پشتیبان بارگذاری‌شده'),
        'isGzip' => $isGzip,
        'isJsonLegacy' => $isJsonLegacy,
        'receivedBytes' => 0,
        'createdAt' => gmdate('c'),
    ];
    @file_put_contents(bkp_confined_path($baseDir, $uploadId . '.upload.json'), json_encode($job, JSON_UNESCAPED_UNICODE), LOCK_EX);
    bkp_json(['uploadId' => $uploadId]);
}

if ($action === 'upload_chunk') {
    $uploadId = (string)($input['uploadId'] ?? '');
    if (!bkp_valid_id($uploadId, 'upl')) bkp_json(['error' => 'شناسه آپلود نامعتبر است.'], 400);
    $jobPath = bkp_confined_path($baseDir, $uploadId . '.upload.json');
    if (!is_file($jobPath)) bkp_json(['error' => 'نشست آپلود یافت نشد.'], 404);
    $job = json_decode((string)@file_get_contents($jobPath), true);
    $b64 = (string)($input['chunkBase64'] ?? '');
    $bin = base64_decode($b64, true);
    if ($bin === false || $bin === '') bkp_json(['error' => 'بخش فایل نامعتبر است.'], 400);
    $partPath = bkp_confined_path($baseDir, $uploadId . '.part');
    @file_put_contents($partPath, $bin, FILE_APPEND | LOCK_EX);
    $job['receivedBytes'] = (int)($job['receivedBytes'] ?? 0) + strlen($bin);
    @file_put_contents($jobPath, json_encode($job, JSON_UNESCAPED_UNICODE), LOCK_EX);
    bkp_json(['uploadId' => $uploadId, 'receivedBytes' => $job['receivedBytes']]);
}

if ($action === 'upload_finish') {
    $uploadId = (string)($input['uploadId'] ?? '');
    if (!bkp_valid_id($uploadId, 'upl')) bkp_json(['error' => 'شناسه آپلود نامعتبر است.'], 400);
    $jobPath = bkp_confined_path($baseDir, $uploadId . '.upload.json');
    $partPath = bkp_confined_path($baseDir, $uploadId . '.part');
    $workPath = bkp_confined_path($baseDir, $uploadId . '.work');
    if (!is_file($jobPath) || !is_file($partPath)) bkp_json(['error' => 'نشست آپلود یافت نشد.'], 404);
    $job = json_decode((string)@file_get_contents($jobPath), true);
    $destPath = bkp_confined_path($baseDir, $job['backupId'] . '.jsonl');
    try {
        $src = $partPath;
        if (!empty($job['isGzip'])) {
            $rawGz = (string)@file_get_contents($partPath);
            $decoded = function_exists('gzdecode') ? @gzdecode($rawGz) : false;
            if ($decoded === false) throw new RuntimeException('فایل فشرده .gz نامعتبر است.');
            @file_put_contents($workPath, $decoded, LOCK_EX);
            $src = $workPath;
        }
        $engine = 'upload';
        $manifestName = (string)$job['displayName'];
        if (!empty($job['isJsonLegacy'])) {
            $counts = bkp_convert_legacy_json($src, $destPath, $manifestName);
        } else {
            @copy($src, $destPath);
            $scan = bkp_scan_jsonl($destPath);
            if (empty($scan['valid'])) {
                throw new RuntimeException('ساختار فایل پشتیبان معتبر نیست.');
            }
            $counts = $scan['counts'];
            if (!empty($scan['manifestName'])) $manifestName = $scan['manifestName'];
            if (!empty($scan['engine'])) $engine = $scan['engine'];
        }
        $now = gmdate('c');
        $meta = [
            'id' => $job['backupId'],
            'name' => (string)($job['displayName'] ?: $manifestName),
            'filename' => $job['backupId'] . '.jsonl',
            'format' => TARRAH_BACKUP_FORMAT,
            'engine' => $engine,
            'status' => 'completed',
            'createdAt' => $now,
            'updatedAt' => $now,
            'completedAt' => $now,
            'createdBy' => (string)(auth_user_full_name($user) ?: ($user['username'] ?? 'مدیر کل')),
            'includeBank' => ((int)($counts['bankItems'] ?? 0) > 0),
            'selectAll' => false,
            'counts' => $counts,
            'processed' => $counts,
            'sizeBytes' => (int)@filesize($destPath),
            'progressPercent' => 100,
        ];
        bkp_write_meta($baseDir, $meta);
        foreach ([$jobPath, $partPath, $workPath] as $tp) {
            if (is_file($tp)) @unlink($tp);
        }
        bkp_json(['backup' => bkp_public_meta($meta)]);
    } catch (Throwable $e) {
        if (is_file($destPath)) @unlink($destPath);
        foreach ([$jobPath, $partPath, $workPath] as $tp) {
            if (is_file($tp)) @unlink($tp);
        }
        bkp_json(['error' => $e->getMessage()], 400);
    }
}

// RESTORE START
if ($action === 'restore_start') {
    $id = (string)($input['id'] ?? '');
    $meta = bkp_read_meta($baseDir, $id);
    if (!$meta || ($meta['status'] ?? '') !== 'completed') {
        bkp_json(['error' => 'نسخه پشتیبان آماده برای بازیابی یافت نشد.'], 404);
    }
    $dataPath = bkp_confined_path($baseDir, $id . '.jsonl');
    if (!is_file($dataPath)) {
        bkp_json(['error' => 'فایل پشتیبان روی سرور یافت نشد.'], 404);
    }
    $mode = (($input['mode'] ?? 'merge') === 'replace') ? 'replace' : 'merge';
    $restoreExams = !isset($input['restoreExams']) || !empty($input['restoreExams']);
    $restoreBank = !isset($input['restoreBank']) || !empty($input['restoreBank']);
    if (!$restoreExams && !$restoreBank) {
        bkp_json(['error' => 'حداقل یکی از بخش‌های آزمون‌ها یا بانک سوالات را انتخاب کنید.'], 400);
    }
    $jobId = bkp_make_id('rst');
    $job = [
        'id' => $jobId,
        'backupId' => $id,
        'backupName' => (string)($meta['name'] ?? ''),
        'mode' => $mode,
        'restoreExams' => $restoreExams,
        'restoreBank' => $restoreBank,
        'status' => 'running',
        'byteOffset' => 0,
        'totalBytes' => (int)@filesize($dataPath),
        'clearedScope' => false,
        'examKeyToNewId' => [],
        'restored' => ['exams' => 0, 'questions' => 0, 'bankItems' => 0],
        'skipped' => 0,
        'createdAt' => gmdate('c'),
        'updatedAt' => gmdate('c'),
        'progressPercent' => 0,
    ];
    @file_put_contents(bkp_confined_path($baseDir, $jobId . '.restore.json'), json_encode($job, JSON_UNESCAPED_UNICODE), LOCK_EX);
    bkp_json(['job' => $job]);
}

// RESTORE STEP
if ($action === 'restore_step') {
    $id = (string)($input['id'] ?? '');
    $jobId = (string)($input['jobId'] ?? '');
    if (!bkp_valid_id($jobId, 'rst')) bkp_json(['error' => 'شناسه بازیابی نامعتبر است.'], 400);
    $jobPath = bkp_confined_path($baseDir, $jobId . '.restore.json');
    if (!is_file($jobPath)) bkp_json(['error' => 'نشست بازیابی یافت نشد.'], 404);
    $job = json_decode((string)@file_get_contents($jobPath), true);
    if (!is_array($job) || ($job['backupId'] ?? '') !== $id) {
        bkp_json(['error' => 'نشست بازیابی نامعتبر است.'], 404);
    }
    if (($job['status'] ?? '') !== 'running') {
        bkp_json(['job' => $job, 'done' => (($job['status'] ?? '') === 'completed')]);
    }
    $dataPath = bkp_confined_path($baseDir, $id . '.jsonl');
    if (!is_file($dataPath)) {
        $job['status'] = 'error';
        $job['error'] = 'فایل پشتیبان یافت نشد.';
        @file_put_contents($jobPath, json_encode($job, JSON_UNESCAPED_UNICODE), LOCK_EX);
        bkp_json(['error' => $job['error'], 'job' => $job], 404);
    }

    try {
        $adminId = (int)($user['id'] ?? 1);
        $examCols = bkp_table_columns($pdo, $DB_DRIVER, 'exams');
        $qCols = bkp_table_columns($pdo, $DB_DRIVER, 'questions');
        $bCols = bkp_table_columns($pdo, $DB_DRIVER, 'question_bank');

        $chunk = bkp_read_jsonl_chunk($dataPath, (int)$job['byteOffset'], TARRAH_MAX_RESTORE_LINES, TARRAH_MAX_CHUNK_BYTES);

        $insertRow = function ($table, $allowedCols, $data) use ($pdo, $DB_DRIVER) {
            $cols = [];
            $vals = [];
            foreach ($data as $k => $v) {
                if (!isset($allowedCols[$k])) continue;
                if (!preg_match('/^[a-zA-Z_][a-zA-Z0-9_]*$/', $k)) continue;
                $cols[] = $k;
                if (is_bool($v)) $vals[] = $v ? 1 : 0;
                elseif (is_array($v) || is_object($v)) $vals[] = json_encode($v, JSON_UNESCAPED_UNICODE);
                else $vals[] = $v;
            }
            if (empty($cols)) return 0;
            $qMark = implode(', ', array_fill(0, count($cols), '?'));
            $colSql = ($DB_DRIVER === 'mysql')
                ? implode(', ', array_map(function ($c) { return '\`' . $c . '\`'; }, $cols))
                : implode(', ', array_map(function ($c) { return '"' . $c . '"'; }, $cols));
            $stmt = $pdo->prepare("INSERT INTO {$table} ({$colSql}) VALUES ({$qMark})");
            $stmt->execute($vals);
            return (int)$pdo->lastInsertId();
        };

        $pdo->beginTransaction();

        if (($job['mode'] ?? 'merge') === 'replace' && empty($job['clearedScope'])) {
            if (!empty($job['restoreExams'])) {
                $pdo->exec('DELETE FROM questions');
                $pdo->exec('DELETE FROM exams');
            }
            if (!empty($job['restoreBank'])) {
                try { $pdo->exec('DELETE FROM question_bank'); } catch (Throwable $ignore) {}
            }
            $job['clearedScope'] = true;
        }

        foreach ($chunk['lines'] as $line) {
            $rec = json_decode($line, true);
            if (!is_array($rec)) {
                $job['skipped'] = (int)($job['skipped'] ?? 0) + 1;
                continue;
            }
            $t = (string)($rec['__type'] ?? '');
            if ($t === 'manifest') continue;

            if ($t === 'exam' && !empty($job['restoreExams'])) {
                $row = isset($rec['data']) && is_array($rec['data']) ? $rec['data'] : [];
                $key = !empty($rec['key']) ? (string)$rec['key'] : ('legacy_' . ((int)$job['restored']['exams'] + 1));
                unset($row['id']); // let DB assign AUTO_INCREMENT id safely
                if (empty($row['title'])) $row['title'] = 'آزمون بازیابی‌شده';
                if (!isset($row['province_office'])) $row['province_office'] = '';
                if (!isset($row['district_office'])) $row['district_office'] = '';
                if (!isset($row['school_and_shift'])) $row['school_and_shift'] = '';
                if (!isset($row['exam_title_and_year'])) $row['exam_title_and_year'] = '';
                if (isset($examCols['owner_user_id'])) {
                    $row['owner_user_id'] = (!empty($row['owner_user_id']) && bkp_user_exists($pdo, $row['owner_user_id']))
                        ? (int)$row['owner_user_id']
                        : $adminId;
                }
                if (isset($examCols['owner_id'])) {
                    $row['owner_id'] = (!empty($row['owner_id']) && bkp_user_exists($pdo, $row['owner_id']))
                        ? (int)$row['owner_id']
                        : $adminId;
                }
                $newId = $insertRow('exams', $examCols, $row);
                if ($newId > 0) {
                    $job['examKeyToNewId'][$key] = $newId;
                    $job['restored']['exams'] = (int)$job['restored']['exams'] + 1;
                } else {
                    $job['skipped'] = (int)($job['skipped'] ?? 0) + 1;
                }
            } elseif ($t === 'question' && !empty($job['restoreExams'])) {
                $row = isset($rec['data']) && is_array($rec['data']) ? $rec['data'] : [];
                $ek = (string)($rec['exam_key'] ?? '');
                $mappedId = isset($job['examKeyToNewId'][$ek]) ? (int)$job['examKeyToNewId'][$ek] : 0;
                if ($mappedId <= 0) {
                    $job['skipped'] = (int)($job['skipped'] ?? 0) + 1;
                    continue;
                }
                unset($row['id']);
                $row['exam_id'] = $mappedId;
                $newQId = $insertRow('questions', $qCols, $row);
                if ($newQId > 0) {
                    $job['restored']['questions'] = (int)$job['restored']['questions'] + 1;
                } else {
                    $job['skipped'] = (int)($job['skipped'] ?? 0) + 1;
                }
            } elseif ($t === 'bank' && !empty($job['restoreBank'])) {
                $row = isset($rec['data']) && is_array($rec['data']) ? $rec['data'] : [];
                unset($row['id']);
                if (isset($bCols['owner_user_id'])) {
                    $row['owner_user_id'] = (!empty($row['owner_user_id']) && bkp_user_exists($pdo, $row['owner_user_id']))
                        ? (int)$row['owner_user_id']
                        : $adminId;
                }
                if (isset($bCols['owner_id'])) {
                    $row['owner_id'] = (!empty($row['owner_id']) && bkp_user_exists($pdo, $row['owner_id']))
                        ? (int)$row['owner_id']
                        : $adminId;
                }
                $newBId = $insertRow('question_bank', $bCols, $row);
                if ($newBId > 0) {
                    $job['restored']['bankItems'] = (int)$job['restored']['bankItems'] + 1;
                } else {
                    $job['skipped'] = (int)($job['skipped'] ?? 0) + 1;
                }
            }
        }

        $pdo->commit();

        $job['byteOffset'] = (int)$chunk['nextOffset'];
        $job['updatedAt'] = gmdate('c');
        $total = (int)$job['totalBytes'];
        $job['progressPercent'] = ($total > 0) ? min(100, (int)round(($job['byteOffset'] / $total) * 100)) : 100;

        if (!empty($chunk['eof'])) {
            $job['status'] = 'completed';
            $job['progressPercent'] = 100;
            @unlink($jobPath);
        } else {
            @file_put_contents($jobPath, json_encode($job, JSON_UNESCAPED_UNICODE), LOCK_EX);
        }
        bkp_json(['job' => $job, 'done' => ($job['status'] === 'completed')]);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        $job['status'] = 'error';
        $job['error'] = $e->getMessage();
        $job['updatedAt'] = gmdate('c');
        @file_put_contents($jobPath, json_encode($job, JSON_UNESCAPED_UNICODE), LOCK_EX);
        bkp_json(['error' => $job['error'], 'job' => $job], 500);
    }
}

bkp_json(['error' => 'عملیات درخواستی پشتیبانی نمی‌شود.'], 400);
`;
