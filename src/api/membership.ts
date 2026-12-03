import { rememberTrialDays } from '../utils/trialDays';
import { apiGetAuth, apiPost } from './http';
import type { OnlineChannel } from './orders';

/**
 * The card's state, as the backend decides it (`MembershipStatus` in ibusiness_medical).
 * The app only DRAWS it: whether a card is expired, what it costs and who may add
 * relatives are never worked out here, so the website and the app cannot disagree.
 */
/** One way to subscribe: `year` and/or `half`, each with the price and months the backend set (/admin/setting). */
export interface Plan {
  key: 'year' | 'half' | 'month' | string;
  price: number;
  months: number;
  /** The price after the member's referral discount (same as `price` when there is none). */
  discounted_price?: number;
  /** Pounds the referral takes off THIS plan (each plan has its own); 0 = none. */
  referral_discount?: number;
}

export interface CardStatus {
  /** `trial`, `trial_expired`, `active`, `expired`, `inactive`, `pending` or `none`. */
  state: string;
  is_trial: boolean;
  /** False = the admin switched this card's back off: show the front only, never flip. Absent on an older backend. */
  card_has_back?: boolean;
  /** True for a trial that ran out AND a paid card that lapsed: both get the red sign. */
  expired: boolean;
  valid: boolean;
  expires_on: string | null;
  days_left: number;
  price: number;
  months: number;
  /** Length of a NEW free trial in days (backend setting); print it, never assume it. */
  trial_days?: number;
  /** Every plan on sale; absent on an older backend (then `price`/`months` is the only plan). */
  plans?: Plan[];
  /** Pounds a referral takes off the FIRST subscription (0 = none). Draw `plans[].discounted_price`; never subtract here. */
  referral_discount?: number;
  can_pay_online: boolean;
  /** Draw the promo code field on the pay screens. */
  promo_enabled?: boolean;
  /** The ways of paying the admin shows (/admin/setting), in order. Draw exactly these. */
  payment_methods: PayMethod[];
  /** Which online buttons to draw: `card`, `wallet` or both. */
  online_channels?: OnlineChannel[];
  contact: { phone: string | null; phone_international: string | null; whatsapp: string | null; facebook_url: string | null; email: string | null };
}

export interface MemberStatus extends CardStatus {
  has_card: boolean;
  /** The sign-in password: set already, and whether this account may have one (staff accounts may not). */
  has_password?: boolean;
  can_set_password?: boolean;
  /** `relative` rides on somebody else's card: cannot add relatives, may pay to become `primary`. Absent on an older backend. */
  member_type?: 'primary' | 'relative';
  is_relative?: boolean;
  can_upgrade?: boolean;
  /** A primary member who used to be a relative: the old family stays visible. */
  had_family?: boolean;
  membership_number: string | null;
  slug: string | null;
  progress: { overall: { filled: number; total: number; percent: number; missing: string[]; complete: boolean } };
  relatives: { count: number; pending: number; max: number; unlimited?: boolean; degree: string; must_contact_support: boolean; can_add: boolean };
  open_subscription: { id: number; method: string; amount: number; created_at: string } | null;
}

export type PayMethod = 'paymob' | 'cash_on_delivery' | 'vodafone_cash' | 'instapay' | 'wallet';

/** The signed-in member's own card state. Never cached: it changes the moment a payment lands. */
export const fetchMembership = (token: string) =>
  apiGetAuth<{ data: MemberStatus }>('/membership', token).then((r) => {
    rememberTrialDays(r.data.trial_days);
    return r.data;
  });

/**
 * Asks for the free trial card (a name; the phone is the one signed in with).
 * Throws `ApiError` (422) whose `reason` is `phone_taken` or `already_has_card`.
 */
export const startTrial = (token: string, body: { name: string; gender?: 'male' | 'female'; password?: string }) =>
  apiPost<{ data: MemberStatus }>('/membership/trial', body, undefined, token).then((r) => r.data);

/** Pays for the card. Paymob answers with a `checkout_url`; the other methods reach customer services (receipts are files). */
export function subscribe(token: string, body: { method: PayMethod; plan?: string; paymobChannel?: OnlineChannel; email?: string; reference?: string; receipt?: File | null; usePoints?: boolean; useWallet?: boolean; promoCode?: string }) {
  const form = new FormData();
  form.append('method', body.method);
  if (body.plan) form.append('plan', body.plan);
  if (body.paymobChannel) form.append('paymob_channel', body.paymobChannel);
  if (body.email) form.append('email', body.email);
  if (body.reference) form.append('reference', body.reference);
  if (body.usePoints) form.append('use_points', '1');
  if (body.useWallet) form.append('use_wallet', '1');
  if (body.promoCode) form.append('promo_code', body.promoCode);
  if (body.receipt) form.append('receipts[]', body.receipt);

  return apiPost<{ data: { checkout_url: string | null; client_secret: string | null; public_key: string | null; status: MemberStatus; paid?: boolean } }>('/membership/subscribe', form, undefined, token).then((r) => r.data);
}

/** What pressing «use my points» / «pay from my wallet» takes off a plan (the backend counts; nothing is written). */
export interface SubscriptionQuote {
  plan: string;
  months: number;
  price: number;
  points_used: number;
  points_amount: number;
  wallet_amount: number;
  due: number;
  points_per_egp: number;
  /** Pounds the member's points could take off this plan, even when the points toggle is off. */
  points_available: number;
  wallet_balance: number;
  /** What the typed promo code does to this plan; `price` above is already after it. */
  promo?: { ok: boolean; discount: number } | null;
}

export const quoteSubscription = (token: string, body: { plan?: string; usePoints?: boolean; useWallet?: boolean; promoCode?: string }) =>
  apiPost<{ data: SubscriptionQuote }>('/membership/quote', { plan: body.plan, use_points: !!body.usePoints, use_wallet: !!body.useWallet, promo_code: body.promoCode || undefined }, undefined, token).then((r) => r.data);

/** "Please call me to add my relatives" — the trial member's only way to add any. */
export const requestRelatives = (token: string) => apiPost<{ data: { requested: boolean; already_open: boolean } }>('/membership/relatives-request', {}, undefined, token).then((r) => r.data);

/** Pays for a card from its scan screen, with no sign-in. Resolves to what the embedded card form needs, or null when it could not be opened. */
export const subscribeByNumber = (number: string, channel?: OnlineChannel, plan?: string) =>
  apiPost<{ data: { checkout_url: string | null; client_secret: string | null; public_key: string | null } }>(`/card/${encodeURIComponent(number)}/subscribe`, { ...(channel ? { paymob_channel: channel } : {}), ...(plan ? { plan } : {}) })
    .then((r) => r.data)
    .catch(() => null);

/**
 * Asks an admin to change the national ID on the card (it can no longer be edited directly). No pictures are sent;
 * nothing changes until the admin approves it in the dashboard.
 */
export function requestNationalIdChange(token: string, body: { nationalId: string; note?: string }) {
  const form = new FormData();
  form.append('national_id', body.nationalId);
  if (body.note?.trim()) form.append('note', body.note.trim());
  return apiPost<{ data: { requested: boolean; status: string } }>('/membership/national-id-change', form, undefined, token).then((r) => r.data);
}
