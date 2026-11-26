/**
 * THE RULE: a field being typed in is never hidden behind the on-screen keyboard.
 *
 * One listener for the whole app (installed in `main.tsx`), not code in each form: when any text field gets focus it is
 * scrolled to the middle of the visible area once the keyboard has opened, and again if the keyboard changes size
 * (`visualViewport` resize). `scrollIntoView` scrolls every scrollable ancestor, so it works in the page and inside
 * modals / bottom sheets alike. New forms get this for free; do not write per-form scroll code.
 */
const FIELD = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';

/** Inputs that open no keyboard. */
const NO_KEYBOARD = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'range', 'color', 'image', 'hidden']);

/** The keyboard takes a moment to slide up; scrolling before it has the final height lands in the wrong place. */
export const KEYBOARD_DELAY_MS = 300;

const takesKeyboard = (el: Element | null): el is HTMLElement =>
  !!el && el.matches(FIELD) && !(el instanceof HTMLInputElement && NO_KEYBOARD.has(el.type)) && !(el as HTMLInputElement).disabled && !(el as HTMLInputElement).readOnly;

export function installKeyboardGuard(doc: Document = document, win: Window = window): () => void {
  let current: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  /* A popup is a full-screen `fixed` layer with its card centred: scrolling cannot move it, so when the keyboard does NOT shrink the page
     (it only covers the bottom) the layer gets bottom padding the size of the keyboard, which pushes the card up into the visible part,
     and becomes scrollable if the card is taller than what is left. Undone when the keyboard closes. */
  let layer: HTMLElement | null = null;
  let undo: (() => void) | null = null;

  const layerOf = (el: HTMLElement): HTMLElement | null => {
    for (let n = el.parentElement; n && n !== doc.body; n = n.parentElement) {
      const cs = win.getComputedStyle(n);
      if (cs.position === 'fixed' && parseFloat(cs.top) === 0 && parseFloat(cs.bottom) === 0) return n;
    }
    return null;
  };

  const release = () => {
    undo?.();
    undo = null;
    layer = null;
  };

  const lift = (el: HTMLElement) => {
    const vv = win.visualViewport;
    const covered = vv ? Math.max(0, win.innerHeight - vv.height - vv.offsetTop) : 0;
    const found = layerOf(el);
    if (found !== layer) release();
    if (!found) return;
    if (covered < 80) { release(); return; }
    if (!undo) {
      const { paddingBottom, overflowY } = found.style;
      layer = found;
      undo = () => { found.style.paddingBottom = paddingBottom; found.style.overflowY = overflowY; };
    }
    found.style.paddingBottom = `${Math.round(covered)}px`;
    found.style.overflowY = 'auto';
  };

  const reveal = (el: HTMLElement) => {
    if (!el.isConnected || doc.activeElement !== el) return;
    lift(el);
    el.scrollIntoView?.({ block: 'center', inline: 'nearest', behavior: 'smooth' });
  };

  const later = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => current && reveal(current), ms);
  };

  const onFocusIn = (e: FocusEvent) => {
    const target = e.target as Element | null;
    if (!takesKeyboard(target)) return;
    current = target;
    later(KEYBOARD_DELAY_MS);
  };
  const onFocusOut = () => {
    current = null;
    clearTimeout(timer);
    // Moving from one field to the next re-lifts at once; a real blur lets go after a beat.
    setTimeout(() => { if (!current) release(); }, 150);
  };
  const onViewport = () => current && later(100);

  doc.addEventListener('focusin', onFocusIn);
  doc.addEventListener('focusout', onFocusOut);
  win.visualViewport?.addEventListener('resize', onViewport);

  return () => {
    clearTimeout(timer);
    release();
    doc.removeEventListener('focusin', onFocusIn);
    doc.removeEventListener('focusout', onFocusOut);
    win.visualViewport?.removeEventListener('resize', onViewport);
  };
}
