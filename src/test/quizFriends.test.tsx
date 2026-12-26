import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const fetchFriends = vi.hoisted(() => vi.fn());
vi.mock('../api/friends', () => ({ fetchFriends }));
vi.mock('../utils/session', () => ({ useSession: () => ({ token: 't', phone: '01011111111' }) }));
vi.mock('../context/LanguageContext', () => ({ useIsAr: () => true }));
vi.mock('../utils/reportError', () => ({ reportClientError: vi.fn() }));

import { QuizFriends } from '../components/QuizFriends';
const contactsApi = vi.hoisted(() => ({ readContacts: vi.fn(), canRead: true }));
vi.mock('../utils/contacts', async (orig) => ({ ...(await orig<typeof import('../utils/contacts')>()), readContacts: contactsApi.readContacts, canReadContacts: () => contactsApi.canRead }));
import { normalizePhone, sha256Hex, sha256Plain, toE164, uniqueContacts } from '../utils/contacts';

const me = { rank: 1, phone: null, name: 'منى ع.', points: 50, me: true };

beforeEach(() => { localStorage.clear(); fetchFriends.mockReset(); contactsApi.readContacts.mockReset(); });

describe('rank among friends', () => {
  it('writes every contact number one way and once', () => {
    expect(normalizePhone('+20 102 222 2222')).toBe('01022222222');
    expect(normalizePhone('٠١٠٢٢٢٢٢٢٢٢')).toBe('01022222222');
    expect(normalizePhone('123')).toBe('');
    expect(uniqueContacts([{ phone: '01022222222', name: 'عمر' }, { phone: '+201022222222', name: 'تاني' }])).toEqual([{ phone: '01022222222', name: 'عمر' }]);
  });

  it('adds a friend by number and shows the typed name with the backend rank', async () => {
    const user = userEvent.setup();
    fetchFriends.mockImplementation(async (_t: string, phones: string[]) => (phones.includes('01022222222') ? [{ rank: 1, phone: '01022222222', name: 'عمر ح.', points: 200, me: false }, { ...me, rank: 2 }] : [me]));
    render(<QuizFriends />);
    await user.type(screen.getByTestId('friend-phone'), '01022222222');
    await user.type(screen.getByLabelText('اسمه'), 'عمورة');
    await user.click(screen.getByTestId('friend-add'));
    expect(await screen.findByText('عمورة')).toBeTruthy();
    expect(document.querySelectorAll('ol li').length).toBe(2);
    expect(localStorage.getItem('deilar_quiz_friends_01011111111')).toContain('01022222222');

    await user.click(screen.getByRole('button', { name: 'شيل عمورة' }));
    await waitFor(() => expect(document.querySelectorAll('ol li').length).toBe(1));
  });

  it('says a typed number is not playing yet', async () => {
    const user = userEvent.setup();
    fetchFriends.mockResolvedValue([me]);
    render(<QuizFriends />);
    await user.type(screen.getByTestId('friend-phone'), '01033333333');
    await user.click(screen.getByTestId('friend-add'));
    expect(await screen.findByRole('status')).toHaveTextContent('لسه مبيلعبش');
  });

  it('writes numbers as E.164 and hashes them with SHA-256 on the phone', async () => {
    expect(toE164('01012345678')).toBe('+201012345678');
    expect(toE164('+20 101 234 5678')).toBe('+201012345678');
    expect(toE164('00201012345678')).toBe('+201012345678');
    expect(toE164('+44 7911 123456')).toBe('+447911123456');
    expect(toE164('123')).toBe('');
    const abc = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
    expect(await sha256Hex('abc')).toBe(abc);
    expect(sha256Plain(new TextEncoder().encode('abc'))).toBe(abc);
  });

  it('does not touch the contacts until the member allows on the explanation screen', async () => {
    const user = userEvent.setup();
    fetchFriends.mockResolvedValue([me]);
    contactsApi.readContacts.mockResolvedValue(null);
    render(<QuizFriends />);
    expect(contactsApi.readContacts).not.toHaveBeenCalled();
    expect(fetchFriends).not.toHaveBeenCalled();

    await user.click(screen.getByTestId('friends-sync'));
    expect(screen.getByTestId('friends-consent')).toBeTruthy();
    await user.click(screen.getByTestId('friends-consent-deny'));
    expect(contactsApi.readContacts).not.toHaveBeenCalled();
    expect(screen.queryByTestId('friends-consent')).toBeNull();

    await user.click(screen.getByTestId('friends-sync'));
    await user.click(screen.getByTestId('friends-consent-allow'));
    expect(contactsApi.readContacts).toHaveBeenCalledTimes(1);
    // Refused in the phone prompt: a calm note, typed numbers still work, no second prompt.
    expect(await screen.findByRole('status')).toHaveTextContent('مش هنقرا');
    expect(screen.getByTestId('friend-add')).toBeTruthy();
  });

  it('sends nothing on open, even with numbers saved by an older build', async () => {
    localStorage.setItem('deilar_quiz_friends_01011111111', JSON.stringify({ contacts: [{ phone: '01022222222', name: 'عمر' }], manual: [{ phone: '01033333333', name: '' }] }));
    render(<QuizFriends />);
    await screen.findByTestId('friends-show');
    expect(fetchFriends).not.toHaveBeenCalled();
    expect(contactsApi.readContacts).not.toHaveBeenCalled();
  });

  it('sends contacts only on the button, never saves them, and removing a row sends nothing', async () => {
    const user = userEvent.setup();
    contactsApi.readContacts.mockResolvedValue([{ phone: '01022222222', name: 'عمر' }]);
    fetchFriends.mockResolvedValue([{ rank: 1, phone: '01022222222', name: 'عمر ح.', points: 200, me: false }, { ...me, rank: 2 }]);
    render(<QuizFriends />);
    await user.click(screen.getByTestId('friends-sync'));
    await user.click(screen.getByTestId('friends-consent-allow'));
    expect(await screen.findByText('عمر')).toBeTruthy();
    expect(fetchFriends).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('deilar_quiz_friends_01011111111')).not.toContain('01022222222');

    await user.click(screen.getByRole('button', { name: 'شيل عمر' }));
    expect(fetchFriends).toHaveBeenCalledTimes(1);

    await user.click(screen.getByTestId('friends-clear'));
    expect(localStorage.getItem('deilar_quiz_friends_01011111111')).toBeNull();
  });
});
