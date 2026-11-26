import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const auth = vi.hoisted(() => ({ fetchProfile: vi.fn() }));
vi.mock('../api/auth', () => auth);
const membership = vi.hoisted(() => ({ subscribe: vi.fn(), quoteSubscription: vi.fn(), fetchMembership: vi.fn() }));
vi.mock('../api/membership', () => membership);
vi.mock('../utils/reportError', () => ({ reportClientError: vi.fn() }));

import { PayPage } from '../components/PayPage';
import { LanguageProvider } from '../context/LanguageContext';
import type { MemberStatus } from '../api/membership';

const status = { price: 1200, months: 12, can_pay_online: true, online_channels: ['card'], contact: {} } as unknown as MemberStatus;

const open = () =>
  render(
    <LanguageProvider>
      <PayPage token="tok" status={status} onDone={vi.fn()} />
    </LanguageProvider>,
  );

const quoteFor = (usePoints: boolean, useWallet: boolean) => ({
  plan: 'year', months: 12, price: 1200, points_per_egp: 100, points_available: 200, wallet_balance: 100,
  points_used: usePoints ? 20000 : 0, points_amount: usePoints ? 200 : 0, wallet_amount: useWallet ? 100 : 0,
  due: 1200 - (usePoints ? 200 : 0) - (useWallet ? 100 : 0),
});

beforeEach(() => {
  vi.clearAllMocks();
  membership.quoteSubscription.mockImplementation((_t: string, b: { usePoints?: boolean; useWallet?: boolean }) => Promise.resolve(quoteFor(!!b.usePoints, !!b.useWallet)));
});

describe('payment page', () => {
  it('does not ask for or show an email', async () => {
    open();

    expect(screen.queryByPlaceholderText(/Email/i)).toBeNull();
    expect(auth.fetchProfile).not.toHaveBeenCalled();
  });

  it('shows the points and wallet discounts and what is left to pay, on a press', async () => {
    open();
    await waitFor(() => expect(screen.getByTestId('points-toggle')).toBeTruthy());
    expect(screen.queryByTestId('points-line')).toBeNull();

    fireEvent.click(screen.getByTestId('points-toggle').querySelector('input')!);
    await waitFor(() => expect(screen.getByTestId('points-line').textContent).toContain('200'));
    fireEvent.click(screen.getByTestId('wallet-toggle').querySelector('input')!);
    await waitFor(() => expect(screen.getByTestId('wallet-line').textContent).toContain('100'));
    expect(screen.getByTestId('pay-breakdown').textContent).toContain('900');
    expect(screen.getByTestId('channel-due').textContent).toContain('900');
  });

  it('arrives with the points already pressed when it opens from the points page', async () => {
    window.history.pushState({}, '', '/card/pay?points=1');
    open();
    await waitFor(() => expect(screen.getByTestId('points-line').textContent).toContain('200'));
    window.history.pushState({}, '', '/');
  });
});
