import { apiPost } from './http';

export interface FriendRow {
  rank: number;
  /** The number as the app sent it (null on my own row). */
  phone: string | null;
  name: string;
  points: number;
  me: boolean;
}

/** My ranking among these phone numbers: the backend picks the players and ranks them; it stores no number. */
export const fetchFriends = (token: string, phones: string[]): Promise<FriendRow[]> =>
  apiPost<{ data: { friends: FriendRow[] } }>('/loyalty/friends', { phones }, undefined, token).then((r) => r.data.friends);
