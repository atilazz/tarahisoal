import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  Scissors,
  Search,
  Upload,
  User,
  X,
} from 'lucide-react';
import { formatKbPersian } from '../utils/imageUploadHelper';
import { toPersianDigits } from '../utils/mixedTextHelpers';
import { StyledSelect, type StyledSelectOption } from './StyledSelect';
import { LatticeLoader } from './LatticeLoader';

const IMAGES_PER_PAGE = 10;

interface UploadApiFile {
  id: string;
  userId?: string;
  ownerName?: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  category: string;
  url: string;
  createdAt: string;
}

interface UploadApiExamImage {
  sourceType: 'logo' | 'page' | 'question';
  examId: string;
  examTitle: string;
  ownerUserId?: string;
  ownerName?: string;
  questionId?: string;
  questionOrder?: number;
  imageId: string;
  name: string;
  sizeBytes: number;
  dataUrl: string;
}

interface ApiTeacherOption {
  id: string;
  fullName: string;
  username?: string;
}

export interface LibraryImageItem {
  key: string;
  source: 'upload' | 'exam';
  uploadId?: string;
  ownerUserId?: string;
  ownerName?: string;
  name: string;
  subtitle: string;
  sizeBytes: number;
  dataUrl?: string;
}

export interface LocalLibraryImageInput {
  key: string;
  name: string;
  subtitle: string;
  dataUrl: string;
  sizeBytes?: number;
}

interface UserImageLibraryModalProps {
  open: boolean;
  title?: string;
  isSuperAdmin?: boolean;
  localImages?: LocalLibraryImageInput[];
  onClose: () => void;
  onSelectDirect: (item: { name: string; dataUrl: string }) => void;
  onSelectWithCrop?: (item: { name: string; dataUrl: string }) => void;
  onUploadFromDevice?: () => void;
}

function buildLibraryPages(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);
  if (left > 2) pages.push('ellipsis');
  for (let p = left; p <= right; p += 1) pages.push(p);
  if (right < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export const UserImageLibraryModal: React.FC<UserImageLibraryModalProps> = ({
  open,
  title,
  isSuperAdmin = false,
  localImages,
  onClose,
  onSelectDirect,
  onSelectWithCrop,
  onUploadFromDevice,
}) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [tab, setTab] = useState<'all' | 'uploads' | 'exams'>('all');
  const [search, setSearch] = useState('');
  const [teacherFilter, setTeacherFilter] = useState('');
  const [teachers, setTeachers] = useState<ApiTeacherOption[]>([]);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<LibraryImageItem[]>([]);
  const [dataCache, setDataCache] = useState<Record<string, string>>({});
  const [loadingKey, setLoadingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');

    const seedLocal = (
      existingList: LibraryImageItem[],
      existingCache: Record<string, string>,
      seenUrls: Set<string>
    ) => {
      for (const loc of localImages || []) {
        if (!loc?.dataUrl || !loc.dataUrl.startsWith('data:image/')) continue;
        if (seenUrls.has(loc.dataUrl)) continue;
        seenUrls.add(loc.dataUrl);
        existingCache[loc.key] = loc.dataUrl;
        existingList.push({
          key: loc.key,
          source: 'exam',
          name: loc.name || 'تصویر آزمون',
          subtitle: loc.subtitle || 'آزمون فعلی',
          sizeBytes: Number(loc.sizeBytes) || Math.floor((loc.dataUrl.length * 3) / 4),
          dataUrl: loc.dataUrl,
        });
      }
    };

    fetch('/api/uploads', { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) throw new Error('دریافت کتابخانه تصاویر ناموفق بود.');
        return res.json() as Promise<{
          files?: UploadApiFile[];
          examImages?: UploadApiExamImage[];
          teachers?: ApiTeacherOption[];
        }>;
      })
      .then((payload) => {
        if (cancelled) return;
        const list: LibraryImageItem[] = [];
        const initialCache: Record<string, string> = {};
        const seenUrls = new Set<string>();

        seedLocal(list, initialCache, seenUrls);

        for (const f of payload.files || []) {
          if (!f.mimeType?.startsWith('image/')) continue;
          const key = `upload:${f.id}`;
          list.push({
            key,
            source: 'upload',
            uploadId: f.id,
            ownerUserId: f.userId,
            ownerName: f.ownerName,
            name: f.originalName || 'تصویر آپلودشده',
            subtitle: f.ownerName && isSuperAdmin ? `آپلود ${f.ownerName}` : 'آپلودهای من',
            sizeBytes: Number(f.sizeBytes) || 0,
          });
        }

        for (const ex of payload.examImages || []) {
          if (!ex.dataUrl || !ex.dataUrl.startsWith('data:image/')) continue;
          const dedupKey = isSuperAdmin ? `${ex.ownerUserId || ''}:${ex.dataUrl}` : ex.dataUrl;
          if (seenUrls.has(dedupKey) || seenUrls.has(ex.dataUrl)) continue;
          seenUrls.add(dedupKey);
          const key = `exam:${ex.examId}:${ex.imageId}:${ex.questionId || 'hdr'}`;
          initialCache[key] = ex.dataUrl;
          list.push({
            key,
            source: 'exam',
            ownerUserId: ex.ownerUserId,
            ownerName: ex.ownerName,
            name: ex.name || 'تصویر آزمون',
            subtitle: ex.questionOrder
              ? `${ex.examTitle} · سوال ${toPersianDigits(ex.questionOrder)}`
              : ex.examTitle,
            sizeBytes: Number(ex.sizeBytes) || 0,
            dataUrl: ex.dataUrl,
          });
        }

        setItems(list);
        setTeachers(Array.isArray(payload.teachers) ? payload.teachers : []);
        setDataCache(initialCache);
        setPage(1);
      })
      .catch((err) => {
        if (!cancelled) {
          const fallbackList: LibraryImageItem[] = [];
          const fallbackCache: Record<string, string> = {};
          const seenUrls = new Set<string>();
          seedLocal(fallbackList, fallbackCache, seenUrls);
          if (fallbackList.length > 0) {
            setItems(fallbackList);
            setDataCache(fallbackCache);
          } else {
            setErrorMsg(err instanceof Error ? err.message : 'خطا در بارگذاری کتابخانه تصاویر');
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, localImages, isSuperAdmin]);

  useEffect(() => {
    setPage(1);
  }, [tab, search, teacherFilter]);

  const teacherOptions = useMemo<StyledSelectOption[]>(() => {
    const opts: StyledSelectOption[] = [
      { value: '', label: 'همه معلمان', searchText: 'همه معلمان تمام کاربران' },
    ];
    for (const t of teachers) {
      opts.push({
        value: t.id,
        label: t.fullName,
        searchText: `${t.fullName} ${t.username || ''}`.trim(),
      });
    }
    return opts;
  }, [teachers]);

  const teacherFilteredItems = useMemo(() => {
    if (!isSuperAdmin || !teacherFilter) return items;
    return items.filter((it) => it.ownerUserId === teacherFilter);
  }, [items, isSuperAdmin, teacherFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teacherFilteredItems.filter((it) => {
      if (tab === 'uploads' && it.source !== 'upload') return false;
      if (tab === 'exams' && it.source !== 'exam') return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.subtitle.toLowerCase().includes(q) ||
        (it.ownerName || '').toLowerCase().includes(q)
      );
    });
  }, [teacherFilteredItems, tab, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / IMAGES_PER_PAGE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * IMAGES_PER_PAGE;
  const pageItems = useMemo(
    () => filtered.slice(startIdx, startIdx + IMAGES_PER_PAGE),
    [filtered, startIdx]
  );

  // Lazily fetch thumbnail payloads for upload items visible on the active page
  useEffect(() => {
    if (!open || pageItems.length === 0) return;
    let cancelled = false;
    const missing = pageItems.filter(
      (it) => it.source === 'upload' && it.uploadId && !dataCache[it.key]
    );
    if (missing.length === 0) return;

    (async () => {
      for (const up of missing) {
        if (cancelled) break;
        try {
          const r = await fetch(`/api/uploads/${encodeURIComponent(up.uploadId!)}/data`, {
            credentials: 'include',
          });
          if (r.ok) {
            const d = (await r.json()) as { dataUrl?: string };
            if (d.dataUrl && !cancelled) {
              setDataCache((prev) => ({ ...prev, [up.key]: d.dataUrl! }));
            }
          }
        } catch {
          // ignore thumbnail fetch failure
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, pageItems, dataCache]);

  const resolveDataUrl = async (item: LibraryImageItem): Promise<string | null> => {
    if (dataCache[item.key]) return dataCache[item.key];
    if (item.dataUrl) return item.dataUrl;
    if (!item.uploadId) return null;
    setLoadingKey(item.key);
    try {
      const res = await fetch(`/api/uploads/${encodeURIComponent(item.uploadId)}/data`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('دریافت تصویر ناموفق بود.');
      const data = (await res.json()) as { dataUrl?: string };
      if (data.dataUrl) {
        setDataCache((prev) => ({ ...prev, [item.key]: data.dataUrl! }));
        return data.dataUrl;
      }
      return null;
    } catch {
      return null;
    } finally {
      setLoadingKey(null);
    }
  };

  const handlePick = async (item: LibraryImageItem, withCrop: boolean) => {
    const url = await resolveDataUrl(item);
    if (!url) {
      setErrorMsg('امکان خواندن داده تصویر وجود ندارد.');
      return;
    }
    if (withCrop && onSelectWithCrop) {
      onSelectWithCrop({ name: item.name, dataUrl: url });
    } else {
      onSelectDirect({ name: item.name, dataUrl: url });
    }
    onClose();
  };

  if (!open) return null;

  const pageNumbers = buildLibraryPages(safePage, totalPages);

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/55 backdrop-blur-[2px] p-3 sm:p-4"
      dir="rtl"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-700 text-white flex items-center justify-center shrink-0">
              <FolderOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {title || (isSuperAdmin ? 'کتابخانه تصاویر سامانه (همه معلمان و آزمون‌ها)' : 'کتابخانه تصاویر من (آپلودها و آزمون‌های قبلی)')}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isSuperAdmin
                  ? 'دسترسی مدیر کل به تمام تصاویر معلمان · امکان فیلتر بر اساس معلم و صفحه‌بندی ۱۰ تایی'
                  : 'انتخاب مستقیم از تصاویر آپلودشده یا آپلود تصویر جدید از دستگاه'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onUploadFromDevice && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onUploadFromDevice();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>آپلود تصویر جدید از دستگاه</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer"
              title="بستن"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1">
            {(
              [
                { id: 'all', label: `همه (${toPersianDigits(teacherFilteredItems.length)})` },
                {
                  id: 'uploads',
                  label: `آپلودها (${toPersianDigits(teacherFilteredItems.filter((i) => i.source === 'upload').length)})`,
                },
                {
                  id: 'exams',
                  label: `تصاویر آزمون‌ها (${toPersianDigits(teacherFilteredItems.filter((i) => i.source === 'exam').length)})`,
                },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  tab === t.id
                    ? 'bg-sky-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
            {isSuperAdmin && teachers.length > 0 && (
              <div className="w-full sm:w-[210px]">
                <StyledSelect
                  value={teacherFilter}
                  onChange={setTeacherFilter}
                  options={teacherOptions}
                  ariaLabel="فیلتر بر اساس معلم"
                  searchable
                  searchPlaceholder="جستجوی نام معلم..."
                  compact
                  className="rounded-xl"
                />
              </div>
            )}

            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو در نام تصویر، آزمون یا معلم..."
                className="w-full border border-slate-200 rounded-xl pr-8 pl-3 py-1.5 text-xs bg-white focus:outline-none focus:border-sky-600"
              />
            </div>
          </div>
        </div>

        {/* Grid Body */}
        <div className="p-5 overflow-y-auto flex-1 bg-slate-50/30">
          {errorMsg && (
            <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {errorMsg}
            </div>
          )}

          {loading ? (
            <div className="py-14 flex flex-col items-center justify-center">
              <LatticeLoader label="در حال بارگذاری تصاویر..." showTimer />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-14 flex flex-col items-center justify-center gap-3 text-slate-400 text-center">
              <ImageIcon className="w-10 h-10 text-slate-300" />
              <div className="text-sm font-bold text-slate-600">تصویری در این بخش یافت نشد</div>
              <p className="text-xs text-slate-500 max-w-md">
                تصاویری که در آزمون‌ها آپلود می‌کنید یا از بخش فایل‌ها بارگذاری می‌کنید اینجا ذخیره و قابل استفاده مجدد هستند.
              </p>
              {onUploadFromDevice && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onUploadFromDevice();
                  }}
                  className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>آپلود تصویر جدید از دستگاه</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {pageItems.map((item) => {
                const thumbUrl = dataCache[item.key] || item.dataUrl;
                const isBusy = loadingKey === item.key;
                return (
                  <div
                    key={item.key}
                    className="group rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:border-sky-400 transition-all flex flex-col"
                  >
                    <div className="relative h-28 bg-slate-100 flex items-center justify-center overflow-hidden p-1.5">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={item.name}
                          loading="lazy"
                          decoding="async"
                          className="max-w-full max-h-full object-contain"
                        />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-slate-300" />
                      )}
                      {item.sizeBytes > 0 && (
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-900/70 text-white text-[10px] font-mono">
                          {formatKbPersian(item.sizeBytes)} KB
                        </span>
                      )}
                      {isSuperAdmin && item.ownerName && (
                        <span
                          className="absolute top-1 right-1 max-w-[85%] truncate inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-700/85 text-white text-[9.5px] font-bold"
                          title={item.ownerName}
                        >
                          <User className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{item.ownerName}</span>
                        </span>
                      )}
                    </div>

                    <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <div
                          className="text-xs font-bold text-slate-800 truncate"
                          title={item.name}
                        >
                          {item.name}
                        </div>
                        <div
                          className="text-[10.5px] text-slate-500 truncate mt-0.5"
                          title={item.subtitle}
                        >
                          {item.subtitle}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handlePick(item, false)}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 disabled:opacity-50 text-white text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Check className="w-3 h-3" />
                          )}
                          <span>درج</span>
                        </button>
                        {onSelectWithCrop && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handlePick(item, true)}
                            className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition-colors cursor-pointer"
                            title="برش و سپس درج"
                          >
                            <Scissors className="w-3 h-3" />
                            <span>برش</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Pagination (10 images per page) */}
        <div className="px-5 py-3 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="text-slate-600 font-mono-num">
            {filtered.length === 0 ? (
              <span>۰ تصویر</span>
            ) : (
              <span>
                نمایش <strong className="text-slate-900">{toPersianDigits(startIdx + 1)}</strong> تا{' '}
                <strong className="text-slate-900">{toPersianDigits(Math.min(filtered.length, startIdx + IMAGES_PER_PAGE))}</strong> از{' '}
                <strong className="text-slate-900">{toPersianDigits(filtered.length)}</strong> تصویر (۱۰ تصویر در صفحه)
              </span>
            )}
          </div>

          {totalPages > 1 && (
            <nav aria-label="صفحه‌بندی تصاویر" className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
                <span>قبلی</span>
              </button>
              {pageNumbers.map((entry, idx) =>
                entry === 'ellipsis' ? (
                  <span key={`el-${idx}`} className="px-1 text-slate-400">
                    …
                  </span>
                ) : (
                  <button
                    key={entry}
                    type="button"
                    onClick={() => setPage(entry)}
                    className={`min-w-[26px] h-[26px] rounded-lg border font-mono-num font-bold transition-colors cursor-pointer ${
                      entry === safePage
                        ? 'bg-sky-700 text-white border-sky-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {toPersianDigits(entry)}
                  </button>
                )
              )}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <span>بعدی</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </nav>
          )}
        </div>
      </div>
    </div>
  );
};
