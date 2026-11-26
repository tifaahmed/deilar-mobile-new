import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

const api = vi.hoisted(() => ({ listTransfers: vi.fn() }));
vi.mock('../api/transfers', () => ({ listTransfers: api.listTransfers }));
vi.mock('../utils/quizStore', () => ({ refreshLoyalty: vi.fn() }));
vi.mock('../context/LanguageContext', () => ({ useIsAr: () => true }));
const nav = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('../router', () => ({ navigate: nav.navigate }));

import { PUSH_RECEIVED_EVENT, TransferReceivedPopup } from '../components/TransferReceivedPopup';
import { clearSession, updateSession } from '../utils/session';

const incoming = (id: number, net = 100) => ({ id, direction: 'in', kind: 'points', amount: net, net, status: 'accepted', other: 'منى ••78', note: null, expires_at: null, at: null });
const reply = (transfers: unknown[]) => api.listTransfers.mockResolvedValue({ enabled: true, kinds: { points: true, wallet: true }, transfers });

describe('«وصلتك نقاط» pop-up', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    clearSession();
    updateSession({ token: 't', phone: '01011111111' });
  });

  it('stays silent about old transfers, then pops up by itself when a new one lands and leads to the sharing page', async () => {
    reply([incoming(1)]);
    render(<TransferReceivedPopup />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.queryByTestId('transfer-received')).toBeNull();

    reply([incoming(2, 250), incoming(1)]);
    await act(async () => { window.dispatchEvent(new Event(PUSH_RECEIVED_EVENT)); await Promise.resolve(); });
    const box = await screen.findByTestId('transfer-received');
    expect(box.textContent).toMatch(/٢٥٠|250/);
    expect(box.textContent).toContain('منى ••78');

    fireEvent.click(screen.getByRole('button', { name: 'روح شوف' }));
    expect(nav.navigate).toHaveBeenCalledWith('/account/share');
    expect(screen.queryByTestId('transfer-received')).toBeNull();
  });

  it('does not show the same transfer twice', async () => {
    localStorage.setItem('deilar_transfers_seen_v1:01011111111', JSON.stringify([]));
    reply([incoming(5)]);
    const { unmount } = render(<TransferReceivedPopup />);
    fireEvent.click(await screen.findByRole('button', { name: 'تمام' }));
    unmount();
    render(<TransferReceivedPopup />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.queryByTestId('transfer-received')).toBeNull();
  });
});
