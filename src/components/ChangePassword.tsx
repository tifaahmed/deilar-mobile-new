import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { KeyRound, Loader2, X } from 'lucide-react';
import { useIsAr } from '../context/LanguageContext';
import { ApiError } from '../api/http';
import { changePassword } from '../api/auth';
import { useSession } from '../utils/session';
import { usePopupHash } from '../utils/popupHash';
import { reportClientError } from '../utils/reportError';
import { PASSWORD_MIN, PasswordInput, passwordRuleText } from './PasswordInput';

/** «حسابي» → change the sign-in password: only the new one is asked for (the member is already signed in). */
export const ChangePassword: React.FC = () => {
  const isAr = useIsAr();
  const { token } = useSession();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  usePopupHash('change-password-popup', open && !!token);
  if (!token) return null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (password.length < PASSWORD_MIN) { setMessage({ ok: false, text: passwordRuleText(isAr) }); return; }
    setBusy(true);
    setMessage(null);
    try {
      await changePassword(token, password);
      setPassword('');
      setOpen(false);
      setMessage({ ok: true, text: isAr ? 'كلمة السر اتغيرت ✅' : 'Your password was changed ✅' });
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      setMessage({
        ok: false,
        text: status === 422 ? passwordRuleText(isAr)
          : status === 403 ? (isAr ? 'كلمة سر الحساب ده بتتغير من لوحة التحكم.' : 'This account’s password is changed from the dashboard.')
            : isAr ? 'مقدرناش نحفظ كلمة السر، جرّب تاني.' : 'The password could not be saved, please try again.',
      });
      if (status !== 422 && status !== 403) reportClientError('Password change failed', err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 space-y-2">
      <button type="button" data-testid="change-password-open" onClick={() => { setOpen((o) => !o); setMessage(null); }} className="w-full py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
        <KeyRound className="w-3.5 h-3.5" />
        <span>{isAr ? 'تغيير كلمة السر' : 'Change password'}</span>
      </button>
      {/* At the TOP of the screen, so the keyboard never covers the box or the save button. */}
      {open && createPortal(
        <div className="fixed inset-0 z-[1100] flex items-start justify-center overflow-y-auto bg-slate-950/70 p-4 pt-[calc(1rem+env(safe-area-inset-top))]" dir={isAr ? 'rtl' : 'ltr'} onClick={(e) => { if (e.target === e.currentTarget && !busy) setOpen(false); }}>
          <form onSubmit={save} role="dialog" aria-modal="true" aria-labelledby="change-password-title" className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 id="change-password-title" className="text-sm font-black text-slate-900">{isAr ? 'تغيير كلمة السر' : 'Change password'}</h3>
              <button type="button" onClick={() => setOpen(false)} disabled={busy} aria-label={isAr ? 'اقفل' : 'Close'} data-flat className="p-1.5 text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <PasswordInput value={password} onChange={(v) => { setPassword(v); setMessage(null); }} autoComplete="new-password" autoFocus testId="new-password"
              placeholder={isAr ? 'كلمة السر الجديدة' : 'New password'} className="w-full px-3 py-3 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#941946]" />
            <p className="text-[11px] text-slate-500">{passwordRuleText(isAr)}</p>
            {message && !message.ok && <p role="alert" className="text-[11px] font-bold rounded-xl px-3 py-2 border text-rose-600 bg-rose-50 border-rose-200">{message.text}</p>}
            <button type="submit" data-testid="change-password-save" disabled={busy || !password} className="w-full py-3 rounded-xl bg-[#941946] text-white text-sm font-bold flex items-center justify-center disabled:opacity-60 cursor-pointer">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : isAr ? 'احفظ كلمة السر' : 'Save password'}
            </button>
          </form>
        </div>,
        document.body,
      )}
      {message?.ok && <p role="alert" className="text-[11px] font-bold rounded-xl px-3 py-2 border text-emerald-700 bg-emerald-50 border-emerald-200">{message.text}</p>}
    </div>
  );
};
