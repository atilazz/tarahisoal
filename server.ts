import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import {
  PRESET_AMALI,
  PRESET_EIGHTH_ENGLISH,
  PRESET_NINTH_ENGLISH,
  PRESET_SARBARG,
  PRESET_TENTH_ENGLISH_1,
  PRESET_TENTH_ENGLISH_2,
  PRESET_TEORY,
} from './src/data/examBuilderPresets.ts';
import {
  DEFAULT_ENGLISH_FONT,
  DEFAULT_PERSIAN_FONT,
  getCurrentAcademicYear,
  getCurrentPersianDatePrefix,
  getCurrentPersianDateString,
  normalizeExamGrade,
  normalizeExamTerm,
  normalizeExamTrack,
  type AfterImagesPosition,
  type ExamHeaderConfig,
  type ExamQuestion,
  type MatchingBlock,
  type MatchingLabelStyle,
  type QuestionAnswer,
  type QuestionImage,
  type QuestionTable,
} from './src/types/examBuilder.ts';
import {
  applyUserHeaderPrefs,
  checkUserCanReadExam,
  computeUserStorage,
  createAuthMiddleware,
  estimateImagesArrayBytes,
  getAccessibleExamsForUser,
  getUserHeaderPrefs,
  hasPersistentHeaderChanged,
  initAuthAndStorageSchema,
  registerAuthAndAdminRoutes,
  saveUserHeaderPrefs,
  type AuthedRequest,
} from './src/server/authModule.ts';
import {
  DEFAULT_LANDING_SETTINGS,
  normalizeLandingSettings,
} from './src/types/landingSettings.ts';
import { registerRestApiV1 } from './src/server/restApiV1.ts';
import { registerAdminBackupRoutes } from './src/server/adminBackupRoutes.ts';

function sanitizeAzmoonHtml(raw: string): string {
  return String(raw || '')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'exams.db');
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS exams (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    header_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS questions (
    id TEXT PRIMARY KEY,
    exam_id TEXT NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL,
    prompt TEXT NOT NULL,
    code_block TEXT NOT NULL,
    option_style TEXT NOT NULL,
    option_layout TEXT NOT NULL,
    options_json TEXT NOT NULL,
    score TEXT NOT NULL,
    blank_lines INTEGER NOT NULL DEFAULT 0,
    images_json TEXT NOT NULL DEFAULT '[]'
  );

  CREATE TABLE IF NOT EXISTS question_bank (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    prompt TEXT NOT NULL,
    code_block TEXT NOT NULL,
    option_style TEXT NOT NULL,
    option_layout TEXT NOT NULL,
    options_json TEXT NOT NULL,
    score TEXT NOT NULL,
    blank_lines INTEGER NOT NULL DEFAULT 0,
    images_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS saved_bank_presets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    header_json TEXT NOT NULL DEFAULT '{}',
    questions_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_saved_bank_presets_user ON saved_bank_presets(user_id, updated_at DESC);
  CREATE INDEX IF NOT EXISTS idx_questions_exam_order ON questions(exam_id, sort_order);

  CREATE TABLE IF NOT EXISTS site_settings (
    setting_key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

function ensureColumnExists(tableName: string, columnName: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
  }
}

ensureColumnExists('exams', 'exam_grade', "TEXT NOT NULL DEFAULT ''");
ensureColumnExists('exams', 'exam_term', "TEXT NOT NULL DEFAULT ''");
ensureColumnExists('exams', 'exam_track', "TEXT NOT NULL DEFAULT ''");
ensureColumnExists('questions', 'images_json', "TEXT NOT NULL DEFAULT '[]'");
ensureColumnExists('questions', 'image_layout', "TEXT NOT NULL DEFAULT 'row'");
ensureColumnExists('questions', 'after_images_text', "TEXT NOT NULL DEFAULT ''");
ensureColumnExists('questions', 'after_images_position', "TEXT NOT NULL DEFAULT 'below'");
ensureColumnExists('questions', 'tables_json', "TEXT NOT NULL DEFAULT '[]'");
ensureColumnExists('questions', 'matching_json', "TEXT NOT NULL DEFAULT '{}'");
ensureColumnExists('questions', 'answer_json', "TEXT NOT NULL DEFAULT '{}'");
ensureColumnExists('questions', 'body_html', "TEXT NOT NULL DEFAULT ''");
ensureColumnExists('questions', 'row_label', "TEXT NOT NULL DEFAULT ''");
ensureColumnExists('question_bank', 'images_json', "TEXT NOT NULL DEFAULT '[]'");
ensureColumnExists('question_bank', 'image_layout', "TEXT NOT NULL DEFAULT 'row'");
ensureColumnExists('question_bank', 'after_images_text', "TEXT NOT NULL DEFAULT ''");
ensureColumnExists('question_bank', 'after_images_position', "TEXT NOT NULL DEFAULT 'below'");
ensureColumnExists('question_bank', 'tables_json', "TEXT NOT NULL DEFAULT '[]'");
ensureColumnExists('question_bank', 'matching_json', "TEXT NOT NULL DEFAULT '{}'");
ensureColumnExists('question_bank', 'answer_json', "TEXT NOT NULL DEFAULT '{}'");
ensureColumnExists('question_bank', 'body_html', "TEXT NOT NULL DEFAULT ''");
ensureColumnExists('question_bank', 'row_label', "TEXT NOT NULL DEFAULT ''");

function resolveExamMetaCols(header: Partial<ExamHeaderConfig> | null | undefined): {
  examGrade: string;
  examTerm: string;
  examTrack: string;
} {
  return {
    examGrade: normalizeExamGrade(header?.examGrade) || String(header?.examGrade || '').trim().slice(0, 60),
    examTerm: normalizeExamTerm(header?.examTerm) || String(header?.examTerm || '').trim().slice(0, 60),
    examTrack: normalizeExamTrack(header?.examTrack) || String(header?.examTrack || '').trim().slice(0, 60),
  };
}

// Upgrade seeded Q16 & Q18 (implode / empty) to 'auto' so their options render in a clean 2x2 grid
db.prepare(
  `UPDATE questions SET option_layout = 'auto' WHERE exam_id = 'exam-teory-1403' AND id IN ('t-16', 't-18', 'exam-teory-1403-t-16', 'exam-teory-1403-t-18') AND option_layout = 'stack'`
).run();

interface ExamRow {
  id: string;
  title: string;
  header_json: string;
  created_at: string;
  updated_at: string;
}

interface QuestionRow {
  id: string;
  exam_id: string;
  sort_order: number;
  prompt: string;
  code_block: string;
  option_style: string;
  option_layout: string;
  options_json: string;
  score: string;
  blank_lines: number;
  images_json?: string;
  image_layout?: string;
  after_images_text?: string;
  after_images_position?: string;
  tables_json?: string;
  matching_json?: string;
  answer_json?: string;
  body_html?: string;
  row_label?: string;
}

interface BankRow {
  id: string;
  category: string;
  prompt: string;
  code_block: string;
  option_style: string;
  option_layout: string;
  options_json: string;
  score: string;
  blank_lines: number;
  images_json?: string;
  image_layout?: string;
  after_images_text?: string;
  after_images_position?: string;
  tables_json?: string;
  matching_json?: string;
  answer_json?: string;
  body_html?: string;
  created_at: string;
}

function parseImagesJson(raw: string | undefined): QuestionImage[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.dataUrl === 'string')
      .map((item) => ({
        id: String(item.id || `qimg-${Math.random().toString(36).slice(2, 7)}`),
        name: String(item.name || 'تصویر سوال'),
        dataUrl: String(item.dataUrl),
        sizeBytes: Number(item.sizeBytes) || 0,
        width: Math.min(540, Math.max(40, Number(item.width) || 200)),
        align:
          item.align === 'right' || item.align === 'left' || item.align === 'center'
            ? item.align
            : 'center',
        caption: typeof item.caption === 'string' ? item.caption : '',
        captionAlign:
          item.captionAlign === 'right' ||
          item.captionAlign === 'center' ||
          item.captionAlign === 'left' ||
          item.captionAlign === 'auto'
            ? item.captionAlign
            : undefined,
        offsetX: typeof item.offsetX === 'number' ? item.offsetX : undefined,
        offsetY: typeof item.offsetY === 'number' ? item.offsetY : undefined,
        naturalWidth: Number(item.naturalWidth) || undefined,
        naturalHeight: Number(item.naturalHeight) || undefined,
        slot:
          item.slot === 'question' ||
          item.slot === 'opt0' ||
          item.slot === 'opt1' ||
          item.slot === 'opt2' ||
          item.slot === 'opt3'
            ? item.slot
            : undefined,
      }));
  } catch {
    return [];
  }
}

function parseTablesJson(raw: string | undefined): QuestionTable[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: QuestionTable[] = [];
    for (const t of parsed) {
      if (!t || typeof t !== 'object') continue;
      const rawMatrix: unknown = Array.isArray(t.cells)
        ? t.cells
        : Array.isArray(t.rows)
          ? t.rows
          : null;
      if (!Array.isArray(rawMatrix) || rawMatrix.length === 0) continue;
      const cells = rawMatrix.map((r) =>
        Array.isArray(r) ? r.map((c) => String(c ?? '')) : ['']
      );
      const rowCount = cells.length;
      const colCount = Math.max(1, ...cells.map((r) => r.length));
      const normalizedCells = cells.map((r) =>
        r.length === colCount
          ? r
          : [...r, ...Array.from({ length: colCount - r.length }, () => '')]
      );
      out.push({
        id: String(t.id || `qtbl-${Math.random().toString(36).slice(2, 7)}`),
        rows: rowCount,
        cols: colCount,
        cells: normalizedCells,
        widthPercent: Math.min(100, Math.max(25, Number(t.widthPercent) || 100)),
        align: t.align === 'left' || t.align === 'center' ? t.align : 'right',
        headerRow: Boolean(t.headerRow),
        direction: t.direction === 'ltr' ? 'ltr' : 'rtl',
        cellAlign:
          t.cellAlign === 'right' || t.cellAlign === 'center' || t.cellAlign === 'left'
            ? t.cellAlign
            : undefined,
        outerBorder: t.outerBorder !== false,
        innerBorder: t.innerBorder !== false,
      });
    }
    return out;
  } catch {
    return [];
  }
}

function normalizeImageLayout(raw: string | undefined): 'row' | 'stack' | 'free' | undefined {
  if (raw === 'row' || raw === 'stack' || raw === 'free') return raw;
  return undefined;
}

function normalizeAfterImagesPosition(raw: string | undefined): AfterImagesPosition {
  return raw === 'beside' ? 'beside' : 'below';
}

function normalizeAnswerObject(raw: unknown): QuestionAnswer | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const kind =
    r.kind === 'mcq' || r.kind === 'blanks' || r.kind === 'descriptive' || r.kind === 'auto'
      ? r.kind
      : undefined;
  const correctOption =
    typeof r.correctOption === 'number' &&
    Number.isInteger(r.correctOption) &&
    r.correctOption >= 0 &&
    r.correctOption <= 3
      ? r.correctOption
      : null;
  const blankAnswers = Array.isArray(r.blankAnswers)
    ? r.blankAnswers.map((v) => String(v ?? ''))
    : undefined;
  const answerText = typeof r.answerText === 'string' ? r.answerText : '';
  const answerHtmlRaw = typeof r.answerHtml === 'string' ? r.answerHtml : typeof r.answer_html === 'string' ? r.answer_html : '';
  const answerHtml = answerHtmlRaw ? sanitizeAzmoonHtml(answerHtmlRaw) : '';
  const answerNote = typeof r.answerNote === 'string' ? r.answerNote : '';

  const hasContent =
    kind !== undefined ||
    correctOption !== null ||
    (blankAnswers && blankAnswers.length > 0) ||
    answerText.length > 0 ||
    answerHtml.length > 0 ||
    answerNote.length > 0;
  if (!hasContent) return undefined;

  return {
    kind,
    correctOption,
    blankAnswers: blankAnswers ?? [],
    answerText,
    ...(answerHtml ? { answerHtml } : {}),
    answerNote,
  };
}

function sanitizeIncomingBodyHtml(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  return sanitizeAzmoonHtml(raw);
}

function parseAnswerJson(raw: string | undefined): QuestionAnswer | undefined {
  if (!raw || raw === '{}') return undefined;
  try {
    return normalizeAnswerObject(JSON.parse(raw));
  } catch {
    return undefined;
  }
}

function normalizeMatchingStyle(raw: unknown, fallback: MatchingLabelStyle): MatchingLabelStyle {
  if (
    raw === 'none' ||
    raw === '1_dash' ||
    raw === 'fa_paren_p' ||
    raw === 'fa_paren_j' ||
    raw === 'en_paren' ||
    raw === 'num_fa' ||
    raw === 'num_en' ||
    raw === 'fa_alef_pe' ||
    raw === 'fa_alef_je' ||
    raw === 'en_upper' ||
    raw === 'en_lower'
  ) {
    return raw;
  }
  return fallback;
}

function normalizeMatchingObject(raw: unknown): MatchingBlock | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  if (!r.enabled) return undefined;
  const rightItems = Array.isArray(r.rightItems) ? r.rightItems.map((v) => String(v ?? '')) : [];
  const leftItems = Array.isArray(r.leftItems) ? r.leftItems.map((v) => String(v ?? '')) : [];
  if (rightItems.length === 0 && leftItems.length === 0) return undefined;
  const wpRaw = Number(r.widthPercent);
  const widthPercent =
    wpRaw === 35 || wpRaw === 50 || wpRaw === 75 || wpRaw === 100 || wpRaw === 0
      ? wpRaw
      : 0;
  const direction = r.direction === 'ltr' ? 'ltr' : r.direction === 'rtl' ? 'rtl' : undefined;
  const align =
    r.align === 'left' || r.align === 'center' || r.align === 'right' ? r.align : undefined;
  return {
    enabled: true,
    showTitles: r.showTitles !== false,
    outerBorder: r.outerBorder === true,
    innerBorder: r.innerBorder === true,
    direction,
    widthPercent,
    align,
    rightTitle: typeof r.rightTitle === 'string' ? r.rightTitle : 'ستون اول',
    leftTitle: typeof r.leftTitle === 'string' ? r.leftTitle : 'ستون دوم',
    rightStyle: normalizeMatchingStyle(r.rightStyle, '1_dash'),
    leftStyle: normalizeMatchingStyle(r.leftStyle, 'fa_paren_p'),
    rightItems,
    leftItems,
  };
}

function parseMatchingJson(raw: string | undefined): MatchingBlock | undefined {
  if (!raw || raw === '{}') return undefined;
  try {
    return normalizeMatchingObject(JSON.parse(raw));
  } catch {
    return undefined;
  }
}

function mapQuestionRow(row: QuestionRow): ExamQuestion {
  let parsedOpts: unknown = ['', '', '', ''];
  try {
    parsedOpts = JSON.parse(row.options_json);
  } catch {
    parsedOpts = ['', '', '', ''];
  }
  const arr = Array.isArray(parsedOpts) ? parsedOpts : ['', '', '', ''];
  const options: [string, string, string, string] = [
    String(arr[0] ?? ''),
    String(arr[1] ?? ''),
    String(arr[2] ?? ''),
    String(arr[3] ?? ''),
  ];
  const images = parseImagesJson(row.images_json);
  const bodyHtml = row.body_html ? sanitizeAzmoonHtml(row.body_html) : '';
  const rowLabel = typeof row.row_label === 'string' && row.row_label.trim() ? row.row_label.trim() : '';
  return {
    id: row.id,
    ...(rowLabel ? { rowLabel } : {}),
    prompt: row.prompt,
    ...(bodyHtml ? { bodyHtml } : {}),
    codeBlock: row.code_block,
    optionStyle:
      row.option_style === 'abcd_fa' ||
      row.option_style === 'abcd_en' ||
      row.option_style === 'tf_fa' ||
      row.option_style === 'tf_en'
        ? row.option_style
        : 'none',
    optionLayout:
      row.option_layout === 'row' ||
      row.option_layout === 'grid' ||
      row.option_layout === 'stack'
        ? row.option_layout
        : 'auto',
    options,
    score: row.score,
    blankLines: Number(row.blank_lines) || 0,
    images,
    imageLayout: normalizeImageLayout(row.image_layout),
    afterImagesText: row.after_images_text || '',
    afterImagesPosition: normalizeAfterImagesPosition(row.after_images_position),
    tables: parseTablesJson(row.tables_json),
    matching: parseMatchingJson(row.matching_json),
    answer: parseAnswerJson(row.answer_json),
  };
}

function seedInitialData() {
  const checkExam = db.prepare('SELECT id FROM exams WHERE id = ?');
  const insertExam = db.prepare(
    'INSERT INTO exams (id, title, header_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
  );
  const insertQuestion = db.prepare(
    `INSERT INTO questions (
      id, exam_id, sort_order, prompt, code_block,
      option_style, option_layout, options_json, score, blank_lines,
      images_json, image_layout, after_images_text, after_images_position,
      tables_json, answer_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const autoAcademicYear = getCurrentAcademicYear();
  const autoDatePrefix = getCurrentPersianDatePrefix();
  const autoDateToday = getCurrentPersianDateString();

  const longEnglishExam: { header: ExamHeaderConfig; questions: ExamQuestion[] } = {
    header: {
      provinceOffice: 'اداره کل آموزش و پرورش استان',
      districtOffice: 'مدیریت آموزش و پرورش شهرستان',
      schoolAndShift: 'دبیرستان دوره اول – نوبت عصر',
      examTitleAndYear: `امتحان نوبت اول زبان انگلیسی پایه هشتم — سال تحصیلی ${autoAcademicYear}`,
      courseName: 'زبان انگلیسی (هشتم)',
      teacherName: '',
      examDate: autoDateToday,
      startTime: '۱۰:۰۰',
      duration: '۷۵ دقیقه',
      totalPages: '۲',
      pageNumber: '۱',
      seatLabel: 'شماره صندلی',
      stampText: 'محل مهر مدرسه',
      footerMessage: 'Good Luck',
      showGraderRow: true,
      repeatHeaderOnPages: false,
      persianFont: DEFAULT_PERSIAN_FONT,
      englishFont: DEFAULT_ENGLISH_FONT,
    },
    questions: [
      {
        id: 'en8-1',
        prompt: 'پاسخ مناسب را انتخاب کنید. (۱/۵ نمره)',
        codeBlock:
          'a) My classmate is not talkative. He is a ....... boy. (quiet – selfish – brave)\nb) He is buying a .......... to Mashhad. (gift – ticket – passport)\nc) They are .............. here for a week. (traveling – staying – changing)\nd) My brother’s (ride – riding) a bicycle in this picture.\ne) There (is – are) many cars in this picture.\nf) We are ............... money at the airport. (exchanging – buying – filling)',
        optionStyle: 'none',
        optionLayout: 'auto',
        options: ['', '', '', ''],
        score: '۱/۵',
        blankLines: 0,
      },
      {
        id: 'en8-2',
        prompt: 'کلمه ناهماهنگ را مشخص کنید. (۱ نمره)',
        codeBlock:
          'A) kind – angry – patient – clever – lazy\nB) ticket – map – hotel – rude – passport',
        optionStyle: 'none',
        optionLayout: 'auto',
        options: ['', '', '', ''],
        score: '۱',
        blankLines: 1,
      },
      {
        id: 'en8-3',
        prompt: 'برای هر کدام از کلمات زیر یک متضاد بنویسید. (۰/۵ نمره)',
        codeBlock: '1. take off  #  ................          2. check in  #  ................',
        optionStyle: 'none',
        optionLayout: 'auto',
        options: ['', '', '', ''],
        score: '۰/۵',
        blankLines: 1,
      },
      {
        id: 'en8-4',
        prompt:
          'There is a red table in the kitchen. The ................ are red too.',
        codeBlock: '',
        optionStyle: 'abcd_en',
        optionLayout: 'grid',
        options: [
          "table's legs",
          'table of the legs',
          'legs of the table',
          'color of the chair',
        ],
        score: '۰/۵',
        blankLines: 0,
      },
      {
        id: 'en8-5',
        prompt: 'The plane .........................',
        codeBlock: '',
        optionStyle: 'abcd_en',
        optionLayout: 'row',
        options: ['are landing', 'land', "doesn't takes off", 'is taking off'],
        score: '۰/۵',
        blankLines: 0,
      },
      {
        id: 'en8-6',
        prompt:
          'We are at the hotel. My father is .............. out the reservation form.',
        codeBlock: '',
        optionStyle: 'abcd_en',
        optionLayout: 'row',
        options: ['filling', 'checking', 'booking', 'packing'],
        score: '۰/۵',
        blankLines: 0,
      },
      {
        id: 'en8-7',
        prompt: 'جاهای خالی را با لغات داده شده کامل کنید. (۲ نمره)',
        codeBlock:
          '(polite / exchange / setting / boarding / careful / reading / cooking / reciting)\n1. My brother isn\'t a rude boy. He\'s ................ .\n2. I don\'t have enough dollars. I need to ................ money.\n3. Nasrin always helps her mom. She\'s ................ the table now.\n4. Now they\'re ................ the plane at the airport.\n5. I\'m not a ................ person. I usually forget important things.\n6. That German tourist is ................ the map now.\n7. My mother is ................ the New Year meal.\n8. My grandfather is ................ poems of Hafez now.',
        optionStyle: 'none',
        optionLayout: 'auto',
        options: ['', '', '', ''],
        score: '۲',
        blankLines: 0,
      },
      {
        id: 'en8-8',
        prompt:
          'جملات زیر را با توجه به کلمه داخل پرانتز تغییر دهید یا کامل کنید. (۲ نمره)',
        codeBlock:
          '1. Are the boys playing football now? (Yes, ...)\n2. What is your friend doing at the airport? (check the passport)',
        optionStyle: 'none',
        optionLayout: 'auto',
        options: ['', '', '', ''],
        score: '۲',
        blankLines: 2,
      },
      {
        id: 'en8-9',
        prompt: 'با کلمات به‌هم‌ریخته زیر یک جمله صحیح بسازید. (۱/۵ نمره)',
        codeBlock:
          '1. is / a / student / hard-working / Ali / .\n2. packing / are / for / a / trip / they / ?',
        optionStyle: 'none',
        optionLayout: 'auto',
        options: ['', '', '', ''],
        score: '۱/۵',
        blankLines: 2,
      },
    ],
  };

  const now = new Date().toISOString();
  const presets = [
    { id: 'exam-tenth-english-1', title: PRESET_TENTH_ENGLISH_1.label, data: PRESET_TENTH_ENGLISH_1 },
    { id: 'exam-tenth-english-2', title: PRESET_TENTH_ENGLISH_2.label, data: PRESET_TENTH_ENGLISH_2 },
    { id: 'exam-teory-1403', title: 'آزمون طولانی ۲۷ سوالی — تئوری PHP', data: PRESET_TEORY },
    { id: 'exam-ninth-english-std', title: PRESET_NINTH_ENGLISH.label, data: PRESET_NINTH_ENGLISH },
    { id: 'exam-eighth-english-std', title: PRESET_EIGHTH_ENGLISH.label, data: PRESET_EIGHTH_ENGLISH },
    { id: 'exam-grade8-long', title: 'آزمون طولانی زبان انگلیسی هشتم (نمونه دوزبانه)', data: longEnglishExam },
    { id: 'exam-amali-1403', title: PRESET_AMALI.label, data: PRESET_AMALI },
    { id: 'exam-sarbarg-empty', title: PRESET_SARBARG.label, data: PRESET_SARBARG },
  ];

  const tx = db.transaction(() => {
    for (const p of presets) {
      const existing = checkExam.get(p.id) as { id: string } | undefined;
      if (existing) {
        // Gently upgrade stale hardcoded 1403-1404 seed headers to the current academic year without touching custom edits
        const row = db
          .prepare('SELECT title, header_json FROM exams WHERE id = ?')
          .get(p.id) as { title: string; header_json: string } | undefined;
        if (row) {
          try {
            const parsed = JSON.parse(row.header_json) as ExamHeaderConfig;
            let changed = false;
            const reversedAcademicYear = autoAcademicYear.includes('-')
              ? autoAcademicYear.split('-').reverse().join('-')
              : '';
            if (parsed.examTitleAndYear && parsed.examTitleAndYear.includes('۱۴۰۳-۱۴۰۴')) {
              parsed.examTitleAndYear = parsed.examTitleAndYear.replace('۱۴۰۳-۱۴۰۴', autoAcademicYear);
              changed = true;
            } else if (
              reversedAcademicYear &&
              parsed.examTitleAndYear &&
              parsed.examTitleAndYear.includes(reversedAcademicYear)
            ) {
              parsed.examTitleAndYear = parsed.examTitleAndYear.replace(
                reversedAcademicYear,
                autoAcademicYear
              );
              changed = true;
            }
            if (parsed.examDate === '۱۴۰۳/۱۰/' || parsed.examDate === '۱۴۰۳/۱۰/۱۵') {
              parsed.examDate = parsed.examDate === '۱۴۰۳/۱۰/۱۵' ? autoDateToday : autoDatePrefix;
              changed = true;
            }
            const nextTitle = row.title.includes('دی ۱۴۰۳') ? p.title : row.title;
            if (changed || nextTitle !== row.title) {
              db.prepare('UPDATE exams SET title = ?, header_json = ? WHERE id = ?').run(
                nextTitle,
                JSON.stringify(parsed),
                p.id
              );
            }
          } catch {
            // ignore malformed JSON
          }
        }
        continue;
      }
      insertExam.run(p.id, p.title, JSON.stringify(p.data.header), now, now);
      p.data.questions.forEach((q, idx) => {
        const imgs = Array.isArray(q.images) ? q.images : [];
        const imgLayout = normalizeImageLayout(q.imageLayout) || (imgs.length >= 2 ? 'row' : 'stack');
        const afterPos = normalizeAfterImagesPosition(q.afterImagesPosition);
        insertQuestion.run(
          `${p.id}-${q.id}`,
          p.id,
          idx,
          q.prompt,
          q.codeBlock,
          q.optionStyle,
          q.optionLayout,
          JSON.stringify(q.options),
          q.score,
          q.blankLines,
          JSON.stringify(imgs),
          imgLayout,
          q.afterImagesText || '',
          afterPos,
          JSON.stringify(q.tables ?? []),
          JSON.stringify(q.answer ?? {})
        );
      });
    }

    // Clean up old duplicated seed rows from question_bank since all exam questions are now browsable directly
    db.prepare(
      "DELETE FROM question_bank WHERE id LIKE 'bank-amali-%' OR id LIKE 'bank-teory-%'"
    ).run();
  });

  tx();
}

seedInitialData();
const UPLOADS_DIR = initAuthAndStorageSchema(db, DATA_DIR);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '45mb' }));

const authMw = createAuthMiddleware(db);
registerAuthAndAdminRoutes(app, db, UPLOADS_DIR, authMw);
registerAdminBackupRoutes(app, db, DATA_DIR, authMw);

function checkInlineStorageQuota(
  userId: string,
  role: string,
  quotaBytes: number,
  incomingBytes: number,
  replacingBytes = 0
): string | null {
  const storage = computeUserStorage(db, userId, role, quotaBytes);
  if (storage.isUnlimited) return null;
  const projected = Math.max(0, storage.usedBytes - replacingBytes) + incomingBytes;
  if (projected > storage.quotaBytes) {
    const limitMb = Math.round(storage.quotaBytes / (1024 * 1024));
    return `سقف فضای آپلود شما (${limitMb} مگابایت) تکمیل شده است. لطفاً برخی فایل‌ها یا تصاویر را حذف کنید.`;
  }
  return null;
}

function measureExamInlineImageBytes(header: ExamHeaderConfig | undefined, questions: ExamQuestion[] | undefined): number {
  let bytes = estimateImagesArrayBytes(header?.pageImages);
  if (Array.isArray(questions)) {
    for (const q of questions) {
      bytes += estimateImagesArrayBytes(q?.images);
    }
  }
  return bytes;
}

function measureStoredExamImageBytes(examId: string): number {
  let bytes = 0;
  const eRow = db.prepare('SELECT header_json FROM exams WHERE id = ?').get(examId) as { header_json: string } | undefined;
  if (eRow) {
    try {
      bytes += estimateImagesArrayBytes((JSON.parse(eRow.header_json) as { pageImages?: unknown })?.pageImages);
    } catch {
      // ignore
    }
  }
  const qRows = db.prepare('SELECT images_json FROM questions WHERE exam_id = ?').all(examId) as { images_json: string }[];
  for (const qr of qRows) {
    try {
      bytes += estimateImagesArrayBytes(JSON.parse(qr.images_json));
    } catch {
      // ignore
    }
  }
  return bytes;
}

const MAX_PAGE_IMAGE_BYTES = 200 * 1024; // 200KB

function validateImageArray(
  images: Array<{ dataUrl?: string; sizeBytes?: number }> | undefined
): string | null {
  if (!Array.isArray(images)) return null;
  for (const img of images) {
    if (!img || typeof img.dataUrl !== 'string') continue;
    if (typeof img.sizeBytes === 'number' && img.sizeBytes > MAX_PAGE_IMAGE_BYTES) {
      return 'حجم هر تصویر نباید بیشتر از ۲۰۰ کیلوبایت (200KB) باشد.';
    }
    const commaIdx = img.dataUrl.indexOf(',');
    if (commaIdx !== -1) {
      const b64 = img.dataUrl.slice(commaIdx + 1);
      const estimatedBytes = Math.floor((b64.length * 3) / 4);
      if (estimatedBytes > MAX_PAGE_IMAGE_BYTES + 2048) {
        return 'حجم هر تصویر نباید بیشتر از ۲۰۰ کیلوبایت (200KB) باشد.';
      }
    }
  }
  return null;
}

function validatePageImages(header: ExamHeaderConfig | undefined): string | null {
  return validateImageArray(header?.pageImages);
}

function validateQuestionsImages(questions: ExamQuestion[] | undefined): string | null {
  if (!Array.isArray(questions)) return null;
  for (const q of questions) {
    const err = validateImageArray(q?.images);
    if (err) return err;
  }
  return null;
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, db: 'sqlite', path: 'data/exams.db' });
});

app.get('/api/exams', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const scope = typeof req.query.scope === 'string' ? req.query.scope.trim() : 'accessible';
  const ownerId = typeof req.query.ownerId === 'string' ? req.query.ownerId.trim() : '';
  const summary = getAccessibleExamsForUser(db, user, { scope, ownerId });
  res.json({ exams: summary });
});

app.get('/api/exams/:id', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const access = checkUserCanReadExam(db, user, req.params.id);
  const exam = db
    .prepare('SELECT id, title, header_json, created_at, updated_at, owner_user_id, is_public FROM exams WHERE id = ?')
    .get(req.params.id) as (ExamRow & { owner_user_id?: string; is_public?: number }) | undefined;

  if (!exam) {
    res.status(404).json({ error: 'آزمون مورد نظر یافت نشد.' });
    return;
  }

  if (!access.allowed) {
    res.status(403).json({ error: 'شما به این آزمون دسترسی ندارید.' });
    return;
  }

  const qRows = db
    .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC')
    .all(exam.id) as QuestionRow[];

  const rawHeader = JSON.parse(exam.header_json) as ExamHeaderConfig;
  const userHeaderPrefs = getUserHeaderPrefs(db, user.id);
  const effectiveHeader = applyUserHeaderPrefs(rawHeader, userHeaderPrefs);

  res.json({
    id: exam.id,
    title: exam.title,
    header: effectiveHeader,
    questions: qRows.map(mapQuestionRow),
    createdAt: exam.created_at,
    updatedAt: exam.updated_at,
    ownerUserId: access.ownerUserId,
    ownerName: access.ownerName,
    isPublic: access.isPublic,
    accessType: access.accessType,
    canEdit: access.canEdit,
    sharedByName: access.sharedByName,
  });
});

app.post('/api/exams', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const body = req.body as {
    title?: string;
    header?: ExamHeaderConfig;
    questions?: ExamQuestion[];
    isPublic?: boolean;
  };

  const title = (body.title || 'آزمون جدید').trim();
  const baseHeader: ExamHeaderConfig =
    body.header && typeof body.header === 'object'
      ? { ...PRESET_SARBARG.header, ...body.header }
      : { ...PRESET_SARBARG.header };
  const userHeaderPrefs = getUserHeaderPrefs(db, user.id);
  const header: ExamHeaderConfig = applyUserHeaderPrefs(baseHeader, userHeaderPrefs);
  const imgErr = validatePageImages(header) || validateQuestionsImages(body.questions);
  if (imgErr) {
    res.status(400).json({ error: imgErr });
    return;
  }
  const questions = Array.isArray(body.questions) ? body.questions : [];
  const incomingImgBytes = measureExamInlineImageBytes(header, questions);
  const quotaErr = checkInlineStorageQuota(user.id, user.role, user.storageQuotaBytes, incomingImgBytes, 0);
  if (quotaErr) {
    res.status(413).json({ error: quotaErr });
    return;
  }

  const isPublic = user.role === 'super_admin' && body.isPublic === true ? 1 : 0;
  const id = `exam-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const metaCols = resolveExamMetaCols(header);
  if (metaCols.examGrade) header.examGrade = metaCols.examGrade;
  if (metaCols.examTerm) header.examTerm = metaCols.examTerm;
  if (metaCols.examTrack) header.examTrack = metaCols.examTrack;

  const tx = db.transaction(() => {
    db.prepare(
      'INSERT INTO exams (id, title, header_json, exam_grade, exam_term, exam_track, owner_user_id, is_public, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(id, title, JSON.stringify(header), metaCols.examGrade, metaCols.examTerm, metaCols.examTrack, user.id, isPublic, now, now);

    const insertQ = db.prepare(
      `INSERT INTO questions (
        id, exam_id, sort_order, prompt, code_block,
        option_style, option_layout, options_json, score, blank_lines,
        images_json, image_layout, after_images_text, after_images_position, tables_json, matching_json, answer_json, body_html, row_label
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const insertedQuestions: ExamQuestion[] = [];
    questions.forEach((q, idx) => {
      const freshId = `q-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
      const normOptions = Array.isArray(q.options)
        ? [
            String(q.options[0] ?? ''),
            String(q.options[1] ?? ''),
            String(q.options[2] ?? ''),
            String(q.options[3] ?? ''),
          ]
        : ['', '', '', ''];
      const normImages = Array.isArray(q.images) ? q.images : [];
      const normImageLayout =
        normalizeImageLayout(q.imageLayout) || (normImages.length >= 2 ? 'row' : 'stack');
      const normAfterPos = normalizeAfterImagesPosition(q.afterImagesPosition);
      const normTables = Array.isArray(q.tables) ? q.tables : [];
      const normMatching = normalizeMatchingObject(q.matching);
      const normAnswer = normalizeAnswerObject(q.answer);
      const qRec = q as unknown as Record<string, unknown>;
      const normBodyHtml = sanitizeIncomingBodyHtml(qRec.bodyHtml ?? qRec.body_html);
      const normRowLabel = String(q.rowLabel ?? qRec.row_label ?? '').trim().slice(0, 16);

      insertQ.run(
        freshId,
        id,
        idx,
        q.prompt || '',
        q.codeBlock || '',
        q.optionStyle || 'none',
        q.optionLayout || 'auto',
        JSON.stringify(normOptions),
        q.score || '۰',
        Number(q.blankLines) || 0,
        JSON.stringify(normImages),
        normImageLayout,
        q.afterImagesText || '',
        normAfterPos,
        JSON.stringify(normTables),
        JSON.stringify(normMatching ?? {}),
        JSON.stringify(normAnswer ?? {}),
        normBodyHtml,
        normRowLabel
      );
      insertedQuestions.push({
        ...q,
        id: freshId,
        ...(normBodyHtml ? { bodyHtml: normBodyHtml } : { bodyHtml: undefined }),
        options: normOptions as [string, string, string, string],
        images: normImages,
        imageLayout: normImageLayout,
        afterImagesPosition: normAfterPos,
        tables: normTables,
        matching: normMatching,
        answer: normAnswer,
      });
    });
    return insertedQuestions;
  });

  const savedQuestions = tx();

  res.status(201).json({
    id,
    title,
    header,
    questions: savedQuestions,
    createdAt: now,
    updatedAt: now,
    ownerUserId: user.id,
    ownerName: user.fullName,
    isPublic: isPublic === 1,
    accessType: 'owner',
    canEdit: true,
  });
});

app.post('/api/exams/import-batch', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const body = req.body as {
    exams?: Array<{
      title?: string;
      header?: Partial<ExamHeaderConfig>;
      questions?: ExamQuestion[];
    }>;
  };

  const incomingExams = Array.isArray(body?.exams) ? body.exams : [];
  if (incomingExams.length === 0) {
    res.status(400).json({ error: 'هیچ آزمونی برای ورود دسته‌جمعی ارسال نشده است.' });
    return;
  }

  const userHeaderPrefs = getUserHeaderPrefs(db, user.id);
  const prepared: Array<{
    title: string;
    header: ExamHeaderConfig;
    questions: ExamQuestion[];
    metaCols: { examGrade: string; examTerm: string; examTrack: string };
  }> = [];
  let totalIncomingBytes = 0;

  for (let i = 0; i < incomingExams.length; i++) {
    const item = incomingExams[i];
    if (!item || typeof item !== 'object') continue;
    const baseHeader: ExamHeaderConfig =
      item.header && typeof item.header === 'object'
        ? { ...PRESET_SARBARG.header, ...item.header }
        : { ...PRESET_SARBARG.header };
    const header: ExamHeaderConfig = applyUserHeaderPrefs(baseHeader, userHeaderPrefs);
    const questions = Array.isArray(item.questions) ? item.questions : [];
    const imgErr = validatePageImages(header) || validateQuestionsImages(questions);
    if (imgErr) {
      res.status(400).json({ error: imgErr });
      return;
    }
    totalIncomingBytes += measureExamInlineImageBytes(header, questions);
    const metaCols = resolveExamMetaCols(header);
    if (metaCols.examGrade) {
      header.examGrade = metaCols.examGrade;
      if (!header.gradeLevel) header.gradeLevel = metaCols.examGrade;
    }
    if (metaCols.examTerm) header.examTerm = metaCols.examTerm;
    if (metaCols.examTrack) {
      header.examTrack = metaCols.examTrack;
      if (!header.fieldOfStudy) header.fieldOfStudy = metaCols.examTrack;
    }
    const title = String(item.title || header.courseName || `آزمون ایمپورت‌شده ${i + 1}`).trim() || `آزمون ایمپورت‌شده ${i + 1}`;
    prepared.push({ title, header, questions, metaCols });
  }

  if (prepared.length === 0) {
    res.status(400).json({ error: 'هیچ آزمون معتبری برای ساخت یافت نشد.' });
    return;
  }

  const quotaErr = checkInlineStorageQuota(user.id, user.role, user.storageQuotaBytes, totalIncomingBytes, 0);
  if (quotaErr) {
    res.status(413).json({ error: quotaErr });
    return;
  }

  const now = new Date().toISOString();
  const baseStamp = Date.now();
  const insertExamStmt = db.prepare(
    'INSERT INTO exams (id, title, header_json, exam_grade, exam_term, exam_track, owner_user_id, is_public, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)'
  );
  const insertQ = db.prepare(
    `INSERT INTO questions (
      id, exam_id, sort_order, prompt, code_block,
      option_style, option_layout, options_json, score, blank_lines,
      images_json, image_layout, after_images_text, after_images_position, tables_json, matching_json, answer_json, body_html, row_label
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const createdIds = db.transaction(() => {
    const ids: string[] = [];
    prepared.forEach((ex, exIdx) => {
      const id = `exam-${baseStamp}-${exIdx}-${Math.random().toString(36).slice(2, 6)}`;
      insertExamStmt.run(
        id,
        ex.title,
        JSON.stringify(ex.header),
        ex.metaCols.examGrade,
        ex.metaCols.examTerm,
        ex.metaCols.examTrack,
        user.id,
        now,
        now
      );
      ex.questions.forEach((q, idx) => {
        const freshId = `q-${baseStamp}-${exIdx}-${idx}-${Math.random().toString(36).slice(2, 5)}`;
        const normOptions = Array.isArray(q.options)
          ? [
              String(q.options[0] ?? ''),
              String(q.options[1] ?? ''),
              String(q.options[2] ?? ''),
              String(q.options[3] ?? ''),
            ]
          : ['', '', '', ''];
        const normImages = Array.isArray(q.images) ? q.images : [];
        const normImageLayout =
          normalizeImageLayout(q.imageLayout) || (normImages.length >= 2 ? 'row' : 'stack');
        const normAfterPos = normalizeAfterImagesPosition(q.afterImagesPosition);
        const normTables = Array.isArray(q.tables) ? q.tables : [];
        const normMatching = normalizeMatchingObject(q.matching);
        const normAnswer = normalizeAnswerObject(q.answer);
        const qRec = q as unknown as Record<string, unknown>;
        const normBodyHtml = sanitizeIncomingBodyHtml(qRec.bodyHtml ?? qRec.body_html);
        const normRowLabel = String(q.rowLabel ?? qRec.row_label ?? '').trim().slice(0, 16);

        insertQ.run(
          freshId,
          id,
          idx,
          q.prompt || '',
          q.codeBlock || '',
          q.optionStyle || 'none',
          q.optionLayout || 'auto',
          JSON.stringify(normOptions),
          q.score || '۰',
          Number(q.blankLines) || 0,
          JSON.stringify(normImages),
          normImageLayout,
          q.afterImagesText || '',
          normAfterPos,
          JSON.stringify(normTables),
          JSON.stringify(normMatching ?? {}),
          JSON.stringify(normAnswer ?? {}),
          normBodyHtml,
          normRowLabel
        );
      });
      ids.push(id);
    });
    return ids;
  })();

  res.status(201).json({
    ok: true,
    count: createdIds.length,
    createdIds,
    firstExamId: createdIds[0] || null,
  });
});

app.post('/api/exams/:id/clone', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const access = checkUserCanReadExam(db, user, req.params.id);
  if (!access.allowed) {
    res.status(403).json({ error: 'شما به این آزمون دسترسی ندارید.' });
    return;
  }

  const sourceExam = db
    .prepare('SELECT id, title, header_json FROM exams WHERE id = ?')
    .get(req.params.id) as ExamRow | undefined;
  if (!sourceExam) {
    res.status(404).json({ error: 'آزمون مبدا یافت نشد.' });
    return;
  }

  const srcBytes = measureStoredExamImageBytes(sourceExam.id);
  const quotaErr = checkInlineStorageQuota(user.id, user.role, user.storageQuotaBytes, srcBytes, 0);
  if (quotaErr) {
    res.status(413).json({ error: quotaErr });
    return;
  }

  const body = (req.body || {}) as { title?: unknown };
  const customTitle = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : '';
  const nextTitle = customTitle || `${sourceExam.title} (کپی من)`;
  const newId = `exam-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();
  const srcQuestions = db
    .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC')
    .all(sourceExam.id) as QuestionRow[];

  const srcHeaderParsed = (() => {
    try {
      return JSON.parse(sourceExam.header_json) as ExamHeaderConfig;
    } catch {
      return PRESET_SARBARG.header;
    }
  })();
  const clonedHeader = applyUserHeaderPrefs(srcHeaderParsed, getUserHeaderPrefs(db, user.id));
  const clonedMetaCols = resolveExamMetaCols(clonedHeader);

  const tx = db.transaction(() => {
    db.prepare(
      'INSERT INTO exams (id, title, header_json, exam_grade, exam_term, exam_track, owner_user_id, is_public, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)'
    ).run(
      newId,
      nextTitle,
      JSON.stringify(clonedHeader),
      clonedMetaCols.examGrade,
      clonedMetaCols.examTerm,
      clonedMetaCols.examTrack,
      user.id,
      now,
      now
    );

    const insertQ = db.prepare(
      `INSERT INTO questions (
        id, exam_id, sort_order, prompt, code_block,
        option_style, option_layout, options_json, score, blank_lines,
        images_json, image_layout, after_images_text, after_images_position, tables_json, matching_json, answer_json, body_html, row_label
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    srcQuestions.forEach((row, idx) => {
      insertQ.run(
        `q-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        newId,
        idx,
        row.prompt,
        row.code_block,
        row.option_style,
        row.option_layout,
        row.options_json,
        row.score,
        row.blank_lines,
        row.images_json || '[]',
        row.image_layout || 'row',
        row.after_images_text || '',
        row.after_images_position || 'below',
        row.tables_json || '[]',
        row.matching_json || '{}',
        row.answer_json || '{}',
        row.body_html || '',
        row.row_label || ''
      );
    });

    db.prepare('UPDATE exams SET usage_count = COALESCE(usage_count, 0) + 1 WHERE id = ?').run(sourceExam.id);
  });

  tx();
  res.status(201).json({ id: newId, title: nextTitle });
});

app.put('/api/exams/:id', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const existing = db
    .prepare('SELECT id, title, header_json, owner_user_id, is_public FROM exams WHERE id = ?')
    .get(req.params.id) as (ExamRow & { owner_user_id: string; is_public: number }) | undefined;

  if (!existing) {
    res.status(404).json({ error: 'آزمون یافت نشد.' });
    return;
  }

  const isOwnerOrAdmin = existing.owner_user_id === user.id || user.role === 'super_admin';
  const isPublicExam = Number(existing.is_public) === 1;

  if (!isOwnerOrAdmin && !isPublicExam) {
    res.status(403).json({
      error: 'این آزمون اشتراکی است و فقط قابل مشاهده است. برای ویرایش ابتدا «کپی در آزمون‌های من» را بزنید.',
    });
    return;
  }

  const body = req.body as {
    title?: string;
    header?: ExamHeaderConfig;
    questions?: ExamQuestion[];
  };

  const existingHeaderRaw = (() => {
    try {
      return JSON.parse(existing.header_json) as ExamHeaderConfig;
    } catch {
      return PRESET_SARBARG.header;
    }
  })();
  const existingUserPrefs = getUserHeaderPrefs(db, user.id);
  const existingHeaderEffective = applyUserHeaderPrefs(existingHeaderRaw, existingUserPrefs);

  const nextTitle = (body.title ?? existing.title).trim() || existing.title;
  const nextHeader = body.header ?? existingHeaderEffective;
  const imgErr = validatePageImages(nextHeader) || validateQuestionsImages(body.questions);
  if (imgErr) {
    res.status(400).json({ error: imgErr });
    return;
  }

  // هر زمان کاربر سربرگ را تغییر داد، تنظیمات شخصی سربرگ او (به‌جز نام درس) برای همه آزمون‌ها ذخیره می‌شود
  if (body.header && hasPersistentHeaderChanged(existingHeaderEffective, nextHeader)) {
    saveUserHeaderPrefs(db, user.id, nextHeader);
  }

  const now = new Date().toISOString();

  // اگر کاربر غیرمالک در حال ویرایش یک آزمون از بانک سوالات عمومی باشد،
  // بدون هیچ محدودیت یا پیام خطایی، نسخه شخصی او به‌صورت خودکار ساخته و ویرایش ذخیره می‌شود
  if (!isOwnerOrAdmin && isPublicExam) {
    const incomingQuestions = Array.isArray(body.questions)
      ? body.questions
      : (db
          .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC')
          .all(existing.id) as QuestionRow[]
        ).map(mapQuestionRow);
    const incomingBytes = measureExamInlineImageBytes(nextHeader, incomingQuestions);
    const quotaErr = checkInlineStorageQuota(user.id, user.role, user.storageQuotaBytes, incomingBytes, 0);
    if (quotaErr) {
      res.status(413).json({ error: quotaErr });
      return;
    }

    const forkedId = `exam-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const forkedMetaCols = resolveExamMetaCols(nextHeader);
    const forkTx = db.transaction(() => {
      db.prepare(
        'INSERT INTO exams (id, title, header_json, exam_grade, exam_term, exam_track, owner_user_id, is_public, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)'
      ).run(
        forkedId,
        nextTitle,
        JSON.stringify(nextHeader),
        forkedMetaCols.examGrade,
        forkedMetaCols.examTerm,
        forkedMetaCols.examTrack,
        user.id,
        now,
        now
      );

      const insertQ = db.prepare(
        `INSERT INTO questions (
          id, exam_id, sort_order, prompt, code_block,
          option_style, option_layout, options_json, score, blank_lines,
          images_json, image_layout, after_images_text, after_images_position, tables_json, matching_json, answer_json, body_html, row_label
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      incomingQuestions.forEach((q, idx) => {
        const normMatching = normalizeMatchingObject(q.matching);
        const normAnswer = normalizeAnswerObject(q.answer);
        const qRec = q as unknown as Record<string, unknown>;
        const normBodyHtml = sanitizeIncomingBodyHtml(qRec.bodyHtml ?? qRec.body_html);
        const normRowLabel = String(q.rowLabel ?? qRec.row_label ?? '').trim().slice(0, 16);
        insertQ.run(
          `q-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          forkedId,
          idx,
          q.prompt || '',
          q.codeBlock || '',
          q.optionStyle || 'none',
          q.optionLayout || 'auto',
          JSON.stringify(q.options || ['', '', '', '']),
          q.score || '۰',
          Number(q.blankLines) || 0,
          JSON.stringify(Array.isArray(q.images) ? q.images : []),
          normalizeImageLayout(q.imageLayout) || ((q.images?.length ?? 0) >= 2 ? 'row' : 'stack'),
          q.afterImagesText || '',
          normalizeAfterImagesPosition(q.afterImagesPosition),
          JSON.stringify(Array.isArray(q.tables) ? q.tables : []),
          JSON.stringify(normMatching ?? {}),
          JSON.stringify(normAnswer ?? {}),
          normBodyHtml,
          normRowLabel
        );
      });

      db.prepare('UPDATE exams SET usage_count = COALESCE(usage_count, 0) + 1 WHERE id = ?').run(existing.id);
    });
    forkTx();

    const forkedRows = db
      .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC')
      .all(forkedId) as QuestionRow[];

    res.json({
      id: forkedId,
      title: nextTitle,
      header: nextHeader,
      questions: forkedRows.map(mapQuestionRow),
      updatedAt: now,
      forkedFromPublic: true,
      accessType: 'owner',
      canEdit: true,
      isPublic: false,
      ownerUserId: user.id,
      ownerName: user.fullName,
    });
    return;
  }

  const existingBytes = measureStoredExamImageBytes(existing.id);
  const incomingBytes = Array.isArray(body.questions)
    ? measureExamInlineImageBytes(nextHeader, body.questions)
    : existingBytes;
  const quotaErr = checkInlineStorageQuota(
    existing.owner_user_id,
    user.role,
    user.storageQuotaBytes,
    incomingBytes,
    existingBytes
  );
  if (quotaErr) {
    res.status(413).json({ error: quotaErr });
    return;
  }

  const nextMetaCols = resolveExamMetaCols(nextHeader);
  const tx = db.transaction(() => {
    db.prepare(
      'UPDATE exams SET title = ?, header_json = ?, exam_grade = ?, exam_term = ?, exam_track = ?, updated_at = ? WHERE id = ?'
    ).run(
      nextTitle,
      JSON.stringify(nextHeader),
      nextMetaCols.examGrade,
      nextMetaCols.examTerm,
      nextMetaCols.examTrack,
      now,
      existing.id
    );

    if (Array.isArray(body.questions)) {
      db.prepare('DELETE FROM questions WHERE exam_id = ?').run(existing.id);
      const insertQ = db.prepare(
        `INSERT INTO questions (
          id, exam_id, sort_order, prompt, code_block,
          option_style, option_layout, options_json, score, blank_lines,
          images_json, image_layout, after_images_text, after_images_position, tables_json, matching_json, answer_json, body_html, row_label
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      body.questions.forEach((q, idx) => {
        const normMatching = normalizeMatchingObject(q.matching);
        const normAnswer = normalizeAnswerObject(q.answer);
        const qRec = q as unknown as Record<string, unknown>;
        const normBodyHtml = sanitizeIncomingBodyHtml(qRec.bodyHtml ?? qRec.body_html);
        const normRowLabel = String(q.rowLabel ?? qRec.row_label ?? '').trim().slice(0, 16);
        insertQ.run(
          q.id || `q-${Date.now()}-${idx}`,
          existing.id,
          idx,
          q.prompt || '',
          q.codeBlock || '',
          q.optionStyle || 'none',
          q.optionLayout || 'auto',
          JSON.stringify(q.options || ['', '', '', '']),
          q.score || '۰',
          Number(q.blankLines) || 0,
          JSON.stringify(Array.isArray(q.images) ? q.images : []),
          normalizeImageLayout(q.imageLayout) || ((q.images?.length ?? 0) >= 2 ? 'row' : 'stack'),
          q.afterImagesText || '',
          normalizeAfterImagesPosition(q.afterImagesPosition),
          JSON.stringify(Array.isArray(q.tables) ? q.tables : []),
          JSON.stringify(normMatching ?? {}),
          JSON.stringify(normAnswer ?? {}),
          normBodyHtml,
          normRowLabel
        );
      });
    }
  });

  tx();

  const updatedRows = db
    .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC')
    .all(existing.id) as QuestionRow[];

  res.json({
    id: existing.id,
    title: nextTitle,
    header: nextHeader,
    questions: updatedRows.map(mapQuestionRow),
    updatedAt: now,
  });
});

app.patch('/api/exams/:id/rename', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const existing = db
    .prepare('SELECT id, title, owner_user_id FROM exams WHERE id = ?')
    .get(req.params.id) as { id: string; title: string; owner_user_id: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'آزمون یافت نشد.' });
    return;
  }
  if (existing.owner_user_id !== user.id && user.role !== 'super_admin') {
    res.status(403).json({ error: 'شما فقط می‌توانید نام آزمون‌های شخصی خود را تغییر دهید.' });
    return;
  }
  const body = (req.body || {}) as { title?: unknown };
  const nextTitle = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : '';
  if (!nextTitle) {
    res.status(400).json({ error: 'نام آزمون نمی‌تواند خالی باشد.' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare('UPDATE exams SET title = ?, updated_at = ? WHERE id = ?').run(nextTitle, now, existing.id);
  res.json({ ok: true, id: existing.id, title: nextTitle, updatedAt: now });
});

app.delete('/api/exams/:id', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const existing = db
    .prepare('SELECT id, owner_user_id FROM exams WHERE id = ?')
    .get(req.params.id) as { id: string; owner_user_id: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'آزمون یافت نشد.' });
    return;
  }
  if (existing.owner_user_id !== user.id && user.role !== 'super_admin') {
    res.status(403).json({ error: 'شما فقط می‌توانید آزمون‌های شخصی خود را حذف کنید.' });
    return;
  }
  db.prepare('DELETE FROM exams WHERE id = ?').run(existing.id);
  res.json({ deleted: true });
});

const MAX_PDF_BYTES = 12 * 1024 * 1024; // 12 MB
const PERSIAN_DIGITS_MAP = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

function toPersianScoreDigits(raw: string): string {
  const cleaned = String(raw || '').trim().slice(0, 12);
  if (!cleaned) return '۱';
  return cleaned
    .replace(/\./g, '/')
    .replace(/[0-9]/g, (d) => PERSIAN_DIGITS_MAP[Number(d)] ?? d);
}

app.post('/api/exams/import-pdf', authMw.requireAuth, async (req: AuthedRequest, res: Response) => {
  try {
    const user = req.authUser!;
    const body = req.body as {
      pdfBase64?: unknown;
      fileName?: unknown;
      mode?: unknown;
      targetExamId?: unknown;
      includeHeader?: unknown;
      examTitle?: unknown;
    };

    if (typeof body.pdfBase64 !== 'string' || !body.pdfBase64.trim()) {
      res.status(400).json({ error: 'فایل PDF ارسال نشده است.' });
      return;
    }

    const rawBase64 = body.pdfBase64
      .trim()
      .replace(/^data:application\/pdf;base64,/i, '')
      .replace(/\s+/g, '');

    if (!/^[A-Za-z0-9+/=]+$/.test(rawBase64)) {
      res.status(400).json({ error: 'فرمت داده‌های فایل PDF نامعتبر است.' });
      return;
    }

    const decoded = Buffer.from(rawBase64, 'base64');
    if (decoded.length === 0 || decoded.length > MAX_PDF_BYTES) {
      res.status(400).json({ error: 'حجم فایل PDF باید کمتر از ۱۲ مگابایت باشد.' });
      return;
    }

    // Verify authentic PDF magic header ("%PDF-")
    const pdfMagic = decoded.subarray(0, 5).toString('ascii');
    if (pdfMagic !== '%PDF-') {
      res.status(400).json({ error: 'فایل انتخاب‌شده یک فایل PDF معتبر نیست.' });
      return;
    }

    const mode = body.mode === 'append_exam' ? 'append_exam' : 'new_exam';
    const targetExamId = typeof body.targetExamId === 'string' ? body.targetExamId.trim() : '';
    const includeHeader = body.includeHeader === true;
    const customTitle = typeof body.examTitle === 'string' ? body.examTitle.trim().slice(0, 160) : '';
    const safeFileName =
      typeof body.fileName === 'string'
        ? body.fileName.replace(/\.pdf$/i, '').trim().slice(0, 120)
        : '';

    let existingExam: (ExamRow & { owner_user_id: string }) | undefined;
    if (mode === 'append_exam') {
      if (!targetExamId) {
        res.status(400).json({ error: 'شناسه آزمون مقصد مشخص نشده است.' });
        return;
      }
      existingExam = db
        .prepare('SELECT id, title, header_json, owner_user_id, created_at, updated_at FROM exams WHERE id = ?')
        .get(targetExamId) as (ExamRow & { owner_user_id: string }) | undefined;
      if (!existingExam) {
        res.status(404).json({ error: 'آزمون مقصد برای افزودن سوالات یافت نشد.' });
        return;
      }
      if (existingExam.owner_user_id !== user.id && user.role !== 'super_admin') {
        res.status(403).json({ error: 'شما مجاز به افزودن سوال به این آزمون نیستید.' });
        return;
      }
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error: 'کلید سرور هوش مصنوعی برای استخراج خودکار PDF پیکربندی نشده است.',
      });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const extractionPrompt = `شما یک متخصص دقیق استخراج سوالات امتحانی از فایل‌های PDF مدارس ایران (فارسی، انگلیسی، ریاضی، فنی و ...) هستید.
تمام سوالات موجود در این فایل PDF را به ترتیب دقیق و بدون جا انداختن هیچ سوال (حتی اگر شماره‌گذاری یک ردیف در جدول جا افتاده باشد) استخراج کن.

قوانین دقیق:
1. فیلد prompt: صورت اصلی سوال (به فارسی یا انگلیسی، بدون شماره ردیف ابتدای سوال و بدون کلمه «نمره»). اگر سوال زیربخش فارسی دارد در prompt بگذار.
2. فیلد codeBlock: متن‌های انگلیسی، جملات، مکالمه‌ها، متن Reading، کد برنامه‌نویسی، موارد شماره‌دار زیرمجموعه سوال (مثل 1. ... 2. ... یا A/B matching) را منظم و خط‌به‌خط در codeBlock قرار بده تا جهت نمایش LTR و فونت انگلیسی کاملاً درست باشد. اگر سوال کاملاً فارسی و کوتاه است، codeBlock را خالی بگذار.
3. اگر سوال چهارگزینه‌ای (تستی) با یک ساقه سوال است، optionStyle را برای گزینه‌های فارسی 'abcd_fa' و برای گزینه‌های انگلیسی 'abcd_en' بگذار و دقیقاً ۴ گزینه را در options بگذار. در غیر این صورت optionStyle را 'none' و options را [] بگذار.
4. اگر سوال دارای بانک کلمات یا جدول مشخص (مثلاً جدول کادر کلمات یا جدول تطبیقی) است، آن را در tables قرار بده (در قالب ماتریس رشته‌ای cells). در غیر این صورت tables را [] بگذار.
5. فیلد score: نمره هر سوال را دقیقاً مطابق ستون نمره یا پرانتز نمره در PDF با ارقام فارسی بنویس (مثلاً «۲»، «۱/۵»، «۰/۵»، «۳»).
6. فیلد blankLines: اگر سوال تشریحی نیاز به خط پاسخ خالی زیر سوال دارد تعداد خطوط مناسب (۰ تا ۴) وگرنه ۰ بگذار.
7. فیلد answer: کلید پاسخ صحیح پیشنهادی و خلاصه برای هر سوال را استخراج یا حل کن:
   - برای تستی: kind='mcq' و correctOption (عدد 0 تا 3؛ اگر نامشخص -1)
   - برای جاخالی: kind='blanks' و blankAnswers آرایه پاسخ‌های کوتاه
   - برای تشریحی/سایر: kind='descriptive' و answerText پاسخ کوتاه و منظم.
8. اطلاعات کلی آزمون (examTitle، courseName، gradeLevel) را هم در صورت وجود در PDF استخراج کن.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: rawBase64,
            },
          },
          { text: extractionPrompt },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            examTitle: { type: Type.STRING },
            courseName: { type: Type.STRING },
            gradeLevel: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  prompt: { type: Type.STRING },
                  codeBlock: { type: Type.STRING },
                  optionStyle: { type: Type.STRING },
                  optionLayout: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  score: { type: Type.STRING },
                  blankLines: { type: Type.INTEGER },
                  tables: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        headerRow: { type: Type.BOOLEAN },
                        cells: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.ARRAY,
                            items: { type: Type.STRING },
                          },
                        },
                      },
                      required: ['cells'],
                    },
                  },
                  answer: {
                    type: Type.OBJECT,
                    properties: {
                      kind: { type: Type.STRING },
                      correctOption: { type: Type.INTEGER },
                      blankAnswers: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      answerText: { type: Type.STRING },
                    },
                  },
                },
                required: ['prompt', 'score'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const rawText = response.text;
    if (!rawText) {
      res.status(502).json({ error: 'پاسخی از سرویس تحلیل PDF دریافت نشد. لطفاً دوباره تلاش کنید.' });
      return;
    }

    let parsed: {
      examTitle?: unknown;
      courseName?: unknown;
      gradeLevel?: unknown;
      questions?: unknown[];
    };
    try {
      parsed = JSON.parse(rawText);
    } catch {
      res.status(502).json({ error: 'خروجی تحلیل PDF قابل پردازش نبود. لطفاً دوباره تلاش کنید.' });
      return;
    }

    const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
    if (rawQuestions.length === 0) {
      res.status(422).json({ error: 'هیچ سوالی در فایل PDF شناسایی نشد.' });
      return;
    }

    const normalizedQuestions: ExamQuestion[] = rawQuestions
      .slice(0, 120)
      .map((item, idx) => {
        const q = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
        const prompt = String(q.prompt ?? '').trim().slice(0, 4000);
        const codeBlock = String(q.codeBlock ?? '').trim().slice(0, 8000);
        const rawOptStyle = String(q.optionStyle ?? 'none');
        const rawOpts = Array.isArray(q.options) ? q.options.map((o) => String(o ?? '').trim()) : [];
        const hasRealOpts = rawOpts.some((o) => o.length > 0);
        const optionStyle: 'none' | 'abcd_fa' | 'abcd_en' =
          hasRealOpts && (rawOptStyle === 'abcd_fa' || rawOptStyle === 'abcd_en')
            ? rawOptStyle
            : hasRealOpts
              ? /[A-Za-z]/.test(rawOpts.join(' ')) && !/[\u0600-\u06FF]/.test(rawOpts.join(' '))
                ? 'abcd_en'
                : 'abcd_fa'
              : 'none';
        const options: [string, string, string, string] = [
          rawOpts[0] ?? '',
          rawOpts[1] ?? '',
          rawOpts[2] ?? '',
          rawOpts[3] ?? '',
        ];
        const rawLayout = String(q.optionLayout ?? 'auto');
        const optionLayout: 'auto' | 'row' | 'grid' | 'stack' =
          rawLayout === 'row' || rawLayout === 'grid' || rawLayout === 'stack' ? rawLayout : 'auto';
        const score = toPersianScoreDigits(String(q.score ?? '۱'));
        const blankLines = Math.min(8, Math.max(0, Math.round(Number(q.blankLines) || 0)));

        const tables: QuestionTable[] = [];
        if (Array.isArray(q.tables)) {
          q.tables.slice(0, 4).forEach((t, tIdx) => {
            if (!t || typeof t !== 'object') return;
            const tr = t as { headerRow?: unknown; cells?: unknown };
            if (!Array.isArray(tr.cells) || tr.cells.length === 0) return;
            const matrix = tr.cells
              .slice(0, 20)
              .map((row) => (Array.isArray(row) ? row.slice(0, 12).map((c) => String(c ?? '')) : ['']));
            const colCount = Math.max(1, ...matrix.map((r) => r.length));
            const padded = matrix.map((r) =>
              r.length === colCount
                ? r
                : [...r, ...Array.from({ length: colCount - r.length }, () => '')]
            );
            tables.push({
              id: `pdf-tbl-${Date.now()}-${idx}-${tIdx}`,
              rows: padded.length,
              cols: colCount,
              cells: padded,
              widthPercent: 100,
              align: 'center',
              headerRow: Boolean(tr.headerRow),
            });
          });
        }

        let answer: QuestionAnswer | undefined;
        if (q.answer && typeof q.answer === 'object') {
          const a = q.answer as Record<string, unknown>;
          const rawCorrect = Number(a.correctOption);
          const correctOption =
            Number.isInteger(rawCorrect) && rawCorrect >= 0 && rawCorrect <= 3 ? rawCorrect : null;
          answer = normalizeAnswerObject({
            kind: a.kind,
            correctOption,
            blankAnswers: Array.isArray(a.blankAnswers) ? a.blankAnswers : undefined,
            answerText: typeof a.answerText === 'string' ? a.answerText : '',
          });
        }

        return {
          id: `pdfq-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          prompt,
          codeBlock,
          optionStyle,
          optionLayout,
          options,
          score,
          blankLines,
          images: [],
          imageLayout: 'stack' as const,
          afterImagesText: '',
          afterImagesPosition: 'below' as const,
          tables,
          answer,
        };
      })
      .filter((q) => q.prompt.length > 0 || q.codeBlock.length > 0 || (q.tables?.length ?? 0) > 0);

    if (normalizedQuestions.length === 0) {
      res.status(422).json({ error: 'سوال معتبری برای ذخیره در فایل PDF یافت نشد.' });
      return;
    }

    const now = new Date().toISOString();
    const insertQ = db.prepare(
      `INSERT INTO questions (
        id, exam_id, sort_order, prompt, code_block,
        option_style, option_layout, options_json, score, blank_lines,
        images_json, image_layout, after_images_text, after_images_position, tables_json, answer_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    if (mode === 'append_exam' && existingExam) {
      const targetId = existingExam.id;
      const existingHeader = JSON.parse(existingExam.header_json) as ExamHeaderConfig;
      const nextHeader: ExamHeaderConfig =
        body.includeHeader === false
          ? { ...existingHeader, showHeader: false }
          : body.includeHeader === true
            ? { ...existingHeader, showHeader: true }
            : existingHeader;

      const tx = db.transaction(() => {
        const maxRow = db
          .prepare('SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM questions WHERE exam_id = ?')
          .get(targetId) as { maxOrder: number };
        const startOrder = (maxRow?.maxOrder ?? -1) + 1;

        normalizedQuestions.forEach((q, idx) => {
          insertQ.run(
            q.id,
            targetId,
            startOrder + idx,
            q.prompt,
            q.codeBlock,
            q.optionStyle,
            q.optionLayout,
            JSON.stringify(q.options),
            q.score,
            q.blankLines,
            JSON.stringify(q.images ?? []),
            q.imageLayout || 'stack',
            q.afterImagesText || '',
            q.afterImagesPosition || 'below',
            JSON.stringify(q.tables ?? []),
            JSON.stringify(q.answer ?? {})
          );
        });

        db.prepare('UPDATE exams SET header_json = ?, updated_at = ? WHERE id = ?').run(
          JSON.stringify(nextHeader),
          now,
          targetId
        );
      });
      tx();

      const allRows = db
        .prepare('SELECT * FROM questions WHERE exam_id = ? ORDER BY sort_order ASC')
        .all(targetId) as QuestionRow[];

      res.status(201).json({
        id: targetId,
        title: existingExam.title,
        header: nextHeader,
        questions: allRows.map(mapQuestionRow),
        extractedCount: normalizedQuestions.length,
        mode: 'append_exam',
        updatedAt: now,
      });
      return;
    }

    const extractedTitle = typeof parsed.examTitle === 'string' ? parsed.examTitle.trim() : '';
    const extractedCourse = typeof parsed.courseName === 'string' ? parsed.courseName.trim() : '';
    const extractedGrade = typeof parsed.gradeLevel === 'string' ? parsed.gradeLevel.trim() : '';

    const finalTitle =
      customTitle ||
      extractedTitle ||
      (safeFileName ? `آزمون استخراج‌شده از ${safeFileName}` : 'آزمون استخراج‌شده از PDF');

    const newExamId = `exam-pdf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newHeader: ExamHeaderConfig = {
      ...PRESET_SARBARG.header,
      courseName: extractedCourse || PRESET_SARBARG.header.courseName,
      gradeLevel: extractedGrade || '',
      examTitleAndYear: extractedTitle || PRESET_SARBARG.header.examTitleAndYear,
      showHeader: includeHeader,
      englishFont: 'Times New Roman',
    };

    const tx = db.transaction(() => {
      db.prepare(
        'INSERT INTO exams (id, title, header_json, owner_user_id, is_public, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)'
      ).run(newExamId, finalTitle, JSON.stringify(newHeader), user.id, now, now);

      normalizedQuestions.forEach((q, idx) => {
        insertQ.run(
          q.id,
          newExamId,
          idx,
          q.prompt,
          q.codeBlock,
          q.optionStyle,
          q.optionLayout,
          JSON.stringify(q.options),
          q.score,
          q.blankLines,
          JSON.stringify(q.images ?? []),
          q.imageLayout || 'stack',
          q.afterImagesText || '',
          q.afterImagesPosition || 'below',
          JSON.stringify(q.tables ?? []),
          JSON.stringify(q.answer ?? {})
        );
      });
    });
    tx();

    res.status(201).json({
      id: newExamId,
      title: finalTitle,
      header: newHeader,
      questions: normalizedQuestions,
      extractedCount: normalizedQuestions.length,
      mode: 'new_exam',
      createdAt: now,
      updatedAt: now,
    });
  } catch (err) {
    console.error('PDF import error:', err);
    const msg =
      err instanceof Error && err.message
        ? `خطا در پردازش هوشمند PDF: ${err.message}`
        : 'خطای غیرمنتظره در تحلیل فایل PDF رخ داد.';
    res.status(500).json({ error: msg });
  }
});

app.get('/api/question-bank', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const examIdFilter = typeof req.query.examId === 'string' ? req.query.examId.trim() : '';
  const sourcesOnly = req.query.sourcesOnly === '1' || req.query.sourcesOnly === 'true';
  const ownerIdFilter =
    user.role === 'super_admin' && typeof req.query.ownerId === 'string'
      ? req.query.ownerId.trim()
      : '';

  const accessibleExams = getAccessibleExamsForUser(db, user, {
    scope: ownerIdFilter ? 'all' : 'accessible',
    ownerId: ownerIdFilter || undefined,
    light: true,
  });
  const accessibleExamIds = new Set(accessibleExams.map((e) => e.id));
  const examMetaMap = new Map(accessibleExams.map((e) => [e.id, e]));

  // Lightweight GROUP BY count per exam (avoids reading heavy images_json across all exams)
  const countByExam = new Map<string, number>();
  const countRows = db
    .prepare('SELECT exam_id, COUNT(*) AS cnt FROM questions GROUP BY exam_id')
    .all() as { exam_id: string; cnt: number }[];
  for (const r of countRows) {
    if (accessibleExamIds.has(r.exam_id)) {
      countByExam.set(r.exam_id, Number(r.cnt) || 0);
    }
  }

  const sources: {
    id: string;
    title: string;
    count: number;
    accessType?: string;
    examGrade?: string;
    examTerm?: string;
    examTrack?: string;
  }[] = accessibleExams.map((e) => {
    const prefix =
      e.accessType === 'shared'
        ? `[اشتراکی · ${e.sharedByName || e.ownerName}] `
        : e.isPublic && e.ownerUserId !== user.id
          ? '[عمومی] '
          : '';
    return {
      id: e.id,
      title: `${prefix}${e.title}`,
      count: countByExam.get(e.id) ?? 0,
      accessType: e.accessType,
      examGrade: e.examGrade || '',
      examTerm: e.examTerm || '',
      examTrack: e.examTrack || '',
    };
  });

  // If no exam is selected yet (or only sources requested), return immediately with zero heavy queries
  if (sourcesOnly || !examIdFilter) {
    return res.json({ items: [], sources });
  }

  const parseOpts = (raw: string): [string, string, string, string] => {
    try {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return [
          String(arr[0] ?? ''),
          String(arr[1] ?? ''),
          String(arr[2] ?? ''),
          String(arr[3] ?? ''),
        ];
      }
    } catch {
      // ignore malformed json
    }
    return ['', '', '', ''];
  };

  const normalizeOptStyle = (
    raw: string
  ): 'none' | 'abcd_fa' | 'abcd_en' | 'tf_fa' | 'tf_en' => {
    if (
      raw === 'abcd_fa' ||
      raw === 'abcd_en' ||
      raw === 'tf_fa' ||
      raw === 'tf_en'
    ) {
      return raw;
    }
    return 'none';
  };

  let combined: Array<{
    id: string;
    rawId: string;
    sourceType: 'exam' | 'bank';
    examId: string;
    examTitle: string;
    prompt: string;
    bodyHtml?: string;
    codeBlock: string;
    optionStyle: 'none' | 'abcd_fa' | 'abcd_en' | 'tf_fa' | 'tf_en';
    optionLayout: 'auto' | 'row' | 'grid' | 'stack';
    options: [string, string, string, string];
    score: string;
    blankLines: number;
    images: QuestionImage[];
    imageLayout?: 'row' | 'stack' | 'free';
    afterImagesText: string;
    afterImagesPosition: AfterImagesPosition;
    tables: QuestionTable[];
    matching?: MatchingBlock;
    answer?: QuestionAnswer;
  }> = [];

  if (examIdFilter === '__bank__') {
    const standaloneRows = (
      ownerIdFilter
        ? db
            .prepare('SELECT * FROM question_bank WHERE owner_user_id = ? ORDER BY created_at DESC')
            .all(ownerIdFilter)
        : user.role === 'super_admin'
          ? db.prepare('SELECT * FROM question_bank ORDER BY created_at DESC').all()
          : db
              .prepare(
                'SELECT * FROM question_bank WHERE owner_user_id = ? OR is_public = 1 ORDER BY created_at DESC'
              )
              .all(user.id)
    ) as BankRow[];

    combined = standaloneRows.map((row) => ({
      id: `bank:${row.id}`,
      rawId: row.id,
      sourceType: 'bank' as const,
      examId: '__bank__',
      examTitle: 'سوالات ذخیره‌شده شخصی',
      prompt: row.prompt,
      ...(row.body_html ? { bodyHtml: sanitizeAzmoonHtml(row.body_html) } : {}),
      codeBlock: row.code_block,
      optionStyle: normalizeOptStyle(row.option_style),
      optionLayout:
        row.option_layout === 'row' ||
        row.option_layout === 'grid' ||
        row.option_layout === 'stack'
          ? (row.option_layout as 'row' | 'grid' | 'stack')
          : ('auto' as const),
      options: parseOpts(row.options_json),
      score: row.score,
      blankLines: Number(row.blank_lines) || 0,
      images: parseImagesJson(row.images_json),
      imageLayout: normalizeImageLayout(row.image_layout),
      afterImagesText: row.after_images_text || '',
      afterImagesPosition: normalizeAfterImagesPosition(row.after_images_position),
      tables: parseTablesJson(row.tables_json),
      matching: parseMatchingJson(row.matching_json),
      answer: parseAnswerJson(row.answer_json),
    }));
  } else if (accessibleExamIds.has(examIdFilter)) {
    const examQuestionRows = db
      .prepare(
        `SELECT q.*, e.title AS exam_title
         FROM questions q
         INNER JOIN exams e ON e.id = q.exam_id
         WHERE q.exam_id = ?
         ORDER BY q.sort_order ASC`
      )
      .all(examIdFilter) as (QuestionRow & { exam_title: string })[];

    const meta = examMetaMap.get(examIdFilter);
    const labelPrefix =
      meta?.accessType === 'shared'
        ? `اشتراکی (${meta.sharedByName || meta.ownerName}) · `
        : meta?.isPublic && meta.ownerUserId !== user.id
          ? 'عمومی · '
          : '';

    combined = examQuestionRows.map((row) => ({
      id: `examq:${row.id}`,
      rawId: row.id,
      sourceType: 'exam' as const,
      examId: row.exam_id,
      examTitle: `${labelPrefix}${row.exam_title}`,
      prompt: row.prompt,
      ...(row.body_html ? { bodyHtml: sanitizeAzmoonHtml(row.body_html) } : {}),
      codeBlock: row.code_block,
      optionStyle: normalizeOptStyle(row.option_style),
      optionLayout:
        row.option_layout === 'row' ||
        row.option_layout === 'grid' ||
        row.option_layout === 'stack'
          ? (row.option_layout as 'row' | 'grid' | 'stack')
          : ('auto' as const),
      options: parseOpts(row.options_json),
      score: row.score,
      blankLines: Number(row.blank_lines) || 0,
      images: parseImagesJson(row.images_json),
      imageLayout: normalizeImageLayout(row.image_layout),
      afterImagesText: row.after_images_text || '',
      afterImagesPosition: normalizeAfterImagesPosition(row.after_images_position),
      tables: parseTablesJson(row.tables_json),
      matching: parseMatchingJson(row.matching_json),
      answer: parseAnswerJson(row.answer_json),
    }));
  }

  const filtered = search
    ? combined.filter((item) => {
        const haystack = [item.prompt, item.codeBlock, item.examTitle, ...item.options]
          .join(' ')
          .toLowerCase();
        return haystack.includes(search);
      })
    : combined;

  res.json({ items: filtered, sources });
});

app.post('/api/question-bank', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const body = req.body as {
    category?: string;
    prompt?: string;
    bodyHtml?: string;
    body_html?: string;
    codeBlock?: string;
    optionStyle?: string;
    optionLayout?: string;
    options?: string[];
    score?: string;
    blankLines?: number;
    images?: QuestionImage[];
    imageLayout?: string;
    afterImagesText?: string;
    afterImagesPosition?: string;
    tables?: QuestionTable[];
    matching?: MatchingBlock;
    answer?: QuestionAnswer;
    isPublic?: boolean;
  };

  const normBodyHtml = sanitizeIncomingBodyHtml(body.bodyHtml ?? body.body_html);
  const normMatchingCheck = normalizeMatchingObject(body.matching);
  if (
    !body.prompt?.trim() &&
    !normBodyHtml &&
    !body.codeBlock?.trim() &&
    !body.afterImagesText?.trim() &&
    (!body.images || body.images.length === 0) &&
    (!body.tables || body.tables.length === 0) &&
    !normMatchingCheck
  ) {
    res.status(400).json({ error: 'متن سوال، کد، جدول یا تصویر نمی‌تواند خالی باشد.' });
    return;
  }

  const bankImgErr = validateImageArray(body.images);
  if (bankImgErr) {
    res.status(400).json({ error: bankImgErr });
    return;
  }

  const incomingBytes = estimateImagesArrayBytes(body.images);
  const quotaErr = checkInlineStorageQuota(user.id, user.role, user.storageQuotaBytes, incomingBytes, 0);
  if (quotaErr) {
    res.status(413).json({ error: quotaErr });
    return;
  }

  const id = `bank-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();
  const category = (body.category || 'عمومی').trim();
  const opts = Array.isArray(body.options) ? body.options.slice(0, 4) : ['', '', '', ''];
  while (opts.length < 4) opts.push('');
  const images = Array.isArray(body.images) ? body.images : [];
  const imageLayout = normalizeImageLayout(body.imageLayout) || (images.length >= 2 ? 'row' : 'stack');
  const afterImagesText = body.afterImagesText || '';
  const afterImagesPosition = normalizeAfterImagesPosition(body.afterImagesPosition);
  const tables = Array.isArray(body.tables) ? body.tables : [];
  const answer = normalizeAnswerObject(body.answer);
  const isPublic = user.role === 'super_admin' && body.isPublic === true ? 1 : 0;

  db.prepare(
    `INSERT INTO question_bank (
      id, category, prompt, code_block, option_style,
      option_layout, options_json, score, blank_lines,
      images_json, image_layout, after_images_text, after_images_position, tables_json, matching_json, answer_json, body_html, owner_user_id, is_public, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    category,
    body.prompt || '',
    body.codeBlock || '',
    body.optionStyle || 'none',
    body.optionLayout || 'auto',
    JSON.stringify(opts),
    body.score || '۲',
    Number(body.blankLines) || 0,
    JSON.stringify(images),
    imageLayout,
    afterImagesText,
    afterImagesPosition,
    JSON.stringify(tables),
    JSON.stringify(normMatchingCheck ?? {}),
    JSON.stringify(answer ?? {}),
    normBodyHtml,
    user.id,
    isPublic,
    now
  );

  res.status(201).json({
    id,
    category,
    prompt: body.prompt || '',
    ...(normBodyHtml ? { bodyHtml: normBodyHtml } : {}),
    codeBlock: body.codeBlock || '',
    optionStyle: body.optionStyle || 'none',
    optionLayout: body.optionLayout || 'auto',
    options: opts as [string, string, string, string],
    score: body.score || '۲',
    blankLines: Number(body.blankLines) || 0,
    images,
    imageLayout,
    afterImagesText,
    afterImagesPosition,
    tables,
    matching: normMatchingCheck,
    answer,
    createdAt: now,
  });
});

app.delete('/api/question-bank/:id', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const existing = db
    .prepare('SELECT id, owner_user_id FROM question_bank WHERE id = ?')
    .get(req.params.id) as { id: string; owner_user_id: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'سوال در بانک سوالات یافت نشد.' });
    return;
  }
  if (existing.owner_user_id !== user.id && user.role !== 'super_admin') {
    res.status(403).json({ error: 'شما مجاز به حذف این سوال نیستید.' });
    return;
  }
  db.prepare('DELETE FROM question_bank WHERE id = ?').run(existing.id);
  res.json({ deleted: true });
});

app.post('/api/question-bank/track-usage', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const body = (req.body ?? {}) as {
    bankIds?: unknown;
    examIds?: unknown;
    currentExamId?: unknown;
  };
  const currentExamId = typeof body.currentExamId === 'string' ? body.currentExamId.trim() : '';
  const bankIds = Array.isArray(body.bankIds)
    ? Array.from(new Set(body.bankIds.filter((v): v is string => typeof v === 'string' && v.trim().length > 0))).slice(0, 200)
    : [];
  const examIds = Array.isArray(body.examIds)
    ? Array.from(new Set(body.examIds.filter((v): v is string => typeof v === 'string' && v.trim().length > 0 && v !== currentExamId))).slice(0, 200)
    : [];

  const incBankStmt =
    user.role === 'super_admin'
      ? db.prepare('UPDATE question_bank SET usage_count = COALESCE(usage_count, 0) + 1 WHERE id = ?')
      : db.prepare('UPDATE question_bank SET usage_count = COALESCE(usage_count, 0) + 1 WHERE id = ? AND (owner_user_id = ? OR is_public = 1)');
  const incExamStmt = db.prepare('UPDATE exams SET usage_count = COALESCE(usage_count, 0) + 1 WHERE id = ?');

  const tx = db.transaction(() => {
    for (const rawId of bankIds) {
      const cleanId = rawId.startsWith('bank:') ? rawId.slice(5) : rawId;
      if (!cleanId) continue;
      if (user.role === 'super_admin') {
        incBankStmt.run(cleanId);
      } else {
        incBankStmt.run(cleanId, user.id);
      }
    }
    for (const eid of examIds) {
      const access = checkUserCanReadExam(db, user, eid);
      if (access.allowed) {
        incExamStmt.run(eid);
      }
    }
  });
  tx();
  res.json({ ok: true });
});

// ================= Saved Bank Template + Questions Presets =================
interface SavedBankPresetRow {
  id: string;
  user_id: string;
  name: string;
  header_json: string;
  questions_json: string;
  created_at: string;
  updated_at: string;
}

app.get('/api/bank-presets', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const rows = db
    .prepare(
      `SELECT id, user_id, name, header_json, questions_json, created_at, updated_at
       FROM saved_bank_presets
       WHERE user_id = ?
       ORDER BY updated_at DESC`
    )
    .all(user.id) as SavedBankPresetRow[];

  const presets = rows.map((r) => {
    let header: ExamHeaderConfig = PRESET_SARBARG.header;
    let questions: ExamQuestion[] = [];
    try {
      const parsedH = JSON.parse(r.header_json);
      if (parsedH && typeof parsedH === 'object') header = parsedH as ExamHeaderConfig;
    } catch {
      // fallback
    }
    try {
      const parsedQ = JSON.parse(r.questions_json);
      if (Array.isArray(parsedQ)) questions = parsedQ as ExamQuestion[];
    } catch {
      // fallback
    }
    return {
      id: r.id,
      name: r.name,
      header,
      questions,
      questionCount: questions.length,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });

  res.json({ presets });
});

app.post('/api/bank-presets', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const body = (req.body ?? {}) as {
    name?: unknown;
    header?: ExamHeaderConfig;
    questions?: ExamQuestion[];
  };
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 140) : '';
  if (!name) {
    res.status(400).json({ error: 'لطفاً یک نام برای قالب و مجموعه سوالات وارد کنید.' });
    return;
  }
  const header = body.header && typeof body.header === 'object' ? body.header : PRESET_SARBARG.header;
  const questions = Array.isArray(body.questions) ? body.questions : [];
  const imgErr = validatePageImages(header) || validateQuestionsImages(questions);
  if (imgErr) {
    res.status(400).json({ error: imgErr });
    return;
  }
  const id = `preset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO saved_bank_presets (id, user_id, name, header_json, questions_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, user.id, name, JSON.stringify(header), JSON.stringify(questions), now, now);

  res.status(201).json({
    id,
    name,
    header,
    questions,
    questionCount: questions.length,
    createdAt: now,
    updatedAt: now,
  });
});

app.put('/api/bank-presets/:id', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const existing = db
    .prepare('SELECT id, user_id, name, header_json, questions_json, created_at FROM saved_bank_presets WHERE id = ?')
    .get(req.params.id) as SavedBankPresetRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'قالب ذخیره‌شده یافت نشد.' });
    return;
  }
  if (existing.user_id !== user.id && user.role !== 'super_admin') {
    res.status(403).json({ error: 'شما مجاز به ویرایش این قالب نیستید.' });
    return;
  }
  const body = (req.body ?? {}) as {
    name?: unknown;
    header?: ExamHeaderConfig;
    questions?: ExamQuestion[];
  };
  const nextName =
    typeof body.name === 'string' && body.name.trim()
      ? body.name.trim().slice(0, 140)
      : existing.name;
  const nextHeader =
    body.header && typeof body.header === 'object'
      ? body.header
      : (() => {
          try {
            return JSON.parse(existing.header_json) as ExamHeaderConfig;
          } catch {
            return PRESET_SARBARG.header;
          }
        })();
  const nextQuestions = Array.isArray(body.questions)
    ? body.questions
    : (() => {
        try {
          return JSON.parse(existing.questions_json) as ExamQuestion[];
        } catch {
          return [];
        }
      })();
  const imgErr = validatePageImages(nextHeader) || validateQuestionsImages(nextQuestions);
  if (imgErr) {
    res.status(400).json({ error: imgErr });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE saved_bank_presets
     SET name = ?, header_json = ?, questions_json = ?, updated_at = ?
     WHERE id = ?`
  ).run(nextName, JSON.stringify(nextHeader), JSON.stringify(nextQuestions), now, existing.id);

  res.json({
    id: existing.id,
    name: nextName,
    header: nextHeader,
    questions: nextQuestions,
    questionCount: nextQuestions.length,
    createdAt: existing.created_at,
    updatedAt: now,
  });
});

app.delete('/api/bank-presets/:id', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  const existing = db
    .prepare('SELECT id, user_id FROM saved_bank_presets WHERE id = ?')
    .get(req.params.id) as { id: string; user_id: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'قالب ذخیره‌شده یافت نشد.' });
    return;
  }
  if (existing.user_id !== user.id && user.role !== 'super_admin') {
    res.status(403).json({ error: 'شما مجاز به حذف این قالب نیستید.' });
    return;
  }
  db.prepare('DELETE FROM saved_bank_presets WHERE id = ?').run(existing.id);
  res.json({ deleted: true });
});

app.get('/api/public/landing', (_req: Request, res: Response) => {
  try {
    const row = db
      .prepare('SELECT value_json FROM site_settings WHERE setting_key = ?')
      .get('landing_v1') as { value_json: string } | undefined;
    if (!row) {
      res.json({ settings: DEFAULT_LANDING_SETTINGS });
      return;
    }
    const parsed = JSON.parse(row.value_json);
    res.json({ settings: normalizeLandingSettings(parsed) });
  } catch {
    res.json({ settings: DEFAULT_LANDING_SETTINGS });
  }
});

app.put('/api/admin/landing-settings', authMw.requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.authUser!;
  if (user.role !== 'super_admin') {
    res.status(403).json({ error: 'فقط مدیر کل اجازه ویرایش قالب و محتوای صفحه اصلی را دارد.' });
    return;
  }
  const normalized = normalizeLandingSettings(req.body);
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO site_settings (setting_key, value_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(setting_key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
  ).run('landing_v1', JSON.stringify(normalized), now);
  res.json({ settings: normalized, updatedAt: now });
});

function isPublicIpAddress(ipRaw: string): boolean {
  const ip = ipRaw.replace(/^\[|\]$/g, '').split('%')[0];
  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split('.').map((n) => parseInt(n, 10));
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n) || n < 0 || n > 255)) return false;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
    if (a === 169 && b === 254) return false; // Link-local
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a >= 224) return false; // Multicast / reserved
    return true;
  }
  if (version === 6) {
    const low = ip.toLowerCase();
    if (low === '::' || low === '::1') return false;
    if (low.startsWith('fe80:') || low.startsWith('fc') || low.startsWith('fd') || low.startsWith('ff')) {
      return false;
    }
    const mapped = low.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPublicIpAddress(mapped[1]);
    return true;
  }
  return false;
}

async function assertSafePublicHttpUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('پروتکل لینک تصویر معتبر نیست.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('لینک تصویر نباید شامل اطلاعات ورود باشد.');
  }
  const hostLow = parsed.hostname.toLowerCase();
  if (!hostLow || hostLow === 'localhost' || hostLow.endsWith('.local') || hostLow.endsWith('.internal')) {
    throw new Error('دسترسی به نشانی‌های داخلی مجاز نیست.');
  }
  if (net.isIP(hostLow)) {
    if (!isPublicIpAddress(hostLow)) throw new Error('نشانی IP تصویر مجاز نیست.');
    return parsed;
  }
  const addrs = await dns.lookup(parsed.hostname, { all: true });
  if (!addrs || addrs.length === 0 || addrs.some((a) => !isPublicIpAddress(a.address))) {
    throw new Error('نشانی میزبان تصویر قابل تایید نیست.');
  }
  return parsed;
}

function detectImageMimeFromBuffer(buf: Buffer, headerMime: string): string | null {
  if (buf.length < 4) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8') return 'image/gif';
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  const headText = buf.subarray(0, Math.min(buf.length, 512)).toString('utf8').trim().toLowerCase();
  if ((headerMime.includes('svg') || headText.includes('<svg')) && headText.includes('<svg')) {
    const fullSvg = buf.toString('utf8');
    if (
      !/<script\b/i.test(fullSvg) &&
      !/<foreignObject\b/i.test(fullSvg) &&
      !/\son[a-z]+\s*=/i.test(fullSvg) &&
      !/javascript\s*:/i.test(fullSvg)
    ) {
      return 'image/svg+xml';
    }
  }
  return null;
}

app.post('/api/import-image-url', authMw.requireAuth, async (req: AuthedRequest, res: Response) => {
  try {
    let rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    const gdMatch1 = rawUrl.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/i);
    const gdMatch2 = rawUrl.match(/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([A-Za-z0-9_-]+)/i);
    if (gdMatch1?.[1]) rawUrl = `https://lh3.googleusercontent.com/d/${gdMatch1[1]}`;
    else if (gdMatch2?.[1]) rawUrl = `https://lh3.googleusercontent.com/d/${gdMatch2[1]}`;
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ error: 'نشانی تصویر معتبر نیست.' });
      return;
    }

    let currentUrl = await assertSafePublicHttpUrl(rawUrl);
    let response: globalThis.Response | null = null;
    for (let hop = 0; hop < 4; hop++) {
      const r = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(9000),
        headers: {
          Accept: 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/*;q=0.8',
          'User-Agent': 'TarrahSoalImageImporter/0.77',
        },
      });
      if (r.status >= 300 && r.status < 400) {
        const loc = r.headers.get('location');
        if (!loc) break;
        const nextResolved = new URL(loc, currentUrl);
        currentUrl = await assertSafePublicHttpUrl(nextResolved.toString());
        continue;
      }
      response = r;
      break;
    }

    if (!response || !response.ok || !response.body) {
      res.status(422).json({ error: 'دریافت تصویر از لینک امکان‌پذیر نبود.' });
      return;
    }

    const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    const reader = response.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > MAX_IMPORT_BYTES) {
          await reader.cancel();
          res.status(413).json({ error: 'حجم تصویر لینک بیشتر از حد مجاز است.' });
          return;
        }
        chunks.push(Buffer.from(value));
      }
    }

    const buf = Buffer.concat(chunks);
    const hdrMime = (response.headers.get('content-type') || '').toLowerCase();
    const detectedMime = detectImageMimeFromBuffer(buf, hdrMime);
    if (!detectedMime) {
      res.status(422).json({ error: 'فایل دریافت‌شده از لینک، تصویر معتبر نیست.' });
      return;
    }

    const dataUrl = `data:${detectedMime};base64,${buf.toString('base64')}`;
    res.json({ ok: true, dataUrl, mimeType: detectedMime });
  } catch (err) {
    res.status(422).json({
      error: err instanceof Error ? err.message : 'خطا در دانلود تصویر از لینک.',
    });
  }
});

registerRestApiV1(app, db);

async function startServer() {
  const PORT = 3000;
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
