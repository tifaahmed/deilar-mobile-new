import { describe, expect, it } from 'vitest';
import { build } from '../utils/invoicePdf';

describe('a store coupon on the invoice', () => {
  it('names the store on the discount and on each line', () => {
    const text = build({ code: 'DL-1', customer: {}, items: [{ name: 'بن', quantity: 1, unit: 400, total: 400, store: 'متجر البن' }], promoCode: 'BON10', promoDiscount: 40, promoStore: 'متجر البن', delivery: 0, total: 360 }, true).textContent;
    expect(text).toContain('كوبون المتجر: متجر البن (BON10)');
    expect(text).toContain('بن — متجر: متجر البن');
  });
});
