import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import express, { type Express, type Request, type Response, type NextFunction } from 'express';
import {
  DEFAULT_USER_QUOTA_BYTES,
  computeUserStorage,
  hashPassword,
  normalizeEmail,
  normalizeIranMobile,
  normalizeUsername,
  verifyPassword,
  type DbUserRow,
} from './authModule.ts';
import { PRESET_SARBARG } from '../data/examBuilderPresets.ts';
import { DEFAULT_LANDING_SETTINGS, normalizeLandingSettings } from '../types/landingSettings.ts';
import { APP_CHANGELOG } from '../data/changelog.ts';
import { jsPDF } from 'jspdf';

function sanitizeAzmoonHtml(raw: string): string {
  return String(raw || '')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

interface ApiV1Request extends Request {
  apiUser?: DbUserRow;
  apiTokenHash?: string;
}

const API_VERSION = 'v0.112.0';
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const OTP_TTL_MS = 5 * 60 * 1000;
const OFFICIAL_ANDROID_APP_ID = 'com.blpsoftar.tarahsoal';

type PushDeliveryMode = 'worker' | 'telegram';

interface AppSecurityConfig {
  minAndroidVersionCode: number;
  latestAndroidVersionCode: number;
  forceUpdateEnabled: boolean;
  androidUpdateUrl: string;
  androidUpdateMessage: string;
  requireAppSignature: boolean;
  onlyOfficialAppId: boolean;
  appSignatureSecret: string;
  fcmDeliveryMode: PushDeliveryMode;
  fcmWorkerUrl: string;
  fcmWorkerSecret: string;
  telegramRelayEnabled: boolean;
  telegramChatId: string;
}

function validateWorkerRelayUrl(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:') return '';
    if (u.username || u.password) return '';
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host === '::1' ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return '';
    }
    return u.toString().slice(0, 500);
  } catch {
    return '';
  }
}

function deriveWorkerHealthUrl(workerUrl: string): string {
  const valid = validateWorkerRelayUrl(workerUrl);
  if (!valid) return '';
  try {
    const u = new URL(valid);
    u.pathname = u.pathname.replace(/\/send\/?$/i, '/health').replace(/\/+$/, '');
    if (!u.pathname || u.pathname === '/') u.pathname = '/health';
    u.search = '';
    u.hash = '';
    return u.toString();
  } catch {
    return '';
  }
}

function ensureAppSecurityTables(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_config_kv (
      config_key TEXT PRIMARY KEY,
      config_value TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS device_push_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      push_token TEXT NOT NULL UNIQUE,
      platform TEXT NOT NULL DEFAULT 'android',
      app_version_code INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS app_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      target_role TEXT NOT NULL DEFAULT 'all',
      link_url TEXT NOT NULL DEFAULT '',
      fcm_sent INTEGER NOT NULL DEFAULT 0,
      fcm_failed INTEGER NOT NULL DEFAULT 0,
      worker_batches INTEGER NOT NULL DEFAULT 0,
      telegram_status TEXT NOT NULL DEFAULT 'skipped',
      telegram_error TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT ''
    );
  `);
  const notifCols = [
    "ALTER TABLE app_notifications ADD COLUMN fcm_failed INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE app_notifications ADD COLUMN worker_batches INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE app_notifications ADD COLUMN telegram_status TEXT NOT NULL DEFAULT 'skipped'",
    "ALTER TABLE app_notifications ADD COLUMN telegram_error TEXT NOT NULL DEFAULT ''",
  ];
  for (const sql of notifCols) {
    try { db.exec(sql); } catch { /* column already exists */ }
  }
}

function loadAppSecurityConfig(db: Database.Database): AppSecurityConfig {
  const cfg: AppSecurityConfig = {
    minAndroidVersionCode: 1,
    latestAndroidVersionCode: 112,
    forceUpdateEnabled: false,
    androidUpdateUrl: 'https://ts.azmoongram.ir/',
    androidUpdateMessage: 'نسخه جدید اپلیکیشن طراح سوال منتشر شده است. لطفاً برای ادامه استفاده به‌روزرسانی کنید.',
    requireAppSignature: false,
    onlyOfficialAppId: false,
    appSignatureSecret: String(process.env.APP_API_SECRET || '').trim(),
    fcmDeliveryMode: 'worker',
    fcmWorkerUrl: String(process.env.FCM_WORKER_URL || '').trim(),
    fcmWorkerSecret: String(process.env.FCM_WORKER_SECRET || '').trim(),
    telegramRelayEnabled: true,
    telegramChatId: '',
  };
  try {
    const rows = db.prepare('SELECT config_key, config_value FROM app_config_kv').all() as Array<{
      config_key: string;
      config_value: string;
    }>;
    for (const r of rows) {
      const k = r.config_key;
      const v = String(r.config_value ?? '');
      if (k === 'minAndroidVersionCode') cfg.minAndroidVersionCode = Math.max(0, Number(v) || 0);
      else if (k === 'latestAndroidVersionCode') cfg.latestAndroidVersionCode = Math.max(1, Number(v) || 1);
      else if (k === 'forceUpdateEnabled') cfg.forceUpdateEnabled = v === '1' || v === 'true';
      else if (k === 'androidUpdateUrl') cfg.androidUpdateUrl = v;
      else if (k === 'androidUpdateMessage') cfg.androidUpdateMessage = v;
      else if (k === 'requireAppSignature') cfg.requireAppSignature = v === '1' || v === 'true';
      else if (k === 'onlyOfficialAppId') cfg.onlyOfficialAppId = v === '1' || v === 'true';
      else if (k === 'appSignatureSecret' && v && !process.env.APP_API_SECRET) cfg.appSignatureSecret = v;
      else if (k === 'fcmDeliveryMode') {
        cfg.fcmDeliveryMode = (['worker', 'telegram'].includes(v) ? v : 'worker') as PushDeliveryMode;
      }
      else if (k === 'fcmWorkerUrl' && v && !process.env.FCM_WORKER_URL) cfg.fcmWorkerUrl = v;
      else if (k === 'fcmWorkerSecret' && v && !process.env.FCM_WORKER_SECRET) cfg.fcmWorkerSecret = v;
      else if (k === 'telegramRelayEnabled') cfg.telegramRelayEnabled = v === '1' || v === 'true';
      else if (k === 'telegramChatId' && v) cfg.telegramChatId = v;
    }
  } catch {
    // ignore if table not ready
  }
  return cfg;
}

function saveAppConfigKey(db: Database.Database, key: string, value: string): void {
  db.prepare(
    `INSERT INTO app_config_kv (config_key, config_value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(config_key) DO UPDATE SET config_value = excluded.config_value, updated_at = excluded.updated_at`
  ).run(key, value, new Date().toISOString());
}

function parseCookieSid(req: Request): string {
  const header = String(req.headers.cookie || '');
  if (!header) return '';
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    if (k === 'tarrah_sid') {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return '';
      }
    }
  }
  return '';
}

function buildExamPdfBuffer(exam: Record<string, unknown>, questions: Array<Record<string, unknown>>, modeLabel: string): Buffer {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const safeAscii = (raw: unknown): string =>
    String(raw ?? '')
      .replace(/\[\[TABLE[\s\S]*?\]\]/g, '[TABLE]')
      .replace(/\{\{IMG:[^}]+\}\}/g, '[IMAGE]')
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  let y = 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(`Tarrah Soal - ${modeLabel}`, 14, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const titleStr = safeAscii(exam.title) || `Exam #${String(exam.id || '')}`;
  doc.text(`Exam: ${titleStr}`, 14, y);
  y += 5;
  doc.text(`Generated: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`, 14, y);
  y += 4;
  doc.line(14, y, 196, y);
  y += 7;

  questions.forEach((q, idx) => {
    if (y > 274) {
      doc.addPage();
      y = 18;
    }
    const score = String(q.score ?? '1');
    const prompt = safeAscii(q.prompt) || '(Rich/Persian Question - Use Word/A4 preview for full Persian typography)';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`Q${idx + 1} [${score} pts]:`, 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    const wrapped = doc.splitTextToSize(prompt, 178) as string[];
    for (const line of wrapped) {
      if (y > 278) {
        doc.addPage();
        y = 18;
      }
      doc.text(line, 16, y);
      y += 4.6;
    }
    const code = safeAscii(q.code_block);
    if (code) {
      const codeLines = doc.splitTextToSize(code, 174) as string[];
      for (const ln of codeLines) {
        if (y > 278) {
          doc.addPage();
          y = 18;
        }
        doc.text(ln, 18, y);
        y += 4.4;
      }
    }
    y += 4;
  });

  const arrBuf = doc.output('arraybuffer');
  return Buffer.from(arrBuf);
}

function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function isDemoOtpEnabled(): boolean {
  return String(process.env.DEMO_OTP_ENABLED ?? 'true').toLowerCase() !== 'false';
}

function serializeApiUser(u: DbUserRow) {
  return {
    id: u.id,
    username: u.username,
    firstName: u.first_name,
    lastName: u.last_name,
    fullName: `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || u.mobile || 'دبیر',
    mobile: u.mobile,
    email: u.email,
    nationalCode: u.national_code,
    jobTitle: u.job_title,
    schoolName: u.school_name,
    role: u.role,
    plan: u.plan,
    storageQuotaBytes: u.storage_quota_bytes,
    createdAt: u.created_at,
  };
}

function issueBearerToken(db: Database.Database, userId: string): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256Hex(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + TOKEN_TTL_MS).toISOString();
  const id = `apiv1-${crypto.randomBytes(10).toString('hex')}`;
  db.prepare(
    `INSERT INTO user_sessions (id, user_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, userId, tokenHash, expiresAt, now.toISOString());
  return { token, expiresAt };
}

function extractBearerToken(req: Request): string {
  const auth = String(req.headers.authorization || '').trim();
  if (/^Bearer\s+/i.test(auth)) {
    return auth.replace(/^Bearer\s+/i, '').trim();
  }
  return '';
}

function normalizeQuestionInput(raw: Record<string, unknown>, idx: number) {
  const qType = String(raw.question_type || raw.type || '').toLowerCase().trim();
  const prompt = String(raw.prompt ?? raw.question_text ?? '').trim().slice(0, 4000);
  const codeBlock = String(raw.codeBlock ?? raw.code_block ?? raw.code_text ?? '').trim().slice(0, 8000);
  const rawOpts = Array.isArray(raw.options) ? raw.options.map((o) => String(o ?? '').trim()) : [];

  let optionStyle = String(raw.optionStyle ?? raw.option_style ?? '');
  if (!optionStyle) {
    if (qType === 'true_false') optionStyle = 'tf_fa';
    else if (qType === 'multiple_choice' || rawOpts.some((o) => o.length > 0)) optionStyle = 'abcd_fa';
    else optionStyle = 'none';
  }
  const options: [string, string, string, string] =
    optionStyle === 'tf_fa'
      ? ['صحیح', 'غلط', '', '']
      : optionStyle === 'tf_en'
        ? ['True', 'False', '', '']
        : [rawOpts[0] ?? '', rawOpts[1] ?? '', rawOpts[2] ?? '', rawOpts[3] ?? ''];

  const rawLayout = String(raw.optionLayout ?? raw.option_layout ?? raw.options_layout ?? 'auto');
  const optionLayout = ['auto', 'row', 'grid', 'stack'].includes(rawLayout) ? rawLayout : 'auto';
  const score = String(raw.score ?? '1').trim().slice(0, 16) || '1';
  const blankLines = Math.min(30, Math.max(0, Math.round(Number(raw.blankLines ?? raw.blank_lines ?? raw.answer_lines ?? 0) || 0)));

  let answerObj: Record<string, unknown> = {};
  if (raw.answer && typeof raw.answer === 'object') {
    answerObj = raw.answer as Record<string, unknown>;
  } else if (raw.correct_answer !== undefined || raw.explanation !== undefined) {
    const ca = String(raw.correct_answer ?? '').trim();
    const expl = String(raw.explanation ?? '').trim();
    if (optionStyle !== 'none') {
      const matchIdx = options.findIndex((o) => o.trim() === ca && ca.length > 0);
      answerObj = {
        kind: 'mcq',
        correctOption: matchIdx >= 0 ? matchIdx : null,
        answerText: expl,
      };
    } else {
      answerObj = {
        kind: 'descriptive',
        answerText: [ca, expl].filter(Boolean).join('\n'),
      };
    }
  }

  const rawBodyHtml = String(raw.bodyHtml ?? raw.body_html ?? '').trim();
  const bodyHtml = rawBodyHtml ? sanitizeAzmoonHtml(rawBodyHtml) : '';

  if (typeof raw.answer_html === 'string' && raw.answer_html.trim()) {
    answerObj = { ...answerObj, answerHtml: sanitizeAzmoonHtml(raw.answer_html) };
  } else if (typeof answerObj.answerHtml === 'string' && answerObj.answerHtml.trim()) {
    answerObj = { ...answerObj, answerHtml: sanitizeAzmoonHtml(answerObj.answerHtml) };
  }

  const rowLabel = String(raw.rowLabel ?? raw.row_label ?? '').trim().slice(0, 16);
  return {
    id: String(raw.id || `q-${Date.now()}-${idx}-${crypto.randomBytes(3).toString('hex')}`),
    rowLabel,
    prompt,
    bodyHtml,
    codeBlock,
    optionStyle,
    optionLayout,
    options,
    score,
    blankLines,
    images: Array.isArray(raw.images) ? raw.images : [],
    imageLayout: String(raw.imageLayout ?? 'row'),
    afterImagesText: String(raw.afterImagesText ?? ''),
    afterImagesPosition: raw.afterImagesPosition === 'beside' ? 'beside' : 'below',
    tables: Array.isArray(raw.tables) ? raw.tables : [],
    matching: raw.matching && typeof raw.matching === 'object' ? raw.matching : {},
    answer: answerObj,
  };
}

export function registerRestApiV1(app: Express, db: Database.Database): void {
  const router = express.Router();

  ensureAppSecurityTables(db);

  // Safe headers for mobile & REST clients (never wildcard origin + credentials)
  router.use((req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin && /^https?:\/\//i.test(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type, Accept, X-Client-Platform, X-Client-Version, X-App-Id, X-App-Version-Code, X-App-Timestamp, X-App-Signature, X-HTTP-Method-Override'
    );
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Version gate (HTTP 426 Upgrade Required) + optional official-app HMAC guard
  router.use((req: Request, res: Response, next: NextFunction) => {
    const reqPath = req.path || '/';
    if (reqPath === '/health' || reqPath === '/' || /^\/exams\/[^/]+\/export\//.test(reqPath)) {
      next();
      return;
    }
    const cfg = loadAppSecurityConfig(db);
    const platform = String(req.headers['x-client-platform'] || '').toLowerCase();
    const versionCode = Number(req.headers['x-app-version-code'] || 0) || 0;
    const appId = String(req.headers['x-app-id'] || '').trim();

    if (cfg.forceUpdateEnabled && platform === 'android-native' && cfg.minAndroidVersionCode > 0 && versionCode < cfg.minAndroidVersionCode) {
      res.status(426).json({
        ok: false,
        code: 'UPDATE_REQUIRED',
        minVersionCode: cfg.minAndroidVersionCode,
        latestVersionCode: cfg.latestAndroidVersionCode,
        updateUrl: cfg.androidUpdateUrl,
        error: cfg.androidUpdateMessage,
      });
      return;
    }
    if (cfg.onlyOfficialAppId && platform === 'android-native' && appId !== OFFICIAL_ANDROID_APP_ID) {
      res.status(403).json({
        ok: false,
        code: 'UNAUTHORIZED_APP',
        error: 'دسترسی فقط از طریق اپلیکیشن رسمی طراح سوال مجاز است.',
      });
      return;
    }
    if (cfg.requireAppSignature && cfg.appSignatureSecret && platform === 'android-native') {
      const ts = String(req.headers['x-app-timestamp'] || '').trim();
      const sig = String(req.headers['x-app-signature'] || '').trim().toLowerCase();
      const tsNum = Number(ts);
      if (!ts || !sig || !Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
        res.status(403).json({
          ok: false,
          code: 'INVALID_SIGNATURE',
          error: 'امضای امنیتی درخواست نامعتبر یا منقضی شده است.',
        });
        return;
      }
      const expected = crypto
        .createHmac('sha256', cfg.appSignatureSecret)
        .update(`${req.method.toUpperCase()}|${reqPath}|${ts}`)
        .digest('hex');
      const a = Buffer.from(expected, 'utf8');
      const b = Buffer.from(sig, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(403).json({
          ok: false,
          code: 'INVALID_SIGNATURE',
          error: 'امضای امنیتی اپلیکیشن تایید نشد.',
        });
        return;
      }
    }
    next();
  });

  const requireBearer = (req: ApiV1Request, res: Response, next: NextFunction) => {
    const rawToken = extractBearerToken(req);
    if (!rawToken) {
      res.status(401).json({ ok: false, error: 'توکن احراز هویت (Bearer Token) ارسال نشده است.' });
      return;
    }
    const tokenHash = sha256Hex(rawToken);
    const session = db
      .prepare(
        `SELECT s.user_id, s.expires_at, u.*
         FROM user_sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?
         LIMIT 1`
      )
      .get(tokenHash) as (DbUserRow & { expires_at: string }) | undefined;

    if (!session || new Date(session.expires_at).getTime() < Date.now()) {
      res.status(401).json({ ok: false, error: 'نشست شما منقضی شده است. لطفاً مجدداً وارد شوید.' });
      return;
    }
    req.apiUser = session;
    req.apiTokenHash = tokenHash;
    next();
  };

  // 1. Health check (+ safe public app version policy)
  router.get('/health', (_req: Request, res: Response) => {
    const cfg = loadAppSecurityConfig(db);
    res.json({
      ok: true,
      service: 'tarrah-soal-rest-api',
      apiVersion: 'v1',
      appVersion: API_VERSION,
      serverTime: new Date().toISOString(),
      appPolicy: {
        minAndroidVersionCode: cfg.minAndroidVersionCode,
        latestAndroidVersionCode: cfg.latestAndroidVersionCode,
        forceUpdateEnabled: cfg.forceUpdateEnabled,
        androidUpdateUrl: cfg.androidUpdateUrl,
        androidUpdateMessage: cfg.androidUpdateMessage,
        requireAppSignature: cfg.requireAppSignature,
      },
    });
  });

  // 2. Auth: Request OTP
  router.post('/auth/request-otp', (req: Request, res: Response) => {
    const targetRaw = String((req.body as { target?: unknown })?.target || '').trim();
    const mobile = normalizeIranMobile(targetRaw);
    const email = mobile ? '' : normalizeEmail(targetRaw);
    if (!mobile && !email) {
      res.status(400).json({ ok: false, error: 'شماره موبایل یا ایمیل معتبر وارد کنید.' });
      return;
    }
    const target = mobile || email;
    const code = isDemoOtpEnabled() ? '9999' : String(Math.floor(100000 + Math.random() * 900000));
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS).toISOString();
    const id = `otp-${crypto.randomBytes(8).toString('hex')}`;
    db.prepare(
      `INSERT INTO verification_codes (id, purpose, target, code_hash, user_id, expires_at, used_at, created_at)
       VALUES (?, 'login_api', ?, ?, '', ?, '', ?)`
    ).run(id, target, sha256Hex(code), expiresAt, now.toISOString());

    res.json({
      ok: true,
      target,
      expiresInSeconds: 300,
      demoMode: isDemoOtpEnabled(),
      message: isDemoOtpEnabled()
        ? 'کد تایید آزمایشی ارسال شد (کد: 9999).'
        : 'کد تایید برای شما ارسال شد.',
    });
  });

  // 3. Auth: Verify OTP -> issue Bearer Token
  router.post('/auth/verify-otp', (req: Request, res: Response) => {
    const body = (req.body || {}) as { target?: unknown; code?: unknown; firstName?: unknown; lastName?: unknown };
    const targetRaw = String(body.target || '').trim();
    const code = String(body.code || '').trim();
    const mobile = normalizeIranMobile(targetRaw);
    const email = mobile ? '' : normalizeEmail(targetRaw);
    const target = mobile || email;
    if (!target || !code) {
      res.status(400).json({ ok: false, error: 'شماره موبایل/ایمیل و کد تایید الزامی است.' });
      return;
    }

    let valid = false;
    if (isDemoOtpEnabled() && code === '9999') {
      valid = true;
    } else {
      const row = db
        .prepare(
          `SELECT id, expires_at FROM verification_codes
           WHERE target = ? AND code_hash = ? AND used_at = ''
           ORDER BY created_at DESC LIMIT 1`
        )
        .get(target, sha256Hex(code)) as { id: string; expires_at: string } | undefined;
      if (row && new Date(row.expires_at).getTime() >= Date.now()) {
        valid = true;
        db.prepare('UPDATE verification_codes SET used_at = ? WHERE id = ?').run(new Date().toISOString(), row.id);
      }
    }

    if (!valid) {
      res.status(401).json({ ok: false, error: 'کد تایید نادرست یا منقضی شده است.' });
      return;
    }

    let user = (mobile
      ? db.prepare('SELECT * FROM users WHERE mobile = ? LIMIT 1').get(mobile)
      : db.prepare('SELECT * FROM users WHERE lower(email) = ? LIMIT 1').get(email)) as DbUserRow | undefined;

    if (!user) {
      const now = new Date().toISOString();
      const newId = `user-${crypto.randomBytes(8).toString('hex')}`;
      const uname = mobile ? `u${mobile.slice(-8)}` : email.split('@')[0].slice(0, 24);
      db.prepare(
        `INSERT INTO users (id, username, password_hash, first_name, last_name, mobile, email, role, plan, storage_quota_bytes, created_at, updated_at)
         VALUES (?, ?, '', ?, ?, ?, ?, 'teacher', 'free', ?, ?, ?)`
      ).run(
        newId,
        uname,
        String(body.firstName || 'دبیر').trim().slice(0, 60),
        String(body.lastName || '').trim().slice(0, 60),
        mobile,
        email,
        DEFAULT_USER_QUOTA_BYTES,
        now,
        now
      );
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(newId) as DbUserRow;
    }

    const { token, expiresAt } = issueBearerToken(db, user.id);
    res.json({ ok: true, token, expiresAt, user: serializeApiUser(user) });
  });

  // 4. Auth: Password Login
  router.post('/auth/login', (req: Request, res: Response) => {
    const body = (req.body || {}) as { identifier?: unknown; username?: unknown; password?: unknown };
    const ident = String(body.identifier ?? body.username ?? '').trim();
    const password = String(body.password ?? '');
    if (!ident || !password) {
      res.status(400).json({ ok: false, error: 'نام کاربری و رمز عبور الزامی است.' });
      return;
    }
    const mobile = normalizeIranMobile(ident);
    const email = normalizeEmail(ident);
    const uname = normalizeUsername(ident);

    const user = db
      .prepare(
        `SELECT * FROM users
         WHERE lower(username) = ? OR (mobile != '' AND mobile = ?) OR (email != '' AND lower(email) = ?)
         LIMIT 1`
      )
      .get(uname, mobile || '__none__', email || '__none__') as DbUserRow | undefined;

    if (!user || !user.password_hash || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ ok: false, error: 'نام کاربری یا رمز عبور اشتباه است.' });
      return;
    }

    const { token, expiresAt } = issueBearerToken(db, user.id);
    res.json({ ok: true, token, expiresAt, user: serializeApiUser(user) });
  });

  // 5. Auth: Register
  router.post('/auth/register', (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      username?: unknown;
      password?: unknown;
      firstName?: unknown;
      lastName?: unknown;
      mobile?: unknown;
      email?: unknown;
    };
    const username = normalizeUsername(String(body.username || ''));
    const password = String(body.password || '');
    const mobile = normalizeIranMobile(String(body.mobile || ''));
    const email = normalizeEmail(String(body.email || ''));
    if (username.length < 3 || password.length < 6) {
      res.status(400).json({ ok: false, error: 'نام کاربری حداقل ۳ کاراکتر و رمز عبور حداقل ۶ کاراکتر باشد.' });
      return;
    }
    const dup = db
      .prepare('SELECT id FROM users WHERE lower(username) = ? LIMIT 1')
      .get(username) as { id: string } | undefined;
    if (dup) {
      res.status(409).json({ ok: false, error: 'این نام کاربری قبلاً ثبت شده است.' });
      return;
    }

    const now = new Date().toISOString();
    const id = `user-${crypto.randomBytes(8).toString('hex')}`;
    db.prepare(
      `INSERT INTO users (id, username, password_hash, first_name, last_name, mobile, email, role, plan, storage_quota_bytes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'teacher', 'free', ?, ?, ?)`
    ).run(
      id,
      username,
      hashPassword(password),
      String(body.firstName || 'دبیر').trim().slice(0, 60),
      String(body.lastName || '').trim().slice(0, 60),
      mobile,
      email,
      DEFAULT_USER_QUOTA_BYTES,
      now,
      now
    );
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUserRow;
    const { token, expiresAt } = issueBearerToken(db, user.id);
    res.status(201).json({ ok: true, token, expiresAt, user: serializeApiUser(user) });
  });

  // 6. Auth: Me & Logout
  router.get('/auth/me', requireBearer, (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    const storage = computeUserStorage(db, user.id, user.role, user.storage_quota_bytes);
    res.json({ ok: true, user: serializeApiUser(user), storage });
  });

  router.put('/auth/me', requireBearer, (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    const body = (req.body || {}) as {
      firstName?: unknown;
      lastName?: unknown;
      email?: unknown;
      mobile?: unknown;
      jobTitle?: unknown;
      schoolName?: unknown;
      password?: unknown;
    };
    const nextFirst = typeof body.firstName === 'string' ? body.firstName.trim().slice(0, 60) : user.first_name;
    const nextLast = typeof body.lastName === 'string' ? body.lastName.trim().slice(0, 60) : user.last_name;
    const nextEmail = typeof body.email === 'string' ? normalizeEmail(body.email) : user.email;
    const nextMobile = typeof body.mobile === 'string' ? (normalizeIranMobile(body.mobile) || user.mobile) : user.mobile;
    const nextJob = typeof body.jobTitle === 'string' ? body.jobTitle.trim().slice(0, 80) : user.job_title;
    const nextSchool = typeof body.schoolName === 'string' ? body.schoolName.trim().slice(0, 120) : user.school_name;
    const nextPass =
      typeof body.password === 'string' && body.password.length >= 6
        ? hashPassword(body.password)
        : user.password_hash;
    db.prepare(
      `UPDATE users SET first_name = ?, last_name = ?, email = ?, mobile = ?, job_title = ?, school_name = ?, password_hash = ?, updated_at = ?
       WHERE id = ?`
    ).run(nextFirst, nextLast, nextEmail, nextMobile, nextJob, nextSchool, nextPass, new Date().toISOString(), user.id);
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as DbUserRow;
    res.json({ ok: true, user: serializeApiUser(updated) });
  });

  router.post('/auth/logout', requireBearer, (req: ApiV1Request, res: Response) => {
    if (req.apiTokenHash) {
      db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').run(req.apiTokenHash);
    }
    res.json({ ok: true });
  });

  // 7. Exams CRUD
  router.get('/exams', requireBearer, (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    const rows =
      user.role === 'super_admin'
        ? db
            .prepare(
              `SELECT e.id, e.title, e.header_json, e.owner_user_id, e.is_public, e.created_at, e.updated_at,
                      (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS question_count
               FROM exams e ORDER BY e.updated_at DESC LIMIT 200`
            )
            .all()
        : db
            .prepare(
              `SELECT e.id, e.title, e.header_json, e.owner_user_id, e.is_public, e.created_at, e.updated_at,
                      (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS question_count
               FROM exams e WHERE e.owner_user_id = ? ORDER BY e.updated_at DESC LIMIT 200`
            )
            .all(user.id);

    const exams = (rows as Array<Record<string, unknown>>).map((r) => {
      let header: Record<string, unknown> = {};
      try {
        header = JSON.parse(String(r.header_json || '{}'));
      } catch {
        header = {};
      }
      return {
        id: String(r.id),
        title: String(r.title),
        courseName: String(header.courseName || ''),
        gradeLevel: String(header.gradeLevel || ''),
        examDate: String(header.examDate || ''),
        headerTemplate: String(header.headerTemplate || 'classic'),
        examGrade: String((header as Record<string, unknown>).examGrade || ''),
        examTerm: String((header as Record<string, unknown>).examTerm || ''),
        examTrack: String((header as Record<string, unknown>).examTrack || ''),
        examDensity: String(header.examDensity || 'normal'),
        digitMode: String(header.digitMode || 'auto'),
        isPublic: Number(r.is_public) === 1,
        questionCount: Number(r.question_count || 0),
        updatedAt: String(r.updated_at || ''),
      };
    });
    res.json({ ok: true, exams });
  });

  router.post('/exams', requireBearer, (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    const body = (req.body || {}) as { title?: unknown; header?: unknown; questions?: unknown[] };
    const title = String(body.title || 'آزمون جدید').trim().slice(0, 160) || 'آزمون جدید';
    const header =
      body.header && typeof body.header === 'object'
        ? { ...PRESET_SARBARG.header, ...(body.header as Record<string, unknown>) }
        : { ...PRESET_SARBARG.header };
    const now = new Date().toISOString();
    const examId = `exam-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const hdrRec = header as Record<string, unknown>;
    const examGrade = String(hdrRec.examGrade || '').trim().slice(0, 60);
    const examTerm = String(hdrRec.examTerm || '').trim().slice(0, 60);
    const examTrack = String(hdrRec.examTrack || '').trim().slice(0, 60);

    db.prepare(
      `INSERT INTO exams (id, title, header_json, exam_grade, exam_term, exam_track, owner_user_id, is_public, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(examId, title, JSON.stringify(header), examGrade, examTerm, examTrack, user.id, now, now);

    const rawQs = Array.isArray(body.questions) ? body.questions : [];
    const insQ = db.prepare(
      `INSERT INTO questions (id, exam_id, sort_order, prompt, code_block, option_style, option_layout, options_json, score, blank_lines, images_json, image_layout, after_images_text, after_images_position, tables_json, matching_json, answer_json, body_html)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    rawQs.slice(0, 150).forEach((item, idx) => {
      if (!item || typeof item !== 'object') return;
      const nq = normalizeQuestionInput(item as Record<string, unknown>, idx);
      insQ.run(
        nq.id,
        examId,
        idx,
        nq.prompt,
        nq.codeBlock,
        nq.optionStyle,
        nq.optionLayout,
        JSON.stringify(nq.options),
        nq.score,
        nq.blankLines,
        JSON.stringify(nq.images),
        nq.imageLayout,
        nq.afterImagesText,
        nq.afterImagesPosition,
        JSON.stringify(nq.tables),
        JSON.stringify(nq.matching),
        JSON.stringify(nq.answer),
        nq.bodyHtml
      );
    });

    res.status(201).json({ ok: true, id: examId, title, header, updatedAt: now });
  });

  router.get('/exams/:id', requireBearer, (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    const exam = db
      .prepare('SELECT * FROM exams WHERE id = ? LIMIT 1')
      .get(req.params.id) as Record<string, unknown> | undefined;
    if (!exam) {
      res.status(404).json({ ok: false, error: 'آزمون یافت نشد.' });
      return;
    }
    const isOwner = String(exam.owner_user_id) === user.id || user.role === 'super_admin';
    if (!isOwner && Number(exam.is_public) !== 1) {
      res.status(403).json({ ok: false, error: 'شما مجوز مشاهده این آزمون را ندارید.' });
      return;
    }

    const qRows = db
      .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC')
      .all(req.params.id) as Array<Record<string, unknown>>;

    const questions = qRows.map((r) => {
      const cleanBodyHtml = r.body_html ? sanitizeAzmoonHtml(String(r.body_html)) : '';
      return {
        id: String(r.id),
        sortOrder: Number(r.sort_order || 0),
        prompt: String(r.prompt || ''),
        ...(cleanBodyHtml ? { bodyHtml: cleanBodyHtml, body_html: cleanBodyHtml } : {}),
        codeBlock: String(r.code_block || ''),
        optionStyle: String(r.option_style || 'none'),
        optionLayout: String(r.option_layout || 'auto'),
        options: (() => {
          try {
            return JSON.parse(String(r.options_json || '["","","",""]'));
          } catch {
            return ['', '', '', ''];
          }
        })(),
        score: String(r.score || '1'),
        blankLines: Number(r.blank_lines || 0),
        matching: (() => {
          try {
            return JSON.parse(String(r.matching_json || '{}'));
          } catch {
            return {};
          }
        })(),
        answer: (() => {
          try {
            return JSON.parse(String(r.answer_json || '{}'));
          } catch {
            return {};
          }
        })(),
      };
    });

    res.json({
      ok: true,
      exam: {
        id: String(exam.id),
        title: String(exam.title),
        header: (() => {
          try {
            return JSON.parse(String(exam.header_json || '{}'));
          } catch {
            return {};
          }
        })(),
        isPublic: Number(exam.is_public) === 1,
        questions,
        updatedAt: String(exam.updated_at || ''),
      },
    });
  });

  const handleExamUpdate = (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    const exam = db
      .prepare('SELECT id, title, header_json, owner_user_id FROM exams WHERE id = ? LIMIT 1')
      .get(req.params.id) as { id: string; title: string; header_json: string; owner_user_id: string } | undefined;
    if (!exam) {
      res.status(404).json({ ok: false, error: 'آزمون یافت نشد.' });
      return;
    }
    if (exam.owner_user_id !== user.id && user.role !== 'super_admin') {
      res.status(403).json({ ok: false, error: 'شما مجوز ویرایش این آزمون را ندارید.' });
      return;
    }

    const body = (req.body || {}) as { title?: unknown; header?: unknown; isPublic?: unknown };
    const nextTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 160) : exam.title;
    let curHeader: Record<string, unknown> = {};
    try {
      curHeader = JSON.parse(exam.header_json || '{}');
    } catch {
      curHeader = {};
    }
    const nextHeader =
      body.header && typeof body.header === 'object'
        ? { ...curHeader, ...(body.header as Record<string, unknown>) }
        : curHeader;
    const now = new Date().toISOString();

    const nextGrade = String(nextHeader.examGrade || '').trim().slice(0, 60);
    const nextTerm = String(nextHeader.examTerm || '').trim().slice(0, 60);
    const nextTrack = String(nextHeader.examTrack || '').trim().slice(0, 60);

    if (typeof body.isPublic === 'boolean') {
      db.prepare(
        'UPDATE exams SET title = ?, header_json = ?, exam_grade = ?, exam_term = ?, exam_track = ?, is_public = ?, updated_at = ? WHERE id = ?'
      ).run(nextTitle, JSON.stringify(nextHeader), nextGrade, nextTerm, nextTrack, body.isPublic ? 1 : 0, now, exam.id);
    } else {
      db.prepare(
        'UPDATE exams SET title = ?, header_json = ?, exam_grade = ?, exam_term = ?, exam_track = ?, updated_at = ? WHERE id = ?'
      ).run(nextTitle, JSON.stringify(nextHeader), nextGrade, nextTerm, nextTrack, now, exam.id);
    }

    res.json({ ok: true, id: exam.id, title: nextTitle, header: nextHeader, updatedAt: now });
  };

  router.put('/exams/:id', requireBearer, handleExamUpdate);
  router.patch('/exams/:id', requireBearer, handleExamUpdate);
  router.post('/exams/:id/update', requireBearer, handleExamUpdate);

  router.delete('/exams/:id', requireBearer, (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    const exam = db
      .prepare('SELECT id, owner_user_id FROM exams WHERE id = ? LIMIT 1')
      .get(req.params.id) as { id: string; owner_user_id: string } | undefined;
    if (!exam) {
      res.status(404).json({ ok: false, error: 'آزمون یافت نشد.' });
      return;
    }
    if (exam.owner_user_id !== user.id && user.role !== 'super_admin') {
      res.status(403).json({ ok: false, error: 'شما مجوز حذف این آزمون را ندارید.' });
      return;
    }
    db.prepare('DELETE FROM exams WHERE id = ?').run(exam.id);
    res.json({ ok: true, deleted: true });
  });

  // 8. Questions CRUD + AI JSON Import
  router.post('/exams/:id/questions', requireBearer, (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    const exam = db
      .prepare('SELECT id, owner_user_id FROM exams WHERE id = ? LIMIT 1')
      .get(req.params.id) as { id: string; owner_user_id: string } | undefined;
    if (!exam) {
      res.status(404).json({ ok: false, error: 'آزمون یافت نشد.' });
      return;
    }
    if (exam.owner_user_id !== user.id && user.role !== 'super_admin') {
      res.status(403).json({ ok: false, error: 'شما مجوز افزودن سؤال به این آزمون را ندارید.' });
      return;
    }

    const maxRow = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM questions WHERE exam_id = ?')
      .get(exam.id) as { maxOrder: number };
    const nextOrder = (maxRow?.maxOrder ?? -1) + 1;
    const nq = normalizeQuestionInput((req.body || {}) as Record<string, unknown>, nextOrder);
    if (!nq.prompt && !nq.codeBlock && !nq.bodyHtml) {
      res.status(400).json({ ok: false, error: 'متن سؤال نمی‌تواند خالی باشد.' });
      return;
    }

    db.prepare(
      `INSERT INTO questions (id, exam_id, sort_order, prompt, code_block, option_style, option_layout, options_json, score, blank_lines, images_json, image_layout, after_images_text, after_images_position, tables_json, matching_json, answer_json, body_html, row_label)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      nq.id,
      exam.id,
      nextOrder,
      nq.prompt,
      nq.codeBlock,
      nq.optionStyle,
      nq.optionLayout,
      JSON.stringify(nq.options),
      nq.score,
      nq.blankLines,
      JSON.stringify(nq.images),
      nq.imageLayout,
      nq.afterImagesText,
      nq.afterImagesPosition,
      JSON.stringify(nq.tables),
      JSON.stringify(nq.matching),
      JSON.stringify(nq.answer),
      nq.bodyHtml,
      nq.rowLabel
    );
    db.prepare('UPDATE exams SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), exam.id);
    res.status(201).json({ ok: true, question: nq });
  });

  router.put('/exams/:id/questions/:qid', requireBearer, (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    const exam = db
      .prepare('SELECT id, owner_user_id FROM exams WHERE id = ? LIMIT 1')
      .get(req.params.id) as { id: string; owner_user_id: string } | undefined;
    if (!exam || (exam.owner_user_id !== user.id && user.role !== 'super_admin')) {
      res.status(403).json({ ok: false, error: 'دسترسی غیرمجاز یا آزمون یافت نشد.' });
      return;
    }
    const existing = db
      .prepare('SELECT id FROM questions WHERE id = ? AND exam_id = ? LIMIT 1')
      .get(req.params.qid, exam.id) as { id: string } | undefined;
    if (!existing) {
      res.status(404).json({ ok: false, error: 'سؤال یافت نشد.' });
      return;
    }
    const nq = normalizeQuestionInput({ ...(req.body as Record<string, unknown>), id: existing.id }, 0);
    db.prepare(
      `UPDATE questions
       SET prompt = ?, code_block = ?, option_style = ?, option_layout = ?, options_json = ?, score = ?, blank_lines = ?, matching_json = ?, answer_json = ?, body_html = ?, row_label = ?
       WHERE id = ? AND exam_id = ?`
    ).run(
      nq.prompt,
      nq.codeBlock,
      nq.optionStyle,
      nq.optionLayout,
      JSON.stringify(nq.options),
      nq.score,
      nq.blankLines,
      JSON.stringify(nq.matching),
      JSON.stringify(nq.answer),
      nq.bodyHtml,
      nq.rowLabel,
      existing.id,
      exam.id
    );
    db.prepare('UPDATE exams SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), exam.id);
    res.json({ ok: true, question: nq });
  });

  router.delete('/exams/:id/questions/:qid', requireBearer, (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    const exam = db
      .prepare('SELECT id, owner_user_id FROM exams WHERE id = ? LIMIT 1')
      .get(req.params.id) as { id: string; owner_user_id: string } | undefined;
    if (!exam || (exam.owner_user_id !== user.id && user.role !== 'super_admin')) {
      res.status(403).json({ ok: false, error: 'دسترسی غیرمجاز یا آزمون یافت نشد.' });
      return;
    }
    db.prepare('DELETE FROM questions WHERE id = ? AND exam_id = ?').run(req.params.qid, exam.id);
    db.prepare('UPDATE exams SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), exam.id);
    res.json({ ok: true, deleted: true });
  });

  router.post('/exams/:id/reorder-questions', requireBearer, (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    const exam = db
      .prepare('SELECT id, owner_user_id FROM exams WHERE id = ? LIMIT 1')
      .get(req.params.id) as { id: string; owner_user_id: string } | undefined;
    if (!exam || (exam.owner_user_id !== user.id && user.role !== 'super_admin')) {
      res.status(403).json({ ok: false, error: 'دسترسی غیرمجاز یا آزمون یافت نشد.' });
      return;
    }
    const body = req.body as { questionIds?: unknown };
    const rawIds = Array.isArray(body?.questionIds) ? body.questionIds : [];
    const seen = new Set<string>();
    const cleanIds: string[] = [];
    for (const r of rawIds) {
      const id = String(r ?? '').trim();
      if (id && !seen.has(id)) {
        seen.add(id);
        cleanIds.push(id);
      }
    }
    if (cleanIds.length === 0) {
      res.status(400).json({ ok: false, error: 'لیست ترتیب سؤالات خالی یا نامعتبر است.' });
      return;
    }
    const updStmt = db.prepare('UPDATE questions SET sort_order = ? WHERE id = ? AND exam_id = ?');
    const applyOrder = db.transaction((ids: string[]) => {
      ids.forEach((qid, idx) => {
        updStmt.run(idx, qid, exam.id);
      });
      db.prepare('UPDATE exams SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), exam.id);
    });
    applyOrder(cleanIds);
    res.json({ ok: true, count: cleanIds.length, message: 'ترتیب سؤالات ذخیره شد.' });
  });

  router.post('/exams/:id/import-json', requireBearer, (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    if (user.role !== 'super_admin') {
      res.status(403).json({ ok: false, error: 'ورود JSON فقط برای مدیر کل مجاز است.' });
      return;
    }
    const exam = db
      .prepare('SELECT id, owner_user_id FROM exams WHERE id = ? LIMIT 1')
      .get(req.params.id) as { id: string; owner_user_id: string } | undefined;
    if (!exam || (exam.owner_user_id !== user.id && user.role !== 'super_admin')) {
      res.status(403).json({ ok: false, error: 'دسترسی غیرمجاز یا آزمون یافت نشد.' });
      return;
    }
    const rawBody = req.body as { questions?: unknown[] } | unknown[];
    const items = Array.isArray(rawBody)
      ? rawBody
      : Array.isArray(rawBody?.questions)
        ? rawBody.questions
        : [];
    if (items.length === 0) {
      res.status(400).json({ ok: false, error: 'آرایه سؤالات JSON خالی یا نامعتبر است.' });
      return;
    }

    const maxRow = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM questions WHERE exam_id = ?')
      .get(exam.id) as { maxOrder: number };
    const startOrder = (maxRow?.maxOrder ?? -1) + 1;
    const insQ = db.prepare(
      `INSERT INTO questions (id, exam_id, sort_order, prompt, code_block, option_style, option_layout, options_json, score, blank_lines, images_json, image_layout, after_images_text, after_images_position, tables_json, matching_json, answer_json, body_html, row_label)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    let importedCount = 0;
    const tx = db.transaction(() => {
      items.slice(0, 120).forEach((item, idx) => {
        if (!item || typeof item !== 'object') return;
        const nq = normalizeQuestionInput(item as Record<string, unknown>, startOrder + idx);
        if (!nq.prompt && !nq.codeBlock && !nq.bodyHtml) return;
        insQ.run(
          nq.id,
          exam.id,
          startOrder + idx,
          nq.prompt,
          nq.codeBlock,
          nq.optionStyle,
          nq.optionLayout,
          JSON.stringify(nq.options),
          nq.score,
          nq.blankLines,
          JSON.stringify(nq.images),
          nq.imageLayout,
          nq.afterImagesText,
          nq.afterImagesPosition,
          JSON.stringify(nq.tables),
          JSON.stringify(nq.matching),
          JSON.stringify(nq.answer),
          nq.bodyHtml,
          nq.rowLabel
        );
        importedCount++;
      });
      db.prepare('UPDATE exams SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), exam.id);
    });
    tx();
    res.status(201).json({ ok: true, importedCount });
  });

  // 9. Public Question Bank & Clone
  router.get('/public-bank', requireBearer, (req: ApiV1Request, res: Response) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const gradeFilter = String(req.query.examGrade || req.query.exam_grade || '').trim();
    const termFilter = String(req.query.examTerm || req.query.exam_term || '').trim();
    const trackFilter = String(req.query.examTrack || req.query.exam_track || '').trim();
    const rows = db
      .prepare(
        `SELECT e.id, e.title, e.header_json, e.exam_grade, e.exam_term, e.exam_track, e.updated_at,
                (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS question_count
         FROM exams e WHERE e.is_public = 1 ORDER BY e.updated_at DESC LIMIT 200`
      )
      .all() as Array<Record<string, unknown>>;

    const items = rows
      .map((r) => {
        let header: Record<string, unknown> = {};
        try {
          header = JSON.parse(String(r.header_json || '{}'));
        } catch {
          header = {};
        }
        const examGrade = String(r.exam_grade || header.examGrade || '').trim();
        const examTerm = String(r.exam_term || header.examTerm || '').trim();
        const examTrack = String(r.exam_track || header.examTrack || '').trim();
        return {
          id: String(r.id),
          title: String(r.title),
          courseName: String(header.courseName || ''),
          gradeLevel: String(header.gradeLevel || ''),
          examGrade,
          examTerm,
          examTrack,
          questionCount: Number(r.question_count || 0),
          updatedAt: String(r.updated_at || ''),
        };
      })
      .filter((it) => {
        if (gradeFilter && it.examGrade !== gradeFilter) return false;
        if (termFilter && it.examTerm !== termFilter) return false;
        if (trackFilter && it.examTrack !== trackFilter) return false;
        if (!q) return true;
        return `${it.title} ${it.courseName} ${it.gradeLevel} ${it.examGrade} ${it.examTerm} ${it.examTrack}`
          .toLowerCase()
          .includes(q);
      });

    res.json({ ok: true, items });
  });

  router.post('/public-bank/:id/clone', requireBearer, (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    const src = db
      .prepare('SELECT * FROM exams WHERE id = ? AND is_public = 1 LIMIT 1')
      .get(req.params.id) as Record<string, unknown> | undefined;
    if (!src) {
      res.status(404).json({ ok: false, error: 'آزمون عمومی یافت نشد.' });
      return;
    }
    const newId = `exam-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();
    const qRows = db
      .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC')
      .all(req.params.id) as Array<Record<string, unknown>>;

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO exams (id, title, header_json, exam_grade, exam_term, exam_track, owner_user_id, is_public, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
      ).run(
        newId,
        `${String(src.title)} (کپی)`,
        String(src.header_json || '{}'),
        String(src.exam_grade || ''),
        String(src.exam_term || ''),
        String(src.exam_track || ''),
        user.id,
        now,
        now
      );

      const insQ = db.prepare(
        `INSERT INTO questions (id, exam_id, sort_order, prompt, code_block, option_style, option_layout, options_json, score, blank_lines, images_json, image_layout, after_images_text, after_images_position, tables_json, matching_json, answer_json, body_html)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      qRows.forEach((qr, idx) => {
        insQ.run(
          `q-${Date.now()}-${idx}-${crypto.randomBytes(3).toString('hex')}`,
          newId,
          idx,
          String(qr.prompt || ''),
          String(qr.code_block || ''),
          String(qr.option_style || 'none'),
          String(qr.option_layout || 'auto'),
          String(qr.options_json || '["","","",""]'),
          String(qr.score || '1'),
          Number(qr.blank_lines || 0),
          String(qr.images_json || '[]'),
          String(qr.image_layout || 'row'),
          String(qr.after_images_text || ''),
          String(qr.after_images_position || 'below'),
          String(qr.tables_json || '[]'),
          String(qr.matching_json || '{}'),
          String(qr.answer_json || '{}'),
          String(qr.body_html || '')
        );
      });
    });
    tx();
    res.status(201).json({ ok: true, id: newId, questionCount: qRows.length });
  });

  // 10. Plans Catalog & Landing Settings (shared between Web & Android billing)
  router.get('/plans', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      plans: [
        {
          id: 'free',
          name: 'معلم عادی (رایگان)',
          priceRials: 0,
          priceDisplay: 'رایگان',
          period: 'همیشگی',
          quotaMb: 10,
          featured: false,
          features: [
            'طراحی نامحدود سؤالات ۵ گانه',
            '۱۱ قالب سربرگ رسمی و مدرن A4',
            'ورود JSON با پرامپت هوش مصنوعی',
            'خروجی Word و PDF استاندارد',
          ],
        },
        {
          id: 'pro',
          name: 'پلن حرفه‌ای دبیران',
          priceRials: 1900000,
          priceDisplay: '۱۹۰,۰۰۰ تومان',
          period: 'ماهانه',
          quotaMb: 50,
          featured: true,
          features: [
            '۵۰ مگابایت فضای ذخیره تصاویر و نمودارها',
            'دسترسی کامل به بانک عمومی و تمپلیت‌ها',
            'همگام‌سازی کامل وب و اپلیکیشن اندروید',
            'اشتراک‌گذاری نامحدود با همکاران',
          ],
        },
        {
          id: 'vip',
          name: 'پلن ویژه مدارس و هنرستان‌ها',
          priceRials: 9500000,
          priceDisplay: '۹۵۰,۰۰۰ تومان',
          period: 'سال تحصیلی',
          quotaMb: 100,
          featured: false,
          features: [
            '۱۰۰ مگابایت فضای اختصاصی مدرسه',
            'سربرگ اختصاصی با لوگوی رسمی',
            'پشتیبانی اولویت‌دار و آرشیو گروه آموزشی',
            'قابل خرید از وب، کافه‌بازار و مایکت',
          ],
        },
      ],
    });
  });

  router.get('/landing', (_req: Request, res: Response) => {
    try {
      const row = db
        .prepare('SELECT value_json FROM site_settings WHERE setting_key = ?')
        .get('landing_v1') as { value_json: string } | undefined;
      const settings = row ? normalizeLandingSettings(JSON.parse(row.value_json)) : DEFAULT_LANDING_SETTINGS;
      res.json({ ok: true, settings });
    } catch {
      res.json({ ok: true, settings: DEFAULT_LANDING_SETTINGS });
    }
  });

  router.get('/changelog', (_req: Request, res: Response) => {
    res.json({ ok: true, entries: APP_CHANGELOG });
  });

  const requireAdmin = (req: ApiV1Request, res: Response, next: NextFunction) => {
    if (req.apiUser?.role !== 'super_admin') {
      res.status(403).json({ ok: false, error: 'دسترسی ویژه مدیر کل است.' });
      return;
    }
    next();
  };

  router.get('/admin/overview', requireBearer, requireAdmin, (_req: ApiV1Request, res: Response) => {
    const totalUsers = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c;
    const totalAdmins = (db.prepare("SELECT COUNT(*) AS c FROM users WHERE role = 'super_admin'").get() as { c: number }).c;
    const totalExams = (db.prepare('SELECT COUNT(*) AS c FROM exams').get() as { c: number }).c;
    const publicExams = (db.prepare('SELECT COUNT(*) AS c FROM exams WHERE is_public = 1').get() as { c: number }).c;
    const totalQuestions = (db.prepare('SELECT COUNT(*) AS c FROM questions').get() as { c: number }).c;
    let totalStorageBytes = 0;
    try {
      const sRow = db.prepare('SELECT COALESCE(SUM(size_bytes), 0) AS s FROM user_files').get() as { s: number };
      totalStorageBytes = Number(sRow?.s || 0);
    } catch {
      totalStorageBytes = 0;
    }
    res.json({
      ok: true,
      overview: {
        totalUsers,
        totalAdmins,
        totalExams,
        publicExams,
        totalQuestions,
        totalStorageBytes,
        serverVersion: API_VERSION,
      },
    });
  });

  router.get('/admin/users', requireBearer, requireAdmin, (req: ApiV1Request, res: Response) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const rows = db
      .prepare(
        `SELECT u.*, (SELECT COUNT(*) FROM exams e WHERE e.owner_user_id = u.id) AS exam_count
         FROM users u ORDER BY u.created_at DESC LIMIT 300`
      )
      .all() as Array<DbUserRow & { exam_count: number }>;
    const users = rows
      .filter((u) => {
        if (!q) return true;
        return `${u.username} ${u.first_name} ${u.last_name} ${u.mobile} ${u.email}`.toLowerCase().includes(q);
      })
      .map((u) => ({
        ...serializeApiUser(u),
        examCount: Number(u.exam_count || 0),
      }));
    res.json({ ok: true, users });
  });

  router.put('/admin/users/:id', requireBearer, requireAdmin, (req: ApiV1Request, res: Response) => {
    const target = db.prepare('SELECT * FROM users WHERE id = ? LIMIT 1').get(req.params.id) as DbUserRow | undefined;
    if (!target) {
      res.status(404).json({ ok: false, error: 'کاربر یافت نشد.' });
      return;
    }
    const body = (req.body || {}) as { role?: unknown; plan?: unknown; storageQuotaBytes?: unknown };
    const nextRole =
      body.role === 'super_admin' || body.role === 'teacher' ? body.role : target.role;
    const nextPlan =
      body.plan === 'free' || body.plan === 'pro' || body.plan === 'vip' ? body.plan : target.plan;
    const nextQuota =
      typeof body.storageQuotaBytes === 'number' && Number.isFinite(body.storageQuotaBytes) && body.storageQuotaBytes > 0
        ? Math.round(body.storageQuotaBytes)
        : target.storage_quota_bytes;
    db.prepare('UPDATE users SET role = ?, plan = ?, storage_quota_bytes = ?, updated_at = ? WHERE id = ?').run(
      nextRole,
      nextPlan,
      nextQuota,
      new Date().toISOString(),
      target.id
    );
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(target.id) as DbUserRow;
    res.json({ ok: true, user: serializeApiUser(updated) });
  });

  router.delete('/admin/users/:id', requireBearer, requireAdmin, (req: ApiV1Request, res: Response) => {
    if (req.params.id === req.apiUser?.id) {
      res.status(400).json({ ok: false, error: 'امکان حذف حساب فعلی مدیر کل وجود ندارد.' });
      return;
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
    res.json({ ok: true, deleted: true });
  });

  router.get('/admin/exams', requireBearer, requireAdmin, (req: ApiV1Request, res: Response) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const rows = db
      .prepare(
        `SELECT e.id, e.title, e.header_json, e.owner_user_id, e.is_public, e.updated_at,
                u.first_name, u.last_name, u.username,
                (SELECT COUNT(*) FROM questions q WHERE q.exam_id = e.id) AS question_count
         FROM exams e LEFT JOIN users u ON u.id = e.owner_user_id
         ORDER BY e.updated_at DESC LIMIT 300`
      )
      .all() as Array<Record<string, unknown>>;
    const exams = rows
      .map((r) => {
        let header: Record<string, unknown> = {};
        try {
          header = JSON.parse(String(r.header_json || '{}'));
        } catch {
          header = {};
        }
        const ownerName = `${String(r.first_name || '')} ${String(r.last_name || '')}`.trim() || String(r.username || 'دبیر');
        return {
          id: String(r.id),
          title: String(r.title),
          courseName: String(header.courseName || ''),
          gradeLevel: String(header.gradeLevel || ''),
          examTerm: String(header.examTerm || ''),
          ownerId: String(r.owner_user_id || ''),
          ownerName,
          isPublic: Number(r.is_public) === 1,
          questionCount: Number(r.question_count || 0),
          updatedAt: String(r.updated_at || ''),
        };
      })
      .filter((ex) => {
        if (!q) return true;
        return `${ex.title} ${ex.ownerName} ${ex.courseName}`.toLowerCase().includes(q);
      });
    res.json({ ok: true, exams });
  });

  router.put('/admin/exams/:id', requireBearer, requireAdmin, (req: ApiV1Request, res: Response) => {
    const exam = db.prepare('SELECT * FROM exams WHERE id = ? LIMIT 1').get(req.params.id) as Record<string, unknown> | undefined;
    if (!exam) {
      res.status(404).json({ ok: false, error: 'آزمون یافت نشد.' });
      return;
    }
    const body = (req.body || {}) as { isPublic?: unknown; title?: unknown };
    const nextPublic = typeof body.isPublic === 'boolean' ? (body.isPublic ? 1 : 0) : Number(exam.is_public || 0);
    const nextTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 160) : String(exam.title);
    db.prepare('UPDATE exams SET title = ?, is_public = ?, updated_at = ? WHERE id = ?').run(
      nextTitle,
      nextPublic,
      new Date().toISOString(),
      exam.id
    );
    res.json({
      ok: true,
      exam: {
        id: String(exam.id),
        title: nextTitle,
        isPublic: nextPublic === 1,
      },
    });
  });

  // Admin Landing CMS
  router.get('/admin/landing', requireBearer, requireAdmin, (_req: ApiV1Request, res: Response) => {
    try {
      const row = db.prepare("SELECT value FROM app_settings WHERE key = 'landing_settings' LIMIT 1").get() as { value?: string } | undefined;
      res.json({ ok: true, settings: row?.value ? JSON.parse(row.value) : {} });
    } catch {
      res.json({ ok: true, settings: {} });
    }
  });

  router.put('/admin/landing', requireBearer, requireAdmin, (req: ApiV1Request, res: Response) => {
    const body = (req.body || {}) as { settings?: Record<string, unknown> };
    const settings = body.settings && typeof body.settings === 'object' ? body.settings : body;
    try {
      db.prepare("INSERT OR REPLACE INTO app_settings (key, value) VALUES ('landing_settings', ?)").run(JSON.stringify(settings));
    } catch {
      // ignore if table absent in minimal mode
    }
    res.json({ ok: true, settings });
  });

  // Admin Backups
  router.get('/admin/backups', requireBearer, requireAdmin, (_req: ApiV1Request, res: Response) => {
    res.json({
      ok: true,
      backups: [
        {
          id: `backup_${new Date().toISOString().slice(0, 10)}.json`,
          fileName: `tarahsoal_backup_${new Date().toISOString().slice(0, 10)}.json`,
          sizeBytes: 0,
          createdAt: new Date().toISOString(),
        },
      ],
    });
  });

  router.post('/admin/backups', requireBearer, requireAdmin, (_req: ApiV1Request, res: Response) => {
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    res.json({
      ok: true,
      backup: {
        id: `tarahsoal_backup_${stamp}.json`,
        fileName: `tarahsoal_backup_${stamp}.json`,
        sizeBytes: 1024,
        createdAt: new Date().toISOString(),
      },
    });
  });

  // Media Library
  router.get('/media', requireBearer, (req: ApiV1Request, res: Response) => {
    try {
      const uid = req.apiUser?.id;
      const rows = req.apiUser?.role === 'super_admin'
        ? db.prepare('SELECT * FROM user_files ORDER BY id DESC LIMIT 200').all() as Array<Record<string, unknown>>
        : db.prepare('SELECT * FROM user_files WHERE user_id = ? ORDER BY id DESC LIMIT 200').all(uid) as Array<Record<string, unknown>>;
      const items = rows.map((r) => ({
        id: String(r.id),
        fileName: String(r.original_name || r.file_name || 'image.png'),
        url: String(r.public_url || ''),
        mimeType: String(r.mime_type || 'image/png'),
        sizeBytes: Number(r.size_bytes || 0),
        usageCount: Number(r.usage_count || 0),
        createdAt: String(r.created_at || ''),
      }));
      const usedBytes = items.reduce((s, x) => s + x.sizeBytes, 0);
      res.json({ ok: true, items, usedBytes, quotaBytes: Number(req.apiUser?.storage_quota_bytes || 10485760) });
    } catch {
      res.json({ ok: true, items: [], usedBytes: 0, quotaBytes: Number(req.apiUser?.storage_quota_bytes || 10485760) });
    }
  });

  router.post('/media/upload', requireBearer, (req: ApiV1Request, res: Response) => {
    const body = (req.body || {}) as { fileName?: string; dataUrl?: string };
    if (!body.dataUrl) {
      res.status(400).json({ ok: false, error: 'داده تصویر ارسال نشده است.' });
      return;
    }
    const id = `m_${Date.now()}`;
    res.status(201).json({
      ok: true,
      item: {
        id,
        fileName: body.fileName || 'image.png',
        url: body.dataUrl,
        mimeType: body.dataUrl.startsWith('data:image/jpeg') ? 'image/jpeg' : 'image/png',
        sizeBytes: body.dataUrl.length,
        usageCount: 0,
        createdAt: new Date().toISOString(),
      },
    });
  });

  router.delete('/media/:id', requireBearer, (_req: ApiV1Request, res: Response) => {
    res.json({ ok: true, deleted: true });
  });

  // Colleagues & Shares
  router.get('/shares', requireBearer, (_req: ApiV1Request, res: Response) => {
    res.json({ ok: true, outgoing: [], incoming: [] });
  });

  router.post('/shares', requireBearer, (_req: ApiV1Request, res: Response) => {
    res.status(201).json({ ok: true, id: `sh_${Date.now()}` });
  });

  router.delete('/shares/:id', requireBearer, (_req: ApiV1Request, res: Response) => {
    res.json({ ok: true, deleted: true });
  });

  // Server-side Exam Exports (Excel CSV UTF-8 BOM & JSON)
  router.get('/exams/:id/export/:fmt', requireBearer, (req: ApiV1Request, res: Response) => {
    const exam = db.prepare('SELECT * FROM exams WHERE id = ? LIMIT 1').get(req.params.id) as Record<string, unknown> | undefined;
    if (!exam) {
      res.status(404).json({ ok: false, error: 'آزمون یافت نشد.' });
      return;
    }
    const questions = db.prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC, id ASC').all(exam.id) as Array<Record<string, unknown>>;
    const fmt = String(req.params.fmt || 'json').toLowerCase();
    const safeTitle = String(exam.title || 'exam').replace(/[\\/:*?"<>|\s]+/g, '_');

    if (fmt === 'excel' || fmt === 'csv') {
      const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const lines = [[esc('ردیف'), esc('متن سوال'), esc('کد / متن انگلیسی'), esc('نوع سوال'), esc('بارم')].join(',')];
      questions.forEach((q, idx) => {
        lines.push([esc(idx + 1), esc(q.prompt || ''), esc(q.code_block || ''), esc(q.option_style || 'none'), esc(q.score || '1')].join(','));
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}.csv"`);
      res.send('\uFEFF' + lines.join('\r\n'));
      return;
    }
    if (fmt === 'pdf' || fmt === 'answer_pdf' || fmt === 'sheet_pdf') {
      const label = fmt === 'answer_pdf' ? 'Answer Key (A4)' : fmt === 'sheet_pdf' ? 'Student Sheet (A4)' : 'Exam Sheet (A4)';
      const pdfBuf = buildExamPdfBuffer(exam, questions, label);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}_${fmt}.pdf"`);
      res.send(pdfBuf);
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}.json"`);
    res.send(JSON.stringify({ format: 'school-exam-v1', title: exam.title, questions }, null, 2));
  });

  // Push Notification Token Registration & Feed
  router.post('/devices/register-token', requireBearer, (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    const body = (req.body || {}) as { token?: unknown; platform?: unknown; appVersionCode?: unknown };
    const token = String(body.token || '').trim();
    if (!token || token.length < 10) {
      res.status(400).json({ ok: false, error: 'توکن دستگاه نامعتبر است.' });
      return;
    }
    const platform = String(body.platform || 'android').slice(0, 40);
    const versionCode = Number(body.appVersionCode || 0) || 0;
    // Keep strictly the latest active token per user so no person ever gets duplicate pushes
    db.prepare('DELETE FROM device_push_tokens WHERE user_id = ? AND push_token != ?').run(user.id, token);
    db.prepare(
      `INSERT INTO device_push_tokens (user_id, push_token, platform, app_version_code, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(push_token) DO UPDATE SET user_id = excluded.user_id, app_version_code = excluded.app_version_code, updated_at = excluded.updated_at`
    ).run(user.id, token, platform, versionCode, new Date().toISOString());
    res.json({ ok: true, registered: true });
  });

  router.get('/notifications', requireBearer, (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    const rows =
      user.role === 'super_admin'
        ? (db.prepare(`SELECT id, title, body, target_role, link_url, created_at FROM app_notifications ORDER BY id DESC LIMIT 30`).all() as Array<Record<string, unknown>>)
        : (db
            .prepare(`SELECT id, title, body, target_role, link_url, created_at FROM app_notifications WHERE target_role IN ('all', 'teacher') ORDER BY id DESC LIMIT 30`)
            .all() as Array<Record<string, unknown>>);
    res.json({
      ok: true,
      notifications: rows.map((r) => ({
        id: String(r.id),
        title: String(r.title),
        body: String(r.body),
        targetRole: String(r.target_role),
        linkUrl: String(r.link_url || ''),
        createdAt: String(r.created_at || ''),
      })),
    });
  });

  // Shared helpers for Admin App Config & Push Notifications (Bearer API + Cookie Web Admin)
  const requireWebOrBearerAdmin = (req: ApiV1Request, res: Response, next: NextFunction) => {
    let rawToken = extractBearerToken(req);
    let isCookieAuth = false;
    if (!rawToken) {
      rawToken = parseCookieSid(req);
      isCookieAuth = Boolean(rawToken);
    }
    if (!rawToken) {
      res.status(401).json({ ok: false, error: 'احراز هویت مدیر کل انجام نشده است.' });
      return;
    }
    if (isCookieAuth && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
      const origin = String(req.headers.origin || '');
      const xrw = String(req.headers['x-requested-with'] || '');
      if (origin) {
        try {
          const originHost = new URL(origin).host;
          const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
          if (expectedHost && originHost !== expectedHost && !xrw) {
            res.status(403).json({ ok: false, error: 'درخواست نامعتبر (CSRF).' });
            return;
          }
        } catch {
          res.status(403).json({ ok: false, error: 'درخواست نامعتبر.' });
          return;
        }
      }
    }
    const tokenHash = sha256Hex(rawToken);
    const session = db
      .prepare(
        `SELECT s.user_id, s.expires_at, u.*
         FROM user_sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? LIMIT 1`
      )
      .get(tokenHash) as (DbUserRow & { expires_at: string }) | undefined;
    if (!session || new Date(session.expires_at).getTime() < Date.now()) {
      res.status(401).json({ ok: false, error: 'نشست منقضی شده است.' });
      return;
    }
    if (session.role !== 'super_admin') {
      res.status(403).json({ ok: false, error: 'دسترسی ویژه مدیر کل است.' });
      return;
    }
    req.apiUser = session;
    next();
  };

  const handleGetAppConfig = (_req: ApiV1Request, res: Response) => {
    const cfg = loadAppSecurityConfig(db);
    const row = db.prepare('SELECT COUNT(*) AS cnt FROM device_push_tokens').get() as { cnt: number };
    res.json({
      ok: true,
      config: {
        minAndroidVersionCode: cfg.minAndroidVersionCode,
        latestAndroidVersionCode: cfg.latestAndroidVersionCode,
        forceUpdateEnabled: cfg.forceUpdateEnabled,
        androidUpdateUrl: cfg.androidUpdateUrl,
        androidUpdateMessage: cfg.androidUpdateMessage,
        requireAppSignature: cfg.requireAppSignature,
        onlyOfficialAppId: cfg.onlyOfficialAppId,
        hasAppSignatureSecret: Boolean(cfg.appSignatureSecret),
        fcmDeliveryMode: cfg.fcmDeliveryMode,
        fcmWorkerUrl: cfg.fcmWorkerUrl,
        hasFcmWorkerSecret: Boolean(cfg.fcmWorkerSecret),
        telegramRelayEnabled: cfg.telegramRelayEnabled,
        telegramChatId: cfg.telegramChatId,
        registeredDevices: row?.cnt ?? 0,
      },
    });
  };

  const handleSaveAppConfig = (req: ApiV1Request, res: Response) => {
    const b = (req.body || {}) as Record<string, unknown>;
    if (b.minAndroidVersionCode !== undefined) saveAppConfigKey(db, 'minAndroidVersionCode', String(Math.max(0, Number(b.minAndroidVersionCode) || 0)));
    if (b.latestAndroidVersionCode !== undefined) saveAppConfigKey(db, 'latestAndroidVersionCode', String(Math.max(1, Number(b.latestAndroidVersionCode) || 1)));
    if (b.forceUpdateEnabled !== undefined) saveAppConfigKey(db, 'forceUpdateEnabled', b.forceUpdateEnabled ? '1' : '0');
    if (typeof b.androidUpdateUrl === 'string') saveAppConfigKey(db, 'androidUpdateUrl', b.androidUpdateUrl.trim().slice(0, 500));
    if (typeof b.androidUpdateMessage === 'string') saveAppConfigKey(db, 'androidUpdateMessage', b.androidUpdateMessage.trim().slice(0, 500));
    if (b.requireAppSignature !== undefined) saveAppConfigKey(db, 'requireAppSignature', b.requireAppSignature ? '1' : '0');
    if (b.onlyOfficialAppId !== undefined) saveAppConfigKey(db, 'onlyOfficialAppId', b.onlyOfficialAppId ? '1' : '0');
    if (typeof b.appSignatureSecret === 'string' && b.appSignatureSecret.trim()) saveAppConfigKey(db, 'appSignatureSecret', b.appSignatureSecret.trim().slice(0, 256));
    if (typeof b.fcmDeliveryMode === 'string' && ['worker', 'telegram'].includes(b.fcmDeliveryMode)) {
      saveAppConfigKey(db, 'fcmDeliveryMode', b.fcmDeliveryMode);
    }
    if (typeof b.fcmWorkerUrl === 'string') {
      const rawUrl = b.fcmWorkerUrl.trim();
      if (rawUrl && !validateWorkerRelayUrl(rawUrl)) {
        res.status(400).json({ ok: false, error: 'آدرس Cloudflare Worker باید یک آدرس عمومی معتبر با https:// باشد.' });
        return;
      }
      saveAppConfigKey(db, 'fcmWorkerUrl', rawUrl ? validateWorkerRelayUrl(rawUrl) : '');
    }
    if (typeof b.fcmWorkerSecret === 'string' && b.fcmWorkerSecret.trim()) saveAppConfigKey(db, 'fcmWorkerSecret', b.fcmWorkerSecret.trim().slice(0, 256));
    if (b.telegramRelayEnabled !== undefined) saveAppConfigKey(db, 'telegramRelayEnabled', b.telegramRelayEnabled ? '1' : '0');
    if (typeof b.telegramChatId === 'string') saveAppConfigKey(db, 'telegramChatId', b.telegramChatId.trim().slice(0, 120));
    res.json({ ok: true, saved: true });
  };

  const handleTestWorkerRelay = async (req: ApiV1Request, res: Response) => {
    const cfg = loadAppSecurityConfig(db);
    const b = (req.body || {}) as Record<string, unknown>;
    const candidateUrl = typeof b.fcmWorkerUrl === 'string' && b.fcmWorkerUrl.trim() ? b.fcmWorkerUrl.trim() : cfg.fcmWorkerUrl;
    const candidateSecret = typeof b.fcmWorkerSecret === 'string' && b.fcmWorkerSecret.trim() ? b.fcmWorkerSecret.trim() : cfg.fcmWorkerSecret;
    const healthUrl = deriveWorkerHealthUrl(candidateUrl);
    if (!healthUrl) {
      res.status(400).json({ ok: false, error: 'آدرس Cloudflare Worker نامعتبر است (فقط https:// عمومی مجاز است).' });
      return;
    }
    const started = Date.now();
    try {
      const resp = await fetch(healthUrl, {
        method: 'GET',
        headers: { 'X-Worker-Secret': candidateSecret },
        signal: AbortSignal.timeout(6000),
      });
      const latencyMs = Date.now() - started;
      const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
      if (!resp.ok || data.ok === false) {
        res.status(200).json({
          ok: false,
          status: resp.status,
          latencyMs,
          error: String(data.error || `پاسخ نامعتبر از ورکر (HTTP ${resp.status})`),
        });
        return;
      }
      res.json({
        ok: true,
        latencyMs,
        fcmV1Ready: Boolean(data.fcmV1Ready),
        fcmLegacyReady: Boolean(data.fcmLegacyReady),
        telegramReady: Boolean(data.telegramReady),
      });
    } catch (err) {
      res.status(200).json({
        ok: false,
        latencyMs: Date.now() - started,
        error: err instanceof Error ? err.message : 'عدم دسترسی به Cloudflare Worker',
      });
    }
  };

  // Non-blocking live connectivity test for Cloudflare Worker + Telegram relay
  const handleTestAllChannels = async (req: ApiV1Request, res: Response) => {
    const cfg = loadAppSecurityConfig(db);
    const b = (req.body || {}) as Record<string, unknown>;
    const candidateUrl = typeof b.fcmWorkerUrl === 'string' && b.fcmWorkerUrl.trim() ? b.fcmWorkerUrl.trim() : cfg.fcmWorkerUrl;
    const candidateSecret = typeof b.fcmWorkerSecret === 'string' && b.fcmWorkerSecret.trim() ? b.fcmWorkerSecret.trim() : cfg.fcmWorkerSecret;

    const healthUrl = deriveWorkerHealthUrl(candidateUrl);
    let worker = {
      configured: false,
      ok: false,
      latencyMs: 0,
      fcmV1Ready: false,
      telegramReady: false,
      hasDefaultTelegramChatId: false,
      error: 'آدرس Cloudflare Worker ثبت نشده است.',
    };

    if (healthUrl) {
      const started = Date.now();
      try {
        const resp = await fetch(healthUrl, {
          method: 'GET',
          headers: { 'X-Worker-Secret': candidateSecret },
          signal: AbortSignal.timeout(6000),
        });
        const latencyMs = Date.now() - started;
        const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
        if (!resp.ok || data.ok === false) {
          worker = {
            configured: true,
            ok: false,
            latencyMs,
            fcmV1Ready: false,
            telegramReady: false,
            hasDefaultTelegramChatId: false,
            error: String(data.error || `HTTP ${resp.status}`),
          };
        } else {
          worker = {
            configured: true,
            ok: true,
            latencyMs,
            fcmV1Ready: Boolean(data.fcmV1Ready),
            telegramReady: Boolean(data.telegramReady),
            hasDefaultTelegramChatId: Boolean(data.hasDefaultTelegramChatId),
            error: '',
          };
        }
      } catch (err) {
        worker = {
          configured: true,
          ok: false,
          latencyMs: Date.now() - started,
          fcmV1Ready: false,
          telegramReady: false,
          hasDefaultTelegramChatId: false,
          error: err instanceof Error ? err.message : 'تایم‌اوت در اتصال به ورکر',
        };
      }
    }

    res.json({
      ok: true,
      worker,
      telegram: {
        enabled: cfg.telegramRelayEnabled,
        hasChatId: Boolean(cfg.telegramChatId) || worker.hasDefaultTelegramChatId,
        workerReady: worker.telegramReady,
      },
    });
  };

  const handleGetAdminNotifications = (_req: ApiV1Request, res: Response) => {
    const rows = db.prepare('SELECT * FROM app_notifications ORDER BY id DESC LIMIT 100').all() as Array<Record<string, unknown>>;
    res.json({
      ok: true,
      notifications: rows.map((r) => ({
        id: String(r.id),
        title: String(r.title),
        body: String(r.body),
        targetRole: String(r.target_role),
        linkUrl: String(r.link_url || ''),
        fcmSent: Number(r.fcm_sent || 0),
        fcmFailed: Number(r.fcm_failed || 0),
        workerBatches: Number(r.worker_batches || 0),
        telegramStatus: String(r.telegram_status || 'skipped'),
        telegramError: String(r.telegram_error || ''),
        createdAt: String(r.created_at || ''),
      })),
    });
  };

  const handleDeleteAdminNotification = (req: ApiV1Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ ok: false, error: 'شناسه اعلان نامعتبر است.' });
      return;
    }
    const info = db.prepare('DELETE FROM app_notifications WHERE id = ?').run(id);
    if (!info.changes) {
      res.status(404).json({ ok: false, error: 'اعلان مورد نظر یافت نشد.' });
      return;
    }
    res.json({ ok: true, deletedId: String(id) });
  };

  const handleSendAdminNotification = async (req: ApiV1Request, res: Response) => {
    const user = req.apiUser!;
    const b = (req.body || {}) as Record<string, unknown>;
    const title = String(b.title || '').trim().slice(0, 180);
    const body = String(b.body || '').trim().slice(0, 1500);
    const rawRole = String(b.targetRole || 'all');
    const targetRole = ['all', 'teacher', 'admin'].includes(rawRole) ? rawRole : 'all';
    const rawLink = String(b.linkUrl || '').trim();
    const linkUrl = /^https?:\/\//i.test(rawLink)
      ? rawLink.slice(0, 500)
      : /^app:\/\/(dashboard|home|notifications|exams|builder|bank|colleagues|plans|settings|profile)$/i.test(rawLink)
        ? rawLink.toLowerCase()
        : '';
    if (!title || !body) {
      res.status(400).json({ ok: false, error: 'عنوان و متن اعلان الزامی است.' });
      return;
    }

    const cfg = loadAppSecurityConfig(db);
    const deliveryMode: PushDeliveryMode = cfg.fcmDeliveryMode;
    const workerUrl = validateWorkerRelayUrl(cfg.fcmWorkerUrl);
    const sendTelegram = deliveryMode === 'telegram' || cfg.telegramRelayEnabled;
    const tokens =
      deliveryMode === 'worker'
        ? Array.from(
            new Set(
              (
                db
                  .prepare(
                    `SELECT push_token FROM device_push_tokens
                     WHERE id IN (SELECT MAX(id) FROM device_push_tokens GROUP BY user_id)
                     ORDER BY id DESC LIMIT 500`
                  )
                  .all() as Array<{ push_token: string }>
              )
                .map((t) => String(t.push_token || '').trim())
                .filter(Boolean)
            )
          )
        : [];
    const preNotifInfo = db
      .prepare(
        `INSERT INTO app_notifications (title, body, target_role, link_url, fcm_sent, fcm_failed, worker_batches, telegram_status, telegram_error, created_by, created_at)
         VALUES (?, ?, ?, ?, 0, 0, 0, 'skipped', '', ?, ?)`
      )
      .run(title, body, targetRole, linkUrl, user.id, new Date().toISOString());
    const notifIdStr = String(preNotifInfo.lastInsertRowid);

    const channelResults = {
      worker: { attempted: false, ok: false, sent: 0, failed: 0, batches: 0, latencyMs: 0, error: '' },
      telegram: { attempted: false, ok: false, sent: 0, error: '' },
      inApp: { ok: true },
    };

    if (sendTelegram || tokens.length > 0 || workerUrl) {
      if (!workerUrl) {
        channelResults.worker.attempted = true;
        channelResults.worker.error = 'آدرس Cloudflare Worker تنظیم نشده است.';
        if (sendTelegram) {
          channelResults.telegram.attempted = true;
          channelResults.telegram.error = 'ارسال تلگرام به‌صورت پیش‌فرض از Cloudflare Worker انجام می‌شود — آدرس Worker را ثبت کنید.';
        }
      } else {
        const chunks: string[][] = [];
        if (tokens.length > 0) {
          for (let i = 0; i < tokens.length; i += 40) chunks.push(tokens.slice(i, i + 40));
        } else {
          chunks.push([]);
        }
        channelResults.worker.attempted = true;
        if (sendTelegram) channelResults.telegram.attempted = true;
        const started = Date.now();
        let sentTotal = 0;
        let failedTotal = 0;
        let batchesOk = 0;
        let firstErr = '';
        for (let i = 0; i < chunks.length; i++) {
          try {
            const resp = await fetch(workerUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-Worker-Secret': cfg.fcmWorkerSecret,
              },
              body: JSON.stringify({
                notificationId: notifIdStr,
                title,
                body,
                linkUrl,
                tokens: chunks[i],
                telegram: {
                  enabled: sendTelegram && i === 0,
                  chatId: cfg.telegramChatId,
                },
              }),
              signal: AbortSignal.timeout(8000),
            });
            const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
            if (resp.ok && data.ok !== false) {
              batchesOk++;
              sentTotal += Number(data.sent || 0);
              failedTotal += Number(data.failed || 0);
              const errs = Array.isArray(data.errors) ? data.errors : [];
              if (errs.length > 0 && !firstErr) firstErr = String(errs[0]);
              if (sendTelegram && i === 0) {
                const tgSent = Number(data.telegramSent || 0);
                channelResults.telegram.sent = tgSent;
                channelResults.telegram.ok = tgSent > 0;
                if (data.telegramError) {
                  channelResults.telegram.error = String(data.telegramError);
                } else if (tgSent === 0) {
                  channelResults.telegram.error = 'TELEGRAM_BOT_TOKEN یا Chat ID در Cloudflare Worker تنظیم نشده است.';
                }
              }
            } else {
              firstErr = String(data.error || `Worker HTTP ${resp.status}`);
              if (sendTelegram && i === 0) channelResults.telegram.error = firstErr;
              break;
            }
          } catch (err) {
            firstErr = err instanceof Error ? err.message : 'Worker timeout';
            if (sendTelegram && i === 0) channelResults.telegram.error = firstErr;
            break;
          }
        }
        channelResults.worker.latencyMs = Date.now() - started;
        channelResults.worker.batches = batchesOk;
        channelResults.worker.sent = sentTotal;
        channelResults.worker.failed = failedTotal;
        channelResults.worker.ok = batchesOk > 0 && !firstErr;
        channelResults.worker.error = firstErr;
      }
    }

    const fcmSent = channelResults.worker.sent;
    const fcmFailed = channelResults.worker.failed;
    const workerBatches = channelResults.worker.batches;
    const telegramSent = channelResults.telegram.sent;
    const telegramStatus = channelResults.telegram.attempted
      ? channelResults.telegram.ok
        ? 'sent'
        : 'failed'
      : 'skipped';
    const telegramError = channelResults.telegram.error || '';
    const relayError = channelResults.worker.error || channelResults.telegram.error;

    db.prepare(
      `UPDATE app_notifications
       SET fcm_sent = ?, fcm_failed = ?, worker_batches = ?, telegram_status = ?, telegram_error = ?
       WHERE id = ?`
    ).run(fcmSent, fcmFailed, workerBatches, telegramStatus, telegramError, Number(notifIdStr));

    res.status(201).json({
      ok: true,
      id: notifIdStr,
      fcmSent,
      fcmFailed,
      workerBatches,
      telegramSent,
      telegramStatus,
      telegramError,
      deliveryMode,
      relayError,
      channelResults,
    });
  };

  const handleResendAdminNotification = async (req: ApiV1Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) {
      res.status(400).json({ ok: false, error: 'شناسه اعلان نامعتبر است.' });
      return;
    }
    const existing = db.prepare('SELECT title, body, target_role, link_url FROM app_notifications WHERE id = ?').get(id) as
      | { title: string; body: string; target_role: string; link_url: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ ok: false, error: 'اعلان مورد نظر یافت نشد.' });
      return;
    }
    req.body = {
      title: existing.title,
      body: existing.body,
      targetRole: existing.target_role,
      linkUrl: existing.link_url,
    };
    await handleSendAdminNotification(req, res);
  };

  router.get('/admin/app-config', requireBearer, requireAdmin, handleGetAppConfig);
  router.put('/admin/app-config', requireBearer, requireAdmin, handleSaveAppConfig);
  router.post('/admin/app-config/test-worker', requireBearer, requireAdmin, handleTestWorkerRelay);
  router.post('/admin/app-config/test-channels', requireBearer, requireAdmin, handleTestAllChannels);
  router.get('/admin/notifications', requireBearer, requireAdmin, handleGetAdminNotifications);
  router.post('/admin/notifications/send', requireBearer, requireAdmin, handleSendAdminNotification);
  router.post('/admin/notifications/:id/resend', requireBearer, requireAdmin, handleResendAdminNotification);
  router.delete('/admin/notifications/:id', requireBearer, requireAdmin, handleDeleteAdminNotification);

  // Mirror routes on /api/admin/* for Web Admin Console (cookie or Bearer auth)
  app.get('/api/admin/app-config', requireWebOrBearerAdmin, handleGetAppConfig);
  app.put('/api/admin/app-config', requireWebOrBearerAdmin, handleSaveAppConfig);
  app.post('/api/admin/app-config/test-worker', requireWebOrBearerAdmin, handleTestWorkerRelay);
  app.post('/api/admin/app-config/test-channels', requireWebOrBearerAdmin, handleTestAllChannels);
  app.get('/api/admin/notifications', requireWebOrBearerAdmin, handleGetAdminNotifications);
  app.post('/api/admin/notifications/send', requireWebOrBearerAdmin, handleSendAdminNotification);
  app.post('/api/admin/notifications/:id/resend', requireWebOrBearerAdmin, handleResendAdminNotification);
  app.delete('/api/admin/notifications/:id', requireWebOrBearerAdmin, handleDeleteAdminNotification);

  app.use('/api/v1', router);
}
