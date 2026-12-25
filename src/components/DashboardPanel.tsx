import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AuthUser,
  ColleagueShareRecord,
  ExamImageAsset,
  ExamListSummary,
  MediaTeacherOption,
  StorageSummary,
  UploadedMediaItem,
} from '../types/auth';
import {
  apiFetch,
  apiJson,
  formatBytesPersian,
  formatJalaliDateShort,
} from '../utils/authClient';
import { formatPersianTitleDigits, toPersianDigits } from '../utils/mixedTextHelpers';
import {
  EXAM_GRADE_OPTIONS,
  EXAM_TERM_OPTIONS,
  EXAM_TRACK_OPTIONS,
} from '../types/examBuilder';
import { PaginationBar, usePagination } from './PaginationBar';
import { StyledSelect } from './StyledSelect';
import { ConfirmDialog } from './ConfirmDialog';
import { LatticeLoader } from './LatticeLoader';
import { HoloMediaCard } from './HoloMediaCard';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Database,
  FileText,
  FolderOpen,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  Lock,
  Pencil,
  PenTool,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ActionIconBtn, DocxIcon, PdfIcon } from './ActionIconBtn';
import { exportExamRowToDocx, exportExamRowToPdf } from '../utils/examRowExport';

export type PanelViewId =
  | 'dashboard'
  | 'public-bank'
  | 'colleagues'
  | 'media'
  | 'plans';

interface DashboardPanelProps {
  view: PanelViewId;
  user: AuthUser;
  onRefreshUser: () => Promise<void>;
  onOpenExamInBuilder: (examId: string) => void;
  onOpenExamInBank?: (examId: string) => void;
  onNavigateView: (view: string) => void;
}

const mediaThumbUrlCache = new Map<string, string>();

function MediaThumbnail({ item }: { item: UploadedMediaItem }) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [imgSrc, setImgSrc] = useState<string>(() => mediaThumbUrlCache.get(item.id) || '');
  const [loaded, setLoaded] = useState<boolean>(() => mediaThumbUrlCache.has(item.id));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!item.mimeType.startsWith('image/') || visible) return;
    const node = wrapRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [item.mimeType, visible]);

  useEffect(() => {
    if (!visible || !item.mimeType.startsWith('image/')) return;
    const cached = mediaThumbUrlCache.get(item.id);
    if (cached) {
      setImgSrc(cached);
      return;
    }
    let cancelled = false;
    apiFetch(`/api/uploads/${encodeURIComponent(item.id)}/file`)
      .then((r) => (r.ok ? r.blob() : null))
      .then((blob) => {
        if (cancelled) return;
        if (blob && blob.size > 0) {
          const objUrl = URL.createObjectURL(blob);
          mediaThumbUrlCache.set(item.id, objUrl);
          setImgSrc(objUrl);
        } else {
          setFailed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [item.id, item.mimeType, visible]);

  if (!item.mimeType.startsWith('image/') || failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[var(--ui-text-muted)]">
        <FileText className="w-11 h-11 opacity-60" strokeWidth={1.5} />
        <span className="text-[11.5px] font-bold">
          {item.mimeType === 'application/pdf' ? 'فایل PDF' : 'فایل'}
        </span>
      </div>
    );
  }

  return (
    <div ref={wrapRef} className="relative w-full h-full flex items-center justify-center">
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center z-0" aria-hidden="true">
          <div className="ll-grid">
            {[0, 90, 180, 270, 360, 270, 180, 90, 0].map((d, i) => (
              <span key={i} className="ll-cell" style={{ animationDelay: `${d}ms` }} />
            ))}
          </div>
        </div>
      )}
      {imgSrc && (
        <img
          src={imgSrc}
          alt={item.originalName}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`max-w-full max-h-full object-contain transition-opacity duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
}

function ExamImageThumb({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [src]);

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center z-0" aria-hidden="true">
          <div className="ll-grid">
            {[0, 90, 180, 270, 360, 270, 180, 90, 0].map((d, i) => (
              <span key={i} className="ll-cell" style={{ animationDelay: `${d}ms` }} />
            ))}
          </div>
        </div>
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={`max-w-full max-h-full object-contain transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}

interface PanelCacheEntry {
  myExams: ExamListSummary[];
  publicExams: ExamListSummary[];
  sharedExams: ExamListSummary[];
  sharesOut: ColleagueShareRecord[];
  sharesIn: ColleagueShareRecord[];
  uploads: UploadedMediaItem[];
  examImages: ExamImageAsset[];
  mediaTeachers?: MediaTeacherOption[];
  storage?: StorageSummary;
  loadedViews: Set<string>;
}

const panelDataCache = new Map<string, PanelCacheEntry>();

function getOrCreateCache(userId: string): PanelCacheEntry {
  let entry = panelDataCache.get(userId);
  if (!entry) {
    entry = {
      myExams: [],
      publicExams: [],
      sharedExams: [],
      sharesOut: [],
      sharesIn: [],
      uploads: [],
      examImages: [],
      mediaTeachers: [],
      loadedViews: new Set<string>(),
    };
    panelDataCache.set(userId, entry);
  }
  return entry;
}

interface PendingConfirmAction {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

export const DashboardPanel: React.FC<DashboardPanelProps> = ({
  view,
  user,
  onRefreshUser,
  onOpenExamInBuilder,
  onOpenExamInBank,
  onNavigateView,
}) => {
  const initialCache = getOrCreateCache(user.id);
  const [myExams, setMyExams] = useState<ExamListSummary[]>(() => initialCache.myExams);
  const [publicExams, setPublicExams] = useState<ExamListSummary[]>(() => initialCache.publicExams);
  const [sharedExams, setSharedExams] = useState<ExamListSummary[]>(() => initialCache.sharedExams);
  const [sharesOut, setSharesOut] = useState<ColleagueShareRecord[]>(() => initialCache.sharesOut);
  const [sharesIn, setSharesIn] = useState<ColleagueShareRecord[]>(() => initialCache.sharesIn);
  const [uploads, setUploads] = useState<UploadedMediaItem[]>(() => initialCache.uploads);
  const [examImages, setExamImages] = useState<ExamImageAsset[]>(() => initialCache.examImages);
  const [mediaTeachers, setMediaTeachers] = useState<MediaTeacherOption[]>(
    () => initialCache.mediaTeachers || []
  );
  const [mediaTeacherFilter, setMediaTeacherFilter] = useState('');
  const [mediaUsageFilter, setMediaUsageFilter] = useState<'all' | 'unused' | 'used'>('all');
  const [deletingExamImgKey, setDeletingExamImgKey] = useState<string | null>(null);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'semiannual' | 'yearly'>('monthly');
  const [selectedOrder, setSelectedOrder] = useState<{
    plan: 'pro' | 'vip';
    cycle: 'monthly' | 'semiannual' | 'yearly';
  } | null>(null);
  const [storage, setStorage] = useState<StorageSummary>(() =>
    initialCache.storage ?? {
      usedBytes: user.storageUsedBytes,
      uploadsBytes: 0,
      inlineImagesBytes: user.storageUsedBytes,
      quotaBytes: user.storageQuotaBytes,
      isUnlimited: user.role === 'super_admin',
    }
  );

  const [loading, setLoading] = useState(() => view !== 'plans' && !initialCache.loadedViews.has(view));
  const [searchQuery, setSearchQuery] = useState('');
  const [publicGradeFilter, setPublicGradeFilter] = useState('');
  const [publicTermFilter, setPublicTermFilter] = useState('');
  const [publicTrackFilter, setPublicTrackFilter] = useState('');
  const [publicTeacherFilter, setPublicTeacherFilter] = useState('');
  const [publicVisFilter, setPublicVisFilter] = useState<'all' | 'others' | 'public' | 'private'>('all');
  const [selectedMyIds, setSelectedMyIds] = useState<Set<string>>(() => new Set());
  const [selectedPublicIds, setSelectedPublicIds] = useState<Set<string>>(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [exportingRowKey, setExportingRowKey] = useState<string | null>(null);
  const [newExamTitle, setNewExamTitle] = useState('');
  const [newExamCourse, setNewExamCourse] = useState('');
  const [newExamGrade, setNewExamGrade] = useState('');
  const [newExamTerm, setNewExamTerm] = useState('');
  const [newExamTrack, setNewExamTrack] = useState('');
  const [creatingExam, setCreatingExam] = useState(false);

  // Colleague share form
  const [shareNatCode, setShareNatCode] = useState('');
  const [shareScope, setShareScope] = useState<'all' | 'exam'>('all');
  const [shareExamId, setShareExamId] = useState('');
  const [savingShare, setSavingShare] = useState(false);

  // Upload state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [cloningId, setCloningId] = useState<string | null>(null);
  const [togglingPublicId, setTogglingPublicId] = useState<string | null>(null);
  const [publicSort, setPublicSort] = useState<'most_used' | 'most_questions' | 'newest' | 'teacher_name'>('most_used');
  const [confirmAction, setConfirmAction] = useState<PendingConfirmAction | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [renamingExamId, setRenamingExamId] = useState<string | null>(null);
  const [renameExamDraft, setRenameExamDraft] = useState('');
  const [savingRename, setSavingRename] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const handleSaveRenameExam = async (examId: string) => {
    const trimmed = renameExamDraft.trim();
    if (!trimmed) return;
    setSavingRename(true);
    setErrorMsg(null);
    try {
      const res = await apiJson<{ ok: boolean; id: string; title: string }>(
        `/api/exams/${encodeURIComponent(examId)}/rename`,
        {
          method: 'PATCH',
          body: JSON.stringify({ title: trimmed }),
        }
      );
      const updatedTitle = res.title || trimmed;
      setMyExams((prev) => prev.map((ex) => (ex.id === examId ? { ...ex, title: updatedTitle } : ex)));
      setPublicExams((prev) => prev.map((ex) => (ex.id === examId ? { ...ex, title: updatedTitle } : ex)));
      setRenamingExamId(null);
      showToast('نام آزمون با موفقیت تغییر یافت.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در تغییر نام آزمون');
    } finally {
      setSavingRename(false);
    }
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const loadData = useCallback(
    async (opts?: { forceSpinner?: boolean; targetView?: PanelViewId }) => {
      const activeView = opts?.targetView ?? view;
      const cache = getOrCreateCache(user.id);

      // Plans view requires no remote API fetch at all
      if (activeView === 'plans') {
        setLoading(false);
        return;
      }

      const alreadyCached = cache.loadedViews.has(activeView);
      if (opts?.forceSpinner || !alreadyCached) {
        setLoading(true);
      }
      setErrorMsg(null);
      try {
        const isAdminUser = user.role === 'super_admin';
        if (activeView === 'dashboard') {
          const [mineRes, pubRes, sharedRes] = await Promise.all([
            apiJson<{ exams: ExamListSummary[] }>('/api/exams?scope=mine'),
            apiJson<{ exams: ExamListSummary[] }>(isAdminUser ? '/api/exams?scope=all' : '/api/exams?scope=public'),
            apiJson<{ exams: ExamListSummary[] }>('/api/exams?scope=shared'),
          ]);
          cache.myExams = mineRes.exams || [];
          cache.publicExams = pubRes.exams || [];
          cache.sharedExams = sharedRes.exams || [];
          cache.loadedViews.add('dashboard');
          cache.loadedViews.add('public-bank');
          setMyExams(cache.myExams);
          setPublicExams(cache.publicExams);
          setSharedExams(cache.sharedExams);
        } else if (activeView === 'public-bank') {
          const pubRes = await apiJson<{ exams: ExamListSummary[] }>(
            isAdminUser ? '/api/exams?scope=all' : '/api/exams?scope=public'
          );
          cache.publicExams = pubRes.exams || [];
          cache.loadedViews.add('public-bank');
          setPublicExams(cache.publicExams);
        } else if (activeView === 'colleagues') {
          const [mineRes, sharedRes, sharesRes] = await Promise.all([
            apiJson<{ exams: ExamListSummary[] }>('/api/exams?scope=mine'),
            apiJson<{ exams: ExamListSummary[] }>('/api/exams?scope=shared'),
            apiJson<{ outgoing: ColleagueShareRecord[]; incoming: ColleagueShareRecord[] }>('/api/shares'),
          ]);
          cache.myExams = mineRes.exams || [];
          cache.sharedExams = sharedRes.exams || [];
          cache.sharesOut = sharesRes.outgoing || [];
          cache.sharesIn = sharesRes.incoming || [];
          cache.loadedViews.add('colleagues');
          setMyExams(cache.myExams);
          setSharedExams(cache.sharedExams);
          setSharesOut(cache.sharesOut);
          setSharesIn(cache.sharesIn);
        } else if (activeView === 'media') {
          const qs =
            isAdminUser && mediaTeacherFilter
              ? `?teacherId=${encodeURIComponent(mediaTeacherFilter)}`
              : '';
          const upRes = await apiJson<{
            files: UploadedMediaItem[];
            examImages?: ExamImageAsset[];
            teachers?: MediaTeacherOption[];
            storage: StorageSummary;
          }>(`/api/uploads${qs}`);
          cache.uploads = upRes.files || [];
          cache.examImages = upRes.examImages || [];
          if (Array.isArray(upRes.teachers)) {
            cache.mediaTeachers = upRes.teachers;
            setMediaTeachers(upRes.teachers);
          }
          if (upRes.storage) cache.storage = upRes.storage;
          cache.loadedViews.add('media');
          setUploads(cache.uploads);
          setExamImages(cache.examImages);
          if (upRes.storage) setStorage(upRes.storage);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'خطا در بارگذاری اطلاعات پنل.');
      } finally {
        setLoading(false);
      }
    },
    [user.id, user.role, view, mediaTeacherFilter]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totalMyQuestions = useMemo(
    () => myExams.reduce((sum, e) => sum + e.questionCount, 0),
    [myExams]
  );

  const storagePercent = useMemo(() => {
    if (storage.isUnlimited) return Math.min(100, Math.round((storage.usedBytes / storage.quotaBytes) * 100));
    if (storage.quotaBytes <= 0) return 0;
    return Math.min(100, Math.round((storage.usedBytes / storage.quotaBytes) * 100));
  }, [storage]);

  const filteredMyExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return myExams;
    return myExams.filter((e) =>
      `${e.title} ${e.courseName} ${e.examGrade || ''} ${e.examTerm || ''} ${e.examTrack || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [myExams, searchQuery]);

  const publicTeacherOptions = useMemo(() => {
    const isAdmin = user.role === 'super_admin';
    const counts = new Map<string, { id: string; name: string; isAdmin: boolean; count: number }>();
    for (const e of publicExams) {
      if (!isAdmin && e.ownerUserId === user.id) continue;
      const tid = e.ownerUserId || '';
      if (!tid) continue;
      const tIsAdmin = e.ownerRole === 'super_admin';
      const tName = tIsAdmin ? 'سایت طراح سوال' : (e.ownerName || 'دبیر');
      const cur = counts.get(tid);
      if (cur) cur.count += 1;
      else counts.set(tid, { id: tid, name: tName, isAdmin: tIsAdmin, count: 1 });
    }
    const items = Array.from(counts.values()).sort((a, b) => {
      if (a.isAdmin !== b.isAdmin) return a.isAdmin ? -1 : 1;
      return a.name.localeCompare(b.name, 'fa');
    });
    return [
      { value: '', label: 'همه معلم‌ها', searchText: 'همه معلمان همه معلم‌ها' },
      ...items.map((t) => ({
        value: t.id,
        label: `${t.name} (${toPersianDigits(String(t.count))})`,
        searchText: `${t.name} ${t.isAdmin ? 'مدیر سایت طراح سوال' : ''}`.trim(),
      })),
    ];
  }, [publicExams, user.role, user.id]);

  const filteredPublicExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const isAdmin = user.role === 'super_admin';
    const list = publicExams.filter((e) => {
      if (!isAdmin) {
        if (e.ownerUserId === user.id) return false;
      } else {
        if (publicVisFilter === 'others' && e.ownerUserId === user.id) return false;
        if (publicVisFilter === 'public' && !e.isPublic) return false;
        if (publicVisFilter === 'private' && e.isPublic) return false;
      }
      if (publicTeacherFilter && (e.ownerUserId || '') !== publicTeacherFilter) return false;
      if (publicGradeFilter && (e.examGrade || '') !== publicGradeFilter) return false;
      if (publicTermFilter && (e.examTerm || '') !== publicTermFilter) return false;
      if (publicTrackFilter && (e.examTrack || '') !== publicTrackFilter) return false;
      if (!q) return true;
      const publisherLabel = e.ownerRole === 'super_admin' ? 'سایت طراح سوال' : e.ownerName;
      return `${e.title} ${e.courseName} ${publisherLabel} ${e.examGrade || ''} ${e.examTerm || ''} ${e.examTrack || ''}`
        .toLowerCase()
        .includes(q);
    });
    list.sort((a, b) => {
      if (isAdmin && publicSort !== 'teacher_name' && a.isPublic !== b.isPublic) {
        return a.isPublic ? -1 : 1;
      }
      if (publicSort === 'most_used') {
        const diff = (b.usageCount ?? 0) - (a.usageCount ?? 0);
        if (diff !== 0) return diff;
      } else if (publicSort === 'most_questions') {
        const diff = b.questionCount - a.questionCount;
        if (diff !== 0) return diff;
      } else if (publicSort === 'teacher_name') {
        const nameA = a.ownerRole === 'super_admin' ? 'سایت طراح سوال' : (a.ownerName || '');
        const nameB = b.ownerRole === 'super_admin' ? 'سایت طراح سوال' : (b.ownerName || '');
        const cmp = nameA.localeCompare(nameB, 'fa');
        if (cmp !== 0) return cmp;
      }
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
    return list;
  }, [
    publicExams,
    searchQuery,
    publicTeacherFilter,
    publicGradeFilter,
    publicTermFilter,
    publicTrackFilter,
    publicVisFilter,
    publicSort,
    user.role,
    user.id,
  ]);

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newExamTitle.trim();
    if (!title) return;
    setCreatingExam(true);
    setErrorMsg(null);
    try {
      const created = await apiJson<{ id: string }>('/api/exams', {
        method: 'POST',
        body: JSON.stringify({
          title,
          header: {
            courseName: newExamCourse.trim() || title,
            examGrade: newExamGrade,
            examTerm: newExamTerm,
            examTrack: newExamTrack,
            teacherName: user.fullName,
            schoolAndShift: user.schoolName || '',
          },
          questions: [],
        }),
      });
      setNewExamTitle('');
      setNewExamCourse('');
      setNewExamGrade('');
      setNewExamTerm('');
      setNewExamTrack('');
      showToast('آزمون جدید ساخته شد و در طراح باز می‌شود.');
      await loadData();
      onOpenExamInBuilder(created.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ایجاد آزمون جدید.');
    } finally {
      setCreatingExam(false);
    }
  };

  const handleCloneExam = async (exam: ExamListSummary) => {
    setCloningId(exam.id);
    setErrorMsg(null);
    try {
      const res = await apiJson<{ id: string; title: string }>(
        `/api/exams/${encodeURIComponent(exam.id)}/clone`,
        {
          method: 'POST',
          body: JSON.stringify({ title: `${exam.title} (کپی من)` }),
        }
      );
      showToast('آزمون در حساب شخصی شما کپی شد.');
      await loadData();
      await onRefreshUser();
      onOpenExamInBuilder(res.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در کپی کردن آزمون.');
    } finally {
      setCloningId(null);
    }
  };

  const handleDeleteExam = async (exam: ExamListSummary) => {
    setErrorMsg(null);
    try {
      await apiJson(`/api/exams/${encodeURIComponent(exam.id)}`, { method: 'DELETE' });
      showToast(`آزمون «${exam.title}» حذف شد.`);
      await loadData();
      await onRefreshUser();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در حذف آزمون.');
    }
  };

  const handleToggleExamPublic = async (exam: ExamListSummary) => {
    if (user.role !== 'super_admin') return;
    setTogglingPublicId(exam.id);
    setErrorMsg(null);
    try {
      const nextPub = !exam.isPublic;
      await apiJson(`/api/admin/exams/${encodeURIComponent(exam.id)}/public`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublic: nextPub }),
      });
      const patchList = (list: ExamListSummary[]) =>
        list.map((e) => (e.id === exam.id ? { ...e, isPublic: nextPub } : e));
      setMyExams((prev) => {
        const next = patchList(prev);
        getOrCreateCache(user.id).myExams = next;
        return next;
      });
      setPublicExams((prev) => {
        const next = patchList(prev);
        getOrCreateCache(user.id).publicExams = next;
        return next;
      });
      showToast(nextPub ? 'آزمون در بانک سوالات عمومی منتشر شد.' : 'آزمون از بانک عمومی خارج (خصوصی) شد.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در تغییر وضعیت انتشار آزمون.');
    } finally {
      setTogglingPublicId(null);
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

  const handleBulkMyDelete = async () => {
    const examIds = Array.from(selectedMyIds);
    if (examIds.length === 0) return;
    setBulkBusy(true);
    setErrorMsg(null);
    try {
      const res = await apiJson<{ ok: boolean; count: number }>('/api/exams/bulk-delete', {
        method: 'POST',
        body: JSON.stringify({ examIds }),
      });
      setSelectedMyIds(new Set());
      getOrCreateCache(user.id).loadedViews.clear();
      showToast(`${toPersianDigits(String(res.count || examIds.length))} آزمون با موفقیت حذف شد.`);
      await loadData({ forceSpinner: false });
      await onRefreshUser();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در حذف گروهی آزمون‌ها.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkExamAction = async (
    targetSet: 'mine' | 'public',
    action: 'make_public' | 'make_private' | 'delete'
  ) => {
    const activeSet = targetSet === 'mine' ? selectedMyIds : selectedPublicIds;
    const examIds = Array.from(activeSet);
    if (examIds.length === 0) return;
    setBulkBusy(true);
    setErrorMsg(null);
    try {
      const res = await apiJson<{ ok: boolean; count: number }>('/api/admin/exams/bulk', {
        method: 'POST',
        body: JSON.stringify({ action, examIds }),
      });
      if (targetSet === 'mine') setSelectedMyIds(new Set());
      else setSelectedPublicIds(new Set());
      getOrCreateCache(user.id).loadedViews.clear();
      const countText = toPersianDigits(String(res.count || examIds.length));
      if (action === 'make_public') {
        showToast(`${countText} آزمون در بانک عمومی منتشر شد.`);
      } else if (action === 'make_private') {
        showToast(`${countText} آزمون از بانک عمومی خارج (خصوصی) شد.`);
      } else {
        showToast(`${countText} آزمون با موفقیت حذف شد.`);
      }
      await loadData({ forceSpinner: false });
      await onRefreshUser();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در انجام عملیات گروهی.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleCreateShare = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingShare(true);
    setErrorMsg(null);
    try {
      await apiJson('/api/shares', {
        method: 'POST',
        body: JSON.stringify({
          targetNationalCode: shareNatCode,
          scope: shareScope,
          examId: shareScope === 'exam' ? shareExamId : undefined,
        }),
      });
      setShareNatCode('');
      setShareExamId('');
      showToast('دسترسی اشتراک‌گذاری با کد ملی همکار ثبت شد.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ثبت دسترسی.');
    } finally {
      setSavingShare(false);
    }
  };

  const handleDeleteShare = async (id: string) => {
    setErrorMsg(null);
    try {
      await apiJson(`/api/shares/${encodeURIComponent(id)}`, { method: 'DELETE' });
      showToast('دسترسی همکار لغو شد.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در لغو دسترسی.');
    }
  };

  const handleFileUpload = async (filesToUpload: FileList | File[] | null) => {
    const arr = filesToUpload ? Array.from(filesToUpload) : [];
    if (arr.length === 0) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      for (const file of arr) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('خطا در خواندن فایل.'));
          reader.readAsDataURL(file);
        });
        await apiJson('/api/uploads', {
          method: 'POST',
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type,
            dataBase64: base64,
            category: file.type === 'application/pdf' ? 'document' : 'image',
          }),
        });
      }
      setSelectedFiles([]);
      showToast('فایل با موفقیت در فضای شخصی شما ذخیره شد.');
      await loadData();
      await onRefreshUser();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در آپلود فایل.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteUpload = async (id: string) => {
    setErrorMsg(null);
    try {
      await apiJson(`/api/uploads/${encodeURIComponent(id)}`, { method: 'DELETE' });
      showToast('فایل حذف و فضای آن آزاد شد.');
      await loadData();
      await onRefreshUser();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در حذف فایل.');
    }
  };

  const handleDeleteExamImage = async (asset: ExamImageAsset) => {
    const key = `${asset.examId}:${asset.sourceType}:${asset.questionId || ''}:${asset.imageId}:${asset.imageIndex}`;
    setDeletingExamImgKey(key);
    setErrorMsg(null);
    try {
      await apiJson('/api/uploads/exam-image', {
        method: 'DELETE',
        body: JSON.stringify({
          sourceType: asset.sourceType,
          examId: asset.examId,
          questionId: asset.questionId,
          imageId: asset.imageId,
          imageIndex: asset.imageIndex,
        }),
      });
      showToast(`تصویر از آزمون «${asset.examTitle}» حذف و فضای آن آزاد شد.`);
      await loadData();
      await onRefreshUser();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در حذف تصویر آزمون.');
    } finally {
      setDeletingExamImgKey(null);
    }
  };

  const mediaTeacherOptions = useMemo(
    () => [
      { value: '', label: 'همه معلمان', searchText: 'همه معلمان تمام کاربران' },
      ...mediaTeachers.map((t) => ({
        value: t.id,
        label: t.fullName,
        searchText: `${t.fullName} ${t.username || ''}`.trim(),
      })),
    ],
    [mediaTeachers]
  );

  const scopedExamImagesBytes = useMemo(
    () => examImages.reduce((sum, img) => sum + (Number(img.sizeBytes) || 0), 0),
    [examImages]
  );

  // Content fingerprint counts so reused exam images show accurate usage count
  const examImgUseCountMap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const img of examImages) {
      const fp = `${img.dataUrl.length}:${img.dataUrl.slice(0, 120)}:${img.dataUrl.slice(-40)}`;
      counts.set(fp, (counts.get(fp) || 0) + 1);
    }
    return counts;
  }, [examImages]);

  const getExamImgUseCount = useCallback(
    (img: ExamImageAsset) => {
      const fp = `${img.dataUrl.length}:${img.dataUrl.slice(0, 120)}:${img.dataUrl.slice(-40)}`;
      return examImgUseCountMap.get(fp) || 1;
    },
    [examImgUseCountMap]
  );

  // Count references of gallery uploads inside exam images (by id/url/name match)
  const uploadUseCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of uploads) {
      let count = 0;
      const needleName = (item.originalName || '').trim().toLowerCase();
      for (const img of examImages) {
        if (img.imageId && img.imageId === item.id) {
          count++;
        } else if (needleName && (img.name || '').trim().toLowerCase() === needleName) {
          count++;
        } else if (img.dataUrl && item.url && img.dataUrl.includes(item.url)) {
          count++;
        }
      }
      map.set(item.id, count);
    }
    return map;
  }, [uploads, examImages]);

  const unusedUploadsCount = useMemo(
    () => uploads.filter((u) => (uploadUseCountMap.get(u.id) || 0) === 0).length,
    [uploads, uploadUseCountMap]
  );
  const usedUploadsCount = uploads.length - unusedUploadsCount;

  const filteredExamImages = useMemo(() => {
    if (mediaUsageFilter === 'unused') return [];
    return examImages;
  }, [examImages, mediaUsageFilter]);

  const filteredUploads = useMemo(() => {
    if (mediaUsageFilter === 'unused') {
      return uploads.filter((u) => (uploadUseCountMap.get(u.id) || 0) === 0);
    }
    if (mediaUsageFilter === 'used') {
      return uploads.filter((u) => (uploadUseCountMap.get(u.id) || 0) > 0);
    }
    return uploads;
  }, [uploads, mediaUsageFilter, uploadUseCountMap]);

  const myExamsPg = usePagination(filteredMyExams, 20);
  const publicExamsPg = usePagination(filteredPublicExams, 20);
  const sharesOutPg = usePagination(sharesOut, 20);
  const sharedExamsPg = usePagination(sharedExams, 20);
  const examImgsFlatPg = usePagination(filteredExamImages, 12);
  const uploadsPg = usePagination(filteredUploads, 12);

  const toggleSelectId = (
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    id: string
  ) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllOnPage = (
    pageItems: ExamListSummary[],
    current: Set<string>,
    setter: React.Dispatch<React.SetStateAction<Set<string>>>
  ) => {
    const allSelected = pageItems.length > 0 && pageItems.every((e) => current.has(e.id));
    setter((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const e of pageItems) next.delete(e.id);
      } else {
        for (const e of pageItems) next.add(e.id);
      }
      return next;
    });
  };

  const handleCopyUploadUrl = async (item: UploadedMediaItem) => {
    const fullUrl = `${window.location.origin}${item.url}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((c) => (c === item.id ? null : c)), 1800);
    } catch {
      showToast('امکان کپی خودکار در این مرورگر نبود.');
    }
  };

  return (
    <div className="max-w-[1240px] mx-auto space-y-6">
      {errorMsg && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium"
        >
          {errorMsg}
        </div>
      )}
      {toastMsg && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ==================== 1. DASHBOARD / MY EXAMS ==================== */}
      {view === 'dashboard' && (
        <>
          {/* 3 Clean KPI Stat Cards (inspired by screenshot, zero pill clutter) */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[var(--ui-text-muted)]">آزمون‌های شخصی من</p>
                <p className="text-3xl font-extrabold font-mono-num text-[var(--ui-text)] mt-1.5">
                  {toPersianDigits(String(myExams.length))}
                </p>
                <p className="text-[11px] text-[var(--ui-text-muted)] mt-1">
                  ذخیره‌شده اختصاصی در حساب شما
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[var(--ui-surface-muted)] text-[var(--ui-primary)] flex items-center justify-center shrink-0">
                <FolderOpen className="w-5 h-5" strokeWidth={1.75} />
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[var(--ui-text-muted)]">مجموع سوالات من</p>
                <p className="text-3xl font-extrabold font-mono-num text-[var(--ui-primary)] mt-1.5">
                  {toPersianDigits(String(totalMyQuestions))}
                </p>
                <p className="text-[11px] text-[var(--ui-text-muted)] mt-1">
                  به علاوه {toPersianDigits(String(publicExams.length))} بانک سوال عمومی آماده
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[var(--ui-surface-muted)] text-[var(--ui-primary)] flex items-center justify-center shrink-0">
                <Database className="w-5 h-5" strokeWidth={1.75} />
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateView('media')}
              className="text-right rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] hover:border-[var(--ui-primary)] transition-colors p-5 flex items-center justify-between gap-4 cursor-pointer"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[var(--ui-text-muted)]">فضای آپلود شخصی</p>
                <p className="text-xl font-extrabold font-mono-num text-[var(--ui-text)] mt-1.5">
                  {formatBytesPersian(storage.usedBytes)}{' '}
                  <span className="text-xs font-medium text-[var(--ui-text-muted)]">
                    / {storage.isUnlimited ? 'نامحدود' : formatBytesPersian(storage.quotaBytes)}
                  </span>
                </p>
                <div className="mt-2.5 h-1.5 w-full rounded-full bg-[var(--ui-surface-muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${storagePercent}%`,
                      backgroundColor: storagePercent > 85 ? '#dc2626' : 'var(--ui-primary)',
                    }}
                  />
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-[var(--ui-surface-muted)] text-[var(--ui-primary)] flex items-center justify-center shrink-0">
                <HardDrive className="w-5 h-5" strokeWidth={1.75} />
              </div>
            </button>
          </section>

          {/* Quick Create Exam Strip (clean 1-level surface inspired by screenshot middle strip) */}
          <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[var(--ui-text)]">ایجاد آزمون اختصاصی جدید</h2>
                <p className="text-xs text-[var(--ui-text-muted)] mt-0.5">
                  آزمون‌های جدید فقط در حساب کاربری شما ذخیره می‌شوند و می‌توانید هر زمان آن‌ها را با همکاران به اشتراک بگذارید.
                </p>
              </div>
              <span className="text-xs text-[var(--ui-text-muted)] font-mono-num">
                {toPersianDigits(String(sharesOut.length))} همکار متصل · {toPersianDigits(String(sharedExams.length))} آزمون اشتراکی
              </span>
            </div>

            <form onSubmit={handleCreateExam} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <input
                type="text"
                value={newExamTitle}
                onChange={(e) => setNewExamTitle(e.target.value)}
                placeholder="عنوان آزمون جدید (مثلاً امتحان نوبت اول زبان دهم — دی ۱۴۰۵)..."
                required
                className="sm:col-span-6 px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
              />
              <input
                type="text"
                value={newExamCourse}
                onChange={(e) => setNewExamCourse(e.target.value)}
                placeholder="نام درس (اختیاری)"
                className="sm:col-span-3 px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
              />
              <button
                type="submit"
                disabled={creatingExam}
                className="sm:col-span-3 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
              >
                {creatingExam ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                <span>ساخت آزمون جدید</span>
              </button>
              <div className="sm:col-span-4">
                <StyledSelect
                  value={newExamGrade}
                  onChange={setNewExamGrade}
                  options={[
                    { value: '', label: 'مقطع / پایه (اول تا دوازدهم)' },
                    ...EXAM_GRADE_OPTIONS.map((g) => ({ value: g, label: `پایه ${g}` })),
                  ]}
                  ariaLabel="انتخاب مقطع آزمون جدید"
                  className="rounded-xl py-2 px-3 w-full"
                />
              </div>
              <div className="sm:col-span-4">
                <StyledSelect
                  value={newExamTerm}
                  onChange={setNewExamTerm}
                  options={[
                    { value: '', label: 'نوع آزمون (مستمر / پایانی / شهریور)' },
                    ...EXAM_TERM_OPTIONS.map((t) => ({ value: t, label: t })),
                  ]}
                  ariaLabel="انتخاب نوع آزمون جدید"
                  className="rounded-xl py-2 px-3 w-full"
                />
              </div>
              <div className="sm:col-span-4">
                <StyledSelect
                  value={newExamTrack}
                  onChange={setNewExamTrack}
                  options={[
                    { value: '', label: 'دوره / رشته (دبستان / متوسطه / هنرستان)' },
                    ...EXAM_TRACK_OPTIONS.map((tr) => ({ value: tr, label: tr })),
                  ]}
                  ariaLabel="انتخاب دوره یا رشته آزمون جدید"
                  className="rounded-xl py-2 px-3 w-full"
                />
              </div>
            </form>
          </section>

          {/* My Personal Exams List (Strictly Personal, Compact Table + Multi-select + PDF/DOCX) */}
          <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[var(--ui-text)]">
                  آزمون‌های شخصی من ({toPersianDigits(String(filteredMyExams.length))})
                </h2>
                <p className="text-xs text-[var(--ui-text-muted)] mt-0.5">
                  آزمون‌های شخصی شما با قابلیت ویرایش کامل، خروجی PDF و Word و اشتراک‌گذاری (آزمون‌های همکاران و سایر طراحان در بخش بانک سوالات عمومی نمایش داده می‌شوند)
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-[var(--ui-text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجو در نام آزمون یا درس..."
                  className="w-full pr-9 pl-3 py-2 text-xs rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </div>
            </div>

            {selectedMyIds.size > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-sky-50 border border-sky-200">
                <span className="text-xs font-extrabold text-sky-900 font-mono-num">
                  {toPersianDigits(String(selectedMyIds.size))} آزمون انتخاب شده
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {user.role === 'super_admin' && (
                    <>
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => void handleBulkExamAction('mine', 'make_public')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>عمومی کردن انتخاب‌شده‌ها</span>
                      </button>
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => void handleBulkExamAction('mine', 'make_private')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--ui-text)] bg-[var(--ui-surface)] border border-[var(--ui-border-strong)] hover:bg-[var(--ui-surface-muted)] disabled:opacity-50 cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>خصوصی کردن</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() =>
                      setConfirmAction({
                        title: `حذف گروهی ${toPersianDigits(String(selectedMyIds.size))} آزمون؟`,
                        description:
                          'تمام آزمون‌های انتخاب‌شده به همراه سوالات و تصاویر آن‌ها به‌صورت کامل حذف می‌شوند و قابل بازگشت نیستند.',
                        confirmLabel: 'حذف انتخاب‌شده‌ها',
                        onConfirm: () =>
                          user.role === 'super_admin'
                            ? handleBulkExamAction('mine', 'delete')
                            : handleBulkMyDelete(),
                      })
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف انتخاب‌شده‌ها</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedMyIds(new Set())}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] cursor-pointer"
                  >
                    لغو انتخاب
                  </button>
                </div>
              </div>
            )}

            {loading ? (
              <div className="space-y-2.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div
                    key={n}
                    className="h-14 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] animate-pulse"
                  />
                ))}
              </div>
            ) : filteredMyExams.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--ui-border-strong)] p-8 text-center space-y-3">
                <BookOpen className="w-9 h-9 mx-auto text-[var(--ui-primary)] opacity-75" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[var(--ui-text)]">
                    {searchQuery ? 'آزمونی با این عبارت یافت نشد.' : 'هنوز آزمون شخصی نساخته‌اید'}
                  </p>
                  <p className="text-xs text-[var(--ui-text-muted)]">
                    می‌توانید از فرم بالا اولین آزمون خود را بسازید یا از بانک سوالات عمومی سامانه یک آزمون آماده کپی کنید.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigateView('public-bank')}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-sky-700 hover:bg-sky-800 transition-colors cursor-pointer"
                  >
                    <Globe className="w-4 h-4" />
                    <span>مشاهده بانک سوالات عمومی ({toPersianDigits(String(publicExams.length))})</span>
                  </button>
                </div>
              </div>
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
                              myExamsPg.pageItems.length > 0 &&
                              myExamsPg.pageItems.every((e) => selectedMyIds.has(e.id))
                            }
                            onChange={() =>
                              toggleSelectAllOnPage(myExamsPg.pageItems, selectedMyIds, setSelectedMyIds)
                            }
                            className="w-4 h-4 accent-sky-700 cursor-pointer"
                          />
                        </th>
                        <th className="py-3 px-2 w-10 text-center font-bold">#</th>
                        <th className="py-3 px-3 font-bold">عنوان و مشخصات آزمون</th>
                        <th className="py-3 px-3 font-bold whitespace-nowrap">سوال / تاریخ</th>
                        <th className="py-3 px-3 font-bold whitespace-nowrap">وضعیت</th>
                        <th className="py-3 px-3 font-bold text-left whitespace-nowrap">عملیات و خروجی</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--ui-border)]">
                      {myExamsPg.pageItems.map((exam, idx) => {
                        const isChecked = selectedMyIds.has(exam.id);
                        const isExportingPdf = exportingRowKey === `${exam.id}:pdf`;
                        const isExportingDocx = exportingRowKey === `${exam.id}:docx`;
                        return (
                          <tr
                            key={exam.id}
                            className={`transition-colors ${
                              isChecked
                                ? 'bg-sky-50/70'
                                : user.role === 'super_admin' && !exam.isPublic
                                  ? 'bg-amber-50/25 hover:bg-amber-50/45'
                                  : 'hover:bg-[var(--ui-surface-muted)]/45'
                            }`}
                          >
                            <td className="py-3 px-3 text-center">
                              <input
                                type="checkbox"
                                aria-label={`انتخاب ${exam.title}`}
                                checked={isChecked}
                                onChange={() => toggleSelectId(setSelectedMyIds, exam.id)}
                                className="w-4 h-4 accent-sky-700 cursor-pointer"
                              />
                            </td>
                            <td className="py-3 px-2 text-center font-mono-num font-bold text-[var(--ui-text-muted)]">
                              {toPersianDigits(String(myExamsPg.startIndex + idx + 1))}
                            </td>
                            <td className="py-3 px-3 min-w-[240px]">
                              {renamingExamId === exam.id ? (
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    void handleSaveRenameExam(exam.id);
                                  }}
                                  className="flex flex-wrap items-center gap-1.5"
                                >
                                  <input
                                    type="text"
                                    value={renameExamDraft}
                                    onChange={(e) => setRenameExamDraft(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Escape') setRenamingExamId(null);
                                    }}
                                    autoFocus
                                    maxLength={160}
                                    placeholder="نام جدید آزمون..."
                                    className="flex-1 min-w-[160px] px-2.5 py-1 text-xs font-bold rounded-lg border border-sky-400 bg-[var(--ui-surface)] text-[var(--ui-text)] focus:outline-none focus:ring-2 focus:ring-sky-200"
                                  />
                                  <button
                                    type="submit"
                                    disabled={savingRename || !renameExamDraft.trim()}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>ذخیره</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setRenamingExamId(null)}
                                    className="inline-flex items-center px-2 py-1 rounded-lg text-xs font-medium bg-[var(--ui-surface-muted)] text-[var(--ui-text)] cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </form>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onOpenExamInBuilder(exam.id)}
                                    className="text-right font-bold text-sm text-[var(--ui-text)] hover:text-[var(--ui-primary)] transition-colors cursor-pointer"
                                  >
                                    {formatPersianTitleDigits(exam.title)}
                                  </button>
                                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ui-text-muted)] mt-1">
                                    <span>{exam.courseName || 'عمومی'}</span>
                                    {exam.examGrade && (
                                      <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-semibold">
                                        پایه {exam.examGrade}
                                      </span>
                                    )}
                                    {exam.examTerm && (
                                      <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-semibold">
                                        {exam.examTerm}
                                      </span>
                                    )}
                                    {exam.examTrack && (
                                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
                                        {exam.examTrack}
                                      </span>
                                    )}
                                  </div>
                                </>
                              )}
                            </td>
                            <td className="py-3 px-3 font-mono-num whitespace-nowrap">
                              <div className="font-bold text-[var(--ui-text)]">
                                {toPersianDigits(String(exam.questionCount))} سوال
                              </div>
                              {exam.updatedAt && (
                                <div className="text-[11px] text-[var(--ui-text-muted)] mt-0.5">
                                  {formatJalaliDateShort(exam.updatedAt)}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                  exam.isPublic
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-slate-100 text-slate-700 border-slate-200'
                                }`}
                              >
                                {exam.isPublic ? 'عمومی' : 'شخصی'}
                              </span>
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="flex items-center justify-end gap-1.5 flex-nowrap">
                                <ActionIconBtn
                                  tip="طراحی و ویرایش سوال"
                                  tone="primary"
                                  onClick={() => onOpenExamInBuilder(exam.id)}
                                >
                                  <PenTool className="w-3.5 h-3.5" strokeWidth={1.85} />
                                </ActionIconBtn>
                                <ActionIconBtn
                                  tip="دانلود خروجی Word (.docx)"
                                  tone="sky"
                                  disabled={Boolean(exportingRowKey)}
                                  onClick={() => void handleExportRow(exam, 'docx')}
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
                                  onClick={() => void handleExportRow(exam, 'pdf')}
                                >
                                  {isExportingPdf ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <PdfIcon className="w-4 h-4" />
                                  )}
                                </ActionIconBtn>
                                <ActionIconBtn
                                  tip="تغییر نام آزمون"
                                  tone="neutral"
                                  onClick={() => {
                                    setRenamingExamId(exam.id);
                                    setRenameExamDraft(exam.title);
                                  }}
                                >
                                  <Pencil className="w-3.5 h-3.5" strokeWidth={1.85} />
                                </ActionIconBtn>
                                {user.role === 'super_admin' && (
                                  <ActionIconBtn
                                    tip={exam.isPublic ? 'خصوصی کردن آزمون' : 'انتشار در بانک عمومی'}
                                    tone={exam.isPublic ? 'amber' : 'emerald'}
                                    disabled={togglingPublicId === exam.id}
                                    onClick={() => void handleToggleExamPublic(exam)}
                                  >
                                    {togglingPublicId === exam.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : exam.isPublic ? (
                                      <Lock className="w-3.5 h-3.5" strokeWidth={1.85} />
                                    ) : (
                                      <Globe className="w-3.5 h-3.5" strokeWidth={1.85} />
                                    )}
                                  </ActionIconBtn>
                                )}
                                <ActionIconBtn
                                  tip="کپی آزمون در حساب من"
                                  tone="neutral"
                                  disabled={cloningId === exam.id}
                                  onClick={() => handleCloneExam(exam)}
                                >
                                  {cloningId === exam.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" strokeWidth={1.85} />
                                  )}
                                </ActionIconBtn>
                                <ActionIconBtn
                                  tip="اشتراک‌گذاری با همکار"
                                  tone="neutral"
                                  onClick={() => {
                                    setShareScope('exam');
                                    setShareExamId(exam.id);
                                    onNavigateView('colleagues');
                                  }}
                                >
                                  <Share2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                                </ActionIconBtn>
                                <ActionIconBtn
                                  tip="حذف آزمون"
                                  tone="rose"
                                  onClick={() =>
                                    setConfirmAction({
                                      title: `حذف آزمون «${formatPersianTitleDigits(exam.title)}»؟`,
                                      description:
                                        'تمام سوالات، تصاویر و تنظیمات ثبت‌شده در این آزمون به‌طور کامل حذف خواهند شد و این عملیات قابل بازگشت نیست.',
                                      confirmLabel: 'حذف آزمون',
                                      onConfirm: () => handleDeleteExam(exam),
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
                  totalItems={myExamsPg.totalItems}
                  page={myExamsPg.page}
                  pageSize={myExamsPg.pageSize}
                  onPageChange={myExamsPg.setPage}
                  onPageSizeChange={myExamsPg.setPageSize}
                  itemLabel="آزمون"
                />
              </div>
            )}
          </section>
        </>
      )}

      {/* ==================== 2. PUBLIC QUESTION BANK ==================== */}
      {view === 'public-bank' && (
        <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 sm:p-6 space-y-5">
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[var(--ui-text)]">
                  بانک سوالات عمومی سامانه ({toPersianDigits(String(filteredPublicExams.length))} آزمون آماده)
                </h2>
                <p className="text-xs text-[var(--ui-text-muted)] mt-1">
                  تمام کاربران سامانه به این بانک‌های سوال عمومی سایر طراحان دسترسی دارند و می‌توانند از سوالات و خروجی PDF و Word آن‌ها استفاده کنند.
                </p>
              </div>
              <StyledSelect
                value={publicSort}
                onChange={(v) => setPublicSort(v as 'most_used' | 'most_questions' | 'newest' | 'teacher_name')}
                options={[
                  { value: 'most_used', label: 'مرتب‌سازی: پراستفاده‌ترین' },
                  { value: 'most_questions', label: 'مرتب‌سازی: بیشترین سوال' },
                  { value: 'teacher_name', label: 'مرتب‌سازی: نام معلم' },
                  { value: 'newest', label: 'مرتب‌سازی: جدیدترین' },
                ]}
                ariaLabel="مرتب‌سازی بانک سوالات عمومی"
                className="rounded-xl py-2 px-3 min-w-[195px]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl bg-[var(--ui-surface-muted)] border border-[var(--ui-border)]">
              <div className="relative flex-1 min-w-[175px]">
                <Search className="w-3.5 h-3.5 text-[var(--ui-text-muted)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجو در نام آزمون، درس، طراح..."
                  className="w-full h-[34px] pr-8 pl-2.5 text-xs rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)]"
                />
              </div>
              <div className="min-w-[155px] flex-[0_1_175px]">
                <StyledSelect
                  value={publicTeacherFilter}
                  onChange={setPublicTeacherFilter}
                  options={publicTeacherOptions}
                  searchable
                  ariaLabel="فیلتر و جستجوی معلم"
                  className="rounded-lg py-1.5 px-2.5 h-[34px] text-xs w-full"
                />
              </div>
              <div className="min-w-[115px] flex-[0_1_125px]">
                <StyledSelect
                  value={publicGradeFilter}
                  onChange={setPublicGradeFilter}
                  options={[
                    { value: '', label: 'همه مقاطع' },
                    ...EXAM_GRADE_OPTIONS.map((g) => ({ value: g, label: `پایه ${g}` })),
                  ]}
                  ariaLabel="فیلتر مقطع"
                  className="rounded-lg py-1.5 px-2.5 h-[34px] text-xs w-full"
                />
              </div>
              <div className="min-w-[118px] flex-[0_1_130px]">
                <StyledSelect
                  value={publicTermFilter}
                  onChange={setPublicTermFilter}
                  options={[
                    { value: '', label: 'نوع آزمون' },
                    ...EXAM_TERM_OPTIONS.map((t) => ({ value: t, label: t })),
                  ]}
                  ariaLabel="فیلتر نوع آزمون"
                  className="rounded-lg py-1.5 px-2.5 h-[34px] text-xs w-full"
                />
              </div>
              <div className="min-w-[128px] flex-[0_1_142px]">
                <StyledSelect
                  value={publicTrackFilter}
                  onChange={setPublicTrackFilter}
                  options={[
                    { value: '', label: 'دوره و رشته' },
                    ...EXAM_TRACK_OPTIONS.map((tr) => ({ value: tr, label: tr })),
                  ]}
                  ariaLabel="فیلتر دوره یا رشته"
                  className="rounded-lg py-1.5 px-2.5 h-[34px] text-xs w-full"
                />
              </div>
              {user.role === 'super_admin' && (
                <div className="min-w-[115px] flex-[0_1_128px]">
                  <StyledSelect
                    value={publicVisFilter}
                    onChange={(v) => setPublicVisFilter(v as 'all' | 'others' | 'public' | 'private')}
                    options={[
                      { value: 'all', label: 'همه وضعیت‌ها' },
                      { value: 'others', label: 'فقط دیگران' },
                      { value: 'public', label: 'فقط عمومی' },
                      { value: 'private', label: 'فقط خصوصی' },
                    ]}
                    ariaLabel="فیلتر وضعیت نمایش بانک"
                    className="rounded-lg py-1.5 px-2.5 h-[34px] text-xs w-full"
                  />
                </div>
              )}
              {(searchQuery || publicTeacherFilter || publicGradeFilter || publicTermFilter || publicTrackFilter || publicVisFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setPublicTeacherFilter('');
                    setPublicGradeFilter('');
                    setPublicTermFilter('');
                    setPublicTrackFilter('');
                    setPublicVisFilter('all');
                  }}
                  title="پاک کردن فیلترها"
                  className="inline-flex items-center gap-1 h-[34px] px-2.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 whitespace-nowrap cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>پاک</span>
                </button>
              )}
            </div>
          </div>

          {user.role === 'super_admin' && selectedPublicIds.size > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-sky-50 border border-sky-200">
              <span className="text-xs font-extrabold text-sky-900 font-mono-num">
                {toPersianDigits(String(selectedPublicIds.size))} آزمون انتخاب شده
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void handleBulkExamAction('public', 'make_public')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>عمومی کردن انتخاب‌شده‌ها</span>
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void handleBulkExamAction('public', 'make_private')}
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
                      title: `حذف گروهی ${toPersianDigits(String(selectedPublicIds.size))} بانک سوال؟`,
                      description:
                        'تمام آزمون‌های انتخاب‌شده به همراه سوالات و تصاویر آن‌ها به‌صورت کامل حذف خواهند شد و قابل بازگشت نیستند.',
                      confirmLabel: 'حذف انتخاب‌شده‌ها',
                      onConfirm: () => handleBulkExamAction('public', 'delete'),
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف انتخاب‌شده‌ها</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPublicIds(new Set())}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] cursor-pointer"
                >
                  لغو انتخاب
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className="h-14 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] animate-pulse"
                />
              ))}
            </div>
          ) : filteredPublicExams.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--ui-border-strong)] p-8 text-center text-sm text-[var(--ui-text-muted)]">
              بانک سوال عمومی با این جستجو یافت نشد.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-[var(--ui-border)] overflow-x-auto">
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)]">
                      {user.role === 'super_admin' && (
                        <th className="py-3 px-3 w-9 text-center">
                          <input
                            type="checkbox"
                            aria-label="انتخاب همه آزمون‌های این صفحه"
                            checked={
                              publicExamsPg.pageItems.length > 0 &&
                              publicExamsPg.pageItems.every((e) => selectedPublicIds.has(e.id))
                            }
                            onChange={() =>
                              toggleSelectAllOnPage(
                                publicExamsPg.pageItems,
                                selectedPublicIds,
                                setSelectedPublicIds
                              )
                            }
                            className="w-4 h-4 accent-sky-700 cursor-pointer"
                          />
                        </th>
                      )}
                      <th className="py-3 px-2 w-10 text-center font-bold">#</th>
                      <th className="py-3 px-3 font-bold">عنوان و مشخصات آزمون</th>
                      <th className="py-3 px-3 font-bold whitespace-nowrap">منتشرکننده</th>
                      <th className="py-3 px-3 font-bold whitespace-nowrap">سوال / استفاده</th>
                      {user.role === 'super_admin' && (
                        <th className="py-3 px-3 font-bold whitespace-nowrap">وضعیت</th>
                      )}
                      <th className="py-3 px-3 font-bold text-left whitespace-nowrap">عملیات و خروجی</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ui-border)]">
                    {publicExamsPg.pageItems.map((exam, idx) => {
                      const isSitePublisher = exam.ownerRole === 'super_admin';
                      const publisherName = isSitePublisher ? 'سایت طراح سوال' : exam.ownerName;
                      const ownerPlanLabel = isSitePublisher
                        ? 'سایت طراح سوال'
                        : exam.ownerPlan === 'vip'
                          ? 'پلن ویژه'
                          : exam.ownerPlan === 'pro'
                            ? 'پلن حرفه‌ای'
                            : 'معلم عادی';
                      const isChecked = selectedPublicIds.has(exam.id);
                      const isExportingPdf = exportingRowKey === `${exam.id}:pdf`;
                      const isExportingDocx = exportingRowKey === `${exam.id}:docx`;
                      return (
                        <tr
                          key={exam.id}
                          className={`transition-colors ${
                            isChecked
                              ? 'bg-sky-50/70'
                              : user.role === 'super_admin' && !exam.isPublic
                                ? 'bg-amber-50/25 hover:bg-amber-50/45'
                                : 'hover:bg-[var(--ui-surface-muted)]/45'
                          }`}
                        >
                          {user.role === 'super_admin' && (
                            <td className="py-3 px-3 text-center">
                              <input
                                type="checkbox"
                                aria-label={`انتخاب ${exam.title}`}
                                checked={isChecked}
                                onChange={() => toggleSelectId(setSelectedPublicIds, exam.id)}
                                className="w-4 h-4 accent-sky-700 cursor-pointer"
                              />
                            </td>
                          )}
                          <td className="py-3 px-2 text-center font-mono-num font-bold text-[var(--ui-text-muted)]">
                            {toPersianDigits(String(publicExamsPg.startIndex + idx + 1))}
                          </td>
                          <td className="py-3 px-3 min-w-[240px]">
                            <button
                              type="button"
                              onClick={() =>
                                user.role === 'super_admin' || exam.ownerUserId === user.id
                                  ? onOpenExamInBuilder(exam.id)
                                  : (onOpenExamInBank ?? onOpenExamInBuilder)(exam.id)
                              }
                              className="text-right font-bold text-sm text-[var(--ui-text)] hover:text-[var(--ui-primary)] transition-colors cursor-pointer"
                            >
                              {formatPersianTitleDigits(exam.title)}
                            </button>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ui-text-muted)] mt-1">
                              <span>{exam.courseName || 'عمومی'}</span>
                              {exam.examGrade && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-semibold">
                                  پایه {exam.examGrade}
                                </span>
                              )}
                              {exam.examTerm && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 font-semibold">
                                  {exam.examTerm}
                                </span>
                              )}
                              {exam.examTrack && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-semibold">
                                  {exam.examTrack}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-semibold text-[var(--ui-text)]">{publisherName}</div>
                            <div className="text-[11px] text-[var(--ui-primary)]">{ownerPlanLabel}</div>
                          </td>
                          <td className="py-3 px-3 font-mono-num whitespace-nowrap">
                            <div className="font-bold text-[var(--ui-text)]">
                              {toPersianDigits(String(exam.questionCount))} سوال
                            </div>
                            <div className="text-[11px] text-[var(--ui-text-muted)] mt-0.5">
                              {toPersianDigits(String(exam.usageCount ?? 0))} بار استفاده
                            </div>
                          </td>
                          {user.role === 'super_admin' && (
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                  exam.isPublic
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {exam.isPublic ? 'عمومی' : 'خصوصی'}
                              </span>
                            </td>
                          )}
                          <td className="py-3.5 px-3">
                            <div className="flex items-center justify-end gap-1.5 flex-nowrap">
                              {user.role === 'super_admin' || exam.ownerUserId === user.id ? (
                                <ActionIconBtn
                                  tip="استفاده و ویرایش آزمون"
                                  tone="primary"
                                  onClick={() => onOpenExamInBuilder(exam.id)}
                                >
                                  <PenTool className="w-3.5 h-3.5" strokeWidth={1.85} />
                                </ActionIconBtn>
                              ) : (
                                <ActionIconBtn
                                  tip="استفاده در بانک سوالات"
                                  tone="primary"
                                  onClick={() => (onOpenExamInBank ?? onOpenExamInBuilder)(exam.id)}
                                >
                                  <BookOpen className="w-3.5 h-3.5" strokeWidth={1.85} />
                                </ActionIconBtn>
                              )}
                              <ActionIconBtn
                                tip="کپی در آزمون‌های من"
                                tone="neutral"
                                disabled={cloningId === exam.id}
                                onClick={() => handleCloneExam(exam)}
                              >
                                {cloningId === exam.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" strokeWidth={1.85} />
                                )}
                              </ActionIconBtn>
                              <ActionIconBtn
                                tip="دانلود خروجی Word (.docx)"
                                tone="sky"
                                disabled={Boolean(exportingRowKey)}
                                onClick={() => void handleExportRow(exam, 'docx')}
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
                                onClick={() => void handleExportRow(exam, 'pdf')}
                              >
                                {isExportingPdf ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <PdfIcon className="w-4 h-4" />
                                )}
                              </ActionIconBtn>
                              {user.role === 'super_admin' && (
                                <>
                                  <ActionIconBtn
                                    tip={exam.isPublic ? 'خصوصی کردن آزمون' : 'عمومی کردن آزمون'}
                                    tone={exam.isPublic ? 'amber' : 'emerald'}
                                    disabled={togglingPublicId === exam.id}
                                    onClick={() => void handleToggleExamPublic(exam)}
                                  >
                                    {togglingPublicId === exam.id ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : exam.isPublic ? (
                                      <Lock className="w-3.5 h-3.5" strokeWidth={1.85} />
                                    ) : (
                                      <Globe className="w-3.5 h-3.5" strokeWidth={1.85} />
                                    )}
                                  </ActionIconBtn>
                                  <ActionIconBtn
                                    tip="حذف از بانک سوالات"
                                    tone="rose"
                                    onClick={() =>
                                      setConfirmAction({
                                        title: `حذف بانک سوال «${formatPersianTitleDigits(exam.title)}»؟`,
                                        description:
                                          'این بانک سوال عمومی به همراه تمام سوالات آن برای همه کاربران حذف خواهد شد و این عملیات قابل بازگشت نیست.',
                                        confirmLabel: 'حذف بانک سوال',
                                        onConfirm: () => handleDeleteExam(exam),
                                      })
                                    }
                                  >
                                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                                  </ActionIconBtn>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                totalItems={publicExamsPg.totalItems}
                page={publicExamsPg.page}
                pageSize={publicExamsPg.pageSize}
                onPageChange={publicExamsPg.setPage}
                onPageSizeChange={publicExamsPg.setPageSize}
                itemLabel="بانک سوال"
              />
            </div>
          )}
        </section>
      )}

      {/* ==================== 3. COLLEAGUE SHARING BY NATIONAL CODE ==================== */}
      {view === 'colleagues' && (
        <div className="space-y-6">
          {!user.nationalCode && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
              <span>
                برای اینکه همکاران بتوانند آزمون‌های خود را با شما به اشتراک بگذارند، ابتدا <strong>کد ملی ۱۰ رقمی</strong> خود را در پروفایل ثبت کنید.
              </span>
              <button
                type="button"
                onClick={() => onNavigateView('profile')}
                className="px-3.5 py-1.5 rounded-lg font-bold bg-amber-700 text-white hover:bg-amber-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                ثبت کد ملی در پروفایل
              </button>
            </div>
          )}

          {/* Share Form */}
          <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-extrabold text-[var(--ui-text)]">
                اعطای دسترسی به همکار با کد ملی
              </h2>
              <p className="text-xs text-[var(--ui-text-muted)] mt-1">
                با وارد کردن کد ملی همکار، می‌توانید اجازه دسترسی به کل بانک سوالات خود یا فقط یکی از آزمون‌هایتان را بدهید.
              </p>
            </div>

            <form onSubmit={handleCreateShare} className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
              <div className="md:col-span-3">
                <label className="block text-xs font-bold text-[var(--ui-text)] mb-1.5">
                  کد ملی همکار (۱۰ رقم)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={shareNatCode}
                  onChange={(e) => setShareNatCode(e.target.value)}
                  placeholder="0012345678"
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-mono-num text-left"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-bold text-[var(--ui-text)] mb-1.5">
                  محدوده دسترسی
                </label>
                <StyledSelect
                  value={shareScope}
                  onChange={(v) => setShareScope(v === 'exam' ? 'exam' : 'all')}
                  options={[
                    { value: 'all', label: 'تمام آزمون‌ها و سوالات من' },
                    { value: 'exam', label: 'فقط یک آزمون مشخص' },
                  ]}
                  ariaLabel="محدوده دسترسی"
                  className="w-full py-2.5 px-3.5 text-sm rounded-xl"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-bold text-[var(--ui-text)] mb-1.5">
                  انتخاب آزمون {shareScope === 'all' ? '(برای حالت کل آزمون‌ها نیاز نیست)' : '*'}
                </label>
                {shareScope === 'exam' ? (
                  <StyledSelect
                    value={shareExamId}
                    onChange={(v) => setShareExamId(v)}
                    options={[
                      { value: '', label: 'انتخاب آزمون...' },
                      ...myExams.map((ex) => ({
                        value: ex.id,
                        label: `${formatPersianTitleDigits(ex.title)} (${toPersianDigits(String(ex.questionCount))} سوال)`,
                      })),
                    ]}
                    ariaLabel="انتخاب آزمون"
                    className="w-full py-2.5 px-3.5 text-sm rounded-xl"
                  />
                ) : (
                  <div className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)] opacity-70 select-none">
                    همه آزمون‌های شما به اشتراک گذاشته می‌شود
                  </div>
                )}
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={savingShare}
                  className="w-full py-2.5 px-4 rounded-xl text-sm font-bold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  {savingShare ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
                  <span>ثبت دسترسی</span>
                </button>
              </div>
            </form>
          </section>

          {/* Outgoing & Incoming Grids */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[var(--ui-text)]">
                  دسترسی‌هایی که من به همکاران داده‌ام
                </h3>
                <span className="text-xs font-mono-num text-[var(--ui-text-muted)]">
                  {toPersianDigits(String(sharesOut.length))} مورد
                </span>
              </div>

              {sharesOut.length === 0 ? (
                <p className="text-xs text-[var(--ui-text-muted)] py-6 text-center">
                  هنوز هیچ دسترسی اشتراک‌گذاری برای همکاران ثبت نکرده‌اید.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="divide-y divide-[var(--ui-border)]">
                    {sharesOutPg.pageItems.map((s) => (
                      <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[var(--ui-text)] truncate">
                            {s.targetUserName}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--ui-text-muted)] mt-0.5">
                            <span className="font-mono-num" dir="ltr">
                              کد ملی: {toPersianDigits(s.targetNationalCode)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {s.scope === 'all' ? 'همه آزمون‌های من' : `آزمون: ${s.examTitle || 'مشخص'}`}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({
                              title: `لغو دسترسی همکار «${s.targetUserName}»؟`,
                              description:
                                'پس از لغو دسترسی، این همکار دیگر نمی‌تواند آزمون‌های اشتراکی شما را مشاهده یا استفاده کند.',
                              confirmLabel: 'لغو دسترسی',
                              onConfirm: () => handleDeleteShare(s.id),
                            })
                          }
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          لغو دسترسی
                        </button>
                      </div>
                    ))}
                  </div>
                  <PaginationBar
                    totalItems={sharesOutPg.totalItems}
                    page={sharesOutPg.page}
                    pageSize={sharesOutPg.pageSize}
                    onPageChange={sharesOutPg.setPage}
                    onPageSizeChange={sharesOutPg.setPageSize}
                    itemLabel="همکار"
                    compact
                  />
                </div>
              )}
            </section>

            <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[var(--ui-text)]">
                  آزمون‌های اشتراکی همکاران با من
                </h3>
                <span className="text-xs font-mono-num text-[var(--ui-text-muted)]">
                  {toPersianDigits(String(sharedExams.length))} آزمون
                </span>
              </div>

              {sharedExams.length === 0 ? (
                <p className="text-xs text-[var(--ui-text-muted)] py-6 text-center">
                  {sharesIn.length === 0
                    ? 'فعلاً هیچ همکاری آزمونی را با کد ملی شما به اشتراک نگذاشته است.'
                    : 'همکار متصل‌شده هنوز آزمونی ایجاد نکرده است.'}
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="divide-y divide-[var(--ui-border)]">
                    {sharedExamsPg.pageItems.map((ex) => (
                      <div key={ex.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[var(--ui-text)] truncate">{formatPersianTitleDigits(ex.title)}</p>
                          <div className="flex items-center gap-1.5 text-xs text-[var(--ui-text-muted)] mt-0.5">
                            <span>همکار: {ex.sharedByName || ex.ownerName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">
                              {toPersianDigits(String(ex.questionCount))} سوال
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => (onOpenExamInBank ?? onOpenExamInBuilder)(ex.id)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--ui-surface-muted)] hover:bg-[var(--ui-surface-hover)] text-[var(--ui-text)] cursor-pointer"
                          >
                            استفاده در بانک سوالات
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCloneExam(ex)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-sky-700 hover:bg-sky-800 cursor-pointer"
                          >
                            کپی در آزمون‌های من
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <PaginationBar
                    totalItems={sharedExamsPg.totalItems}
                    page={sharedExamsPg.page}
                    pageSize={sharedExamsPg.pageSize}
                    onPageChange={sharedExamsPg.setPage}
                    onPageSizeChange={sharedExamsPg.setPageSize}
                    itemLabel="آزمون"
                    compact
                  />
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ==================== 4. FILES & EXAM IMAGES ==================== */}
      {view === 'media' && (
        <div className="space-y-6">
          <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 sm:p-6 space-y-4">
            <div className="space-y-3">
              <div>
                <h2 className="text-lg font-extrabold text-[var(--ui-text)]">مدیریت فایل‌ها و تصاویر آزمون‌ها</h2>
                <p className="text-xs text-[var(--ui-text-muted)] mt-1">
                  مجموع فایل‌های آپلودشده و تصاویری که داخل سوالات آزمون‌هایتان قرار داده‌اید در این بخش نمایش داده می‌شود و هر زمان می‌توانید آن‌ها را حذف کنید.
                </p>
              </div>

              {/* Custom Persian File Chooser Bar */}
              <div className="space-y-1.5 pt-2 border-t border-[var(--ui-border)]">
                <label className="block text-xs font-semibold text-[var(--ui-text-muted)]">
                  انتخاب تصویر (PNG, JPG, WebP, GIF) یا فایل PDF (حداکثر ۱۰ مگابایت)
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = e.target.files ? Array.from(e.target.files) : [];
                      setSelectedFiles(files);
                    }}
                  />
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    className="flex-1 min-w-0 flex items-center gap-3 p-1.5 rounded-xl border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] hover:border-[var(--ui-primary)] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-[var(--ui-primary-soft)] text-[var(--ui-primary)] whitespace-nowrap shrink-0">
                      <FolderOpen className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>انتخاب فایل</span>
                    </span>
                    <span className="text-xs truncate text-[var(--ui-text-muted)] flex-1">
                      {selectedFiles.length === 0 ? (
                        'فایلی انتخاب نشده است'
                      ) : selectedFiles.length === 1 ? (
                        <span className="text-[var(--ui-text)] font-semibold">
                          {selectedFiles[0].name}{' '}
                          <span className="text-[var(--ui-text-muted)] font-normal font-mono-num">
                            ({formatBytesPersian(selectedFiles[0].size)})
                          </span>
                        </span>
                      ) : (
                        <span className="text-[var(--ui-text)] font-semibold font-mono-num">
                          {toPersianDigits(String(selectedFiles.length))} فایل انتخاب شده است
                        </span>
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => {
                      if (selectedFiles.length > 0) {
                        void handleFileUpload(selectedFiles);
                      } else {
                        fileInputRef.current?.click();
                      }
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[var(--ui-primary)] hover:bg-[var(--ui-primary-hover)] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" strokeWidth={1.75} />}
                    <span>{selectedFiles.length > 0 ? 'شروع آپلود فایل' : 'آپلود فایل جدید'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Quota progress bar */}
            <div className="space-y-2 pt-2 border-t border-[var(--ui-border)]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[var(--ui-text)] font-mono-num">
                  {storage.isUnlimited
                    ? `شما ${formatBytesPersian(storage.usedBytes)} استفاده کرده‌اید (فضای نامحدود مدیر کل)`
                    : `شما ${formatBytesPersian(storage.usedBytes)} از ${formatBytesPersian(storage.quotaBytes)} فضای خود را استفاده کرده‌اید`}
                </span>
                <span className="text-[var(--ui-text-muted)] font-mono-num">
                  فایل‌های گالری: {formatBytesPersian(storage.uploadsBytes)} · تصاویر داخل آزمون‌ها:{' '}
                  {formatBytesPersian(storage.inlineImagesBytes)}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[var(--ui-surface-muted)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${storagePercent}%`,
                    backgroundColor: storagePercent > 85 ? '#dc2626' : 'var(--ui-primary)',
                  }}
                />
              </div>
            </div>
          </section>

          {/* Super Admin Teacher Filter Bar */}
          {user.role === 'super_admin' && mediaTeachers.length > 0 && (
            <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-[var(--ui-text)] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[var(--ui-primary)] shrink-0" strokeWidth={1.75} />
                  <span>فیلتر تصاویر کل سامانه بر اساس معلم</span>
                </h3>
                <p className="text-xs text-[var(--ui-text-muted)] mt-0.5">
                  به عنوان مدیر کل می‌توانید تصاویر و فایل‌های همه معلمان را مشاهده، فیلتر و مدیریت کنید (۱۰ تصویر در هر صفحه).
                </p>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="w-full sm:w-[250px]">
                  <StyledSelect
                    value={mediaTeacherFilter}
                    onChange={(nextVal) => {
                      setMediaTeacherFilter(nextVal);
                      examImgsFlatPg.setPage(1);
                      uploadsPg.setPage(1);
                    }}
                    options={mediaTeacherOptions}
                    ariaLabel="انتخاب معلم برای فیلتر تصاویر"
                    searchable
                    searchPlaceholder="جستجوی نام معلم..."
                    compact
                  />
                </div>
                {mediaTeacherFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setMediaTeacherFilter('');
                      examImgsFlatPg.setPage(1);
                      uploadsPg.setPage(1);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-xs font-bold text-[var(--ui-text)] hover:border-[var(--ui-primary)] whitespace-nowrap cursor-pointer"
                  >
                    نمایش همه
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Usage Filter Bar (All / Unused 0 / Used) */}
          <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
            <div className="text-xs font-bold text-[var(--ui-text)]">فیلتر بر اساس تعداد استفاده:</div>
            <div className="inline-flex flex-wrap items-center gap-1.5 bg-[var(--ui-surface-muted)] p-1 rounded-xl border border-[var(--ui-border)]">
              {(
                [
                  { id: 'all', label: `همه (${toPersianDigits(String(examImages.length + uploads.length))})` },
                  { id: 'unused', label: `بدون استفاده · ۰ (${toPersianDigits(String(unusedUploadsCount))})` },
                  { id: 'used', label: `استفاده‌شده (${toPersianDigits(String(examImages.length + usedUploadsCount))})` },
                ] as const
              ).map((opt) => {
                const active = mediaUsageFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setMediaUsageFilter(opt.id);
                      examImgsFlatPg.setPage(1);
                      uploadsPg.setPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[var(--ui-surface)] text-[var(--ui-primary)] shadow-xs'
                        : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Exam Embedded Images Section */}
          {mediaUsageFilter !== 'unused' && (
            <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-[var(--ui-text)]">
                    {user.role === 'super_admin'
                      ? 'تصاویر استفاده‌شده در آزمون‌ها و سوالات (کل سامانه)'
                      : 'تصاویر استفاده‌شده در آزمون‌ها و سوالات'}
                  </h3>
                  <p className="text-xs text-[var(--ui-text-muted)] mt-0.5">
                    روی هر کارت نگه دارید تا با جلوه هولوگرافیک بزرگ‌تر شود؛ با حذف تصویر فضای آن فوراً آزاد می‌شود.
                  </p>
                </div>
                <span className="text-xs font-mono-num text-[var(--ui-text-muted)]">
                  {toPersianDigits(String(filteredExamImages.length))} تصویر · {formatBytesPersian(scopedExamImagesBytes)}
                </span>
              </div>

              {loading ? (
                <div className="py-16 flex items-center justify-center">
                  <LatticeLoader label="در حال بارگذاری تصاویر..." showTimer />
                </div>
              ) : filteredExamImages.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--ui-border-strong)] p-7 text-center text-xs text-[var(--ui-text-muted)]">
                  {mediaTeacherFilter
                    ? 'برای معلم انتخاب‌شده تصویری داخل آزمون‌ها ثبت نشده است.'
                    : 'در هیچ‌یک از سوالات یا سربرگ‌های آزمون‌ها تصویری ثبت نشده است.'}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="holo-grid">
                    {examImgsFlatPg.pageItems.map((img, idx) => {
                      const key = `${img.examId}:${img.sourceType}:${img.questionId || ''}:${img.imageId}:${img.imageIndex}`;
                      const busy = deletingExamImgKey === key;
                      const useCnt = getExamImgUseCount(img);
                      const titleStr =
                        img.sourceType === 'question'
                          ? `سوال ${toPersianDigits(String(img.questionOrder || 1))}`
                          : img.sourceType === 'logo'
                            ? 'لوگوی سربرگ'
                            : 'تصویر صفحه';
                      return (
                        <HoloMediaCard
                          key={key}
                          variant={(idx % 3) as 0 | 1 | 2}
                          badgeTopRight={
                            user.role === 'super_admin' && img.ownerName ? (
                              <span
                                className="inline-block max-w-full truncate px-2 py-0.5 rounded-full bg-white/90 text-[var(--ui-primary)] border border-[var(--ui-border)] text-[10px] font-bold shadow-xs backdrop-blur-xs"
                                title={img.ownerName}
                              >
                                {img.ownerName}
                              </span>
                            ) : undefined
                          }
                          badgeTopLeft={
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-900/75 text-white text-[10px] font-bold font-mono-num backdrop-blur-xs">
                              {formatBytesPersian(img.sizeBytes)}
                            </span>
                          }
                          media={<ExamImageThumb src={img.dataUrl} alt={img.name} />}
                          title={`${titleStr} · ${img.name}`}
                          titleAttr={img.name}
                          subtitle={formatPersianTitleDigits(img.examTitle)}
                          subtitleAttr={img.examTitle}
                          statPrimary={`${toPersianDigits(String(useCnt))} بار`}
                          statSecondary="تعداد استفاده"
                          actions={
                            <>
                              <button
                                type="button"
                                onClick={() => onOpenExamInBuilder(img.examId)}
                                title="باز کردن آزمون در طراحی سوال"
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold bg-[var(--ui-primary)] text-white hover:bg-[var(--ui-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <PenTool className="w-3 h-3" strokeWidth={2} />
                                <span>آزمون</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  setConfirmAction({
                                    title: `حذف تصویر از آزمون «${formatPersianTitleDigits(img.examTitle)}»؟`,
                                    description:
                                      'این تصویر از داخل آزمون حذف شده و فضای اشغال‌شده آن بلافاصله آزاد خواهد شد.',
                                    confirmLabel: 'حذف تصویر',
                                    onConfirm: () => handleDeleteExamImage(img),
                                  })
                                }
                                title="حذف تصویر از آزمون"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-bold border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                {busy ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3 h-3" strokeWidth={2} />
                                )}
                                <span>حذف</span>
                              </button>
                            </>
                          }
                        />
                      );
                    })}
                  </div>
                  <PaginationBar
                    totalItems={examImgsFlatPg.totalItems}
                    page={examImgsFlatPg.page}
                    pageSize={examImgsFlatPg.pageSize}
                    onPageChange={examImgsFlatPg.setPage}
                    onPageSizeChange={examImgsFlatPg.setPageSize}
                    itemLabel="تصویر"
                  />
                </div>
              )}
            </section>
          )}

          {/* Uploaded Gallery Files Section */}
          <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-[var(--ui-text)]">
                  {user.role === 'super_admin' ? 'فایل‌های آپلودشده در گالری (کل سامانه)' : 'فایل‌های آپلودشده من'}
                </h3>
                <p className="text-xs text-[var(--ui-text-muted)] mt-0.5">
                  فایل‌هایی که صفر بار استفاده شده‌اند با برچسب کهربایی مشخص می‌شوند تا به‌سادگی فضا را آزاد کنید.
                </p>
              </div>
              <span className="text-xs font-mono-num text-[var(--ui-text-muted)]">
                {toPersianDigits(String(filteredUploads.length))} فایل
              </span>
            </div>

            {loading ? (
              <div className="py-16 flex items-center justify-center">
                <LatticeLoader label="در حال بارگذاری فایل‌های گالری..." showTimer />
              </div>
            ) : filteredUploads.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--ui-border-strong)] p-10 text-center space-y-2">
                <ImageIcon className="w-9 h-9 mx-auto text-[var(--ui-text-muted)] opacity-60" strokeWidth={1.75} />
                <p className="text-sm font-bold text-[var(--ui-text)]">
                  {mediaUsageFilter === 'unused'
                    ? 'همه فایل‌های شما در آزمون‌ها استفاده شده‌اند!'
                    : 'فایلی در این بخش یافت نشد'}
                </p>
                <p className="text-xs text-[var(--ui-text-muted)]">
                  تصاویر PNG، JPG، WebP و فایل‌های PDF تا حجم ۱۰ مگابایت برای هر فایل پشتیبانی می‌شوند.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="holo-grid">
                  {uploadsPg.pageItems.map((item, idx) => {
                    const useCnt = uploadUseCountMap.get(item.id) || 0;
                    return (
                      <HoloMediaCard
                        key={item.id}
                        variant={((idx + 1) % 3) as 0 | 1 | 2}
                        badgeTopRight={
                          user.role === 'super_admin' && item.ownerName ? (
                            <span
                              className="inline-block max-w-full truncate px-2 py-0.5 rounded-full bg-white/90 text-[var(--ui-primary)] border border-[var(--ui-border)] text-[10px] font-bold shadow-xs backdrop-blur-xs"
                              title={item.ownerName}
                            >
                              {item.ownerName}
                            </span>
                          ) : undefined
                        }
                        badgeTopLeft={
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold font-mono-num backdrop-blur-xs ${
                              useCnt === 0
                                ? 'bg-amber-100/95 text-amber-800 border border-amber-300'
                                : 'bg-emerald-100/95 text-emerald-800 border border-emerald-200'
                            }`}
                          >
                            {useCnt === 0 ? '۰ استفاده' : `${toPersianDigits(String(useCnt))} استفاده`}
                          </span>
                        }
                        media={<MediaThumbnail item={item} />}
                        title={item.originalName}
                        titleAttr={item.originalName}
                        subtitle={`${formatBytesPersian(item.sizeBytes)} · ${formatJalaliDateShort(item.createdAt)}`}
                        statPrimary={formatBytesPersian(item.sizeBytes)}
                        statSecondary={useCnt === 0 ? 'بدون استفاده' : `${toPersianDigits(String(useCnt))} بار استفاده`}
                        actions={
                          <>
                            <button
                              type="button"
                              onClick={() => handleCopyUploadUrl(item)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold bg-[var(--ui-primary)] text-white hover:bg-[var(--ui-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              {copiedId === item.id ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Copy className="w-3 h-3" strokeWidth={2} />
                              )}
                              <span>{copiedId === item.id ? 'کپی شد' : 'لینک'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({
                                  title: `حذف فایل «${item.originalName}»؟`,
                                  description:
                                    'این فایل به‌صورت کامل از فضای ذخیره‌سازی شما حذف خواهد شد و قابل بازیابی نیست.',
                                  confirmLabel: 'حذف فایل',
                                  onConfirm: () => handleDeleteUpload(item.id),
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-bold border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Trash2 className="w-3 h-3" strokeWidth={2} />
                              <span>حذف</span>
                            </button>
                          </>
                        }
                      />
                    );
                  })}
                </div>
                <PaginationBar
                  totalItems={uploadsPg.totalItems}
                  page={uploadsPg.page}
                  pageSize={uploadsPg.pageSize}
                  onPageChange={uploadsPg.setPage}
                  onPageSizeChange={uploadsPg.setPageSize}
                  itemLabel="فایل"
                />
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== 5. SUBSCRIPTION & PRICING TABLE ==================== */}
      {view === 'plans' && (() => {
        const planTitles = { free: 'رایگان', pro: 'حرفه‌ای', vip: 'ویژه' } as const;
        const pricing = {
          pro: {
            monthly: { total: '۹۹٬۰۰۰ تومان', perMonth: '۹۹٬۰۰۰ تومان ماهانه', discount: '' },
            semiannual: { total: '۴۱۵٬۸۰۰ تومان', perMonth: '۶۹٬۳۰۰ تومان ماهانه', discount: '۳۰٪ تخفیف' },
            yearly: { total: '۵۹۴٬۰۰۰ تومان', perMonth: '۴۹٬۵۰۰ تومان ماهانه', discount: '۵۰٪ تخفیف' },
          },
          vip: {
            monthly: { total: '۱۴۹٬۰۰۰ تومان', perMonth: '۱۴۹٬۰۰۰ تومان ماهانه', discount: '' },
            semiannual: { total: '۶۲۵٬۸۰۰ تومان', perMonth: '۱۰۴٬۳۰۰ تومان ماهانه', discount: '۳۰٪ تخفیف' },
            yearly: { total: '۸۹۴٬۰۰۰ تومان', perMonth: '۷۴٬۵۰۰ تومان ماهانه', discount: '۵۰٪ تخفیف' },
          },
        };
        const cycleLabels = {
          monthly: 'ماهانه',
          semiannual: '۶ ماهه (۳۰٪ تخفیف)',
          yearly: 'یک‌ساله (۵۰٪ تخفیف)',
        } as const;

        type PlanCell =
          | { kind: 'text'; value: string; sub?: string }
          | { kind: 'yes'; label?: string }
          | { kind: 'no'; label?: string };

        const rows: Array<{ label: string; free: PlanCell; pro: PlanCell; vip: PlanCell }> = [
          {
            label: `تعرفه (${cycleLabels[billingCycle]})`,
            free: { kind: 'text', value: 'رایگان' },
            pro: {
              kind: 'text',
              value: pricing.pro[billingCycle].total,
              sub: billingCycle === 'monthly' ? 'پرداخت ماهانه' : pricing.pro[billingCycle].perMonth,
            },
            vip: {
              kind: 'text',
              value: pricing.vip[billingCycle].total,
              sub: billingCycle === 'monthly' ? 'پرداخت ماهانه' : pricing.vip[billingCycle].perMonth,
            },
          },
          {
            label: 'فضای ذخیره‌سازی',
            free: { kind: 'text', value: '۱۰ مگابایت' },
            pro: { kind: 'text', value: '۵۰ مگابایت' },
            vip: { kind: 'text', value: '۱۰۰ مگابایت' },
          },
          {
            label: 'خروجی ماهانه',
            free: { kind: 'text', value: '۵ برگه' },
            pro: { kind: 'text', value: '۵۰ برگه' },
            vip: { kind: 'text', value: '۱۵۰ برگه' },
          },
          {
            label: 'قالب سربرگ',
            free: { kind: 'text', value: '۲ قالب عادی' },
            pro: { kind: 'text', value: '۱۰ قالب' },
            vip: { kind: 'text', value: '۱۰ قالب' },
          },
          {
            label: 'بانک سؤال',
            free: { kind: 'text', value: '۲' },
            pro: { kind: 'text', value: '۱۰' },
            vip: { kind: 'text', value: 'بدون محدودیت' },
          },
          {
            label: 'اشتراک‌گذاری سوال',
            free: { kind: 'no', label: 'ندارد' },
            pro: { kind: 'text', value: '۵ همکار' },
            vip: { kind: 'text', value: 'بدون محدودیت' },
          },
          {
            label: 'خروجی PDF',
            free: { kind: 'text', value: '۱ آزمون کامل' },
            pro: { kind: 'text', value: '۲۰ آزمون' },
            vip: { kind: 'text', value: 'نامحدود' },
          },
          {
            label: 'خروجی Word',
            free: { kind: 'text', value: 'فقط صفحه اول آزمون برای تست' },
            pro: { kind: 'text', value: '۲۰ آزمون' },
            vip: { kind: 'text', value: '۴۰ آزمون' },
          },
          {
            label: 'پاسخنامه و پاسخ‌برگ',
            free: { kind: 'no', label: 'ندارد' },
            pro: { kind: 'yes', label: 'دارد' },
            vip: { kind: 'yes', label: 'دارد' },
          },
          {
            label: 'Word و PDF',
            free: { kind: 'yes', label: 'دارد' },
            pro: { kind: 'yes', label: 'دارد' },
            vip: { kind: 'yes', label: 'دارد' },
          },
        ];

        const renderPlanCell = (cell: PlanCell) => {
          if (cell.kind === 'no') {
            return (
              <span className="inline-flex items-center justify-center gap-1 font-bold text-red-600">
                <X className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                <span>{cell.label || 'ندارد'}</span>
              </span>
            );
          }
          if (cell.kind === 'yes') {
            return (
              <span className="inline-flex items-center justify-center gap-1 font-bold text-emerald-700">
                <Check className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                <span>{cell.label || 'دارد'}</span>
              </span>
            );
          }
          return (
            <div className="font-mono-num">
              <div>{cell.value}</div>
              {cell.sub && (
                <div className="text-[11px] font-normal text-[var(--ui-text-muted)] mt-0.5">{cell.sub}</div>
              )}
            </div>
          );
        };

        const hasPaidPlan = user.role === 'super_admin' || user.plan === 'pro' || user.plan === 'vip';
        return (
          <div className="space-y-5">
            {/* Active Subscription Summary Banner */}
            <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-[var(--ui-surface-muted)] text-[var(--ui-primary)] flex items-center justify-center shrink-0">
                    {hasPaidPlan ? (
                      <Crown className="w-5 h-5" strokeWidth={1.75} />
                    ) : (
                      <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
                    )}
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-[var(--ui-text)]">
                      اشتراک فعلی شما:{' '}
                      <span className="text-[var(--ui-primary)]">
                        {user.role === 'super_admin' ? 'مدیر کل (دسترسی نامحدود)' : `پلن ${planTitles[user.plan]}`}
                      </span>
                    </h2>
                    <p className="text-xs text-[var(--ui-text-muted)] mt-1">
                      {user.plan === 'vip' || user.role === 'super_admin'
                        ? 'بالاترین سطح امکانات سامانه برای شما فعال است. در صورت نیاز می‌توانید دوره اشتراک خود را تمدید کنید.'
                        : user.plan === 'pro'
                          ? 'اشتراک حرفه‌ای شما فعال است. هر زمان بخواهید می‌توانید با انتخاب پلن ویژه، امکانات خود را ارتقاء دهید.'
                          : 'با خرید اشتراک حرفه‌ای یا ویژه، امکانات کامل قالب سربرگ، پاسخنامه، اشتراک‌گذاری با همکاران و فضای بیشتر فعال می‌شود.'}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Checkout Confirmation Box when a plan is clicked */}
            {selectedOrder && (
              <section className="rounded-2xl bg-[var(--ui-surface)] border-2 border-[var(--ui-primary)] p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-extrabold text-[var(--ui-text)]">
                    پیش‌فاکتور {user.plan === 'pro' && selectedOrder.plan === 'vip' ? 'ارتقاء به' : 'خرید'} اشتراک{' '}
                    {planTitles[selectedOrder.plan]} — دوره {cycleLabels[selectedOrder.cycle]}
                  </p>
                  <p className="text-xs text-[var(--ui-text-muted)] font-mono-num">
                    مبلغ قابل پرداخت:{' '}
                    <strong className="text-[var(--ui-primary)] text-sm">
                      {pricing[selectedOrder.plan][selectedOrder.cycle].total}
                    </strong>{' '}
                    ({pricing[selectedOrder.plan][selectedOrder.cycle].perMonth}) · آماده اتصال به درگاه پرداخت آنلاین
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      showToast(
                        `سفارش اشتراک ${planTitles[selectedOrder.plan]} (${cycleLabels[selectedOrder.cycle]}) ثبت شد؛ اتصال به درگاه پرداخت در مرحله بعدی فعال می‌شود.`
                      );
                      setSelectedOrder(null);
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-sky-700 hover:bg-sky-800 cursor-pointer"
                  >
                    ادامه و ثبت سفارش
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(null)}
                    className="px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--ui-surface-muted)] text-[var(--ui-text)] cursor-pointer"
                  >
                    انصراف
                  </button>
                </div>
              </section>
            )}

            {/* Billing Cycle Switcher Directly Above Comparison Table */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-[var(--ui-text)]">مقایسه پلن‌ها و انتخاب دوره پرداخت</h3>
                <p className="text-xs text-[var(--ui-text-muted)] mt-0.5">
                  با انتخاب دوره ۶ ماهه یا یک‌ساله، قیمت‌های جدول و دکمه‌های خرید به‌صورت آنی به‌روزرسانی می‌شوند.
                </p>
              </div>
              <div className="inline-flex items-center p-1 rounded-xl bg-[var(--ui-surface)] border border-[var(--ui-border)] gap-1 shadow-xs">
                {(
                  [
                    { id: 'monthly', label: 'ماهانه', tag: '' },
                    { id: 'semiannual', label: '۶ ماهه', tag: '۳۰٪ تخفیف' },
                    { id: 'yearly', label: 'یک‌ساله', tag: '۵۰٪ تخفیف' },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setBillingCycle(c.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      billingCycle === c.id
                        ? 'bg-[var(--ui-primary)] text-white shadow-xs'
                        : 'text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)]'
                    }`}
                  >
                    <span>{c.label}</span>
                    {c.tag && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                          billingCycle === c.id
                            ? 'bg-white/20 text-white'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {c.tag}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Comparison Table */}
            <section className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse text-xs sm:text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)]">
                      <th className="py-4 px-5 font-bold text-[var(--ui-text-muted)] w-[28%]">مورد / امکانات</th>
                      <th className="py-4 px-4 text-center font-bold text-[var(--ui-text)] w-[22%]">
                        <div>رایگان</div>
                        <div className="text-[11px] font-medium text-[var(--ui-text-muted)] mt-0.5">
                          {user.plan === 'free' && user.role !== 'super_admin' ? 'پلن فعلی شما' : 'پایه'}
                        </div>
                      </th>
                      <th className="py-4 px-4 text-center font-bold text-[var(--ui-primary)] w-[25%] bg-[var(--ui-primary)]/5">
                        <div>حرفه‌ای</div>
                        <div className="text-[11px] font-semibold mt-0.5 font-mono-num">
                          {pricing.pro[billingCycle].perMonth}
                        </div>
                      </th>
                      <th className="py-4 px-4 text-center font-bold text-[var(--ui-text)] w-[25%]">
                        <div>ویژه</div>
                        <div className="text-[11px] font-semibold text-[var(--ui-primary)] mt-0.5 font-mono-num">
                          {pricing.vip[billingCycle].perMonth}
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ui-border)]">
                    {rows.map((r) => (
                      <tr key={r.label} className="hover:bg-[var(--ui-surface-muted)]/40 transition-colors">
                        <td className="py-3.5 px-5 font-semibold text-[var(--ui-text)]">{r.label}</td>
                        <td className="py-3.5 px-4 text-center text-[var(--ui-text-muted)]">
                          {renderPlanCell(r.free)}
                        </td>
                        <td className="py-3.5 px-4 text-center font-semibold text-[var(--ui-text)] bg-[var(--ui-primary)]/5">
                          {renderPlanCell(r.pro)}
                        </td>
                        <td className="py-3.5 px-4 text-center font-semibold text-[var(--ui-text)]">
                          {renderPlanCell(r.vip)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Buy / Upgrade Action Cards Directly Below the Table */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Free */}
              <div className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-[var(--ui-text)]">پلن رایگان</span>
                    <span className="text-xs font-bold text-[var(--ui-text-muted)] font-mono-num">۰ تومان</span>
                  </div>
                  <p className="text-xs text-[var(--ui-text-muted)] mt-1">
                    مناسب تست اولیه · ۱۰ مگابایت فضا · ۲ قالب سربرگ عادی
                  </p>
                </div>
                <div className="w-full py-2.5 px-3 rounded-xl text-center text-xs font-semibold text-[var(--ui-text-muted)] bg-[var(--ui-surface-muted)] border border-[var(--ui-border)]">
                  {user.plan === 'free' && user.role !== 'super_admin' ? 'پلن فعلی شما' : 'سطح پایه'}
                </div>
              </div>

              {/* Pro */}
              <div className="rounded-2xl bg-[var(--ui-surface)] border-2 border-[var(--ui-primary)] p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-[var(--ui-primary)]">پلن حرفه‌ای</span>
                    <span className="text-xs font-extrabold text-[var(--ui-text)] font-mono-num">
                      {pricing.pro[billingCycle].total}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ui-text-muted)] mt-1 font-mono-num">
                    {cycleLabels[billingCycle]} · {pricing.pro[billingCycle].perMonth} · ۵۰ مگابایت فضا
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrder({ plan: 'pro', cycle: billingCycle })}
                  className="w-full py-2.5 px-3 rounded-xl text-xs font-bold text-white bg-sky-700 hover:bg-sky-800 transition-colors cursor-pointer"
                >
                  {user.plan === 'pro' ? 'تمدید اشتراک حرفه‌ای' : 'خرید / ارتقاء به حرفه‌ای'}
                </button>
              </div>

              {/* VIP */}
              <div className="rounded-2xl bg-[var(--ui-surface)] border border-[var(--ui-border)] p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-[var(--ui-text)]">پلن ویژه</span>
                    <span className="text-xs font-extrabold text-[var(--ui-primary)] font-mono-num">
                      {pricing.vip[billingCycle].total}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ui-text-muted)] mt-1 font-mono-num">
                    {cycleLabels[billingCycle]} · {pricing.vip[billingCycle].perMonth} · ۱۰۰ مگابایت فضا
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrder({ plan: 'vip', cycle: billingCycle })}
                  className="w-full py-2.5 px-3 rounded-xl text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors cursor-pointer"
                >
                  {user.plan === 'vip'
                    ? 'تمدید اشتراک ویژه'
                    : user.plan === 'pro'
                      ? 'ارتقاء به اشتراک ویژه'
                      : 'خرید اشتراک ویژه'}
                </button>
              </div>
            </section>
          </div>
        );
      })()}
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
    </div>
  );
};
