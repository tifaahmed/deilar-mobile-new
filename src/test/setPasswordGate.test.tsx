import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const api = vi.hoisted(() => ({ changePassword: vi.fn(), fetchMembership: vi.fn() }));
vi.mock('../api/auth', () => ({ changePassword: api.changePassword }));
vi.mock('../api/membership', () => ({ fetchMembership: api.fetchMembership }));
vi.mock('../utils/reportError', () => ({ reportClientError: vi.fn() }));

import { SetPasswordGate } from '../components/SetPasswordGate';
import { LanguageProvider } from '../context/LanguageContext';
import { updateSession } from '../utils/session';

const show = (onLogout = vi.fn()) => render(<LanguageProvider><SetPasswordGate onLogout={onLogout} /></LanguageProvider>);
const member = { has_card: true, has_password: false, can_set_password: true };

beforeEach(() => {
  vi.clearAllMocks();
  updateSession({ token: 'tok-1' });
  api.fetchMembership.mockResolvedValue(member);
  api.changePassword.mockResolvedValue({});
});

describe('the mandatory first password', () => {
  it('stays until a long enough password is saved', async () => {
    const user = userEvent.setup();
    show();
    await user.type(await screen.findByTestId('first-password'), 'abc');
    await user.click(screen.getByTestId('first-password-save'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(api.changePassword).not.toHaveBeenCalled();
    await user.type(screen.getByTestId('first-password'), 'd-12345678999');
    await user.click(screen.getByTestId('first-password-save'));
    await waitFor(() => expect(screen.queryByTestId('set-password-popup')).not.toBeInTheDocument());
    expect(api.changePassword).toHaveBeenCalledWith('tok-1', 'abcd-1234567');
  });

  it('stays open when saving fails, and lets the member sign out', async () => {
    const user = userEvent.setup();
    const onLogout = vi.fn();
    api.changePassword.mockRejectedValue(new Error('offline'));
    show(onLogout);
    await user.type(await screen.findByTestId('first-password'), '1111');
    await user.click(screen.getByTestId('first-password-save'));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(onLogout).toHaveBeenCalled();
  });

  it.each([
    ['has a password', { ...member, has_password: true }],
    ['holds no card yet', { ...member, has_card: false }],
    ['is staff', { ...member, can_set_password: false }],
    ['is on an older backend', { has_card: true }],
  ])('is not shown to a member who %s', async (_, status) => {
    api.fetchMembership.mockResolvedValue(status);
    show();
    await waitFor(() => expect(api.fetchMembership).toHaveBeenCalled());
    expect(screen.queryByTestId('set-password-popup')).not.toBeInTheDocument();
  });
});
