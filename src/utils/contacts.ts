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

/** `null` = the member refused. Names stay on the phone: only the numbers are ever sent. */
export async function readContacts(): Promise<Contact[] | null> {
  if (Capacitor.isNativePlatform()) {
    if ((await Native.requestPermissions()).contacts !== 'granted') return null;
    const { contacts } = await Native.getContacts({ projection: { name: true, phones: true } });
    return uniqueContacts(contacts.flatMap((c) => (c.phones ?? []).map((p) => ({ phone: p.number ?? '', name: c.name?.display ?? '' }))));
  }
  const picked = await webPicker()!.select(['name', 'tel'], { multiple: true });
  return uniqueContacts(picked.flatMap((c) => (c.tel ?? []).map((phone) => ({ phone, name: c.name?.[0] ?? '' }))));
}
