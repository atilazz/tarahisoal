import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  Database,
  Download,
  FileJson2,
  Globe,
  HardDrive,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch, apiJson, formatBytesPersian } from '../utils/authClient';
import { formatPersianTitleDigits, toPersianDigits } from '../utils/mixedTextHelpers';
import { ConfirmDialog } from './ConfirmDialog';

interface BackupCounts {
  exams: number;
  questions: number;
  bankItems: number;
}

interface BackupRecord {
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
}

interface ExamPickerItem {
  id: string;
  title: string;
  courseName: string;
  teacherName: string;
  examGrade: string;
  examTerm: string;
  examTrack: string;
  isPublic: boolean;
  questionCount: number;
  updatedAt: string;
}

interface ExamPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

interface BackupOverviewResponse {
  totals: {
    exams: number;
    questions: number;
    bankItems: number;
    backups: number;
    backupsBytes: number;
  };
  exams: ExamPickerItem[];
  examPagination?: ExamPagination;
  backups: BackupRecord[];
}

interface RestoreJobSnapshot {
  id: string;
  backupId: string;
  backupName: string;
  mode: 'merge' | 'replace';
  restoreExams: boolean;
  restoreBank: boolean;
  status: 'running' | 'completed' | 'cancelled' | 'error';
  byteOffset: number;
  totalBytes: number;
  restored: BackupCounts;
  skipped: number;
  error?: string;
  progressPercent: number;
}

function formatFaDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return '—';
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export const AdminBackupPanel: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<BackupOverviewResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Builder controls
  const [backupName, setBackupName] = useState('');
  const [includeBank, setIncludeBank] = useState(true);
  const [examSearch, setExamSearch] = useState('');
  const [visFilter, setVisFilter] = useState<'all' | 'public' | 'private'>('all');
  const [examPage, setExamPage] = useState(1);
  const [examsList, setExamsList] = useState<ExamPickerItem[]>([]);
  const [examPagination, setExamPagination] = useState<ExamPagination>({
    page: 1,
    pageSize: 50,
    total: 0,
    totalPages: 1,
  });
  const [selectedMap, setSelectedMap] = useState<Record<string, number>>({});
  const [backupSearch, setBackupSearch] = useState('');
  const searchMountedRef = useRef(false);

  // Live jobs
  const [activeBuild, setActiveBuild] = useState<BackupRecord | null>(null);
  const [activeRestore, setActiveRestore] = useState<RestoreJobSnapshot | null>(null);
  const [uploadState, setUploadState] = useState<{ filename: string; percent: number } | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const cancelBuildRef = useRef(false);

  // Modals
  const [restoreTarget, setRestoreTarget] = useState<BackupRecord | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [restoreExams, setRestoreExams] = useState(true);
  const [restoreBank, setRestoreBank] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<BackupRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadExamsPage = useCallback(async (pageNum: number, q: string, vis: 'all' | 'public' | 'private') => {
    try {
      const qs = new URLSearchParams({
        page: String(Math.max(1, pageNum)),
        limit: '50',
        q: q.trim(),
        vis,
      });
      const data = await apiJson<{ exams: ExamPickerItem[]; pagination: ExamPagination }>(
        `/api/admin/backups/exams?${qs.toString()}`
      );
      setExamsList(Array.isArray(data.exams) ? data.exams : []);
      if (data.pagination) {
        setExamPagination(data.pagination);
        setExamPage(data.pagination.page);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در بارگذاری لیست آزمون‌ها.');
    }
  }, []);

  const loadOverview = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const qs = new URLSearchParams({
          page: String(Math.max(1, examPage)),
          limit: '50',
          q: examSearch.trim(),
          vis: visFilter,
        });
        const data = await apiJson<BackupOverviewResponse>(`/api/admin/backups/overview?${qs.toString()}`);
        setOverview(data);
        setExamsList(Array.isArray(data.exams) ? data.exams : []);
        if (data.examPagination) {
          setExamPagination(data.examPagination);
          setExamPage(data.examPagination.page);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'خطا در بارگذاری اطلاعات پشتیبان‌گیری.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [examPage, examSearch, visFilter]
  );

  useEffect(() => {
    void loadOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!searchMountedRef.current) {
      searchMountedRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      void loadExamsPage(1, examSearch, visFilter);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [examSearch, visFilter, loadExamsPage]);

  const selectedIdsArray = useMemo(() => Object.keys(selectedMap), [selectedMap]);

  const selectedStats = useMemo(() => {
    let questions = 0;
    for (const id of selectedIdsArray) {
      questions += selectedMap[id] || 0;
    }
    return { exams: selectedIdsArray.length, questions };
  }, [selectedIdsArray, selectedMap]);

  const filteredBackups = useMemo(() => {
    const list = overview?.backups || [];
    const q = backupSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((b) => `${b.name} ${b.id} ${b.createdBy || ''}`.toLowerCase().includes(q));
  }, [overview?.backups, backupSearch]);

  const isBusy = Boolean(activeBuild || activeRestore || uploadState);

  const toggleExam = (ex: ExamPickerItem) => {
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (Object.prototype.hasOwnProperty.call(next, ex.id)) delete next[ex.id];
      else next[ex.id] = ex.questionCount || 0;
      return next;
    });
  };

  const selectCurrentPageExams = () => {
    setSelectedMap((prev) => {
      const next = { ...prev };
      examsList.forEach((ex) => {
        next[ex.id] = ex.questionCount || 0;
      });
      return next;
    });
  };

  const clearSelection = () => setSelectedMap({});

  const runBuildLoop = useCallback(
    async (startBackup: BackupRecord) => {
      cancelBuildRef.current = false;
      setActiveBuild(startBackup);
      let current = startBackup;
      while (current.status === 'building') {
        if (cancelBuildRef.current) {
          try {
            await apiJson(`/api/admin/backups/${encodeURIComponent(current.id)}/cancel`, { method: 'POST' });
          } catch {
            // ignore
          }
          setActiveBuild(null);
          setSuccessMsg('ساخت نسخه پشتیبان متوقف شد.');
          await loadOverview(true);
          return;
        }
        try {
          const step = await apiJson<{ backup: BackupRecord; done: boolean }>(
            `/api/admin/backups/${encodeURIComponent(current.id)}/step`,
            { method: 'POST' }
          );
          current = step.backup;
          setActiveBuild(current);
          if (step.done || current.status !== 'building') break;
          await new Promise((r) => setTimeout(r, 15));
        } catch (err) {
          setErrorMsg(err instanceof Error ? err.message : 'خطا در تکمیل نسخه پشتیبان.');
          setActiveBuild(null);
          await loadOverview(true);
          return;
        }
      }
      setActiveBuild(null);
      if (current.status === 'completed') {
        setSuccessMsg(
          `نسخه پشتیبان «${current.name}» با موفقیت آماده شد و روی سرور ذخیره گردید (${formatBytesPersian(current.sizeBytes)}).`
        );
        setBackupName('');
      }
      await loadOverview(true);
    },
    [loadOverview]
  );

  const handleStartBackup = async (selectAll: boolean) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!selectAll && selectedIdsArray.length === 0 && !includeBank) {
      setErrorMsg('حداقل یک آزمون یا گزینه بانک سوالات را انتخاب کنید.');
      return;
    }
    try {
      const payload = {
        name: backupName.trim() || undefined,
        selectAll,
        examIds: selectAll ? [] : selectedIdsArray,
        includeBank: selectAll ? true : includeBank,
      };
      const res = await apiJson<{ backup: BackupRecord }>('/api/admin/backups/start', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await runBuildLoop(res.backup);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در شروع پشتیبان‌گیری.');
    }
  };

  const handleCancelBuild = () => {
    cancelBuildRef.current = true;
  };

  const handleDownload = async (b: BackupRecord) => {
    setErrorMsg(null);
    setDownloadingId(b.id);
    try {
      const res = await apiFetch(`/api/admin/backups/${encodeURIComponent(b.id)}/download`);
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(d?.error || 'خطا در دانلود فایل پشتیبان.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${b.id}.jsonl`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در دانلود نسخه پشتیبان.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setErrorMsg(null);
    try {
      await apiJson(`/api/admin/backups/${encodeURIComponent(deleteTarget.id)}`, { method: 'DELETE' });
      setSuccessMsg(`نسخه پشتیبان «${deleteTarget.name}» حذف شد.`);
      setDeleteTarget(null);
      await loadOverview(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در حذف نسخه پشتیبان.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const openRestoreModal = (b: BackupRecord) => {
    setRestoreTarget(b);
    setRestoreMode('merge');
    setRestoreExams(b.counts.exams > 0 || b.counts.questions > 0 || b.engine === 'upload');
    setRestoreBank(b.counts.bankItems > 0);
  };

  const handleStartRestore = async () => {
    if (!restoreTarget) return;
    if (!restoreExams && !restoreBank) {
      setErrorMsg('حداقل یک بخش برای بازیابی انتخاب کنید.');
      return;
    }
    const target = restoreTarget;
    setRestoreTarget(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const start = await apiJson<{ job: RestoreJobSnapshot }>(
        `/api/admin/backups/${encodeURIComponent(target.id)}/restore/start`,
        {
          method: 'POST',
          body: JSON.stringify({ mode: restoreMode, restoreExams, restoreBank }),
        }
      );
      let job = start.job;
      setActiveRestore(job);
      while (job.status === 'running') {
        const step = await apiJson<{ job: RestoreJobSnapshot; done: boolean }>(
          `/api/admin/backups/${encodeURIComponent(target.id)}/restore/step`,
          {
            method: 'POST',
            body: JSON.stringify({ jobId: job.id }),
          }
        );
        job = step.job;
        setActiveRestore(job);
        if (step.done || job.status !== 'running') break;
        await new Promise((r) => setTimeout(r, 15));
      }
      setActiveRestore(null);
      if (job.status === 'completed') {
        setSuccessMsg(
          `بازیابی «${target.name}» با موفقیت انجام شد: ${toPersianDigits(String(job.restored.exams))} آزمون، ${toPersianDigits(String(job.restored.questions))} سوال و ${toPersianDigits(String(job.restored.bankItems))} مورد بانک سوال.`
        );
        await loadOverview(true);
      } else if (job.error) {
        setErrorMsg(job.error);
      }
    } catch (err) {
      setActiveRestore(null);
      setErrorMsg(err instanceof Error ? err.message : 'خطا در بازیابی نسخه پشتیبان.');
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      setUploadState({ filename: file.name, percent: 0 });
      const { uploadId } = await apiJson<{ uploadId: string }>('/api/admin/backups/upload/start', {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          name: backupName.trim() || undefined,
        }),
      });

      const chunkSize = 2 * 1024 * 1024;
      let offset = 0;
      while (offset < file.size) {
        const slice = file.slice(offset, offset + chunkSize);
        const buf = await slice.arrayBuffer();
        const chunkBase64 = arrayBufferToBase64(buf);
        await apiJson('/api/admin/backups/upload/chunk', {
          method: 'POST',
          body: JSON.stringify({ uploadId, chunkBase64 }),
        });
        offset += slice.size;
        setUploadState({
          filename: file.name,
          percent: Math.min(99, Math.round((offset / Math.max(1, file.size)) * 100)),
        });
      }

      const fin = await apiJson<{ backup: BackupRecord }>('/api/admin/backups/upload/finish', {
        method: 'POST',
        body: JSON.stringify({ uploadId }),
      });
      setUploadState(null);
      setBackupName('');
      setSuccessMsg(
        `فایل «${fin.backup.name}» با موفقیت آپلود شد (${toPersianDigits(String(fin.backup.counts.exams))} آزمون، ${toPersianDigits(String(fin.backup.counts.questions))} سوال و ${toPersianDigits(String(fin.backup.counts.bankItems))} مورد بانک سوال).`
      );
      await loadOverview(true);
    } catch (err) {
      setUploadState(null);
      setErrorMsg(err instanceof Error ? err.message : 'خطا در آپلود فایل پشتیبان.');
    }
  };

  if (loading && !overview) {
    return (
      <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-10 flex items-center justify-center gap-2 text-sm text-[var(--ui-text-muted)]">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>در حال بارگذاری مرکز پشتیبان‌گیری...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".jsonl,.ndjson,.json,.gz"
        className="hidden"
        onChange={handleUploadFile}
      />

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-800 text-xs font-medium">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-medium">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button type="button" onClick={() => setSuccessMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-[var(--ui-text-muted)]">کل آزمون‌های سامانه</p>
            <p className="text-xl font-black text-[var(--ui-text)] mt-0.5">
              {toPersianDigits(String(overview?.totals.exams ?? 0))}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[var(--ui-primary-soft)] text-[var(--ui-primary)] flex items-center justify-center">
            <Database className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-[var(--ui-text-muted)]">مجموع سوالات آزمون‌ها</p>
            <p className="text-xl font-black text-[var(--ui-text)] mt-0.5">
              {toPersianDigits(String(overview?.totals.questions ?? 0))}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-700 flex items-center justify-center">
            <FileJson2 className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-[var(--ui-text-muted)]">آیتم‌های بانک سوال</p>
            <p className="text-xl font-black text-[var(--ui-text)] mt-0.5">
              {toPersianDigits(String(overview?.totals.bankItems ?? 0))}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-700 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-[var(--ui-text-muted)]">بکاپ‌های روی سرور</p>
            <p className="text-xl font-black text-[var(--ui-text)] mt-0.5">
              {toPersianDigits(String(overview?.totals.backups ?? 0))}
              <span className="text-[11px] font-semibold text-[var(--ui-text-muted)] mr-1.5">
                ({formatBytesPersian(overview?.totals.backupsBytes ?? 0)})
              </span>
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-700 flex items-center justify-center">
            <HardDrive className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Live Progress Card */}
      {(activeBuild || activeRestore || uploadState) && (
        <div className="bg-[var(--ui-surface)] border border-[var(--ui-primary)] rounded-2xl p-4 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Loader2 className="w-4 h-4 text-[var(--ui-primary)] animate-spin shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[var(--ui-text)] truncate">
                  {activeBuild && `در حال ساخت نسخه پشتیبان «${activeBuild.name}»`}
                  {activeRestore && `در حال بازیابی نسخه «${activeRestore.backupName}»`}
                  {uploadState && `در حال آپلود فایل «${uploadState.filename}»`}
                </p>
                <p className="text-[11px] text-[var(--ui-text-muted)] mt-0.5">
                  {activeBuild &&
                    `${toPersianDigits(String(activeBuild.processed.exams))}/${toPersianDigits(String(activeBuild.counts.exams))} آزمون · ${toPersianDigits(String(activeBuild.processed.questions))}/${toPersianDigits(String(activeBuild.counts.questions))} سوال · ${toPersianDigits(String(activeBuild.processed.bankItems))}/${toPersianDigits(String(activeBuild.counts.bankItems))} بانک · ${formatBytesPersian(activeBuild.sizeBytes)}`}
                  {activeRestore &&
                    `بازیابی‌شده: ${toPersianDigits(String(activeRestore.restored.exams))} آزمون · ${toPersianDigits(String(activeRestore.restored.questions))} سوال · ${toPersianDigits(String(activeRestore.restored.bankItems))} بانک`}
                  {uploadState && 'آپلود تکه‌تکه بدون مسدود شدن صفحه...'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-black text-[var(--ui-primary)]">
                {toPersianDigits(
                  String(activeBuild?.progressPercent ?? activeRestore?.progressPercent ?? uploadState?.percent ?? 0)
                )}
                ٪
              </span>
              {activeBuild && (
                <button
                  type="button"
                  onClick={handleCancelBuild}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-rose-300 text-rose-700 hover:bg-rose-50 cursor-pointer"
                >
                  <Square className="w-3 h-3" />
                  <span>توقف</span>
                </button>
              )}
            </div>
          </div>
          <div className="h-2 w-full rounded-full bg-[var(--ui-surface-muted)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--ui-primary)] transition-all duration-200"
              style={{
                width: `${Math.max(
                  3,
                  activeBuild?.progressPercent ?? activeRestore?.progressPercent ?? uploadState?.percent ?? 0
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Hero Quick Backup Card */}
      <div className="bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-end gap-3 justify-between">
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-black text-[var(--ui-text)] flex items-center gap-2">
              <Archive className="w-4 h-4 text-[var(--ui-primary)]" />
              <span>پشتیبان‌گیری سریع و بدون هنگی (ذخیره روی هاست)</span>
            </h3>
            <p className="text-[11px] text-[var(--ui-text-muted)] mt-1">
              فرایند پشتیبان‌گیری به‌صورت تکه‌تکه و در پس‌زمینه انجام می‌شود تا حتی با تصاویر حجیم هم سامانه متوقف نشود.
              نسخه‌های آماده روی هاست می‌مانند تا هر زمان دانلود، بازیابی یا حذف کنید.
            </p>
            <div className="mt-3 max-w-md">
              <label className="block text-[11px] font-bold text-[var(--ui-text-muted)] mb-1">
                نام دلخواه نسخه پشتیبان (اختیاری)
              </label>
              <input
                type="text"
                value={backupName}
                onChange={(e) => setBackupName(e.target.value)}
                disabled={isBusy}
                placeholder="مثلاً: پشتیبان کامل خرداد ۱۴۰۵"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] focus:outline-none focus:border-[var(--ui-primary)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleStartBackup(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-extrabold rounded-xl bg-[var(--ui-primary)] text-white hover:opacity-95 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Archive className="w-4 h-4" />
              <span>پشتیبان کامل از همه</span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)] cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              <span>آپلود فایل پشتیبان</span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void loadOverview(false)}
              title="به‌روزرسانی لیست"
              className="p-2.5 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Selective Exam Picker */}
        <section className="xl:col-span-6 bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-[var(--ui-border)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold text-[var(--ui-text)]">پشتیبان‌گیری انتخابی</h4>
                <p className="text-[11px] text-[var(--ui-text-muted)] mt-0.5">
                  آزمون‌های مورد نظر خود را جستجو و انتخاب کنید.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface-muted)] text-[11px] font-bold text-[var(--ui-text)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeBank}
                  onChange={(e) => setIncludeBank(e.target.checked)}
                  className="accent-[var(--ui-primary)] w-3.5 h-3.5"
                />
                <span>شامل بانک سوالات ({toPersianDigits(String(overview?.totals.bankItems ?? 0))})</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-[var(--ui-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={examSearch}
                  onChange={(e) => setExamSearch(e.target.value)}
                  placeholder="جستجو در نام آزمون، درس، معلم، پایه..."
                  className="w-full pr-8 pl-3 py-2 text-xs rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] focus:outline-none focus:border-[var(--ui-primary)]"
                />
              </div>
              <div className="inline-flex rounded-xl border border-[var(--ui-border-strong)] p-0.5 bg-[var(--ui-surface-muted)]">
                {(['all', 'public', 'private'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setVisFilter(mode)}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-lg cursor-pointer ${
                      visFilter === mode
                        ? 'bg-[var(--ui-surface)] text-[var(--ui-primary)] shadow-xs'
                        : 'text-[var(--ui-text-muted)]'
                    }`}
                  >
                    {mode === 'all' ? 'همه' : mode === 'public' ? 'عمومی' : 'خصوصی'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={selectCurrentPageExams}
                  className="font-bold text-[var(--ui-primary)] hover:underline cursor-pointer"
                >
                  انتخاب موارد این صفحه ({toPersianDigits(String(examsList.length))})
                </button>
                {selectedIdsArray.length > 0 && (
                  <>
                    <span className="text-[var(--ui-text-muted)]">·</span>
                    <button
                      type="button"
                      onClick={clearSelection}
                      className="font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      پاک کردن انتخاب
                    </button>
                  </>
                )}
              </div>
              <span className="font-bold text-[var(--ui-text-muted)]">
                انتخاب‌شده: {toPersianDigits(String(selectedStats.exams))} آزمون (
                {toPersianDigits(String(selectedStats.questions))} سوال)
              </span>
            </div>
          </div>

          <div className="max-h-[400px] overflow-y-auto divide-y divide-[var(--ui-border)]">
            {examsList.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--ui-text-muted)]">
                آزمونی با این جستجو پیدا نشد.
              </div>
            ) : (
              examsList.map((ex) => {
                const checked = Object.prototype.hasOwnProperty.call(selectedMap, ex.id);
                return (
                  <label
                    key={ex.id}
                    className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors ${
                      checked ? 'bg-[var(--ui-primary-soft)]/50' : 'hover:bg-[var(--ui-surface-muted)]/60'
                    }`}
                  >
                    <span
                      className={`mt-1 w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        checked
                          ? 'bg-[var(--ui-primary)] border-[var(--ui-primary)] text-white'
                          : 'border-[var(--ui-border-strong)] bg-[var(--ui-surface)]'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleExam(ex)}
                      className="hidden"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-extrabold text-[var(--ui-text)] leading-5 flex-1 min-w-0">
                          {formatPersianTitleDigits(ex.title)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                            ex.isPublic ? 'bg-emerald-500/10 text-emerald-700' : 'bg-slate-500/10 text-slate-600'
                          }`}
                        >
                          {ex.isPublic ? <Globe className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
                          {ex.isPublic ? 'عمومی' : 'خصوصی'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--ui-text-muted)] mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                        {ex.courseName && <span>درس: {ex.courseName}</span>}
                        {ex.teacherName && <span>دبیر: {ex.teacherName}</span>}
                        {ex.examGrade && <span>پایه: {ex.examGrade}</span>}
                        {ex.examTerm && <span>نوبت: {ex.examTerm}</span>}
                      </div>
                    </div>
                    <span className="shrink-0 mt-0.5 text-[11px] font-bold px-2 py-0.5 rounded-lg bg-[var(--ui-surface-muted)] text-[var(--ui-text)]">
                      {toPersianDigits(String(ex.questionCount))} سوال
                    </span>
                  </label>
                );
              })
            )}
          </div>

          <div className="px-3.5 py-2 border-t border-[var(--ui-border)] bg-[var(--ui-surface)] flex items-center justify-between gap-2 text-[11px]">
            <button
              type="button"
              disabled={examPagination.page <= 1}
              onClick={() => void loadExamsPage(examPagination.page - 1, examSearch, visFilter)}
              className="px-2.5 py-1 rounded-lg border border-[var(--ui-border-strong)] font-bold text-[var(--ui-text)] disabled:opacity-40 cursor-pointer"
            >
              قبلی
            </button>
            <span className="font-bold text-[var(--ui-text-muted)]">
              صفحه {toPersianDigits(String(examPagination.page))} از{' '}
              {toPersianDigits(String(examPagination.totalPages))} ({toPersianDigits(String(examPagination.total))} آزمون)
            </span>
            <button
              type="button"
              disabled={examPagination.page >= examPagination.totalPages}
              onClick={() => void loadExamsPage(examPagination.page + 1, examSearch, visFilter)}
              className="px-2.5 py-1 rounded-lg border border-[var(--ui-border-strong)] font-bold text-[var(--ui-text)] disabled:opacity-40 cursor-pointer"
            >
              بعدی
            </button>
          </div>

          <div className="p-3.5 border-t border-[var(--ui-border)] bg-[var(--ui-surface-muted)]/50 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--ui-text-muted)]">
              {selectedStats.exams > 0 || includeBank
                ? `آماده پشتیبان‌گیری از ${toPersianDigits(String(selectedStats.exams))} آزمون${includeBank ? ' + بانک سوالات' : ''}`
                : 'موردی انتخاب نشده است.'}
            </span>
            <button
              type="button"
              disabled={isBusy || (selectedStats.exams === 0 && !includeBank)}
              onClick={() => void handleStartBackup(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-xl bg-[var(--ui-primary)] text-white hover:opacity-95 cursor-pointer disabled:opacity-50"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>ساخت پشتیبان از موارد انتخاب‌شده</span>
            </button>
          </div>
        </section>

        {/* Saved Backups List */}
        <section className="xl:col-span-6 bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-[var(--ui-border)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold text-[var(--ui-text)]">نسخه‌های پشتیبان ذخیره‌شده</h4>
                <p className="text-[11px] text-[var(--ui-text-muted)] mt-0.5">
                  دانلود مستقیم، بازیابی درون سامانه یا حذف دائمی از هاست.
                </p>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[var(--ui-surface-muted)] text-[var(--ui-text)]">
                {toPersianDigits(String(overview?.backups.length ?? 0))} نسخه
              </span>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--ui-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={backupSearch}
                onChange={(e) => setBackupSearch(e.target.value)}
                placeholder="جستجو در نام نسخه‌های پشتیبان..."
                className="w-full pr-8 pl-3 py-2 text-xs rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] focus:outline-none focus:border-[var(--ui-primary)]"
              />
            </div>
          </div>

          <div className="max-h-[465px] overflow-y-auto divide-y divide-[var(--ui-border)]">
            {filteredBackups.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Archive className="w-8 h-8 text-[var(--ui-text-muted)] mx-auto opacity-50" />
                <p className="text-xs font-bold text-[var(--ui-text-muted)]">
                  هنوز نسخه پشتیبانی روی سرور ذخیره نشده است.
                </p>
                <p className="text-[11px] text-[var(--ui-text-muted)]">
                  از دکمه «پشتیبان کامل از همه» یا انتخاب دستی آزمون‌ها شروع کنید.
                </p>
              </div>
            ) : (
              filteredBackups.map((b) => {
                const isReady = b.status === 'completed';
                return (
                  <div key={b.id} className="p-4 space-y-2.5 hover:bg-[var(--ui-surface-muted)]/40 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-extrabold text-[var(--ui-text)]">{b.name}</span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              b.status === 'completed'
                                ? 'bg-emerald-500/10 text-emerald-700'
                                : b.status === 'building'
                                ? 'bg-sky-500/10 text-sky-700'
                                : b.status === 'cancelled'
                                ? 'bg-amber-500/10 text-amber-700'
                                : 'bg-rose-500/10 text-rose-700'
                            }`}
                          >
                            {b.status === 'completed'
                              ? 'آماده'
                              : b.status === 'building'
                              ? 'در حال ساخت'
                              : b.status === 'cancelled'
                              ? 'متوقف‌شده'
                              : 'خطا'}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)]">
                            {b.engine === 'php' ? 'PHP' : b.engine === 'upload' ? 'آپلودی' : 'سرور'}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--ui-text-muted)] mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5">
                          <span>{formatFaDateTime(b.createdAt)}</span>
                          <span>·</span>
                          <span>{formatBytesPersian(b.sizeBytes)}</span>
                          <span>·</span>
                          <span>{toPersianDigits(String(b.counts.exams))} آزمون</span>
                          <span>{toPersianDigits(String(b.counts.questions))} سوال</span>
                          <span>{toPersianDigits(String(b.counts.bankItems))} بانک</span>
                        </div>
                        {b.error && <p className="text-[11px] text-rose-600 mt-1">{b.error}</p>}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isReady && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openRestoreModal(b)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded-lg bg-[var(--ui-primary-soft)] text-[var(--ui-primary)] hover:opacity-90 cursor-pointer disabled:opacity-50"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>بازیابی (ایمپورت)</span>
                          </button>
                          <button
                            type="button"
                            disabled={downloadingId === b.id}
                            onClick={() => void handleDownload(b)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)] cursor-pointer disabled:opacity-50"
                          >
                            {downloadingId === b.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                            <span>دانلود</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDeleteTarget(b)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer disabled:opacity-50 mr-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Restore Modal */}
      {restoreTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setRestoreTarget(null)}
        >
          <div
            className="w-full max-w-lg bg-[var(--ui-surface)] border border-[var(--ui-border)] rounded-2xl shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[var(--ui-border)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-[var(--ui-primary)]" />
                <h3 className="text-sm font-black text-[var(--ui-text)]">بازیابی نسخه پشتیبان</h3>
              </div>
              <button type="button" onClick={() => setRestoreTarget(null)} className="cursor-pointer text-[var(--ui-text-muted)]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="p-3 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] text-xs">
                <p className="font-extrabold text-[var(--ui-text)]">{restoreTarget.name}</p>
                <p className="text-[11px] text-[var(--ui-text-muted)] mt-1">
                  {toPersianDigits(String(restoreTarget.counts.exams))} آزمون ·{' '}
                  {toPersianDigits(String(restoreTarget.counts.questions))} سوال ·{' '}
                  {toPersianDigits(String(restoreTarget.counts.bankItems))} آیتم بانک سوال ·{' '}
                  {formatBytesPersian(restoreTarget.sizeBytes)}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-[var(--ui-text)]">روش بازیابی</p>
                <label
                  className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer ${
                    restoreMode === 'merge'
                      ? 'border-[var(--ui-primary)] bg-[var(--ui-primary-soft)]/50'
                      : 'border-[var(--ui-border-strong)]'
                  }`}
                >
                  <input
                    type="radio"
                    name="restoreMode"
                    checked={restoreMode === 'merge'}
                    onChange={() => setRestoreMode('merge')}
                    className="mt-0.5 accent-[var(--ui-primary)]"
                  />
                  <div>
                    <p className="text-xs font-extrabold text-[var(--ui-text)]">افزودن به داده‌های فعلی (پیشنهادی و امن)</p>
                    <p className="text-[11px] text-[var(--ui-text-muted)] mt-0.5">
                      هیچ آزمون یا سوالی حذف نمی‌شود؛ محتوای این فایل به سامانه اضافه می‌گردد.
                    </p>
                  </div>
                </label>
                <label
                  className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer ${
                    restoreMode === 'replace'
                      ? 'border-rose-400 bg-rose-50'
                      : 'border-[var(--ui-border-strong)]'
                  }`}
                >
                  <input
                    type="radio"
                    name="restoreMode"
                    checked={restoreMode === 'replace'}
                    onChange={() => setRestoreMode('replace')}
                    className="mt-0.5 accent-rose-600"
                  />
                  <div>
                    <p className="text-xs font-extrabold text-rose-700">جایگزینی کامل بخش‌های انتخاب‌شده</p>
                    <p className="text-[11px] text-rose-700/80 mt-0.5">
                      هشدار: داده‌های فعلی بخش‌های انتخاب‌شده قبل از بازیابی پاک می‌شوند.
                    </p>
                  </div>
                </label>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-[var(--ui-text)]">بخش‌های مورد نظر برای بازیابی</p>
                <div className="flex flex-wrap gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ui-text)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={restoreExams}
                      onChange={(e) => setRestoreExams(e.target.checked)}
                      className="accent-[var(--ui-primary)] w-4 h-4"
                    />
                    <span>آزمون‌ها و سوالات آن‌ها</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ui-text)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={restoreBank}
                      onChange={(e) => setRestoreBank(e.target.checked)}
                      className="accent-[var(--ui-primary)] w-4 h-4"
                    />
                    <span>بانک سوالات</span>
                  </label>
                </div>
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-[var(--ui-border)] bg-[var(--ui-surface-muted)]/50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestoreTarget(null)}
                className="px-3.5 py-2 text-xs font-bold rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                disabled={!restoreExams && !restoreBank}
                onClick={() => void handleStartRestore()}
                className={`px-4 py-2 text-xs font-extrabold rounded-xl text-white cursor-pointer disabled:opacity-50 ${
                  restoreMode === 'replace' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[var(--ui-primary)] hover:opacity-95'
                }`}
              >
                {restoreMode === 'replace' ? 'تأیید و جایگزینی کامل' : 'شروع بازیابی امن'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`حذف نسخه پشتیبان «${deleteTarget?.name || ''}»؟`}
        description="فایل این نسخه پشتیبان به‌صورت دائمی از هاست حذف خواهد شد و قابل بازگشت نیست."
        confirmLabel="حذف نسخه پشتیبان"
        busy={deleteBusy}
        onCancel={() => {
          if (!deleteBusy) setDeleteTarget(null);
        }}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
};
