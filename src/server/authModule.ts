import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type Database from 'better-sqlite3';
import type { Express, NextFunction, Request, Response } from 'express';
import { PRESET_SARBARG } from '../data/examBuilderPresets.ts';
import type {
  AdminBankQuestionSummary,
  AdminOverviewPayload,
  AdminUserSummary,
  AuthUser,
  ColleagueShareRecord,
  ExamImageAsset,
  ExamListSummary,
  StorageSummary,
  UploadedMediaItem,
  UserPlan,
  UserRole,
} from '../types/auth.ts';
import { getCurrentPersianDateString, type ExamHeaderConfig } from '../types/examBuilder.ts';

export const DEFAULT_USER_QUOTA_BYTES = 10 * 1024 * 1024; // 10 MB (Free plan)
export const PRO_USER_QUOTA_BYTES = 50 * 1024 * 1024; // 50 MB (Pro plan)
export const VIP_USER_QUOTA_BYTES = 100 * 1024 * 1024; // 100 MB (VIP plan)
export const SUPER_ADMIN_QUOTA_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB

export function getDefaultQuotaBytesForPlan(plan: UserPlan): number {
  if (plan === 'vip') return VIP_USER_QUOTA_BYTES;
  if (plan === 'pro') return PRO_USER_QUOTA_BYTES;
  return DEFAULT_USER_QUOTA_BYTES;
}
export const SUPER_ADMIN_ID = 'user-superadmin-rostami';
const SESSION_COOKIE_NAME = 'tarrah_sid';
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_SINGLE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB per file

// Precomputed salted scrypt hash for initial super-admin account (overridden if SUPER_ADMIN_PASSWORD env var is set)
const INITIAL_ADMIN_SCRYPT_HASH =
  '7f3a9c2e8b1d4f60a5c8e2b91d4f7a3c:b6252fa53d791ef8c0f35deba232e185c1dcc1fcc2e37c80bd036d099365c525f2541170dea1b018d4320011579d120836c4fc8e8cf5297e8261293a272f2c90';

export interface DbUserRow {
  id: string;
  username: string;
  password_hash: string;
  first_name: string;
  last_name: string;
  mobile: string;
  email: string;
  national_code: string;
  job_title: string;
  school_name: string;
  avatar_id: string;
  custom_avatar_url: string;
  role: string;
  plan: string;
  storage_quota_bytes: number;
  created_at: string;
  updated_at: string;
}

export interface AuthedRequest extends Request {
  authUser?: AuthUser;
  authSessionId?: string;
  authViaCookie?: boolean;
}

export function normalizeDigits(input: string): string {
  return String(input || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .trim();
}

export function normalizeIranMobile(raw: string): string {
  const digits = normalizeDigits(raw).replace(/[\s\-()]/g, '');
  if (/^\+989\d{9}$/.test(digits)) return '0' + digits.slice(3);
  if (/^00989\d{9}$/.test(digits)) return '0' + digits.slice(4);
  if (/^989\d{9}$/.test(digits)) return '0' + digits.slice(2);
  if (/^9\d{9}$/.test(digits)) return '0' + digits;
  if (/^09\d{9}$/.test(digits)) return digits;
  return '';
}

export function normalizeNationalCode(raw: string): string {
  const digits = normalizeDigits(raw).replace(/\D/g, '');
  return /^\d{10}$/.test(digits) ? digits : '';
}

export function normalizeEmail(raw: string): string {
  const cleaned = String(raw || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned) ? cleaned : '';
}

export function normalizeUsername(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function setSessionCookie(res: Response, token: string): void {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  // Emit HttpOnly; Secure; SameSite=None; Partitioned directly so iframe & HTTPS contexts work cleanly
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function isDemoOtpAllowed(): boolean {
  return String(process.env.DEMO_OTP_ENABLED ?? 'true').toLowerCase() !== 'false';
}

async function dispatchExternalNotification(
  channel: 'mobile' | 'email',
  target: string,
  code: string,
  purposeLabel: string
): Promise<void> {
  try {
    if (channel === 'mobile' && process.env.SMS_API_URL) {
      const url = new URL(process.env.SMS_API_URL);
      if (url.protocol === 'https:') {
        await fetch(url.toString(), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(process.env.SMS_API_KEY ? { Authorization: `Bearer ${process.env.SMS_API_KEY}` } : {}),
          },
          body: JSON.stringify({ mobile: target, code, message: `${purposeLabel}: ${code}` }),
        });
      }
    } else if (channel === 'email' && process.env.EMAIL_WEBHOOK_URL) {
      const url = new URL(process.env.EMAIL_WEBHOOK_URL);
      if (url.protocol === 'https:') {
        await fetch(url.toString(), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(process.env.EMAIL_API_KEY ? { Authorization: `Bearer ${process.env.EMAIL_API_KEY}` } : {}),
          },
          body: JSON.stringify({ email: target, code, subject: purposeLabel }),
        });
      }
    }
  } catch {
    // External notification delivery is optional; do not fail local/preview auth flow
  }
}

export function estimateDataUrlBytes(dataUrl: unknown): number {
  if (typeof dataUrl !== 'string' || !dataUrl) return 0;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return Buffer.byteLength(dataUrl, 'utf8');
  const b64 = dataUrl.slice(commaIdx + 1);
  return Math.floor((b64.length * 3) / 4);
}

export function estimateImagesArrayBytes(images: unknown): number {
  if (!Array.isArray(images)) return 0;
  let total = 0;
  for (const img of images) {
    if (img && typeof img === 'object') {
      const r = img as { sizeBytes?: unknown; dataUrl?: unknown };
      const est = estimateDataUrlBytes(r.dataUrl);
      total += est > 0 ? est : Math.max(0, Number(r.sizeBytes) || 0);
    }
  }
  return total;
}

export function initAuthAndStorageSchema(db: Database.Database, dataDir: string): string {
  const uploadsDir = path.join(dataDir, 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL DEFAULT '',
      first_name TEXT NOT NULL DEFAULT '',
      last_name TEXT NOT NULL DEFAULT '',
      mobile TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      national_code TEXT NOT NULL DEFAULT '',
      job_title TEXT NOT NULL DEFAULT 'دبیر',
      school_name TEXT NOT NULL DEFAULT '',
      avatar_id TEXT NOT NULL DEFAULT 'avatar-1',
      custom_avatar_url TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'teacher',
      plan TEXT NOT NULL DEFAULT 'free',
      storage_quota_bytes INTEGER NOT NULL DEFAULT ${DEFAULT_USER_QUOTA_BYTES},
      header_prefs_json TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS verification_codes (
      id TEXT PRIMARY KEY,
      purpose TEXT NOT NULL,
      target TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      user_id TEXT NOT NULL DEFAULT '',
      expires_at TEXT NOT NULL,
      used_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS colleague_shares (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      target_national_code TEXT NOT NULL,
      scope TEXT NOT NULL DEFAULT 'all',
      exam_id TEXT DEFAULT NULL REFERENCES exams(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_uploads (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      category TEXT NOT NULL DEFAULT 'image',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_user_sessions_token ON user_sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_colleague_shares_target ON colleague_shares(target_national_code);
    CREATE INDEX IF NOT EXISTS idx_colleague_shares_owner ON colleague_shares(owner_user_id);
    CREATE INDEX IF NOT EXISTS idx_user_uploads_user ON user_uploads(user_id);
  `);

  const ensureCol = (table: string, col: string, def: string) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
    if (!cols.some((c) => c.name === col)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
    }
  };

  ensureCol('users', 'header_prefs_json', "TEXT NOT NULL DEFAULT ''");
  ensureCol('exams', 'owner_user_id', `TEXT NOT NULL DEFAULT '${SUPER_ADMIN_ID}'`);
  ensureCol('exams', 'is_public', 'INTEGER NOT NULL DEFAULT 0');
  ensureCol('exams', 'usage_count', 'INTEGER NOT NULL DEFAULT 0');
  ensureCol('question_bank', 'owner_user_id', `TEXT NOT NULL DEFAULT '${SUPER_ADMIN_ID}'`);
  ensureCol('question_bank', 'is_public', 'INTEGER NOT NULL DEFAULT 0');
  ensureCol('question_bank', 'usage_count', 'INTEGER NOT NULL DEFAULT 0');

  // Seed or sync Super Admin user (rostami)
  const adminUsername = normalizeUsername(process.env.SUPER_ADMIN_USERNAME || 'rostami') || 'rostami';
  const envAdminPass = process.env.SUPER_ADMIN_PASSWORD?.trim();
  const now = new Date().toISOString();

  const existingAdmin = db
    .prepare('SELECT id, password_hash FROM users WHERE id = ? OR LOWER(username) = ?')
    .get(SUPER_ADMIN_ID, adminUsername) as { id: string; password_hash: string } | undefined;

  if (!existingAdmin) {
    const passHash = envAdminPass ? hashPassword(envAdminPass) : INITIAL_ADMIN_SCRYPT_HASH;
    db.prepare(
      `INSERT INTO users (
        id, username, password_hash, first_name, last_name, mobile, email, national_code,
        job_title, school_name, avatar_id, custom_avatar_url, role, plan, storage_quota_bytes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      SUPER_ADMIN_ID,
      adminUsername,
      passHash,
      'مدیریت',
      'رستمی',
      '',
      '',
      '',
      'مدیر کل سامانه',
      'سامانه آموزشی رستمی',
      'avatar-1',
      '',
      'super_admin',
      'pro',
      SUPER_ADMIN_QUOTA_BYTES,
      now,
      now
    );
  } else {
    if (envAdminPass) {
      db.prepare('UPDATE users SET password_hash = ?, role = ?, plan = ?, updated_at = ? WHERE id = ?').run(
        hashPassword(envAdminPass),
        'super_admin',
        'pro',
        now,
        existingAdmin.id
      );
    } else if (!existingAdmin.password_hash) {
      db.prepare('UPDATE users SET password_hash = ?, role = ?, plan = ?, updated_at = ? WHERE id = ?').run(
        INITIAL_ADMIN_SCRYPT_HASH,
        'super_admin',
        'pro',
        now,
        existingAdmin.id
      );
    }
  }

  // Mark all pre-seeded system exams owned by super-admin as public starter question bank!
  const seededPresetIds = [
    'exam-tenth-english-1',
    'exam-tenth-english-2',
    'exam-teory-1403',
    'exam-ninth-english-std',
    'exam-eighth-english-std',
    'exam-grade8-long',
    'exam-amali-1403',
    'exam-sarbarg-empty',
  ];
  const markPublicStmt = db.prepare(
    'UPDATE exams SET owner_user_id = ?, is_public = 1 WHERE id = ? AND owner_user_id = ?'
  );
  for (const pid of seededPresetIds) {
    markPublicStmt.run(SUPER_ADMIN_ID, pid, SUPER_ADMIN_ID);
  }

  return uploadsDir;
}

export function computeUserStorage(db: Database.Database, userId: string, role: string, quotaBytes: number): StorageSummary {
  const upRow = db
    .prepare('SELECT COALESCE(SUM(size_bytes), 0) AS total FROM user_uploads WHERE user_id = ?')
    .get(userId) as { total: number };
  const uploadsBytes = Number(upRow?.total) || 0;

  let inlineImagesBytes = 0;
  const examRows = db
    .prepare('SELECT header_json FROM exams WHERE owner_user_id = ?')
    .all(userId) as { header_json: string }[];
  for (const er of examRows) {
    try {
      const hdr = JSON.parse(er.header_json) as { pageImages?: unknown };
      inlineImagesBytes += estimateImagesArrayBytes(hdr?.pageImages);
    } catch {
      // ignore malformed JSON
    }
  }

  const qRows = db
    .prepare(
      `SELECT q.images_json FROM questions q
       INNER JOIN exams e ON e.id = q.exam_id
       WHERE e.owner_user_id = ? AND q.images_json IS NOT NULL AND q.images_json != '[]'`
    )
    .all(userId) as { images_json: string }[];
  for (const qr of qRows) {
    try {
      inlineImagesBytes += estimateImagesArrayBytes(JSON.parse(qr.images_json));
    } catch {
      // ignore
    }
  }

  const bankRows = db
    .prepare(
      `SELECT images_json FROM question_bank
       WHERE owner_user_id = ? AND images_json IS NOT NULL AND images_json != '[]'`
    )
    .all(userId) as { images_json: string }[];
  for (const br of bankRows) {
    try {
      inlineImagesBytes += estimateImagesArrayBytes(JSON.parse(br.images_json));
    } catch {
      // ignore
    }
  }

  const isUnlimited = role === 'super_admin';
  const rawQuota = Number(quotaBytes);
  return {
    usedBytes: uploadsBytes + inlineImagesBytes,
    uploadsBytes,
    inlineImagesBytes,
    quotaBytes: isUnlimited ? SUPER_ADMIN_QUOTA_BYTES : (rawQuota > 0 ? rawQuota : DEFAULT_USER_QUOTA_BYTES),
    isUnlimited,
  };
}

export function mapDbUserToAuthUser(db: Database.Database, row: DbUserRow): AuthUser {
  const role: UserRole = row.role === 'super_admin' ? 'super_admin' : 'teacher';
  const plan: UserPlan =
    role === 'super_admin'
      ? 'vip'
      : row.plan === 'vip'
        ? 'vip'
        : row.plan === 'pro'
          ? 'pro'
          : 'free';
  const storage = computeUserStorage(db, row.id, role, row.storage_quota_bytes);
  const fullName =
    [row.first_name, row.last_name].filter(Boolean).join(' ').trim() ||
    row.username ||
    row.mobile ||
    row.email ||
    'کاربر جدید';

  return {
    id: row.id,
    username: row.username,
    firstName: row.first_name,
    lastName: row.last_name,
    fullName,
    mobile: row.mobile,
    email: row.email,
    nationalCode: row.national_code,
    jobTitle: row.job_title || (role === 'super_admin' ? 'مدیر کل سامانه' : 'دبیر'),
    schoolName: row.school_name || '',
    avatarId: row.avatar_id || 'avatar-1',
    customAvatarUrl: row.custom_avatar_url || '',
    role,
    plan,
    storageQuotaBytes: storage.quotaBytes,
    storageUsedBytes: storage.usedBytes,
    hasPassword: Boolean(row.password_hash),
    createdAt: row.created_at,
  };
}

export function checkUserCanReadExam(
  db: Database.Database,
  user: AuthUser,
  examId: string
): { allowed: boolean; accessType: 'owner' | 'public' | 'shared'; canEdit: boolean; ownerUserId: string; ownerName: string; isPublic: boolean; sharedByName?: string } {
  const row = db
    .prepare(
      `SELECT e.id, e.owner_user_id, e.is_public, u.first_name, u.last_name, u.username
       FROM exams e
       LEFT JOIN users u ON u.id = e.owner_user_id
       WHERE e.id = ?`
    )
    .get(examId) as
    | { id: string; owner_user_id: string; is_public: number; first_name?: string; last_name?: string; username?: string }
    | undefined;

  if (!row) {
    return { allowed: false, accessType: 'owner', canEdit: false, ownerUserId: '', ownerName: '', isPublic: false };
  }

  const ownerName =
    [row.first_name, row.last_name].filter(Boolean).join(' ').trim() || row.username || 'مدیر سامانه';
  const isPublic = Number(row.is_public) === 1;

  if (row.owner_user_id === user.id) {
    return { allowed: true, accessType: 'owner', canEdit: true, ownerUserId: row.owner_user_id, ownerName, isPublic };
  }

  if (user.role === 'super_admin') {
    return {
      allowed: true,
      accessType: isPublic ? 'public' : 'owner',
      canEdit: true,
      ownerUserId: row.owner_user_id,
      ownerName,
      isPublic,
    };
  }

  if (user.nationalCode) {
    const share = db
      .prepare(
        `SELECT cs.id FROM colleague_shares cs
         WHERE cs.owner_user_id = ?
           AND cs.target_national_code = ?
           AND (cs.scope = 'all' OR (cs.scope = 'exam' AND cs.exam_id = ?))
         LIMIT 1`
      )
      .get(row.owner_user_id, user.nationalCode, examId) as { id: string } | undefined;
    if (share) {
      return {
        allowed: true,
        accessType: 'shared',
        canEdit: false,
        ownerUserId: row.owner_user_id,
        ownerName,
        isPublic,
        sharedByName: ownerName,
      };
    }
  }

  if (isPublic) {
    return { allowed: true, accessType: 'public', canEdit: true, ownerUserId: row.owner_user_id, ownerName, isPublic: true };
  }

  return { allowed: false, accessType: 'owner', canEdit: false, ownerUserId: row.owner_user_id, ownerName, isPublic: false };
}

// کلیدهای سربرگ که برای هر کاربر ذخیره و در تمام آزمون‌ها حفظ می‌شوند (پایه، رشته و نام درس همیشه مخصوص هر آزمون بوده و به‌صورت پیش‌فرض خالی هستند)
export const PERSISTENT_HEADER_PREF_KEYS: ReadonlyArray<keyof ExamHeaderConfig> = [
  'provinceOffice',
  'districtOffice',
  'schoolAndShift',
  'examTitleAndYear',
  'teacherName',
  'questionDesigner',
  'className',
  'examShift',
  'startTime',
  'duration',
  'seatLabel',
  'stampText',
  'footerMessage',
  'showGraderRow',
  'graderRowMode',
  'showHeader',
  'headerTemplate',
  'persianFont',
  'englishFont',
  'answerSheetText',
  'gradingDate',
  'questionsColumnTitle',
  'repeatTitleOnEveryPage',
  'repeatHeaderOnPages',
  'repeatHeaderAndTitleOnOddPages',
  'headerRepeatMode',
  'logoDataUrl',
  'logoBrandTitle',
  'logoBrandSubtitle',
  'examBadgeText',
  'headerNoticeText',
  'examInstruction',
];

export function extractPersistentHeaderPrefs(header: Partial<ExamHeaderConfig> | null | undefined): Partial<ExamHeaderConfig> {
  const out: Record<string, unknown> = {};
  if (!header || typeof header !== 'object') return out as Partial<ExamHeaderConfig>;
  for (const key of PERSISTENT_HEADER_PREF_KEYS) {
    if (Object.prototype.hasOwnProperty.call(header, key) && header[key] !== undefined) {
      out[key] = header[key];
    }
  }
  return out as Partial<ExamHeaderConfig>;
}

export function hasPersistentHeaderChanged(
  prevHeader: Partial<ExamHeaderConfig> | null | undefined,
  nextHeader: Partial<ExamHeaderConfig> | null | undefined
): boolean {
  if (!prevHeader || !nextHeader) return false;
  for (const key of PERSISTENT_HEADER_PREF_KEYS) {
    const a = prevHeader[key];
    const b = nextHeader[key];
    if (a !== b && JSON.stringify(a ?? '') !== JSON.stringify(b ?? '')) {
      return true;
    }
  }
  return false;
}

export function getUserHeaderPrefs(db: Database.Database, userId: string): Partial<ExamHeaderConfig> | null {
  if (!userId) return null;
  const row = db.prepare('SELECT header_prefs_json FROM users WHERE id = ?').get(userId) as
    | { header_prefs_json?: string }
    | undefined;
  const raw = (row?.header_prefs_json || '').trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ExamHeaderConfig>;
    if (!parsed || typeof parsed !== 'object') return null;
    const clean = extractPersistentHeaderPrefs(parsed);
    return Object.keys(clean).length > 0 ? clean : null;
  } catch {
    return null;
  }
}

export function saveUserHeaderPrefs(
  db: Database.Database,
  userId: string,
  header: Partial<ExamHeaderConfig>
): void {
  if (!userId || !header || typeof header !== 'object') return;
  const existing = getUserHeaderPrefs(db, userId) || {};
  const next = { ...existing, ...extractPersistentHeaderPrefs(header) };
  db.prepare('UPDATE users SET header_prefs_json = ?, updated_at = ? WHERE id = ?').run(
    JSON.stringify(next),
    new Date().toISOString(),
    userId
  );
}

export function applyUserHeaderPrefs(
  examHeader: ExamHeaderConfig,
  prefs: Partial<ExamHeaderConfig> | null
): ExamHeaderConfig {
  const todayDate = getCurrentPersianDateString();
  const baseDate = String(examHeader.examDate ?? '').trim();
  const resolvedBaseDate = !baseDate || /\/$/.test(baseDate) ? todayDate : baseDate;
  if (!prefs || Object.keys(prefs).length === 0) {
    return {
      ...examHeader,
      examDate: resolvedBaseDate,
    };
  }
  const preservedCourseName = examHeader.courseName;
  const preservedGradeLevel = examHeader.gradeLevel;
  const preservedFieldOfStudy = examHeader.fieldOfStudy;
  const preservedExamGrade = examHeader.examGrade;
  const preservedExamTerm = examHeader.examTerm;
  const preservedExamTrack = examHeader.examTrack;
  const merged: ExamHeaderConfig = {
    ...examHeader,
    ...prefs,
    examDate: resolvedBaseDate,
    courseName: preservedCourseName,
    gradeLevel: preservedGradeLevel,
    fieldOfStudy: preservedFieldOfStudy,
    examGrade: preservedExamGrade,
    examTerm: preservedExamTerm,
    examTrack: preservedExamTrack,
  };
  return merged;
}

export function getAccessibleExamsForUser(
  db: Database.Database,
  user: AuthUser,
  options?: { scope?: string; ownerId?: string; light?: boolean }
): ExamListSummary[] {
  const scope = options?.scope || 'accessible';
  const ownerIdFilter = user.role === 'super_admin' && options?.ownerId ? options.ownerId : '';

  const allExams = db
    .prepare(
      `SELECT e.id, e.title, e.created_at, e.updated_at, e.owner_user_id, e.is_public,
              COALESCE(NULLIF(e.exam_grade, ''), json_extract(e.header_json, '$.examGrade'), '') AS exam_grade,
              COALESCE(NULLIF(e.exam_term, ''), json_extract(e.header_json, '$.examTerm'), '') AS exam_term,
              COALESCE(NULLIF(e.exam_track, ''), json_extract(e.header_json, '$.examTrack'), '') AS exam_track,
              COALESCE(json_extract(e.header_json, '$.courseName'), '') AS course_name,
              COALESCE(e.usage_count, 0) AS usage_count,
              COALESCE(qc.cnt, 0) AS q_count,
              u.first_name, u.last_name, u.username, u.plan AS owner_plan, u.role AS owner_role
       FROM exams e
       LEFT JOIN users u ON u.id = e.owner_user_id
       LEFT JOIN (SELECT exam_id, COUNT(*) AS cnt FROM questions GROUP BY exam_id) qc ON qc.exam_id = e.id
       ORDER BY e.updated_at DESC`
    )
    .all() as Array<{
    id: string;
    title: string;
    course_name?: string;
    exam_grade?: string;
    exam_term?: string;
    exam_track?: string;
    created_at: string;
    updated_at: string;
    owner_user_id: string;
    is_public: number;
    usage_count: number;
    q_count: number;
    first_name?: string;
    last_name?: string;
    username?: string;
    owner_plan?: string;
    owner_role?: string;
  }>;

  const incomingShares = user.nationalCode
    ? (db
        .prepare(
          `SELECT owner_user_id, scope, exam_id FROM colleague_shares WHERE target_national_code = ?`
        )
        .all(user.nationalCode) as Array<{ owner_user_id: string; scope: string; exam_id: string | null }>)
    : [];

  const result: ExamListSummary[] = [];
  for (const row of allExams) {
    if (ownerIdFilter && row.owner_user_id !== ownerIdFilter) continue;

    const isOwner = row.owner_user_id === user.id;
    const isPublic = Number(row.is_public) === 1;
    const isSharedWithMe =
      !isOwner &&
      incomingShares.some(
        (s) =>
          s.owner_user_id === row.owner_user_id &&
          (s.scope === 'all' || (s.scope === 'exam' && s.exam_id === row.id))
      );

    if (scope === 'mine' && !isOwner) continue;
    if (scope === 'public' && !isPublic) continue;
    if (scope === 'shared' && !isSharedWithMe) continue;
    if (scope === 'all' && user.role !== 'super_admin') continue;
    if (scope === 'accessible' && !isOwner && !isPublic && !isSharedWithMe && user.role !== 'super_admin') {
      continue;
    }

    const ownerName =
      [row.first_name, row.last_name].filter(Boolean).join(' ').trim() || row.username || 'مدیر سامانه';
    const accessType: 'owner' | 'public' | 'shared' = isOwner
      ? 'owner'
      : isSharedWithMe
        ? 'shared'
        : isPublic
          ? 'public'
          : 'owner';
    const canEdit = isOwner || isPublic || user.role === 'super_admin';

    const ownerRole: UserRole = row.owner_role === 'super_admin' ? 'super_admin' : 'teacher';
    const ownerPlan: UserPlan =
      ownerRole === 'super_admin'
        ? 'vip'
        : row.owner_plan === 'vip'
          ? 'vip'
          : row.owner_plan === 'pro'
            ? 'pro'
            : 'free';

    result.push({
      id: row.id,
      title: row.title,
      courseName: String(row.course_name || ''),
      examGrade: String(row.exam_grade || '').trim(),
      examTerm: String(row.exam_term || '').trim(),
      examTrack: String(row.exam_track || '').trim(),
      questionCount: Number(row.q_count) || 0,
      scores: [],
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      ownerUserId: row.owner_user_id,
      ownerName,
      ownerPlan,
      ownerRole,
      usageCount: Number(row.usage_count) || 0,
      isPublic,
      accessType,
      canEdit,
      sharedByName: isSharedWithMe ? ownerName : undefined,
    });
  }

  return result;
}

export function createAuthMiddleware(db: Database.Database) {
  const resolveAuth = (req: AuthedRequest): AuthUser | null => {
    const authHeader = req.headers.authorization;
    let rawToken = '';
    let viaCookie = false;
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      rawToken = authHeader.slice(7).trim();
    }
    if (!rawToken) {
      const cookies = parseCookies(req);
      if (cookies[SESSION_COOKIE_NAME]) {
        rawToken = cookies[SESSION_COOKIE_NAME];
        viaCookie = true;
      }
    }
    if (!rawToken || rawToken.length < 16) return null;

    const tokenHash = sha256Hex(rawToken);
    const sessionRow = db
      .prepare('SELECT id, user_id, expires_at FROM user_sessions WHERE token_hash = ?')
      .get(tokenHash) as { id: string; user_id: string; expires_at: string } | undefined;
    if (!sessionRow) return null;

    if (Date.parse(sessionRow.expires_at) <= Date.now()) {
      db.prepare('DELETE FROM user_sessions WHERE id = ?').run(sessionRow.id);
      return null;
    }

    // Sliding expiration: refresh DB expiry forward to 14 days (> 72h) when less than 13 days remain
    const remainingMs = Date.parse(sessionRow.expires_at) - Date.now();
    if (remainingMs < SESSION_TTL_MS - 24 * 60 * 60 * 1000) {
      const nextExpiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
      try {
        db.prepare('UPDATE user_sessions SET expires_at = ? WHERE id = ?').run(nextExpiresAt, sessionRow.id);
      } catch {
        // non-fatal
      }
    }

    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(sessionRow.user_id) as
      | DbUserRow
      | undefined;
    if (!userRow) return null;

    req.authSessionId = sessionRow.id;
    req.authViaCookie = viaCookie;
    const mapped = mapDbUserToAuthUser(db, userRow);
    req.authUser = mapped;
    return mapped;
  };

  const requireAuth = (req: AuthedRequest, res: Response, next: NextFunction) => {
    const user = resolveAuth(req);
    if (!user) {
      res.status(401).json({ error: 'برای دسترسی به این بخش ابتدا وارد حساب کاربری خود شوید.' });
      return;
    }

    // CSRF guard for cookie-only mutations: verify same-origin Origin or X-Requested-With header
    const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
    if (isMutation && req.authViaCookie && !req.headers.authorization) {
      const xrw = req.headers['x-requested-with'];
      const origin = req.headers.origin;
      const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
      let originMatchesHost = false;
      if (typeof origin === 'string' && host) {
        try {
          originMatchesHost = new URL(origin).host === host;
        } catch {
          originMatchesHost = false;
        }
      }
      if (!xrw && !originMatchesHost) {
        res.status(403).json({ error: 'درخواست نامعتبر است. لطفاً صفحه را تازه کنید.' });
        return;
      }
    }

    next();
  };

  const requireSuperAdmin = (req: AuthedRequest, res: Response, next: NextFunction) => {
    requireAuth(req, res, () => {
      if (req.authUser?.role !== 'super_admin') {
        res.status(403).json({ error: 'دسترسی این بخش مخصوص مدیر کل سامانه است.' });
        return;
      }
      next();
    });
  };

  return { resolveAuth, requireAuth, requireSuperAdmin };
}

function createSessionForUser(db: Database.Database, res: Response, userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256Hex(token);
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  const sid = `sess-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  db.prepare(
    'INSERT INTO user_sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(sid, userId, tokenHash, expiresAt, now);
  setSessionCookie(res, token);
  return token;
}

function detectFileMagicAndExt(buf: Buffer, declaredMime: string): { mime: string; ext: string } | null {
  if (buf.length < 4) return null;
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { mime: 'image/png', ext: 'png' };
  }
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // GIF
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8') {
    return { mime: 'image/gif', ext: 'gif' };
  }
  // WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  // PDF
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-' && declaredMime === 'application/pdf') {
    return { mime: 'application/pdf', ext: 'pdf' };
  }
  return null;
}

export function registerAuthAndAdminRoutes(
  app: Express,
  db: Database.Database,
  uploadsDir: string,
  middleware: ReturnType<typeof createAuthMiddleware>
): void {
  const { requireAuth, requireSuperAdmin } = middleware;

  const issueVerificationCode = async (
    purpose: string,
    channel: 'mobile' | 'email',
    target: string,
    userId = ''
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    const twoMinAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    const recentCount = db
      .prepare(
        'SELECT COUNT(*) AS cnt FROM verification_codes WHERE target = ? AND purpose = ? AND created_at > ?'
      )
      .get(target, purpose, twoMinAgo) as { cnt: number };
    if ((recentCount?.cnt ?? 0) >= 6) {
      return { ok: false, error: 'تعداد درخواست کد تایید زیاد است. لطفاً کمی صبر کنید.' };
    }

    const code = String(crypto.randomInt(100000, 999999));
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();
    const id = `otp-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

    db.prepare(
      `INSERT INTO verification_codes (id, purpose, target, code_hash, user_id, expires_at, used_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, '', ?)`
    ).run(id, purpose, target, sha256Hex(code), userId, expiresAt, now);

    const purposeLabel =
      purpose === 'mobile_login'
        ? 'کد ورود به سامانه طراح سوال'
        : purpose === 'gmail_login'
          ? 'کد تایید ورود با ایمیل'
          : 'کد تایید تغییر اطلاعات تماس';
    await dispatchExternalNotification(channel, target, code, purposeLabel);
    return { ok: true };
  };

  const verifyCode = (purpose: string, target: string, rawCode: string): boolean => {
    const code = normalizeDigits(rawCode);
    if (!code) return false;

    const latest = db
      .prepare(
        `SELECT id, code_hash, expires_at FROM verification_codes
         WHERE purpose = ? AND target = ? AND used_at = ''
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(purpose, target) as { id: string; code_hash: string; expires_at: string } | undefined;

    if (isDemoOtpAllowed() && code === '9999') {
      if (latest) {
        db.prepare('UPDATE verification_codes SET used_at = ? WHERE id = ?').run(
          new Date().toISOString(),
          latest.id
        );
      }
      return true;
    }

    if (!latest) return false;
    if (Date.parse(latest.expires_at) <= Date.now()) return false;
    const expected = Buffer.from(latest.code_hash, 'hex');
    const actual = Buffer.from(sha256Hex(code), 'hex');
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
      return false;
    }
    db.prepare('UPDATE verification_codes SET used_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      latest.id
    );
    return true;
  };

  // ---------- AUTH ROUTES ----------
  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const storage = computeUserStorage(db, user.id, user.role, user.storageQuotaBytes);
    res.json({ user, storage });
  });

  app.post('/api/auth/logout', (req: AuthedRequest, res: Response) => {
    middleware.resolveAuth(req);
    if (req.authSessionId) {
      db.prepare('DELETE FROM user_sessions WHERE id = ?').run(req.authSessionId);
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.post('/api/auth/login-password', (req: Request, res: Response) => {
    const body = req.body as { identifier?: unknown; password?: unknown };
    const identifier = String(body.identifier ?? '').trim();
    const password = String(body.password ?? '');
    if (!identifier || !password) {
      res.status(400).json({ error: 'نام کاربری (یا موبایل/ایمیل) و رمز عبور را وارد کنید.' });
      return;
    }

    const lowerId = identifier.toLowerCase();
    const normMob = normalizeIranMobile(identifier);
    const userRow = db
      .prepare(
        `SELECT * FROM users
         WHERE LOWER(username) = ?
            OR (mobile != '' AND mobile = ?)
            OR (email != '' AND LOWER(email) = ?)
         LIMIT 1`
      )
      .get(lowerId, normMob || '__none__', lowerId) as DbUserRow | undefined;

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      res.status(401).json({ error: 'نام کاربری یا رمز عبور نادرست است.' });
      return;
    }

    const token = createSessionForUser(db, res, userRow.id);
    const user = mapDbUserToAuthUser(db, userRow);
    res.json({ token, user });
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const body = req.body as {
      username?: unknown;
      password?: unknown;
      firstName?: unknown;
      lastName?: unknown;
      mobile?: unknown;
      email?: unknown;
      nationalCode?: unknown;
    };

    const username = normalizeUsername(String(body.username ?? ''));
    const password = String(body.password ?? '');
    const firstName = String(body.firstName ?? '').trim().slice(0, 60);
    const lastName = String(body.lastName ?? '').trim().slice(0, 60);
    const mobileRaw = String(body.mobile ?? '').trim();
    const emailRaw = String(body.email ?? '').trim();
    const natRaw = String(body.nationalCode ?? '').trim();

    if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
      res.status(400).json({ error: 'نام کاربری باید بین ۳ تا ۳۲ کاراکتر انگلیسی (حروف، عدد، نقطه یا خط تیره) باشد.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' });
      return;
    }
    if (!firstName) {
      res.status(400).json({ error: 'لطفاً نام خود را وارد کنید.' });
      return;
    }

    const mobile = mobileRaw ? normalizeIranMobile(mobileRaw) : '';
    if (mobileRaw && !mobile) {
      res.status(400).json({ error: 'شماره موبایل معتبر نیست (مثال: 09123456789).' });
      return;
    }
    const email = emailRaw ? normalizeEmail(emailRaw) : '';
    if (emailRaw && !email) {
      res.status(400).json({ error: 'نشانی ایمیل معتبر نیست.' });
      return;
    }
    const nationalCode = natRaw ? normalizeNationalCode(natRaw) : '';
    if (natRaw && !nationalCode) {
      res.status(400).json({ error: 'کد ملی باید دقیقاً ۱۰ رقم باشد.' });
      return;
    }

    const dupUser = db
      .prepare('SELECT id FROM users WHERE LOWER(username) = ?')
      .get(username) as { id: string } | undefined;
    if (dupUser) {
      res.status(409).json({ error: 'این نام کاربری قبلاً ثبت شده است.' });
      return;
    }
    if (mobile) {
      const dupMob = db.prepare('SELECT id FROM users WHERE mobile = ?').get(mobile);
      if (dupMob) {
        res.status(409).json({ error: 'این شماره موبایل قبلاً در سامانه ثبت شده است.' });
        return;
      }
    }
    if (email) {
      const dupMail = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(email);
      if (dupMail) {
        res.status(409).json({ error: 'این ایمیل قبلاً در سامانه ثبت شده است.' });
        return;
      }
    }
    if (nationalCode) {
      const dupNat = db.prepare('SELECT id FROM users WHERE national_code = ?').get(nationalCode);
      if (dupNat) {
        res.status(409).json({ error: 'این کد ملی قبلاً ثبت شده است.' });
        return;
      }
    }

    const id = `user-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();
    const avatarNum = (crypto.randomInt(1, 16));
    db.prepare(
      `INSERT INTO users (
        id, username, password_hash, first_name, last_name, mobile, email, national_code,
        job_title, school_name, avatar_id, custom_avatar_url, role, plan, storage_quota_bytes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'teacher', 'free', ?, ?, ?)`
    ).run(
      id,
      username,
      hashPassword(password),
      firstName,
      lastName,
      mobile,
      email,
      nationalCode,
      'دبیر',
      '',
      `avatar-${avatarNum}`,
      '',
      DEFAULT_USER_QUOTA_BYTES,
      now,
      now
    );

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUserRow;
    const token = createSessionForUser(db, res, id);
    res.status(201).json({ token, user: mapDbUserToAuthUser(db, row) });
  });

  app.post('/api/auth/request-otp', async (req: Request, res: Response) => {
    const body = req.body as { channel?: unknown; target?: unknown };
    const channel = body.channel === 'gmail' ? 'gmail' : 'mobile';

    if (channel === 'mobile') {
      const mobile = normalizeIranMobile(String(body.target ?? ''));
      if (!mobile) {
        res.status(400).json({ error: 'شماره موبایل معتبر نیست. مثال: 09123456789' });
        return;
      }
      const issued = await issueVerificationCode('mobile_login', 'mobile', mobile);
      if (!issued.ok) {
        res.status(429).json({ error: issued.error });
        return;
      }
      res.json({
        ok: true,
        channel: 'mobile',
        target: mobile,
        demoCodeHint: isDemoOtpAllowed(),
        message: isDemoOtpAllowed()
          ? 'کد تایید پیامکی ارسال شد. (تا زمان اتصال پنل پیامک، کد ۹۹۹۹ نیز برای ورود فعال است)'
          : 'کد تایید به شماره موبایل شما پیامک شد.',
      });
      return;
    }

    const email = normalizeEmail(String(body.target ?? ''));
    if (!email || (!email.endsWith('@gmail.com') && !email.endsWith('@googlemail.com') && !email.includes('@'))) {
      res.status(400).json({ error: 'لطفاً نشانی جیمیل معتبر وارد کنید (مثال: name@gmail.com).' });
      return;
    }
    const issued = await issueVerificationCode('gmail_login', 'email', email);
    if (!issued.ok) {
      res.status(429).json({ error: issued.error });
      return;
    }
    res.json({
      ok: true,
      channel: 'gmail',
      target: email,
      demoCodeHint: isDemoOtpAllowed(),
      message: isDemoOtpAllowed()
        ? 'کد تایید به جیمیل شما ارسال شد. (برای ورود سریع می‌توانید کد ۹۹۹۹ را وارد کنید)'
        : 'کد تایید به نشانی جیمیل شما ارسال شد.',
    });
  });

  app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
    const body = req.body as {
      channel?: unknown;
      target?: unknown;
      code?: unknown;
      firstName?: unknown;
      lastName?: unknown;
    };
    const channel = body.channel === 'gmail' ? 'gmail' : 'mobile';
    const rawCode = String(body.code ?? '').trim();

    const target =
      channel === 'mobile'
        ? normalizeIranMobile(String(body.target ?? ''))
        : normalizeEmail(String(body.target ?? ''));

    if (!target) {
      res.status(400).json({ error: channel === 'mobile' ? 'شماره موبایل معتبر نیست.' : 'نشانی جیمیل معتبر نیست.' });
      return;
    }

    const purpose = channel === 'mobile' ? 'mobile_login' : 'gmail_login';
    if (!verifyCode(purpose, target, rawCode)) {
      res.status(401).json({ error: 'کد تایید نادرست یا منقضی شده است.' });
      return;
    }

    let userRow = (
      channel === 'mobile'
        ? db.prepare('SELECT * FROM users WHERE mobile = ? LIMIT 1').get(target)
        : db.prepare('SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1').get(target)
    ) as DbUserRow | undefined;

    let isNewUser = false;
    if (!userRow) {
      isNewUser = true;
      const id = `user-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
      const now = new Date().toISOString();
      const defaultFirst =
        String(body.firstName ?? '').trim().slice(0, 60) ||
        (channel === 'gmail' ? target.split('@')[0].slice(0, 24) : 'همکار');
      const defaultLast = String(body.lastName ?? '').trim().slice(0, 60) || (channel === 'mobile' ? target.slice(-4) : '');
      const baseUsername =
        channel === 'gmail'
          ? target.split('@')[0].replace(/[^a-z0-9._-]/gi, '').toLowerCase().slice(0, 20) || 'teacher'
          : `m${target.slice(-8)}`;
      const uniqueUsername = `${baseUsername}_${crypto.randomBytes(2).toString('hex')}`;
      const avatarNum = crypto.randomInt(1, 16);

      db.prepare(
        `INSERT INTO users (
          id, username, password_hash, first_name, last_name, mobile, email, national_code,
          job_title, school_name, avatar_id, custom_avatar_url, role, plan, storage_quota_bytes, created_at, updated_at
        ) VALUES (?, ?, '', ?, ?, ?, ?, '', 'دبیر', '', ?, '', 'teacher', 'free', ?, ?, ?)`
      ).run(
        id,
        uniqueUsername,
        defaultFirst,
        defaultLast,
        channel === 'mobile' ? target : '',
        channel === 'gmail' ? target : '',
        `avatar-${avatarNum}`,
        DEFAULT_USER_QUOTA_BYTES,
        now,
        now
      );
      userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as DbUserRow;
    }

    const token = createSessionForUser(db, res, userRow.id);
    res.json({
      token,
      user: mapDbUserToAuthUser(db, userRow),
      isNewUser,
    });
  });

  // ---------- PROFILE & CONTACT VERIFICATION ----------
  app.put('/api/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as {
      firstName?: unknown;
      lastName?: unknown;
      username?: unknown;
      nationalCode?: unknown;
      jobTitle?: unknown;
      schoolName?: unknown;
      avatarId?: unknown;
      clearCustomAvatar?: unknown;
    };

    const firstName = String(body.firstName ?? user.firstName).trim().slice(0, 60);
    const lastName = String(body.lastName ?? user.lastName).trim().slice(0, 60);
    const jobTitle = String(body.jobTitle ?? user.jobTitle).trim().slice(0, 80);
    const schoolName = String(body.schoolName ?? user.schoolName).trim().slice(0, 120);

    let username = user.username;
    if (typeof body.username === 'string' && body.username.trim()) {
      const nextU = normalizeUsername(body.username);
      if (!/^[a-z0-9._-]{3,32}$/.test(nextU)) {
        res.status(400).json({ error: 'نام کاربری باید بین ۳ تا ۳۲ کاراکتر انگلیسی مجاز باشد.' });
        return;
      }
      if (nextU !== user.username.toLowerCase()) {
        const dup = db
          .prepare('SELECT id FROM users WHERE LOWER(username) = ? AND id != ?')
          .get(nextU, user.id);
        if (dup) {
          res.status(409).json({ error: 'این نام کاربری توسط کاربر دیگری انتخاب شده است.' });
          return;
        }
        username = nextU;
      }
    }

    let nationalCode = user.nationalCode;
    if (typeof body.nationalCode === 'string') {
      const trimmedNat = body.nationalCode.trim();
      if (trimmedNat === '') {
        nationalCode = '';
      } else {
        const normNat = normalizeNationalCode(trimmedNat);
        if (!normNat) {
          res.status(400).json({ error: 'کد ملی باید دقیقاً ۱۰ رقم باشد.' });
          return;
        }
        const dupNat = db
          .prepare('SELECT id FROM users WHERE national_code = ? AND id != ?')
          .get(normNat, user.id);
        if (dupNat) {
          res.status(409).json({ error: 'این کد ملی قبلاً برای حساب کاربری دیگری ثبت شده است.' });
          return;
        }
        nationalCode = normNat;
      }
    }

    let avatarId = user.avatarId;
    if (typeof body.avatarId === 'string' && /^avatar-(1[0-5]|[1-9])$/.test(body.avatarId)) {
      avatarId = body.avatarId;
    }

    const customAvatarUrl = body.clearCustomAvatar === true ? '' : user.customAvatarUrl;
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE users
       SET first_name = ?, last_name = ?, username = ?, national_code = ?, job_title = ?,
           school_name = ?, avatar_id = ?, custom_avatar_url = ?, updated_at = ?
       WHERE id = ?`
    ).run(firstName, lastName, username, nationalCode, jobTitle, schoolName, avatarId, customAvatarUrl, now, user.id);

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as DbUserRow;
    res.json({ user: mapDbUserToAuthUser(db, updated) });
  });

  app.post('/api/profile/request-contact-code', requireAuth, async (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as { channel?: unknown; target?: unknown };
    const channel = body.channel === 'email' ? 'email' : 'mobile';

    if (channel === 'mobile') {
      const mobile = normalizeIranMobile(String(body.target ?? ''));
      if (!mobile) {
        res.status(400).json({ error: 'شماره موبایل معتبر نیست (مثال: 09123456789).' });
        return;
      }
      const dup = db.prepare('SELECT id FROM users WHERE mobile = ? AND id != ?').get(mobile, user.id);
      if (dup) {
        res.status(409).json({ error: 'این شماره موبایل برای حساب دیگری ثبت شده است.' });
        return;
      }
      const issued = await issueVerificationCode('change_mobile', 'mobile', mobile, user.id);
      if (!issued.ok) {
        res.status(429).json({ error: issued.error });
        return;
      }
      res.json({
        ok: true,
        target: mobile,
        message: isDemoOtpAllowed()
          ? 'کد تایید به شماره موبایل جدید پیامک شد. (کد تست ۹۹۹۹ فعال است)'
          : 'کد تایید به شماره موبایل جدید پیامک شد.',
      });
      return;
    }

    const email = normalizeEmail(String(body.target ?? ''));
    if (!email) {
      res.status(400).json({ error: 'نشانی ایمیل معتبر نیست.' });
      return;
    }
    const dup = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ?')
      .get(email, user.id);
    if (dup) {
      res.status(409).json({ error: 'این ایمیل برای حساب دیگری ثبت شده است.' });
      return;
    }
    const issued = await issueVerificationCode('change_email', 'email', email, user.id);
    if (!issued.ok) {
      res.status(429).json({ error: issued.error });
      return;
    }
    res.json({
      ok: true,
      target: email,
      message: isDemoOtpAllowed()
        ? 'کد تایید به ایمیل جدید ارسال شد. (کد تست ۹۹۹۹ فعال است)'
        : 'کد تایید به ایمیل جدید ارسال شد.',
    });
  });

  app.post('/api/profile/verify-contact-code', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as { channel?: unknown; target?: unknown; code?: unknown };
    const channel = body.channel === 'email' ? 'email' : 'mobile';
    const rawCode = String(body.code ?? '').trim();

    if (channel === 'mobile') {
      const mobile = normalizeIranMobile(String(body.target ?? ''));
      if (!mobile) {
        res.status(400).json({ error: 'شماره موبایل معتبر نیست.' });
        return;
      }
      if (!verifyCode('change_mobile', mobile, rawCode)) {
        res.status(401).json({ error: 'کد تایید نادرست یا منقضی شده است.' });
        return;
      }
      const dup = db.prepare('SELECT id FROM users WHERE mobile = ? AND id != ?').get(mobile, user.id);
      if (dup) {
        res.status(409).json({ error: 'این شماره موبایل برای حساب دیگری ثبت شده است.' });
        return;
      }
      db.prepare('UPDATE users SET mobile = ?, updated_at = ? WHERE id = ?').run(
        mobile,
        new Date().toISOString(),
        user.id
      );
      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as DbUserRow;
      res.json({ user: mapDbUserToAuthUser(db, updated), message: 'شماره موبایل با موفقیت تایید و ذخیره شد.' });
      return;
    }

    const email = normalizeEmail(String(body.target ?? ''));
    if (!email) {
      res.status(400).json({ error: 'نشانی ایمیل معتبر نیست.' });
      return;
    }
    if (!verifyCode('change_email', email, rawCode)) {
      res.status(401).json({ error: 'کد تایید نادرست یا منقضی شده است.' });
      return;
    }
    const dup = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ?')
      .get(email, user.id);
    if (dup) {
      res.status(409).json({ error: 'این ایمیل برای حساب دیگری ثبت شده است.' });
      return;
    }
    db.prepare('UPDATE users SET email = ?, updated_at = ? WHERE id = ?').run(
      email,
      new Date().toISOString(),
      user.id
    );
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as DbUserRow;
    res.json({ user: mapDbUserToAuthUser(db, updated), message: 'ایمیل با موفقیت تایید و ذخیره شد.' });
  });

  app.post('/api/profile/password', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as { currentPassword?: unknown; newPassword?: unknown };
    const currentPassword = String(body.currentPassword ?? '');
    const newPassword = String(body.newPassword ?? '');

    if (newPassword.length < 6) {
      res.status(400).json({ error: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' });
      return;
    }

    const userRow = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as {
      password_hash: string;
    };
    if (userRow?.password_hash && !verifyPassword(currentPassword, userRow.password_hash)) {
      res.status(401).json({ error: 'رمز عبور فعلی صحیح نیست.' });
      return;
    }

    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      hashPassword(newPassword),
      new Date().toISOString(),
      user.id
    );
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as DbUserRow;
    res.json({ user: mapDbUserToAuthUser(db, updated), message: 'رمز عبور با موفقیت به‌روزرسانی شد.' });
  });

  // ---------- COLLEAGUE SHARING BY NATIONAL CODE ----------
  app.get('/api/shares', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;

    const mapShare = (r: {
      id: string;
      owner_user_id: string;
      owner_first?: string;
      owner_last?: string;
      owner_username?: string;
      owner_nat?: string;
      target_national_code: string;
      target_first?: string;
      target_last?: string;
      target_username?: string;
      scope: string;
      exam_id: string | null;
      exam_title: string | null;
      created_at: string;
    }): ColleagueShareRecord => ({
      id: r.id,
      ownerUserId: r.owner_user_id,
      ownerName:
        [r.owner_first, r.owner_last].filter(Boolean).join(' ').trim() || r.owner_username || 'همکار',
      ownerNationalCode: r.owner_nat || '',
      targetNationalCode: r.target_national_code,
      targetUserName:
        [r.target_first, r.target_last].filter(Boolean).join(' ').trim() ||
        r.target_username ||
        'در انتظار ثبت کد ملی توسط همکار',
      scope: r.scope === 'exam' ? 'exam' : 'all',
      examId: r.exam_id,
      examTitle: r.exam_title,
      createdAt: r.created_at,
    });

    const outgoingRows = db
      .prepare(
        `SELECT cs.*,
                o.first_name AS owner_first, o.last_name AS owner_last, o.username AS owner_username, o.national_code AS owner_nat,
                t.first_name AS target_first, t.last_name AS target_last, t.username AS target_username,
                e.title AS exam_title
         FROM colleague_shares cs
         LEFT JOIN users o ON o.id = cs.owner_user_id
         LEFT JOIN users t ON t.national_code = cs.target_national_code AND t.national_code != ''
         LEFT JOIN exams e ON e.id = cs.exam_id
         WHERE cs.owner_user_id = ?
         ORDER BY cs.created_at DESC`
      )
      .all(user.id) as Parameters<typeof mapShare>[0][];

    const incomingRows = user.nationalCode
      ? (db
          .prepare(
            `SELECT cs.*,
                    o.first_name AS owner_first, o.last_name AS owner_last, o.username AS owner_username, o.national_code AS owner_nat,
                    t.first_name AS target_first, t.last_name AS target_last, t.username AS target_username,
                    e.title AS exam_title
             FROM colleague_shares cs
             LEFT JOIN users o ON o.id = cs.owner_user_id
             LEFT JOIN users t ON t.national_code = cs.target_national_code AND t.national_code != ''
             LEFT JOIN exams e ON e.id = cs.exam_id
             WHERE cs.target_national_code = ?
             ORDER BY cs.created_at DESC`
          )
          .all(user.nationalCode) as Parameters<typeof mapShare>[0][])
      : [];

    res.json({
      outgoing: outgoingRows.map(mapShare),
      incoming: incomingRows.map(mapShare),
    });
  });

  app.post('/api/shares', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as {
      targetNationalCode?: unknown;
      scope?: unknown;
      examId?: unknown;
    };

    const targetNationalCode = normalizeNationalCode(String(body.targetNationalCode ?? ''));
    if (!targetNationalCode) {
      res.status(400).json({ error: 'کد ملی همکار باید دقیقاً ۱۰ رقم باشد.' });
      return;
    }
    if (user.nationalCode && targetNationalCode === user.nationalCode) {
      res.status(400).json({ error: 'نمی‌توانید کد ملی خودتان را به عنوان همکار ثبت کنید.' });
      return;
    }

    const scope: 'all' | 'exam' = body.scope === 'exam' ? 'exam' : 'all';
    let examId: string | null = null;
    if (scope === 'exam') {
      examId = String(body.examId ?? '').trim();
      if (!examId) {
        res.status(400).json({ error: 'لطفاً آزمون مورد نظر برای اشتراک‌گذاری را انتخاب کنید.' });
        return;
      }
      const examRow = db
        .prepare('SELECT id, owner_user_id FROM exams WHERE id = ?')
        .get(examId) as { id: string; owner_user_id: string } | undefined;
      if (!examRow || (examRow.owner_user_id !== user.id && user.role !== 'super_admin')) {
        res.status(403).json({ error: 'شما فقط می‌توانید آزمون‌های شخصی خودتان را به اشتراک بگذارید.' });
        return;
      }
    }

    const dup = db
      .prepare(
        `SELECT id FROM colleague_shares
         WHERE owner_user_id = ? AND target_national_code = ? AND scope = ? AND COALESCE(exam_id, '') = COALESCE(?, '')`
      )
      .get(user.id, targetNationalCode, scope, examId);
    if (dup) {
      res.status(409).json({ error: 'این دسترسی قبلاً برای این کد ملی ثبت شده است.' });
      return;
    }

    const id = `share-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO colleague_shares (id, owner_user_id, target_national_code, scope, exam_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, user.id, targetNationalCode, scope, examId, now);

    res.status(201).json({ ok: true, id });
  });

  app.delete('/api/shares/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const share = db
      .prepare('SELECT id, owner_user_id FROM colleague_shares WHERE id = ?')
      .get(req.params.id) as { id: string; owner_user_id: string } | undefined;
    if (!share) {
      res.status(404).json({ error: 'مورد اشتراک‌گذاری یافت نشد.' });
      return;
    }
    if (share.owner_user_id !== user.id && user.role !== 'super_admin') {
      res.status(403).json({ error: 'شما مجاز به لغو این دسترسی نیستید.' });
      return;
    }
    db.prepare('DELETE FROM colleague_shares WHERE id = ?').run(share.id);
    res.json({ deleted: true });
  });

  // ---------- USER UPLOAD STORAGE (100 MB QUOTA) ----------
  app.get('/api/uploads', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const isAdmin = user.role === 'super_admin';
    const rawTeacherId = String(req.query.teacherId ?? '').trim();
    const targetUserId = isAdmin
      ? (rawTeacherId && rawTeacherId !== 'all' ? rawTeacherId : null)
      : user.id;

    const userNameMap = new Map<string, string>();
    const teachers: Array<{ id: string; fullName: string; username?: string }> = [];
    if (isAdmin) {
      const userRows = db
        .prepare('SELECT id, username, first_name, last_name FROM users ORDER BY created_at ASC')
        .all() as Array<{ id: string; username: string; first_name: string; last_name: string }>;
      for (const u of userRows) {
        const fn = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || 'کاربر';
        userNameMap.set(u.id, fn);
        teachers.push({ id: u.id, fullName: fn, username: u.username });
      }
    } else {
      userNameMap.set(user.id, user.fullName || user.username || 'کاربر');
    }

    const uploadRows = targetUserId
      ? (db
          .prepare('SELECT * FROM user_uploads WHERE user_id = ? ORDER BY created_at DESC')
          .all(targetUserId) as Array<{
          id: string;
          user_id: string;
          original_name: string;
          mime_type: string;
          size_bytes: number;
          category: string;
          created_at: string;
        }>)
      : (db
          .prepare('SELECT * FROM user_uploads ORDER BY created_at DESC')
          .all() as Array<{
          id: string;
          user_id: string;
          original_name: string;
          mime_type: string;
          size_bytes: number;
          category: string;
          created_at: string;
        }>);

    const files: UploadedMediaItem[] = uploadRows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      ownerName: userNameMap.get(r.user_id) || 'کاربر',
      originalName: r.original_name,
      mimeType: r.mime_type,
      sizeBytes: r.size_bytes,
      category: r.category === 'avatar' ? 'avatar' : r.category === 'document' ? 'document' : 'image',
      url: `/api/uploads/${encodeURIComponent(r.id)}/file`,
      createdAt: r.created_at,
    }));

    const storage = computeUserStorage(db, user.id, user.role, user.storageQuotaBytes);

    // Collect embedded images inside exams (questions, page images, header logos)
    const examImages: ExamImageAsset[] = [];
    const examRows = targetUserId
      ? (db
          .prepare('SELECT id, title, owner_user_id, header_json FROM exams WHERE owner_user_id = ? ORDER BY updated_at DESC')
          .all(targetUserId) as Array<{ id: string; title: string; owner_user_id: string; header_json: string }>)
      : (db
          .prepare('SELECT id, title, owner_user_id, header_json FROM exams ORDER BY updated_at DESC')
          .all() as Array<{ id: string; title: string; owner_user_id: string; header_json: string }>);

    const examMetaMap = new Map<string, { title: string; ownerUserId: string; ownerName: string }>();
    for (const ex of examRows) {
      const ownerId = ex.owner_user_id || '';
      const ownerName = userNameMap.get(ownerId) || 'کاربر';
      examMetaMap.set(ex.id, {
        title: ex.title || 'آزمون بدون عنوان',
        ownerUserId: ownerId,
        ownerName,
      });
      try {
        const hdr = JSON.parse(ex.header_json || '{}') as {
          logoDataUrl?: string;
          pageImages?: Array<{ id?: string; name?: string; sizeBytes?: number; dataUrl?: string }>;
        };
        if (hdr.logoDataUrl && hdr.logoDataUrl.includes(',')) {
          const b64 = hdr.logoDataUrl.split(',')[1] || '';
          const sz = Math.floor((b64.length * 3) / 4);
          examImages.push({
            sourceType: 'logo',
            examId: ex.id,
            examTitle: ex.title || 'آزمون بدون عنوان',
            ownerUserId: ownerId,
            ownerName,
            imageId: 'header-logo',
            imageIndex: 0,
            name: 'لوگوی سربرگ آزمون',
            sizeBytes: sz,
            dataUrl: hdr.logoDataUrl,
          });
        }
        if (Array.isArray(hdr.pageImages)) {
          hdr.pageImages.forEach((img, idx) => {
            if (!img?.dataUrl) return;
            const b64 = img.dataUrl.includes(',') ? img.dataUrl.split(',')[1] : '';
            const sz = Number(img.sizeBytes) || Math.floor((b64.length * 3) / 4);
            examImages.push({
              sourceType: 'page',
              examId: ex.id,
              examTitle: ex.title || 'آزمون بدون عنوان',
              ownerUserId: ownerId,
              ownerName,
              imageId: img.id || `page-img-${idx}`,
              imageIndex: idx,
              name: img.name || `تصویر صفحه ${idx + 1}`,
              sizeBytes: sz,
              dataUrl: img.dataUrl,
            });
          });
        }
      } catch {
        // ignore malformed header JSON
      }
    }

    const qRows = targetUserId
      ? (db
          .prepare(
            `SELECT q.id, q.exam_id, q.sort_order, q.images_json, q.prompt, q.code_block, q.options_json, q.after_images_text, q.tables_json, q.body_html
             FROM questions q
             INNER JOIN exams e ON e.id = q.exam_id
             WHERE e.owner_user_id = ?
             ORDER BY e.updated_at DESC, q.sort_order ASC`
          )
          .all(targetUserId) as Array<{
            id: string;
            exam_id: string;
            sort_order: number;
            images_json: string;
            prompt?: string;
            code_block?: string;
            options_json?: string;
            after_images_text?: string;
            tables_json?: string;
            body_html?: string;
          }>)
      : (db
          .prepare(
            `SELECT q.id, q.exam_id, q.sort_order, q.images_json, q.prompt, q.code_block, q.options_json, q.after_images_text, q.tables_json, q.body_html
             FROM questions q
             INNER JOIN exams e ON e.id = q.exam_id
             ORDER BY e.updated_at DESC, q.sort_order ASC`
          )
          .all() as Array<{
            id: string;
            exam_id: string;
            sort_order: number;
            images_json: string;
            prompt?: string;
            code_block?: string;
            options_json?: string;
            after_images_text?: string;
            tables_json?: string;
            body_html?: string;
          }>);

    const seenExamImgData = new Set<string>(
      examImages.map((im) => (isAdmin ? `${im.ownerUserId || ''}:${im.dataUrl}` : im.dataUrl))
    );
    const pushExamInline = (
      qr: (typeof qRows)[number],
      du: string,
      name: string,
      imageId: string,
      imageIndex: number,
      explicitSize?: number
    ) => {
      const trimmed = du.trim();
      const meta = examMetaMap.get(qr.exam_id);
      const dedupKey = isAdmin ? `${meta?.ownerUserId || ''}:${trimmed}` : trimmed;
      if (!/^data:image\//i.test(trimmed) || seenExamImgData.has(dedupKey)) return;
      seenExamImgData.add(dedupKey);
      const b64 = trimmed.includes(',') ? trimmed.split(',')[1] : '';
      const sz = explicitSize || Math.floor((b64.length * 3) / 4);
      examImages.push({
        sourceType: 'question',
        examId: qr.exam_id,
        examTitle: meta?.title || 'آزمون',
        ownerUserId: meta?.ownerUserId,
        ownerName: meta?.ownerName,
        questionId: qr.id,
        questionOrder: (Number(qr.sort_order) || 0) + 1,
        imageId,
        imageIndex,
        name,
        sizeBytes: sz,
        dataUrl: trimmed,
      });
    };

    for (const qr of qRows) {
      if (qr.images_json && qr.images_json !== '[]') {
        try {
          const imgs = JSON.parse(qr.images_json) as Array<{
            id?: string;
            name?: string;
            sizeBytes?: number;
            dataUrl?: string;
          }>;
          if (Array.isArray(imgs)) {
            imgs.forEach((img, idx) => {
              if (!img?.dataUrl) return;
              pushExamInline(
                qr,
                img.dataUrl,
                img.name || `تصویر سوال ${(Number(qr.sort_order) || 0) + 1}`,
                img.id || `q-img-${idx}`,
                idx,
                Number(img.sizeBytes) || undefined
              );
            });
          }
        } catch {
          // ignore
        }
      }
      const rawFields = [
        qr.prompt || '',
        qr.code_block || '',
        qr.options_json || '',
        qr.after_images_text || '',
        qr.tables_json || '',
        qr.body_html || '',
      ];
      let inlineIdx = 0;
      for (const f of rawFields) {
        if (!f) continue;
        const tokRx = /\{\{\s*IMG:\s*\d+\s*:\s*(data:image\/[^}]+)\s*\}\}/gi;
        let tm: RegExpExecArray | null;
        while ((tm = tokRx.exec(f)) !== null) {
          pushExamInline(qr, tm[1], 'تصویر جدول / درون‌متنی', `inline-${inlineIdx}`, inlineIdx);
          inlineIdx++;
        }
        const srcRx = /src=["'](data:image\/[^"']+)["']/gi;
        let sm: RegExpExecArray | null;
        while ((sm = srcRx.exec(f)) !== null) {
          pushExamInline(qr, sm[1], `تصویر سوال ${(Number(qr.sort_order) || 0) + 1}`, `html-${inlineIdx}`, inlineIdx);
          inlineIdx++;
        }
      }
    }

    res.json({
      files,
      examImages,
      storage,
      ...(isAdmin ? { teachers } : {}),
    });
  });

  app.delete('/api/uploads/exam-image', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as {
      sourceType?: 'question' | 'page' | 'logo';
      examId?: string;
      questionId?: string;
      imageId?: string;
      imageIndex?: number;
    };

    const examId = String(body.examId ?? '').trim();
    if (!examId) {
      res.status(400).json({ error: 'شناسه آزمون نامعتبر است.' });
      return;
    }

    const examRow = db
      .prepare('SELECT id, owner_user_id, header_json FROM exams WHERE id = ?')
      .get(examId) as { id: string; owner_user_id: string; header_json: string } | undefined;
    if (!examRow) {
      res.status(404).json({ error: 'آزمون یافت نشد.' });
      return;
    }
    if (examRow.owner_user_id !== user.id && user.role !== 'super_admin') {
      res.status(403).json({ error: 'شما مجاز به حذف تصویر این آزمون نیستید.' });
      return;
    }

    const now = new Date().toISOString();
    if (body.sourceType === 'logo') {
      try {
        const hdr = JSON.parse(examRow.header_json || '{}') as Record<string, unknown>;
        hdr.logoDataUrl = '';
        db.prepare('UPDATE exams SET header_json = ?, updated_at = ? WHERE id = ?').run(
          JSON.stringify(hdr),
          now,
          examRow.id
        );
      } catch {
        res.status(400).json({ error: 'خطا در بروزرسانی سربرگ آزمون.' });
        return;
      }
    } else if (body.sourceType === 'page') {
      try {
        const hdr = JSON.parse(examRow.header_json || '{}') as { pageImages?: Array<{ id?: string }> };
        const arr = Array.isArray(hdr.pageImages) ? hdr.pageImages : [];
        const nextArr = arr.filter((img, idx) =>
          body.imageId ? img?.id !== body.imageId : idx !== Number(body.imageIndex)
        );
        hdr.pageImages = nextArr;
        db.prepare('UPDATE exams SET header_json = ?, updated_at = ? WHERE id = ?').run(
          JSON.stringify(hdr),
          now,
          examRow.id
        );
      } catch {
        res.status(400).json({ error: 'خطا در حذف تصویر صفحه.' });
        return;
      }
    } else if (body.sourceType === 'question' && body.questionId) {
      const qRow = db
        .prepare('SELECT id, images_json FROM questions WHERE id = ? AND exam_id = ?')
        .get(String(body.questionId), examRow.id) as { id: string; images_json: string } | undefined;
      if (!qRow) {
        res.status(404).json({ error: 'سوال مورد نظر یافت نشد.' });
        return;
      }
      try {
        const arr = JSON.parse(qRow.images_json || '[]') as Array<{ id?: string }>;
        const nextArr = Array.isArray(arr)
          ? arr.filter((img, idx) =>
              body.imageId && img?.id ? img.id !== body.imageId : idx !== Number(body.imageIndex)
            )
          : [];
        db.prepare('UPDATE questions SET images_json = ? WHERE id = ?').run(JSON.stringify(nextArr), qRow.id);
        db.prepare('UPDATE exams SET updated_at = ? WHERE id = ?').run(now, examRow.id);
      } catch {
        res.status(400).json({ error: 'خطا در حذف تصویر سوال.' });
        return;
      }
    } else {
      res.status(400).json({ error: 'درخواست حذف تصویر ناقص است.' });
      return;
    }

    const storage = computeUserStorage(db, user.id, user.role, user.storageQuotaBytes);
    res.json({ deleted: true, storage });
  });

  app.post('/api/uploads', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as {
      fileName?: unknown;
      mimeType?: unknown;
      dataBase64?: unknown;
      category?: unknown;
    };

    const rawB64 = String(body.dataBase64 ?? '')
      .trim()
      .replace(/^data:[^;]+;base64,/i, '')
      .replace(/\s+/g, '');
    if (!rawB64 || !/^[A-Za-z0-9+/=]+$/.test(rawB64)) {
      res.status(400).json({ error: 'فایل ارسالی نامعتبر است.' });
      return;
    }

    const buf = Buffer.from(rawB64, 'base64');
    if (buf.length === 0 || buf.length > MAX_SINGLE_UPLOAD_BYTES) {
      res.status(400).json({ error: 'حجم هر فایل آپلودی باید کمتر از ۱۰ مگابایت باشد.' });
      return;
    }

    const detected = detectFileMagicAndExt(buf, String(body.mimeType ?? ''));
    if (!detected) {
      res.status(400).json({ error: 'فقط تصاویر استاندارد (PNG, JPG, WebP, GIF) یا فایل PDF مجاز هستند.' });
      return;
    }

    const storage = computeUserStorage(db, user.id, user.role, user.storageQuotaBytes);
    if (!storage.isUnlimited && storage.usedBytes + buf.length > storage.quotaBytes) {
      const limitMb = Math.round(storage.quotaBytes / (1024 * 1024));
      res.status(413).json({
        error: `سقف فضای آپلود شما (${limitMb} مگابایت) پر شده است. لطفاً برخی فایل‌ها یا تصاویر قدیمی را حذف کنید.`,
      });
      return;
    }

    const safeUserDirName = user.id.replace(/[^a-zA-Z0-9_-]/g, '');
    const userFolder = path.resolve(uploadsDir, safeUserDirName);
    if (!userFolder.startsWith(path.resolve(uploadsDir) + path.sep)) {
      res.status(400).json({ error: 'مسیر ذخیره‌سازی نامعتبر است.' });
      return;
    }
    if (!fs.existsSync(userFolder)) {
      fs.mkdirSync(userFolder, { recursive: true });
    }

    const fileId = `up-${Date.now()}-${crypto.randomBytes(5).toString('hex')}`;
    const storedName = `${safeUserDirName}/${fileId}.${detected.ext}`;
    const absPath = path.resolve(uploadsDir, storedName);
    if (!absPath.startsWith(path.resolve(uploadsDir) + path.sep)) {
      res.status(400).json({ error: 'مسیر فایل نامعتبر است.' });
      return;
    }

    fs.writeFileSync(absPath, buf);

    const originalName =
      String(body.fileName ?? `file.${detected.ext}`)
        .replace(/[^\p{L}\p{N}._\-\s]/gu, '')
        .trim()
        .slice(0, 120) || `file.${detected.ext}`;
    const category =
      body.category === 'avatar' && detected.mime.startsWith('image/')
        ? 'avatar'
        : detected.mime === 'application/pdf'
          ? 'document'
          : 'image';
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO user_uploads (id, user_id, original_name, stored_name, mime_type, size_bytes, category, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(fileId, user.id, originalName, storedName, detected.mime, buf.length, category, now);

    const fileUrl = `/api/uploads/${encodeURIComponent(fileId)}/file`;
    let updatedUser: AuthUser | undefined;
    if (category === 'avatar') {
      db.prepare('UPDATE users SET custom_avatar_url = ?, updated_at = ? WHERE id = ?').run(
        fileUrl,
        now,
        user.id
      );
      const uRow = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as DbUserRow;
      updatedUser = mapDbUserToAuthUser(db, uRow);
    }

    const nextStorage = computeUserStorage(db, user.id, user.role, user.storageQuotaBytes);
    res.status(201).json({
      file: {
        id: fileId,
        userId: user.id,
        originalName,
        mimeType: detected.mime,
        sizeBytes: buf.length,
        category,
        url: fileUrl,
        createdAt: now,
      } satisfies UploadedMediaItem,
      storage: nextStorage,
      ...(updatedUser ? { user: updatedUser } : {}),
    });
  });

  app.get('/api/uploads/:id/file', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const row = db
      .prepare('SELECT * FROM user_uploads WHERE id = ?')
      .get(req.params.id) as
      | { id: string; user_id: string; stored_name: string; mime_type: string; category: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'فایل یافت نشد.' });
      return;
    }

    const canView =
      row.user_id === user.id || user.role === 'super_admin' || row.category === 'avatar';
    if (!canView) {
      res.status(403).json({ error: 'دسترسی به این فایل مجاز نیست.' });
      return;
    }

    const absPath = path.resolve(uploadsDir, row.stored_name);
    if (!absPath.startsWith(path.resolve(uploadsDir) + path.sep) || !fs.existsSync(absPath)) {
      res.status(404).json({ error: 'فایل در سرور یافت نشد.' });
      return;
    }

    res.setHeader('Content-Type', row.mime_type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader('Cache-Control', 'private, max-age=604800, immutable');
    res.sendFile(absPath, { etag: true, lastModified: true });
  });

  app.get('/api/uploads/:id/data', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const row = db
      .prepare('SELECT * FROM user_uploads WHERE id = ?')
      .get(req.params.id) as
      | { id: string; user_id: string; stored_name: string; mime_type: string; category: string; original_name: string; size_bytes: number }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'فایل یافت نشد.' });
      return;
    }
    const canView =
      row.user_id === user.id || user.role === 'super_admin' || row.category === 'avatar';
    if (!canView) {
      res.status(403).json({ error: 'دسترسی به این فایل مجاز نیست.' });
      return;
    }
    const absPath = path.resolve(uploadsDir, row.stored_name);
    if (!absPath.startsWith(path.resolve(uploadsDir) + path.sep) || !fs.existsSync(absPath)) {
      res.status(404).json({ error: 'فایل در سرور یافت نشد.' });
      return;
    }
    const buf = fs.readFileSync(absPath);
    res.json({
      id: row.id,
      originalName: row.original_name,
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes,
      dataUrl: `data:${row.mime_type};base64,${buf.toString('base64')}`,
    });
  });

  app.delete('/api/uploads/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const row = db
      .prepare('SELECT * FROM user_uploads WHERE id = ?')
      .get(req.params.id) as { id: string; user_id: string; stored_name: string } | undefined;
    if (!row) {
      res.status(404).json({ error: 'فایل یافت نشد.' });
      return;
    }
    if (row.user_id !== user.id && user.role !== 'super_admin') {
      res.status(403).json({ error: 'شما مجاز به حذف این فایل نیستید.' });
      return;
    }

    const absPath = path.resolve(uploadsDir, row.stored_name);
    if (absPath.startsWith(path.resolve(uploadsDir) + path.sep) && fs.existsSync(absPath)) {
      try {
        fs.unlinkSync(absPath);
      } catch {
        // ignore fs unlink errors
      }
    }

    db.prepare('DELETE FROM user_uploads WHERE id = ?').run(row.id);
    // Clear custom avatar URL if it referenced this deleted upload
    const targetUrl = `/api/uploads/${encodeURIComponent(row.id)}/file`;
    db.prepare(`UPDATE users SET custom_avatar_url = '' WHERE id = ? AND custom_avatar_url = ?`).run(
      row.user_id,
      targetUrl
    );

    const storage = computeUserStorage(db, user.id, user.role, user.storageQuotaBytes);
    res.json({ deleted: true, storage });
  });

  // ---------- SUPER ADMIN ROUTES ----------
  app.get('/api/admin/overview', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const userRows = db.prepare('SELECT * FROM users ORDER BY created_at DESC').all() as DbUserRow[];
    const examCountStmt = db.prepare('SELECT COUNT(*) AS c FROM exams WHERE owner_user_id = ?');
    const qCountStmt = db.prepare(
      'SELECT COUNT(*) AS c FROM questions q INNER JOIN exams e ON e.id = q.exam_id WHERE e.owner_user_id = ?'
    );
    const bankCountStmt = db.prepare('SELECT COUNT(*) AS c FROM question_bank WHERE owner_user_id = ?');
    const upCountStmt = db.prepare('SELECT COUNT(*) AS c FROM user_uploads WHERE user_id = ?');
    const examUsageStmt = db.prepare('SELECT COALESCE(SUM(usage_count), 0) AS c FROM exams WHERE owner_user_id = ?');
    const bankUsageStmt = db.prepare('SELECT COALESCE(SUM(usage_count), 0) AS c FROM question_bank WHERE owner_user_id = ?');

    let totalStorageBytes = 0;
    const users: AdminUserSummary[] = userRows.map((ur) => {
      const mapped = mapDbUserToAuthUser(db, ur);
      totalStorageBytes += mapped.storageUsedBytes;
      const exUsage = Number((examUsageStmt.get(ur.id) as { c: number })?.c) || 0;
      const bkUsage = Number((bankUsageStmt.get(ur.id) as { c: number })?.c) || 0;
      return {
        ...mapped,
        examCount: Number((examCountStmt.get(ur.id) as { c: number })?.c) || 0,
        questionCount: Number((qCountStmt.get(ur.id) as { c: number })?.c) || 0,
        bankQuestionCount: Number((bankCountStmt.get(ur.id) as { c: number })?.c) || 0,
        uploadsCount: Number((upCountStmt.get(ur.id) as { c: number })?.c) || 0,
        totalUsageCount: exUsage + bkUsage,
      };
    });

    const allExams = getAccessibleExamsForUser(db, req.authUser!, { scope: 'all' });
    const publicExams = allExams.filter((e) => e.isPublic);
    const totalQuestionsRow = db.prepare('SELECT COUNT(*) AS c FROM questions').get() as { c: number };

    const bankRows = db
      .prepare(
        `SELECT qb.id, qb.category, qb.prompt, qb.score, qb.owner_user_id, qb.is_public,
                COALESCE(qb.usage_count, 0) AS usage_count, qb.created_at,
                u.first_name, u.last_name, u.username, u.plan AS owner_plan, u.role AS owner_role
         FROM question_bank qb
         LEFT JOIN users u ON u.id = qb.owner_user_id
         ORDER BY qb.usage_count DESC, qb.created_at DESC
         LIMIT 500`
      )
      .all() as Array<{
      id: string;
      category: string;
      prompt: string;
      score: string;
      owner_user_id: string;
      is_public: number;
      usage_count: number;
      created_at: string;
      first_name?: string;
      last_name?: string;
      username?: string;
      owner_plan?: string;
      owner_role?: string;
    }>;

    const allBankQuestions: AdminBankQuestionSummary[] = bankRows.map((br) => {
      const ownerRole: UserRole = br.owner_role === 'super_admin' ? 'super_admin' : 'teacher';
      const ownerPlan: UserPlan =
        ownerRole === 'super_admin'
          ? 'vip'
          : br.owner_plan === 'vip'
            ? 'vip'
            : br.owner_plan === 'pro'
              ? 'pro'
              : 'free';
      const ownerName =
        [br.first_name, br.last_name].filter(Boolean).join(' ').trim() || br.username || 'مدیر سامانه';
      return {
        id: br.id,
        category: br.category || 'عمومی',
        prompt: br.prompt || '',
        score: br.score || '۰',
        ownerUserId: br.owner_user_id,
        ownerName,
        ownerPlan,
        ownerRole,
        isPublic: Number(br.is_public) === 1,
        usageCount: Number(br.usage_count) || 0,
        createdAt: br.created_at,
      };
    });

    const payload: AdminOverviewPayload = {
      stats: {
        totalUsers: users.length,
        totalExams: allExams.length,
        totalQuestions: Number(totalQuestionsRow?.c) || 0,
        publicExamsCount: publicExams.length,
        totalStorageBytes,
      },
      users,
      publicExams,
      allExams,
      allBankQuestions,
    };
    res.json(payload);
  });

  app.get('/api/admin/users/:id/content', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const targetUserRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as
      | DbUserRow
      | undefined;
    if (!targetUserRow) {
      res.status(404).json({ error: 'کاربر یافت نشد.' });
      return;
    }
    const targetUser = mapDbUserToAuthUser(db, targetUserRow);
    const exams = getAccessibleExamsForUser(db, req.authUser!, {
      scope: 'all',
      ownerId: targetUser.id,
    });
    const bankItems = db
      .prepare(
        'SELECT id, category, prompt, score, option_style, COALESCE(usage_count, 0) AS usage_count, created_at FROM question_bank WHERE owner_user_id = ? ORDER BY usage_count DESC, created_at DESC'
      )
      .all(targetUser.id);
    const uploads = db
      .prepare('SELECT id, original_name, mime_type, size_bytes, category, created_at FROM user_uploads WHERE user_id = ? ORDER BY created_at DESC')
      .all(targetUser.id);

    res.json({ user: targetUser, exams, bankItems, uploads });
  });

  app.patch('/api/admin/users/:id', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const targetRow = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as
      | DbUserRow
      | undefined;
    if (!targetRow) {
      res.status(404).json({ error: 'کاربر یافت نشد.' });
      return;
    }

    const body = req.body as { plan?: unknown; storageQuotaMb?: unknown };
    const nextPlan: UserPlan =
      body.plan === 'vip'
        ? 'vip'
        : body.plan === 'pro'
          ? 'pro'
          : body.plan === 'free'
            ? 'free'
            : targetRow.plan === 'vip'
              ? 'vip'
              : targetRow.plan === 'pro'
                ? 'pro'
                : 'free';
    let nextQuota = getDefaultQuotaBytesForPlan(nextPlan);
    if (typeof body.storageQuotaMb === 'number' && Number.isFinite(body.storageQuotaMb)) {
      const clampedMb = Math.min(10240, Math.max(10, Math.round(body.storageQuotaMb)));
      nextQuota = clampedMb * 1024 * 1024;
    }

    db.prepare('UPDATE users SET plan = ?, storage_quota_bytes = ?, updated_at = ? WHERE id = ?').run(
      nextPlan,
      nextQuota,
      new Date().toISOString(),
      targetRow.id
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(targetRow.id) as DbUserRow;
    res.json({ user: mapDbUserToAuthUser(db, updated) });
  });

  app.patch('/api/admin/exams/:id/visibility', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const body = req.body as { isPublic?: unknown };
    const isPublic = body.isPublic === true ? 1 : 0;
    const result = db
      .prepare('UPDATE exams SET is_public = ?, updated_at = ? WHERE id = ?')
      .run(isPublic, new Date().toISOString(), req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'آزمون یافت نشد.' });
      return;
    }
    res.json({ ok: true, isPublic: isPublic === 1 });
  });

  app.post('/api/admin/exams/bulk', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const body = req.body as { action?: unknown; examIds?: unknown };
    const action = typeof body.action === 'string' ? body.action.trim() : '';
    const rawIds = Array.isArray(body.examIds) ? body.examIds : [];
    const examIds = Array.from(
      new Set(rawIds.map((id) => String(id || '').trim()).filter(Boolean))
    );
    if (examIds.length === 0) {
      res.status(400).json({ error: 'هیچ آزمونی انتخاب نشده است.' });
      return;
    }
    if (!['make_public', 'make_private', 'delete'].includes(action)) {
      res.status(400).json({ error: 'عملیات گروهی نامعتبر است.' });
      return;
    }

    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      if (action === 'make_public' || action === 'make_private') {
        const val = action === 'make_public' ? 1 : 0;
        const stmt = db.prepare('UPDATE exams SET is_public = ?, updated_at = ? WHERE id = ?');
        let updated = 0;
        for (const id of examIds) {
          updated += stmt.run(val, now, id).changes;
        }
        return updated;
      } else {
        const delQ = db.prepare('DELETE FROM questions WHERE exam_id = ?');
        const delS = db.prepare('DELETE FROM colleague_shares WHERE exam_id = ?');
        const delE = db.prepare('DELETE FROM exams WHERE id = ?');
        let deleted = 0;
        for (const id of examIds) {
          delQ.run(id);
          delS.run(id);
          deleted += delE.run(id).changes;
        }
        return deleted;
      }
    });

    const affected = tx();
    res.json({ ok: true, action, affected });
  });

  app.post('/api/exams/bulk-delete', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as { examIds?: unknown };
    const rawIds = Array.isArray(body.examIds) ? body.examIds : [];
    const examIds = Array.from(
      new Set(rawIds.map((id) => String(id || '').trim()).filter(Boolean))
    );
    if (examIds.length === 0) {
      res.status(400).json({ error: 'هیچ آزمونی انتخاب نشده است.' });
      return;
    }
    const tx = db.transaction(() => {
      const checkStmt = db.prepare('SELECT id, owner_user_id FROM exams WHERE id = ?');
      const delQ = db.prepare('DELETE FROM questions WHERE exam_id = ?');
      const delS = db.prepare('DELETE FROM colleague_shares WHERE exam_id = ?');
      const delE = db.prepare('DELETE FROM exams WHERE id = ?');
      let deleted = 0;
      for (const id of examIds) {
        const row = checkStmt.get(id) as { id: string; owner_user_id: string } | undefined;
        if (!row) continue;
        if (row.owner_user_id !== user.id && user.role !== 'super_admin') continue;
        delQ.run(id);
        delS.run(id);
        deleted += delE.run(id).changes;
      }
      return deleted;
    });
    const affected = tx();
    res.json({ ok: true, affected });
  });

  app.post('/api/admin/public-banks', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body as { title?: unknown; courseName?: unknown };
    const title = String(body.title ?? '').trim().slice(0, 160);
    if (!title) {
      res.status(400).json({ error: 'عنوان بانک سوال عمومی را وارد کنید.' });
      return;
    }
    const courseName = String(body.courseName ?? '').trim().slice(0, 100);
    const id = `exam-pub-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const now = new Date().toISOString();
    const header: ExamHeaderConfig = {
      ...PRESET_SARBARG.header,
      courseName,
      gradeLevel: '',
      fieldOfStudy: '',
      examTitleAndYear: title,
    };

    db.prepare(
      `INSERT INTO exams (id, title, header_json, owner_user_id, is_public, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, ?, ?)`
    ).run(id, title, JSON.stringify(header), user.id, now, now);

    res.status(201).json({ id, title, courseName, isPublic: true });
  });

  app.delete('/api/admin/exams/:id', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const examId = String(req.params.id || '').trim();
    if (!examId) {
      res.status(400).json({ error: 'شناسه آزمون نامعتبر است.' });
      return;
    }
    const result = db.prepare('DELETE FROM exams WHERE id = ?').run(examId);
    if (result.changes === 0) {
      res.status(404).json({ error: 'آزمون یا بانک سوال یافت نشد.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.delete('/api/admin/question-bank/:id', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const itemId = String(req.params.id || '').trim();
    if (!itemId) {
      res.status(400).json({ error: 'شناسه سوال بانک نامعتبر است.' });
      return;
    }
    const result = db.prepare('DELETE FROM question_bank WHERE id = ?').run(itemId);
    if (result.changes === 0) {
      res.status(404).json({ error: 'سوال مورد نظر در بانک یافت نشد.' });
      return;
    }
    res.json({ deleted: true });
  });
}
