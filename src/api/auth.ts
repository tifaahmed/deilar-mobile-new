import { saveImage } from '../utils/saveImage';
import { getSession } from '../utils/session';
import { apiDelete, apiGet, apiGetAuth, apiPost, apiPut, apiUrl } from './http';
import type { CardStatus } from './membership';

import { rememberTrialDays } from '../utils/trialDays';

export interface OtpSent {
  phone_masked: string;
  registering: boolean;
  /** This member has a fixed code set by an admin: no SMS is sent; `fixed_until` is the end date (null = no end date). Never the code. */
  member_fixed?: boolean;
  fixed_until?: string | null;
  code_length: number;
  expires_in: number;
  resend_after: number;
}

export interface Verified {
  token: string;
  user: { id: number; name: string | null; phone: string | null };
  membership: { membership_number: string; is_active: boolean; expiration_date: string | null } | null;
}

/** Asks the backend to text a code to `phone`. Throws `ApiError` (`reason`: invalid_phone, cooldown, not_configured, send_failed). */
export const requestOtp = (phone: string) => apiPost<{ data: OtpSent }>('/mobile/auth/otp', { phone }).then((r) => r.data);

/** Trades phone + code for a token. Throws `ApiError` (`reason`: invalid_code, expired, too_many_attempts, unknown_phone). */
export const verifyOtp = (phone: string, code: string) => apiPost<{ data: Verified }>('/mobile/auth/otp/verify', { phone, code }).then((r) => r.data);

/**
 * Whether this phone is already known — it holds a card, or is registered (an account with no card yet). No code is sent.
 * A known phone is signed in with its code; only a stranger is offered the free card first.
 */
export const phoneHasCard = (phone: string) =>
  apiPost<{ data: { has_card: boolean; registered?: boolean; neutral?: boolean; trial_days?: number } }>('/mobile/auth/phone-check', { phone }).then((r) => {
    rememberTrialDays(r.data.trial_days);
    // The server no longer says whether a number holds a card: every visitor gets the offer, worded for both.
    if (r.data.neutral) return false;
    return r.data.has_card || r.data.registered === true;
  });

/** Whether this phone's account has a sign-in password (then it is asked for first; the code stays «another way»). */
export const phoneHasPassword = (phone: string) =>
  apiPost<{ data: { has_password?: boolean } }>('/mobile/auth/phone-check', { phone }).then((r) => r.data.has_password === true);

/**
 * Signs in with a phone number or a card number and the password. Throws `ApiError` (`reason`: invalid_password with
 * `attempts_left`, too_many_attempts, no_password, invalid_phone).
 */
export const passwordLogin = (who: { phone: string } | { card_number: string }, password: string) =>
  apiPost<{ data: Verified }>('/mobile/auth/password', { ...who, password }).then((r) => r.data);

/** Sets the signed-in member's sign-in password: only the new one. Throws `ApiError` (422 `errors.password`, 403 staff_account). */
export const changePassword = (token: string, password: string) => apiPut('/profile/member-password', { password }, token);

/** What sending a code for a card number answers. `has_phone: false` means nothing was sent: the card has no phone yet. */
export interface CardOtpSent {
  has_phone: boolean;
  phone_masked?: string;
  member_fixed?: boolean;
  fixed_until?: string | null;
  code_length?: number;
  expires_in?: number;
  resend_after?: number;
}

/**
 * Card-number sign-in. The code is texted to the phone ON the card (the app only learns it masked); a card with no phone
 * may ADD one — a phone already on a card can never be replaced. Throws `ApiError` (`reason`: unknown_card, cooldown,
 * phone_taken, phone_already_set, invalid_phone, invalid, expired, too_many_attempts).
 */
export const requestCardOtp = (cardNumber: string) =>
  apiPost<{ data: CardOtpSent }>('/mobile/auth/card/otp', { card_number: cardNumber }).then((r) => r.data);

/** The phone on a card, masked to its last 4 digits, BEFORE any code is sent (nothing is texted). `has_phone: false` = the card has none. */
export const cardPhoneHint = (cardNumber: string) =>
  apiPost<{ data: { has_phone: boolean; phone_masked?: string; has_password?: boolean } }>('/mobile/auth/card/phone-hint', { card_number: cardNumber }).then((r) => r.data);

export const verifyCardOtp = (cardNumber: string, code: string) =>
  apiPost<{ data: Verified }>('/mobile/auth/card/otp/verify', { card_number: cardNumber, code }).then((r) => r.data);

/** Texts a code to a NEW phone for a card that has none. */
export const requestCardPhone = (cardNumber: string, phone: string) =>
  apiPost<{ data: CardOtpSent }>('/mobile/auth/card/phone', { card_number: cardNumber, phone }).then((r) => r.data);

/** With the right code the phone is saved on the card and the member is signed in. */
export const verifyCardPhone = (cardNumber: string, phone: string, code: string) =>
  apiPost<{ data: Verified }>('/mobile/auth/card/phone/verify', { card_number: cardNumber, phone, code }).then((r) => r.data);

export const signOut = (token: string) => apiPost('/auth/logout', {}, undefined, token);

/** What the card screen draws; deliberately without contact details. */
export interface CardData {
  number: string;
  active: boolean;
  valid_from: string | null;
  valid_to: string | null;
  holder: string;
  members: { id: number; name: string; relationship: string }[];
  /** trial / expired / active, the price and how to pay or call. Absent on a backend older than trial cards. */
  status?: CardStatus;
  /** Whether a phone is attached to the card. False → the holder is asked to add one. Absent on an older backend. */
  has_phone?: boolean;
}

/** Names are answered only to a signed-in member of that family card, so the sign-in goes with the request. */
export const fetchCard = (number: string, signal?: AbortSignal) => {
  const path = `/mobile/card/${encodeURIComponent(number)}`;
  const token = getSession().token;
  return token ? apiGetAuth<CardData>(path, token) : apiGet<CardData>(path, {}, { signal, ttl: 30_000 });
};

/**
 * The real card artwork the admin's template renders for this member (PNG).
 * Plain image URLs: the browser loads and caches them; the back is only asked
 * for when someone flips the card, as the server renders it on demand.
 */
export const cardImageUrl = (number: string, side: 'front' | 'back') =>
  apiUrl(`/memberships/${encodeURIComponent(number)}/card${side === 'back' ? '/back' : ''}?mode=full`);

/** The card artwork is answered only to the signed-in family, so it is asked for with the token. */
async function fetchCardBlob(number: string, side: 'front' | 'back'): Promise<Blob> {
  const { token } = getSession();
  const url = cardImageUrl(number, side);
  const res = token ? await fetch(url, { headers: { Authorization: `Bearer ${token}` } }) : await fetch(url);
  if (!res.ok) throw new Error(`Card image unavailable (${res.status})`);
  return res.blob();
}

/** Saves the real card image as a file. Rejects if it cannot be fetched, so the caller can fall back. */
export async function downloadCardImageFile(number: string, side: 'front' | 'back'): Promise<void> {
  await saveImage(await fetchCardBlob(number, side), `deilar-card-${number}-${side}.png`);
}

const cardSources = new Map<string, Promise<string>>();

/** An `<img src>` for a card side. Signed in: the image fetched with the token, kept for this run. Signed out: the plain address. */
export function cardImageSrc(number: string, side: 'front' | 'back'): Promise<string> {
  const { token } = getSession();
  if (!token) return Promise.resolve(cardImageUrl(number, side));

  const key = `${token}|${number}|${side}`;
  let src = cardSources.get(key);
  if (!src) {
    src = fetchCardBlob(number, side).then((blob) => URL.createObjectURL(blob));
    src.catch(() => cardSources.delete(key));
    cardSources.set(key, src);
  }
  return src;
}


/** The signed-in member's own details. */
export interface Profile {
  name: string | null;
  email: string | null;
  phone: string | null;
  nationalId: string | null;
  gender: 'male' | 'female' | null;
  /** `YYYY-MM-DD`, or null when not given. */
  dob: string | null;
  jobTitle: string | null;
  companyName: string | null;
  /** How complete the profile is, as the backend counts it (`RegistrationProgress`) — never counted here. */
  progress: { percent: number; missing: string[]; total?: number } | null;
  governorateId: number | null;
  cityId: number | null;
  /** False when the member has no membership row at all, so there is nowhere to save an area. */
  hasMembership: boolean;
  /** The latest national-ID change request, if the member ever filed one. */
  idChange: { status: 'pending' | 'approved' | 'rejected'; new_national_id: string; review_note: string | null } | null;
}

interface ProfileResponse {
  data: {
    user: { name: string | null; email: string | null; phone: string | null; gender?: string | null; date_of_birth?: string | null; membership: { national_id: string | null; job_title?: string | null; company_name?: string | null; governorate_id: number | null; city_id: number | null } | null };
    registration?: { overall?: { percent: number; missing: string[]; total?: number } };
    national_id_change?: Profile['idChange'];
  };
}

export const fetchProfile = (token: string): Promise<Profile> =>
  apiGetAuth<ProfileResponse>('/profile', token).then(({ data: { user, national_id_change, registration } }) => ({
    name: user.name,
    email: user.email,
    phone: user.phone,
    nationalId: user.membership?.national_id ?? null,
    dob: user.date_of_birth ?? null,
    jobTitle: user.membership?.job_title ?? null,
    companyName: user.membership?.company_name ?? null,
    progress: registration?.overall ? { percent: registration.overall.percent, missing: registration.overall.missing, total: registration.overall.total } : null,
    gender: user.gender === 'male' || user.gender === 'female' ? user.gender : null,
    governorateId: user.membership?.governorate_id ?? null,
    cityId: user.membership?.city_id ?? null,
    hasMembership: !!user.membership,
    idChange: national_id_change ?? null,
  }));

/** Saves the editable details. The phone is the login, so it is never changed from here. Throws `ApiError` (422 carries `errors`). */
export const updateProfile = (token: string, body: { name: string; email?: string | null; gender?: 'male' | 'female' | null; date_of_birth?: string | null; job_title?: string | null; company_name?: string | null; national_id?: string | null; governorate_id: number | null; city_id?: number | null }) =>
  apiPut('/profile', body, token);

/** Saves the governorate (and city) on the member's card — the permanent copy of the area picked on this device. */
export const saveMemberArea = (token: string, body: { governorate_id: number; city_id: number | null }) => apiPut('/profile', body, token);

/** The delivery address saved on the signed-in member's card (home first), or null. Only ever sent to the signed-in member. */
export interface SavedAddress {
  type: 'home' | 'work' | 'other' | null;
  street: string | null;
  governorate: string | null;
  city: string | null;
  building_number: string | null;
  floor_number: string | null;
  apartment_number: string | null;
  special_mark: string | null;
}

export const fetchSavedAddress = (token: string) => apiGetAuth<{ address: SavedAddress | null }>('/mobile/me', token).then((r) => r.address);

export type AddressType = 'home' | 'work' | 'other';

/** One address on the member's card, as the backend returns it (names in the current language). */
export interface MemberAddress {
  id: number;
  type: AddressType;
  street: string | null;
  building_number: string | null;
  floor_number: string | null;
  apartment_number: string | null;
  special_mark: string | null;
  governorate_id: number | null;
  governorate_name: string | null;
  city_id: number | null;
  city_name: string | null;
}

/** The addresses on the member's card (one per type). The same rows show in the admin dashboard on the member's page. */
export const fetchAddresses = (token: string) =>
  apiGetAuth<{ data: { addresses: MemberAddress[] } }>('/addresses', token).then((r) => r.data.addresses);

/** Saves (adds or updates) the address of one type. The governorate is required by the backend; the city is optional. */
export const saveAddress = (token: string, body: {
  type: AddressType; governorate_id: number; city_id: number | null; street: string;
  building_number?: string; floor_number?: string; apartment_number?: string; special_mark?: string;
}) => apiPost('/addresses', body, undefined, token);

/** Saves the member's home address on the card (used by the personal-details form). */
export const saveHomeAddress = (token: string, body: { governorate_id: number; city_id: number | null; street: string; building_number?: string }) =>
  saveAddress(token, { type: 'home', ...body });

/**
 * Deletes the signed-in member's account for good. The holder of a primary card takes every relative on it along.
 * Throws `ApiError`. The caller must then clear the session.
 */
export const deleteAccount = (token: string) =>
  apiDelete<{ data: { removed_relatives: number } }>('/account', token, { confirm: true }).then((r) => r.data);
