import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchOrder, payOrder } from '../api/orders';
import { rememberOrderPhone } from '../utils/orders';

describe('a guest order is opened with its phone', () => {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ order: { order_code: 'DL-AAAA1111' }, payment: {} }), { status: 200 }));

  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('sends the phone the order was placed with, as a header and never in the address', async () => {
    rememberOrderPhone('DL-AAAA1111', '01012345678');
    await fetchOrder('DL-AAAA1111');
    await payOrder('DL-AAAA1111');

    for (const [url, init] of fetchMock.mock.calls as unknown as [string, RequestInit][]) {
      expect((init.headers as Record<string, string>)['X-Order-Phone']).toBe('01012345678');
      expect(url).not.toContain('01012345678');
    }
  });
});
