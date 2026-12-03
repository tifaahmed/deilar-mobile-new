import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const fetchFriends = vi.hoisted(() => vi.fn());
vi.mock('../api/friends', () => ({ fetchFriends }));
vi.mock('../utils/session', () => ({ useSession: () => ({ token: 't', phone: '01011111111' }) }));
vi.mock('../context/LanguageContext', () => ({ useIsAr: () => true }));
vi.mock('../utils/reportError', () => ({ reportClientError: vi.fn() }));

import { QuizFriends } from '../components/QuizFriends';
import { normalizePhone, uniqueContacts } from '../utils/contacts';

const me = { rank: 1, phone: null, name: 'منى ع.', points: 50, me: true };

beforeEach(() => { localStorage.clear(); fetchFriends.mockReset(); });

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
});
