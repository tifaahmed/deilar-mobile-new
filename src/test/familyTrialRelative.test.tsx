import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { FamilyCircle } from '../components/FamilyCircle';
import { LanguageProvider } from '../context/LanguageContext';

vi.mock('../api/family', async (orig) => ({
  ...(await orig<typeof import('../api/family')>()),
  fetchFamilyOverview: vi.fn().mockResolvedValue({
    role: 'primary',
    can_add_relatives: true,
    former: [],
    current: [
      { id: 1, name: 'Ahmed Ali', phone: null, avatar_url: null, membership_number: '100001', is_primary: true, is_me: true, relationship: null, relationship_label: null, is_active: true, approval_status: 'approved', state: 'trial', is_trial: true, expires_on: '2026-12-20', points: 0, badges: [] },
      { id: 2, name: 'Omar Ahmed', phone: null, avatar_url: null, membership_number: '100002', is_primary: false, is_me: false, editable: true, relationship: 'son', relationship_label: 'Son', is_active: true, approval_status: 'approved', state: 'trial', is_trial: true, expires_on: '2026-12-20', points: 0, badges: [] },
      { id: 3, name: 'Sara Ahmed', phone: null, avatar_url: null, membership_number: '100003', is_primary: false, is_me: false, editable: true, relationship: 'daughter', relationship_label: 'Daughter', is_active: true, approval_status: 'approved', state: 'expired', is_trial: false, expires_on: '2026-10-01', points: 0, badges: [] },
    ],
  }),
}));

describe('a relative on a trial card', () => {
  it('is marked Trial, says it must be paid to be fully active, shows the end date and leads to the payment page', async () => {
    window.history.replaceState(null, '', '/card');
    render(<LanguageProvider><FamilyCircle token="t" dark={false} /></LanguageProvider>);
    await waitFor(() => expect(screen.getByText('Omar Ahmed')).toBeTruthy());

    expect(screen.getByTestId('relative-state-2').textContent).toMatch(/تجريبي|Trial/);
    expect(screen.getByTestId('relative-state-3').textContent).toMatch(/انتهى|Expired/);
    expect(screen.queryByTestId('relative-state-1')).toBeNull();

    fireEvent.click(screen.getByText('Omar Ahmed'));
    const box = screen.getByTestId('relative-pay-2');
    expect(box.textContent).toMatch(/2026-12-20/);
    expect(box.textContent).toMatch(/يتفعّل بشكل كامل|activate it fully/);
    fireEvent.click(box.querySelector('button')!);
    expect(window.location.pathname + window.location.search).toContain('pay');
  });
});
