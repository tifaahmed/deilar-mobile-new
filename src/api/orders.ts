import { orderPhone, rememberOrderPhone } from '../utils/orders';
import { getSession } from '../utils/session';
import { ApiError, apiGet, apiGetAuth, apiPost, buildUrl } from './http';

export interface PlacedOrder {
  order_code: string;
  total_amount: number;
  total_amount_before_discount: number | null;
  delivery_price: number;
  /** The pay-on-delivery fee already inside `total_amount`; 0 = none. */
  cod_fee: number;
  /** What the member's wallet paid automatically (products only, never delivery); 0 = nothing. */
  wallet_amount?: number;
  /** Loyalty points spent as a discount (products that accept them), and what they were worth in pounds. */
  points_used?: number;
  points_amount?: number;
  /** What is left to pay in REAL money. */
  amount_due?: number;
  /** The discount code used and what it took off (already out of `total_amount`). */
  promo_code?: string | null;
  promo_discount?: number;
  /** The store whose own coupon it is; null for the administration's codes. */
  promo_store?: { id: number; name: string } | null;
}

/** The two ways to pay online with Paymob: its bank-card form, or a mobile wallet (Vodafone Cash…). */
export type OnlineChannel = 'card' | 'wallet';

/** The online-payment page a buyer is sent to; `checkout_url` is null when the gateway could not be reached. */
export interface PaymentLink {
  /** Paymob's hosted page — the fallback when the embedded form cannot load. */
  checkout_url: string | null;
  /** What the embedded card form (Paymob Pixel) mounts with: one order, valid for an hour. */
  client_secret: string | null;
  public_key: string | null;
  message: string | null;
}

export interface NewOrder {
  name: string;
  phone: string;
  /** The same address the website's checkout collects. */
  addressType: 'home' | 'work' | 'other';
  governorate: string;
  city: string;
  street: string;
  buildingNumber?: string;
  floorNumber?: string;
  apartmentNumber?: string;
  specialMark?: string;
  notes?: string;
  payment: 'cod' | 'transfer-wallet' | 'paymob';
  /** With `paymob`: which Paymob page opens — the bank card form or the mobile wallet. */
  paymobChannel?: OnlineChannel;
  /** Where the purchase receipt is mailed. Optional. */
  email?: string;
  /** The buyer's card: it, not this field, is what earns the member price — the server checks it. */
  membershipNumber?: string;
  /** Spend loyalty points on the products that accept them (default true; the server decides the figures). */
  usePoints?: boolean;
  /** Pay part of the bill from the wallet — only when the buyer pressed for it. */
  useWallet?: boolean;
  /** The discount code the buyer applied; the server prices it and refuses the order if it does not fit. */
  promoCode?: string;
  items: { slug: string; quantity: number }[];
}

/**
 * Places a real order. Prices and delivery are decided by the server; only slugs
 * and quantities are sent. Throws `ApiError` (422 with a message when no product
 * in the basket is still available).
 */
export async function placeOrder(order: NewOrder, token?: string): Promise<PlacedOrder & { payment: PaymentLink | null }> {
  const res = await apiPost<{ order: PlacedOrder; payment: PaymentLink | null }>(
    '/mobile/orders',
    {
      customer_full_name: order.name,
      customer_phone: order.phone,
      customer_email: order.email?.trim() || null,
      // One line composed from the parts, smallest to largest — the same way the website writes it.
      customer_address: [order.street, order.buildingNumber, order.floorNumber, order.apartmentNumber, order.city, order.governorate, order.specialMark]
        .map((part) => part?.trim())
        .filter(Boolean)
        .join(', ')
        .slice(0, 1000),
      customer_address_type: order.addressType,
      customer_governorate: order.governorate,
      customer_city: order.city,
      customer_street: order.street,
      customer_building_number: order.buildingNumber?.trim() || null,
      customer_floor_number: order.floorNumber?.trim() || null,
      customer_apartment_number: order.apartmentNumber?.trim() || null,
      customer_special_mark: order.specialMark?.trim() || null,
      notes: order.notes || null,
      payment_type: order.payment,
      paymob_channel: order.payment === 'paymob' ? order.paymobChannel ?? null : null,
      membership_number: order.membershipNumber || null,
      use_points: order.usePoints ?? false,
      use_wallet: order.useWallet ?? false,
      promo_code: order.promoCode || undefined,
      items: order.items,
    },
    undefined,
    token,
  );

  rememberOrderPhone(res.order.order_code, order.phone);

  return { ...res.order, payment: res.payment ?? null };
}

/** Opens the online payment again for an order not paid yet (declined card, closed page). */
/* An account's order is acted on only with that account's token; a guest order needs none. */
const myToken = () => getSession().token || undefined;
const myAuth = (code: string, token = myToken()): [params?: undefined, token?: string, headers?: Record<string, string>] => {
  const headers = phoneHeader(code);
  if (headers) return [undefined, token, headers];
  return token ? [undefined, token] : [];
};

/* The phone a guest order was placed with; for orders placed before it was kept, the one this device knows. */
const phoneHeader = (code: string): Record<string, string> | undefined => {
  const phone = orderPhone(code) || getSession().phone || getSession().leadPhone;
  return phone ? { 'X-Order-Phone': phone } : undefined;
};

export async function payOrder(orderCode: string, channel?: OnlineChannel): Promise<PaymentLink> {
  const res = await apiPost<{ payment: PaymentLink }>(`/mobile/orders/${encodeURIComponent(orderCode)}/pay`, channel ? { paymob_channel: channel } : {}, ...myAuth(orderCode));
  return res.payment;
}

/** The buyer drops an order that was never paid. It is cancelled (kept in the list as cancelled), never deleted; the server refuses a paid one. */
export async function cancelOrder(orderCode: string, token?: string): Promise<void> {
  await apiPost(`/mobile/orders/${encodeURIComponent(orderCode)}/cancel`, {}, ...myAuth(orderCode, token ?? myToken()));
}

/**
 * The buyer hides an order they no longer want, after confirming. Nothing is deleted: the order drops out of their lists and the
 * admin still sees it, flagged. The server refuses (422) once the order has moved on.
 */
export async function hideOrder(orderCode: string): Promise<OrderDetail> {
  return (await apiPost<{ order: OrderDetail }>(`/mobile/orders/${encodeURIComponent(orderCode)}/hide`, { confirm: true }, ...myAuth(orderCode))).order;
}

/** Attaches a transfer receipt (photo) to an order already placed. */
export async function uploadReceipt(orderCode: string, file: File): Promise<void> {
  const form = new FormData();
  form.append('receipts[]', file);

  const token = myToken();
  const res = await fetch(buildUrl(`/mobile/orders/${encodeURIComponent(orderCode)}/receipt`), { method: 'POST', headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...phoneHeader(orderCode) }, body: form });
  if (!res.ok) throw new ApiError(`Receipt upload failed (${res.status})`, res.status);
}


/** One parcel of an order: one store, several stores sharing a warehouse, or the whole order when the shop ships it all together. */
export interface OrderShipment {
  id: number;
  store_ids: number[];
  store_name: string;
  subtotal: number;
  delivery_price: number;
  free_delivery_threshold: number | null;
  delivery_free_reason: string | null;
  /** The store coupon that came off this parcel (0 = none). */
  promo_discount?: number;
  /** Printable invoice for this parcel (the backend's page; open it in the browser). */
  invoice_url: string;
}

/** What delivery would cost for the basket, split by parcel — written nowhere, same math the order uses. */
export interface ShippingQuote {
  goods_total: number;
  delivery_total: number;
  shipments: { store_ids: number[]; name: string; subtotal: number; delivery_price: number; free_delivery_threshold: number | null; free: boolean; remaining_for_free: number | null }[];
}

/** The basket's delivery per parcel. The server prices it; the app only draws the answer. */
export async function quoteOrder(items: { slug: string; quantity: number }[], opts: { membershipNumber?: string | null; governorate?: string } = {}): Promise<ShippingQuote> {
  const res = await apiPost<{ data: ShippingQuote }>('/mobile/orders/quote', {
    items,
    membership_number: opts.membershipNumber || null,
    customer_governorate: opts.governorate?.trim() || null,
  });
  return res.data;
}

/** The invoice page in the app's language (the page itself is the backend's, printable / "Save as PDF"). */
export function invoiceLink(url: string, isAr: boolean): string {
  return `${url}${url.includes('?') ? '&' : '?'}lang=${isAr ? 'ar' : 'en'}`;
}

export interface OrderItem {
  id: number;
  slug: string;
  name: string;
  image: string | null;
  store_id?: number | null;
  store_name?: string | null;
  quantity: number;
  old_price: number | null;
  new_price: number | null;
  line_total: number;
}

interface Labelled {
  value: string;
  label: string;
}

/** One change of the payment or delivery status. */
export interface StatusMove {
  kind: 'payment' | 'delivery';
  from: Labelled | null;
  to: Labelled | null;
  at: string | null;
}

/** One store's part of an order: its own approval (the store's own decision), delivery and payment status, and small details. */
export interface OrderPart {
  store_id: number;
  store_name: string;
  items_count: number;
  subtotal: number;
  /** The store coupon that came off this part (0 = none). */
  promo_discount?: number;
  promo_code?: string | null;
  promo_store?: { id: number; name: string } | null;
  /** What this store's delivery was charged at; null when the order has no parcel for it. */
  delivery_price: number | null;
  order_status: Labelled;
  delivery_status: Labelled;
  payment_status: Labelled;
  courier: string | null;
  tracking_number: string | null;
  shipped_at: string | null;
  items: { id: number; slug: string | null; name: string; image: string | null; quantity: number; new_price: number | null; line_total: number }[];
}

/** One order as the tracking screen shows it (the API's own snapshot, never the live catalogue). */
export interface OrderDetail {
  order_code: string;
  /** Where it came from: `physical_card` and `relative_fee` orders live in their own screens, never in the products list. */
  source?: string | null;
  placed_at: string | null;
  customer_full_name: string | null;
  customer_phone: string | null;
  customer_address: string | null;
  customer_governorate: string | null;
  membership_number: string | null;
  notes: string | null;
  total_amount: number;
  total_amount_before_discount: number | null;
  total_paid: number;
  delivery_price: number;
  cod_fee?: number;
  wallet_amount?: number;
  points_used?: number;
  points_amount?: number;
  amount_due?: number;
  promo_code?: string | null;
  promo_discount?: number;
  /** The store whose own coupon it is; null for the administration's codes. */
  promo_store?: { id: number; name: string } | null;
  /** The money went back to the wallet (the order was refused or cancelled after the sale). */
  wallet_refunded?: boolean;
  refunded_amount?: number;
  can_pay_online?: boolean;
  /** Paid and not shipped yet: the buyer may ask for the money back (an admin decides). */
  /** The order is still untouched (nothing paid, approved or shipped): the buyer may hide it. The server decides. */
  can_hide?: boolean;
  /** The buyer hid this order; it is left out of their lists (the admin still sees it). */
  hidden_by_buyer?: boolean;
  can_request_refund?: boolean;
  refund_requested?: boolean;
  delivery_free_reason: string | null;
  payment_type: Labelled;
  payment_status: Labelled;
  delivery_status: Labelled;
  cancel_reason: string | null;
  /** How the payment and delivery statuses moved, oldest first (only on the one-order screen). */
  status_history?: StatusMove[];
  awaiting_receipt: boolean;
  accepts_receipts: boolean;
  receipts: unknown[];
  items: OrderItem[];
  /** The order split by parcel; empty on orders placed before the split (draw the order as before). */
  shipments?: OrderShipment[];
  invoice_all_url?: string;
  /** The order split by store, each part with its own statuses; empty when the order has no store lines. */
  parts?: OrderPart[];
}

/** An order by its code — the code is the key, like on the website. Resolves to null when there is no such order. */
export async function fetchOrder(code: string): Promise<OrderDetail | null> {
  try {
    const path = `/mobile/orders/${encodeURIComponent(code)}`;
    const token = myToken();
    const headers = phoneHeader(code);
    if (!token && !headers) return (await apiGet<{ order: OrderDetail }>(path, {}, { ttl: 0 })).order;
    return (await apiGetAuth<{ order: OrderDetail }>(path, token ?? '', undefined, headers)).order;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/** Every order of the signed-in member, newest first (survives clearing the app's data). */
export const fetchMyOrders = (token: string) => apiGetAuth<{ data: OrderDetail[] }>('/orders', token, { per_page: 50 }).then((r) => r.data);

/** Only the member's orders of one kind (e.g. `physical_card`), newest first. */
export const fetchMyOrdersFrom = (token: string, source: string) => apiGetAuth<{ data: OrderDetail[] }>('/orders', token, { per_page: 50, source }).then((r) => r.data);

/** Hands the guest orders this device placed to the member who just signed in. Orders that already belong to someone are left alone. */
export const claimOrders = (token: string, codes: string[]) => apiPost<{ data: { claimed: string[] } }>('/orders/claim', { codes }, undefined, token);

/** Asks customer services to refund a paid order that has not shipped. Only a request: an admin decides. */
export const requestOrderRefund = (token: string, orderCode: string, note?: string) =>
  apiPost<{ data: { requested: boolean; already_requested: boolean } }>(`/orders/${encodeURIComponent(orderCode)}/refund-request`, note ? { note } : {}, undefined, token);
