import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installKeyboardGuard, KEYBOARD_DELAY_MS } from '../utils/keyboardGuard';

describe('keyboard guard', () => {
  let off: () => void;
  const scroll = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    scroll.mockClear();
    Element.prototype.scrollIntoView = scroll;
    off = installKeyboardGuard();
  });
  afterEach(() => {
    off();
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  const add = (html: string) => {
    document.body.innerHTML = html;
    return document.body.firstElementChild as HTMLElement;
  };

  it('scrolls a focused text field to the middle once the keyboard is up', () => {
    const input = add('<input type="text" />');
    input.focus();
    expect(scroll).not.toHaveBeenCalled();

    vi.advanceTimersByTime(KEYBOARD_DELAY_MS);
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ block: 'center' }));
  });

  it('covers textareas and selects, and ignores fields that open no keyboard', () => {
    add('<textarea></textarea>').focus();
    vi.advanceTimersByTime(KEYBOARD_DELAY_MS);
    expect(scroll).toHaveBeenCalledTimes(1);

    scroll.mockClear();
    add('<input type="checkbox" />').focus();
    vi.advanceTimersByTime(KEYBOARD_DELAY_MS);
    expect(scroll).not.toHaveBeenCalled();
  });

  it('does nothing when the field lost focus before the keyboard finished opening', () => {
    const input = add('<input type="text" />');
    input.focus();
    input.blur();
    vi.advanceTimersByTime(KEYBOARD_DELAY_MS * 2);
    expect(scroll).not.toHaveBeenCalled();
  });

  it('pushes a full-screen popup layer up by the keyboard height, and lets go when the keyboard closes', () => {
    const vv = { height: 400, offsetTop: 0, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    document.body.innerHTML = '<div id="layer" style="position:fixed;top:0;bottom:0;left:0;right:0"><div><input type="text" /></div></div>';
    const layer = document.getElementById('layer') as HTMLElement;
    const input = layer.querySelector('input') as HTMLInputElement;

    input.focus();
    vi.advanceTimersByTime(KEYBOARD_DELAY_MS);
    expect(layer.style.paddingBottom).toBe('400px');
    expect(layer.style.overflowY).toBe('auto');

    input.blur();
    vi.advanceTimersByTime(200);
    expect(layer.style.paddingBottom).toBe('');
    Object.defineProperty(window, 'visualViewport', { value: undefined, configurable: true });
  });
});
