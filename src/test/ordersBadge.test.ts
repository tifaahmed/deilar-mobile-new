import { describe, it, expect } from 'vitest';
import { isAwaitingDelivery, type StoredOrder } from '../utils/orders';

const o = (deliveryValue?: string, paymentValue?: string): StoredOrder => ({ code: 'DL-1', savedAt: '', placedAt: null, total: 1, itemCount: 1, summary: '', image: null, deliveryValue, paymentValue });

describe('orders badge', () => {
  it('counts only orders still pending on delivery', () => {
    expect(isAwaitingDelivery(o('pending', 'pending'))).toBe(true);
    expect(isAwaitingDelivery(o('pending', 'accepted'))).toBe(true);
    expect(isAwaitingDelivery(o('pending', 'canceled'))).toBe(false);
    expect(isAwaitingDelivery(o('pending', 'refunded'))).toBe(false);
    expect(isAwaitingDelivery(o('processing', 'accepted'))).toBe(false);
    expect(isAwaitingDelivery(o('completed', 'accepted'))).toBe(false);
    expect(isAwaitingDelivery(o())).toBe(false);
  });

  it('never counts a physical-card or relative-fee order (they are not product orders)', () => {
    expect(isAwaitingDelivery({ ...o('pending', 'pending'), source: 'physical_card' })).toBe(false);
    expect(isAwaitingDelivery({ ...o('pending', 'accepted'), source: 'relative_fee' })).toBe(false);
    expect(isAwaitingDelivery({ ...o('pending', 'pending'), source: null })).toBe(true);
  });
});
