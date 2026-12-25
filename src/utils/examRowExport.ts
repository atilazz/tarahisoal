import React from 'react';
import { createRoot } from 'react-dom/client';
import type { ExamHeaderConfig, ExamQuestion } from '../types/examBuilder';
import { apiJson } from './authClient';
import { downloadStandardExamDocx } from './docxExportStandard';
import { exportStandardSheetsToPdf } from './pdfExportStandard';
import { StandardExamSheet } from '../components/StandardExamSheet';

interface LoadedExamPayload {
  id: string;
  title: string;
  header: ExamHeaderConfig;
  questions: ExamQuestion[];
}

function sanitizeFilename(rawTitle: string, ext: string): string {
  const clean = (rawTitle || 'exam')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .trim()
    .slice(0, 65);
  return `${clean || 'exam'}.${ext}`;
}

export async function exportExamRowToDocx(examId: string, fallbackTitle?: string): Promise<void> {
  const data = await apiJson<LoadedExamPayload>(`/api/exams/${encodeURIComponent(examId)}`);
  const header: ExamHeaderConfig = {
    ...data.header,
    courseName: data.header?.courseName || fallbackTitle || data.title || '',
  };
  await downloadStandardExamDocx(header, data.questions || [], false);
}

export async function exportExamRowToPdf(examId: string, fallbackTitle?: string): Promise<void> {
  const data = await apiJson<LoadedExamPayload>(`/api/exams/${encodeURIComponent(examId)}`);
  const host = document.createElement('div');
  host.setAttribute('dir', 'rtl');
  host.style.cssText =
    'position:fixed;left:-10000px;top:0;width:210mm;background:#ffffff;pointer-events:none;z-index:-1;opacity:1;';
  document.body.appendChild(host);

  const root = createRoot(host);
  try {
    root.render(
      React.createElement(StandardExamSheet, {
        header: data.header,
        questions: data.questions || [],
        showInlineKey: false,
      })
    );

    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await new Promise((resolve) => setTimeout(resolve, 180));

    const imgs = Array.from(host.querySelectorAll('img'));
    if (imgs.length > 0) {
      await Promise.all(
        imgs.map(
          (img) =>
            new Promise<void>((resolve) => {
              if (img.complete) return resolve();
              const t = setTimeout(resolve, 4000);
              img.addEventListener(
                'load',
                () => {
                  clearTimeout(t);
                  resolve();
                },
                { once: true }
              );
              img.addEventListener(
                'error',
                () => {
                  clearTimeout(t);
                  resolve();
                },
                { once: true }
              );
            })
        )
      );
    }

    const fileName = sanitizeFilename(data.title || fallbackTitle || data.header?.courseName || 'exam', 'pdf');
    await exportStandardSheetsToPdf({
      container: host,
      fileName,
    });
  } finally {
    try {
      root.unmount();
    } catch {
      // ignore
    }
    if (host.parentNode) {
      host.parentNode.removeChild(host);
    }
  }
}
