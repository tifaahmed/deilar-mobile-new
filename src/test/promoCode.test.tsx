import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { PromoCodeField, promoOff, type AppliedPromo } from '../components/PromoCodeField';
import { LanguageProvider } from '../context/LanguageContext';
import { ApiError } from '../api/http';
import { promoErrorText } from '../utils/promoMessages';
import * as api from '../api/promo';

vi.mock('../api/promo', () => ({ checkPromo: vi.fn() }));

const answer = (over: Partial<api.PromoCheck> = {}): api.PromoCheck => ({ ok: true, code: 'SAVE10', reason: null, message: null, discount: 40, goods_discount: 40, shipping_discount: 0, ...over });

function Harness({ cards }: { cards: number }) {
  const [promo, setPromo] = useState<AppliedPromo | null>(null);
  return (
    <LanguageProvider>
      <PromoCodeField context="physical_cards" token="t" purchase={{ cards }} value={promo} onChange={setPromo} />
      <p data-testid="sent">{promo?.code ?? ''}|{promoOff(promo).total}</p>
    </LanguageProvider>
  );
}

const apply = () => {
  fireEvent.change(screen.getByTestId('promo-input'), { target: { value: ' save10 ' } });
  fireEvent.click(screen.getByTestId('promo-apply'));
};

describe('PromoCodeField', () => {
  beforeEach(() => vi.mocked(api.checkPromo).mockReset());

  it('asks the backend and draws its discount, never working one out', async () => {
    vi.mocked(api.checkPromo).mockResolvedValue(answer());
    render(<Harness cards={2} />);
    apply();
    await waitFor(() => expect(screen.getByTestId('promo-saved')).toBeTruthy());
    expect(api.checkPromo).toHaveBeenCalledWith('physical_cards', 'SAVE10', { cards: 2 }, 't');
    expect(screen.getByTestId('sent').textContent).toBe('SAVE10|40');
  });

  it('checks again when the purchase changes and keeps a refused code attached with its reason', async () => {
    vi.mocked(api.checkPromo).mockResolvedValueOnce(answer()).mockResolvedValue(answer({ ok: false, reason: 'min_amount', discount: 0, goods_discount: 0, min_amount: 300 }));
    const view = render(<Harness cards={2} />);
    apply();
    await waitFor(() => expect(screen.getByTestId('promo-saved')).toBeTruthy());
    view.rerender(<Harness cards={1} />);
    await waitFor(() => expect(screen.getByTestId('promo-error').textContent).toContain('300'));
    expect(screen.getByTestId('sent').textContent).toBe('SAVE10|0');
    fireEvent.click(screen.getByTestId('promo-remove'));
    expect(screen.getByTestId('sent').textContent).toBe('|0');
  });

  it('words a purchase the backend refused because of its code', () => {
    const err = new ApiError('x', 422, 'promo_pending_order', { promo: { order_code: 'DL-ABC' } });
    expect(promoErrorText(err, false)).toContain('DL-ABC');
    expect(promoErrorText(new ApiError('x', 422, 'other'), false)).toBeNull();
  });
});
