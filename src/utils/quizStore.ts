import { useSyncExternalStore, useMemo } from 'react';
import { apiGet, apiGetAuth, apiPost, ApiError } from '../api/http';
import { getSession } from './session';
import { reportClientError } from './reportError';
import { applyPlaysPerDay, applyShareState } from './quizLimit';

/**
 * The quiz game's answers, kept on the phone and sent to the backend in the background.
 *
 * Nothing here is awaited by the game: an answer is written to localStorage first (so playing
 * offline, or never signing in, costs nothing), then a flush is scheduled. A flush runs only
 * when a member is signed in and the phone is online; what the backend accepted is removed
 * from the queue, anything else stays for the next try (app opened, connection back, sign-in).
 * Every answer carries an id made here, and the backend books an id once, so a lost reply that
 * makes us send a batch twice cannot pay the member twice.
 *
 * The points are the backend's call (`config/loyalty.php` in ibusiness_medical); the figures below
 * only let the game show the same numbers while offline. Keep them equal.
 * A right answer pays by SPEED: within 5 s = 100, within 10 s = 75, within 15 s = 50, within 20 s = 25;
 * a wrong answer or a missed clock costs 100. The app sends the seconds taken; the backend does the sums.
 */
export const QUIZ_SPEED_TIERS = [
  { upTo: 5, points: 100 },
  { upTo: 10, points: 75 },
  { upTo: 15, points: 50 },
  { upTo: 20, points: 25 },
] as const;
/** The most one answer can pay. */
export const QUIZ_POINTS = QUIZ_SPEED_TIERS[0].points;
/** What a wrong answer costs until the backend has said otherwise (the admin setting `loyalty_points_wrong`, 0 = nothing). */
export const QUIZ_WRONG_POINTS = 0;

const RULES_KEY = 'deilar_quiz_rules';

type SpeedTier = { up_to_seconds: number; points: number };

/** The scoring rules as the backend last said them, kept on the phone so the game scores the same with no connection. */
interface QuizRules {
  points_wrong: number;
  speed_tiers?: SpeedTier[];
}

const rulesOf = (): QuizRules | null => {
  const r = parse<QuizRules | null>(read(RULES_KEY), null);
  return r && typeof r.points_wrong === 'number' ? r : null;
};

/** Keeps the rules in a reply (`points_wrong`, `speed_tiers`) for offline play. */
function saveRules(d: { points_wrong?: number; speed_tiers?: SpeedTier[]; plays_per_day?: number; share_bonus_plays_today?: number; share_refills_left_today?: number }): void {
  applyPlaysPerDay(d.plays_per_day);
  applyShareState(d);
  if (typeof d.points_wrong !== 'number') return;
  write(RULES_KEY, JSON.stringify({ points_wrong: Math.min(0, d.points_wrong), speed_tiers: d.speed_tiers } satisfies QuizRules));
}

/** What a wrong answer or a missed clock adds to the balance now: zero or negative. */
export const wrongPoints = (): number => Math.min(0, rulesOf()?.points_wrong ?? QUIZ_WRONG_POINTS);

/** Points of one answer. `seconds` unknown pays the lowest tier, like the backend. */
export function quizPoints(correct: boolean, seconds?: number | null): number {
  if (!correct) return wrongPoints();
  const saved = rulesOf()?.speed_tiers;
  const tiers = saved && saved.length > 0 ? [...saved].sort((a, b) => a.up_to_seconds - b.up_to_seconds).map((t) => ({ upTo: t.up_to_seconds, points: t.points })) : QUIZ_SPEED_TIERS;
  if (seconds == null || seconds < 0) return tiers[tiers.length - 1].points;
  const tier = tiers.find((t) => seconds <= t.upTo);
  return (tier ?? tiers[tiers.length - 1]).points;
}

export interface QuizAnswer {
  id: string;
  play_id: string;
  quiz: string;
  question_id: number;
  correct: boolean;
  timed_out: boolean;
  /** Seconds the player took (0-20); the backend turns it into points. Older saved answers have none. */
  seconds?: number;
  answered_at: string;
  /** The stage the player is in AFTER this answer (see quizProgress.ts). */
  stage: number;
  /** Who was signed in when it was played; absent = a guest, so the first account to sign in on this phone takes it. */
  owner?: { card?: string; phone?: string };
}

/** One badge as the backend draws it: the rules and thresholds are its (config/loyalty.php), the app only paints them. */
export interface BadgeInfo {
  quiz: string;
  key: string;
  kind: 'solved' | 'streak' | 'stage' | 'plays' | 'perfect' | 'fast' | 'days' | string;
  threshold: number;
  /** Set by the admin (/admin/loyalty); null = the app words it itself. */
  title: string | null;
  icon: string | null;
  /** Loyalty points the badge pays once, when it is earned. */
  reward_points: number;
  progress: number;
  earned: boolean;
  earned_at: string | null;
}

/** One line of the member's loyalty log, as the backend builds it (`GET /loyalty/history`). */
export type HistoryEntry =
  | { type: 'play'; at: string; play_id: string; quiz: string | null; right: number; wrong: number; points: number }
  | { type: 'badge'; at: string; quiz: string; key: string; kind: string | null; threshold: number | null; title: string | null; icon: string | null; points: number }
  | { type: 'admin'; at: string; points: number; note: string | null }
  | { type: 'wallet'; at: string; points: number; note: string | null }
  | { type: 'transfer'; at: string; points: number; note: string | null };

interface HistoryCache {
  token: string;
  points: number;
  entries: HistoryEntry[];
}

const HISTORY_KEY = 'deilar_loyalty_history';

interface Server {
  points: number;
  token: string;
  badges?: BadgeInfo[];
  /** The money side, as the backend last said it (see `LoyaltyWallet` there). */
  money?: Money;
  /** Points that expire within a month (the backend decides; null = none close or expiry is off). */
  expiring?: ExpiringPoints | null;
}

export interface ExpiringPoints {
  points: number;
  /** `YYYY-MM-DD`: the day the first of them goes. */
  expires_on: string;
  days: number;
}

/** What the backend says about points as pounds and the wallet. The rate is the admin's (`loyalty_points_per_egp`). */
export interface Money {
  points_per_egp: number;
  wallet_balance: number;
  wallet_enabled: boolean;
  wallet_min_egp: number;
  /** The smallest top-up from the app, and whether the wallet may buy the yearly membership. */
  wallet_min_topup?: number;
  wallet_membership_enabled?: boolean;
  /** Most points one order may spend (null = no limit); set by the admin. */
  points_max_per_order?: number | null;
  /** Why points cannot be spent at checkout (`card_expired`), or null. The backend decides. */
  points_blocked?: string | null;
}

interface LoyaltyData {
  points: number;
  badges?: BadgeInfo[];
  points_per_egp?: number;
  points_wrong?: number;
  speed_tiers?: SpeedTier[];
  wallet_balance?: number;
  wallet_enabled?: boolean;
  wallet_min_egp?: number;
  wallet_min_topup?: number;
  wallet_membership_enabled?: boolean;
  points_max_per_order?: number | null;
  points_blocked?: string | null;
  expiring?: ExpiringPoints | null;
  /** Plays a day per section, and what sharing the referral code added today (on every section). */
  plays_per_day?: number;
  share_bonus_plays_today?: number;
  share_refills_left_today?: number;
}

const moneyOf = (d: LoyaltyData): Money | undefined =>
  d.points_per_egp == null ? undefined : { points_per_egp: d.points_per_egp, wallet_balance: d.wallet_balance ?? 0, wallet_enabled: !!d.wallet_enabled, wallet_min_egp: d.wallet_min_egp ?? 20, wallet_min_topup: d.wallet_min_topup ?? 20, wallet_membership_enabled: d.wallet_membership_enabled ?? true, points_max_per_order: d.points_max_per_order ?? null, points_blocked: d.points_blocked ?? null };

const SEEN_KEY = 'deilar_quiz_badges_seen';

const QUEUE_KEY = 'deilar_quiz_queue';
const SERVER_KEY = 'deilar_loyalty_server';
/** Answers of an account that is not the one signed in now. Set aside, NEVER deleted: they go back to the queue when that account signs in again. */
const PARKED_KEY = 'deilar_quiz_parked';
const BATCH = 100;
const FLUSH_DELAY_MS = 3000;
const REQUEST_TIMEOUT_MS = 15000;

const listeners = new Set<() => void>();
let queueCache: { raw: string | null; value: QuizAnswer[] } | null = null;
let serverCache: { raw: string | null; value: Server | null } | null = null;
let flushing = false;
let lastRefresh: { token: string; at: number } | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: the game still works, it just forgets on reload */
  }
  listeners.forEach((l) => l());
};

function parse<T>(raw: string | null, fallback: T): T {
  try {
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Answers not yet accepted by the backend. Stable identity between changes (useSyncExternalStore). */
export function getQueue(): QuizAnswer[] {
  const raw = read(QUEUE_KEY);
  if (queueCache?.raw !== raw) queueCache = { raw, value: parse<QuizAnswer[]>(raw, []) };
  return queueCache.value;
}

function getServer(): Server | null {
  const raw = read(SERVER_KEY);
  if (serverCache?.raw !== raw) serverCache = { raw, value: parse<Server | null>(raw, null) };
  return serverCache.value;
}

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const digits = (v?: string) => (v ?? '').replace(/\D/g, '').slice(-10);

/** Who is signed in on this phone right now, as far as the session says. */
function currentOwner(): { card?: string; phone?: string } | undefined {
  const { token, cardNumber, phone } = getSession();
  if (!token || (!cardNumber && !phone)) return undefined;

  return { card: cardNumber || undefined, phone: phone || undefined };
}

/** Whether an answer played under `owner` belongs to the account in `me`. A guest's answers (no owner) belong to nobody yet. */
const isMine = (owner: QuizAnswer['owner'], me: NonNullable<ReturnType<typeof currentOwner>>) =>
  !owner || (!!owner.card && owner.card === me.card) || (!!owner.phone && !!me.phone && digits(owner.phone) === digits(me.phone));

/** What signing in as `who` would do to the answers on this phone — shown BEFORE the code is sent, so the player can say no. */
export function previewSignIn(who: { card?: string; phone?: string }): { move: { answers: number; points: number }; remove: { answers: number; points: number } } {
  const sum = (list: QuizAnswer[]) => ({ answers: list.length, points: list.reduce((n, a) => n + quizPoints(a.correct, a.seconds), 0) });
  const queue = getQueue();
  const me = { card: who.card, phone: who.phone };

  return {
    move: sum(queue.filter((q) => !q.owner)),
    remove: sum(queue.filter((q) => q.owner && !isMine(q.owner, me as NonNullable<ReturnType<typeof currentOwner>>))),
  };
}

/**
 * Settles whose points are on this phone when a member is signed in: answers played as a guest are kept (they will be
 * booked to this member), answers played under ANOTHER account are set aside (never deleted), and the saved balance / log / badges of
 * another account are dropped. Does nothing when the session cannot say who the member is (never deletes by guessing).
 */
export function settleLocalPoints(): void {
  const me = currentOwner();
  const token = getSession().token;
  if (!me || !token) return;

  const queue = getQueue();
  const parked = parse<QuizAnswer[]>(read(PARKED_KEY), []);
  const everything = [...queue, ...parked.filter((p) => !queue.some((q) => q.id === p.id))];
  const mine = everything.filter((q) => isMine(q.owner, me));
  const others = everything.filter((q) => !isMine(q.owner, me));

  // Points are never deleted from the phone: another account's answers wait here until that account signs in again.
  if (others.length !== parked.length || others.some((o, i) => o.id !== parked[i]?.id)) write(PARKED_KEY, JSON.stringify(others));
  if (mine.length !== queue.length || mine.some((m, i) => m.id !== queue[i]?.id)) write(QUEUE_KEY, JSON.stringify(mine));

  if (getServer() && getServer()?.token !== token) write(SERVER_KEY, null);
  if (parse<HistoryCache | null>(read(HISTORY_KEY), null)?.token !== undefined && parse<HistoryCache | null>(read(HISTORY_KEY), null)?.token !== token) write(HISTORY_KEY, null);
}

/** Files one answer on the phone and schedules the upload. Never throws, never waits. */
export function recordQuizAnswer(a: Omit<QuizAnswer, 'id' | 'answered_at' | 'owner'>): void {
  write(QUEUE_KEY, JSON.stringify([...getQueue(), { ...a, owner: currentOwner(), id: newId(), answered_at: new Date().toISOString() }]));
  // Soon: a badge earned by this answer is announced during the play as soon as the backend says so.
  scheduleFlush(500);
}

export function scheduleFlush(delay = FLUSH_DELAY_MS): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void flushQuizAnswers(), delay);
}

/** Sends the queued answers if a member is signed in and the phone is online. Safe to call any time, any number of times. */
export async function flushQuizAnswers(): Promise<void> {
  const token = getSession().token;
  if (flushing || !token || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;

  settleLocalPoints();

  if (getQueue().length === 0) {
    // Nothing to send, but the member's older points on the server (and their log) must still show on this phone.
    if (lastRefresh?.token !== token || Date.now() - lastRefresh.at > 60_000) {
      lastRefresh = { token, at: Date.now() };
      void refreshLoyalty();
      void refreshHistory();
    }
    return;
  }

  flushing = true;
  try {
    while (getQueue().length > 0) {
      const batch = getQueue().slice(0, BATCH);
      const result = await Promise.race([
        apiPost<{ data: LoyaltyData }>('/loyalty/quiz-answers', { answers: batch.map(({ owner: _owner, ...rest }) => rest), platform: 'app' }, undefined, token),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), REQUEST_TIMEOUT_MS)),
      ]);
      const sent = new Set(batch.map((b) => b.id));
      write(QUEUE_KEY, JSON.stringify(getQueue().filter((q) => !sent.has(q.id))));
      write(SERVER_KEY, JSON.stringify({ points: result.data.points, badges: result.data.badges, money: moneyOf(result.data), token } satisfies Server));
      saveRules(result.data);
      void refreshHistory();
    }
  } catch (error) {
    // No connection / a slow one / signed out: keep everything and try again later. Anything else is a bug worth a log.
    if (error instanceof ApiError && error.status >= 400 && error.status !== 401 && error.status !== 429) reportClientError('Quiz upload failed', error, { status: error.status });
  } finally {
    flushing = false;
  }
}

/**
 * Turns `egp` whole pounds of the member's points into money in their wallet. The backend does the sums and refuses when the switch
 * is off, the amount is under its minimum or the points are not enough (`reason`); one `id` per tap, so a repeat cannot pay twice.
 */
export async function convertPointsToWallet(egp: number): Promise<{ ok: true } | { ok: false; reason: string }> {
  const token = getSession().token;
  if (!token) return { ok: false, reason: 'signed_out' };

  try {
    const { data } = await apiPost<{ data: LoyaltyData }>('/loyalty/convert', { egp, id: newId() }, undefined, token);
    write(SERVER_KEY, JSON.stringify({ points: data.points, badges: data.badges, money: moneyOf(data), expiring: data.expiring ?? null, token } satisfies Server));
    saveRules(data);
    void refreshHistory();
    return { ok: true };
  } catch (e) {
    const reason = (e instanceof ApiError ? e.reason : undefined) ?? (typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'failed');
    void refreshLoyalty();
    return { ok: false, reason };
  }
}

/**
 * Starts adding `amount` pounds to the wallet: the backend opens a Paymob checkout and answers with its URL. The wallet is credited only when
 * Paymob's signed notice reaches the backend (never from here), so the caller sends the member to `checkoutUrl`, then calls `refreshLoyalty()`.
 */
export async function startWalletTopup(amount: number): Promise<{ ok: true; checkoutUrl: string } | { ok: false; reason: string }> {
  const token = getSession().token;
  if (!token) return { ok: false, reason: 'signed_out' };

  try {
    const { data } = await apiPost<{ data: { checkout_url: string } }>('/wallet/topup', { amount }, undefined, token);
    return data.checkout_url ? { ok: true, checkoutUrl: data.checkout_url } : { ok: false, reason: 'failed' };
  } catch (e) {
    if (e instanceof ApiError && e.status === 422) return { ok: false, reason: 'amount' };
    return { ok: false, reason: typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'failed' };
  }
}

let loyaltyInFlight: Promise<void> | null = null;

/** Re-reads the member's balance and badge catalog (when online and signed in). Quiet on failure: the saved copy stays. One request at a time. */
export function refreshLoyalty(): Promise<void> {
  const token = getSession().token;
  if (!token || (typeof navigator !== 'undefined' && navigator.onLine === false)) return Promise.resolve();
  if (loyaltyInFlight) return loyaltyInFlight;

  loyaltyInFlight = (async () => {
    try {
      const { data } = await apiGetAuth<{ data: LoyaltyData }>('/loyalty', token);
      write(SERVER_KEY, JSON.stringify({ points: data.points, badges: data.badges, money: moneyOf(data), token } satisfies Server));
      saveRules(data);
    } catch {
      /* offline or signed out: keep what we have */
    } finally {
      loyaltyInFlight = null;
    }
  })();
  return loyaltyInFlight;
}

/** A badge on offer, the same for everyone. */
export interface BadgeDef {
  quiz: string;
  key: string;
  kind: string;
  threshold: number;
  title: string | null;
  icon: string | null;
  reward_points: number;
}

const CATALOG_KEY = 'deilar_badge_catalog';

/** Reads every badge on offer (public: no sign-in needed) and keeps it on the phone for offline. Quiet on failure. */
export async function refreshBadgeCatalog(): Promise<void> {
  try {
    const { data } = await apiGet<{ data: { badges: BadgeDef[]; points_wrong?: number; speed_tiers?: SpeedTier[]; plays_per_day?: number } }>('/mobile/loyalty/badges', undefined, { ttl: 0 });
    write(CATALOG_KEY, JSON.stringify(data.badges));
    saveRules(data);
  } catch {
    /* offline: the saved list stays */
  }
}

/** All the badges on offer, as last read from the backend (empty until the first read). */
export function useBadgeCatalog(): BadgeDef[] {
  return parse<BadgeDef[]>(useSyncExternalStore(subscribe, () => read(CATALOG_KEY)), []);
}

/** Reads the loyalty log from the backend (plays, badges with their reward, points given by the admin). Quiet on failure: the saved copy stays. */
export async function refreshHistory(): Promise<void> {
  const token = getSession().token;
  if (!token || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;

  try {
    const { data } = await apiGetAuth<{ data: { points: number; entries: HistoryEntry[] } }>('/loyalty/history', token);
    write(HISTORY_KEY, JSON.stringify({ token, points: data.points, entries: data.entries } satisfies HistoryCache));
  } catch {
    /* offline or signed out: keep what we have */
  }
}

/** The saved backend log of the signed-in member (empty for a guest or after signing in as someone else). */
export function useLoyaltyHistory(): { entries: HistoryEntry[]; points: number | null } {
  const raw = useSyncExternalStore(subscribe, () => read(HISTORY_KEY));
  const token = getSession().token;
  const saved = parse<HistoryCache | null>(raw, null);

  return saved && token && saved.token === token ? { entries: saved.entries, points: saved.points } : { entries: [], points: null };
}

/** Badges earned and not yet shown to the player, and the saved catalog. */
export function useBadges(): { badges: BadgeInfo[]; unseen: BadgeInfo[] } {
  const server = useSyncExternalStore(subscribe, getServer);
  const seenRaw = useSyncExternalStore(subscribe, () => read(SEEN_KEY));
  const token = getSession().token;
  const badges = server && token && server.token === token ? (server.badges ?? []) : [];
  const seen = new Set(parse<string[]>(seenRaw, []));

  return { badges, unseen: badges.filter((b) => b.earned && !seen.has(`${b.quiz}|${b.key}`)) };
}

export function markBadgesSeen(badges: BadgeInfo[]): void {
  const seen = new Set(parse<string[]>(read(SEEN_KEY), []));
  badges.forEach((b) => seen.add(`${b.quiz}|${b.key}`));
  write(SEEN_KEY, JSON.stringify([...seen]));
}

/** Retry whenever the app opens or the connection returns. Call once; returns the cleanup. */
export function startQuizSync(): () => void {
  const retry = () => scheduleFlush(500);
  window.addEventListener('online', retry);
  document.addEventListener('visibilitychange', retry);
  retry();

  return () => {
    window.removeEventListener('online', retry);
    document.removeEventListener('visibilitychange', retry);
  };
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export interface LoyaltyView {
  /** Points on the phone that the backend has not seen yet. */
  pending: number;
  /** Everything: what the backend holds for the signed-in member (as of the last upload) plus `pending`. */
  total: number;
  answers: number;
  /** What `total` is worth in pounds (0 until the backend has told the rate). */
  egp: number;
  /** The wallet and the conversion rules, as the backend last said them; null until it has. */
  money: Money | null;
  /** Points that run out within a month, as the backend last said; null when none. */
  expiring: ExpiringPoints | null;
}

/** Pounds a number of points is worth at the backend's rate, with pennies. */
export const pointsToEgp = (points: number, rate: number | undefined | null): number => (rate && rate > 0 && points > 0 ? Math.floor((points / rate) * 100) / 100 : 0);

/** The plays that still have answers waiting on this phone (not accepted by the backend yet). */
export function useQueuedPlayIds(): Set<string> {
  const queue = useSyncExternalStore(subscribe, getQueue);
  return useMemo(() => new Set(queue.map((a) => a.play_id)), [queue]);
}

/** What this phone's player has earned so far (signed in or not). */
export function useLoyalty(): LoyaltyView {
  const queue = useSyncExternalStore(subscribe, getQueue);
  const server = useSyncExternalStore(subscribe, getServer);
  const token = getSession().token;
  const pending = queue.reduce((sum, a) => sum + quizPoints(a.correct, a.seconds), 0);
  const held = server && token && server.token === token ? server.points : 0;

  const money = server && token && server.token === token ? server.money ?? null : null;
  const total = held + pending;

  const expiring = server && token && server.token === token ? server.expiring ?? null : null;

  return { pending, total, answers: queue.length, egp: pointsToEgp(total, money?.points_per_egp), money, expiring };
}
