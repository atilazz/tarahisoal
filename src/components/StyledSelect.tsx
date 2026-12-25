import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface StyledSelectOption {
  value: string;
  label: string;
  searchText?: string;
}

interface StyledSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: StyledSelectOption[];
  ariaLabel?: string;
  className?: string;
  menuMinWidth?: number;
  compact?: boolean;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
}

/**
 * Fully DOM-rendered RTL dropdown select that always renders in Vazirmatn webfont
 * across Chrome, Edge, Firefox, and Safari (avoiding native OS popup font fallback).
 */
export const StyledSelect: React.FC<StyledSelectProps> = ({
  value,
  onChange,
  options,
  ariaLabel,
  className = '',
  menuMinWidth,
  compact = false,
  disabled = false,
  searchable = false,
  searchPlaceholder = 'جستجو...',
  emptyText = 'موردی یافت نشد',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState<number>(-1);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left?: number;
    right?: number;
    minWidth: number;
    maxWidth: number;
    maxHeight: number;
  } | null>(null);

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : options[0];

  const normalizedQuery = query.trim().toLocaleLowerCase('fa-IR');
  const filteredOptions = useMemo(() => {
    if (!searchable || !normalizedQuery) return options;
    const terms = normalizedQuery.split(/\s+/).filter(Boolean);
    return options.filter((o) => {
      const hay = `${o.label} ${o.searchText || ''}`.toLocaleLowerCase('fa-IR');
      return terms.every((t) => hay.includes(t));
    });
  }, [options, searchable, normalizedQuery]);

  const updateMenuPosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gap = 4;
    const spaceBelow = vh - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const desiredMaxH = searchable ? 340 : 290;
    const openUp = spaceBelow < 180 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(desiredMaxH, openUp ? spaceAbove - gap : spaceBelow - gap));
    const minWidth = Math.min(Math.max(rect.width, menuMinWidth ?? 0, searchable ? 260 : 0), vw - 16);
    const availableLeftFromRightEdge = rect.right - 8;
    const rowCount = Math.max(1, filteredOptions.length);
    const searchHeaderH = searchable ? 44 : 0;
    const estimatedH = Math.min(maxHeight, rowCount * 36 + 12 + searchHeaderH);
    const top = openUp ? Math.max(8, rect.top - gap - estimatedH) : rect.bottom + gap;

    if (availableLeftFromRightEdge >= minWidth) {
      // Anchor right edge to trigger's right edge so wider items expand leftward (away from RTL sidebar)
      const right = Math.max(8, vw - rect.right);
      const maxWidth = Math.min(460, vw - right - 8);
      setMenuPos({ top, right, minWidth, maxWidth: Math.max(minWidth, maxWidth), maxHeight });
    } else {
      const left = 8;
      const maxWidth = Math.min(460, vw - 16);
      setMenuPos({ top, left, minWidth, maxWidth: Math.max(minWidth, maxWidth), maxHeight });
    }
  }, [menuMinWidth, filteredOptions.length, searchable]);

  useLayoutEffect(() => {
    if (!open) return;
    updateMenuPosition();
    const selInFiltered = filteredOptions.findIndex((o) => o.value === value);
    setHighlightIdx(selInFiltered >= 0 ? selInFiltered : (filteredOptions.length > 0 ? 0 : -1));
  }, [open, updateMenuPosition, filteredOptions, value]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    if (searchable) {
      const t = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 0);
      return () => window.clearTimeout(t);
    }
  }, [open, searchable]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown') {
        if (filteredOptions.length === 0) return;
        e.preventDefault();
        setHighlightIdx((prev) => (prev + 1) % filteredOptions.length);
      } else if (e.key === 'ArrowUp') {
        if (filteredOptions.length === 0) return;
        e.preventDefault();
        setHighlightIdx((prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length);
      } else if (e.key === 'Enter' && highlightIdx >= 0 && filteredOptions[highlightIdx]) {
        e.preventDefault();
        onChange(filteredOptions[highlightIdx].value);
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onScrollOrResize = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      updateMenuPosition();
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open, filteredOptions, highlightIdx, onChange, updateMenuPosition]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            setQuery('');
            setOpen((v) => !v);
          }
        }}
        className={`inline-flex items-center justify-between gap-2 text-right transition-colors select-none ${
          disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:bg-[var(--ui-surface-muted)]'
        } ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        } border border-[var(--ui-border-strong)] rounded-md bg-[var(--ui-surface)] text-[var(--ui-text)] focus:outline-none focus:border-[var(--ui-primary)] ${className}`}
        style={{ fontFamily: "'Vazirmatn', 'Instrument Sans', 'Vazir', Tahoma, sans-serif" }}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : ''}</span>
        <ChevronDown
          className={`shrink-0 opacity-65 transition-transform duration-150 ${
            compact ? 'w-3 h-3' : 'w-3.5 h-3.5'
          } ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open &&
        menuPos &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            dir="rtl"
            aria-label={ariaLabel}
            className="fixed z-[9999] flex flex-col overflow-hidden rounded-lg border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] shadow-xl"
            style={{
              top: menuPos.top,
              left: menuPos.left !== undefined ? menuPos.left : 'auto',
              right: menuPos.right !== undefined ? menuPos.right : 'auto',
              minWidth: menuPos.minWidth,
              maxWidth: menuPos.maxWidth,
              maxHeight: menuPos.maxHeight,
              fontFamily: "'Vazirmatn', 'Instrument Sans', 'Vazir', Tahoma, sans-serif",
            }}
          >
            {searchable && (
              <div className="p-1.5 border-b border-[var(--ui-border)] bg-[var(--ui-surface)] shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--ui-text-muted)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    className="w-full pr-8 pl-2.5 py-1.5 text-xs rounded-md border border-[var(--ui-border-strong)] bg-[var(--ui-surface-muted)] text-[var(--ui-text)] focus:outline-none focus:border-[var(--ui-primary)] focus:bg-[var(--ui-surface)]"
                    style={{ fontFamily: "'Vazirmatn', 'Instrument Sans', 'Vazir', Tahoma, sans-serif" }}
                  />
                </div>
              </div>
            )}

            <div className="overflow-y-auto p-1 space-y-0.5 flex-1">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-3 text-center text-xs text-[var(--ui-text-muted)]">
                  {emptyText}
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightIdx;
                  return (
                    <button
                      key={`${opt.value}-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightIdx(idx)}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                        triggerRef.current?.focus();
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-right transition-colors cursor-pointer ${
                        compact ? 'text-[11px]' : 'text-xs'
                      } ${
                        isSelected
                          ? 'bg-[var(--ui-surface-muted)] text-[var(--ui-primary)] font-bold'
                          : isHighlighted
                            ? 'bg-[var(--ui-surface-muted)] text-[var(--ui-text)] font-medium'
                            : 'text-[var(--ui-text)] font-medium hover:bg-[var(--ui-surface-muted)]'
                      }`}
                      style={{ fontFamily: "'Vazirmatn', 'Instrument Sans', 'Vazir', Tahoma, sans-serif" }}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-[var(--ui-primary)]" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
