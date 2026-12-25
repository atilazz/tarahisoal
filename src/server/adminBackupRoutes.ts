import type { Express, Request, Response } from 'express';
import type Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import type { AuthUser } from '../types/auth';

interface AuthedRequest extends Request {
  authUser?: AuthUser;
}

interface AuthMwLike {
  requireAuth: (req: AuthedRequest, res: Response, next: () => void) => void;
}

export interface BackupCounts {
  exams: number;
  questions: number;
  bankItems: number;
}

export interface BackupBuildState {
  phase: 'exams' | 'questions' | 'bank' | 'done';
  examIndex: number;
  questionOffset: number;
  bankOffset: number;
  examIds: string[];
  examKeyMap: Record<string, string>;
  nextExamSeq: number;
  includeBank: boolean;
  processedExams: number;
  processedQuestions: number;
  processedBank: number;
}

export interface BackupMeta {
  id: string;
  name: string;
  filename: string;
  format: string;
  engine: 'node' | 'php' | 'upload';
  status: 'building' | 'completed' | 'cancelled' | 'error';
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  createdBy?: string;
  includeBank: boolean;
  selectAll: boolean;
  counts: BackupCounts;
  processed: BackupCounts;
  sizeBytes: number;
  error?: string;
  progressPercent: number;
  buildState?: BackupBuildState;
}

interface RestoreJobState {
  id: string;
  backupId: string;
  backupName: string;
  mode: 'merge' | 'replace';
  restoreExams: boolean;
  restoreBank: boolean;
  status: 'running' | 'completed' | 'cancelled' | 'error';
  byteOffset: number;
  totalBytes: number;
  clearedScope: boolean;
  examKeyToNewId: Record<string, string>;
  restored: BackupCounts;
  skipped: number;
  createdAt: string;
  updatedAt: string;
  error?: string;
  progressPercent: number;
}

interface UploadJobState {
  id: string;
  backupId: string;
  originalName: string;
  displayName: string;
  isGzip: boolean;
  isJsonLegacy: boolean;
  receivedBytes: number;
  tempPath: string;
  createdAt: string;
}

const BACKUP_FORMAT = 'tarrah-soal-backup-v1';
const SAFE_BACKUP_ID_RE = /^bkp_[a-zA-Z0-9_-]{6,64}$/;
const SAFE_RESTORE_ID_RE = /^rst_[a-zA-Z0-9_-]{6,64}$/;
const SAFE_UPLOAD_ID_RE = /^upl_[a-zA-Z0-9_-]{6,64}$/;
const SAFE_COL_NAME_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

const ALLOWED_TABLES = ['exams', 'questions', 'question_bank'] as const;
type AllowedTable = (typeof ALLOWED_TABLES)[number];

const MAX_CHUNK_BYTES = 1_500_000;
const MAX_EXAMS_PER_STEP = 6;
const MAX_QUESTIONS_PER_STEP = 16;
const MAX_BANK_PER_STEP = 20;
const MAX_RESTORE_LINES_PER_STEP = 20;

const EXAM_COLS_EXCLUDE = new Set<string>();
const QUESTION_COLS_EXCLUDE = new Set<string>();
const BANK_COLS_EXCLUDE = new Set<string>();

function sanitizeBackupName(raw: unknown, fallbackPrefix = 'پشتیبان'): string {
  const s = typeof raw === 'string' ? raw.trim().replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, ' ') : '';
  const cleaned = s.replace(/\s+/g, ' ').trim().slice(0, 120);
  if (cleaned) return cleaned;
  const now = new Date();
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}`;
  return `${fallbackPrefix} ${stamp}`;
}

function makeDownloadFilename(meta: BackupMeta): string {
  const safeBase = meta.id;
  return `${safeBase}.jsonl`;
}

function makeSafeId(prefix: 'bkp' | 'rst' | 'upl'): string {
  const ts = Date.now().toString(36);
  const rand = crypto.randomBytes(6).toString('hex');
  return `${prefix}_${ts}_${rand}`;
}

function resolveConfinedPath(baseDir: string, fileName: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(baseDir, fileName);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('مسیر فایل نامعتبر است.');
  }
  return resolvedTarget;
}

function computeProgress(processed: BackupCounts, total: BackupCounts): number {
  const totalAll = Math.max(0, total.exams + total.questions + total.bankItems);
  if (totalAll === 0) return 100;
  const doneAll = Math.min(totalAll, Math.max(0, processed.exams + processed.questions + processed.bankItems));
  return Math.min(100, Math.round((doneAll / totalAll) * 100));
}

function parseJsonSafe<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getTableColumns(db: Database.Database, table: AllowedTable): string[] {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return rows.map((r) => r.name).filter((n) => SAFE_COL_NAME_RE.test(n));
}

function toPublicMeta(meta: BackupMeta) {
  return {
    id: meta.id,
    name: meta.name,
    filename: meta.filename,
    format: meta.format,
    engine: meta.engine,
    status: meta.status,
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt,
    completedAt: meta.completedAt,
    createdBy: meta.createdBy,
    includeBank: meta.includeBank,
    selectAll: meta.selectAll,
    counts: meta.counts,
    processed: meta.processed,
    sizeBytes: meta.sizeBytes,
    error: meta.error,
    progressPercent: meta.status === 'completed' ? 100 : meta.progressPercent,
  };
}

function readJsonLineChunk(
  filePath: string,
  startOffset: number,
  maxLines: number,
  maxBytes: number
): { lines: string[]; nextOffset: number; totalBytes: number; eof: boolean } {
  const stat = fs.statSync(filePath);
  const totalBytes = stat.size;
  if (startOffset >= totalBytes) {
    return { lines: [], nextOffset: totalBytes, totalBytes, eof: true };
  }

  const readLen = Math.min(maxBytes + 65536, totalBytes - startOffset);
  const fd = fs.openSync(filePath, 'r');
  let buffer: Buffer;
  try {
    buffer = Buffer.alloc(readLen);
    fs.readSync(fd, buffer, 0, readLen, startOffset);
  } finally {
    fs.closeSync(fd);
  }

  const lines: string[] = [];
  let cursor = 0;
  let consumedBytes = 0;

  while (cursor < buffer.length && lines.length < maxLines) {
    const nlIdx = buffer.indexOf(0x0a, cursor); // '\n'
    if (nlIdx === -1) {
      if (startOffset + buffer.length >= totalBytes) {
        const tail = buffer.subarray(cursor).toString('utf8').trim();
        if (tail) lines.push(tail);
        consumedBytes = buffer.length;
        cursor = buffer.length;
      } else if (lines.length === 0) {
        // Single line exceeds initial read buffer (e.g., very large inline image). Expand read dynamically.
        const maxSingleLine = 48 * 1024 * 1024;
        let bigBuf = buffer;
        let found = -1;
        let curLen = readLen;
        while (found === -1 && startOffset + curLen < totalBytes && curLen < maxSingleLine) {
          const nextLen = Math.min(totalBytes - startOffset, curLen * 2);
          const fd2 = fs.openSync(filePath, 'r');
          try {
            bigBuf = Buffer.alloc(nextLen);
            fs.readSync(fd2, bigBuf, 0, nextLen, startOffset);
          } finally {
            fs.closeSync(fd2);
          }
          curLen = nextLen;
          found = bigBuf.indexOf(0x0a, cursor);
        }
        if (found !== -1) {
          const lineStr = bigBuf.subarray(cursor, found).toString('utf8').trim();
          if (lineStr) lines.push(lineStr);
          consumedBytes = found + 1;
        } else {
          const lineStr = bigBuf.subarray(cursor).toString('utf8').trim();
          if (lineStr) lines.push(lineStr);
          consumedBytes = bigBuf.length;
        }
      }
      break;
    }

    const lineBuf = buffer.subarray(cursor, nlIdx);
    const lineEnd = nlIdx + 1;
    if (lines.length > 0 && consumedBytes + lineBuf.length > maxBytes) {
      break;
    }
    const lineStr = lineBuf.toString('utf8').trim();
    if (lineStr) lines.push(lineStr);
    consumedBytes = lineEnd;
    cursor = lineEnd;
  }

  const nextOffset = Math.min(totalBytes, startOffset + consumedBytes);
  return {
    lines,
    nextOffset,
    totalBytes,
    eof: nextOffset >= totalBytes,
  };
}

function scanBackupManifestAndCounts(filePath: string): {
  manifestName?: string;
  engine?: 'node' | 'php' | 'upload';
  counts: BackupCounts;
  valid: boolean;
} {
  const counts: BackupCounts = { exams: 0, questions: 0, bankItems: 0 };
  let manifestName: string | undefined;
  let engine: 'node' | 'php' | 'upload' = 'upload';
  let sawAnyRecord = false;
  let offset = 0;

  for (let i = 0; i < 50000; i++) {
    const chunk = readJsonLineChunk(filePath, offset, 50, 4 * 1024 * 1024);
    if (chunk.lines.length === 0) break;
    for (const line of chunk.lines) {
      try {
        const rec = JSON.parse(line) as Record<string, unknown>;
        const t = rec.__type;
        if (t === 'manifest') {
          if (typeof rec.name === 'string' && rec.name.trim()) manifestName = rec.name.trim();
          if (rec.engine === 'node' || rec.engine === 'php') engine = rec.engine;
          sawAnyRecord = true;
        } else if (t === 'exam') {
          counts.exams += 1;
          sawAnyRecord = true;
        } else if (t === 'question') {
          counts.questions += 1;
          sawAnyRecord = true;
        } else if (t === 'bank') {
          counts.bankItems += 1;
          sawAnyRecord = true;
        }
      } catch {
        // ignore invalid line during scan
      }
    }
    if (chunk.eof || chunk.nextOffset <= offset) break;
    offset = chunk.nextOffset;
  }

  return { manifestName, engine, counts, valid: sawAnyRecord };
}

function convertLegacyJsonToJsonl(rawJsonPath: string, destJsonlPath: string, displayName: string): BackupCounts {
  const rawText = fs.readFileSync(rawJsonPath, 'utf8');
  const parsed = JSON.parse(rawText) as unknown;
  const counts: BackupCounts = { exams: 0, questions: 0, bankItems: 0 };
  const fd = fs.openSync(destJsonlPath, 'w');
  try {
    const manifestLine = JSON.stringify({
      __type: 'manifest',
      format: BACKUP_FORMAT,
      name: displayName,
      created_at: new Date().toISOString(),
      engine: 'upload',
      counts,
    });
    fs.writeSync(fd, manifestLine + '\n', null, 'utf8');

    const writeExamEntry = (examObj: Record<string, unknown>, seq: number) => {
      const key = `ex_${seq}`;
      const qs = Array.isArray(examObj.questions) ? (examObj.questions as Array<Record<string, unknown>>) : [];
      const examData: Record<string, unknown> = { ...examObj };
      delete examData.questions;
      fs.writeSync(fd, JSON.stringify({ __type: 'exam', key, data: examData }) + '\n', null, 'utf8');
      counts.exams += 1;
      for (const q of qs) {
        if (q && typeof q === 'object') {
          fs.writeSync(fd, JSON.stringify({ __type: 'question', exam_key: key, data: q }) + '\n', null, 'utf8');
          counts.questions += 1;
        }
      }
    };

    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.exams)) {
        let seq = 1;
        for (const ex of obj.exams) {
          if (ex && typeof ex === 'object') {
            writeExamEntry(ex as Record<string, unknown>, seq++);
          }
        }
      }
      if (Array.isArray(obj.bank_items) || Array.isArray(obj.question_bank)) {
        const list = (obj.bank_items || obj.question_bank) as Array<Record<string, unknown>>;
        for (const b of list) {
          if (b && typeof b === 'object') {
            fs.writeSync(fd, JSON.stringify({ __type: 'bank', data: b }) + '\n', null, 'utf8');
            counts.bankItems += 1;
          }
        }
      }
      if (Array.isArray(obj.questions) && !Array.isArray(obj.exams)) {
        // Single exam export format
        writeExamEntry(obj, 1);
      }
    } else if (Array.isArray(parsed)) {
      let seq = 1;
      for (const item of parsed) {
        if (!item || typeof item !== 'object') continue;
        const rec = item as Record<string, unknown>;
        if (rec.__type === 'exam' || rec.__type === 'question' || rec.__type === 'bank' || rec.__type === 'manifest') {
          fs.writeSync(fd, JSON.stringify(rec) + '\n', null, 'utf8');
          if (rec.__type === 'exam') counts.exams += 1;
          if (rec.__type === 'question') counts.questions += 1;
          if (rec.__type === 'bank') counts.bankItems += 1;
        } else if (Array.isArray(rec.questions)) {
          writeExamEntry(rec, seq++);
        }
      }
    }
  } finally {
    fs.closeSync(fd);
  }
  return counts;
}

export function registerAdminBackupRoutes(
  app: Express,
  db: Database.Database,
  dataDir: string,
  authMw: AuthMwLike
): void {
  const BACKUPS_DIR = path.join(dataDir, 'backups');
  if (!fs.existsSync(BACKUPS_DIR)) {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  }

  const requireSuperAdmin = (req: AuthedRequest, res: Response, next: () => void) => {
    authMw.requireAuth(req, res, () => {
      if (!req.authUser || req.authUser.role !== 'super_admin') {
        res.status(403).json({ error: 'این بخش فقط برای مدیر کل سامانه در دسترس است.' });
        return;
      }
      next();
    });
  };

  const readMeta = (backupId: string): BackupMeta | null => {
    if (!SAFE_BACKUP_ID_RE.test(backupId)) return null;
    try {
      const metaPath = resolveConfinedPath(BACKUPS_DIR, `${backupId}.meta.json`);
      if (!fs.existsSync(metaPath)) return null;
      return JSON.parse(fs.readFileSync(metaPath, 'utf8')) as BackupMeta;
    } catch {
      return null;
    }
  };

  const writeMeta = (meta: BackupMeta): void => {
    const metaPath = resolveConfinedPath(BACKUPS_DIR, `${meta.id}.meta.json`);
    const tmpPath = metaPath + '.tmp';
    fs.writeFileSync(tmpPath, JSON.stringify(meta, null, 2), 'utf8');
    fs.renameSync(tmpPath, metaPath);
  };

  const readRestoreJob = (jobId: string): RestoreJobState | null => {
    if (!SAFE_RESTORE_ID_RE.test(jobId)) return null;
    try {
      const p = resolveConfinedPath(BACKUPS_DIR, `${jobId}.restore.json`);
      if (!fs.existsSync(p)) return null;
      return JSON.parse(fs.readFileSync(p, 'utf8')) as RestoreJobState;
    } catch {
      return null;
    }
  };

  const writeRestoreJob = (job: RestoreJobState): void => {
    const p = resolveConfinedPath(BACKUPS_DIR, `${job.id}.restore.json`);
    const tmp = p + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(job), 'utf8');
    fs.renameSync(tmp, p);
  };

  const readUploadJob = (uploadId: string): UploadJobState | null => {
    if (!SAFE_UPLOAD_ID_RE.test(uploadId)) return null;
    try {
      const p = resolveConfinedPath(BACKUPS_DIR, `${uploadId}.upload.json`);
      if (!fs.existsSync(p)) return null;
      return JSON.parse(fs.readFileSync(p, 'utf8')) as UploadJobState;
    } catch {
      return null;
    }
  };

  const writeUploadJob = (job: UploadJobState): void => {
    const p = resolveConfinedPath(BACKUPS_DIR, `${job.id}.upload.json`);
    fs.writeFileSync(p, JSON.stringify(job), 'utf8');
  };

  const listBackups = (): BackupMeta[] => {
    if (!fs.existsSync(BACKUPS_DIR)) return [];
    const files = fs.readdirSync(BACKUPS_DIR).filter((f) => f.endsWith('.meta.json'));
    const out: BackupMeta[] = [];
    for (const f of files) {
      const id = f.replace(/\.meta\.json$/, '');
      const meta = readMeta(id);
      if (meta) {
        try {
          const dataPath = resolveConfinedPath(BACKUPS_DIR, `${id}.jsonl`);
          if (fs.existsSync(dataPath)) {
            meta.sizeBytes = fs.statSync(dataPath).size;
          }
        } catch {
          // ignore
        }
        out.push(meta);
      }
    }
    out.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return out;
  };

  const userExists = (userId: unknown): boolean => {
    if (typeof userId !== 'string' || !userId.trim()) return false;
    try {
      const row = db.prepare('SELECT id FROM users WHERE id = ?').get(userId) as { id: string } | undefined;
      return Boolean(row);
    } catch {
      return false;
    }
  };

  const queryExamsPage = (pageRaw: unknown, limitRaw: unknown, qRaw: unknown, visRaw: unknown) => {
    const pageSize = Math.max(10, Math.min(100, Number(limitRaw) || 50));
    let page = Math.max(1, Math.floor(Number(pageRaw) || 1));
    const vis = typeof visRaw === 'string' ? visRaw : 'all';
    const q = typeof qRaw === 'string' ? qRaw.trim() : '';

    const where: string[] = [];
    const params: unknown[] = [];
    if (vis === 'public') where.push('COALESCE(e.is_public, 0) = 1');
    else if (vis === 'private') where.push('COALESCE(e.is_public, 0) = 0');
    if (q) {
      const like = `%${q}%`;
      where.push(
        '(e.title LIKE ? OR e.header_json LIKE ? OR e.exam_grade LIKE ? OR e.exam_term LIKE ? OR e.exam_track LIKE ?)'
      );
      params.push(like, like, like, like, like);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const total = (db.prepare(`SELECT COUNT(*) AS c FROM exams e ${whereSql}`).get(...params) as { c: number }).c || 0;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    if (page > totalPages) page = totalPages;
    const offset = (page - 1) * pageSize;

    const examRows = db
      .prepare(
        `SELECT e.id, e.title, e.header_json, e.exam_grade, e.exam_term, e.exam_track,
                COALESCE(e.is_public, 0) AS is_public,
                e.created_at, e.updated_at,
                COALESCE(qc.cnt, 0) AS question_count
         FROM exams e
         LEFT JOIN (SELECT exam_id, COUNT(*) AS cnt FROM questions GROUP BY exam_id) qc ON qc.exam_id = e.id
         ${whereSql}
         ORDER BY e.updated_at DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, pageSize, offset) as Array<{
      id: string;
      title: string;
      header_json: string;
      exam_grade: string;
      exam_term: string;
      exam_track: string;
      is_public: number;
      created_at: string;
      updated_at: string;
      question_count: number;
    }>;

    const exams = examRows.map((row) => {
      const header = parseJsonSafe<Record<string, unknown>>(row.header_json, {});
      return {
        id: row.id,
        title: row.title || 'بدون عنوان',
        courseName: String(header.courseName || ''),
        teacherName: String(header.teacherName || ''),
        examGrade: row.exam_grade || String(header.examGrade || ''),
        examTerm: row.exam_term || String(header.examTerm || ''),
        examTrack: row.exam_track || String(header.examTrack || ''),
        isPublic: row.is_public === 1,
        questionCount: Number(row.question_count) || 0,
        updatedAt: row.updated_at || row.created_at || '',
      };
    });

    return {
      exams,
      pagination: { page, pageSize, total, totalPages },
    };
  };

  // GET /api/admin/backups/exams (server-side 50-per-page pagination)
  app.get('/api/admin/backups/exams', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    try {
      res.json(queryExamsPage(req.query.page, req.query.limit, req.query.q, req.query.vis));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در دریافت لیست آزمون‌ها.' });
    }
  });

  // GET /api/admin/backups/overview
  app.get('/api/admin/backups/overview', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    try {
      const examPage = queryExamsPage(req.query.page, req.query.limit, req.query.q, req.query.vis);
      const totalExams = (db.prepare('SELECT COUNT(*) AS c FROM exams').get() as { c: number }).c || 0;
      const totalQuestions = (db.prepare('SELECT COUNT(*) AS c FROM questions').get() as { c: number }).c || 0;
      const totalBank = (db.prepare('SELECT COUNT(*) AS c FROM question_bank').get() as { c: number }).c || 0;
      const backups = listBackups().map(toPublicMeta);

      res.json({
        totals: {
          exams: totalExams,
          questions: totalQuestions,
          bankItems: totalBank,
          backups: backups.length,
          backupsBytes: backups.reduce((sum, b) => sum + (b.sizeBytes || 0), 0),
        },
        exams: examPage.exams,
        examPagination: examPage.pagination,
        backups,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در دریافت اطلاعات پشتیبان‌گیری.' });
    }
  });

  // POST /api/admin/backups/start
  app.post('/api/admin/backups/start', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    try {
      const body = (req.body || {}) as {
        name?: string;
        selectAll?: boolean;
        examIds?: string[];
        includeBank?: boolean;
      };
      const selectAll = body.selectAll !== false && (!Array.isArray(body.examIds) || body.examIds.length === 0);
      const includeBank = body.includeBank !== false;

      let examIds: string[] = [];
      if (selectAll) {
        examIds = (db.prepare('SELECT id FROM exams ORDER BY created_at ASC').all() as Array<{ id: string }>).map(
          (r) => r.id
        );
      } else if (Array.isArray(body.examIds) && body.examIds.length > 0) {
        const cleanIds = Array.from(
          new Set(body.examIds.filter((v): v is string => typeof v === 'string' && v.trim().length > 0))
        );
        const existingSet = new Set(
          (db.prepare('SELECT id FROM exams').all() as Array<{ id: string }>).map((r) => r.id)
        );
        examIds = cleanIds.filter((id) => existingSet.has(id));
      }

      if (examIds.length === 0 && !includeBank) {
        res.status(400).json({ error: 'حداقل یک آزمون یا بانک سوالات را برای پشتیبان‌گیری انتخاب کنید.' });
        return;
      }

      let questionCount = 0;
      if (examIds.length > 0) {
        const countStmt = db.prepare('SELECT COUNT(*) AS c FROM questions WHERE exam_id = ?');
        for (const eid of examIds) {
          questionCount += (countStmt.get(eid) as { c: number }).c || 0;
        }
      }
      const bankCount = includeBank
        ? (db.prepare('SELECT COUNT(*) AS c FROM question_bank').get() as { c: number }).c || 0
        : 0;

      const id = makeSafeId('bkp');
      const now = new Date().toISOString();
      const name = sanitizeBackupName(
        body.name,
        selectAll ? 'پشتیبان کامل سامانه' : `پشتیبان انتخابی (${examIds.length} آزمون)`
      );

      const meta: BackupMeta = {
        id,
        name,
        filename: `${id}.jsonl`,
        format: BACKUP_FORMAT,
        engine: 'node',
        status: 'building',
        createdAt: now,
        updatedAt: now,
        createdBy: req.authUser?.fullName || req.authUser?.username || 'مدیر کل',
        includeBank,
        selectAll,
        counts: {
          exams: examIds.length,
          questions: questionCount,
          bankItems: bankCount,
        },
        processed: { exams: 0, questions: 0, bankItems: 0 },
        sizeBytes: 0,
        progressPercent: 0,
        buildState: {
          phase: examIds.length > 0 ? 'exams' : includeBank ? 'bank' : 'done',
          examIndex: 0,
          questionOffset: 0,
          bankOffset: 0,
          examIds,
          examKeyMap: {},
          nextExamSeq: 1,
          includeBank,
          processedExams: 0,
          processedQuestions: 0,
          processedBank: 0,
        },
      };

      const dataPath = resolveConfinedPath(BACKUPS_DIR, `${id}.jsonl`);
      const manifestLine = JSON.stringify({
        __type: 'manifest',
        format: BACKUP_FORMAT,
        id,
        name,
        created_at: now,
        engine: 'node',
        select_all: selectAll,
        include_bank: includeBank,
        counts: meta.counts,
      });
      fs.writeFileSync(dataPath, manifestLine + '\n', 'utf8');
      meta.sizeBytes = fs.statSync(dataPath).size;
      writeMeta(meta);

      res.json({ backup: toPublicMeta(meta) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در شروع ساخت نسخه پشتیبان.' });
    }
  });

  // POST /api/admin/backups/:id/step
  app.post('/api/admin/backups/:id/step', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const meta = readMeta(id);
    if (!meta) {
      res.status(404).json({ error: 'نسخه پشتیبان یافت نشد.' });
      return;
    }
    if (meta.status !== 'building' || !meta.buildState) {
      res.json({ backup: toPublicMeta(meta), done: meta.status === 'completed' });
      return;
    }

    try {
      const dataPath = resolveConfinedPath(BACKUPS_DIR, `${id}.jsonl`);
      const st = meta.buildState;
      const lines: string[] = [];
      let bytesAcc = 0;

      if (st.phase === 'exams') {
        const stmt = db.prepare('SELECT * FROM exams WHERE id = ?');
        let count = 0;
        while (st.examIndex < st.examIds.length && count < MAX_EXAMS_PER_STEP && bytesAcc < MAX_CHUNK_BYTES) {
          const eid = st.examIds[st.examIndex];
          st.examIndex += 1;
          const row = stmt.get(eid) as Record<string, unknown> | undefined;
          if (row) {
            const key = `ex_${st.nextExamSeq++}`;
            st.examKeyMap[eid] = key;
            const line = JSON.stringify({ __type: 'exam', key, data: row });
            lines.push(line);
            bytesAcc += Buffer.byteLength(line, 'utf8') + 1;
            st.processedExams += 1;
            count += 1;
          }
        }
        if (st.examIndex >= st.examIds.length) {
          st.phase = st.examIds.length > 0 ? 'questions' : st.includeBank ? 'bank' : 'done';
          st.examIndex = 0;
          st.questionOffset = 0;
        }
      } else if (st.phase === 'questions') {
        const qStmt = db.prepare(
          'SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC, id ASC LIMIT ? OFFSET ?'
        );
        let count = 0;
        while (st.examIndex < st.examIds.length && count < MAX_QUESTIONS_PER_STEP && bytesAcc < MAX_CHUNK_BYTES) {
          const eid = st.examIds[st.examIndex];
          const examKey = st.examKeyMap[eid] || '';
          const remain = Math.max(1, MAX_QUESTIONS_PER_STEP - count);
          const rows = qStmt.all(eid, remain, st.questionOffset) as Array<Record<string, unknown>>;
          if (rows.length === 0) {
            st.examIndex += 1;
            st.questionOffset = 0;
            continue;
          }
          for (const row of rows) {
            const line = JSON.stringify({ __type: 'question', exam_key: examKey, data: row });
            lines.push(line);
            bytesAcc += Buffer.byteLength(line, 'utf8') + 1;
            st.processedQuestions += 1;
            st.questionOffset += 1;
            count += 1;
            if (bytesAcc >= MAX_CHUNK_BYTES) break;
          }
        }
        if (st.examIndex >= st.examIds.length) {
          st.phase = st.includeBank ? 'bank' : 'done';
        }
      } else if (st.phase === 'bank') {
        const rows = db
          .prepare('SELECT * FROM question_bank ORDER BY created_at ASC, id ASC LIMIT ? OFFSET ?')
          .all(MAX_BANK_PER_STEP, st.bankOffset) as Array<Record<string, unknown>>;
        if (rows.length === 0) {
          st.phase = 'done';
        } else {
          for (const row of rows) {
            const line = JSON.stringify({ __type: 'bank', data: row });
            lines.push(line);
            bytesAcc += Buffer.byteLength(line, 'utf8') + 1;
            st.processedBank += 1;
            st.bankOffset += 1;
            if (bytesAcc >= MAX_CHUNK_BYTES) break;
          }
        }
      }

      if (lines.length > 0) {
        fs.appendFileSync(dataPath, lines.join('\n') + '\n', 'utf8');
      }

      meta.processed = {
        exams: st.processedExams,
        questions: st.processedQuestions,
        bankItems: st.processedBank,
      };
      meta.sizeBytes = fs.existsSync(dataPath) ? fs.statSync(dataPath).size : 0;
      meta.updatedAt = new Date().toISOString();
      meta.progressPercent = computeProgress(meta.processed, meta.counts);

      if (st.phase === 'done') {
        meta.status = 'completed';
        meta.completedAt = meta.updatedAt;
        meta.progressPercent = 100;
        delete meta.buildState;
      }

      writeMeta(meta);
      res.json({ backup: toPublicMeta(meta), done: meta.status === 'completed' });
    } catch (err) {
      meta.status = 'error';
      meta.error = err instanceof Error ? err.message : 'خطا در ثبت بخشی از نسخه پشتیبان.';
      meta.updatedAt = new Date().toISOString();
      delete meta.buildState;
      writeMeta(meta);
      res.status(500).json({ error: meta.error, backup: toPublicMeta(meta) });
    }
  });

  // POST /api/admin/backups/:id/cancel
  app.post('/api/admin/backups/:id/cancel', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const meta = readMeta(id);
    if (!meta) {
      res.status(404).json({ error: 'نسخه پشتیبان یافت نشد.' });
      return;
    }
    if (meta.status === 'building') {
      meta.status = 'cancelled';
      meta.updatedAt = new Date().toISOString();
      delete meta.buildState;
      writeMeta(meta);
    }
    res.json({ backup: toPublicMeta(meta) });
  });

  // GET /api/admin/backups/:id/download
  app.get('/api/admin/backups/:id/download', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const meta = readMeta(id);
    if (!meta) {
      res.status(404).json({ error: 'نسخه پشتیبان یافت نشد.' });
      return;
    }
    const dataPath = resolveConfinedPath(BACKUPS_DIR, `${id}.jsonl`);
    if (!fs.existsSync(dataPath)) {
      res.status(404).json({ error: 'فایل پشتیبان روی سرور یافت نشد.' });
      return;
    }
    const stat = fs.statSync(dataPath);
    const dlName = makeDownloadFilename(meta);
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${dlName}"`);
    res.setHeader('Content-Length', String(stat.size));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    fs.createReadStream(dataPath).pipe(res);
  });

  // DELETE /api/admin/backups/:id
  app.delete('/api/admin/backups/:id', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!SAFE_BACKUP_ID_RE.test(id)) {
      res.status(400).json({ error: 'شناسه نسخه پشتیبان نامعتبر است.' });
      return;
    }
    try {
      for (const ext of ['.meta.json', '.jsonl']) {
        const p = resolveConfinedPath(BACKUPS_DIR, `${id}${ext}`);
        if (fs.existsSync(p)) fs.unlinkSync(p);
      }
      res.json({ deleted: true, id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در حذف نسخه پشتیبان.' });
    }
  });

  // Chunked Upload: start -> chunk -> finish (supports .jsonl, .json, .gz)
  app.post('/api/admin/backups/upload/start', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    try {
      const body = (req.body || {}) as { filename?: string; name?: string };
      const orig = String(body.filename || 'backup.jsonl').trim();
      const lower = orig.toLowerCase();
      if (!lower.endsWith('.jsonl') && !lower.endsWith('.json') && !lower.endsWith('.gz') && !lower.endsWith('.ndjson')) {
        res.status(400).json({ error: 'فرمت فایل باید .jsonl، .json یا .gz باشد.' });
        return;
      }
      const uploadId = makeSafeId('upl');
      const backupId = makeSafeId('bkp');
      const isGzip = lower.endsWith('.gz');
      const stripped = isGzip ? lower.slice(0, -3) : lower;
      const isJsonLegacy = stripped.endsWith('.json') && !stripped.endsWith('.jsonl');
      const tempPath = resolveConfinedPath(BACKUPS_DIR, `${uploadId}.part`);
      fs.writeFileSync(tempPath, Buffer.alloc(0));

      const job: UploadJobState = {
        id: uploadId,
        backupId,
        originalName: orig.slice(0, 120),
        displayName: sanitizeBackupName(body.name || orig.replace(/\.(jsonl|ndjson|json|gz)$/gi, ''), 'پشتیبان بارگذاری‌شده'),
        isGzip,
        isJsonLegacy,
        receivedBytes: 0,
        tempPath,
        createdAt: new Date().toISOString(),
      };
      writeUploadJob(job);
      res.json({ uploadId });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در شروع بارگذاری فایل.' });
    }
  });

  app.post('/api/admin/backups/upload/chunk', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as { uploadId?: string; chunkBase64?: string };
    const uploadId = String(body.uploadId || '');
    const job = readUploadJob(uploadId);
    if (!job) {
      res.status(404).json({ error: 'نشست بارگذاری یافت نشد.' });
      return;
    }
    try {
      const b64 = typeof body.chunkBase64 === 'string' ? body.chunkBase64 : '';
      if (!b64) {
        res.status(400).json({ error: 'بخش فایل خالی است.' });
        return;
      }
      const buf = Buffer.from(b64, 'base64');
      fs.appendFileSync(job.tempPath, buf);
      job.receivedBytes += buf.length;
      writeUploadJob(job);
      res.json({ uploadId, receivedBytes: job.receivedBytes });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'خطا در دریافت بخش فایل.' });
    }
  });

  app.post('/api/admin/backups/upload/finish', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const body = (req.body || {}) as { uploadId?: string };
    const uploadId = String(body.uploadId || '');
    const job = readUploadJob(uploadId);
    if (!job) {
      res.status(404).json({ error: 'نشست بارگذاری یافت نشد.' });
      return;
    }

    const destJsonl = resolveConfinedPath(BACKUPS_DIR, `${job.backupId}.jsonl`);
    const workPath = resolveConfinedPath(BACKUPS_DIR, `${uploadId}.work`);
    const uploadMetaPath = resolveConfinedPath(BACKUPS_DIR, `${uploadId}.upload.json`);

    try {
      let sourcePath = job.tempPath;
      if (job.isGzip) {
        const gzBuf = fs.readFileSync(job.tempPath);
        const rawBuf = zlib.gunzipSync(gzBuf);
        fs.writeFileSync(workPath, rawBuf);
        sourcePath = workPath;
      }

      let counts: BackupCounts;
      let manifestName = job.displayName;
      let engine: 'node' | 'php' | 'upload' = 'upload';

      if (job.isJsonLegacy) {
        counts = convertLegacyJsonToJsonl(sourcePath, destJsonl, job.displayName);
      } else {
        fs.copyFileSync(sourcePath, destJsonl);
        const scan = scanBackupManifestAndCounts(destJsonl);
        if (!scan.valid) {
          throw new Error('ساختار فایل پشتیبان معتبر نیست.');
        }
        counts = scan.counts;
        if (scan.manifestName) manifestName = scan.manifestName;
        if (scan.engine) engine = scan.engine;
      }

      const now = new Date().toISOString();
      const sizeBytes = fs.statSync(destJsonl).size;
      const meta: BackupMeta = {
        id: job.backupId,
        name: job.displayName || manifestName,
        filename: `${job.backupId}.jsonl`,
        format: BACKUP_FORMAT,
        engine,
        status: 'completed',
        createdAt: now,
        updatedAt: now,
        completedAt: now,
        createdBy: req.authUser?.fullName || req.authUser?.username || 'مدیر کل',
        includeBank: counts.bankItems > 0,
        selectAll: false,
        counts,
        processed: { ...counts },
        sizeBytes,
        progressPercent: 100,
      };
      writeMeta(meta);
      res.json({ backup: toPublicMeta(meta) });
    } catch (err) {
      if (fs.existsSync(destJsonl)) fs.unlinkSync(destJsonl);
      res.status(400).json({ error: err instanceof Error ? err.message : 'خطا در پردازش فایل پشتیبان.' });
    } finally {
      for (const p of [job.tempPath, workPath, uploadMetaPath]) {
        try {
          if (fs.existsSync(p)) fs.unlinkSync(p);
        } catch {
          // ignore
        }
      }
    }
  });

  // POST /api/admin/backups/:id/restore/start
  app.post('/api/admin/backups/:id/restore/start', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const meta = readMeta(id);
    if (!meta || meta.status !== 'completed') {
      res.status(404).json({ error: 'نسخه پشتیبان آماده برای بازیابی یافت نشد.' });
      return;
    }
    const dataPath = resolveConfinedPath(BACKUPS_DIR, `${id}.jsonl`);
    if (!fs.existsSync(dataPath)) {
      res.status(404).json({ error: 'فایل پشتیبان روی سرور یافت نشد.' });
      return;
    }

    const body = (req.body || {}) as {
      mode?: 'merge' | 'replace';
      restoreExams?: boolean;
      restoreBank?: boolean;
    };
    const mode: 'merge' | 'replace' = body.mode === 'replace' ? 'replace' : 'merge';
    const restoreExams = body.restoreExams !== false;
    const restoreBank = body.restoreBank !== false;

    if (!restoreExams && !restoreBank) {
      res.status(400).json({ error: 'حداقل یکی از بخش‌های آزمون‌ها یا بانک سوالات را برای بازیابی انتخاب کنید.' });
      return;
    }

    const now = new Date().toISOString();
    const job: RestoreJobState = {
      id: makeSafeId('rst'),
      backupId: id,
      backupName: meta.name,
      mode,
      restoreExams,
      restoreBank,
      status: 'running',
      byteOffset: 0,
      totalBytes: fs.statSync(dataPath).size,
      clearedScope: false,
      examKeyToNewId: {},
      restored: { exams: 0, questions: 0, bankItems: 0 },
      skipped: 0,
      createdAt: now,
      updatedAt: now,
      progressPercent: 0,
    };
    writeRestoreJob(job);
    res.json({ job });
  });

  // POST /api/admin/backups/:id/restore/step
  app.post('/api/admin/backups/:id/restore/step', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const id = String(req.params.id || '');
    const jobId = String((req.body || {}).jobId || '');
    const job = readRestoreJob(jobId);
    if (!job || job.backupId !== id) {
      res.status(404).json({ error: 'نشست بازیابی یافت نشد.' });
      return;
    }
    if (job.status !== 'running') {
      res.json({ job, done: job.status === 'completed' });
      return;
    }

    const dataPath = resolveConfinedPath(BACKUPS_DIR, `${id}.jsonl`);
    if (!fs.existsSync(dataPath)) {
      job.status = 'error';
      job.error = 'فایل پشتیبان روی سرور یافت نشد.';
      writeRestoreJob(job);
      res.status(404).json({ error: job.error, job });
      return;
    }

    try {
      const adminId = req.authUser!.id;
      const examCols = new Set(getTableColumns(db, 'exams').filter((c) => !EXAM_COLS_EXCLUDE.has(c)));
      const qCols = new Set(getTableColumns(db, 'questions').filter((c) => !QUESTION_COLS_EXCLUDE.has(c)));
      const bCols = new Set(getTableColumns(db, 'question_bank').filter((c) => !BANK_COLS_EXCLUDE.has(c)));

      const chunk = readJsonLineChunk(dataPath, job.byteOffset, MAX_RESTORE_LINES_PER_STEP, MAX_CHUNK_BYTES);

      const insertDynamic = (table: AllowedTable, allowed: Set<string>, data: Record<string, unknown>) => {
        const cols: string[] = [];
        const vals: unknown[] = [];
        for (const [k, v] of Object.entries(data)) {
          if (!allowed.has(k) || !SAFE_COL_NAME_RE.test(k)) continue;
          cols.push(k);
          if (v === undefined) vals.push(null);
          else if (typeof v === 'boolean') vals.push(v ? 1 : 0);
          else if (v !== null && typeof v === 'object') vals.push(JSON.stringify(v));
          else vals.push(v);
        }
        if (cols.length === 0) return false;
        const placeholders = cols.map(() => '?').join(', ');
        const colSql = cols.map((c) => `"${c}"`).join(', ');
        db.prepare(`INSERT INTO ${table} (${colSql}) VALUES (${placeholders})`).run(...vals);
        return true;
      };

      const tx = db.transaction(() => {
        if (job.mode === 'replace' && !job.clearedScope) {
          if (job.restoreExams) {
            db.prepare('DELETE FROM questions').run();
            db.prepare('DELETE FROM exams').run();
          }
          if (job.restoreBank) {
            db.prepare('DELETE FROM question_bank').run();
          }
          job.clearedScope = true;
        }

        const nowIso = new Date().toISOString();

        for (const line of chunk.lines) {
          let rec: Record<string, unknown>;
          try {
            rec = JSON.parse(line) as Record<string, unknown>;
          } catch {
            job.skipped += 1;
            continue;
          }
          const recType = rec.__type;
          if (recType === 'manifest') continue;

          if (recType === 'exam' && job.restoreExams) {
            const rawData = (rec.data || {}) as Record<string, unknown>;
            const examKey = typeof rec.key === 'string' && rec.key ? rec.key : `legacy_${job.restored.exams + 1}`;
            const row: Record<string, unknown> = { ...rawData };
            const newId = `ex_${crypto.randomUUID()}`;
            row.id = newId;
            if (!row.title) row.title = 'آزمون بازیابی‌شده';
            if (!row.header_json) {
              // Build minimal header_json if imported from a PHP flat exam row
              row.header_json = JSON.stringify({
                courseName: row.course_name || '',
                teacherName: row.teacher_name || '',
                examDate: row.exam_date || '',
                examGrade: row.exam_grade || '',
                examTerm: row.exam_term || '',
                examTrack: row.exam_track || '',
                provinceOffice: row.province_office || '',
                districtOffice: row.district_office || '',
                schoolAndShift: row.school_and_shift || '',
                examTitleAndYear: row.exam_title_and_year || '',
                footerMessage: row.footer_message || 'موفق و پیروز باشید',
              });
            }
            if (!row.created_at) row.created_at = nowIso;
            row.updated_at = nowIso;
            if (examCols.has('owner_user_id')) {
              row.owner_user_id = userExists(row.owner_user_id) ? row.owner_user_id : adminId;
            }
            if (insertDynamic('exams', examCols, row)) {
              job.examKeyToNewId[examKey] = newId;
              job.restored.exams += 1;
            } else {
              job.skipped += 1;
            }
          } else if (recType === 'question' && job.restoreExams) {
            const rawData = (rec.data || {}) as Record<string, unknown>;
            const examKey = typeof rec.exam_key === 'string' ? rec.exam_key : '';
            const mappedExamId = job.examKeyToNewId[examKey];
            if (!mappedExamId) {
              job.skipped += 1;
              continue;
            }
            const row: Record<string, unknown> = { ...rawData };
            row.id = `q_${crypto.randomUUID()}`;
            row.exam_id = mappedExamId;
            if (row.sort_order === undefined || row.sort_order === null) row.sort_order = job.restored.questions;
            if (row.prompt === undefined || row.prompt === null) row.prompt = '';
            if (row.code_block === undefined || row.code_block === null) row.code_block = '';
            if (!row.option_style) row.option_style = 'abcd_fa';
            if (!row.option_layout) row.option_layout = 'auto';
            if (!row.options_json) row.options_json = '[]';
            if (row.score === undefined || row.score === null) row.score = '';
            if (row.blank_lines === undefined || row.blank_lines === null) row.blank_lines = 0;
            if (!row.images_json) row.images_json = '[]';
            if (insertDynamic('questions', qCols, row)) {
              job.restored.questions += 1;
            } else {
              job.skipped += 1;
            }
          } else if (recType === 'bank' && job.restoreBank) {
            const rawData = (rec.data || {}) as Record<string, unknown>;
            const row: Record<string, unknown> = { ...rawData };
            row.id = `bk_${crypto.randomUUID()}`;
            if (!row.category) row.category = 'عمومی';
            if (row.prompt === undefined || row.prompt === null) row.prompt = '';
            if (row.code_block === undefined || row.code_block === null) row.code_block = '';
            if (!row.option_style) row.option_style = 'abcd_fa';
            if (!row.option_layout) row.option_layout = 'auto';
            if (!row.options_json) row.options_json = '[]';
            if (row.score === undefined || row.score === null) row.score = '';
            if (row.blank_lines === undefined || row.blank_lines === null) row.blank_lines = 0;
            if (!row.images_json) row.images_json = '[]';
            if (!row.created_at) row.created_at = nowIso;
            if (bCols.has('owner_user_id')) {
              row.owner_user_id = userExists(row.owner_user_id) ? row.owner_user_id : adminId;
            }
            if (insertDynamic('question_bank', bCols, row)) {
              job.restored.bankItems += 1;
            } else {
              job.skipped += 1;
            }
          }
        }
      });

      tx();

      job.byteOffset = chunk.nextOffset;
      job.updatedAt = new Date().toISOString();
      job.progressPercent =
        job.totalBytes > 0 ? Math.min(100, Math.round((job.byteOffset / job.totalBytes) * 100)) : 100;

      if (chunk.eof) {
        job.status = 'completed';
        job.progressPercent = 100;
        // Clean up job state after returning final snapshot
        try {
          fs.unlinkSync(resolveConfinedPath(BACKUPS_DIR, `${job.id}.restore.json`));
        } catch {
          // ignore
        }
      } else {
        writeRestoreJob(job);
      }

      res.json({ job, done: job.status === 'completed' });
    } catch (err) {
      job.status = 'error';
      job.error = err instanceof Error ? err.message : 'خطا در بازیابی بخشی از اطلاعات.';
      job.updatedAt = new Date().toISOString();
      writeRestoreJob(job);
      res.status(500).json({ error: job.error, job });
    }
  });
}
