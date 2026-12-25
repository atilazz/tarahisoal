import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { toPersianDigits } from '../utils/mixedTextHelpers';
import { StyledSelect, type StyledSelectOption } from './StyledSelect';

export const PAGE_SIZE_OPTIONS = [10, 20, 30, 40, 50] as const;

export function usePagination<T>(items: T[], defaultPageSize = 10) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(defaultPageSize);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const startIndex = (safePage - 1) * pageSize;
  const pageItems = useMemo(
    () => items.slice(startIndex, startIndex + pageSize),
    [items, startIndex, pageSize]
  );

  const handlePageSizeChange = (nextSize: number) => {
    const valid = PAGE_SIZE_OPTIONS.includes(nextSize as (typeof PAGE_SIZE_OPTIONS)[number])
      ? nextSize
      : 10;
    setPageSize(valid);
    setPage(1);
  };

  return {
    page: safePage,
    pageSize,
    totalPages,
    totalItems,
    startIndex,
    pageItems,
    setPage,
    setPageSize: handlePageSizeChange,
  };
}

interface PaginationBarProps {
  totalItems: number;
  page: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  itemLabel?: string;
  compact?: boolean;
}

function buildPageList(current: number, total: number): Array<number | 'ellipsis'> {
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

export const PaginationBar: React.FC<PaginationBarProps> = ({
  totalItems,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  itemLabel = 'مورد',
  compact = false,
}) => {
  if (totalItems <= 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);
  const pageList = buildPageList(safePage, totalPages);

  const sizeOptions: StyledSelectOption[] = PAGE_SIZE_OPTIONS.map((n) => ({
    value: String(n),
    label: `${toPersianDigits(String(n))} ${itemLabel} در صفحه`,
  }));

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ui-border)] ${
        compact ? 'pt-3 text-[11px]' : 'pt-4 text-xs'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2.5 text-[var(--ui-text-muted)]">
        <span className="font-mono-num whitespace-nowrap">
          نمایش <strong className="text-[var(--ui-text)]">{toPersianDigits(String(start))}</strong> تا{' '}
          <strong className="text-[var(--ui-text)]">{toPersianDigits(String(end))}</strong> از{' '}
          <strong className="text-[var(--ui-text)]">{toPersianDigits(String(totalItems))}</strong> {itemLabel}
        </span>
        <StyledSelect
          value={String(pageSize)}
          onChange={(v) => onPageSizeChange(Number(v))}
          options={sizeOptions}
          ariaLabel="تعداد نمایش در هر صفحه"
          compact={compact}
          className="rounded-lg min-w-[132px]"
        />
      </div>

      <nav aria-label="صفحه‌بندی" className="flex items-center gap-1 flex-wrap">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className={`inline-flex items-center gap-1 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-medium transition-colors whitespace-nowrap ${
            compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
          } ${
            safePage <= 1
              ? 'opacity-45 cursor-not-allowed'
              : 'hover:bg-[var(--ui-surface-muted)] cursor-pointer'
          }`}
        >
          <ChevronRight className="w-3.5 h-3.5" />
          <span>قبلی</span>
        </button>

        {pageList.map((entry, idx) =>
          entry === 'ellipsis' ? (
            <span
              key={`el-${idx}`}
              className="px-1.5 text-[var(--ui-text-muted)] select-none"
              aria-hidden="true"
            >
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              onClick={() => onPageChange(entry)}
              aria-current={entry === safePage ? 'page' : undefined}
              className={`font-mono-num rounded-lg border transition-colors cursor-pointer ${
                compact ? 'min-w-[26px] h-[26px] text-[11px]' : 'min-w-[30px] h-[30px] text-xs'
              } ${
                entry === safePage
                  ? 'bg-[var(--ui-primary)] text-white border-[var(--ui-primary)] font-bold'
                  : 'bg-[var(--ui-surface)] text-[var(--ui-text)] border-[var(--ui-border)] hover:bg-[var(--ui-surface-muted)] font-medium'
              }`}
            >
              {toPersianDigits(String(entry))}
            </button>
          )
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className={`inline-flex items-center gap-1 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text)] font-medium transition-colors whitespace-nowrap ${
            compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
          } ${
            safePage >= totalPages
              ? 'opacity-45 cursor-not-allowed'
              : 'hover:bg-[var(--ui-surface-muted)] cursor-pointer'
          }`}
        >
          <span>بعدی</span>
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
      </nav>
    </div>
  );
};
