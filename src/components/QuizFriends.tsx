import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, ShieldCheck, UserPlus, X } from 'lucide-react';
import { fetchFriends, type FriendRow } from '../api/friends';
import { useIsAr } from '../context/LanguageContext';
import { canReadContacts, normalizePhone, readContacts, uniqueContacts } from '../utils/contacts';
import { readFriends, saveFriends, type Friends } from '../utils/friendsStore';
import { reportClientError } from '../utils/reportError';
import { useSession } from '../utils/session';
import { requestAccess } from '../utils/accessEvents';

/**
 * «ترتيبك وسط صحابك»: players among the member's contacts and among numbers typed by hand, ranked by the backend.
 * Apple 2.5.19: the address book is read ONLY after the member presses the button AND allows on our explanation screen
 * (`consent`); never on open, never in the background. Only SHA-256 hashes of E.164 numbers are sent (`api/friends.ts`);
 * names stay on the phone. Opening the page sends only the friends already on the saved list, never the address book.
 */
export const QuizFriends: React.FC = () => {
  const isAr = useIsAr();
  const { token, phone: myPhone } = useSession();
  const account = myPhone ?? 'me';
  const [friends, setFriends] = useState<Friends>(() => readFriends(account));
  const [rows, setRows] = useState<FriendRow[] | null>(null);
  const [typed, setTyped] = useState('');
  const [typedName, setTypedName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);

  const numbers = (f: Friends) => [...new Set([...f.manual, ...f.contacts].map((c) => c.phone))].slice(0, 5000);
  const failed = (e: unknown) => {
    reportClientError('Friends ranking failed', e);
    setError(isAr ? 'مقدرناش نجيب الترتيب دلوقتي، جرّب تاني.' : 'The ranking could not be loaded, please try again.');
  };

  const load = useCallback(async (f: Friends) => {
    if (!token) return null;
    const list = await fetchFriends(token, numbers(f));
    setRows(list);
    return list;
  }, [token]);

  useEffect(() => {
    const saved = readFriends(account);
    setFriends(saved);
    setError(null);
    load(saved).catch(failed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, account]);

  const keep = (f: Friends) => { setFriends(f); saveFriends(account, f); };

  /** Step 2, after «سماح» on the explanation screen: only now is the phone asked and the address book read. */
  const sync = async () => {
    setConsent(false);
    if (!token || busy) return;
    setBusy(true); setError(null); setNote(null);
    try {
      const all = await readContacts();
      if (all === null) {
        // No second prompt: the app works without contacts and the typed numbers below still do.
        setNote(isAr ? 'تمام، مش هنقرا جهات الاتصال. تقدر تضيف صحابك برقمهم تحت، أو تسمح بعدين من إعدادات الموبايل.' : 'No problem, we will not read your contacts. You can add friends by number below, or allow it later in the phone settings.');
        return;
      }
      const list = await load({ contacts: all, manual: friends.manual });
      // Only the contacts who play are kept on the phone's list.
      const playing = new Set((list ?? []).map((r) => r.phone));
      const found = all.filter((c) => playing.has(c.phone));
      keep({ contacts: found, manual: friends.manual });
      setNote(isAr ? `لقينا ${found.length} من صحابك بيلعبوا.` : `${found.length} of your contacts are playing.`);
    } catch (e) {
      failed(e);
    } finally {
      setBusy(false);
    }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const phone = normalizePhone(typed);
    if (!/^01\d{9}$/.test(phone)) { setError(isAr ? 'اكتب رقم موبايل صح من 11 رقم بيبدأ بـ 01' : 'Enter a valid 11-digit number starting with 01'); return; }
    if (phone === normalizePhone(myPhone ?? '')) { setError(isAr ? 'ده رقمك انت.' : 'That is your own number.'); return; }
    setBusy(true); setError(null); setNote(null);
    const next = { ...friends, manual: uniqueContacts([{ phone, name: typedName }, ...friends.manual]) };
    try {
      const list = await load(next);
      keep(next);
      setTyped(''); setTypedName('');
      if (!list?.some((r) => r.phone === phone)) setNote(isAr ? 'الرقم ده لسه مبيلعبش. هيظهر في الترتيب أول ما يلعب.' : 'This number is not playing yet. It will appear once they play.');
    } catch (err) {
      failed(err);
    } finally {
      setBusy(false);
    }
  };

  const remove = (phone: string) => {
    keep({ contacts: friends.contacts.filter((c) => c.phone !== phone), manual: friends.manual.filter((c) => c.phone !== phone) });
    setRows((r) => r?.filter((x) => x.phone !== phone) ?? null);
    void load({ contacts: friends.contacts.filter((c) => c.phone !== phone), manual: friends.manual.filter((c) => c.phone !== phone) }).catch(failed);
  };

  if (!token) {
    return (
      <div className="rounded-3xl border-2 border-sky-200 bg-white p-4 space-y-3 text-center">
        <p className="text-sm font-black text-slate-900">{isAr ? 'سجّل برقم موبايلك عشان تشوف ترتيبك وسط صحابك' : 'Sign in with your phone to see your rank among friends'}</p>
        <button type="button" onClick={() => requestAccess('phone')} className="w-full rounded-2xl bg-[#931A47] py-3 text-sm font-black text-white cursor-pointer">{isAr ? 'سجّل دلوقتي' : 'Sign in'}</button>
      </div>
    );
  }

  const nameOf = (r: FriendRow) => (r.me ? r.name : friends.manual.find((c) => c.phone === r.phone)?.name || friends.contacts.find((c) => c.phone === r.phone)?.name || r.name);
  const waiting = friends.manual.filter((c) => rows && !rows.some((r) => r.phone === c.phone));

  return (
    <section className="space-y-3" data-testid="quiz-friends">
      <h1 className="text-xl font-black text-slate-900">{isAr ? '👥 ترتيبك وسط صحابك' : '👥 Your rank among friends'}</h1>

      {canReadContacts() && (
        <div className="rounded-3xl border-2 border-sky-200 bg-white p-3 space-y-2">
          <p className="text-xs font-bold text-slate-600">{isAr ? 'لو دوست على الزرار هنسألك الأول، وبعدين بنبعت بصمة مشفّرة لأرقام جهات الاتصال بس عشان نعرف مين بيلعب. الأسامي بتفضل على موبايلك ومش بنحفظ حاجة.' : 'When you press the button we ask you first, then send only an encrypted fingerprint of your contacts\' numbers to find who plays. Names stay on your phone and we store nothing.'}</p>
          <button type="button" data-testid="friends-sync" onClick={() => setConsent(true)} disabled={busy} className="w-full rounded-2xl bg-sky-600 py-3 text-sm font-black text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {friends.contacts.length > 0 ? (isAr ? 'اسحب الأرقام تاني' : 'Read my contacts again') : isAr ? 'هات صحابي من الموبايل' : 'Find friends in my contacts'}
          </button>
        </div>
      )}

      {consent && (
        <div role="dialog" aria-modal="true" aria-labelledby="friends-consent-title" data-testid="friends-consent" className="fixed inset-0 z-[960] flex items-end justify-center bg-black/50 p-3 sm:items-center">
          <div className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-5">
            <div className="flex items-center gap-2"><ShieldCheck className="h-6 w-6 text-sky-600" /><h2 id="friends-consent-title" className="text-base font-black text-slate-900">{isAr ? 'هنوصل لجهات الاتصال؟' : 'Use your contacts?'}</h2></div>
            <p className="text-sm font-bold text-slate-700">{isAr ? 'عشان نعرف مين من صحابك بيلعب ونرتّبك وسطهم.' : 'To find which of your friends play and rank you among them.'}</p>
            <ul className="list-disc space-y-1 ps-5 text-xs font-bold text-slate-600">
              <li>{isAr ? 'هنقرا أرقام التليفونات بس، من غير الأسامي ولا الإيميلات.' : 'We read phone numbers only, not names or e-mails.'}</li>
              <li>{isAr ? 'كل رقم بيتحوّل على موبايلك لبصمة مشفّرة (SHA-256) قبل ما يتبعت، فمحدش بيشوف الرقم نفسه.' : 'Each number is turned into an encrypted fingerprint (SHA-256) on your phone before sending, so the number itself is never sent.'}</li>
              <li>{isAr ? 'السيرفر بيقارن البصمات ويرجّع اللي بيلعبوا بس، ومش بيحفظ قايمة جهات الاتصال.' : 'The server compares the fingerprints, returns the players only, and does not keep your contact list.'}</li>
              <li>{isAr ? 'بتحصل لما تدوس بس، ومش في الخلفية. وتقدر ترفض والتطبيق يكمّل عادي.' : 'It happens only when you press, never in the background. You can say no and the app works as usual.'}</li>
            </ul>
            <div className="flex gap-2">
              <button type="button" data-testid="friends-consent-allow" onClick={sync} className="flex-1 rounded-2xl bg-sky-600 py-3 text-sm font-black text-white cursor-pointer">{isAr ? 'سماح' : 'Allow'}</button>
              <button type="button" data-testid="friends-consent-deny" onClick={() => setConsent(false)} className="flex-1 rounded-2xl border-2 border-slate-200 py-3 text-sm font-black text-slate-700 cursor-pointer">{isAr ? 'مش دلوقتي' : 'Not now'}</button>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={add} className="rounded-3xl border-2 border-slate-200 bg-white p-3 space-y-2">
        <p className="text-xs font-black text-slate-800">{isAr ? 'ضيف صاحبك برقمه' : 'Add a friend by number'}</p>
        <input aria-label={isAr ? 'رقم موبايل صاحبك' : 'Friend phone number'} data-testid="friend-phone" dir="ltr" inputMode="numeric" maxLength={16} value={typed} onChange={(e) => { setTyped(e.target.value); setError(null); }} placeholder="010xxxxxxxx" className="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-base font-bold" />
        <input aria-label={isAr ? 'اسمه' : 'Their name'} value={typedName} maxLength={60} onChange={(e) => setTypedName(e.target.value)} placeholder={isAr ? 'اسمه (لو حابب)' : 'Name (optional)'} className="w-full rounded-xl border-2 border-slate-200 px-3 py-2 text-sm font-bold" />
        <button type="submit" data-testid="friend-add" disabled={busy || !typed.trim()} className="w-full rounded-2xl bg-slate-900 py-2.5 text-sm font-black text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50">
          <UserPlus className="w-4 h-4" />{isAr ? 'ضيف' : 'Add'}
        </button>
      </form>

      {error && <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700">{error}</p>}
      {note && <p role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-900">{note}</p>}

      {rows === null && !error && <div className="h-24 animate-pulse rounded-3xl bg-slate-100" aria-hidden />}
      {rows && (
        <ol className="space-y-1.5">
          {rows.map((r) => (
            <li key={r.phone ?? 'me'} data-me={r.me ? 'true' : undefined} className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-bold ${r.me ? 'border-[#931A47] bg-rose-50 ring-2 ring-[#931A47]' : 'border-slate-200 bg-white'}`}>
              <span className="w-8 shrink-0 text-center font-black text-slate-500" dir="ltr">{r.rank}</span>
              <span className="min-w-0 flex-1 truncate text-slate-900">{nameOf(r)}{r.me && <span className="ms-1 text-xs text-[#931A47]">({isAr ? 'أنت' : 'you'})</span>}</span>
              <span className="shrink-0 text-slate-700" dir="ltr">{r.points} ⭐</span>
              {!r.me && <button type="button" onClick={() => remove(r.phone!)} aria-label={isAr ? `شيل ${nameOf(r)}` : `Remove ${nameOf(r)}`} data-flat className="shrink-0 p-1 text-slate-400 cursor-pointer"><X className="w-4 h-4" /></button>}
            </li>
          ))}
        </ol>
      )}
      {rows && rows.length === 1 && <p className="text-center text-xs font-bold text-slate-500">{isAr ? 'لسه مفيش حد من صحابك هنا. ضيف رقم أو ابعتلهم اللعبة.' : 'No friends here yet. Add a number or send them the game.'}</p>}

      {waiting.length > 0 && (
        <ul className="space-y-1.5">
          {waiting.map((c) => (
            <li key={c.phone} className="flex items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600">
              <span className="min-w-0 flex-1 truncate">{c.name || <bdi dir="ltr">{c.phone}</bdi>} — {isAr ? 'لسه مبيلعبش' : 'not playing yet'}</span>
              <button type="button" onClick={() => remove(c.phone)} aria-label={isAr ? 'شيل' : 'Remove'} data-flat className="p-1 text-slate-400 cursor-pointer"><X className="w-4 h-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
