import { apiPost } from './http';
import { sha256Hex, toE164 } from '../utils/contacts';

export interface FriendRow {
  rank: number;
  /** The number as the app holds it (null on my own row). */
  phone: string | null;
  name: string;
  points: number;
  me: boolean;
}

/**
 * My ranking among these phone numbers. Only SHA-256 hashes of the E.164 numbers leave the phone (no names, no e-mails, no
 * plain numbers); the backend compares them, returns the players that match and stores nothing. The hash each row comes
 * back with is turned into the number it was made from here, on the phone.
 */
export async function fetchFriends(token: string, phones: string[]): Promise<FriendRow[]> {
  const byHash = new Map<string, string>();
  for (const phone of phones) {
    const e164 = toE164(phone);
    if (e164) byHash.set(await sha256Hex(e164), phone);
  }
  const r = await apiPost<{ data: { friends: FriendRow[] } }>('/loyalty/friends', { hashes: [...byHash.keys()] }, undefined, token);
  return r.data.friends.map((f) => (f.me ? f : { ...f, phone: f.phone ? (byHash.get(f.phone.toLowerCase()) ?? null) : null }));
}
