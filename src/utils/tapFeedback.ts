/**
 * One rule for the GAMES only (since 2026-12-06, owner; everywhere else a tap is a plain tap with no sound): everything pressable is a 3D key. It sinks the moment the finger lands (with the
 * click), comes back up, and only THEN does what it does, so the press is watched. Same timing as `ui/Key3D`.
 * Installed once in `main.tsx`; a new button needs nothing. The look (raised slab, sunk state) is in `index.css`.
 *  - `data-no-click`: the element gives its own feedback (Key3D, quiz answers). `data-no-delay`: sink and click, act at once.
 *  - Acting at once anyway: form fields and file pickers, links that leave the app (phone, WhatsApp, new tab), map controls,
 *    keyboard presses, a drag (floating buttons, sliders), and a whole-screen surface (backdrop, photo).
 */
import { KEY_DOWN_MS, KEY_UP_MS } from '../components/ui/Key3D';
import { loadClick, playClick } from './clickSound';

const PRESSABLE = [
  'button', 'a[href]', 'summary', 'select', '[role="button"]', '[role="tab"]', '[role="switch"]', '[role="menuitem"]',
  'input[type="button"]', 'input[type="submit"]', 'input[type="reset"]', 'input[type="checkbox"]', 'input[type="radio"]',
  'label:has(input[type="checkbox"], input[type="radio"], input[type="file"])', '.cursor-pointer', '.leaflet-marker-icon',
].join(',');

const AT_ONCE = [
  'input', 'select', 'label', '[data-no-delay]', '.leaflet-container *', 'a[target="_blank"]', 'a[download]',
  'a[href^="tel:"]', 'a[href^="mailto:"]', 'a[href^="http"]', 'a[href^="whatsapp:"]',
].join(',');

/** A finger that travelled farther than this was dragging, not pressing. */
const DRAG_PX = 6;
/** A label passes its tap on to its input: that is one tap, one click. */
const SAME_TAP_MS = 60;

/** The 3D press and the click sound belong to the games only (owner 2026-12-06): `App` sets `data-game` on <html> while a game page is open. */
export const inGames = (): boolean => document.documentElement.hasAttribute('data-game');

export function pressTarget(from: EventTarget | null): HTMLElement | null {
  if (!inGames() || !(from instanceof Element) || from.closest('[data-no-click]')) return null;
  const el = from.closest<HTMLElement>(PRESSABLE);
  if (!el || el.matches(':disabled, [aria-disabled="true"]')) return null;
  return el;
}

const wholeScreen = (el: HTMLElement) => el.getBoundingClientRect().height > window.innerHeight * 0.5;
/** An element placed by its own inline transform (map pins, a dragged grip) is never moved: that would displace it. */
const canMove = (el: HTMLElement) => !el.style.transform && !el.closest('.leaflet-marker-pane') && !wholeScreen(el);

/** Returns the function that removes the rule (tests). `trustedOnly` ignores clicks made by code, such as a download link. */
export function installTapFeedback({ trustedOnly = true }: { trustedOnly?: boolean } = {}): () => void {
  let last = -Infinity;
  let start: { x: number; y: number; el: HTMLElement } | null = null;
  const replays = new WeakSet<Event>();

  const release = (el: HTMLElement, after = 0) => window.setTimeout(() => el.removeAttribute('data-pressed'), after);

  const down = (e: PointerEvent) => {
    const el = pressTarget(e.target);
    start = el ? { x: e.clientX, y: e.clientY, el } : null;
    if (el && canMove(el)) el.setAttribute('data-pressed', '');
  };
  const move = (e: PointerEvent) => {
    // The finger is scrolling or dragging: let the key up.
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > DRAG_PX) release(start.el);
  };
  // No click follows (slid off the key): it comes up. A click, when there is one, arrives before this timer.
  const up = () => { if (start) release(start.el, KEY_DOWN_MS); };
  const cancel = () => { if (start) release(start.el); start = null; };

  const click = (e: MouseEvent) => {
    if (replays.has(e) || (trustedOnly && !e.isTrusted)) return;
    const el = pressTarget(e.target);
    if (!el) return;
    const dragged = !!start && e.detail > 0 && Math.hypot(e.clientX - start.x, e.clientY - start.y) > DRAG_PX;
    start = null;
    if (dragged) { release(el); return; }
    if (e.timeStamp - last >= SAME_TAP_MS) playClick();
    last = e.timeStamp;

    const moves = canMove(el);
    if (moves) { el.setAttribute('data-pressed', ''); release(el, KEY_DOWN_MS); }
    // `detail` 0 = keyboard or code: no finger to watch.
    if (!moves || e.detail === 0 || el.matches(AT_ONCE) || e.defaultPrevented) return;

    // Hold the press back, then make the very same click again on the very same spot.
    e.preventDefault();
    e.stopImmediatePropagation();
    const target = e.target as Element;
    window.setTimeout(() => {
      if (!target.isConnected) return;
      const again = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: e.detail, clientX: e.clientX, clientY: e.clientY });
      replays.add(again);
      target.dispatchEvent(again);
    }, KEY_DOWN_MS + KEY_UP_MS);
  };

  // Capture on the window: before the app's own handlers, and one that stops an event cannot silence the tap.
  window.addEventListener('pointerdown', down, true);
  window.addEventListener('pointermove', move, true);
  window.addEventListener('pointerup', up, true);
  window.addEventListener('pointercancel', cancel, true);
  window.addEventListener('click', click, true);
  loadClick();
  return () => {
    window.removeEventListener('pointerdown', down, true);
    window.removeEventListener('pointermove', move, true);
    window.removeEventListener('pointerup', up, true);
    window.removeEventListener('pointercancel', cancel, true);
    window.removeEventListener('click', click, true);
  };
}
