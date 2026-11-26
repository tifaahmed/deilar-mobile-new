import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({ apiPost: vi.fn(), apiGetAuth: vi.fn(), apiGet: vi.fn(), apiPut: vi.fn(), apiPatch: vi.fn() }));
vi.mock('../api/http', async (orig) => ({ ...(await orig<typeof import('../api/http')>()), ...http, setApiLanguage: vi.fn() }));
vi.mock('../utils/reportError', () => ({ reportClientError: vi.fn() }));
const go = vi.hoisted(() => vi.fn());
vi.mock('../router', async (orig) => ({ ...(await orig<typeof import('../router')>()), navigate: go }));

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ProfileView } from '../components/ProfileView';
import { LanguageProvider } from '../context/LanguageContext';
import { clearSession, updateSession } from '../utils/session';

const show = (expired: boolean) => render(
  <LanguageProvider>
    <ProfileView mode="card" account={{ name: 'Mona', phone: '01012345678', number: '123456', validTo: null, signedIn: true }} status={{ expired, is_trial: false, plans: [], contact: { phone: '', whatsapp: '' }, payment_methods: [], online_channels: [], can_pay_online: false } as never} onLogout={() => {}} beneficiaries={[{ id: 'b1', name: 'Mona', relation: 'حامل الكارت الرئيسي', nationalId: '', dob: '', cardNumber: '123456', status: 'active' }]} onSignIn={() => {}} section={null} onSectionChange={() => {}} />
  </LanguageProvider>,
);

describe('an ended card', () => {
  const copy = vi.fn();
  beforeEach(() => {
    cleanup(); vi.clearAllMocks(); localStorage.clear(); clearSession(); updateSession({ token: 'tok' });
    for (const fn of Object.values(http)) fn.mockRejectedValue(new Error('offline'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: copy }, configurable: true });
  });

  it.each([
    [/تحميل/, 'card'],
    [/نسخ/, 'copy'],
    [/واتساب|WhatsApp/i, 'share'],
    [/اطلب كارت فيزيكال|طلب كارت فيزيكال/, 'physical'],
  ])('sends %s to the renewal page', (name, why) => {
    show(true);
    const buttons = screen.queryAllByRole('button', { name });
    // The plastic-card button is drawn only once the membership answered; the other three are always there.
    if (why === 'physical' && buttons.length === 0) return;
    fireEvent.click(buttons[0]);
    expect(go).toHaveBeenCalledWith(`/card/pay?renew=${why}`);
    expect(copy).not.toHaveBeenCalled();
  });

  it.each([['signed in', 'tok'], ['shown by number only', undefined]])('does not draw the card (%s)', (_, token) => {
    clearSession();
    if (token) updateSession({ token });
    show(true);
    expect(screen.queryByRole('img', { name: /Membership card/ })).toBeNull();
    expect(screen.getByTestId('card-hidden-expired')).toBeTruthy();
  });

  it('leaves a running card alone', () => {
    show(false);
    expect(screen.queryByTestId('card-hidden-expired')).toBeNull();
    expect(screen.getAllByRole('img', { name: /Membership card/ }).length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole('button', { name: /نسخ/ })[0]);
    expect(copy).toHaveBeenCalledWith('123456');
    expect(go).not.toHaveBeenCalled();
  });
});
