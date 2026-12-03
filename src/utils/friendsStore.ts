import type { Contact } from './contacts';

/** The friends kept on this phone, per account: those found among the contacts, and the ones typed by hand. */
export interface Friends {
  contacts: Contact[];
  manual: Contact[];
}

const key = (account: string) => `deilar_quiz_friends_${account}`;

export function readFriends(account: string): Friends {
  try {
    const saved = JSON.parse(localStorage.getItem(key(account)) ?? '{}') as Partial<Friends>;
    return { contacts: saved.contacts ?? [], manual: saved.manual ?? [] };
  } catch {
    return { contacts: [], manual: [] };
  }
}

export function saveFriends(account: string, friends: Friends): void {
  try {
    localStorage.setItem(key(account), JSON.stringify(friends));
  } catch {
    /* storage unavailable: the list shows now and is read again next time */
  }
}
