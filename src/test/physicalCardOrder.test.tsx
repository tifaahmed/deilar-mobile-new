import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PhysicalCardOrder } from '../components/PhysicalCardOrder';
import { LanguageProvider } from '../context/LanguageContext';

const info = vi.hoisted(() => ({
  eligible: true, reason: null, price: 50, shipping_price: 50, cod_fee: 0, max_per_card: 10,
  payment_methods: { online: false, online_card: false, online_wallet: false, cod: true, wallet: false, instapay: false },
  cards: [
    { membership_number: '100001', name: 'Ahmed Ali', relationship: null, is_me: true },
    { membership_number: '100002', name: 'Mona Hassan', relationship: 'wife', is_me: false },
  ],
}));

vi.mock('../api/physicalCards', () => ({
  fetchPhysicalCards: vi.fn().mockResolvedValue(info),
  fetchMyCards: vi.fn().mockResolvedValue([
    { id: 1, kind: 'physical', status: 'active', number: '100001', holder_name: 'Ahmed Ali', is_me: true, copy_of: null },
    { id: 2, kind: 'soft', status: 'active', number: '100001', holder_name: 'Ahmed Ali', is_me: true, copy_of: 1 },
    { id: 3, kind: 'physical', status: 'requested', number: '777001', holder_name: 'Mona Hassan', is_me: false, copy_of: null },
  ]),
  placePhysicalCardOrder: vi.fn(),
}));
vi.mock('../api/auth', () => ({
  fetchProfile: vi.fn().mockResolvedValue({ name: 'Ahmed Ali', phone: '01062587475', email: null }),
  fetchSavedAddress: vi.fn().mockResolvedValue(null),
}));
vi.mock('../api/orders', async (orig) => ({
  ...(await orig<typeof import('../api/orders')>()),
  fetchMyOrdersFrom: vi.fn().mockResolvedValue([
    { order_code: 'DL-CARD0001', source: 'physical_card', total_amount: 100, delivery_status: { value: 'pending', label: 'Pending' }, payment_status: { value: 'pending', label: 'Unpaid' }, items: [] },
  ]),
}));
const held = vi.hoisted(() => ({ total: 5000 }));
vi.mock('../utils/quizStore', () => ({
  refreshLoyalty: vi.fn().mockResolvedValue(undefined),
  useLoyalty: () => ({ total: held.total, pending: 0, money: { points_per_egp: 100, wallet_balance: 30, points_max_per_order: null, points_blocked: null } }),
}));
vi.mock('../api/endpoints', () => ({ fetchShopSettings: vi.fn().mockResolvedValue({ wallet_number: null }) }));

const wrap = () => render(<LanguageProvider><PhysicalCardOrder token="t" /></LanguageProvider>);

describe('PhysicalCardOrder', () => {
  it('lists the cards already held: physical with its soft copy, and a waiting one', async () => {
    wrap();
    await waitFor(() => expect(screen.getByTestId('my-cards')).toBeTruthy());
    const box = screen.getByTestId('my-cards');
    expect(box.textContent).toContain('Soft');
    expect(box.textContent).toContain('777001');
    expect(box.textContent).toContain('Waiting for approval');
  });

  it('draws the backend prices and a running total per copy', async () => {
    wrap();
    await waitFor(() => expect(screen.getAllByText('Mona Hassan').length).toBeGreaterThan(0));

    // One card for the holder to start with: 1 × 50 + 50 shipping = 100.
    expect(screen.getAllByText(/100/).length).toBeGreaterThan(0);

    // Two more for the wife: 3 × 50 + 50 = 200.
    const plus = screen.getAllByLabelText('+');
    fireEvent.click(plus[1]);
    fireEvent.click(plus[1]);
    expect(screen.getAllByText(/200/).length).toBeGreaterThan(0);
  });

  it('explains who may not order instead of showing the form', async () => {
    const api = await import('../api/physicalCards');
    vi.mocked(api.fetchPhysicalCards).mockResolvedValueOnce({ ...info, eligible: false, reason: 'not_current', cards: [] });
    wrap();
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    expect(screen.queryByText(/تأكيد الطلب والدفع|Confirm the order and pay/)).toBeNull();
  });

  it('offers points and the wallet on a press and explains the discount lines', async () => {
    wrap();
    await waitFor(() => expect(screen.getByTestId('points-toggle')).toBeTruthy());
    // 1 card × 50 + 50 shipping = 100 before anything is pressed.
    expect(screen.queryByTestId('points-line')).toBeNull();
    fireEvent.click(screen.getByTestId('wallet-toggle').querySelector('input')!);
    expect(screen.getByTestId('wallet-line').textContent).toContain('-30');
    // Points then cover the whole card price, so the wallet is left alone.
    fireEvent.click(screen.getByTestId('points-toggle').querySelector('input')!);
    expect(screen.getByTestId('points-line').textContent).toContain('-50');
    expect(screen.queryByTestId('wallet-line')).toBeNull();
  });

  it('keeps card orders in their own list on this page', async () => {
    wrap();
    await waitFor(() => expect(screen.getByTestId('card-orders').textContent).toContain('DL-CARD0001'));
  });

  it('says why points cannot be used yet instead of showing nothing', async () => {
    held.total = 40; // less than one pound's worth (100 points = 1 EGP)
    try {
      wrap();
      expect((await screen.findByTestId('points-hint')).textContent).toMatch(/رصيدك|your balance|you have/i);
      expect(screen.queryByTestId('points-toggle')).toBeNull();
    } finally {
      held.total = 5000;
    }
  });
});
