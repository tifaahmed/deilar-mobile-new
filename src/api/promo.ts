import { apiPost } from './http';

/** Where a code is being tried. The backend decides which codes work where (`PromoCodes`). */
export type PromoContext = 'products' | 'physical_cards' | 'membership' | 'relative_fee';

/** What is being bought — never a price: the backend prices it the same way the purchase will. */
export interface PromoPurchase {
  items?: { slug: string; quantity: number }[];
  customer_governorate?: string;
  customer_phone?: string;
  membership_number?: string;
  /** Physical cards: how many cards in all. */
  cards?: number;
  plan?: string;
  relative_ids?: number[];
  use_points?: boolean;
  use_wallet?: boolean;
}

export interface PromoCheck {
  ok: boolean;
  code: string;
  reason: string | null;
  message: string | null;
  title?: string | null;
  discount: number;
  goods_discount: number;
  shipping_discount: number;
  min_amount?: number;
  order_code?: string;
}

export const checkPromo = (context: PromoContext, code: string, purchase: PromoPurchase, token?: string | null) =>
  apiPost<{ data: PromoCheck }>('/mobile/promo/check', { code, context, ...purchase }, undefined, token ?? undefined).then((r) => r.data);
