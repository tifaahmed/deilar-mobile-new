import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { PartsSection } from '../components/OrderParts';
import { LanguageProvider } from '../context/LanguageContext';
import type { OrderPart } from '../api/orders';

const part = (over: Partial<OrderPart>): OrderPart => ({
  store_id: 1, store_name: 'Store A', items_count: 2, subtotal: 500, delivery_price: 35,
  order_status: { value: 'success', label: 'Success' }, delivery_status: { value: 'on-delivery', label: 'On delivery' }, payment_status: { value: 'accepted', label: 'Accepted' },
  courier: 'Bosta', tracking_number: 'T-1', shipped_at: null,
  items: [{ id: 1, slug: 'coffee', name: 'Coffee', image: null, quantity: 2, new_price: 250, line_total: 500 }],
  ...over,
});

describe('the order store by store', () => {
  it('shows each store with its own three statuses, tracking and items', () => {
    render(
      <LanguageProvider>
        <PartsSection currency="EGP" parts={[part({}), part({ store_id: 2, store_name: 'Store B', order_status: { value: 'pending', label: 'Pending' }, delivery_status: { value: 'pending', label: 'Pending' }, payment_status: { value: 'pending', label: 'Pending' }, courier: null, tracking_number: null, delivery_price: null, items: [] })]} />
      </LanguageProvider>,
    );

    const cards = screen.getAllByTestId('order-part');
    expect(cards).toHaveLength(2);
    const a = within(cards[0]);
    expect(a.getByText('Store A')).toBeTruthy();
    expect(a.getByText('T-1')).toBeTruthy();
    expect(a.getByText(/Coffee/)).toBeTruthy();
    // Three chips per part: approval, delivery, payment.
    expect(cards[0].querySelectorAll('span.rounded-full')).toHaveLength(3);
    expect(cards[1].querySelectorAll('span.rounded-full')).toHaveLength(3);
    expect(within(cards[1]).queryByText(/T-/)).toBeNull();
  });
});
