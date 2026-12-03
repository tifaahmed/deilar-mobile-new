import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const auth = vi.hoisted(() => ({
  phoneHasCard: vi.fn(), phoneHasPassword: vi.fn(), passwordLogin: vi.fn(), changePassword: vi.fn(),
  requestOtp: vi.fn(), verifyOtp: vi.fn(), fetchCard: vi.fn(), cardPhoneHint: vi.fn(), requestCardOtp: vi.fn(),
}));
vi.mock('../api/auth', () => auth);
vi.mock('../api/orders', () => ({ claimOrders: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../utils/reportError', () => ({ reportClientError: vi.fn() }));

import { ApiError } from '../api/http';
import { AccessModal } from '../components/AccessModal';
import { ChangePassword } from '../components/ChangePassword';
import { LanguageProvider } from '../context/LanguageContext';
import { getSession, updateSession } from '../utils/session';

const PHONE = '01012345678';
const signedIn = { token: 'tok-9', user: { id: 1, name: 'Mona', phone: PHONE }, membership: { membership_number: '4821', is_active: true, expiration_date: null } };

const open = (step: 'phone' | 'card') => render(<LanguageProvider><AccessModal onClose={vi.fn()} initialStep={step} /></LanguageProvider>);

beforeEach(() => {
  vi.clearAllMocks();
  updateSession({ token: undefined, cardNumber: undefined, pendingCard: undefined });
  auth.requestOtp.mockResolvedValue({ phone_masked: PHONE, registering: false, code_length: 4, expires_in: 300, resend_after: 60 });
  auth.passwordLogin.mockResolvedValue(signedIn);
});

describe('signing in with a password', () => {
  it('asks a phone that has one for it, and signs in without any code', async () => {
    const user = userEvent.setup();
    auth.phoneHasPassword.mockResolvedValue(true);
    open('phone');
    await user.type(screen.getByPlaceholderText('010xxxxxxxx'), PHONE);
    await user.click(screen.getByRole('button', { name: /Send verification code|Continue/ }));
    await user.type(await screen.findByTestId('password-input'), 'secret-pass-1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(getSession().token).toBe('tok-9'));
    expect(auth.passwordLogin).toHaveBeenCalledWith({ phone: PHONE }, 'secret-pass-1');
    expect(auth.requestOtp).not.toHaveBeenCalled();
  });

  it('«try another way» sends the code; a wrong password says how many tries are left', async () => {
    const user = userEvent.setup();
    auth.phoneHasPassword.mockResolvedValue(true);
    auth.passwordLogin.mockRejectedValue(new ApiError('x', 422, 'invalid_password', { attempts_left: 3 }));
    open('phone');
    await user.type(screen.getByPlaceholderText('010xxxxxxxx'), PHONE);
    await user.click(screen.getByRole('button', { name: /Send verification code|Continue/ }));
    await user.type(await screen.findByTestId('password-input'), 'wrong-pass');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('3 tries left');
    await user.click(screen.getByTestId('try-another-way'));
    expect(await screen.findByPlaceholderText('••••')).toBeInTheDocument();
    expect(auth.requestOtp).toHaveBeenCalledWith(PHONE);
  });

  it('sends the code straight away to a phone with no password', async () => {
    const user = userEvent.setup();
    auth.phoneHasPassword.mockResolvedValue(false);
    open('phone');
    await user.type(screen.getByPlaceholderText('010xxxxxxxx'), PHONE);
    await user.click(screen.getByRole('button', { name: /Send verification code|Continue/ }));
    expect(await screen.findByPlaceholderText('••••')).toBeInTheDocument();
  });

  it('works from a card number too, showing where the code would go', async () => {
    const user = userEvent.setup();
    auth.fetchCard.mockResolvedValue({ number: '4821', has_phone: true });
    auth.cardPhoneHint.mockResolvedValue({ has_phone: true, has_password: true, phone_masked: '•••••••5678' });
    open('card');
    await user.type(screen.getByPlaceholderText('1234'), '4821');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByTestId('password-step')).toHaveTextContent('5678');
    await user.type(screen.getByTestId('password-input'), 'secret-pass-1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(auth.passwordLogin).toHaveBeenCalledWith({ card_number: '4821' }, 'secret-pass-1'));
    expect(auth.requestCardOtp).not.toHaveBeenCalled();
  });
});

describe('changing the password', () => {
  it('asks only for the new one', async () => {
    const user = userEvent.setup();
    updateSession({ token: 'tok-9' });
    auth.changePassword.mockResolvedValue({});
    render(<LanguageProvider><ChangePassword /></LanguageProvider>);
    await user.click(screen.getByTestId('change-password-open'));
    expect(document.querySelectorAll('input')).toHaveLength(1);
    await user.type(screen.getByTestId('new-password'), 'new-pass-1');
    await user.click(screen.getByTestId('change-password-save'));
    await waitFor(() => expect(auth.changePassword).toHaveBeenCalledWith('tok-9', 'new-pass-1'));
    expect(await screen.findByRole('alert')).toHaveTextContent('changed');
  });
});
