import type { Contact } from './contacts';

/**
 * Only the numbers the member TYPED are kept on the phone. Numbers from the address book are never
 * written; a list saved by an older build is ignored and overwritten by the next save or by «امسح».
 */
export interface Friends {
  contacts: Contact[];
  manual: Contact[];
}

const PREFIX = 'deilar_quiz_friends_';
const key = (account: string) => `${PREFIX}${account}`;

export function readFriends(account: string): Friends {
  try {
    const saved = JSON.parse(localStorage.getItem(key(account)) ?? '{}') as Partial<Friends>;
    return { contacts: [], manual: saved.manual ?? [] };
  } catch {
    return { contacts: [], manual: [] };
  }
}

export function saveFriends(account: string, friends: Friends): void {
  try {
    localStorage.setItem(key(account), JSON.stringify({ manual: friends.manual }));
  } catch {
    /* storage unavailable: the list shows now and is typed again next time */
  }
}

/** Everything kept for every account on this phone (the «امسح» button, account deletion). */
export function clearAllFriends(): void {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k));
  } catch {
    /* storage unavailable: nothing was kept */
  }
}
