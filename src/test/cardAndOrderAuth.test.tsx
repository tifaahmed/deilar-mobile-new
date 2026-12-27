import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as session from '../utils/session';
import { cardImageSrc, cardImageUrl } from '../api/auth';
import { fetchOrder, payOrder, uploadReceipt } from '../api/orders';

const fetchMock = vi.fn();
const signIn = (token: string | null) => vi.spyOn(session, 'getSession').mockReturnValue({ token } as ReturnType<typeof session.getSession>);
const authOf = (i: number) => (fetchMock.mock.calls[i][1]?.headers as Record<string, string> | undefined)?.Authorization;

beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async () => new Response(JSON.stringify({ order: {}, payment: {} }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  vi.stubGlobal('fetch', fetchMock);
  URL.createObjectURL = vi.fn(() => 'blob:card');
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('a member proves who they are for their own card and orders', () => {
  it('fetches the card image with the token', async () => {
    signIn('t1');
    await expect(cardImageSrc('123456', 'front')).resolves.toBe('blob:card');
    expect(authOf(0)).toBe('Bearer t1');
  });

  it('uses the plain address when signed out', async () => {
    signIn(null);
    await expect(cardImageSrc('123456', 'back')).resolves.toBe(cardImageUrl('123456', 'back'));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the token on order actions', async () => {
    signIn('t2');
    await fetchOrder('DL-AAAAAAAA');
    await payOrder('DL-AAAAAAAA');
    await uploadReceipt('DL-AAAAAAAA', new File(['x'], 'r.png'));
    expect([authOf(0), authOf(1), authOf(2)]).toEqual(['Bearer t2', 'Bearer t2', 'Bearer t2']);
  });
});
