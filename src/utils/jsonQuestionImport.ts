import {
  normalizeExamGrade,
  normalizeExamTerm,
  normalizeExamTrack,
  type ExamHeaderConfig,
  type ExamQuestion,
  type MatchingBlock,
  type MatchingLabelStyle,
  type OptionLayout,
  type OptionStyle,
  type QuestionAnswer,
  type QuestionImage,
  type QuestionTable,
} from '../types/examBuilder';
import {
  DEFAULT_PLACEHOLDER_IMAGE_DATA_URL,
  createPlaceholderQuestionImage,
} from './imageUploadHelper';
import {
  rebalanceQuarterScores,
  serializeInlineTableToken,
  normalizeTableMerges,
  parseTableMergesParam,
  splitTextWithInlineTables,
} from './mixedTextHelpers';
import { TableMergeSpan } from '../types/examBuilder';
import { autoWrapBareLatex } from './richTextMath';

export type ImportedQuestionType =
  | 'multiple_choice'
  | 'true_false'
  | 'fill_blank'
  | 'matching'
  | 'descriptive';

export interface JsonImportTypeCounts {
  multiple_choice: number;
  true_false: number;
  fill_blank: number;
  matching: number;
  descriptive: number;
}

export interface ParsedSingleExamImportEntry {
  title: string;
  header?: Partial<ExamHeaderConfig>;
  questions: ExamQuestion[];
  counts: JsonImportTypeCounts;
  totalScore: number;
}

export interface ParsedJsonImportResult {
  ok: boolean;
  error?: string;
  mode: 'questions' | 'full_exam' | 'multi_exam';
  title?: string;
  header?: Partial<ExamHeaderConfig>;
  questions: ExamQuestion[];
  counts: JsonImportTypeCounts;
  totalScore: number;
  exams?: ParsedSingleExamImportEntry[];
}

export const AI_JSON_SAMPLE = JSON.stringify(
  [
    {
      question_type: 'multiple_choice',
      question_text: 'حاصل انتگرال $\\int_0^1 (3x^2 + 2x)\\,dx$ کدام است؟',
      options: ['۱', '۲', '۳', '۴'],
      correct_answer: '۲',
      option_style: 'abcd_fa',
      options_layout: 'row',
      explanation: 'پادمشتق برابر $x^3 + x^2$ است و در بازه [۰ و ۱] برابر ۲ می‌شود.',
      score: 1,
    },
    {
      question_type: 'multiple_choice',
      question_text: 'خروجی قطعه کد پایتون زیر چیست؟',
      code_text: 'x = 5\ny = 3\nprint(x + y * 2)',
      options: ['16', '11', '13', '10'],
      correct_answer: '11',
      option_style: 'abcd_en',
      options_layout: 'row',
      explanation: 'اولویت ضرب بالاتر از جمع است: 3 * 2 = 6 و سپس 5 + 6 = 11.',
      score: 1,
    },
    {
      question_type: 'true_false',
      question_text: 'در واکنش $\\ce{2H2 + O2 -> 2H2O}$ آب تولید می‌شود.',
      correct_answer: 'درست',
      option_style: 'tf_fa',
      explanation: 'ترکیب هیدروژن و اکسیژن منجر به تولید مولکول آب می‌شود.',
      score: 0.5,
    },
    {
      question_type: 'fill_blank',
      question_text: 'در پایگاه داده رابطه‌ای، هر سطر یک ............ و هر ستون یک ............ نامیده می‌شود.',
      blank_answers: ['رکورد', 'فیلد'],
      explanation: 'هر رکورد مربوط به یک موجودیت و هر فیلد بیانگر یک ویژگی است.',
      score: 1,
    },
    {
      question_type: 'matching',
      question_text: 'هر اصطلاح ستون الف را به تعریف مناسب آن در ستون ب وصل کنید:',
      right_title: 'اصطلاح',
      left_title: 'تعریف',
      right_items: ['HTTP', 'CSS', 'SQL'],
      left_items: ['زبان پرس‌وجو در پایگاه داده', 'پروتکل انتقال ابرمتن در وب', 'زبان استایل‌دهی صفحات وب'],
      correct_answer: '۱-ب، ۲-ج، ۳-الف',
      score: 1.5,
    },
    {
      question_type: 'descriptive',
      row_label: 'ب',
      question_text:
        'جملات زیر را با کلمات ستون مقابل وصل کنید:\n[[TABLE w=100 align=center ca=left hdr=1 dir=ltr ob=1 ib=1|A|B||16. All humans must take care of nature.|a) not many||17. The brave soldiers defend our country.|b) to go and get someone or something||18. The school bus collects the children each morning.|c) to protect someone or something from danger||19. There are a few Iranian cheetahs.|d) a person]]',
      correct_answer: '16-c, 17-c, 18-b, 19-a',
      answer_lines: 0,
      score: 2,
    },
    {
      question_type: 'descriptive',
      question_text: 'با توجه به تصاویر زیر، گزینه مناسب را در جدول وارد کنید:',
      caption_align: 'center',
      image_layout: 'row',
      image_columns: 4,
      image_urls: [
        'https://lh3.googleusercontent.com/d/1Sacyffkk9FLSMeIQPNACtAdnbudsVwk0',
        'https://lh3.googleusercontent.com/d/1ZvHukGAC-Ytm2EtdvBi621IYsvmYsle7',
        'https://lh3.googleusercontent.com/d/1kTR8uhhnwO3TOcHITnvrsl-PGp6UUVwc',
        'https://lh3.googleusercontent.com/d/1I5KMA10lS2P0RzuDV2v8AZHtcQPuQcc6',
      ],
      tables: [
        {
          rows: [['1. D', '2. A', '3. C', '4. B']],
          direction: 'ltr',
          width_percent: 100,
          cell_align: 'center',
          header_row: false,
          outer_border: true,
          inner_border: true,
        },
      ],
      answer_lines: 0,
      score: 2,
    },
  ],
  null,
  2
);

export const AI_JSON_PROMPT_TEMPLATE = `لطفاً سوالات آزمون را **دقیقاً** در قالب JSON معتبر مطابق ساختار سامانه **طراح سوال** (v0.100.0) تولید کن.
هیچ متن، توضیح، سلام یا علامت اضافه‌ای بیرون از JSON ننویس و فقط JSON خالص و معتبر برگردان.

### قانون مهم:
- هر ردیف اصلی برگه = **دقیقاً یک آبجکت سوال** با بارم کل آن ردیف (بخش‌های A/B/C/D یا ۴ تصویر وصل‌کردنی را به چند سوال جدا نشکن).
- برای جمله‌های معمولی انگلیسی و داخل سلول‌های \`[[TABLE ...]]\` از \`[[LEFT]]...[[/LEFT]]\` استفاده نکن؛ جهت جدول را با \`dir=ltr\` و \`ca=left\` یا \`ca=center\` روی خود جدول تنظیم کن.

### فرمت کلی (آرایه سؤالات، آبجکت تک‌آزمون یا آرایه چند آزمون مجزا):
\`{ "title": "نام آزمون", "exam_grade": "دهم", "exam_term": "پایانی دوم", "exam_track": "هنرستان", "row_numbering": "numbers", "questions": [ ... ] }\`
- مقادیر مجاز \`exam_grade\`: «اول»، «دوم»، «سوم»، «چهارم»، «پنجم»، «ششم»، «هفتم»، «هشتم»، «نهم»، «دهم»، «یازدهم»، «دوازدهم»
- مقادیر مجاز \`exam_term\`: «مستمر اول»، «پایانی اول»، «مستمر دوم»، «پایانی دوم»، «شهریور»
- مقادیر مجاز \`exam_track\`: «دوره اول دبستان»، «دوره دوم دبستان»، «متوسطه اول»، «متوسطه دوم»، «هنرستان»
- \`row_numbering\`: "numbers" (۱، ۲، ۳...) یا "letters_fa" (الف، ب، پ، ت...)

### فیلدهای استاندارد هر سوال:
- \`question_type\`: "multiple_choice" | "true_false" | "fill_blank" | "matching" | "descriptive"
- \`question_text\`: متن سوال (فرمول‌ها داخل \`$...$\` یا \`$$...$$\`, جای خالی با \`............\`, **بولد** با \`**...**\`, __زیرخط__ با \`__...__\`)
- \`row_label\`, \`code_text\`, \`explanation\`, \`score\` (فقط ضرایب \`0.25\`), \`math_align\` (\`"left"\`|\`"center"\`|\`"right"\`), \`after_images_text\`, \`after_images_position\` (\`"below"\`|\`"beside"\`)
- سوالات \`true_false\` فارسی: \`"option_style": "tf_fa"\` و \`"correct_answer"\` برابر \`"درست"\` یا \`"نادرست"\` (انگلیسی: \`"tf_en"\` و \`True / False\`).
- \`sub_questions\` (برای تجمیع چند زیربخش درون یک ردیف واحد):
  \`\`\`json
  {
    "row_label": "الف",
    "header_centered": "درستی یا نادرستی عبارت‌های زیر را مشخص کنید",
    "footer_note": "نیازی به ذکر دلیل نیست.",
    "sub_questions": [
      { "text": "پروتکل HTTPS امن است.", "type": "true_false", "correct_answer": "درست", "score": 0.5 },
      { "text": "تگ <br> جفت است.", "type": "true_false", "correct_answer": "نادرست", "score": 0.5 }
    ]
  }
  \`\`\`

### جدول ۴ ستونه با عکس و کپشن زیر عکس (با \`image_url\` — ساده و تمیز):
- در آرایه \`tables\` هر سلول می‌تواند آبجکت \`{ "image_url": "...", "image_width": 80, "caption": "..." }\` باشد (کپشن همیشه زیر تصویر نمایش داده می‌شود و \`image_width\` بین \`24\` تا \`280\` پیکسل است):
  \`\`\`json
  {
    "question_type": "descriptive",
    "question_text": "کلمات را به تصاویر مربوطه وصل کنید.",
    "tables": [
      {
        "direction": "ltr",
        "width_percent": 100,
        "cell_align": "center",
        "header_row": false,
        "outer_border": false,
        "inner_border": false,
        "rows": [
          [
            { "image_url": "https://lh3.googleusercontent.com/d/FILE_ID_1", "image_width": 80, "caption": "27. sneeze" },
            { "image_url": "https://lh3.googleusercontent.com/d/FILE_ID_2", "image_width": 80, "caption": "28. play sport" },
            { "image_url": "https://lh3.googleusercontent.com/d/FILE_ID_3", "image_width": 80, "caption": "29. morning" },
            { "image_url": "https://lh3.googleusercontent.com/d/FILE_ID_4", "image_width": 80, "caption": "30. watch tv" }
          ]
        ]
      }
    ],
    "answer_lines": 0,
    "score": 2
  }
  \`\`\`
- نسخه خطی درون \`question_text\` (توکن تصویر حتماً قبل از کپشن باشد):
  \`\`\`json
  {"question_type":"descriptive","question_text":"هر تصویر را به جمله‌ی مناسبش وصل کنید.\\n[[TABLE w=100 align=center ca=center hdr=0 dir=ltr ob=0 ib=0|{{IMG:80:https://lh3.googleusercontent.com/d/FILE_ID_1}} 1. ............|{{IMG:80:https://lh3.googleusercontent.com/d/FILE_ID_2}} 2. ............|{{IMG:80:https://lh3.googleusercontent.com/d/FILE_ID_3}} 3. ............|{{IMG:80:https://lh3.googleusercontent.com/d/FILE_ID_4}} 4. ............]]\\nA: The visitors are looking at an Iranian cheetah in the museum.\\nB: Pandas are endangered animals living in the forest.","answer_lines":0,"score":2}
  \`\`\`
- تنظیمات \`[[TABLE ...]]\`: \`w=100|75|50|35\`, \`align=right|center|left\`, \`ca=right|center|left\`, \`hdr=1|0\`, \`dir=rtl|ltr\`, \`ob=1|0\`, \`ib=1|0\`, \`merges=r,c,rs,cs;...\`.
- در سلول‌ها می‌توانی از \`**بولد**\`, \`__زیرخط__\` و فرمول \`$...$\` استفاده کنی.

### تصاویر سوال و گزینه‌ها (\`images[]\` و \`image_urls\` — لینک مستقیم \`https://\`، Google Drive یا تصویر پیش‌فرض):
- نکته مهم JSON: داخل متن‌های فارسی به‌جای گیومه دوتایی خام \`"\` از «...» یا \`\\"\` استفاده کن تا ساختار JSON خراب نشود. برای خط جدید فقط از یک \`\\n\` استفاده کن.
- **روش ۱ (ساده — چند تصویر هم‌ردیف با تنظیمات یکسان):** آرایه \`image_urls\` همراه \`image_columns\` (\`1\` | \`2\` | \`3\` | \`4\`)، \`image_layout\` (\`"single"\` | \`"row"\` | \`"grid"\` | \`"stack"\` | \`"free"\`)، \`image_width\` / \`image_size\` (\`40..540\` پیکسل یا \`"tiny"\`=95px | \`"small"\`=135px | \`"medium"\`=220px | \`"large"\`=340px | \`"full"\`=480px)، \`image_align\` (\`"left"\` | \`"center"\` | \`"right"\`)، \`image_captions\` و \`caption_align\` (\`"auto"\` | \`"left"\` | \`"center"\` | \`"right"\`):
  \`\`\`json
  "image_size": "small",
  "image_align": "left",
  "caption_align": "center",
  "image_columns": 4,
  "image_captions": ["شکل ۱", "شکل ۲", "شکل ۳", "شکل ۴"],
  "image_urls": [
    "https://lh3.googleusercontent.com/d/FILE_ID_1",
    "https://drive.google.com/file/d/FILE_ID_2/view",
    "https://example.com/pic3.jpg",
    "https://example.com/pic4.jpg"
  ]
  \`\`\`
- **روش ۲ (حرفه‌ای — کنترل مجزای لینک، اندازه، چپ/وسط/راست، کپشن و محل نمایش هر تصویر از جمله داخل گزینه‌ها):**
  مقدار \`slot\` می‌تواند \`"question"\` (داخل سوال — پیش‌فرض) یا \`"opt0"\` تا \`"opt3"\` (داخل گزینه‌های ۱ تا ۴ در سوالات چهارگزینه‌ای) باشد:
  \`\`\`json
  "images": [
    {
      "image_url": "https://lh3.googleusercontent.com/d/FILE_ID_1",
      "width": 110,
      "align": "left",
      "caption": "شکل ۱: ساختار سلول",
      "caption_align": "center",
      "slot": "question"
    },
    {
      "image_url": "https://example.com/option-a.png",
      "size": "tiny",
      "align": "center",
      "caption": "نمودار گزینه الف",
      "slot": "opt0"
    }
  ],
  "after_images_text": "متن یا زیرسوالی که پس از تصویر نمایش داده می‌شود.",
  "after_images_position": "below"
  \`\`\`
- **در صورت نبود لینک تصویر:** از \`"has_image": true\`، \`"image_count"\`، \`"image_captions"\`، \`"image_description"\`، \`"image_size"\`، \`"image_align"\` و \`"image_layout"\` استفاده کن تا سامانه تصویر پیش‌فرض جایگزین‌پذیر بگذارد.

### نمونه خروجی استاندارد:
${AI_JSON_SAMPLE}

---
موضوع، مقطع، نوع آزمون، تعداد و ترکیب سوالات مورد نظر من:
(اینجا موضوع درس، مقطع، نوع آزمون و تعداد هر نوع سوال را بنویسید — مثلاً: ۱۰ سوال از فصل ۳ پایه دوازدهم رشته تجربی برای امتحان پایانی اول شامل ۴ چهارگزینه‌ای، ۲ درست و نادرست، ۲ جای خالی، ۱ وصل‌کردنی و ۱ تشریحی دارای تصویر و جدول)`;

function faDigitsToEn(input: string): string {
  const map: Record<string, string> = {
    '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
    '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
    '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
    '٫': '.', '،': '.', '/': '.',
  };
  return input.replace(/[۰-۹٠-٩٫،/]/g, (ch) => map[ch] ?? ch);
}

function enDigitsToFa(input: string): string {
  return input.replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function formatScorePersian(raw: unknown): { scoreStr: string; numeric: number } {
  if (raw === null || raw === undefined || raw === '') {
    return { scoreStr: '۱', numeric: 1 };
  }
  const strRaw = String(raw).trim();
  const normalized = faDigitsToEn(strRaw).replace(/[^0-9.]/g, '');
  const num = parseFloat(normalized);
  if (!Number.isFinite(num) || num < 0) {
    return { scoreStr: strRaw || '۱', numeric: 0 };
  }
  const formatted = Number.isInteger(num) ? String(num) : String(Math.round(num * 100) / 100).replace('.', '/');
  return { scoreStr: enDigitsToFa(formatted), numeric: num };
}

function stripMarkdownFences(raw: string): string {
  let text = raw.replace(/^\uFEFF/, '').trim();
  const fencedMatch = text.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
  if (fencedMatch && fencedMatch[1]) {
    text = fencedMatch[1].trim();
  }
  if (!text.startsWith('[') && !text.startsWith('{')) {
    const firstArr = text.indexOf('[');
    const firstObj = text.indexOf('{');
    let start = -1;
    let closeChar = '';
    if (firstArr !== -1 && (firstObj === -1 || firstArr < firstObj)) {
      start = firstArr;
      closeChar = ']';
    } else if (firstObj !== -1) {
      start = firstObj;
      closeChar = '}';
    }
    if (start !== -1) {
      const end = text.lastIndexOf(closeChar);
      if (end > start) {
        text = text.slice(start, end + 1).trim();
      }
    }
  }
  return text;
}

function resolveOptionStyle(val: unknown): OptionStyle | null {
  if (val === 'none' || val === 'abcd_fa' || val === 'abcd_en' || val === 'tf_fa' || val === 'tf_en') {
    return val;
  }
  return null;
}

function resolveOptionLayout(val: unknown): OptionLayout {
  if (val === 'row' || val === 'grid' || val === 'stack' || val === 'auto') {
    return val;
  }
  return 'auto';
}

function resolveMatchingLabelStyle(val: unknown, fallback: MatchingLabelStyle): MatchingLabelStyle {
  const allowed: MatchingLabelStyle[] = [
    'none', '1_dash', 'fa_paren_p', 'fa_paren_j', 'en_paren',
    'num_fa', 'num_en', 'fa_alef_pe', 'fa_alef_je', 'en_upper', 'en_lower',
  ];
  return typeof val === 'string' && (allowed as string[]).includes(val)
    ? (val as MatchingLabelStyle)
    : fallback;
}

function resolveMcqCorrectIndex(
  rawCorrect: unknown,
  options: [string, string, string, string]
): number | null {
  if (rawCorrect === null || rawCorrect === undefined || rawCorrect === '') return null;
  if (typeof rawCorrect === 'number' && Number.isFinite(rawCorrect)) {
    if (rawCorrect >= 1 && rawCorrect <= 4) return Math.floor(rawCorrect) - 1;
    if (rawCorrect === 0) return 0;
  }
  const str = String(rawCorrect).trim();
  if (!str) return null;

  const exactIdx = options.findIndex((o) => o.trim() !== '' && o.trim() === str);
  if (exactIdx >= 0) return exactIdx;
  const ciIdx = options.findIndex((o) => o.trim() !== '' && o.trim().toLowerCase() === str.toLowerCase());
  if (ciIdx >= 0) return ciIdx;

  const cleaned = faDigitsToEn(str).replace(/[).:\-،\s]/g, '').toLowerCase();
  const letterMap: Record<string, number> = {
    '1': 0, '2': 1, '3': 2, '4': 3,
    'a': 0, 'b': 1, 'c': 2, 'd': 3,
    'الف': 0, 'ب': 1, 'ج': 2, 'د': 3,
    'گزینه1': 0, 'گزینه2': 1, 'گزینه3': 2, 'گزینه4': 3,
    'گزینهالف': 0, 'گزینهب': 1, 'گزینهج': 2, 'گزینهد': 3,
  };
  if (cleaned in letterMap) return letterMap[cleaned];

  const subIdx = options.findIndex((o) => o.trim().length >= 2 && str.includes(o.trim()));
  if (subIdx >= 0) return subIdx;

  return null;
}

function resolveTrueFalseCorrectIndex(rawCorrect: unknown): { index: number | null; isEnglish: boolean } {
  if (typeof rawCorrect === 'boolean') {
    return { index: rawCorrect ? 0 : 1, isEnglish: false };
  }
  if (typeof rawCorrect === 'number') {
    if (rawCorrect === 0 || rawCorrect === 1) return { index: rawCorrect, isEnglish: false };
  }
  const str = String(rawCorrect ?? '').trim().toLowerCase();
  if (!str) return { index: null, isEnglish: false };
  if (['true', 't', 'yes', 'right'].includes(str)) return { index: 0, isEnglish: true };
  if (['false', 'f', 'no', 'wrong'].includes(str)) return { index: 1, isEnglish: true };
  if (['صحیح', 'درست', 'ص', 'بله', 'آری'].some((k) => str === k || str.startsWith(k))) {
    return { index: 0, isEnglish: false };
  }
  if (['غلط', 'نادرست', 'غ', 'خیر', 'اشتباه'].some((k) => str === k || str.startsWith(k))) {
    return { index: 1, isEnglish: false };
  }
  return { index: null, isEnglish: false };
}

function stripBasicHtmlText(html: string): string {
  return html
    .replace(/<span[^>]*data-math-latex=["']([^"']+)["'][^>]*>[\s\S]*?<\/span>/gi, ' $$$1$ ')
    .replace(/<span[^>]*data-blank-field=["']true["'][^>]*>[\s\S]*?<\/span>/gi, ' ............ ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr)>/gi, '\n')
    .replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, '**$1**')
    .replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, '**$1**')
    .replace(/<u[^>]*>([\s\S]*?)<\/u>/gi, '__$1__')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function htmlTableToInlineToken(tableHtml: string): string {
  const rows: string[][] = [];
  const merges: TableMergeSpan[] = [];
  const occupied = new Set<string>();
  const dirMatch = tableHtml.match(/\bdir\s*=\s*["']?(ltr|rtl)["']?/i);
  const wMatch = tableHtml.match(/data-table-width\s*=\s*["']?(\d+)["']?/i);
  const aMatch = tableHtml.match(/data-table-align\s*=\s*["']?(right|center|left)["']?/i);
  const hMatch = tableHtml.match(/data-header-row\s*=\s*["']?(true|false|1|0)["']?/i);
  const obMatch = tableHtml.match(/data-outer-border\s*=\s*["']?(true|false|1|0)["']?/i);
  const ibMatch = tableHtml.match(/data-inner-border\s*=\s*["']?(true|false|1|0)["']?/i);

  const trMatches = tableHtml.match(/<tr\b[\s\S]*?<\/tr>/gi) || [];
  let hasTh = false;
  let rIdx = 0;
  for (const tr of trMatches) {
    if (/<th\b/i.test(tr)) hasTh = true;
    const cellMatches = tr.match(/<(?:th|td)\b[\s\S]*?<\/(?:th|td)>/gi) || [];
    if (cellMatches.length === 0) continue;
    const rowArr: string[] = [];
    let cIdx = 0;
    for (const c of cellMatches) {
      while (occupied.has(`${rIdx}:${cIdx}`)) {
        rowArr[cIdx] = rowArr[cIdx] ?? '';
        cIdx++;
      }
      const openTag = (c.match(/^<(?:th|td)\b[^>]*>/i)?.[0] || '');
      const csM = openTag.match(/\bcolspan\s*=\s*["']?(\d+)["']?/i);
      const rsM = openTag.match(/\browspan\s*=\s*["']?(\d+)["']?/i);
      const cs = Math.max(1, parseInt(csM?.[1] || '1', 10) || 1);
      const rs = Math.max(1, parseInt(rsM?.[1] || '1', 10) || 1);
      rowArr[cIdx] = stripBasicHtmlText(
        c.replace(/^<(?:th|td)\b[^>]*>/i, '').replace(/<\/(?:th|td)>$/i, '')
      );
      if (cs > 1 || rs > 1) {
        merges.push({ r: rIdx, c: cIdx, rs, cs });
        for (let rr = rIdx; rr < rIdx + rs; rr++) {
          for (let cc = cIdx; cc < cIdx + cs; cc++) {
            occupied.add(`${rr}:${cc}`);
          }
        }
      }
      for (let k = 1; k < cs; k++) {
        rowArr[cIdx + k] = '';
      }
      cIdx += cs;
    }
    rows.push(rowArr);
    rIdx++;
  }
  if (rows.length === 0) return '';
  const maxCols = Math.max(...rows.map((r) => r.length));
  const normalized = rows.map((r) => {
    const copy = [...r];
    while (copy.length < maxCols) copy.push('');
    return copy;
  });
  const wp = Number(wMatch?.[1]);
  const widthPercent: 100 | 75 | 50 = wp === 75 ? 75 : wp === 50 ? 50 : 100;
  const align = aMatch?.[1]?.toLowerCase() === 'left'
    ? 'left'
    : aMatch?.[1]?.toLowerCase() === 'right'
      ? 'right'
      : 'center';
  const direction = dirMatch?.[1]?.toLowerCase() === 'ltr' ? 'ltr' : 'rtl';
  const headerRow = hMatch ? hMatch[1] === 'true' || hMatch[1] === '1' : hasTh;
  const outerBorder = obMatch ? obMatch[1] !== 'false' && obMatch[1] !== '0' : true;
  const innerBorder = ibMatch ? ibMatch[1] !== 'false' && ibMatch[1] !== '0' : true;
  const cleanMerges = normalizeTableMerges(merges, normalized.length, maxCols);

  return serializeInlineTableToken({
    rows: normalized.length,
    cols: maxCols,
    cells: normalized,
    widthPercent,
    align,
    headerRow,
    direction,
    outerBorder,
    innerBorder,
    merges: cleanMerges.length > 0 ? cleanMerges : undefined,
  });
}

function normalizeAiTextAndTables(rawText: string): string {
  if (!rawText) return '';
  let out = rawText;

  // Normalize [[TABLE ... | ['r1c1','r1c2'],['r2c1','r2c2'] ]] Python-list style rows if AI emits them
  if (/\[\[TABLE\b/.test(out)) {
    out = out.replace(/\[\[TABLE\s*([^|\]]*)\|((?:\s*\[[^\]]*\]\s*,?\s*)+)\]\]/g, (full, meta, listBody) => {
      try {
        const jsonFriendly = listBody.replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_m: string, inner: string) =>
          JSON.stringify(inner.replace(/\\'/g, "'"))
        );
        const rowsParsed = JSON.parse(`[${jsonFriendly}]`);
        if (Array.isArray(rowsParsed) && rowsParsed.length > 0 && Array.isArray(rowsParsed[0])) {
          const cells = rowsParsed.map((r: unknown[]) => r.map((c) => String(c ?? '')));
          const metaStr = String(meta || '');
          const wm = /\bw=(\d+)/.exec(metaStr);
          const am = /\balign=(right|center|left)/.exec(metaStr);
          const cam = /\bca=(right|center|left)/.exec(metaStr);
          const hm = /\bhdr=(0|1)/.exec(metaStr);
          const dm = /\bdir=(rtl|ltr)/.exec(metaStr);
          const obm = /\bob=(0|1)/.exec(metaStr);
          const ibm = /\bib=(0|1)/.exec(metaStr);
          const mgm = /\b(?:merges|mg)=([0-9,;]+)/.exec(metaStr);
          const wp = Number(wm?.[1]);
          const maxC = Math.max(...cells.map((r) => r.length));
          const merges = mgm ? normalizeTableMerges(parseTableMergesParam(mgm[1]), cells.length, maxC) : [];
          return serializeInlineTableToken({
            rows: cells.length,
            cols: maxC,
            cells,
            widthPercent: wp === 75 ? 75 : wp === 50 ? 50 : 100,
            align: am?.[1] === 'left' || am?.[1] === 'right' ? (am[1] as 'left' | 'right') : 'center',
            cellAlign: cam?.[1] as 'right' | 'center' | 'left' | undefined,
            headerRow: hm ? hm[1] === '1' : true,
            direction: dm?.[1] === 'ltr' ? 'ltr' : 'rtl',
            outerBorder: obm ? obm[1] === '1' : true,
            innerBorder: ibm ? ibm[1] === '1' : true,
            merges: merges.length > 0 ? merges : undefined,
          });
        }
      } catch {
        // leave unchanged
      }
      return full;
    });
  }

  // Convert any embedded HTML <table>...</table> blocks into canonical [[TABLE ...]] syntax
  if (/<table\b/i.test(out)) {
    out = out.replace(/<table\b[\s\S]*?<\/table>/gi, (tblHtml) => {
      const token = htmlTableToInlineToken(tblHtml);
      return token ? `\n${token}\n` : '';
    });
  }

  // Convert simple Markdown pipe tables into canonical [[TABLE ...]] syntax
  const lines = out.split('\n');
  const rebuilt: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*\|.+\|\s*$/.test(line) && i + 1 < lines.length && /^\s*\|[\s\-:|]+\|\s*$/.test(lines[i + 1])) {
      const parsePipeRow = (ln: string) =>
        ln
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headerCells = parsePipeRow(line);
      const rows: string[][] = [headerCells];
      i += 2; // skip separator
      while (i < lines.length && /^\s*\|.+\|\s*$/.test(lines[i])) {
        rows.push(parsePipeRow(lines[i]));
        i++;
      }
      const maxCols = Math.max(...rows.map((r) => r.length));
      const padRows = rows.map((r) => {
        const copy = [...r];
        while (copy.length < maxCols) copy.push('');
        return copy;
      });
      const sampleText = padRows.flat().join(' ');
      const isLtr = /^[A-Za-z0-9\s.,:;+\-*/=()$]+$/.test(sampleText) && /[A-Za-z]/.test(sampleText);
      rebuilt.push(
        serializeInlineTableToken({
          rows: padRows.length,
          cols: maxCols,
          cells: padRows,
          widthPercent: 100,
          align: 'center',
          headerRow: true,
          direction: isLtr ? 'ltr' : 'rtl',
          outerBorder: true,
          innerBorder: true,
        })
      );
      continue;
    }
    rebuilt.push(line);
    i++;
  }
  out = rebuilt.join('\n');

  // If AI still wrote inline HTML tags, clean them into plain/rich markdown while keeping [[TABLE ...]] intact
  if (/<(?:p|div|span|strong|b|u|br|pre|code)\b/i.test(out)) {
    out = splitTextWithInlineTables(out)
      .map((part) => (part.type === 'table' ? (part.raw || '') : stripBasicHtmlText(part.text || '')))
      .join('');
  }

  return out.trim();
}

function normalizeDriveDirectUrl(u: string): string {
  const trimmed = u.trim();
  const m1 = trimmed.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/i);
  if (m1?.[1]) return `https://lh3.googleusercontent.com/d/${m1[1]}`;
  const m2 = trimmed.match(/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([A-Za-z0-9_-]+)/i);
  if (m2?.[1]) return `https://lh3.googleusercontent.com/d/${m2[1]}`;
  return trimmed;
}

function parseSingleTableObject(t: unknown, qIdx: number, tIdx: number): QuestionTable | null {
  if (typeof t === 'string' && /<table\b/i.test(t)) {
    const token = htmlTableToInlineToken(t);
    const bodyMatch = token.match(/\|([\s\S]+)\]\]$/);
    if (!bodyMatch) return null;
    const cells = bodyMatch[1].split(';;').map((r) => r.split('||'));
    return {
      id: `qtbl-imp-${qIdx}-${tIdx}`,
      rows: cells.length,
      cols: cells[0]?.length || 1,
      cells,
      widthPercent: 100,
      align: 'center',
      headerRow: true,
      direction: /dir=ltr/.test(token) ? 'ltr' : 'rtl',
      outerBorder: !/ob=0/.test(token),
      innerBorder: !/ib=0/.test(token),
    };
  }
  if (!t || typeof t !== 'object') return null;
  const rec = t as Record<string, unknown>;
  const matrixRaw = Array.isArray(rec.cells)
    ? rec.cells
    : Array.isArray(rec.rows)
      ? rec.rows
      : Array.isArray(rec.data)
        ? rec.data
        : [];
  const rawMerges: TableMergeSpan[] = [];
  if (Array.isArray(rec.merges)) {
    for (const m of rec.merges) {
      if (Array.isArray(m) && m.length >= 4) {
        rawMerges.push({
          r: Number(m[0]) || 0,
          c: Number(m[1]) || 0,
          rs: Number(m[2]) || 1,
          cs: Number(m[3]) || 1,
        });
      } else if (m && typeof m === 'object') {
        const mo = m as Record<string, unknown>;
        rawMerges.push({
          r: Number(mo.r ?? mo.row ?? 0) || 0,
          c: Number(mo.c ?? mo.col ?? 0) || 0,
          rs: Number(mo.rs ?? mo.rowspan ?? mo.rowSpan ?? 1) || 1,
          cs: Number(mo.cs ?? mo.colspan ?? mo.colSpan ?? 1) || 1,
        });
      }
    }
  }
  const occupied = new Set<string>();
  const cells: string[][] = [];
  let rCursor = 0;
  for (const rawRow of matrixRaw) {
    if (!Array.isArray(rawRow) || rawRow.length === 0) continue;
    const outRow: string[] = [];
    let cCursor = 0;
    for (const cellItem of rawRow) {
      while (occupied.has(`${rCursor}:${cCursor}`)) {
        outRow[cCursor] = outRow[cCursor] ?? '';
        cCursor++;
      }
      if (cellItem && typeof cellItem === 'object' && !Array.isArray(cellItem)) {
        const co = cellItem as Record<string, unknown>;
        const txt = String(co.text ?? co.value ?? co.content ?? co.caption ?? '').trim();
        const rawImgUrl = normalizeDriveDirectUrl(String(co.image ?? co.image_url ?? co.img ?? '').trim());
        const imgW = Math.max(24, Math.min(280, Math.round(Number(co.image_width ?? co.img_width ?? co.width ?? 80) || 80)));
        const cellCombined =
          rawImgUrl && /^(?:data:image\/|https?:\/\/)/i.test(rawImgUrl)
            ? `{{IMG:${imgW}:${rawImgUrl}}}${txt ? ` ${txt}` : ''}`
            : txt;
        const cs = Math.max(1, Number(co.colspan ?? co.colSpan ?? co.cs ?? 1) || 1);
        const rs = Math.max(1, Number(co.rowspan ?? co.rowSpan ?? co.rs ?? 1) || 1);
        outRow[cCursor] = cellCombined;
        if (cs > 1 || rs > 1) {
          rawMerges.push({ r: rCursor, c: cCursor, rs, cs });
          for (let rr = rCursor; rr < rCursor + rs; rr++) {
            for (let cc = cCursor; cc < cCursor + cs; cc++) {
              occupied.add(`${rr}:${cc}`);
            }
          }
        }
        for (let k = 1; k < cs; k++) outRow[cCursor + k] = '';
        cCursor += cs;
      } else {
        outRow[cCursor] = String(cellItem ?? '');
        cCursor++;
      }
    }
    cells.push(outRow);
    rCursor++;
  }
  if (cells.length === 0) return null;

  const maxCols = Math.max(...cells.map((r) => r.length));
  const paddedCells = cells.map((r) => {
    const copy = [...r];
    while (copy.length < maxCols) copy.push('');
    return copy;
  });
  const merges = normalizeTableMerges(rawMerges, paddedCells.length, maxCols);

  const wp = Number(rec.widthPercent ?? rec.width_percent ?? rec.width);
  const alignRaw = rec.align ?? rec.alignment;
  const alignVal = alignRaw === 'right' || alignRaw === 'left' ? alignRaw : 'center';
  const dirRaw = rec.direction ?? rec.dir;
  const direction: 'rtl' | 'ltr' = dirRaw === 'ltr' ? 'ltr' : 'rtl';
  const cellAlignRaw = rec.cellAlign ?? rec.cell_align;
  const cellAlign: 'right' | 'center' | 'left' | undefined =
    cellAlignRaw === 'right' || cellAlignRaw === 'center' || cellAlignRaw === 'left'
      ? cellAlignRaw
      : undefined;
  const outerBorder = rec.outerBorder !== undefined
    ? Boolean(rec.outerBorder)
    : rec.outer_border !== undefined
      ? Boolean(rec.outer_border)
      : true;
  const innerBorder = rec.innerBorder !== undefined
    ? Boolean(rec.innerBorder)
    : rec.inner_border !== undefined
      ? Boolean(rec.inner_border)
      : true;

  return {
    id: typeof rec.id === 'string' && rec.id ? rec.id : `qtbl-imp-${qIdx}-${tIdx}`,
    rows: paddedCells.length,
    cols: maxCols,
    cells: paddedCells,
    widthPercent: [100, 75, 50, 35].includes(wp) ? wp : 100,
    align: alignVal,
    headerRow: Boolean(rec.headerRow ?? rec.header_row ?? true),
    direction,
    cellAlign,
    outerBorder,
    innerBorder,
    merges: merges.length > 0 ? merges : undefined,
  };
}

function normalizeTables(rawTables: unknown, qIdx: number): QuestionTable[] {
  if (!Array.isArray(rawTables)) return [];
  return rawTables
    .map((t, tIdx) => parseSingleTableObject(t, qIdx, tIdx))
    .filter((t): t is QuestionTable => t !== null);
}

function normalizeImages(raw: Record<string, unknown>, idx: number): QuestionImage[] {
  const result: QuestionImage[] = [];
  const captionsList = Array.isArray(raw.image_captions)
    ? raw.image_captions.map((c) => String(c ?? '').trim())
    : Array.isArray(raw.imageCaptions)
      ? raw.imageCaptions.map((c) => String(c ?? '').trim())
      : [];
  const singleCaption = String(raw.image_caption ?? raw.imageCaption ?? '').trim();
  const descHint = String(
    raw.image_description ??
      raw.imageDescription ??
      raw.image_prompt ??
      raw.imagePrompt ??
      raw.diagram_description ??
      raw.diagramDescription ??
      ''
  ).trim();
  const singleImgObj =
    raw.image && typeof raw.image === 'object' && !Array.isArray(raw.image)
      ? (raw.image as Record<string, unknown>)
      : null;
  const rawImageUrlsArr = Array.isArray(raw.image_urls)
    ? raw.image_urls
    : Array.isArray(raw.imageUrls)
      ? raw.imageUrls
      : null;

  const rawImgInputList =
    Array.isArray(raw.images) && raw.images.length > 0
      ? raw.images
      : rawImageUrlsArr && rawImageUrlsArr.length > 0
        ? rawImageUrlsArr
        : singleImgObj
          ? [singleImgObj]
          : typeof raw.image === 'string' && raw.image.trim()
            ? [raw.image.trim()]
            : typeof raw.image_url === 'string' && raw.image_url.trim()
              ? [raw.image_url.trim()]
              : typeof raw.imageUrl === 'string' && raw.imageUrl.trim()
                ? [raw.imageUrl.trim()]
                : [];

  const requestedCols = Number(raw.image_columns ?? raw.imageColumns ?? 0);
  const autoImgWidth = (count: number): number => {
    if (requestedCols === 1) return 260;
    if (requestedCols === 2) return 235;
    if (requestedCols === 3) return 166;
    if (requestedCols === 4) return 126;
    if (count >= 4) return 126;
    if (count === 3) return 166;
    if (count === 2) return 230;
    return 230;
  };

  const resolveImgSizePx = (val: unknown, fallback: number): number => {
    if (typeof val === 'number' && Number.isFinite(val) && val >= 40) {
      return Math.max(40, Math.min(540, Math.round(val)));
    }
    const s = String(val ?? '').trim().toLowerCase();
    const numParsed = Number(s);
    if (s !== '' && Number.isFinite(numParsed) && numParsed >= 40) {
      return Math.max(40, Math.min(540, Math.round(numParsed)));
    }
    if (s === 'tiny' || s === 'xs' || s === 'xsmall' || s === 'very_small') return 95;
    if (s === 'small' || s === 'sm') return 135;
    if (s === 'medium' || s === 'md') return 220;
    if (s === 'large' || s === 'lg') return 340;
    if (s === 'full' || s === 'xl' || s === 'wide') return 480;
    return fallback;
  };
  const hasExplicitImgSize =
    raw.image_width !== undefined ||
    raw.imageWidth !== undefined ||
    raw.image_size !== undefined ||
    raw.imageSize !== undefined;
  const rawImgAlign = String(raw.image_align ?? raw.imageAlign ?? 'center').trim().toLowerCase();
  const defaultImgAlign: QuestionImage['align'] =
    rawImgAlign === 'right' || rawImgAlign === 'left' ? rawImgAlign : 'center';

  const rawCaptionAlign = String(raw.caption_align ?? raw.captionAlign ?? '').toLowerCase();
  const defaultCapAlign: QuestionImage['captionAlign'] =
    rawCaptionAlign === 'right' || rawCaptionAlign === 'center' || rawCaptionAlign === 'left' || rawCaptionAlign === 'auto'
      ? (rawCaptionAlign as QuestionImage['captionAlign'])
      : undefined;

  if (rawImgInputList.length > 0) {
    const targetW = resolveImgSizePx(
      raw.image_width ?? raw.imageWidth ?? raw.image_size ?? raw.imageSize,
      autoImgWidth(rawImgInputList.length)
    );
    rawImgInputList.forEach((item, iIdx) => {
      if (!item || typeof item !== 'object') {
        const strVal = typeof item === 'string' ? normalizeDriveDirectUrl(item) : '';
        const isValidDataImage = /^data:image\/(?:png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(strVal);
        const isRemoteHttpUrl = /^https?:\/\/\S+$/i.test(strVal);
        const cap =
          captionsList[iIdx] ||
          (iIdx === 0 ? singleCaption || descHint : '') ||
          (!isValidDataImage && !isRemoteHttpUrl && strVal && strVal !== 'true' ? strVal : '');
        if (isValidDataImage) {
          result.push({
            id: `img-imp-${Date.now()}-${idx}-${iIdx}`,
            name: `image-${idx + 1}-${iIdx + 1}`,
            dataUrl: strVal,
            sizeBytes: Math.round(strVal.length * 0.75),
            width: targetW,
            align: defaultImgAlign,
            naturalWidth: 320,
            naturalHeight: 200,
            caption: cap || undefined,
            captionAlign: defaultCapAlign,
            slot: 'question',
          });
        } else {
          const ph = createPlaceholderQuestionImage(`placeholder-${idx + 1}-${iIdx + 1}.svg`, {
            caption: cap || undefined,
            width: targetW,
            align: defaultImgAlign,
          });
          if (defaultCapAlign) ph.captionAlign = defaultCapAlign;
          if (isRemoteHttpUrl) ph.pendingRemoteUrl = strVal;
          result.push(ph);
        }
        return;
      }
      const rec = item as Partial<QuestionImage> & {
        src?: string;
        url?: string;
        imageUrl?: string;
        image_url?: string;
        image_width?: number | string;
        image_size?: string | number;
        size?: string | number;
        image_align?: string;
        caption_align?: string;
        description?: string;
        alt?: string;
      };
      const rawUrl =
        typeof rec.dataUrl === 'string'
          ? rec.dataUrl.trim()
          : typeof rec.url === 'string'
            ? rec.url.trim()
            : typeof rec.src === 'string'
              ? rec.src.trim()
              : typeof rec.imageUrl === 'string'
                ? rec.imageUrl.trim()
                : typeof rec.image_url === 'string'
                  ? rec.image_url.trim()
                  : '';
      const isValidDataImage = /^data:image\/(?:png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(rawUrl);
      const normalizedRemote = normalizeDriveDirectUrl(rawUrl);
      const isRemoteHttpUrl = /^https?:\/\/\S+$/i.test(normalizedRemote);
      const dataUrl = isValidDataImage ? rawUrl : DEFAULT_PLACEHOLDER_IMAGE_DATA_URL;
      const cap =
        (typeof rec.caption === 'string' ? rec.caption : '') ||
        captionsList[iIdx] ||
        (iIdx === 0 ? singleCaption || descHint : '') ||
        (typeof rec.description === 'string' ? rec.description.trim() : '') ||
        (typeof rec.alt === 'string' ? rec.alt.trim() : '');
      const itemCapAlignRaw = String(rec.captionAlign ?? rec.caption_align ?? '').toLowerCase();
      const itemCapAlign: QuestionImage['captionAlign'] =
        itemCapAlignRaw === 'right' || itemCapAlignRaw === 'center' || itemCapAlignRaw === 'left' || itemCapAlignRaw === 'auto'
          ? (itemCapAlignRaw as QuestionImage['captionAlign'])
          : defaultCapAlign;
      const itemW = resolveImgSizePx(rec.width ?? rec.image_width ?? rec.size ?? rec.image_size, targetW);
      const itemAlignRaw = String(rec.align ?? rec.image_align ?? '').trim().toLowerCase();
      const itemAlign: QuestionImage['align'] =
        itemAlignRaw === 'right' || itemAlignRaw === 'left' || itemAlignRaw === 'center'
          ? (itemAlignRaw as QuestionImage['align'])
          : defaultImgAlign;

      result.push({
        id: typeof rec.id === 'string' && rec.id ? rec.id : `img-imp-${Date.now()}-${idx}-${iIdx}`,
        name: typeof rec.name === 'string' && rec.name ? rec.name : `image-${idx + 1}-${iIdx + 1}`,
        dataUrl,
        sizeBytes: typeof rec.sizeBytes === 'number' ? rec.sizeBytes : Math.round(dataUrl.length * 0.75),
        width: itemW,
        align: itemAlign,
        naturalWidth: typeof rec.naturalWidth === 'number' ? rec.naturalWidth : 320,
        naturalHeight: typeof rec.naturalHeight === 'number' ? rec.naturalHeight : 200,
        caption: cap || undefined,
        captionAlign: itemCapAlign,
        slot: rec.slot || 'question',
        offsetX: rec.offsetX,
        offsetY: rec.offsetY,
        ...(isRemoteHttpUrl ? { pendingRemoteUrl: normalizedRemote } : {}),
      });
    });
    return result;
  }

  const promptHintStr = String(
    raw.prompt ?? raw.question_text ?? raw.question ?? raw.text ?? ''
  );
  const hasRealInlineImg = /\{\{\s*IMG\s*:(?:\d+:)?(?:data:image\/|https?:\/\/)/i.test(promptHintStr);
  const textHasImageMarker =
    /\[(?:تصویر|عکس|شکل|image|img|diagram)\]/i.test(promptHintStr) ||
    (!hasRealInlineImg && /\{\{\s*IMG\s*:/i.test(promptHintStr));

  const hasImageFlag =
    raw.has_image === true ||
    raw.hasImage === true ||
    raw.has_images === true ||
    raw.hasImages === true ||
    raw.need_image === true ||
    raw.needs_image === true ||
    raw.needsImage === true ||
    raw.image_required === true ||
    raw.imageRequired === true ||
    raw.image_placeholder === true ||
    raw.imagePlaceholder === true ||
    raw.image === true ||
    Boolean(singleCaption) ||
    Boolean(descHint) ||
    textHasImageMarker;

  const wantsImageCount = Math.max(
    captionsList.length,
    Number(raw.image_count ?? raw.imageCount) || 0,
    hasImageFlag ? 1 : 0
  );

  const placeholderW = hasExplicitImgSize
    ? resolveImgSizePx(raw.image_width ?? raw.imageWidth ?? raw.image_size ?? raw.imageSize, 230)
    : wantsImageCount > 1
      ? 190
      : 230;
  for (let i = 0; i < Math.min(8, wantsImageCount); i++) {
    const cap = captionsList[i] || (i === 0 ? singleCaption || descHint : '');
    const ph = createPlaceholderQuestionImage(`default-image-${idx + 1}-${i + 1}.svg`, {
      caption: cap || undefined,
      width: placeholderW,
      align: defaultImgAlign,
    });
    if (defaultCapAlign) ph.captionAlign = defaultCapAlign;
    result.push(ph);
  }
  return result;
}

function looksLikeMultiLineSourceCode(text: string): boolean {
  const lines = text.split('\n').filter((l) => l.trim());
  if (lines.length < 2) return false;
  return /^\s*(?:def |class |function |const |let |var |public |private |import |from |for\s*\(|if\s*\(|while\s*\(|<\?php|SELECT\s|INSERT\s|UPDATE\s|CREATE\s)/im.test(text);
}

function buildCanonicalTableTokenFromQuestionTable(tbl: QuestionTable): string {
  const wp: 100 | 75 | 50 = tbl.widthPercent === 75 ? 75 : tbl.widthPercent === 50 ? 50 : 100;
  const cells = tbl.cells.map((row) => row.map((cell) => autoWrapBareLatex(String(cell ?? ''))));
  return serializeInlineTableToken({
    rows: cells.length,
    cols: Math.max(1, ...cells.map((r) => r.length)),
    cells,
    widthPercent: wp,
    align: tbl.align === 'right' || tbl.align === 'left' ? tbl.align : 'center',
    cellAlign:
      tbl.cellAlign === 'right' || tbl.cellAlign === 'center' || tbl.cellAlign === 'left'
        ? tbl.cellAlign
        : undefined,
    headerRow: Boolean(tbl.headerRow),
    direction: tbl.direction === 'ltr' ? 'ltr' : 'rtl',
    outerBorder: tbl.outerBorder !== false,
    innerBorder: tbl.innerBorder !== false,
    merges: tbl.merges && tbl.merges.length > 0 ? tbl.merges : undefined,
  });
}

function normalizeOneQuestion(
  raw: Record<string, unknown>,
  idx: number,
  nowStamp: number
): { question: ExamQuestion; detectedType: ImportedQuestionType; numericScore: number } | null {
  const rawPrompt = String(raw.prompt ?? raw.question_text ?? raw.question ?? raw.text ?? raw.body_html ?? raw.bodyHtml ?? '').trim();
  const promptParts: string[] = [];
  if (raw.header_centered && typeof raw.header_centered === 'string' && raw.header_centered.trim()) {
    promptParts.push(`[[CENTER]]**${raw.header_centered.trim()}**[[/CENTER]]`);
  }
  let basePrompt = autoWrapBareLatex(normalizeAiTextAndTables(rawPrompt));
  if (basePrompt) promptParts.push(basePrompt);

  // Support grouped sub_questions / parts inside one row
  const rawSubs = Array.isArray(raw.sub_questions)
    ? raw.sub_questions
    : Array.isArray(raw.parts)
      ? raw.parts
      : null;
  let subScoreSum = 0;
  let subHasScores = false;
  if (rawSubs && rawSubs.length > 0) {
    rawSubs.forEach((subItem, sIdx) => {
      if (!subItem || typeof subItem !== 'object') {
        const st = autoWrapBareLatex(String(subItem ?? '').trim());
        if (st) promptParts.push(`${enDigitsToFa(String(sIdx + 1))}. ${st}`);
        return;
      }
      const sub = subItem as Record<string, unknown>;
      const sText = autoWrapBareLatex(normalizeAiTextAndTables(String(sub.text ?? sub.prompt ?? sub.question_text ?? '').trim()));
      const sType = String(sub.type ?? sub.question_type ?? '').toLowerCase();
      const sMarker =
        sType === 'true_false' || sType === 'tf' || sType === 'boolean'
          ? sub.lang === 'en'
            ? ' [[TF_EN]]'
            : ' [[TF]]'
          : '';
      const alreadyPrefixed = /^(?:[0-9۰-۹٠-٩]+[).\-]|[الفبپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی]\)|[a-zA-Z]\))/.test(sText);
      const prefix = alreadyPrefixed ? '' : `${enDigitsToFa(String(sIdx + 1))}. `;
      if (sText) promptParts.push(`${prefix}${sText}${sMarker}`);
      if (sub.score !== undefined && sub.score !== null && sub.score !== '') {
        const parsedSub = formatScorePersian(sub.score);
        if (parsedSub.numeric > 0) {
          subScoreSum += parsedSub.numeric;
          subHasScores = true;
        }
      }
    });
  }
  if (raw.footer_note && typeof raw.footer_note === 'string' && raw.footer_note.trim()) {
    const fnTrim = raw.footer_note.trim();
    const fnIsEn = /^[A-Za-z0-9\s.,'!?():;'"-]+$/.test(fnTrim) && /[A-Za-z]/.test(fnTrim);
    promptParts.push(fnIsEn ? `[[LEFT]]${fnTrim}[[/LEFT]]` : fnTrim);
  }

  const rawMathAlign = String(
    raw.math_align ?? raw.mathAlign ?? raw.formula_align ?? raw.formulaAlign ?? ''
  ).trim().toLowerCase();
  const mathAlign: 'left' | 'center' | 'right' =
    rawMathAlign === 'center' || rawMathAlign === 'right' ? rawMathAlign : 'left';
  const applyMathAlignToLines = (txt: string): string => {
    if (!txt || mathAlign === 'left') return txt;
    const tag = mathAlign === 'center' ? 'CENTER' : 'RIGHT';
    return txt
      .split('\n')
      .map((ln) => {
        const t = ln.trim();
        if (!t || /^\[\[(?:CENTER|LEFT|RIGHT)\]\]/.test(t) || t.includes('[[TABLE') || t.includes('{{IMG:')) {
          return ln;
        }
        const stripped = t
          .replace(/\[\[(?:TF_EN|TF)\]\]/g, '')
          .replace(/\$\$[\s\S]+?\$\$/g, '')
          .replace(/\$[^$\n]+?\$/g, '')
          .replace(/\*\*|__/g, '')
          .replace(/[\s.,;:()[\]{}\-–—+=*/\\^_<>|!?؟؛،«»]+/g, '');
        if (t.includes('$') && !stripped) {
          return `[[${tag}]]${t}[[/${tag}]]`;
        }
        return ln;
      })
      .join('\n');
  };

  let prompt = applyMathAlignToLines(promptParts.join('\n').trim());
  const rawCode = String(raw.codeBlock ?? raw.code_text ?? raw.code_block ?? raw.code ?? '');
  const normCode = normalizeAiTextAndTables(rawCode);
  const codeBlock = looksLikeMultiLineSourceCode(normCode) ? normCode : autoWrapBareLatex(normCode);
  const rawTypeStr = String(raw.question_type ?? raw.type ?? '').trim().toLowerCase();
  const rowLabel = String(raw.row_label ?? raw.rowLabel ?? '').trim().slice(0, 16) || undefined;

  const hasNativeShape =
    'optionStyle' in raw ||
    'blankLines' in raw ||
    ('answer' in raw && typeof raw.answer === 'object' && raw.answer !== null);

  const optsRaw = Array.isArray(raw.options)
    ? raw.options
    : Array.isArray(raw.choices)
      ? raw.choices
      : null;

  const rightItemsRaw = Array.isArray(raw.right_items)
    ? raw.right_items.map((x) => autoWrapBareLatex(String(x ?? '').trim())).filter(Boolean)
    : Array.isArray((raw.matching as Record<string, unknown> | undefined)?.rightItems)
      ? ((raw.matching as Record<string, unknown>).rightItems as unknown[]).map((x) => autoWrapBareLatex(String(x ?? '').trim())).filter(Boolean)
      : [];
  const leftItemsRaw = Array.isArray(raw.left_items)
    ? raw.left_items.map((x) => autoWrapBareLatex(String(x ?? '').trim())).filter(Boolean)
    : Array.isArray((raw.matching as Record<string, unknown> | undefined)?.leftItems)
      ? ((raw.matching as Record<string, unknown>).leftItems as unknown[]).map((x) => autoWrapBareLatex(String(x ?? '').trim())).filter(Boolean)
      : [];

  const parsedTables = normalizeTables(raw.tables, idx);
  // Convert imported tables into canonical clickable [[TABLE ...]] inline syntax
  if (parsedTables.length > 0) {
    const tblTokens = parsedTables.map((t) => buildCanonicalTableTokenFromQuestionTable(t));
    prompt = [prompt, ...tblTokens].filter(Boolean).join('\n');
  }
  const tables: QuestionTable[] = [];

  const images = normalizeImages(raw, idx);
  const hasMatching = rightItemsRaw.length > 0 || leftItemsRaw.length > 0;

  if (!prompt && !codeBlock && !hasMatching && images.length === 0 && (!optsRaw || optsRaw.length === 0)) {
    return null;
  }

  const rawScoreInput = raw.score ?? raw.baram ?? raw.points ?? (subHasScores ? subScoreSum : undefined);
  const { scoreStr, numeric: numericScore } = formatScorePersian(rawScoreInput);
  const explanation = autoWrapBareLatex(String(raw.explanation ?? raw.note ?? raw.answer_note ?? raw.answerNote ?? '').trim());

  const reqCols = Number(raw.image_columns ?? raw.imageColumns ?? 0);
  const rawImgLayout = raw.imageLayout ?? raw.image_layout;
  const imgLayout =
    reqCols === 1 || rawImgLayout === 'single'
      ? 'stack'
      : reqCols === 2 || reqCols === 3 || reqCols === 4 || rawImgLayout === 'row' || rawImgLayout === 'grid'
        ? 'row'
        : rawImgLayout === 'stack' || rawImgLayout === 'free'
          ? rawImgLayout
          : images.length >= 2
            ? 'row'
            : 'stack';
  const afterPos = raw.afterImagesPosition === 'beside' ? 'beside' : 'below';
  const afterImagesText = autoWrapBareLatex(normalizeAiTextAndTables(String(raw.afterImagesText ?? raw.after_images_text ?? '')));

  let detectedType: ImportedQuestionType = 'descriptive';
  const explicitOptStyle = resolveOptionStyle(raw.optionStyle ?? raw.option_style);

  if (
    rawTypeStr === 'true_false' ||
    rawTypeStr === 'tf' ||
    rawTypeStr === 'boolean' ||
    rawTypeStr === 'صحیح و غلط' ||
    explicitOptStyle === 'tf_fa' ||
    explicitOptStyle === 'tf_en'
  ) {
    detectedType = 'true_false';
  } else if (
    rawTypeStr === 'matching' ||
    rawTypeStr === 'match' ||
    rawTypeStr === 'وصل‌کردنی' ||
    rawTypeStr === 'وصل کردنی' ||
    hasMatching
  ) {
    detectedType = 'matching';
  } else if (
    rawTypeStr === 'multiple_choice' ||
    rawTypeStr === 'mcq' ||
    rawTypeStr === 'test' ||
    rawTypeStr === 'چهارگزینه‌ای' ||
    explicitOptStyle === 'abcd_fa' ||
    explicitOptStyle === 'abcd_en' ||
    (optsRaw && optsRaw.some((o) => String(o ?? '').trim() !== ''))
  ) {
    detectedType = 'multiple_choice';
  } else if (
    rawTypeStr === 'fill_blank' ||
    rawTypeStr === 'fill_in_blank' ||
    rawTypeStr === 'blanks' ||
    rawTypeStr === 'جای خالی' ||
    Array.isArray(raw.blank_answers) ||
    Array.isArray(raw.blanks) ||
    (hasNativeShape && (raw.answer as QuestionAnswer | undefined)?.kind === 'blanks')
  ) {
    detectedType = 'fill_blank';
  } else {
    detectedType = 'descriptive';
  }

  let optionStyle: OptionStyle = 'none';
  let optionLayout: OptionLayout = resolveOptionLayout(
    raw.optionLayout ?? raw.options_layout ?? raw.option_layout
  );
  let options: [string, string, string, string] = ['', '', '', ''];
  let blankLines = Math.max(0, Math.min(30, Number(raw.blankLines ?? raw.answer_lines ?? raw.blank_lines ?? 0) || 0));
  let matching: MatchingBlock | undefined = undefined;
  let answer: QuestionAnswer | undefined = undefined;

  if (hasNativeShape && raw.answer && typeof raw.answer === 'object') {
    const a = raw.answer as QuestionAnswer;
    answer = {
      kind: a.kind,
      correctOption: a.correctOption ?? null,
      blankAnswers: Array.isArray(a.blankAnswers) ? [...a.blankAnswers] : undefined,
      answerText: a.answerText,
      answerNote: a.answerNote,
    };
  }

  if (detectedType === 'multiple_choice') {
    const oList = optsRaw ?? ['', '', '', ''];
    options = [
      autoWrapBareLatex(String(oList[0] ?? '')),
      autoWrapBareLatex(String(oList[1] ?? '')),
      autoWrapBareLatex(String(oList[2] ?? '')),
      autoWrapBareLatex(String(oList[3] ?? '')),
    ];
    if (explicitOptStyle === 'abcd_fa' || explicitOptStyle === 'abcd_en') {
      optionStyle = explicitOptStyle;
    } else {
      optionStyle = raw.lang === 'en' ? 'abcd_en' : 'abcd_fa';
    }
    if (!answer) {
      const corrIdx =
        typeof raw.correct_option === 'number'
          ? raw.correct_option
          : resolveMcqCorrectIndex(raw.correct_answer ?? raw.correctAnswer ?? raw.answer, options);
      if (corrIdx !== null || explanation) {
        answer = {
          kind: 'mcq',
          correctOption: corrIdx,
          answerNote: explanation || undefined,
        };
      }
    }
  } else if (detectedType === 'true_false') {
    const tfRes = resolveTrueFalseCorrectIndex(raw.correct_answer ?? raw.correctAnswer ?? raw.answer);
    const hasFaPrompt = /[\u0600-\u06FF]/.test(rawPrompt);
    if (explicitOptStyle === 'tf_fa' || explicitOptStyle === 'tf_en') {
      optionStyle = explicitOptStyle;
    } else if (raw.lang === 'en' || (!hasFaPrompt && tfRes.isEnglish)) {
      optionStyle = 'tf_en';
    } else {
      optionStyle = 'tf_fa';
    }
    options = optionStyle === 'tf_en' ? ['True', 'False', '', ''] : ['درست', 'نادرست', '', ''];
    optionLayout = optionLayout === 'auto' ? 'row' : optionLayout;
    if (!answer) {
      if (tfRes.index !== null || explanation) {
        answer = {
          kind: 'mcq',
          correctOption: tfRes.index,
          answerNote: explanation || undefined,
        };
      }
    }
  } else if (detectedType === 'fill_blank') {
    optionStyle = 'none';
    if (!answer) {
      const rawBlanks = Array.isArray(raw.blank_answers)
        ? raw.blank_answers
        : Array.isArray(raw.blanks)
          ? raw.blanks
          : Array.isArray(raw.correct_answer)
            ? raw.correct_answer
            : typeof raw.correct_answer === 'string' && raw.correct_answer.trim()
              ? raw.correct_answer.split(/[،,؛;|]+/).map((s) => s.trim()).filter(Boolean)
              : [];
      const blankAnswers = rawBlanks.map((b) => String(b ?? '').trim()).filter(Boolean);
      if (blankAnswers.length > 0 || explanation) {
        answer = {
          kind: 'blanks',
          blankAnswers,
          answerNote: explanation || undefined,
        };
      }
    }
  } else if (detectedType === 'matching') {
    optionStyle = 'none';
    const rawM = (raw.matching && typeof raw.matching === 'object' ? raw.matching : {}) as Record<string, unknown>;
    const rTitle = String(rawM.rightTitle ?? raw.right_title ?? '').trim();
    const lTitle = String(rawM.leftTitle ?? raw.left_title ?? '').trim();
    const finalR = rightItemsRaw.length > 0 ? rightItemsRaw : ['مورد اول', 'مورد دوم'];
    const finalL = leftItemsRaw.length > 0 ? leftItemsRaw : ['پاسخ اول', 'پاسخ دوم'];
    const enDetected = [...finalR, ...finalL].some((t) => /[A-Za-z]{2,}/.test(t) && !/[\u0600-\u06FF]/.test(t));
    const dirRaw = String(rawM.direction ?? raw.direction ?? '').toLowerCase();
    const dirVal: 'rtl' | 'ltr' = dirRaw === 'ltr' ? 'ltr' : dirRaw === 'rtl' ? 'rtl' : enDetected ? 'ltr' : 'rtl';
    const wpValRaw = Number(rawM.widthPercent ?? raw.width_percent ?? 100);
    const widthPercent: 100 | 75 | 50 = wpValRaw === 50 ? 50 : wpValRaw === 75 ? 75 : 100;
    const alignRaw = String(rawM.align ?? raw.align ?? 'center').toLowerCase();
    const alignVal: 'right' | 'center' | 'left' =
      alignRaw === 'left' || alignRaw === 'right' ? alignRaw : 'center';
    const cellAlignRaw = String(rawM.cellAlign ?? raw.cell_align ?? (dirVal === 'ltr' ? 'left' : 'right')).toLowerCase();
    const cellAlignVal: 'right' | 'center' | 'left' =
      cellAlignRaw === 'left' || cellAlignRaw === 'center' || cellAlignRaw === 'right'
        ? cellAlignRaw
        : dirVal === 'ltr'
          ? 'left'
          : 'right';
    const hdrRow = rawM.showHeaders !== undefined
      ? Boolean(rawM.showHeaders)
      : rawM.showTitles !== undefined
        ? Boolean(rawM.showTitles)
        : true;
    const outerB = rawM.outerBorder !== undefined
      ? Boolean(rawM.outerBorder)
      : raw.outer_border !== undefined
        ? Boolean(raw.outer_border)
        : true;
    const innerB = rawM.innerBorder !== undefined
      ? Boolean(rawM.innerBorder)
      : raw.inner_border !== undefined
        ? Boolean(raw.inner_border)
        : true;

    const rStyle = resolveMatchingLabelStyle(rawM.rightStyle ?? raw.right_style, dirVal === 'ltr' ? 'num_en' : '1_dash');
    const lStyle = resolveMatchingLabelStyle(rawM.leftStyle ?? raw.left_style, dirVal === 'ltr' ? 'en_lower' : 'fa_paren_j');
    const alreadyHasPrefix = (s: string) => /^(?:\d+[.)\-]|[۰-۹]+[.)\-]|[a-zA-Z][).]|[آ-ی]\s*[).\-])/.test(s.trim());
    const fmtPrefix = (style: MatchingLabelStyle, idxNum: number): string => {
      const faL = ['الف', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح', 'ط', 'ی'];
      const enL = 'abcdefghijklmnopqrstuvwxyz';
      if (style === 'none') return '';
      if (style === 'num_en') return `${idxNum + 1}. `;
      if (style === '1_dash') return `${enDigitsToFa(String(idxNum + 1))}- `;
      if (style === 'num_fa') return `${enDigitsToFa(String(idxNum + 1))}. `;
      if (style === 'en_lower') return `${enL[idxNum % 26]}) `;
      if (style === 'en_upper') return `${enL[idxNum % 26].toUpperCase()}) `;
      if (style === 'en_paren') return `(${enL[idxNum % 26]}) `;
      return `${faL[idxNum % faL.length]}) `;
    };

    const rowCount = Math.max(finalR.length, finalL.length);
    const tblCells: string[][] = [];
    if (hdrRow) {
      tblCells.push([
        rTitle || (dirVal === 'ltr' ? 'A' : 'ستون الف'),
        lTitle || (dirVal === 'ltr' ? 'B' : 'ستون ب'),
      ]);
    }
    for (let r = 0; r < rowCount; r++) {
      const rv = finalR[r] ?? '';
      const lv = finalL[r] ?? '';
      tblCells.push([
        rv ? (alreadyHasPrefix(rv) ? rv : `${fmtPrefix(rStyle, r)}${rv}`) : '',
        lv ? (alreadyHasPrefix(lv) ? lv : `${fmtPrefix(lStyle, r)}${lv}`) : '',
      ]);
    }
    const matchingTableToken = serializeInlineTableToken({
      rows: tblCells.length,
      cols: 2,
      cells: tblCells,
      widthPercent,
      align: alignVal,
      cellAlign: cellAlignVal,
      headerRow: hdrRow,
      direction: dirVal,
      outerBorder: outerB,
      innerBorder: innerB,
    });
    prompt = [prompt, matchingTableToken].filter(Boolean).join('\n');
    matching = undefined;
    if (!answer) {
      const ansText = autoWrapBareLatex(
        typeof raw.correct_answer === 'string'
          ? raw.correct_answer.trim()
          : typeof raw.answer === 'string'
            ? raw.answer.trim()
            : ''
      );
      if (ansText || explanation) {
        answer = {
          kind: 'descriptive',
          answerText: ansText || undefined,
          answerNote: explanation || undefined,
        };
      }
    }
  } else {
    optionStyle = 'none';
    if (!('blankLines' in raw) && !('answer_lines' in raw) && !('blank_lines' in raw)) {
      blankLines = 3;
    }
    if (!answer) {
      const ansText = autoWrapBareLatex(
        typeof raw.correct_answer === 'string'
          ? raw.correct_answer.trim()
          : typeof raw.correctAnswer === 'string'
            ? raw.correctAnswer.trim()
            : typeof raw.answer === 'string'
              ? raw.answer.trim()
              : ''
      );
      if (ansText || explanation) {
        answer = {
          kind: 'descriptive',
          answerText: ansText || undefined,
          answerNote: explanation || undefined,
        };
      }
    }
  }

  const question: ExamQuestion = {
    id: `q-imp-${nowStamp}-${idx}`,
    ...(rowLabel ? { rowLabel } : {}),
    prompt,
    codeBlock,
    optionStyle,
    optionLayout,
    options,
    score: scoreStr,
    blankLines,
    images,
    imageLayout: imgLayout,
    afterImagesText,
    afterImagesPosition: afterPos,
    tables,
    matching,
    answer,
  };

  return { question, detectedType, numericScore };
}

function extractExamHeaderAndQuestions(
  obj: Record<string, unknown>,
  nowStamp: number,
  examOffset: number
): {
  title?: string;
  header?: Partial<ExamHeaderConfig>;
  questions: ExamQuestion[];
  counts: JsonImportTypeCounts;
  totalScore: number;
  isFullExam: boolean;
} {
  let rawQuestions: unknown[] = [];
  let isFullExam = false;
  let title: string | undefined;
  let header: Partial<ExamHeaderConfig> | undefined;

  if (Array.isArray(obj.questions)) {
    rawQuestions = obj.questions;
  } else if (Array.isArray(obj.items)) {
    rawQuestions = obj.items;
  } else if ('question_text' in obj || 'prompt' in obj || 'question' in obj) {
    rawQuestions = [obj];
  }
  if (obj.header && typeof obj.header === 'object') {
    header = { ...(obj.header as Partial<ExamHeaderConfig>) };
    isFullExam = true;
  }
  const hdrRaw = header as Record<string, unknown> | undefined;
  const normGrade = normalizeExamGrade(
    obj.exam_grade ?? obj.examGrade ?? hdrRaw?.examGrade ?? hdrRaw?.exam_grade ?? obj.grade
  );
  const normTerm = normalizeExamTerm(
    obj.exam_term ?? obj.examTerm ?? hdrRaw?.examTerm ?? hdrRaw?.exam_term ?? obj.term
  );
  const normTrack = normalizeExamTrack(
    obj.exam_track ?? obj.examTrack ?? hdrRaw?.examTrack ?? hdrRaw?.exam_track ?? obj.track
  );
  const normRowNum = String(obj.row_numbering ?? obj.rowNumbering ?? hdrRaw?.rowNumbering ?? hdrRaw?.row_numbering ?? '').trim();
  if (normGrade || normTerm || normTrack || normRowNum === 'letters_fa' || normRowNum === 'numbers') {
    header = {
      ...(header || {}),
      ...(normGrade ? { examGrade: normGrade, gradeLevel: header?.gradeLevel || normGrade } : {}),
      ...(normTerm ? { examTerm: normTerm } : {}),
      ...(normTrack ? { examTrack: normTrack, fieldOfStudy: header?.fieldOfStudy || normTrack } : {}),
      ...(normRowNum === 'letters_fa' || normRowNum === 'numbers' ? { rowNumbering: normRowNum } : {}),
    };
  }
  if (typeof obj.title === 'string' && obj.title.trim()) {
    title = obj.title.trim();
  }
  if (obj.format === 'school-exam-v1') {
    isFullExam = true;
  }

  const questions: ExamQuestion[] = [];
  const rawScores: number[] = [];
  const counts: JsonImportTypeCounts = {
    multiple_choice: 0,
    true_false: 0,
    fill_blank: 0,
    matching: 0,
    descriptive: 0,
  };

  rawQuestions.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const normalized = normalizeOneQuestion(item as Record<string, unknown>, examOffset * 10000 + idx, nowStamp);
    if (!normalized) return;
    questions.push(normalized.question);
    rawScores.push(normalized.numericScore);
    counts[normalized.detectedType] += 1;
  });

  // Snap ugly fractional scores (e.g. 0.38, 0.375) cleanly to 0.25 increments while keeping total intact
  const cleanScores = rebalanceQuarterScores(rawScores);
  let totalScore = 0;
  questions.forEach((q, i) => {
    q.score = cleanScores[i];
    const numVal = parseFloat(
      String(cleanScores[i] || '0')
        .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
        .replace(/[٫/]/g, '.')
    );
    totalScore += Number.isFinite(numVal) ? numVal : 0;
  });

  return {
    title,
    header,
    questions,
    counts,
    totalScore: Math.round(totalScore * 100) / 100,
    isFullExam,
  };
}

export function parseImportedJsonPayload(rawText: string): ParsedJsonImportResult {
  const emptyCounts: JsonImportTypeCounts = {
    multiple_choice: 0,
    true_false: 0,
    fill_blank: 0,
    matching: 0,
    descriptive: 0,
  };

  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: false,
      mode: 'questions',
      questions: [],
      counts: emptyCounts,
      totalScore: 0,
    };
  }

  const cleaned = stripMarkdownFences(trimmed);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    return {
      ok: false,
      error: `ساختار JSON معتبر نیست. لطفاً از کامل بودن براکت‌ها، ویرگول‌ها و گیومه‌ها مطمئن شوید.${msg ? ` (${msg})` : ''}`,
      mode: 'questions',
      questions: [],
      counts: emptyCounts,
      totalScore: 0,
    };
  }

  const nowStamp = Date.now();

  // Check multi-exam JSON payload: [{ title?, ..., questions: [...] }, ...] OR { exams: [...] }
  const multiExamRawList: unknown[] | null =
    Array.isArray(parsed) &&
    parsed.some(
      (item) =>
        item &&
        typeof item === 'object' &&
        (Array.isArray((item as Record<string, unknown>).questions) ||
          Array.isArray((item as Record<string, unknown>).items))
    )
      ? parsed
      : parsed &&
          typeof parsed === 'object' &&
          !Array.isArray(parsed) &&
          Array.isArray((parsed as Record<string, unknown>).exams)
        ? ((parsed as Record<string, unknown>).exams as unknown[])
        : null;

  if (multiExamRawList) {
    const exams: ParsedSingleExamImportEntry[] = [];
    const totalCounts: JsonImportTypeCounts = { ...emptyCounts };
    const allQuestions: ExamQuestion[] = [];
    let grandTotalScore = 0;

    multiExamRawList.forEach((rawEx, eIdx) => {
      if (!rawEx || typeof rawEx !== 'object') return;
      const exObj = rawEx as Record<string, unknown>;
      const res = extractExamHeaderAndQuestions(exObj, nowStamp, eIdx + 1);
      if (res.questions.length === 0 && !res.isFullExam) return;
      const exTitle =
        res.title ||
        String(res.header?.courseName || '').trim() ||
        `آزمون ایمپورت‌شده ${enDigitsToFa(String(exams.length + 1))}`;
      exams.push({
        title: exTitle,
        header: res.header,
        questions: res.questions,
        counts: res.counts,
        totalScore: res.totalScore,
      });
      allQuestions.push(...res.questions);
      totalCounts.multiple_choice += res.counts.multiple_choice;
      totalCounts.true_false += res.counts.true_false;
      totalCounts.fill_blank += res.counts.fill_blank;
      totalCounts.matching += res.counts.matching;
      totalCounts.descriptive += res.counts.descriptive;
      grandTotalScore += res.totalScore;
    });

    if (exams.length === 0) {
      return {
        ok: false,
        error: 'هیچ آزمون یا سؤال معتبری در آرایه JSON یافت نشد.',
        mode: 'multi_exam',
        questions: [],
        counts: emptyCounts,
        totalScore: 0,
      };
    }

    return {
      ok: true,
      mode: 'multi_exam',
      title: exams[0]?.title,
      header: exams[0]?.header,
      questions: allQuestions,
      counts: totalCounts,
      totalScore: Math.round(grandTotalScore * 100) / 100,
      exams,
    };
  }

  let rawQuestions: unknown[] = [];
  let mode: 'questions' | 'full_exam' = 'questions';
  let title: string | undefined;
  let header: Partial<ExamHeaderConfig> | undefined;

  if (Array.isArray(parsed)) {
    rawQuestions = parsed;
    mode = 'questions';
  } else if (parsed && typeof parsed === 'object') {
    const res = extractExamHeaderAndQuestions(parsed as Record<string, unknown>, nowStamp, 0);
    if (res.questions.length === 0 && !res.isFullExam) {
      return {
        ok: false,
        error: 'هیچ سوال معتبری در JSON یافت نشد. هر سوال باید حداقل دارای فیلد question_text (یا prompt) باشد.',
        mode: res.isFullExam ? 'full_exam' : 'questions',
        questions: [],
        counts: res.counts,
        totalScore: 0,
      };
    }
    return {
      ok: true,
      mode: res.isFullExam ? 'full_exam' : 'questions',
      title: res.title,
      header: res.header,
      questions: res.questions,
      counts: res.counts,
      totalScore: res.totalScore,
    };
  } else {
    return {
      ok: false,
      error: 'داده واردشده باید یک آرایه از سوالات ([...])، آبجکت آزمون یا آرایه چندآزمونی باشد.',
      mode: 'questions',
      questions: [],
      counts: emptyCounts,
      totalScore: 0,
    };
  }

  const questions: ExamQuestion[] = [];
  const rawScores: number[] = [];
  const counts: JsonImportTypeCounts = { ...emptyCounts };

  rawQuestions.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const normalized = normalizeOneQuestion(item as Record<string, unknown>, idx, nowStamp);
    if (!normalized) return;
    questions.push(normalized.question);
    rawScores.push(normalized.numericScore);
    counts[normalized.detectedType] += 1;
  });

  if (questions.length === 0) {
    return {
      ok: false,
      error: 'هیچ سوال معتبری در JSON یافت نشد. هر سوال باید حداقل دارای فیلد question_text (یا prompt) باشد.',
      mode,
      questions: [],
      counts,
      totalScore: 0,
    };
  }

  const cleanScores = rebalanceQuarterScores(rawScores);
  let totalScore = 0;
  questions.forEach((q, i) => {
    q.score = cleanScores[i];
    const numVal = parseFloat(
      String(cleanScores[i] || '0')
        .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
        .replace(/[٫/]/g, '.')
    );
    totalScore += Number.isFinite(numVal) ? numVal : 0;
  });

  return {
    ok: true,
    mode,
    title,
    header,
    questions,
    counts,
    totalScore: Math.round(totalScore * 100) / 100,
  };
}

async function compressImportedDataUrlToLimit(
  dataUrl: string,
  maxBytes = 190 * 1024,
  maxDim = 960
): Promise<{ dataUrl: string; sizeBytes: number; naturalWidth?: number; naturalHeight?: number }> {
  const est = Math.floor(((dataUrl.split(',')[1]?.length || dataUrl.length) * 3) / 4);
  if (typeof document === 'undefined') {
    return { dataUrl, sizeBytes: est };
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const natW = img.naturalWidth || 320;
      const natH = img.naturalHeight || 200;
      if (est <= maxBytes && Math.max(natW, natH) <= maxDim && !dataUrl.startsWith('data:image/webp')) {
        resolve({ dataUrl, sizeBytes: est, naturalWidth: natW, naturalHeight: natH });
        return;
      }
      const scale = Math.min(1, maxDim / Math.max(natW, natH));
      const w = Math.max(24, Math.round(natW * scale));
      const h = Math.max(24, Math.round(natH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl, sizeBytes: est, naturalWidth: natW, naturalHeight: natH });
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      let out = canvas.toDataURL('image/jpeg', 0.85);
      let outBytes = Math.floor(((out.split(',')[1]?.length || 0) * 3) / 4);
      if (outBytes > maxBytes) {
        out = canvas.toDataURL('image/jpeg', 0.65);
        outBytes = Math.floor(((out.split(',')[1]?.length || 0) * 3) / 4);
      }
      resolve({ dataUrl: out, sizeBytes: outBytes, naturalWidth: w, naturalHeight: h });
    };
    img.onerror = () => resolve({ dataUrl, sizeBytes: est });
    img.src = dataUrl;
  });
}

const REMOTE_INLINE_IMG_TOKEN_RE = /\{\{IMG:(?:(\d+):)?(https?:\/\/[^}]+)\}\}/gi;

export async function resolveImportedQuestionImages(
  questions: ExamQuestion[],
  fetcher: (input: string, init?: RequestInit) => Promise<Response>
): Promise<ExamQuestion[]> {
  const urlCache = new Map<string, { dataUrl: string; sizeBytes: number; naturalWidth?: number; naturalHeight?: number } | null>();

  const fetchViaBackend = async (rawUrl: string, maxBytes = 190 * 1024, maxDim = 960) => {
    const url = normalizeDriveDirectUrl(rawUrl);
    const cacheKey = `${url}::${maxDim}::${maxBytes}`;
    if (urlCache.has(cacheKey)) return urlCache.get(cacheKey) ?? null;
    try {
      const res = await fetcher('/api/import-image-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      if (!res.ok) {
        urlCache.set(cacheKey, null);
        return null;
      }
      const payload = (await res.json()) as { ok?: boolean; dataUrl?: string };
      if (!payload?.ok || !payload.dataUrl) {
        urlCache.set(cacheKey, null);
        return null;
      }
      const processed = await compressImportedDataUrlToLimit(payload.dataUrl, maxBytes, maxDim);
      urlCache.set(cacheKey, processed);
      return processed;
    } catch {
      urlCache.set(cacheKey, null);
      return null;
    }
  };

  const resolveInlineImgTokensInText = async (text: string | undefined): Promise<string | undefined> => {
    if (!text || !text.includes('{{IMG:') || !/https?:\/\//i.test(text)) return text;
    const matches = Array.from(text.matchAll(REMOTE_INLINE_IMG_TOKEN_RE));
    if (matches.length === 0) return text;
    let out = text;
    for (const m of matches) {
      const fullTok = m[0];
      const wNum = Math.max(24, Math.min(280, parseInt(m[1] || '80', 10) || 80));
      const rawUrl = (m[2] || '').trim();
      const fetched = await fetchViaBackend(rawUrl, 72 * 1024, 320);
      const dataOut = fetched ? fetched.dataUrl : DEFAULT_PLACEHOLDER_IMAGE_DATA_URL;
      out = out.split(fullTok).join(`{{IMG:${wNum}:${dataOut}}}`);
    }
    return out;
  };

  const resolved: ExamQuestion[] = [];
  for (const q of questions) {
    let nextImages = q.images;
    if (q.images && q.images.length > 0) {
      const updatedImgs: QuestionImage[] = [];
      for (const img of q.images) {
        const remoteUrl = img.pendingRemoteUrl?.trim();
        const { pendingRemoteUrl: _discard, ...cleanImg } = img;
        if (remoteUrl) {
          const fetched = await fetchViaBackend(remoteUrl);
          if (fetched && fetched.sizeBytes <= 200 * 1024) {
            updatedImgs.push({
              ...cleanImg,
              dataUrl: fetched.dataUrl,
              sizeBytes: fetched.sizeBytes,
              naturalWidth: fetched.naturalWidth ?? cleanImg.naturalWidth,
              naturalHeight: fetched.naturalHeight ?? cleanImg.naturalHeight,
            });
            continue;
          }
        }
        updatedImgs.push(cleanImg);
      }
      nextImages = updatedImgs;
    }

    const nextPrompt = (await resolveInlineImgTokensInText(q.prompt)) ?? q.prompt;
    const nextAfterText = await resolveInlineImgTokensInText(q.afterImagesText);

    let nextOptions = q.options;
    if (q.options && q.options.some((o) => o && o.includes('{{IMG:') && /https?:\/\//i.test(o))) {
      nextOptions = (await Promise.all(
        q.options.map(async (o) => (await resolveInlineImgTokensInText(o)) ?? o)
      )) as [string, string, string, string];
    }

    let nextTables = q.tables;
    if (q.tables && q.tables.length > 0) {
      const resolvedTables: QuestionTable[] = [];
      for (const tbl of q.tables) {
        const hasRemote = tbl.cells.some((row) =>
          row.some((cell) => cell && cell.includes('{{IMG:') && /https?:\/\//i.test(cell))
        );
        if (!hasRemote) {
          resolvedTables.push(tbl);
          continue;
        }
        const nextCells: string[][] = [];
        for (const row of tbl.cells) {
          const nextRow: string[] = [];
          for (const cell of row) {
            nextRow.push((await resolveInlineImgTokensInText(cell)) ?? cell);
          }
          nextCells.push(nextRow);
        }
        resolvedTables.push({ ...tbl, cells: nextCells });
      }
      nextTables = resolvedTables;
    }

    let nextMatching = q.matching;
    if (q.matching) {
      const rHas = q.matching.rightItems.some((it) => it && it.includes('{{IMG:') && /https?:\/\//i.test(it));
      const lHas = q.matching.leftItems.some((it) => it && it.includes('{{IMG:') && /https?:\/\//i.test(it));
      if (rHas || lHas) {
        nextMatching = {
          ...q.matching,
          rightItems: await Promise.all(
            q.matching.rightItems.map(async (it) => (await resolveInlineImgTokensInText(it)) ?? it)
          ),
          leftItems: await Promise.all(
            q.matching.leftItems.map(async (it) => (await resolveInlineImgTokensInText(it)) ?? it)
          ),
        };
      }
    }

    resolved.push({
      ...q,
      images: nextImages,
      prompt: nextPrompt,
      afterImagesText: nextAfterText,
      options: nextOptions,
      tables: nextTables,
      matching: nextMatching,
    });
  }
  return resolved;
}
