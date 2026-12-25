import React, { useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { toPersianDigits } from '../utils/mixedTextHelpers';

export interface RichWysiwygHandle {
  focus: () => void;
  toggleFormat: (cmd: 'bold' | 'underline') => void;
  insertText: (text: string) => void;
  insertList: (mode: 'ol_fa' | 'ol_en' | 'ul' | 'indent', isEnDefault?: boolean) => void;
}

interface RichWysiwygEditorProps {
  value: string;
  onChange: (nextValue: string, meta?: { isTyping?: boolean }) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onFormatStateChange?: (state: { bold: boolean; underline: boolean }) => void;
  dir?: 'rtl' | 'ltr' | 'auto';
  placeholder?: string;
  minHeightClass?: string;
  className?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildWysiwygImgChipHtml(rawTok: string): string {
  const m = /^\{\{\s*IMG:(\d+):((?:data:image\/|media\.php\?id=|uploads\/|https?:\/\/)[^}\s]+)\s*\}\}$/.exec(rawTok);
  if (!m) return escapeHtml(rawTok);
  const w = Math.max(24, Math.min(90, parseInt(m[1], 10) || 60));
  return `<span class="inline-flex items-center align-middle p-0.5 mx-0.5 rounded border border-slate-200 bg-slate-50 select-none" contenteditable="false" data-raw-img="${escapeHtml(rawTok)}"><img loading="lazy" decoding="async" src="${escapeHtml(m[2])}" alt="تصویر" style="max-height:42px;max-width:${w}px;width:auto;height:auto;object-fit:contain;border-radius:3px;display:block;" /></span>`;
}

function buildWysiwygTableChipHtml(rawTok: string): string {
  const m = /^\[\[TABLE(?:\s+([^\]|]*))?\|([\s\S]*)\]\]$/.exec(rawTok);
  if (!m) return escapeHtml(rawTok);
  const meta = (m[1] || '').trim();
  const body = m[2] || '';
  const dir = /\bdir=ltr\b/.test(meta) ? 'ltr' : 'rtl';
  const hdr = !/\bhdr=0\b/.test(meta);
  const mgMatch = /\b(?:merges|mg)=([0-9,;]+)/.exec(meta);
  const bsToken = '\u0001BS\u0001';
  const rawRows = body.split('||').map((rr) =>
    rr.split('|').map((c) =>
      String(c || '')
        .replace(/\\\\/g, bsToken)
        .replace(/\\n(?![A-Za-z])/g, '\n')
        .replace(/\\p(?![A-Za-z])/g, '|')
        .replace(/\\b(?![A-Za-z])/g, ']')
        .replaceAll(bsToken, '\\')
        .replace(/¦/g, '|')
        .replace(/］］/g, ']]')
        .trim()
    )
  );
  const rCnt = rawRows.length;
  const cCnt = Math.max(1, ...rawRows.map((r) => r.length));
  rawRows.forEach((r) => { while (r.length < cCnt) r.push(''); });

  const origin: Record<string, { rs: number; cs: number }> = {};
  const covered: Record<string, boolean> = {};
  if (mgMatch) {
    mgMatch[1].split(';').forEach((chunk) => {
      const p = chunk.trim().split(',').map((x) => parseInt(x.trim(), 10));
      if (p.length === 4 && p.every((n) => Number.isFinite(n)) && p[0] >= 0 && p[1] >= 0 && (p[2] > 1 || p[3] > 1)) {
        const rs = Math.max(1, Math.min(rCnt - p[0], p[2]));
        const cs = Math.max(1, Math.min(cCnt - p[1], p[3]));
        origin[`${p[0]}:${p[1]}`] = { rs, cs };
        for (let rr = p[0]; rr < p[0] + rs; rr++) {
          for (let cc = p[1]; cc < p[1] + cs; cc++) {
            if (rr !== p[0] || cc !== p[1]) covered[`${rr}:${cc}`] = true;
          }
        }
      }
    });
  }

  let tableHtml = `<table dir="${dir}" style="width:100%;border-collapse:collapse;table-layout:fixed;background:#fff;margin-top:4px;"><tbody>`;
  for (let r = 0; r < rCnt; r++) {
    const isHdr = hdr && r === 0;
    tableHtml += `<tr style="background:${isHdr ? '#f1f5f9' : '#ffffff'};">`;
    for (let c = 0; c < cCnt; c++) {
      const ck = `${r}:${c}`;
      if (covered[ck]) continue;
      const sp = origin[ck] || { rs: 1, cs: 1 };
      const imgRe = /\{\{\s*IMG:(\d+):((?:data:image\/|media\.php\?id=|uploads\/|https?:\/\/)[^}\s]+)\s*\}\}/g;
      const imgs: string[] = [];
      const txtOnly = String(rawRows[r][c] || '')
        .replace(imgRe, (_f, _w, src) => {
          imgs.push(`<img loading="lazy" decoding="async" src="${escapeHtml(src)}" alt="تصویر" style="max-height:38px;max-width:60px;width:auto;height:auto;object-fit:contain;border-radius:3px;display:inline-block;margin:1px;" />`);
          return '';
        })
        .replace(/\*\*/g, '')
        .replace(/__/g, '')
        .trim();
      const shortTxt = txtOnly.length > 48 ? `${txtOnly.slice(0, 48)}…` : txtOnly;
      const cellContent = `${imgs.join('')}${shortTxt ? `<div style="font-size:10px;line-height:1.35;color:#334155;overflow:hidden;text-overflow:ellipsis;word-break:break-word;">${escapeHtml(shortTxt)}</div>` : (!imgs.length ? '<span style="font-size:10px;color:#94a3b8;">—</span>' : '')}`;
      tableHtml += `<td${sp.cs > 1 ? ` colspan="${sp.cs}"` : ''}${sp.rs > 1 ? ` rowspan="${sp.rs}"` : ''} style="border:1px solid #cbd5e1;padding:3px 4px;text-align:center;vertical-align:middle;">${cellContent}</td>`;
    }
    tableHtml += '</tr>';
  }
  tableHtml += '</tbody></table>';

  return `<div class="my-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 p-1.5 select-none" contenteditable="false" data-raw-table="${escapeHtml(rawTok)}"><div dir="rtl" style="display:flex;align-items:center;justify-content:space-between;font-size:10.5px;font-weight:700;color:#065f46;gap:6px;"><span>جدول (${toPersianDigits(rCnt)}×${toPersianDigits(cCnt)})</span><span style="font-size:10px;color:#047857;">برای ویرایش از دکمه جدول پایین استفاده کنید</span></div>${tableHtml}</div>`;
}

export function mdToWysiwygHtml(mdStr: string): string {
  const s = String(mdStr || '').replace(/\r\n?/g, '\n');
  if (!s) return '';

  const parseInline = (str: string): string => {
    let out = '';
    let i = 0;
    const n = str.length;
    while (i < n) {
      if (str.slice(i, i + 7) === '[[TABLE') {
        const tEnd = str.indexOf(']]', i);
        if (tEnd !== -1) {
          out += buildWysiwygTableChipHtml(str.slice(i, tEnd + 2));
          i = tEnd + 2;
          continue;
        }
      }
      if (str.slice(i, i + 6) === '{{IMG:') {
        const iEnd = str.indexOf('}}', i);
        if (iEnd !== -1) {
          out += buildWysiwygImgChipHtml(str.slice(i, iEnd + 2));
          i = iEnd + 2;
          continue;
        }
      }
      if (str.slice(i, i + 2) === '$$') {
        const dEnd = str.indexOf('$$', i + 2);
        if (dEnd !== -1) {
          out += escapeHtml(str.slice(i, dEnd + 2)).replace(/\n/g, '<br>');
          i = dEnd + 2;
          continue;
        }
      }
      if (str[i] === '$' && (i === 0 || str[i - 1] !== '\\') && str[i + 1] && !/\s/.test(str[i + 1])) {
        let sEnd = -1;
        for (let k = i + 1; k < n; k++) {
          if (str[k] === '\n') break;
          if (str[k] === '$' && !/\s/.test(str[k - 1])) {
            sEnd = k;
            break;
          }
        }
        if (sEnd !== -1) {
          out += escapeHtml(str.slice(i, sEnd + 1));
          i = sEnd + 1;
          continue;
        }
      }
      if (str.slice(i, i + 2) === '**' && str[i + 2] !== undefined && str[i + 2] !== '\n') {
        const bEnd = str.indexOf('**', i + 2);
        if (bEnd !== -1 && str.slice(i + 2, bEnd).indexOf('\n') === -1 && bEnd > i + 2) {
          out += '<strong>' + parseInline(str.slice(i + 2, bEnd)) + '</strong>';
          i = bEnd + 2;
          continue;
        }
      }
      if (str.slice(i, i + 2) === '__' && str[i + 2] !== undefined && str[i + 2] !== '\n') {
        const uEnd = str.indexOf('__', i + 2);
        if (uEnd !== -1 && str.slice(i + 2, uEnd).indexOf('\n') === -1 && uEnd > i + 2) {
          const uInner = str.slice(i + 2, uEnd);
          const isDunder = /^(?:init|name|main|str|repr|len|eq|call|dict|class|module|file|new|del|add|sub|mul|truediv|floordiv|mod|pow|iter|next|enter|exit|getitem|setitem|contains|doc)$/i.test(uInner);
          if (isDunder) {
            out += escapeHtml(str.slice(i, uEnd + 2));
          } else {
            out += '<u>' + parseInline(uInner) + '</u>';
          }
          i = uEnd + 2;
          continue;
        }
      }
      if (str[i] === '\n') {
        out += '<br>';
      } else {
        out += escapeHtml(str[i]);
      }
      i++;
    }
    return out;
  };

  let html = parseInline(s);
  if (s.slice(-1) === '\n') {
    html += '<br>';
  }
  return html;
}

const BLOCK_TAGS = new Set(['DIV', 'P', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE']);

type Token = { t: 'txt'; v: string; b: boolean; u: boolean; raw?: boolean } | { t: 'nl' };

export function wysiwygDomToMd(root: HTMLElement | null): string {
  if (!root) return '';
  const tokens: Token[] = [];

  const pushText = (t: string | null, b: boolean, u: boolean) => {
    const clean = String(t || '').replace(/\u00A0/g, ' ').replace(/\u200B/g, '');
    if (clean !== '') tokens.push({ t: 'txt', v: clean, b, u });
  };
  const pushRaw = (raw: string | null) => {
    if (raw) tokens.push({ t: 'txt', v: raw, b: false, u: false, raw: true });
  };
  const pushNl = () => tokens.push({ t: 'nl' });
  const isSentinelEmptyBlock = (el: HTMLElement) =>
    el.childNodes.length === 1 &&
    el.childNodes[0].nodeType === 1 &&
    (el.childNodes[0] as HTMLElement).tagName === 'BR';

  const resolveStyles = (el: HTMLElement, curB: boolean, curU: boolean) => {
    let b = curB;
    let u = curU;
    const tag = el.tagName;
    if (tag === 'B' || tag === 'STRONG') b = true;
    if (tag === 'U' || tag === 'INS') u = true;
    if (el.style) {
      const fw = (el.style.fontWeight || '').toLowerCase();
      if (fw === 'bold' || fw === 'bolder' || parseInt(fw, 10) >= 600) b = true;
      else if (fw === 'normal' || fw === 'lighter' || fw === '400') b = false;
      const td = (el.style.textDecorationLine || el.style.textDecoration || '').toLowerCase();
      if (td.includes('underline')) u = true;
      else if (td === 'none') u = false;
    }
    return { b, u };
  };

  const walkChildren = (parent: Node, curB: boolean, curU: boolean) => {
    const list = parent.childNodes;
    for (let i = 0; i < list.length; i++) {
      const nd = list[i];
      if (nd.nodeType === 3) {
        pushText(nd.nodeValue, curB, curU);
      } else if (nd.nodeType === 1) {
        const el = nd as HTMLElement;
        const rawTbl = el.getAttribute('data-raw-table');
        if (rawTbl !== null) {
          if (tokens.length > 0 && tokens[tokens.length - 1].t !== 'nl') pushNl();
          pushRaw(rawTbl);
          if (i < list.length - 1) pushNl();
          continue;
        }
        const rawImg = el.getAttribute('data-raw-img');
        if (rawImg !== null) {
          pushRaw(rawImg);
          continue;
        }
        const tg = el.tagName;
        if (tg === 'BR') {
          if (i === list.length - 1 && parent instanceof HTMLElement && BLOCK_TAGS.has(parent.tagName)) {
            continue;
          }
          pushNl();
          continue;
        }
        const st = resolveStyles(el, curB, curU);
        if (BLOCK_TAGS.has(tg)) {
          if (tokens.length > 0 && tokens[tokens.length - 1].t !== 'nl') pushNl();
          if (isSentinelEmptyBlock(el)) {
            pushNl();
          } else {
            walkChildren(el, st.b, st.u);
            if (i < list.length - 1 && tokens.length > 0 && tokens[tokens.length - 1].t !== 'nl') {
              pushNl();
            }
          }
        } else {
          walkChildren(el, st.b, st.u);
        }
      }
    }
  };

  walkChildren(root, false, false);

  const lines: Array<Array<{ v: string; b: boolean; u: boolean; raw?: boolean }>> = [[]];
  for (const tk of tokens) {
    if (tk.t === 'nl') lines.push([]);
    else lines[lines.length - 1].push({ v: tk.v, b: tk.b, u: tk.u, raw: tk.raw });
  }

  const mdLines = lines.map((lineRuns) => {
    const merged: Array<{ v: string; b: boolean; u: boolean; raw?: boolean }> = [];
    for (const cur of lineRuns) {
      const prev = merged.length > 0 ? merged[merged.length - 1] : null;
      if (prev && !prev.raw && !cur.raw && prev.b === cur.b && prev.u === cur.u) {
        prev.v += cur.v;
      } else {
        merged.push({ ...cur });
      }
    }
    return merged
      .map((run) => {
        if (run.raw || !run.v.trim()) return run.v;
        let s = run.v;
        if (run.u) s = `__${s}__`;
        if (run.b) s = `**${s}**`;
        return s;
      })
      .join('');
  });

  if (mdLines.length === 2 && mdLines[0] === '' && mdLines[1] === '') return '';
  let res = mdLines.join('\n');
  if (
    res.slice(-1) === '\n' &&
    root.lastChild &&
    root.lastChild.nodeType === 1 &&
    (root.lastChild as HTMLElement).tagName === 'BR'
  ) {
    const prevSib = root.lastChild.previousSibling;
    if (!prevSib || prevSib.nodeType !== 1 || (prevSib as HTMLElement).tagName !== 'BR') {
      res = res.slice(0, -1);
    }
  }
  return res;
}

export const RichWysiwygEditor = React.forwardRef<RichWysiwygHandle, RichWysiwygEditorProps>(
  (
    {
      value,
      onChange,
      onUndo,
      onRedo,
      onFormatStateChange,
      dir = 'rtl',
      placeholder = '',
      minHeightClass = 'min-h-[82px]',
      className = '',
    },
    ref
  ) => {
    const editorRef = useRef<HTMLDivElement | null>(null);
    const lastMdRef = useRef<string>(value || '');
    const savedRangeRef = useRef<Range | null>(null);

    const placeCaretAtEnd = useCallback(() => {
      const el = editorRef.current;
      if (!el) return;
      try {
        const range = document.createRange();
        range.selectNodeContents(el);
        range.collapse(false);
        const sel = window.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(range);
          savedRangeRef.current = range.cloneRange();
        }
      } catch {
        // ignore selection errors
      }
    }, []);

    const saveCurrentSelection = useCallback(() => {
      const el = editorRef.current;
      const sel = window.getSelection();
      if (!el || !sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);
      if (el.contains(range.commonAncestorContainer)) {
        savedRangeRef.current = range.cloneRange();
      }
    }, []);

    const restoreSavedSelection = useCallback(() => {
      const el = editorRef.current;
      const sel = window.getSelection();
      if (!el || !sel) return;
      if (sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
        return;
      }
      if (savedRangeRef.current && el.contains(savedRangeRef.current.commonAncestorContainer)) {
        try {
          sel.removeAllRanges();
          sel.addRange(savedRangeRef.current);
          return;
        } catch {
          // fallback to end
        }
      }
      placeCaretAtEnd();
    }, [placeCaretAtEnd]);

    const emitFormatState = useCallback(() => {
      if (!onFormatStateChange) return;
      const el = editorRef.current;
      const sel = window.getSelection();
      const inside = Boolean(
        el &&
          sel &&
          sel.anchorNode &&
          (el === sel.anchorNode || el.contains(sel.anchorNode)) &&
          document.activeElement === el
      );
      let bold = false;
      let underline = false;
      if (inside) {
        try {
          bold = Boolean(document.queryCommandState('bold'));
        } catch {
          bold = false;
        }
        try {
          underline = Boolean(document.queryCommandState('underline'));
        } catch {
          underline = false;
        }
      }
      onFormatStateChange({ bold, underline });
    }, [onFormatStateChange]);

    useEffect(() => {
      const el = editorRef.current;
      if (!el) return;
      const incoming = String(value || '');
      if (el.innerHTML === '' && incoming !== '') {
        el.innerHTML = mdToWysiwygHtml(incoming);
        lastMdRef.current = incoming;
      }
    }, []);

    useEffect(() => {
      const el = editorRef.current;
      if (!el) return;
      const incoming = String(value || '');
      if (incoming !== lastMdRef.current) {
        const wasFocused = document.activeElement === el;
        el.innerHTML = mdToWysiwygHtml(incoming);
        lastMdRef.current = incoming;
        if (wasFocused) {
          placeCaretAtEnd();
          emitFormatState();
        }
      }
    }, [value, placeCaretAtEnd, emitFormatState]);

    useEffect(() => {
      const handleSelectionChange = () => {
        saveCurrentSelection();
        emitFormatState();
      };
      document.addEventListener('selectionchange', handleSelectionChange);
      return () => document.removeEventListener('selectionchange', handleSelectionChange);
    }, [saveCurrentSelection, emitFormatState]);

    const syncFromDom = useCallback(
      (isTyping: boolean) => {
        const el = editorRef.current;
        if (!el) return;
        const md = wysiwygDomToMd(el);
        lastMdRef.current = md;
        onChange(md, { isTyping });
        saveCurrentSelection();
        emitFormatState();
      },
      [onChange, saveCurrentSelection, emitFormatState]
    );

    const insertTextImpl = useCallback(
      (text: string) => {
        const el = editorRef.current;
        if (!el) return;
        el.focus();
        restoreSavedSelection();
        try {
          document.execCommand('insertText', false, text);
        } catch {
          const next = String(lastMdRef.current || '') + text;
          el.innerHTML = mdToWysiwygHtml(next);
        }
        syncFromDom(false);
      },
      [restoreSavedSelection, syncFromDom]
    );

    useImperativeHandle(
      ref,
      () => ({
        focus: () => {
          const el = editorRef.current;
          if (!el) return;
          el.focus();
          restoreSavedSelection();
          emitFormatState();
        },
        toggleFormat: (cmd: 'bold' | 'underline') => {
          const el = editorRef.current;
          if (!el) return;
          el.focus();
          restoreSavedSelection();
          try {
            document.execCommand('styleWithCSS', false, 'false');
          } catch {
            // ignore
          }
          try {
            document.execCommand(cmd, false);
          } catch {
            // ignore
          }
          syncFromDom(false);
        },
        insertText: insertTextImpl,
        insertList: (mode: 'ol_fa' | 'ol_en' | 'ul' | 'indent', isEnDefault = false) => {
          const el = editorRef.current;
          if (!el) return;
          el.focus();
          restoreSavedSelection();
          const sel = window.getSelection();
          const selectedStr =
            sel && sel.rangeCount > 0 && el.contains(sel.anchorNode) ? sel.toString() : '';

          let insertion = '';
          if (mode === 'indent') {
            insertion = selectedStr
              ? selectedStr
                  .split('\n')
                  .map((l) => `    ${l}`)
                  .join('\n')
              : '    ';
          } else {
            const defaultLines =
              mode === 'ol_en' || isEnDefault
                ? ['Item 1', 'Item 2', 'Item 3', 'Item 4']
                : ['مورد اول', 'مورد دوم', 'مورد سوم', 'مورد چهارم'];
            const lines = selectedStr.trim() !== '' ? selectedStr.split('\n') : defaultLines;
            insertion = lines
              .map((line, i) => {
                const clean = line.replace(/^\s*(?:[0-9۰-۹]+[.)\-]\s*|•\s*)/, '');
                if (mode === 'ol_fa') return `${toPersianDigits(i + 1)}. ${clean}`;
                if (mode === 'ol_en') return `${i + 1}. ${clean}`;
                return `• ${clean}`;
              })
              .join('\n');
          }
          insertTextImpl(insertion);
        },
      }),
      [emitFormatState, insertTextImpl, restoreSavedSelection, syncFromDom]
    );

    const isEmpty = !String(value || '');

    return (
      <div className="relative w-full">
        {isEmpty && placeholder && (
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-x-3 top-2 text-xs leading-6 text-slate-400 line-clamp-2"
            dir={dir}
          >
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          spellCheck={false}
          dir={dir}
          onInput={() => syncFromDom(true)}
          onBlur={() => {
            saveCurrentSelection();
            const el = editorRef.current;
            if (!el) return;
            const md = wysiwygDomToMd(el);
            if (md !== lastMdRef.current) {
              lastMdRef.current = md;
              onChange(md, { isTyping: false });
            }
            emitFormatState();
          }}
          onFocus={() => {
            saveCurrentSelection();
            emitFormatState();
          }}
          onKeyUp={() => {
            saveCurrentSelection();
            emitFormatState();
          }}
          onMouseUp={() => {
            saveCurrentSelection();
            emitFormatState();
          }}
          onPaste={(e) => {
            e.preventDefault();
            const txt = e.clipboardData?.getData('text/plain') || '';
            insertTextImpl(txt);
          }}
          onKeyDown={(e) => {
            const mod = e.ctrlKey || e.metaKey;
            if (!mod) return;
            const k = (e.key || '').toLowerCase();
            if (k === 'z' && !e.shiftKey) {
              e.preventDefault();
              onUndo?.();
            } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
              e.preventDefault();
              onRedo?.();
            } else if (k === 'b') {
              e.preventDefault();
              try {
                document.execCommand('styleWithCSS', false, 'false');
              } catch {
                // ignore
              }
              try {
                document.execCommand('bold', false);
              } catch {
                // ignore
              }
              syncFromDom(false);
            } else if (k === 'u') {
              e.preventDefault();
              try {
                document.execCommand('styleWithCSS', false, 'false');
              } catch {
                // ignore
              }
              try {
                document.execCommand('underline', false);
              } catch {
                // ignore
              }
              syncFromDom(false);
            }
          }}
          className={`w-full border border-slate-300 rounded-lg px-3 py-2 text-xs leading-6 text-slate-900 bg-white focus:outline-none focus:border-sky-700 whitespace-pre-wrap break-words overflow-y-auto [&_strong]:font-extrabold [&_b]:font-extrabold [&_u]:underline [&_u]:underline-offset-[3px] ${minHeightClass} ${className}`}
        />
      </div>
    );
  }
);

RichWysiwygEditor.displayName = 'RichWysiwygEditor';
