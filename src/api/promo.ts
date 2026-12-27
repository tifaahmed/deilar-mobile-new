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
  /** Whose coupon it is when the code is one store's own. */
  coupon_store?: { id: number; name: string } | null;
  /** percent | fixed | free_shipping */
  discount_type?: 'percent' | 'fixed' | 'free_shipping' | string | null;
  discount: number;
  goods_discount: number;
  shipping_discount: number;
  min_amount?: number | null;
  /** Maximum discount cap (EGP), when the code has one. */
  max_discount?: number | null;
  order_code?: string;
  /** Returned by the check when a basket was priced. */
  subtotal?: number;
  shipping?: number;
  total?: number;
}

export const checkPromo = (context: PromoContext, code: string, purchase: PromoPurchase, token?: string | null) =>
  apiPost<{ data: PromoCheck }>('/mobile/promo/check', { code, context, ...purchase }, undefined, token ?? undefined).then((r) => r.data);
