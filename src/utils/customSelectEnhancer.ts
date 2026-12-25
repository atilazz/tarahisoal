// Global React-safe custom dropdown enhancer: intercepts native <select> popups
// and renders a crisp Vazirmatn theme-matched popover menu without mutating React's DOM tree.

let initialized = false;
let activeSelect: HTMLSelectElement | null = null;
let popoverEl: HTMLDivElement | null = null;
let highlightedIndex = -1;

function ensurePopover(): HTMLDivElement {
  if (popoverEl && document.body.contains(popoverEl)) return popoverEl;
  popoverEl = document.createElement('div');
  popoverEl.id = 'tarrah-custom-select-popover';
  popoverEl.className = 'tcs-popover';
  popoverEl.setAttribute('role', 'listbox');
  popoverEl.setAttribute('dir', 'rtl');
  popoverEl.style.display = 'none';
  document.body.appendChild(popoverEl);
  return popoverEl;
}

function setNativeSelectValue(sel: HTMLSelectElement, nextVal: string) {
  const prevVal = sel.value;
  const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  if (desc && typeof desc.set === 'function') {
    desc.set.call(sel, nextVal);
  } else {
    sel.value = nextVal;
  }
  if (prevVal !== nextVal) {
    sel.dispatchEvent(new Event('input', { bubbles: true }));
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

export function closeCustomSelectPopover() {
  if (popoverEl) {
    popoverEl.style.display = 'none';
    popoverEl.innerHTML = '';
  }
  if (activeSelect) {
    activeSelect.removeAttribute('data-tcs-open');
    activeSelect = null;
  }
  highlightedIndex = -1;
}

function getEnabledOptionButtons(pop: HTMLDivElement): HTMLButtonElement[] {
  return Array.from(pop.querySelectorAll<HTMLButtonElement>('button.tcs-opt:not([disabled])'));
}

function updateHighlight(pop: HTMLDivElement, idx: number) {
  const btns = getEnabledOptionButtons(pop);
  if (btns.length === 0) return;
  const clamped = ((idx % btns.length) + btns.length) % btns.length;
  highlightedIndex = clamped;
  btns.forEach((b, i) => {
    const isHl = i === clamped;
    b.classList.toggle('is-hl', isHl);
    if (isHl) b.scrollIntoView({ block: 'nearest' });
  });
}

function positionPopover(sel: HTMLSelectElement, pop: HTMLDivElement) {
  const rect = sel.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const minW = Math.min(Math.max(rect.width, 160), vw - 16);
  const availableFromRight = rect.right - 8;
  const anchorRight = availableFromRight >= minW;
  const maxW = anchorRight
    ? Math.min(440, Math.max(minW, availableFromRight))
    : Math.min(440, vw - 16);

  pop.style.left = anchorRight ? 'auto' : '8px';
  pop.style.right = anchorRight ? `${Math.round(Math.max(8, vw - rect.right))}px` : 'auto';
  pop.style.minWidth = `${Math.round(minW)}px`;
  pop.style.maxWidth = `${Math.round(maxW)}px`;
  pop.style.visibility = 'hidden';
  pop.style.display = 'block';

  const popRect = pop.getBoundingClientRect();
  const spaceBelow = vh - rect.bottom - 8;
  const spaceAbove = rect.top - 8;
  const openAbove = spaceBelow < Math.min(popRect.height, 260) && spaceAbove > spaceBelow;

  const top = openAbove
    ? Math.max(8, rect.top - Math.min(popRect.height, spaceAbove) - 4)
    : Math.min(vh - 16, rect.bottom + 4);

  pop.style.top = `${Math.round(top)}px`;
  pop.style.maxHeight = `${Math.max(120, Math.min(300, openAbove ? spaceAbove - 6 : spaceBelow - 6))}px`;
  pop.style.visibility = 'visible';
}

function openPopoverFor(sel: HTMLSelectElement) {
  if (sel.disabled || sel.multiple || sel.size > 1) return;
  if (activeSelect === sel && popoverEl && popoverEl.style.display === 'block') {
    closeCustomSelectPopover();
    return;
  }

  closeCustomSelectPopover();
  const pop = ensurePopover();
  activeSelect = sel;
  sel.setAttribute('data-tcs-open', '1');
  pop.innerHTML = '';

  const checkSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M20 6 9 17l-5-5"/></svg>';

  const appendOption = (opt: HTMLOptionElement, parent: HTMLElement) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tcs-opt' + (opt.selected ? ' is-selected' : '');
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', opt.selected ? 'true' : 'false');
    if (opt.disabled) btn.disabled = true;

    const labelSpan = document.createElement('span');
    labelSpan.className = 'tcs-opt-label';
    labelSpan.textContent = opt.textContent || '';
    btn.appendChild(labelSpan);

    if (opt.selected) {
      const checkWrap = document.createElement('span');
      checkWrap.className = 'tcs-opt-check';
      checkWrap.innerHTML = checkSvg;
      btn.appendChild(checkWrap);
    }

    btn.addEventListener('mousedown', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
    });
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const targetSelect = activeSelect;
      closeCustomSelectPopover();
      if (targetSelect) {
        setNativeSelectValue(targetSelect, opt.value);
        targetSelect.focus();
      }
    });
    parent.appendChild(btn);
  };

  Array.from(sel.children).forEach((child) => {
    if (child.tagName === 'OPTGROUP') {
      const grp = child as HTMLOptGroupElement;
      const lbl = document.createElement('div');
      lbl.className = 'tcs-group-label';
      lbl.textContent = grp.label || '';
      pop.appendChild(lbl);
      Array.from(grp.children).forEach((o) => {
        if (o.tagName === 'OPTION') appendOption(o as HTMLOptionElement, pop);
      });
    } else if (child.tagName === 'OPTION') {
      appendOption(child as HTMLOptionElement, pop);
    }
  });

  positionPopover(sel, pop);

  const btns = getEnabledOptionButtons(pop);
  const selIdx = btns.findIndex((b) => b.classList.contains('is-selected'));
  if (selIdx >= 0) {
    updateHighlight(pop, selIdx);
  }
}

export function initGlobalCustomSelects() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  document.addEventListener(
    'mousedown',
    (ev) => {
      const target = ev.target as HTMLElement | null;
      if (!target) return;
      if (popoverEl && popoverEl.contains(target)) return;

      const sel = target.closest('select') as HTMLSelectElement | null;
      if (sel && !sel.multiple && sel.size <= 1 && !sel.disabled && !sel.hasAttribute('data-native-select')) {
        ev.preventDefault();
        sel.focus();
        openPopoverFor(sel);
        return;
      }

      if (activeSelect) {
        closeCustomSelectPopover();
      }
    },
    true
  );

  document.addEventListener('keydown', (ev) => {
    if (activeSelect && popoverEl && popoverEl.style.display === 'block') {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        const s = activeSelect;
        closeCustomSelectPopover();
        s?.focus();
        return;
      }
      if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        updateHighlight(popoverEl, highlightedIndex + 1);
        return;
      }
      if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        updateHighlight(popoverEl, highlightedIndex - 1);
        return;
      }
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        const btns = getEnabledOptionButtons(popoverEl);
        if (highlightedIndex >= 0 && btns[highlightedIndex]) {
          btns[highlightedIndex].click();
        } else {
          closeCustomSelectPopover();
        }
        return;
      }
    } else {
      const focused = document.activeElement;
      if (
        focused instanceof HTMLSelectElement &&
        !focused.multiple &&
        focused.size <= 1 &&
        !focused.disabled &&
        !focused.hasAttribute('data-native-select') &&
        (ev.key === ' ' || ev.key === 'Enter' || ev.key === 'ArrowDown' || ev.key === 'ArrowUp')
      ) {
        ev.preventDefault();
        openPopoverFor(focused);
      }
    }
  });

  window.addEventListener('resize', closeCustomSelectPopover);
  window.addEventListener(
    'scroll',
    (ev) => {
      if (popoverEl && ev.target === popoverEl) return;
      if (activeSelect) closeCustomSelectPopover();
    },
    true
  );
}
