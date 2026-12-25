import {
  AnswerKeyConfig,
  DEFAULT_ANSWER_KEY_CONFIG,
  ExamHeaderConfig,
  ExamQuestion,
  OptionStyle,
  QuestionAnswer,
  resolveEnglishFont,
  resolvePersianFont,
} from '../types/examBuilder';
import {
  computeTotalScore,
  isPrimarilyEnglish,
  isTrueFalseStyle,
  splitMixedSegments,
  toPersianDigits,
} from './mixedTextHelpers';
import { APP_FAVICON_DATA_URI } from './faviconAsset';
import { buildHeaderTableHtml } from '../components/StandardExamSheet';

export type EffectiveAnswerKind = 'mcq' | 'blanks' | 'descriptive';

export function resolveAnswerKeyConfig(header: ExamHeaderConfig): AnswerKeyConfig {
  const raw = header.answerKeyConfig;
  if (!raw) return { ...DEFAULT_ANSWER_KEY_CONFIG };
  const cols = raw.mcqColumns;
  const validCols: 2 | 3 | 4 | 5 =
    cols === 2 || cols === 3 || cols === 4 || cols === 5 ? cols : 4;
  const style =
    raw.mcqStyle === 'grid' || raw.mcqStyle === 'bubble' || raw.mcqStyle === 'list'
      ? raw.mcqStyle
      : 'grid';
  return {
    includeHeader: raw.includeHeader !== false,
    headerStyle: raw.headerStyle === 'compact' ? 'compact' : 'full',
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : DEFAULT_ANSWER_KEY_CONFIG.title,
    mcqStyle: style,
    mcqColumns: validCols,
    showMcqOptionText: Boolean(raw.showMcqOptionText),
    showScores: raw.showScores !== false,
    showQuestionSnippet: Boolean(raw.showQuestionSnippet),
    compactMode: raw.compactMode !== false,
    groupByType: raw.groupByType !== false,
  };
}

/**
 * Counts blank placeholders (3+ dots, ellipses, underscores, or explicit [جای خالی])
 * inside a question's prompt, codeBlock, afterImagesText, and image captions.
 */
export function detectBlankCount(q: Pick<ExamQuestion, 'prompt' | 'codeBlock' | 'afterImagesText' | 'images'>): number {
  const combined = [
    q.prompt || '',
    q.codeBlock || '',
    q.afterImagesText || '',
    ...(q.images ?? []).map((img) => img.caption || ''),
  ].join('\n');

  // Match contiguous blank markers: 3+ dots, 1+ horizontal ellipsis with optional dots, 3+ underscores, or [جای خالی]
  const matches = combined.match(/(\.{3,}|…{1,}|_{3,}|\[جای خالی\])/g);
  return matches ? matches.length : 0;
}

/**
 * Resolves whether a question should be treated as MCQ, fill-in-the-blank, or descriptive in the Answer Key.
 */
export function resolveEffectiveAnswerKind(q: ExamQuestion): EffectiveAnswerKind {
  if (q.optionStyle !== 'none') return 'mcq';
  const explicit = q.answer?.kind;
  if (explicit === 'blanks') return 'blanks';
  if (explicit === 'descriptive') return 'descriptive';

  const hasBlankEntries = (q.answer?.blankAnswers ?? []).some((b) => b.trim().length > 0);
  if (hasBlankEntries) return 'blanks';

  const hasDescText = (q.answer?.answerText ?? '').trim().length > 0;
  if (hasDescText) return 'descriptive';

  if (detectBlankCount(q) > 0) return 'blanks';
  return 'descriptive';
}

export function getOptionLetter(style: OptionStyle, index: number): string {
  if (style === 'tf_fa') {
    return index === 0 ? 'صحیح' : index === 1 ? 'غلط' : '—';
  }
  if (style === 'tf_en') {
    return index === 0 ? 'True' : index === 1 ? 'False' : '—';
  }
  const fa = ['الف', 'ب', 'ج', 'د'];
  const en = ['a', 'b', 'c', 'd'];
  if (index < 0 || index > 3) return '—';
  return style === 'abcd_en' ? en[index] : fa[index];
}

export function getOptionLetters(style: OptionStyle): string[] {
  if (style === 'tf_fa') return ['صحیح', 'غلط'];
  if (style === 'tf_en') return ['True', 'False'];
  return style === 'abcd_en' ? ['a', 'b', 'c', 'd'] : ['الف', 'ب', 'ج', 'د'];
}

export function getNormalizedBlankAnswers(q: ExamQuestion): string[] {
  const existing = q.answer?.blankAnswers ?? [];
  const nonEmpty = existing.map((b) => b.trim()).filter(Boolean);
  return nonEmpty;
}

export function hasQuestionAnswer(q: ExamQuestion): boolean {
  const kind = resolveEffectiveAnswerKind(q);
  if (kind === 'mcq') {
    const idx = q.answer?.correctOption;
    const maxIdx = isTrueFalseStyle(q.optionStyle) ? 1 : 3;
    return typeof idx === 'number' && idx >= 0 && idx <= maxIdx;
  }
  if (kind === 'blanks') {
    return (q.answer?.blankAnswers ?? []).some((b) => b.trim().length > 0);
  }
  return Boolean((q.answer?.answerText ?? '').trim());
}

/**
 * Returns the formatted inline answer text for non-MCQ questions (blanks / descriptive / note)
 * when "نمایش کلید روی برگه" (showInlineKey) is enabled.
 */
export function getInlineAnswerKeyText(q: ExamQuestion): string | null {
  const kind = resolveEffectiveAnswerKind(q);
  if (kind === 'mcq') {
    const note = (q.answer?.answerNote ?? '').trim();
    return note || null;
  }
  if (kind === 'blanks') {
    const blanks = (q.answer?.blankAnswers ?? []).map((b) => b.trim()).filter(Boolean);
    const note = (q.answer?.answerNote ?? '').trim();
    if (blanks.length === 0) return note || null;
    const joined =
      blanks.length === 1
        ? blanks[0]
        : blanks.map((b, i) => `(${toPersianDigits(i + 1)}) ${b}`).join('   |   ');
    return note ? `${joined}\nتوضیح: ${note}` : joined;
  }
  const desc = (q.answer?.answerText ?? '').trim();
  const note = (q.answer?.answerNote ?? '').trim();
  if (!desc && !note) return null;
  if (desc && note) return `${desc}\nتوضیح: ${note}`;
  return desc || note;
}

export function getQuestionSnippet(q: ExamQuestion, maxChars = 70): string {
  const raw = (q.prompt || q.codeBlock || q.afterImagesText || '')
    .replace(/\$\$?[^$]+\$\$?/g, ' [فرمول] ')
    .replace(/\*\*/g, '')
    .replace(/__/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!raw) return '(بدون متن)';
  return raw.length > maxChars ? `${raw.slice(0, maxChars).trim()}…` : raw;
}

export interface AnswerKeyStats {
  total: number;
  answered: number;
  mcqCount: number;
  blanksCount: number;
  descriptiveCount: number;
}

export function computeAnswerKeyStats(questions: ExamQuestion[]): AnswerKeyStats {
  let answered = 0;
  let mcqCount = 0;
  let blanksCount = 0;
  let descriptiveCount = 0;

  for (const q of questions) {
    const kind = resolveEffectiveAnswerKind(q);
    if (kind === 'mcq') mcqCount += 1;
    else if (kind === 'blanks') blanksCount += 1;
    else descriptiveCount += 1;
    if (hasQuestionAnswer(q)) answered += 1;
  }

  return {
    total: questions.length,
    answered,
    mcqCount,
    blanksCount,
    descriptiveCount,
  };
}

export function ensureBlankSlots(q: ExamQuestion): string[] {
  const existing = [...(q.answer?.blankAnswers ?? [])];
  const detected = Math.max(1, detectBlankCount(q));
  const targetLen = Math.max(existing.length, detected);
  while (existing.length < targetLen) {
    existing.push('');
  }
  return existing;
}

export function updateQuestionAnswer(
  q: ExamQuestion,
  patch: Partial<QuestionAnswer>
): ExamQuestion {
  return {
    ...q,
    answer: {
      ...(q.answer ?? {}),
      ...patch,
    },
  };
}

/**
 * Generates a crisp, mobile-readable plain text answer key suitable for Telegram, Shad, Eitaa, WhatsApp, or SMS.
 */
export function buildAnswerKeyPlainText(
  header: ExamHeaderConfig,
  questions: ExamQuestion[],
  config: AnswerKeyConfig
): string {
  const lines: string[] = [];
  const title = config.title.trim() || 'کلید سوالات آزمون';
  lines.push(`📌 ${title}`);
  if (config.includeHeader) {
    const metaParts = [
      header.courseName ? `درس: ${header.courseName}` : '',
      header.examDate ? `تاریخ: ${toPersianDigits(header.examDate)}` : '',
      header.teacherName ? `دبیر: ${header.teacherName}` : '',
    ].filter(Boolean);
    if (metaParts.length > 0) {
      lines.push(metaParts.join(' | '));
    }
  }
  lines.push(`تعداد سوالات: ${toPersianDigits(questions.length)} | جمع بارم: ${computeTotalScore(questions)}`);
  lines.push('────────────────────');

  const indexed = questions.map((q, idx) => ({
    num: idx + 1,
    q,
    kind: resolveEffectiveAnswerKind(q),
  }));

  const formatMcqLine = (num: number, q: ExamQuestion) => {
    const idx = q.answer?.correctOption;
    const hasOpt = typeof idx === 'number' && idx >= 0 && idx <= 3;
    const letter = hasOpt ? getOptionLetter(q.optionStyle, idx) : '—';
    const optText = hasOpt && config.showMcqOptionText && q.options[idx]?.trim() ? ` (${q.options[idx].trim()})` : '';
    const note = q.answer?.answerNote?.trim() ? ` — ${q.answer.answerNote.trim()}` : '';
    const score = config.showScores && q.score ? ` [${toPersianDigits(q.score)}]` : '';
    return `${toPersianDigits(num)}) گزینه «${letter}»${optText}${score}${note}`;
  };

  const formatNonMcqLine = (num: number, q: ExamQuestion, kind: EffectiveAnswerKind) => {
    const score = config.showScores && q.score ? ` (${toPersianDigits(q.score)} نمره)` : '';
    const snippet = config.showQuestionSnippet ? ` — ${getQuestionSnippet(q, 55)}` : '';
    if (kind === 'blanks') {
      const blanks = (q.answer?.blankAnswers ?? []).map((b) => b.trim());
      const nonEmpty = blanks.filter(Boolean);
      if (nonEmpty.length === 0) {
        return `${toPersianDigits(num)})${score}${snippet} [پاسخ جای خالی ثبت نشده]`;
      }
      if (blanks.length === 1) {
        return `${toPersianDigits(num)})${score}${snippet} ${toPersianDigits(blanks[0] || '—')}`;
      }
      const joined = blanks
        .map((val, i) => `(${toPersianDigits(i + 1)}) ${val || '—'}`)
        .join('  |  ');
      const note = q.answer?.answerNote?.trim() ? `\n   توضیح: ${q.answer.answerNote.trim()}` : '';
      return `${toPersianDigits(num)})${score}${snippet}\n   ${joined}${note}`;
    }

    const ansText = (q.answer?.answerText ?? '').trim() || '[پاسخ تشریحی ثبت نشده]';
    return `${toPersianDigits(num)})${score}${snippet}\n   ${ansText}`;
  };

  if (config.groupByType) {
    const mcqs = indexed.filter((item) => item.kind === 'mcq');
    const others = indexed.filter((item) => item.kind !== 'mcq');

    if (mcqs.length > 0) {
      lines.push('');
      lines.push('▸ کلید سوالات تستی:');
      if (!config.showMcqOptionText && config.compactMode) {
        // Ultra-compact grouped key lines (4 per line)
        const chunks: string[] = [];
        for (let i = 0; i < mcqs.length; i += 4) {
          const row = mcqs
            .slice(i, i + 4)
            .map(({ num, q }) => {
              const idx = q.answer?.correctOption;
              const letter =
                typeof idx === 'number' && idx >= 0 && idx <= 3
                  ? getOptionLetter(q.optionStyle, idx)
                  : '—';
              const scorePart = config.showScores && q.score ? `(${toPersianDigits(q.score)})` : '';
              return `${toPersianDigits(num)}:${letter}${scorePart}`;
            })
            .join('   |   ');
          chunks.push(row);
        }
        lines.push(...chunks);
        // Any MCQ notes
        const noted = mcqs.filter((m) => m.q.answer?.answerNote?.trim());
        if (noted.length > 0) {
          lines.push('نکات تستی:');
          noted.forEach(({ num, q }) => {
            lines.push(`• سوال ${toPersianDigits(num)}: ${q.answer?.answerNote?.trim()}`);
          });
        }
      } else {
        mcqs.forEach(({ num, q }) => lines.push(formatMcqLine(num, q)));
      }
    }

    if (others.length > 0) {
      lines.push('');
      lines.push('▸ پاسخ سوالات جای خالی و تشریحی:');
      others.forEach(({ num, q, kind }) => lines.push(formatNonMcqLine(num, q, kind)));
    }
  } else {
    indexed.forEach(({ num, q, kind }) => {
      if (kind === 'mcq') {
        lines.push(formatMcqLine(num, q));
      } else {
        lines.push(formatNonMcqLine(num, q, kind));
      }
    });
  }

  return lines.join('\n').trim();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderMixedHtmlInline(text: string, enFontStack: string): string {
  if (!text) return '';
  if (isPrimarilyEnglish(text)) {
    return `<bdi dir="ltr" style="font-family:${enFontStack};font-size:0.92em;">${escapeHtml(text)}</bdi>`;
  }
  return splitMixedSegments(text)
    .map((seg) =>
      seg.isEnglish
        ? `<bdi dir="ltr" style="font-family:${enFontStack};font-weight:700;font-size:0.92em;padding:0 2px;">${escapeHtml(seg.text)}</bdi>`
        : escapeHtml(toPersianDigits(seg.text))
    )
    .join('');
}

/**
 * Generates a self-contained printable A4 HTML+CSS Answer Key document.
 */
export function generateStandaloneAnswerKeyHtml(
  header: ExamHeaderConfig,
  questions: ExamQuestion[],
  config: AnswerKeyConfig
): string {
  const faFont = resolvePersianFont(header.persianFont);
  const enFont = resolveEnglishFont(header.englishFont);
  const totalScore = computeTotalScore(questions);

  const indexed = questions.map((q, idx) => ({
    num: idx + 1,
    q,
    kind: resolveEffectiveAnswerKind(q),
  }));

  const title = escapeHtml(config.title.trim() || 'کلید سوالات آزمون');

  const headerStyle = config.headerStyle === 'compact' ? 'compact' : 'full';
  const headerHtml = config.includeHeader
    ? headerStyle === 'full'
      ? `<div class="ak-full-header-wrap">
          ${buildHeaderTableHtml(header, '۱', '۱', config.title.trim() || 'کلید سوالات آزمون')}
          <div class="ak-title-banner">
            <span class="ak-title-banner-main">${title}</span>
            <span class="ak-title-banner-meta">${toPersianDigits(questions.length)} سوال · جمع بارم: ${totalScore}</span>
          </div>
        </div>`
      : `<div class="ak-header">
        <div class="ak-header-top">
          <div class="ak-org">
            ${header.provinceOffice ? `<div>${escapeHtml(toPersianDigits(header.provinceOffice))}</div>` : ''}
            ${header.schoolAndShift ? `<div class="ak-school">${escapeHtml(toPersianDigits(header.schoolAndShift))}</div>` : ''}
          </div>
          <div class="ak-title-box">
            <div class="ak-title">${title}</div>
            ${header.examTitleAndYear ? `<div class="ak-subtitle">${escapeHtml(toPersianDigits(header.examTitleAndYear))}</div>` : ''}
          </div>
        </div>
        <div class="ak-meta-grid">
          <div><strong>نام درس:</strong> ${escapeHtml(toPersianDigits(header.courseName || '—'))}</div>
          <div><strong>دبیر:</strong> ${escapeHtml(toPersianDigits(header.teacherName || '—'))}</div>
          <div><strong>تاریخ:</strong> <bdi dir="ltr">${escapeHtml(toPersianDigits(header.examDate || '—'))}</bdi></div>
          <div><strong>تعداد سوال / بارم:</strong> ${toPersianDigits(questions.length)} سوال (${totalScore} نمره)</div>
        </div>
      </div>`
    : `<div class="ak-mini-bar">
        <span class="ak-mini-title">${title}${header.courseName ? ` — ${escapeHtml(toPersianDigits(header.courseName))}` : ''}</span>
        <span class="ak-mini-meta">${toPersianDigits(questions.length)} سوال · جمع بارم: ${totalScore}</span>
      </div>`;

  const renderMcqSection = (items: typeof indexed): string => {
    if (items.length === 0) return '';
    const cols = config.mcqColumns;
    if (config.mcqStyle === 'list') {
      const rows = items
        .map(({ num, q }) => {
          const idx = q.answer?.correctOption;
          const hasOpt = typeof idx === 'number' && idx >= 0 && idx <= 3;
          const letter = hasOpt ? getOptionLetter(q.optionStyle, idx) : '—';
          const optText = hasOpt && q.options[idx]?.trim() ? renderMixedHtmlInline(q.options[idx].trim(), enFont.cssStack) : '';
          const note = q.answer?.answerNote?.trim() ? `<div class="ak-note">توضیح: ${renderMixedHtmlInline(q.answer.answerNote.trim(), enFont.cssStack)}</div>` : '';
          return `<tr>
            <td class="ak-c-num">${toPersianDigits(num)}</td>
            <td class="ak-c-key"><span class="ak-letter-box">${escapeHtml(letter)}</span></td>
            <td class="ak-c-body">${optText || '<span class="ak-muted">—</span>'}${note}</td>
            ${config.showScores ? `<td class="ak-c-score">${escapeHtml(toPersianDigits(q.score || '—'))}</td>` : ''}
          </tr>`;
        })
        .join('');
      return `<div class="ak-section-label">کلید سوالات تستی</div>
        <table class="ak-table">
          <thead><tr>
            <th style="width:42px">ردیف</th>
            <th style="width:54px">گزینه</th>
            <th>متن پاسخ صحیح</th>
            ${config.showScores ? '<th style="width:48px">بارم</th>' : ''}
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>`;
    }

    if (config.mcqStyle === 'bubble') {
      const bubbleCols = Math.min(cols, 3);
      const chunks: (typeof items)[] = [];
      for (let i = 0; i < items.length; i += bubbleCols) {
        chunks.push(items.slice(i, i + bubbleCols));
      }
      const rows = chunks
        .map((chunk) => {
          const tds = chunk
            .map(({ num, q }) => {
              const letters = getOptionLetters(q.optionStyle);
              const idx = q.answer?.correctOption;
              const bubbles = letters
                .map((ltr, bi) => `<span class="ak-bubble${idx === bi ? ' active' : ''}">${escapeHtml(ltr)}</span>`)
                .join('');
              const scoreHtml =
                config.showScores && q.score
                  ? `<span class="ak-cell-score">${escapeHtml(toPersianDigits(q.score))} ن</span>`
                  : '';
              return `<td class="ak-bubble-cell">
                <div class="ak-bubble-inner">
                  <span class="ak-b-num">${toPersianDigits(num)}</span>
                  <span class="ak-b-group">${bubbles}</span>
                  ${scoreHtml}
                </div>
              </td>`;
            })
            .join('');
          const pad = Array.from({ length: bubbleCols - chunk.length })
            .map(() => '<td class="ak-bubble-cell"></td>')
            .join('');
          return `<tr>${tds}${pad}</tr>`;
        })
        .join('');
      return `<div class="ak-section-label">پاسخبرگ کلیدی تستی</div>
        <table class="ak-grid-table"><tbody>${rows}</tbody></table>`;
    }

    // Default compact 'grid'
    const chunks: (typeof items)[] = [];
    for (let i = 0; i < items.length; i += cols) {
      chunks.push(items.slice(i, i + cols));
    }
    const rows = chunks
      .map((chunk) => {
        const tds = chunk
          .map(({ num, q }) => {
            const idx = q.answer?.correctOption;
            const hasOpt = typeof idx === 'number' && idx >= 0 && idx <= 3;
            const letter = hasOpt ? getOptionLetter(q.optionStyle, idx) : '—';
            const optText =
              hasOpt && config.showMcqOptionText && q.options[idx]?.trim()
                ? `<span class="ak-grid-opt">${renderMixedHtmlInline(q.options[idx].trim(), enFont.cssStack)}</span>`
                : '';
            const scoreHtml =
              config.showScores && q.score
                ? `<span class="ak-cell-score">${escapeHtml(toPersianDigits(q.score))} ن</span>`
                : '';
            return `<td class="ak-grid-cell">
              <div class="ak-grid-inner">
                <span class="ak-g-num">${toPersianDigits(num)}</span>
                <span class="ak-g-val">${escapeHtml(letter)}</span>
                ${optText}
                ${scoreHtml}
              </div>
            </td>`;
          })
          .join('');
        const pad = Array.from({ length: cols - chunk.length })
          .map(() => '<td class="ak-grid-cell"></td>')
          .join('');
        return `<tr>${tds}${pad}</tr>`;
      })
      .join('');
    return `<div class="ak-section-label">کلید سوالات تستی</div>
      <table class="ak-grid-table"><tbody>${rows}</tbody></table>`;
  };

  const renderNonMcqRows = (items: typeof indexed): string => {
    if (items.length === 0) return '';
    const rows = items
      .map(({ num, q, kind }) => {
        let bodyHtml = '';
        if (kind === 'mcq') {
          const idx = q.answer?.correctOption;
          const hasOpt = typeof idx === 'number' && idx >= 0 && idx <= 3;
          const letter = hasOpt ? getOptionLetter(q.optionStyle, idx) : '—';
          const optText =
            hasOpt && config.showMcqOptionText && q.options[idx]?.trim()
              ? ` — ${renderMixedHtmlInline(q.options[idx].trim(), enFont.cssStack)}`
              : '';
          bodyHtml = `<span class="ak-letter-box">${escapeHtml(letter)}</span>${optText}`;
        } else if (kind === 'blanks') {
          const blanks = (q.answer?.blankAnswers ?? []).map((b) => b.trim());
          if (blanks.filter(Boolean).length === 0) {
            bodyHtml = '<span class="ak-muted">پاسخ جای خالی ثبت نشده</span>';
          } else if (blanks.length === 1) {
            bodyHtml = `<span class="ak-blank-item">${renderMixedHtmlInline(blanks[0], enFont.cssStack)}</span>`;
          } else {
            bodyHtml = `<div class="ak-blanks-wrap">${blanks
              .map(
                (val, i) =>
                  `<span class="ak-blank-chip"><strong>جای خالی ${toPersianDigits(i + 1)}:</strong> ${
                    val ? renderMixedHtmlInline(val, enFont.cssStack) : '—'
                  }</span>`
              )
              .join('')}</div>`;
          }
        } else {
          const ansText = (q.answer?.answerText ?? '').trim();
          bodyHtml = ansText
            ? ansText
                .split('\n')
                .map((ln) => `<div class="ak-desc-line">${renderMixedHtmlInline(ln, enFont.cssStack)}</div>`)
                .join('')
            : '<span class="ak-muted">پاسخ تشریحی ثبت نشده</span>';
        }

        const snippetHtml = config.showQuestionSnippet
          ? `<div class="ak-snippet">${escapeHtml(getQuestionSnippet(q, 80))}</div>`
          : '';
        const noteHtml = q.answer?.answerNote?.trim()
          ? `<div class="ak-note">نکته: ${renderMixedHtmlInline(q.answer.answerNote.trim(), enFont.cssStack)}</div>`
          : '';

        return `<tr>
          <td class="ak-c-num">${toPersianDigits(num)}</td>
          <td class="ak-c-body">${snippetHtml}${bodyHtml}${noteHtml}</td>
          ${config.showScores ? `<td class="ak-c-score">${escapeHtml(toPersianDigits(q.score || '—'))}</td>` : ''}
        </tr>`;
      })
      .join('');

    return `<table class="ak-table">
      <thead><tr>
        <th style="width:42px">ردیف</th>
        <th>پاسخ صحیح</th>
        ${config.showScores ? '<th style="width:52px">بارم</th>' : ''}
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
  };

  let bodyContent = '';
  if (config.groupByType) {
    const mcqs = indexed.filter((item) => item.kind === 'mcq');
    const others = indexed.filter((item) => item.kind !== 'mcq');
    bodyContent += renderMcqSection(mcqs);
    if (others.length > 0) {
      bodyContent += `<div class="ak-section-label" style="margin-top:10px;">پاسخ سوالات جای خالی و تشریحی</div>`;
      bodyContent += renderNonMcqRows(others);
    }
  } else {
    bodyContent += renderNonMcqRows(indexed);
  }

  const padY = config.compactMode ? '4px' : '7px';
  const fontSize = config.compactMode ? '11pt' : '12pt';

  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${title}</title>
<link rel="icon" type="image/svg+xml" href="${APP_FAVICON_DATA_URI}" />
<style>
  @page { size: A4 portrait; margin: 1.0cm 1.2cm 1.0cm 1.2cm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 16px;
    background: #eef2f7;
    font-family: ${faFont.cssStack};
    color: #000;
    direction: rtl;
  }
  .ak-sheet {
    width: 210mm;
    min-height: 277mm;
    margin: 0 auto;
    background: #fff;
    padding: 10mm;
    font-size: ${fontSize};
    line-height: 1.55;
  }
  .ak-full-header-wrap { margin-bottom: 10px; }
  .ak-full-header-wrap table { width: 100%; border-collapse: collapse; }
  .hdr-table, .hdr-table td { border: 1px solid #000; }
  .hdr-table td { padding: 4px 8px; font-size: 13px; font-weight: bold; }
  .center { text-align: center; }
  .right { text-align: right; }
  .nowrap { white-space: nowrap; }
  .stamp { color: #94a3b8; vertical-align: middle; text-align: center; white-space: pre-line; }
  .grader-cell { padding: 0 !important; }
  .grader-table { width: 100%; border-collapse: collapse; }
  .grader-table td { border: none !important; padding: 5px 10px; width: 25%; font-size: 12px; font-weight: bold; line-height: 1.55; vertical-align: top; }
  .grader-table td.grader-divider { border-left: 1px solid #000 !important; }
  .hs-hdr { border: 1px solid #000; background: #fff; font-size: 13px; font-weight: bold; line-height: 1.45; }
  .hs-top { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px 6px; }
  .hs-seat-col { width: 25%; text-align: center; }
  .hs-seat-box { width: 112px; max-width: 100%; height: 42px; border: 1px solid #000; margin: 4px auto 0; }
  .hs-title-col { width: 50%; text-align: center; line-height: 1.55; padding: 0 4px; }
  .hs-stamp-col { width: 25%; display: flex; justify-content: center; align-items: center; }
  .hs-stamp-box { width: 132px; max-width: 100%; height: 58px; border: 1px solid #000; display: flex; align-items: center; justify-content: center; text-align: center; padding: 4px 8px; white-space: pre-line; }
  .hs-info { padding: 4px 12px 8px; }
  .hs-info-tbl { width: 100%; border-collapse: collapse; }
  .hs-info-tbl td { border: none !important; padding: 2.5px 2px; font-size: 13px; font-weight: bold; vertical-align: top; }
  .hs-grader { border-top: 1px solid #000; display: flex; font-size: 12.5px; }
  .hs-grader-half { width: 50%; padding: 5px 12px; }
  .hs-grader-divider { border-left: 1px solid #000; }
  .hs-grader-row { display: flex; justify-content: space-between; gap: 8px; margin-top: 3px; }
  .hs-grader-row:first-child { margin-top: 0; }
  .hs-grader-row > span { flex: 1; }
  .lg-hdr { border: 1.5px solid #000; background: #fff; color: #000; }
  .lg-top { display: grid; grid-template-columns: 33% 34% 33%; align-items: stretch; padding: 8px 12px 6px; gap: 8px; }
  .lg-col-right { display: flex; flex-direction: column; justify-content: space-between; text-align: right; }
  .lg-brand-row { display: flex; align-items: center; gap: 8px; }
  .lg-logo-img { max-height: 54px; max-width: 68px; object-fit: contain; flex-shrink: 0; }
  .lg-logo-placeholder { width: 46px; height: 46px; border-radius: 50%; border: 1.5px solid #000; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 10px; font-weight: bold; color: #475569; line-height: 1.15; flex-shrink: 0; }
  .lg-brand-texts { min-width: 0; line-height: 1.25; }
  .lg-brand-title { font-size: 15.5px; font-weight: 800; }
  .lg-brand-sub { font-size: 11.5px; font-weight: 700; color: #334155; margin-top: 2px; }
  .lg-field-line { font-size: 12px; font-weight: 700; margin-top: 8px; }
  .lg-col-center { display: flex; flex-direction: column; align-items: center; justify-content: space-between; text-align: center; }
  .lg-basme { font-size: 11.5px; font-weight: 700; }
  .lg-center-mid { margin: 4px 0; }
  .lg-dark-badge { display: inline-block; background: #000; color: #fff; padding: 2px 16px; font-size: 14.5px; font-weight: 800; line-height: 1.35; }
  .lg-sheet-sub { font-size: 15px; font-weight: 800; margin-top: 4px; }
  .lg-pages-line { font-size: 11.5px; font-weight: 700; }
  .lg-col-left { display: flex; flex-direction: column; justify-content: space-between; text-align: right; font-size: 12px; font-weight: 700; padding-right: 12px; }
  .lg-id-box { height: 24px; width: 100%; max-width: 165px; border: 1px solid #000; margin-top: 3px; background: #fff; }
  .lg-student-lines { margin-top: 6px; line-height: 1.45; }
  .lg-strip { width: 100%; border-collapse: collapse; border-top: 1px solid #000; font-size: 12.5px; font-weight: 700; }
  .lg-strip td { padding: 4px 10px; border-left: 1px solid #000; border-bottom: none; border-top: none; border-right: none; }
  .lg-strip td:last-child { border-left: none; }
  .lg-notice { border-top: 1px solid #000; padding: 4px 12px; text-align: center; font-size: 11px; font-weight: 600; }
  .en-inline { font-family: ${enFont.cssStack}; font-size: 12.5px; display: inline-block; padding: 0 2px; }
  .ak-title-banner { display: flex; justify-content: space-between; align-items: center; border: 1px solid #000; border-top: none; background: #f1f5f9; padding: 5px 10px; }
  .ak-title-banner-main { font-size: 13pt; font-weight: 800; }
  .ak-title-banner-meta { font-size: 10pt; font-weight: 700; color: #334155; }
  .ak-header { border: 1.4px solid #000; padding: 8px 12px; margin-bottom: 10px; }
  .ak-header-top { display: flex; justify-content: space-between; align-items: center; gap: 12px; border-bottom: 1px solid #000; padding-bottom: 6px; margin-bottom: 6px; }
  .ak-org { font-size: 10.5pt; line-height: 1.45; }
  .ak-school { font-weight: 700; }
  .ak-title-box { text-align: left; }
  .ak-title { font-size: 14pt; font-weight: 800; }
  .ak-subtitle { font-size: 10pt; color: #333; }
  .ak-meta-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 4px 14px; font-size: 10.5pt; }
  .ak-mini-bar { display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px solid #000; padding-bottom: 5px; margin-bottom: 8px; }
  .ak-mini-title { font-size: 13pt; font-weight: 800; }
  .ak-mini-meta { font-size: 10pt; color: #333; }
  .ak-section-label { font-size: 11.5pt; font-weight: 800; margin: 4px 0 5px; border-bottom: 1px solid #cbd5e1; padding-bottom: 2px; }
  .ak-grid-table, .ak-table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  .ak-grid-cell { border: 1px solid #000; padding: 3px 6px; }
  .ak-grid-inner { display: flex; align-items: center; gap: 6px; }
  .ak-g-num { font-weight: 800; min-width: 22px; text-align: center; border-left: 1px solid #94a3b8; padding-left: 5px; }
  .ak-g-val { font-weight: 800; font-size: 11.5pt; }
  .ak-grid-opt { font-size: 10pt; color: #222; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ak-cell-score { margin-right: auto; font-size: 8.5pt; font-weight: 700; color: #334155; border-right: 1px solid #cbd5e1; padding-right: 5px; white-space: nowrap; }
  .ak-bubble-cell { border: 1px solid #000; padding: 4px 6px; }
  .ak-bubble-inner { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
  .ak-b-num { display: inline-block; font-weight: 800; min-width: 20px; text-align: center; }
  .ak-b-group { display: inline-flex; gap: 4px; align-items: center; margin: 0 auto; }
  .ak-bubble { display: inline-flex; align-items: center; justify-content: center; width: 21px; height: 21px; border-radius: 50%; border: 1px solid #444; font-size: 9.5pt; font-weight: 700; }
  .ak-bubble.active { background: #000; color: #fff; border-color: #000; }
  .ak-table th, .ak-table td { border: 1px solid #000; padding: ${padY} 8px; vertical-align: top; }
  .ak-table thead th { background: #f1f5f9; font-weight: 800; text-align: center; }
  .ak-c-num, .ak-c-score, .ak-c-key { text-align: center; font-weight: 800; white-space: nowrap; }
  .ak-letter-box { display: inline-block; border: 1px solid #000; padding: 0 7px; font-weight: 800; border-radius: 3px; }
  .ak-blanks-wrap { display: flex; flex-wrap: wrap; gap: 5px 12px; }
  .ak-blank-chip { display: inline-block; }
  .ak-snippet { font-size: 9.5pt; color: #475569; margin-bottom: 2px; }
  .ak-note { font-size: 9.5pt; color: #334155; margin-top: 2px; }
  .ak-muted { color: #64748b; font-size: 10pt; }
  .ak-desc-line { margin: 1px 0; }
  @media print {
    body { background: #fff; padding: 0; }
    .ak-sheet { width: auto; min-height: auto; padding: 0; margin: 0; }
  }
</style>
</head>
<body>
  <div class="ak-sheet">
    ${headerHtml}
    ${bodyContent}
  </div>
</body>
</html>`;
}
