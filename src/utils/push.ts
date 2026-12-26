import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { apiDelete, apiPost } from '../api/http';
import { navigate } from '../router';

/**
 * Push notifications from the admin's dashboard (Firebase Cloud Messaging).
 *
 * On a phone the app asks permission once, gets this install's FCM token and hands it to the backend
 * (`POST /mobile/push-token`; the member's bearer token rides along when signed in, so the backend can link the phone to the member).
 * The notification itself is drawn by the system when the app is closed or in the background; while the app is open the
 * plugin reports it here and nothing else is needed. Tapping one opens its `url`: an app path (`/products`) or an https link.
 * Every step is best-effort — a failure never blocks the app — and the web build does nothing.
 */
let started = false;
let lastToken: string | null = null;
let member: string | null = null;
/** A delete on its way: a new registration waits for it, so it cannot be wiped by the old one. */
let unlinking: Promise<unknown> = Promise.resolve();

/** The token the server knows, kept so sign-out can delete it even before this launch registered again. */
const TOKEN_KEY = 'deilar_push_token';
/** Set when the delete could not reach the server; retried at the next start. */
const PENDING_KEY = 'deilar_push_unlink';

const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage unavailable */ } };

const platform = (): 'android' | 'ios' => (Capacitor.getPlatform() === 'ios' ? 'ios' : 'android');

async function sendToken(token: string, memberToken?: string | null): Promise<void> {
  await unlinking;
  write(TOKEN_KEY, token);
  try {
    await apiPost('/mobile/push-token', { token, platform: platform(), locale: document.documentElement.lang || 'ar' }, undefined, memberToken ?? undefined);
  } catch {
    /* offline or backend down: it is sent again next launch / sign-in */
  }
}

/** Deletes this phone's token on the server (sign-out, account deletion). */
export async function stopPush(): Promise<void> {
  const token = lastToken ?? read(TOKEN_KEY);
  member = null;
  if (!token) return;
  write(PENDING_KEY, token);
  write(TOKEN_KEY, null);
  unlinking = apiDelete('/mobile/push-token', '', { token }).then(
    () => write(PENDING_KEY, null),
    () => undefined, // offline: `startPush` retries
  );
  await unlinking;
}

/** Fired when a tapped notification opens an app page, so the start-up screens (location gate, area pop-up) get out of its way. */
export const PUSH_OPEN_EVENT = 'deilar:push-open';

/** A tapped notification may open a page of the app or https://deilar.com (that exact host), nothing else. */
export function pushTarget(url: string): 'app' | 'site' | null {
  // `//host` and `/\host` are addresses of another site, not app paths.
  if (url.startsWith('/')) return /^\/[\/\\]/.test(url) ? null : 'app';
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname === 'deilar.com' && !u.port && !u.username && !u.password ? 'site' : null;
  } catch {
    return null;
  }
}

function open(url: string | undefined): void {
  if (!url) return;
  const target = pushTarget(url);
  if (target === 'app') {
    window.dispatchEvent(new Event(PUSH_OPEN_EVENT));
    navigate(url);
  }
  else if (target === 'site') void Browser.open({ url });
}

/** Call once at start-up; call again with the member's token after sign-in so the phone is linked to the member. */
export async function startPush(memberToken?: string | null): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  member = memberToken ?? null;

  try {
    const pending = read(PENDING_KEY);
    if (pending) {
      await apiDelete('/mobile/push-token', '', { token: pending }).then(() => write(PENDING_KEY, null), () => undefined);
    }
    if (!started) {
      started = true;
      await PushNotifications.addListener('registration', (t) => {
        lastToken = t.value;
        void sendToken(t.value, member);
      });
      await PushNotifications.addListener('registrationError', () => {
        /* no Google services / permission refused: nothing to do */
      });
      // A notification that arrives while the app is open: the transfer pop-up looks for what just landed.
      await PushNotifications.addListener('pushNotificationReceived', () => window.dispatchEvent(new Event('deilar:push-received')));
      await PushNotifications.addListener('pushNotificationActionPerformed', (a) => open(a.notification.data?.url));

      let permission = await PushNotifications.checkPermissions();
      if (permission.receive === 'prompt') permission = await PushNotifications.requestPermissions();
      if (permission.receive !== 'granted') return;
      await PushNotifications.register();
    } else if (lastToken && member) {
      // Only a sign-in sends again: signing out must not put the deleted token straight back.
      await sendToken(lastToken, member);
    }
  } catch {
    /* never block the app on notifications */
  }
}
