import React, { useEffect, useState } from 'react';
import { KeyRound, Loader2 } from 'lucide-react';
import { useIsAr } from '../context/LanguageContext';
import { ApiError } from '../api/http';
import { changePassword } from '../api/auth';
import { fetchMembership } from '../api/membership';
import { useSession } from '../utils/session';
import { usePopupHash } from '../utils/popupHash';
import { reportClientError } from '../utils/reportError';
import { PASSWORD_MIN, PasswordInput, passwordRuleText } from './PasswordInput';

/**
 * A signed-in member who holds a card and has no sign-in password must make one (owner, 2026-12-01): there is no
 * «later», only signing out. The backend says who (`has_card`, `has_password`, `can_set_password`). A member without a
 * card chooses it on the free-card form instead; when the status cannot be read nothing is blocked.
 */
export const SetPasswordGate: React.FC<{ onLogout: () => void }> = ({ onLogout }) => {
  const isAr = useIsAr();
  const { token } = useSession();
  // The token that needs a password: switching accounts never carries the popup over to the other one.
  const [neededFor, setNeededFor] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Typing lifts the popup to the top of the screen, so the keyboard never covers its buttons.
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    setPassword('');
    setError(null);
    setTyping(false);
    if (!token) return;
    let live = true;
    fetchMembership(token).then(
      (m) => {
        if (live && m.has_card && m.has_password === false && m.can_set_password !== false) setNeededFor(token);
      },
      () => undefined,
    );
    return () => { live = false; };
  }, [token]);

  const open = !!token && neededFor === token;
  usePopupHash('set-password-popup', open);
  if (!token || !open) return null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (password.length < PASSWORD_MIN) { setError(passwordRuleText(isAr)); return; }
    setBusy(true);
    setError(null);
    try {
      await changePassword(token, password);
      setNeededFor(null);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      if (status === 403) {
        setNeededFor(null); // a staff account: its password is changed from the dashboard
      } else {
        setError(status === 422 ? passwordRuleText(isAr) : isAr ? 'مقدرناش نحفظ كلمة السر، جرّب تاني.' : 'The password could not be saved, please try again.');
        if (status !== 422) reportClientError('Setting the first password failed', err);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`fixed inset-0 z-[1200] flex justify-center bg-slate-950/80 p-4 pt-[calc(1rem+env(safe-area-inset-top))] overflow-y-auto ${typing ? 'items-start' : 'items-center'}`} dir={isAr ? 'rtl' : 'ltr'}>
      <form onSubmit={save} onFocus={(e) => { if (e.target instanceof HTMLInputElement) setTyping(true); }} role="dialog" aria-modal="true" aria-labelledby="set-password-title" data-testid="set-password-popup" className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-5 shadow-2xl">
        <KeyRound className="w-9 h-9 mx-auto text-[#941946]" />
        <h2 id="set-password-title" className="text-center text-base font-black text-slate-900">{isAr ? 'اعمل كلمة سر لحسابك' : 'Create a password for your account'}</h2>
        <p className="text-center text-xs text-slate-600">{isAr ? 'عشان المرة الجاية لو خرجت تدخل بيها على طول.' : 'So next time you can sign in with it straight away.'}</p>
        <PasswordInput value={password} onChange={(v) => { setPassword(v); setError(null); }} autoComplete="new-password" testId="first-password"
          placeholder={isAr ? 'اكتب كلمة السر' : 'Type a password'} className="w-full px-3 py-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#941946]" />
        <p className="text-[11px] text-slate-500">{passwordRuleText(isAr)}</p>
        {error && <p role="alert" className="text-[11px] font-bold rounded-xl px-3 py-2 border text-rose-600 bg-rose-50 border-rose-200">{error}</p>}
        <button type="submit" data-testid="first-password-save" disabled={busy || !password} className="w-full py-3 rounded-xl bg-[#941946] text-white text-sm font-bold flex items-center justify-center disabled:opacity-60 cursor-pointer">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : isAr ? 'احفظ كلمة السر' : 'Save password'}
        </button>
        <button type="button" onClick={onLogout} className="w-full py-1 text-xs font-bold text-slate-500 cursor-pointer">{isAr ? 'تسجيل الخروج' : 'Sign out'}</button>
      </form>
    </div>
  );
};
