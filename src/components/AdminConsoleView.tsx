import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  AdminOverviewPayload,
  AdminUserSummary,
  ExamListSummary,
  UserPlan,
  UserRole,
} from '../types/auth';
import { UserAvatar } from '../data/avatars';
import { apiJson, formatBytesPersian, formatJalaliDateShort } from '../utils/authClient';
import { formatPersianTitleDigits, toPersianDigits } from '../utils/mixedTextHelpers';
import { downloadPhpLocalPackageZip } from '../utils/rawCodePackage';
import { downloadAndroidKotlinProjectZip } from '../utils/androidProjectPackage';
import { ChangelogModal } from './ChangelogModal';
import { PaginationBar, usePagination } from './PaginationBar';
import { StyledSelect } from './StyledSelect';
import { ConfirmDialog } from './ConfirmDialog';
import {
  LandingSettingsAdminEditor,
  type LandingEditorMode,
} from './LandingSettingsAdminEditor';
import type { LandingSiteSettings } from '../types/landingSettings';
import {
  Archive,
  CheckCircle2,
  Database,
  Eye,
  FolderArchive,
  FolderOpen,
  Globe,
  HardDrive,
  History,
  Loader2,
  Lock,
  Palette,
  PenTool,
  Plus,
  Search,
  Smartphone,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { ActionIconBtn, DocxIcon, PdfIcon } from './ActionIconBtn';
import { exportExamRowToDocx, exportExamRowToPdf } from '../utils/examRowExport';

import { AdminBackupPanel } from './AdminBackupPanel';
import { AdminMobileAppPanel } from './AdminMobileAppPanel';

export type AdminTab = 'users' | 'all-exams' | 'public-banks' | 'landing' | 'backups' | 'mobile-app';

interface AdminConsoleViewProps {
  onOpenExamInBuilder: (examId: string) => void;
  initialTab?: AdminTab;
  onLandingSettingsSaved?: (settings: LandingSiteSettings) => void;
  onPreviewLanding?: () => void;
  onInlineEditLanding?: () => void;
}

type SortMode = 'most_used' | 'most_questions' | 'newest';
type PlanFilter = '' | 'free' | 'pro' | 'vip' | 'super_admin';
type VisFilter = '' | 'public' | 'private';

interface InspectedUserContent {
  user: AdminUserSummary;
  exams: ExamListSummary[];
  bankItems: Array<{
    id: string;
    category: string;
    prompt: string;
    score: string;
    usage_count?: number;
    created_at: string;
  }>;
}

function getTeacherPlanBadge(role?: UserRole, plan?: UserPlan): { label: string; className: string } {
  if (role === 'super_admin') {
    return {
      label: 'مدیر کل',
      className: 'bg-sky-50 text-sky-800 border-sky-200',
    };
  }
  if (plan === 'vip') {
    return {
      label: 'پلن ویژه',
      className: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  if (plan === 'pro') {
    return {
      label: 'پلن حرفه‌ای',
      className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  }
  return {
    label: 'معلم عادی (رایگان)',
    className: 'bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)] border-[var(--ui-border)]',
  };
}

let adminOverviewCache: AdminOverviewPayload | null = null;

interface AdminConfirmAction {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

export const AdminConsoleView: React.FC<AdminConsoleViewProps> = ({
  onOpenExamInBuilder,
  initialTab,
  onLandingSettingsSaved,
  onPreviewLanding,
  onInlineEditLanding,
}) => {
  const [tab, setTab] = useState<AdminTab>(initialTab || 'users');
  const [landingMode, setLandingMode] = useState<LandingEditorMode>('themes');
  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);
  const [data, setData] = useState<AdminOverviewPayload | null>(() => adminOverviewCache);
  const [loading, setLoading] = useState(() => !adminOverviewCache);
  const [search, setSearch] = useState('');
  const [filterOwnerId, setFilterOwnerId] = useState('');
  const [filterPlan, setFilterPlan] = useState<PlanFilter>('');
  const [filterVis, setFilterVis] = useState<VisFilter>('');
  const [sortBy, setSortBy] = useState<SortMode>('most_used');
  const [downloadingPhp, setDownloadingPhp] = useState(false);
  const [downloadingAndroid, setDownloadingAndroid] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [exportingRowKey, setExportingRowKey] = useState<string | null>(null);

  // Inspected user drill-down
  const [inspectedUser, setInspectedUser] = useState<InspectedUserContent | null>(null);
  const [loadingInspect, setLoadingInspect] = useState(false);

  // Create new public bank form
  const [pubTitle, setPubTitle] = useState('');
  const [pubCourse, setPubCourse] = useState('');
  const [creatingPub, setCreatingPub] = useState(false);

  // Custom confirm dialog state
  const [confirmAction, setConfirmAction] = useState<AdminConfirmAction | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 3200);
  };

  const loadOverview = useCallback(async () => {
    if (!adminOverviewCache) setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiJson<AdminOverviewPayload>('/api/admin/overview');
      adminOverviewCache = res;
      setData(res);
      return res;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در بارگذاری اطلاعات مدیریت کل.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleInspectUser = async (u: AdminUserSummary) => {
    setLoadingInspect(true);
    setErrorMsg(null);
    try {
      const res = await apiJson<{
        exams: ExamListSummary[];
        bankItems: Array<{
          id: string;
          category: string;
          prompt: string;
          score: string;
          usage_count?: number;
          created_at: string;
        }>;
      }>(`/api/admin/users/${encodeURIComponent(u.id)}/content`);
      setInspectedUser({ user: u, exams: res.exams || [], bankItems: res.bankItems || [] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در مشاهده سوالات کاربر.');
    } finally {
      setLoadingInspect(false);
    }
  };

  const handleToggleUserPlan = async (u: AdminUserSummary, nextPlan: 'free' | 'pro' | 'vip') => {
    setBusyId(u.id);
    setErrorMsg(null);
    try {
      await apiJson(`/api/admin/users/${encodeURIComponent(u.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ plan: nextPlan }),
      });
      const planLabel = nextPlan === 'vip' ? 'ویژه' : nextPlan === 'pro' ? 'حرفه‌ای' : 'رایگان';
      showToast(`پلن کاربر «${u.fullName}» به ${planLabel} تغییر کرد.`);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در تغییر پلن کاربر.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleExamPublic = async (exam: ExamListSummary) => {
    setBusyId(exam.id);
    setErrorMsg(null);
    try {
      const nextPub = !exam.isPublic;
      await apiJson(`/api/admin/exams/${encodeURIComponent(exam.id)}/visibility`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublic: nextPub }),
      });
      showToast(
        nextPub
          ? `«${exam.title}» در بانک سوالات عمومی برای همه کاربران منتشر شد.`
          : `«${exam.title}» از حالت عمومی خارج شد.`
      );
      const nextData = await loadOverview();
      if (inspectedUser && nextData) {
        const refreshed = nextData.users.find((x) => x.id === inspectedUser.user.id);
        if (refreshed) await handleInspectUser(refreshed);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در تغییر وضعیت انتشار آزمون.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteExam = async (exam: ExamListSummary) => {
    setBusyId(exam.id);
    setErrorMsg(null);
    try {
      await apiJson(`/api/admin/exams/${encodeURIComponent(exam.id)}`, { method: 'DELETE' });
      showToast(`بانک سوال / آزمون «${exam.title}» با موفقیت حذف شد.`);
      const nextData = await loadOverview();
      if (inspectedUser && nextData) {
        const refreshed = nextData.users.find((x) => x.id === inspectedUser.user.id);
        if (refreshed) await handleInspectUser(refreshed);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در حذف آزمون / بانک سوال.');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportRow = async (exam: ExamListSummary, format: 'pdf' | 'docx') => {
    const key = `${exam.id}:${format}`;
    setExportingRowKey(key);
    setErrorMsg(null);
    try {
      if (format === 'docx') {
        await exportExamRowToDocx(exam.id, exam.title);
        showToast(`فایل Word آزمون «${formatPersianTitleDigits(exam.title)}» دانلود شد.`);
      } else {
        await exportExamRowToPdf(exam.id, exam.title);
        showToast(`فایل PDF آزمون «${formatPersianTitleDigits(exam.title)}» آماده شد.`);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : format === 'docx'
            ? 'خطا در خروجی Word آزمون.'
            : 'خطا در خروجی PDF آزمون.'
      );
    } finally {
      setExportingRowKey(null);
    }
  };

  const handleBulkAction = async (action: 'make_public' | 'make_private' | 'delete') => {
    const examIds = Array.from(selectedIds);
    if (examIds.length === 0) return;
    setBulkBusy(true);
    setErrorMsg(null);
    try {
      const res = await apiJson<{ ok: boolean; count: number }>('/api/admin/exams/bulk', {
        method: 'POST',
        body: JSON.stringify({ action, examIds }),
      });
      setSelectedIds(new Set());
      adminOverviewCache = null;
      const countText = toPersianDigits(String(res.count || examIds.length));
      if (action === 'make_public') {
        showToast(`${countText} آزمون در بانک عمومی منتشر شد.`);
      } else if (action === 'make_private') {
        showToast(`${countText} آزمون خصوصی شد.`);
      } else {
        showToast(`${countText} آزمون با موفقیت حذف شد.`);
      }
      const nextData = await loadOverview();
      if (inspectedUser && nextData) {
        const refreshed = nextData.users.find((x) => x.id === inspectedUser.user.id);
        if (refreshed) await handleInspectUser(refreshed);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در انجام عملیات گروهی.');
    } finally {
      setBulkBusy(false);
    }
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectPage = (items: ExamListSummary[]) => {
    const allSelected = items.length > 0 && items.every((e) => selectedIds.has(e.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const e of items) next.delete(e.id);
      } else {
        for (const e of items) next.add(e.id);
      }
      return next;
    });
  };


  const handleCreatePublicBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pubTitle.trim()) return;
    setCreatingPub(true);
    setErrorMsg(null);
    try {
      const created = await apiJson<{ id: string }>('/api/admin/public-banks', {
        method: 'POST',
        body: JSON.stringify({ title: pubTitle.trim(), courseName: pubCourse.trim() }),
      });
      setPubTitle('');
      setPubCourse('');
      showToast('بانک سوال عمومی جدید ایجاد شد؛ در طراح باز می‌شود تا سوال اضافه کنید.');
      await loadOverview();
      onOpenExamInBuilder(created.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ایجاد بانک سوال عمومی.');
    } finally {
      setCreatingPub(false);
    }
  };

  const matchesPlanFilter = useCallback(
    (role?: UserRole, plan?: UserPlan): boolean => {
      if (!filterPlan) return true;
      if (filterPlan === 'super_admin') return role === 'super_admin';
      if (role === 'super_admin') return false;
      return (plan || 'free') === filterPlan;
    },
    [filterPlan]
  );

  const filteredUsers = useMemo(() => {
    const users = data?.users ?? [];
    const q = search.trim().toLowerCase();
    const list = users.filter((u) => {
      if (!matchesPlanFilter(u.role, u.plan)) return false;
      if (!q) return true;
      return [u.fullName, u.username, u.mobile, u.email, u.nationalCode, u.schoolName]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
    list.sort((a, b) => {
      if (sortBy === 'most_used') {
        const diff = (b.totalUsageCount || 0) - (a.totalUsageCount || 0);
        if (diff !== 0) return diff;
      } else if (sortBy === 'most_questions') {
        const diff = (b.questionCount + b.bankQuestionCount) - (a.questionCount + a.bankQuestionCount);
        if (diff !== 0) return diff;
      }
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
    return list;
  }, [data, search, matchesPlanFilter, sortBy]);

  const filteredExams = useMemo(() => {
    const list = (data?.allExams ?? []).filter((e) => {
      if (filterOwnerId && e.ownerUserId !== filterOwnerId) return false;
      if (!matchesPlanFilter(e.ownerRole, e.ownerPlan)) return false;
      if (filterVis === 'public' && !e.isPublic) return false;
      if (filterVis === 'private' && e.isPublic) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return `${e.title} ${e.courseName} ${e.ownerName} ${e.examGrade || ''} ${e.examTerm || ''} ${e.examTrack || ''}`
        .toLowerCase()
        .includes(q);
    });
    list.sort((a, b) => {
      if (sortBy === 'most_used') {
        const diff = (b.usageCount ?? 0) - (a.usageCount ?? 0);
        if (diff !== 0) return diff;
      } else if (sortBy === 'most_questions') {
        const diff = b.questionCount - a.questionCount;
        if (diff !== 0) return diff;
      }
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
    return list;
  }, [data, search, filterOwnerId, matchesPlanFilter, filterVis, sortBy]);

  const filteredPublicExams = useMemo(() => {
    const list = (data?.allExams ?? []).filter((e) => {
      if (filterOwnerId && e.ownerUserId !== filterOwnerId) return false;
      if (!matchesPlanFilter(e.ownerRole, e.ownerPlan)) return false;
      if (filterVis === 'public' && !e.isPublic) return false;
      if (filterVis === 'private' && e.isPublic) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return `${e.title} ${e.courseName} ${e.ownerName} ${e.examGrade || ''} ${e.examTerm || ''} ${e.examTrack || ''}`
        .toLowerCase()
        .includes(q);
    });
    list.sort((a, b) => {
      if (a.isPublic !== b.isPublic) return a.isPublic ? -1 : 1;
      if (sortBy === 'most_used') {
        const diff = (b.usageCount ?? 0) - (a.usageCount ?? 0);
        if (diff !== 0) return diff;
      } else if (sortBy === 'most_questions') {
        const diff = b.questionCount - a.questionCount;
        if (diff !== 0) return diff;
      }
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
    return list;
  }, [data, search, filterOwnerId, matchesPlanFilter, filterVis, sortBy]);

  const usersPg = usePagination(filteredUsers, 20);
  const examsPg = usePagination(filteredExams, 20);
  const publicPg = usePagination(filteredPublicExams, 20);
  const inspectedExamsPg = usePagination(inspectedUser?.exams ?? [], 20);

  if (loading && !data) {
    return (
      <div className="max-w-[1240px] mx-auto py-16 flex items-center justify-center gap-2 text-sm text-[var(--ui-text-muted)]">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span>در حال بارگذاری پنل مدیریت کل...</span>
      </div>
    );
  }

  return (
    <div className="max-w-[1240px] mx-auto space-y-6">
      {errorMsg && (
        <div role="alert" className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
          {errorMsg}
        </div>
      )}
      {toastMsg && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* KPI Row — Unified Halden-inspired hairline-divided metric strip */}
      {data && (
        <section className="rounded-2xl aurora-surface grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-[var(--ui-border)] overflow-hidden">
          <div className="p-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--ui-text-muted)]">کل کاربران ثبت‌نامی</p>
              <p className="text-2xl font-bold font-mono-num text-[var(--ui-text)] mt-1.5 tabular-nums tracking-tight">
                {toPersianDigits(String(data.stats.totalUsers))}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--ui-accent-lilac-soft, var(--ui-surface-muted))' }}>
              <Users className="w-5 h-5" style={{ color: 'var(--ui-secondary-accent)' }} />
            </div>
          </div>
          <div className="p-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--ui-text-muted)]">کل آزمون‌ها و بانک‌ها</p>
              <p className="text-2xl font-bold font-mono-num text-[var(--ui-text)] mt-1.5 tabular-nums tracking-tight">
                {toPersianDigits(String(data.stats.totalExams))}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--ui-accent-warm-soft, var(--ui-surface-muted))' }}>
              <FolderOpen className="w-5 h-5" style={{ color: 'var(--ui-accent-warm, var(--ui-primary))' }} />
            </div>
          </div>
          <div className="p-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--ui-text-muted)]">کل سوالات سامانه</p>
              <p className="text-2xl font-bold font-mono-num text-[var(--ui-text)] mt-1.5 tabular-nums tracking-tight">
                {toPersianDigits(String(data.stats.totalQuestions))}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--ui-accent-lilac-soft, var(--ui-surface-muted))' }}>
              <Database className="w-5 h-5" style={{ color: 'var(--ui-secondary-accent)' }} />
            </div>
          </div>
          <div className="p-5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--ui-text-muted)]">بانک عمومی و کل حجم</p>
              <p className="text-lg font-bold font-mono-num text-[var(--ui-text)] mt-2 tabular-nums truncate">
                {toPersianDigits(String(data.stats.publicExamsCount))} بانک ·{' '}
                {formatBytesPersian(data.stats.totalStorageBytes)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'var(--ui-accent-warm-soft, var(--ui-surface-muted))' }}>
              <HardDrive className="w-5 h-5" style={{ color: 'var(--ui-accent-warm, var(--ui-primary))' }} />
            </div>
          </div>
        </section>
      )}

      {/* Segmented Navigation Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] w-max max-w-full overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              setTab('users');
              setInspectedUser(null);
            }}
            className={`px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer ${
              tab === 'users'
                ? 'bg-[var(--ui-surface)] text-[var(--ui-primary)] shadow-sm'
                : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'
            }`}
          >
            معلمان و بانک سوال هر فرد
          </button>
          <button
            type="button"
            onClick={() => setTab('all-exams')}
            className={`px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer ${
              tab === 'all-exams'
                ? 'bg-[var(--ui-surface)] text-[var(--ui-primary)] shadow-sm'
                : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'
            }`}
          >
            همه آزمون‌ها و پراستفاده‌ترین‌ها
          </button>
          <button
            type="button"
            onClick={() => setTab('public-banks')}
            className={`px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer ${
              tab === 'public-banks'
                ? 'bg-[var(--ui-surface)] text-[var(--ui-primary)] shadow-sm'
                : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'
            }`}
          >
            مدیریت بانک سوالات عمومی
          </button>
          <button
            type="button"
            onClick={() => setTab('landing')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer ${
              tab === 'landing'
                ? 'bg-[var(--ui-surface)] text-[var(--ui-primary)] shadow-sm'
                : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>صفحه اصلی و سئو</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('backups')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer ${
              tab === 'backups'
                ? 'bg-[var(--ui-surface)] text-[var(--ui-primary)] shadow-sm'
                : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            <span>پشتیبان‌گیری و بازیابی</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('mobile-app')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer ${
              tab === 'mobile-app'
                ? 'bg-[var(--ui-surface)] text-[var(--ui-primary)] shadow-sm'
                : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>اپلیکیشن و نوتیفیکیشن</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              setDownloadingPhp(true);
              setErrorMsg(null);
              try {
                await downloadPhpLocalPackageZip();
              } catch (err) {
                setErrorMsg(err instanceof Error ? err.message : 'خطا در دانلود نسخه لوکال PHP.');
              } finally {
                setDownloadingPhp(false);
              }
            }}
            disabled={downloadingPhp}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold ui-dark-cta rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {downloadingPhp ? (
              <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
            ) : (
              <FolderArchive className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {downloadingPhp ? 'در حال آماده‌سازی...' : 'دانلود نسخه لوکال PHP (v0.112.0)'}
            </span>
          </button>

          <button
            type="button"
            onClick={async () => {
              setDownloadingAndroid(true);
              setErrorMsg(null);
              try {
                await downloadAndroidKotlinProjectZip();
              } catch (err) {
                setErrorMsg(err instanceof Error ? err.message : 'خطا در دانلود پروژه اندروید Kotlin.');
              } finally {
                setDownloadingAndroid(false);
              }
            }}
            disabled={downloadingAndroid}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-emerald-600/35 bg-emerald-600/10 text-emerald-800 hover:bg-emerald-600/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            title="دانلود سورس کامل Android Studio (Kotlin + Jetpack Compose) با قابلیت تغییر آدرس سرور REST API"
          >
            {downloadingAndroid ? (
              <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
            ) : (
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {downloadingAndroid ? 'در حال آماده‌سازی...' : 'دانلود سورس اندروید Kotlin (v0.112.0)'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowChangelog(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#517BFE]/35 bg-[#517BFE]/10 text-[#334FBB] hover:bg-[#517BFE]/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            <span>تاریخچه تغییرات</span>
          </button>

          {tab !== 'landing' && tab !== 'backups' && tab !== 'mobile-app' && (
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[var(--ui-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو در نام معلم، کد ملی یا آزمون..."
                className="w-full pr-9 pl-3 py-2 text-xs rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
              />
            </div>
          )}
        </div>
      </div>

      {/* Shared Filter & Sort Controls */}
      {tab !== 'landing' && (
        <div className="flex flex-wrap items-center gap-2.5">
          {tab !== 'users' && (
            <>
              <StyledSelect
                value={filterOwnerId}
                onChange={(v) => setFilterOwnerId(v)}
                options={[
                  { value: '', label: 'همه معلمان / نویسندگان' },
                  ...(data?.users ?? []).map((u) => {
                    const badge = getTeacherPlanBadge(u.role, u.plan);
                    return {
                      value: u.id,
                      label: `${u.fullName} — ${badge.label} (${toPersianDigits(String(u.examCount))} آزمون)`,
                    };
                  }),
                ]}
                ariaLabel="فیلتر بر اساس معلم"
                className="rounded-xl py-2 px-3 min-w-[210px]"
              />
              <StyledSelect
                value={filterVis}
                onChange={(v) => setFilterVis(v as VisFilter)}
                options={[
                  { value: '', label: 'همه وضعیت‌ها (عمومی و خصوصی)' },
                  { value: 'public', label: 'فقط عمومی (فعال)' },
                  { value: 'private', label: 'فقط خصوصی (غیرفعال)' },
                ]}
                ariaLabel="فیلتر وضعیت انتشار"
                className="rounded-xl py-2 px-3 min-w-[185px]"
              />
            </>
          )}

          <StyledSelect
            value={filterPlan}
            onChange={(v) => setFilterPlan(v as PlanFilter)}
            options={[
              { value: '', label: 'همه پلن‌های معلمان' },
              { value: 'free', label: 'فقط معلم عادی (رایگان)' },
              { value: 'pro', label: 'فقط پلن حرفه‌ای' },
              { value: 'vip', label: 'فقط پلن ویژه' },
              { value: 'super_admin', label: 'فقط مدیر کل' },
            ]}
            ariaLabel="فیلتر بر اساس نوع اشتراک"
            className="rounded-xl py-2 px-3 min-w-[185px]"
          />

          <StyledSelect
            value={sortBy}
            onChange={(v) => setSortBy(v as SortMode)}
            options={[
              { value: 'most_used', label: 'مرتب‌سازی: پراستفاده‌ترین' },
              { value: 'most_questions', label: 'مرتب‌سازی: بیشترین تعداد سوال' },
              { value: 'newest', label: 'مرتب‌سازی: جدیدترین' },
            ]}
            ariaLabel="مرتب‌سازی"
            className="rounded-xl py-2 px-3 min-w-[195px]"
          />
        </div>
      )}

      {tab !== 'landing' && selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-sky-50 border border-sky-200">
          <span className="text-xs font-extrabold text-sky-900 font-mono-num">
            {toPersianDigits(String(selectedIds.size))} آزمون انتخاب شده
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkAction('make_public')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>عمومی کردن انتخاب‌شده‌ها</span>
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkAction('make_private')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--ui-text)] bg-[var(--ui-surface)] border border-[var(--ui-border-strong)] hover:bg-[var(--ui-surface-muted)] disabled:opacity-50 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>خصوصی کردن</span>
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() =>
                setConfirmAction({
                  title: `حذف گروهی ${toPersianDigits(String(selectedIds.size))} آزمون؟`,
                  description:
                    'تمام آزمون‌های انتخاب‌شده به همراه سوالات و اطلاعات آن‌ها به‌صورت کامل حذف می‌شوند و قابل بازگشت نیستند.',
                  confirmLabel: 'حذف انتخاب‌شده‌ها',
                  onConfirm: () => handleBulkAction('delete'),
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>حذف انتخاب‌شده‌ها</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] cursor-pointer"
            >
              لغو انتخاب
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: USERS & PER-USER INSPECTION */}
      {tab === 'users' && (
        <div className="space-y-5">
          {inspectedUser && (() => {
            const inspectedBadge = getTeacherPlanBadge(inspectedUser.user.role, inspectedUser.user.plan);
            return (
              <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-primary)] p-5 space-y-5">
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--ui-border)]">
                  <div className="flex items-center gap-3">
                    <UserAvatar
                      avatarId={inspectedUser.user.avatarId}
                      customAvatarUrl={inspectedUser.user.customAvatarUrl}
                      className="w-11 h-11"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-extrabold text-[var(--ui-text)]">
                          آزمون‌ها و بانک سوال: {inspectedUser.user.fullName}
                        </h3>
                        <span className={`px-2 py-0.5 text-[11px] font-bold rounded-md border ${inspectedBadge.className}`}>
                          {inspectedBadge.label}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--ui-text-muted)] font-mono-num mt-1">
                        {toPersianDigits(String(inspectedUser.exams.length))} آزمون ·{' '}
                        {toPersianDigits(String(inspectedUser.user.totalUsageCount || 0))} بار استفاده · مصرف فضا:{' '}
                        {formatBytesPersian(inspectedUser.user.storageUsedBytes)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectedUser(null)}
                    className="p-2 rounded-lg hover:bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {inspectedUser.exams.length === 0 ? (
                  <p className="text-xs text-[var(--ui-text-muted)] py-3 text-center">
                    این معلم هنوز آزمونی ایجاد نکرده است.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-[var(--ui-border)] overflow-x-auto">
                      <table className="w-full text-right border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)]">
                            <th className="py-2.5 px-3 w-9 text-center">
                              <input
                                type="checkbox"
                                aria-label="انتخاب همه آزمون‌های این صفحه"
                                checked={
                                  inspectedExamsPg.pageItems.length > 0 &&
                                  inspectedExamsPg.pageItems.every((e) => selectedIds.has(e.id))
                                }
                                onChange={() => toggleSelectPage(inspectedExamsPg.pageItems)}
                                className="w-4 h-4 accent-sky-700 cursor-pointer"
                              />
                            </th>
                            <th className="py-2.5 px-2 w-10 text-center font-bold">#</th>
                            <th className="py-2.5 px-3 font-bold">عنوان آزمون</th>
                            <th className="py-2.5 px-3 font-bold whitespace-nowrap">سوال / استفاده</th>
                            <th className="py-2.5 px-3 font-bold whitespace-nowrap">وضعیت</th>
                            <th className="py-2.5 px-3 font-bold text-left whitespace-nowrap">عملیات و خروجی</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--ui-border)]">
                          {inspectedExamsPg.pageItems.map((ex, idx) => {
                            const isChecked = selectedIds.has(ex.id);
                            const isExportingPdf = exportingRowKey === `${ex.id}:pdf`;
                            const isExportingDocx = exportingRowKey === `${ex.id}:docx`;
                            return (
                              <tr
                                key={ex.id}
                                className={isChecked ? 'bg-sky-50/70' : 'hover:bg-[var(--ui-surface-muted)]/45'}
                              >
                                <td className="py-2.5 px-3 text-center">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => toggleSelectId(ex.id)}
                                    className="w-4 h-4 accent-sky-700 cursor-pointer"
                                  />
                                </td>
                                <td className="py-2.5 px-2 text-center font-mono-num font-bold text-[var(--ui-text-muted)]">
                                  {toPersianDigits(String(inspectedExamsPg.startIndex + idx + 1))}
                                </td>
                                <td className="py-2.5 px-3 min-w-[200px]">
                                  <button
                                    type="button"
                                    onClick={() => onOpenExamInBuilder(ex.id)}
                                    className="font-bold text-sm text-[var(--ui-text)] hover:text-[var(--ui-primary)] cursor-pointer text-right"
                                  >
                                    {formatPersianTitleDigits(ex.title)}
                                  </button>
                                  <div className="text-[11px] text-[var(--ui-text-muted)] mt-0.5">
                                    {ex.courseName || 'عمومی'}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 font-mono-num whitespace-nowrap">
                                  <div className="font-bold text-[var(--ui-text)]">
                                    {toPersianDigits(String(ex.questionCount))} سوال
                                  </div>
                                  <div className="text-[11px] text-[var(--ui-text-muted)]">
                                    {toPersianDigits(String(ex.usageCount ?? 0))} بار استفاده
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <span
                                    className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                      ex.isPublic
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-amber-50 text-amber-800 border-amber-200'
                                    }`}
                                  >
                                    {ex.isPublic ? 'عمومی' : 'خصوصی'}
                                  </span>
                                </td>
                                <td className="py-3.5 px-3">
                                  <div className="flex items-center justify-end gap-1.5 flex-nowrap">
                                    <ActionIconBtn
                                      tip="باز کردن و ویرایش در طراح سوال"
                                      tone="primary"
                                      onClick={() => onOpenExamInBuilder(ex.id)}
                                    >
                                      <PenTool className="w-3.5 h-3.5" strokeWidth={1.85} />
                                    </ActionIconBtn>
                                    <ActionIconBtn
                                      tip="دانلود خروجی Word (.docx)"
                                      tone="sky"
                                      disabled={Boolean(exportingRowKey)}
                                      onClick={() => void handleExportRow(ex, 'docx')}
                                    >
                                      {isExportingDocx ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <DocxIcon className="w-4 h-4" />
                                      )}
                                    </ActionIconBtn>
                                    <ActionIconBtn
                                      tip="دانلود خروجی PDF"
                                      tone="rose"
                                      disabled={Boolean(exportingRowKey)}
                                      onClick={() => void handleExportRow(ex, 'pdf')}
                                    >
                                      {isExportingPdf ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <PdfIcon className="w-4 h-4" />
                                      )}
                                    </ActionIconBtn>
                                    <ActionIconBtn
                                      tip={ex.isPublic ? 'خصوصی کردن آزمون' : 'عمومی کردن آزمون'}
                                      tone={ex.isPublic ? 'amber' : 'emerald'}
                                      disabled={busyId === ex.id}
                                      onClick={() => handleToggleExamPublic(ex)}
                                    >
                                      {ex.isPublic ? (
                                        <Lock className="w-3.5 h-3.5" strokeWidth={1.85} />
                                      ) : (
                                        <Globe className="w-3.5 h-3.5" strokeWidth={1.85} />
                                      )}
                                    </ActionIconBtn>
                                    <ActionIconBtn
                                      tip="حذف آزمون"
                                      tone="rose"
                                      disabled={busyId === ex.id}
                                      onClick={() =>
                                        setConfirmAction({
                                          title: `حذف آزمون «${formatPersianTitleDigits(ex.title)}»؟`,
                                          description:
                                            'تمام سوالات و اطلاعات این آزمون به‌صورت کامل از سیستم حذف خواهد شد و قابل بازگشت نیست.',
                                          confirmLabel: 'حذف آزمون',
                                          onConfirm: () => handleDeleteExam(ex),
                                        })
                                      }
                                    >
                                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                                    </ActionIconBtn>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <PaginationBar
                      totalItems={inspectedExamsPg.totalItems}
                      page={inspectedExamsPg.page}
                      pageSize={inspectedExamsPg.pageSize}
                      onPageChange={inspectedExamsPg.setPage}
                      onPageSizeChange={inspectedExamsPg.setPageSize}
                      itemLabel="آزمون"
                      compact
                    />
                  </div>
                )}

              </section>
            );
          })()}

          <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)]">
                    <th className="py-3 px-4 font-bold">معلم / کاربر</th>
                    <th className="py-3 px-3 font-bold">وضعیت اشتراک</th>
                    <th className="py-3 px-3 font-bold">تماس و کد ملی</th>
                    <th className="py-3 px-3 font-bold">آزمون / سوال / استفاده</th>
                    <th className="py-3 px-3 font-bold">فضای مصرفی</th>
                    <th className="py-3 px-3 font-bold">تغییر پلن</th>
                    <th className="py-3 px-4 font-bold text-left">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ui-border)]">
                  {usersPg.pageItems.map((u) => {
                    const badge = getTeacherPlanBadge(u.role, u.plan);
                    return (
                      <tr key={u.id} className="hover:bg-[var(--ui-surface-muted)]/50 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar
                              avatarId={u.avatarId}
                              customAvatarUrl={u.customAvatarUrl}
                              className="w-9 h-9"
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-[var(--ui-text)] truncate">{u.fullName}</p>
                              <p className="text-[11px] text-[var(--ui-text-muted)]" dir="ltr">
                                @{u.username}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className={`inline-block px-2 py-0.5 text-[11px] font-bold rounded-md border whitespace-nowrap ${badge.className}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono-num text-[var(--ui-text-muted)]">
                          <div>{u.mobile ? toPersianDigits(u.mobile) : u.email || '—'}</div>
                          <div className="text-[11px]">
                            {u.nationalCode ? `کد ملی: ${toPersianDigits(u.nationalCode)}` : 'بدون کد ملی'}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono-num">
                          <div>
                            <span className="font-bold text-[var(--ui-text)]">
                              {toPersianDigits(String(u.examCount))} آزمون
                            </span>{' '}
                            · {toPersianDigits(String(u.questionCount))} سوال
                          </div>
                          <div className="text-[11px] text-[var(--ui-primary)] font-semibold">
                            {toPersianDigits(String(u.totalUsageCount || 0))} بار استفاده
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono-num text-[var(--ui-text-muted)]">
                          {formatBytesPersian(u.storageUsedBytes)} /{' '}
                          {u.role === 'super_admin' ? 'نامحدود' : formatBytesPersian(u.storageQuotaBytes)}
                        </td>
                        <td className="py-3 px-3">
                          {u.role === 'super_admin' ? (
                            <span className="font-bold text-[var(--ui-primary)]">مدیر کل</span>
                          ) : (
                            <StyledSelect
                              value={u.plan}
                              onChange={(v) => {
                                if (busyId === u.id) return;
                                void handleToggleUserPlan(u, v === 'vip' ? 'vip' : v === 'pro' ? 'pro' : 'free');
                              }}
                              options={[
                                { value: 'free', label: 'رایگان' },
                                { value: 'pro', label: 'حرفه‌ای' },
                                { value: 'vip', label: 'ویژه' },
                              ]}
                              ariaLabel="تغییر پلن کاربر"
                              compact
                              className="rounded-lg min-w-[92px]"
                            />
                          )}
                        </td>
                        <td className="py-3 px-4 text-left">
                          <div className="flex items-center justify-end">
                            <ActionIconBtn
                              tip="مشاهده سوالات و آزمون‌های این معلم"
                              tone="primary"
                              disabled={loadingInspect}
                              onClick={() => handleInspectUser(u)}
                            >
                              <Eye className="w-3.5 h-3.5" strokeWidth={1.85} />
                            </ActionIconBtn>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <PaginationBar
                totalItems={usersPg.totalItems}
                page={usersPg.page}
                pageSize={usersPg.pageSize}
                onPageChange={usersPg.setPage}
                onPageSizeChange={usersPg.setPageSize}
                itemLabel="کاربر"
              />
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: ALL EXAMS & BANK QUESTIONS ACROSS SYSTEM */}
      {tab === 'all-exams' && (
        <div className="space-y-5">
          <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-[var(--ui-text)]">
                  تمامی آزمون‌ها و بانک‌های سوال ({toPersianDigits(String(filteredExams.length))} مورد)
                </h3>
                <p className="text-xs text-[var(--ui-text-muted)] mt-0.5">
                  نمایش بر اساس نویسنده، نوع پلن معلم (عادی / حرفه‌ای / ویژه) و بیشترین تعداد استفاده با امکان حذف مستقیم.
                </p>
              </div>
            </div>

            {filteredExams.length === 0 ? (
              <p className="text-xs text-[var(--ui-text-muted)] py-6 text-center">
                آزمون یا بانک سوالی با فیلترهای انتخابی یافت نشد.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-[var(--ui-border)] overflow-x-auto">
                  <table className="w-full text-right border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)]">
                        <th className="py-3 px-3 w-9 text-center">
                          <input
                            type="checkbox"
                            aria-label="انتخاب همه آزمون‌های این صفحه"
                            checked={
                              examsPg.pageItems.length > 0 &&
                              examsPg.pageItems.every((e) => selectedIds.has(e.id))
                            }
                            onChange={() => toggleSelectPage(examsPg.pageItems)}
                            className="w-4 h-4 accent-sky-700 cursor-pointer"
                          />
                        </th>
                        <th className="py-3 px-2 w-10 text-center font-bold">#</th>
                        <th className="py-3 px-3 font-bold">عنوان و مشخصات آزمون</th>
                        <th className="py-3 px-3 font-bold whitespace-nowrap">طراح / پلن</th>
                        <th className="py-3 px-3 font-bold whitespace-nowrap">سوال / استفاده</th>
                        <th className="py-3 px-3 font-bold whitespace-nowrap">وضعیت</th>
                        <th className="py-3 px-3 font-bold text-left whitespace-nowrap">عملیات و خروجی</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--ui-border)]">
                      {examsPg.pageItems.map((ex, idx) => {
                        const badge = getTeacherPlanBadge(ex.ownerRole, ex.ownerPlan);
                        const isChecked = selectedIds.has(ex.id);
                        const isExportingPdf = exportingRowKey === `${ex.id}:pdf`;
                        const isExportingDocx = exportingRowKey === `${ex.id}:docx`;
                        return (
                          <tr
                            key={ex.id}
                            className={isChecked ? 'bg-sky-50/70' : 'hover:bg-[var(--ui-surface-muted)]/45'}
                          >
                            <td className="py-3 px-3 text-center">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSelectId(ex.id)}
                                className="w-4 h-4 accent-sky-700 cursor-pointer"
                              />
                            </td>
                            <td className="py-3 px-2 text-center font-mono-num font-bold text-[var(--ui-text-muted)]">
                              {toPersianDigits(String(examsPg.startIndex + idx + 1))}
                            </td>
                            <td className="py-3 px-3 min-w-[230px]">
                              <button
                                type="button"
                                onClick={() => onOpenExamInBuilder(ex.id)}
                                className="font-bold text-sm text-[var(--ui-text)] hover:text-[var(--ui-primary)] cursor-pointer text-right"
                              >
                                {formatPersianTitleDigits(ex.title)}
                              </button>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ui-text-muted)] mt-1">
                                <span>{ex.courseName || 'عمومی'}</span>
                                {ex.examGrade && (
                                  <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-semibold">
                                    پایه {ex.examGrade}
                                  </span>
                                )}
                                {ex.examTerm && (
                                  <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-semibold">
                                    {ex.examTerm}
                                  </span>
                                )}
                                {ex.examTrack && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
                                    {ex.examTrack}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <div className="font-semibold text-[var(--ui-text)]">{ex.ownerName}</div>
                              <span
                                className={`inline-block mt-0.5 px-1.5 py-0.5 text-[10px] font-bold rounded border ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            </td>
                            <td className="py-3 px-3 font-mono-num whitespace-nowrap">
                              <div className="font-bold text-[var(--ui-text)]">
                                {toPersianDigits(String(ex.questionCount))} سوال ·{' '}
                                <span className="text-[var(--ui-primary)]">
                                  {toPersianDigits(String(ex.usageCount ?? 0))} بار
                                </span>
                              </div>
                              <div className="text-[11px] text-[var(--ui-text-muted)] mt-0.5">
                                {formatJalaliDateShort(ex.updatedAt)}
                              </div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                  ex.isPublic
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {ex.isPublic ? 'عمومی' : 'خصوصی'}
                              </span>
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="flex items-center justify-end gap-1.5 flex-nowrap">
                                <ActionIconBtn
                                  tip="باز کردن و ویرایش در طراح سوال"
                                  tone="primary"
                                  onClick={() => onOpenExamInBuilder(ex.id)}
                                >
                                  <PenTool className="w-3.5 h-3.5" strokeWidth={1.85} />
                                </ActionIconBtn>
                                <ActionIconBtn
                                  tip="دانلود خروجی Word (.docx)"
                                  tone="sky"
                                  disabled={Boolean(exportingRowKey)}
                                  onClick={() => void handleExportRow(ex, 'docx')}
                                >
                                  {isExportingDocx ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <DocxIcon className="w-4 h-4" />
                                  )}
                                </ActionIconBtn>
                                <ActionIconBtn
                                  tip="دانلود خروجی PDF"
                                  tone="rose"
                                  disabled={Boolean(exportingRowKey)}
                                  onClick={() => void handleExportRow(ex, 'pdf')}
                                >
                                  {isExportingPdf ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <PdfIcon className="w-4 h-4" />
                                  )}
                                </ActionIconBtn>
                                <ActionIconBtn
                                  tip={ex.isPublic ? 'خصوصی کردن آزمون' : 'عمومی کردن آزمون'}
                                  tone={ex.isPublic ? 'amber' : 'emerald'}
                                  disabled={busyId === ex.id}
                                  onClick={() => handleToggleExamPublic(ex)}
                                >
                                  {ex.isPublic ? (
                                    <Lock className="w-3.5 h-3.5" strokeWidth={1.85} />
                                  ) : (
                                    <Globe className="w-3.5 h-3.5" strokeWidth={1.85} />
                                  )}
                                </ActionIconBtn>
                                <ActionIconBtn
                                  tip="حذف آزمون"
                                  tone="rose"
                                  disabled={busyId === ex.id}
                                  onClick={() =>
                                    setConfirmAction({
                                      title: `حذف آزمون «${formatPersianTitleDigits(ex.title)}»؟`,
                                      description:
                                        'تمام سوالات و اطلاعات این آزمون به‌صورت کامل از سیستم حذف خواهد شد و قابل بازگشت نیست.',
                                      confirmLabel: 'حذف آزمون',
                                      onConfirm: () => handleDeleteExam(ex),
                                    })
                                  }
                                >
                                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                                </ActionIconBtn>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <PaginationBar
                  totalItems={examsPg.totalItems}
                  page={examsPg.page}
                  pageSize={examsPg.pageSize}
                  onPageChange={examsPg.setPage}
                  onPageSizeChange={examsPg.setPageSize}
                  itemLabel="آزمون"
                />
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: PUBLIC QUESTION BANKS MANAGER */}
      {tab === 'public-banks' && (
        <div className="space-y-5">
          <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 space-y-3">
            <div>
              <h3 className="text-sm font-extrabold text-[var(--ui-text)]">
                ایجاد بانک سوال / آزمون عمومی جدید برای همه کاربران
              </h3>
              <p className="text-xs text-[var(--ui-text-muted)] mt-0.5">
                پس از ساخت، آزمون بلافاصله در طراح سوال باز می‌شود تا سوالات جدید یا فایل PDF به آن اضافه کنید و در دسترس تمام کاربران قرار گیرد.
              </p>
            </div>
            <form onSubmit={handleCreatePublicBank} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <input
                type="text"
                value={pubTitle}
                onChange={(e) => setPubTitle(e.target.value)}
                placeholder="عنوان بانک سوال عمومی (مثلاً بانک سوالات فیزیک دهم — فصل ۱)..."
                required
                className="sm:col-span-6 px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
              />
              <input
                type="text"
                value={pubCourse}
                onChange={(e) => setPubCourse(e.target.value)}
                placeholder="نام درس (اختیاری)"
                className="sm:col-span-3 px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
              />
              <button
                type="submit"
                disabled={creatingPub}
                className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {creatingPub ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                <span>ایجاد و افزودن سوال</span>
              </button>
            </form>
          </section>

          <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[var(--ui-text)]">
                مدیریت بانک‌های سوالات (فعال و غیرفعال: {toPersianDigits(String(filteredPublicExams.length))})
              </h3>
            </div>
            <div className="space-y-4">
              <div className="rounded-xl border border-[var(--ui-border)] overflow-x-auto">
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)]">
                      <th className="py-3 px-3 w-9 text-center">
                        <input
                          type="checkbox"
                          aria-label="انتخاب همه بانک‌های این صفحه"
                          checked={
                            publicPg.pageItems.length > 0 &&
                            publicPg.pageItems.every((e) => selectedIds.has(e.id))
                          }
                          onChange={() => toggleSelectPage(publicPg.pageItems)}
                          className="w-4 h-4 accent-sky-700 cursor-pointer"
                        />
                      </th>
                      <th className="py-3 px-2 w-10 text-center font-bold">#</th>
                      <th className="py-3 px-3 font-bold">عنوان و مشخصات بانک</th>
                      <th className="py-3 px-3 font-bold whitespace-nowrap">طراح / پلن</th>
                      <th className="py-3 px-3 font-bold whitespace-nowrap">سوال / استفاده</th>
                      <th className="py-3 px-3 font-bold whitespace-nowrap">وضعیت</th>
                      <th className="py-3 px-3 font-bold text-left whitespace-nowrap">عملیات و خروجی</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ui-border)]">
                    {publicPg.pageItems.map((ex, idx) => {
                      const badge = getTeacherPlanBadge(ex.ownerRole, ex.ownerPlan);
                      const isChecked = selectedIds.has(ex.id);
                      const isExportingPdf = exportingRowKey === `${ex.id}:pdf`;
                      const isExportingDocx = exportingRowKey === `${ex.id}:docx`;
                      return (
                        <tr
                          key={ex.id}
                          className={`transition-colors ${
                            isChecked
                              ? 'bg-sky-50/70'
                              : ex.isPublic
                                ? 'hover:bg-[var(--ui-surface-muted)]/45'
                                : 'bg-amber-50/30 hover:bg-amber-50/50'
                          }`}
                        >
                          <td className="py-3 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleSelectId(ex.id)}
                              className="w-4 h-4 accent-sky-700 cursor-pointer"
                            />
                          </td>
                          <td className="py-3 px-2 text-center font-mono-num font-bold text-[var(--ui-text-muted)]">
                            {toPersianDigits(String(publicPg.startIndex + idx + 1))}
                          </td>
                          <td className="py-3 px-3 min-w-[230px]">
                            <button
                              type="button"
                              onClick={() => onOpenExamInBuilder(ex.id)}
                              className="font-bold text-sm text-[var(--ui-text)] hover:text-[var(--ui-primary)] cursor-pointer text-right"
                            >
                              {formatPersianTitleDigits(ex.title)}
                            </button>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ui-text-muted)] mt-1">
                              <span>{ex.courseName || 'عمومی'}</span>
                              {ex.examGrade && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-semibold">
                                  پایه {ex.examGrade}
                                </span>
                              )}
                              {ex.examTerm && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-semibold">
                                  {ex.examTerm}
                                </span>
                              )}
                              {ex.examTrack && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
                                  {ex.examTrack}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-semibold text-[var(--ui-text)]">
                              {ex.ownerRole === 'super_admin' ? 'سایت طراح سوال' : ex.ownerName}
                            </div>
                            <span
                              className={`inline-block mt-0.5 px-1.5 py-0.5 text-[10px] font-bold rounded border ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono-num whitespace-nowrap">
                            <div className="font-bold text-[var(--ui-text)]">
                              {toPersianDigits(String(ex.questionCount))} سوال
                            </div>
                            <div className="text-[11px] text-[var(--ui-primary)] mt-0.5">
                              {toPersianDigits(String(ex.usageCount ?? 0))} بار استفاده
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                ex.isPublic
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {ex.isPublic ? 'عمومی (فعال)' : 'غیرفعال (خصوصی)'}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="flex items-center justify-end gap-1.5 flex-nowrap">
                              <ActionIconBtn
                                tip="افزودن / ویرایش در طراح سوال"
                                tone="primary"
                                onClick={() => onOpenExamInBuilder(ex.id)}
                              >
                                <PenTool className="w-3.5 h-3.5" strokeWidth={1.85} />
                              </ActionIconBtn>
                              <ActionIconBtn
                                tip="دانلود خروجی Word (.docx)"
                                tone="sky"
                                disabled={Boolean(exportingRowKey)}
                                onClick={() => void handleExportRow(ex, 'docx')}
                              >
                                {isExportingDocx ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <DocxIcon className="w-4 h-4" />
                                )}
                              </ActionIconBtn>
                              <ActionIconBtn
                                tip="دانلود خروجی PDF"
                                tone="rose"
                                disabled={Boolean(exportingRowKey)}
                                onClick={() => void handleExportRow(ex, 'pdf')}
                              >
                                {isExportingPdf ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <PdfIcon className="w-4 h-4" />
                                )}
                              </ActionIconBtn>
                              <ActionIconBtn
                                tip={ex.isPublic ? 'خروج از بانک عمومی' : 'انتشار در بانک عمومی'}
                                tone={ex.isPublic ? 'amber' : 'emerald'}
                                disabled={busyId === ex.id}
                                onClick={() => handleToggleExamPublic(ex)}
                              >
                                {ex.isPublic ? (
                                  <Lock className="w-3.5 h-3.5" strokeWidth={1.85} />
                                ) : (
                                  <Globe className="w-3.5 h-3.5" strokeWidth={1.85} />
                                )}
                              </ActionIconBtn>
                              <ActionIconBtn
                                tip="حذف بانک عمومی"
                                tone="rose"
                                disabled={busyId === ex.id}
                                onClick={() =>
                                  setConfirmAction({
                                    title: `حذف بانک عمومی «${formatPersianTitleDigits(ex.title)}»؟`,
                                    description:
                                      'این بانک سوال عمومی و تمام سوالات آن برای همه کاربران حذف خواهد شد و قابل بازگشت نیست.',
                                    confirmLabel: 'حذف بانک عمومی',
                                    onConfirm: () => handleDeleteExam(ex),
                                  })
                                }
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                              </ActionIconBtn>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                totalItems={publicPg.totalItems}
                page={publicPg.page}
                pageSize={publicPg.pageSize}
                onPageChange={publicPg.setPage}
                onPageSizeChange={publicPg.setPageSize}
                itemLabel="بانک عمومی"
              />
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: LANDING PAGE TEMPLATES & SEO CMS */}
      {tab === 'landing' && (
        <LandingSettingsAdminEditor
          mode={landingMode}
          onModeChange={setLandingMode}
          onSaved={onLandingSettingsSaved}
          onPreviewLanding={onPreviewLanding}
          onInlineEditLanding={onInlineEditLanding}
        />
      )}

      {/* TAB 5: BACKUP & RESTORE (SUPER ADMIN ONLY) */}
      {tab === 'backups' && <AdminBackupPanel />}

      {/* TAB 6: ANDROID APP VERSION GATE, API SECURITY & PUSH NOTIFICATIONS */}
      {tab === 'mobile-app' && <AdminMobileAppPanel />}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title || ''}
        description={confirmAction?.description || ''}
        confirmLabel={confirmAction?.confirmLabel || 'حذف'}
        busy={confirmBusy}
        onCancel={() => {
          if (!confirmBusy) setConfirmAction(null);
        }}
        onConfirm={async () => {
          if (!confirmAction) return;
          setConfirmBusy(true);
          try {
            await confirmAction.onConfirm();
          } finally {
            setConfirmBusy(false);
            setConfirmAction(null);
          }
        }}
      />
      <ChangelogModal open={showChangelog} onClose={() => setShowChangelog(false)} />
    </div>
  );
};
