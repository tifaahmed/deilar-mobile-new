import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POPUP_EVERY_MS, markPopupClosed, popupDueIn } from '../utils/session';

describe('how often the new-visitor popup comes', () => {
  beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); vi.setSystemTime(new Date('2026-11-26T10:00:00Z')); });
  afterEach(() => vi.useRealTimers());

  it('is due at once for a visitor who never saw it', () => {
    expect(popupDueIn()).toBe(0);
  });

  it('waits ten minutes after it is closed, and closing again starts the wait again', () => {
    markPopupClosed();
    expect(popupDueIn()).toBe(POPUP_EVERY_MS);
    expect(POPUP_EVERY_MS).toBe(600_000);
    vi.advanceTimersByTime(9 * 60_000);
    expect(popupDueIn()).toBe(60_000);
    markPopupClosed();
    expect(popupDueIn()).toBe(POPUP_EVERY_MS);
    vi.advanceTimersByTime(POPUP_EVERY_MS);
    expect(popupDueIn()).toBe(0);
  });
});
