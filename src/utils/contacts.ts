import { Capacitor, registerPlugin } from '@capacitor/core';

export interface Contact {
  phone: string;
  name: string;
}

/** The most numbers one request carries (the backend's cap). */
export const MAX_FRIEND_PHONES = 5000;

/** Arabic digits folded, everything but digits dropped, an Egyptian mobile written as 01XXXXXXXXX. '' = not a phone number. */
export function normalizePhone(raw: string): string {
  let d = raw.replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0)).replace(/\D/g, '');
  d = d.replace(/^00/, '');
  if (/^20(1\d{9})$/.test(d)) d = `0${d.slice(2)}`;
  else if (/^1\d{9}$/.test(d)) d = `0${d}`;
  return d.length >= 8 && d.length <= 15 ? d : '';
}

/**
 * A number as E.164 ("+201012345678"), or '' when it is not a phone number. A local 0-number is Egyptian (the app's country);
 * "+" / "00" / a number already starting 20 keeps its own country code.
 */
export function toE164(raw: string): string {
  const folded = raw.replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) - 0x06f0)).trim();
  let d = folded.replace(/\D/g, '');
  if (!d) return '';
  if (folded.startsWith('+')) { /* already international */ }
  else if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = `20${d.replace(/^0+/, '')}`;
  else if (/^1\d{9}$/.test(d)) d = `20${d}`;
  return d.length >= 8 && d.length <= 15 ? `+${d}` : '';
}

/** SHA-256 of a text as lower-case hex, computed on the phone (Web Crypto, with a plain fallback where it is missing). */
export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    try {
      return [...new Uint8Array(await subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch { /* fall through to the plain version */ }
  }
  return sha256Plain(bytes);
}

const K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);

/** Plain SHA-256 (FIPS 180-4) for a WebView without `crypto.subtle`. */
export function sha256Plain(data: Uint8Array): string {
  const h = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
  const len = data.length;
  const padded = new Uint8Array(((len + 9 + 63) >> 6) << 6);
  padded.set(data);
  padded[len] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor((len * 8) / 0x100000000));
  view.setUint32(padded.length - 4, (len * 8) >>> 0);
  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  return [...h].map((x) => x.toString(16).padStart(8, '0')).join('');
}

/** One row per number, the first name seen for it. */
export function uniqueContacts(list: Contact[]): Contact[] {
  const seen = new Map<string, Contact>();
  for (const c of list) {
    const phone = normalizePhone(c.phone);
    if (phone && !seen.has(phone)) seen.set(phone, { phone, name: c.name.trim() });
  }
  return [...seen.values()].slice(0, MAX_FRIEND_PHONES);
}

/** The native contacts plugin (`@capacitor-community/contacts`), when the app build carries it. */
interface ContactsPlugin {
  requestPermissions(): Promise<{ contacts: string }>;
  getContacts(options: { projection: { name: boolean; phones: boolean } }): Promise<{ contacts: { name?: { display?: string | null }; phones?: { number?: string | null }[] }[] }>;
}
const Native = registerPlugin<ContactsPlugin>('Contacts');

interface WebPicker {
  select(properties: string[], options: { multiple: boolean }): Promise<{ name?: string[]; tel?: string[] }[]>;
}
const webPicker = (): WebPicker | undefined => (typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { contacts?: WebPicker }).contacts);

/** Whether this phone / browser can hand us contacts at all; otherwise only typed numbers. */
export const canReadContacts = (): boolean => (Capacitor.isNativePlatform() ? Capacitor.isPluginAvailable('Contacts') : !!webPicker());

/**
 * `null` = the member refused. Phone numbers ONLY are read — never names, e-mails or any other field — exactly as the consent
 * screen and NSContactsUsageDescription say (Apple 2.5.19). A row's name comes from the backend (the player's own short name).
 */
export async function readContacts(): Promise<Contact[] | null> {
  if (Capacitor.isNativePlatform()) {
    if ((await Native.requestPermissions()).contacts !== 'granted') return null;
    const { contacts } = await Native.getContacts({ projection: { name: false, phones: true } });
    return uniqueContacts(contacts.flatMap((c) => (c.phones ?? []).map((p) => ({ phone: p.number ?? '', name: '' }))));
  }
  const picked = await webPicker()!.select(['tel'], { multiple: true });
  return uniqueContacts(picked.flatMap((c) => (c.tel ?? []).map((phone) => ({ phone, name: '' }))));
}
