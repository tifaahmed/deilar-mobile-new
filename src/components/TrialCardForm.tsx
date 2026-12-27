import { cardDigits } from '../utils/cardNumber';
import React, { useEffect, useState } from 'react';
import { Phone, Sparkles, UserRound } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { ApiError } from '../api/http';
import { fetchMembership, startTrial } from '../api/membership';
import { getTrialDays, trialPhrase } from '../utils/trialDays';
import { claimReferral } from '../api/referral';
import { clearReferralCode, pendingReferralCode, referralReasonText } from '../utils/referral';
import { requestOtp, verifyOtp } from '../api/auth';
import { getSession, updateSession } from '../utils/session';
import { reportClientError } from '../utils/reportError';
import { usePopupHash } from '../utils/popupHash';
import { PASSWORD_MAX, PASSWORD_MIN, PasswordInput, passwordRuleText } from './PasswordInput';

interface TrialCardFormProps {
  token: string;
  defaultName?: string;
  /** The card exists now: show it. */
  onCreated: (number: string, name: string) => void;
}

/**
 * The free trial card (its length comes from the backend): a name, nothing else — the phone is the one already
 * signed in. Whether this person may have one (a single trial per phone, ever) is the
 * backend's call; every refusal comes back with a `reason` and is worded here.
 */
const PHONE_RE = /^01\d{9}$/;
/** Arabic-Indic (٠-٩) and Persian digits typed on an Arabic keyboard become 0-9; everything else non-numeric is dropped. */
const asDigits = (v: string) => v.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/\D/g, '');

export const TrialCardForm: React.FC<TrialCardFormProps> = ({ token: signedInToken, defaultName = '', onCreated }) => {
  const { isAr } = useLanguage();
  // The length of the trial is the backend's number (admin setting); ask for it, never assume it.
  const [trialDays, setTrialDays] = useState<number | null>(getTrialDays());
  // The registration asks for a sign-in password unless the account already has one (or may not have one).
  const [needsPassword, setNeedsPassword] = useState(true);
  const [password, setPassword] = useState('');
  // The number the sign-in code proved, shown in the form. Changing it means proving the new one with its own code.
  const [token, setToken] = useState(signedInToken);
  useEffect(() => {
    let live = true;
    fetchMembership(token).then((m) => {
      if (!live) return;
      if (m.trial_days) setTrialDays(m.trial_days);
      setNeedsPassword(!m.has_password && m.can_set_password !== false);
    }, () => undefined);
    return () => { live = false; };
  }, [token]);
  const period = trialPhrase(trialDays, isAr);
  // One name on the card, typed as two boxes: the first name, then the rest (family name).
  const [firstName, setFirstName] = useState(() => defaultName.trim().split(/\s+/)[0] ?? '');
  const [lastName, setLastName] = useState(() => defaultName.trim().split(/\s+/).slice(1).join(' '));
  const name = `${firstName.trim()} ${lastName.trim()}`.trim();
  const [gender, setGender] = useState<'male' | 'female' | null>(null);
  /** The card number of the member who brought this one (optional): from an invitation link, or typed. */
  const [referrer, setReferrer] = useState(() => pendingReferralCode() ?? '');
  const [confirmedPhone, setConfirmedPhone] = useState(getSession().phone ?? '');
  const [phone, setPhone] = useState(getSession().phone ?? '');
  const [codeSentTo, setCodeSentTo] = useState<{ length: number; masked: string } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changed = phone !== confirmedPhone;
  // The form shows in the URL like the popups do: /card#free-card-popup (the code step: #free-card-code-popup).
  usePopupHash(codeSentTo ? 'free-card-code-popup' : 'free-card-popup');

  // Fields that are empty or wrong, shown red with a star once a first submit has been tried.
  const [tried, setTried] = useState(false);
  const bad = {
    firstName: firstName.trim().length < 2,
    lastName: lastName.trim().length < 2,
    phone: !PHONE_RE.test(phone),
    gender: !gender,
    password: needsPassword && password.length < PASSWORD_MIN,
  };
  const labels = { firstName: isAr ? 'الاسم الأول' : 'first name', lastName: isAr ? 'الاسم الثاني' : 'second name', phone: isAr ? 'رقم الهاتف' : 'phone number', gender: isAr ? 'النوع' : 'gender', password: isAr ? `كلمة السر (من ${PASSWORD_MIN} لـ ${PASSWORD_MAX})` : `password (${PASSWORD_MIN} to ${PASSWORD_MAX} characters)` };
  const missing = (Object.keys(bad) as (keyof typeof bad)[]).filter((k) => bad[k]);
  const show = (k: keyof typeof bad) => tried && bad[k];

  const sendNewCode = async () => {
    setBusy(true);
    setError(null);
    try {
      const sent = await requestOtp(phone);
      setCodeSentTo({ length: sent.code_length, masked: sent.phone_masked });
      setCode('');
    } catch (err) {
      if (err instanceof ApiError && err.reason === 'cooldown') setCodeSentTo({ length: 4, masked: phone });
      else setError(isAr ? 'مقدرناش نبعت الكود، جرّب تاني.' : 'Could not send the code, please try again.');
    } finally {
      setBusy(false);
    }
  };

  const verifyNewCode = async (value: string) => {
    setBusy(true);
    setError(null);
    try {
      const result = await verifyOtp(phone, value);
      updateSession({ token: result.token, phone: result.user.phone ?? phone, leadPhone: phone });
      setToken(result.token);
      setConfirmedPhone(phone);
      setCodeSentTo(null);

      // That number already holds a card: it is simply theirs to open.
      if (result.membership && !result.membership.membership_number.startsWith('REG-')) {
        updateSession({ cardNumber: result.membership.membership_number });
        onCreated(result.membership.membership_number, name.trim());
      }
    } catch {
      setCode('');
      setError(isAr ? 'الكود غلط' : 'That code is not right');
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;

    setTried(true);
    if (missing.length) {
      setError(isAr ? `بيانات ناقصة: ${missing.map((k) => labels[k]).join('، ')}` : `Missing: ${missing.map((k) => labels[k]).join(', ')}`);
      return;
    }

    if (changed) {
      if (!PHONE_RE.test(phone)) {
        setError(isAr ? 'اكتب رقم موبايل صح من 11 رقم بيبدأ بـ 01' : 'Enter a valid 11-digit number starting with 01');
        return;
      }
      await sendNewCode();
      return;
    }

    setBusy(true);
    setError(null);

    try {
      // Who brought me (optional). A code the backend refuses is shown so it can be fixed; "already told us" is fine.
      const code = referrer.trim();
      if (code) {
        try {
          await claimReferral(token, code, code === pendingReferralCode() ? 'link' : 'card');
          clearReferralCode();
        } catch (claimError) {
          const claimReason = claimError instanceof ApiError ? claimError.reason : undefined;
          if (claimReason !== 'already_referred') {
            setError(claimError instanceof ApiError && claimError.status === 422 ? referralReasonText(claimReason, isAr) : isAr ? 'مقدرناش نتأكد من الكود دلوقتي. جرّب تاني.' : 'The code could not be checked now. Please try again.');
            if (!(claimError instanceof ApiError) || claimError.status >= 500) reportClientError('Referral claim from the card form failed', claimError);
            setBusy(false);
            return;
          }
          clearReferralCode();
        }
      }
      const status = await startTrial(token, { name, gender: gender ?? undefined, password: needsPassword ? password : undefined });
      onCreated(status.membership_number ?? '', name);
    } catch (err) {
      const reason = err instanceof ApiError ? err.reason : undefined;
      const passwordRefused = err instanceof ApiError && !!(err.body?.errors as Record<string, unknown> | undefined)?.password;
      setError(
        passwordRefused
          ? passwordRuleText(isAr)
          : reason === 'phone_taken'
            ? isAr ? 'الرقم ده معاه كارت بالفعل. كلّم خدمة العملاء.' : 'This phone number already has a card. Please contact customer service.'
            : reason === 'already_has_card'
              ? isAr ? 'معاك كارت بالفعل.' : 'You already have a card.'
              : err instanceof ApiError && err.status === 422
                ? isAr ? 'راجع الاسم والبيانات اللي كتبتها.' : 'Check your name and details.'
                : isAr ? 'مقدرناش نعمل الكارت دلوقتي. جرّب تاني.' : 'The card could not be created. Please try again.',
      );
      if (!(err instanceof ApiError) || err.status >= 500) reportClientError('Trial card request failed', err);
    } finally {
      setBusy(false);
    }
  };

  if (codeSentTo) {
    return (
      <form onSubmit={(e) => { e.preventDefault(); if (code.length === codeSentTo.length) verifyNewCode(code); }} className={`bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs space-y-4 mt-2 ${isAr ? 'text-right' : 'text-left'}`}>
        <h2 className="text-sm font-black text-slate-900">{isAr ? `اكتب الكود اللي اتبعت على ${codeSentTo.masked}` : `Enter the code sent to ${codeSentTo.masked}`}</h2>
        <input
          type="text" inputMode="numeric" autoComplete="one-time-code" dir="ltr" autoFocus maxLength={codeSentTo.length} value={code} placeholder={'•'.repeat(codeSentTo.length)}
          onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); setCode(v); setError(null); if (v.length === codeSentTo.length && !busy) verifyNewCode(v); }}
          className="w-full text-center text-lg py-2.5 rounded-xl border border-slate-300 font-mono tracking-[0.6em] focus:outline-none focus:border-[#941946]"
        />
        {error && <p role="alert" className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{error}</p>}
        <button type="submit" disabled={busy || code.length !== codeSentTo.length} className="w-full py-3 bg-[#941946] hover:bg-[#7b1439] disabled:opacity-60 text-white rounded-2xl text-xs font-extrabold cursor-pointer">
          {busy ? '…' : isAr ? 'أكّد الرقم' : 'Verify number'}
        </button>
        <button type="button" onClick={() => { setCodeSentTo(null); setError(null); }} className="w-full text-[11px] font-bold text-slate-500 cursor-pointer">{isAr ? 'رجوع' : 'Back'}</button>
      </form>
    );
  }

  const field = 'w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:border-[#941946]';
  const red = 'border-red-500 bg-red-50 ring-1 ring-red-400 focus:border-red-600';
  const star = <span className="text-red-600 font-black" aria-hidden>*</span>;

  return (
    <form onSubmit={submit} noValidate className={`bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs space-y-4 mt-2 ${isAr ? 'text-right' : 'text-left'}`}>
      <div className="text-center space-y-1">
        <div className="w-14 h-14 rounded-2xl bg-[#941946]/10 text-[#941946] flex items-center justify-center mx-auto">
          <Sparkles className="w-7 h-7" />
        </div>
        <h2 className="text-sm font-black text-slate-900">{isAr ? (trialDays ? `خد كارت ديلر ببلاش لمدة ${period}` : 'خد كارت ديلر ببلاش') : (trialDays ? `Get your free ${period} Deilar card` : 'Get your free Deilar card')}</h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          {isAr ? `اسمك بس. الكارت بيشتغل على طول${trialDays ? ` لمدة ${period}` : ''}.` : `Only your name. The card works straight away${trialDays ? ` for ${period}` : ''}.`}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1"><UserRound className="w-3.5 h-3.5" />{isAr ? 'الاسم الأول' : 'First name'} {star}</span>
          <input type="text" required minLength={2} autoComplete="given-name" aria-invalid={show('firstName')} value={firstName} onChange={(e) => { setFirstName(e.target.value); setError(null); }} className={`${field} ${show('firstName') ? red : ''}`} />
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1"><UserRound className="w-3.5 h-3.5" />{isAr ? 'الاسم الثاني' : 'Second name'} {star}</span>
          <input type="text" required minLength={2} autoComplete="family-name" aria-invalid={show('lastName')} value={lastName} onChange={(e) => { setLastName(e.target.value); setError(null); }} className={`${field} ${show('lastName') ? red : ''}`} />
        </label>
      </div>

      <label className="block space-y-1">
        <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1"><Phone className="w-3.5 h-3.5" />{isAr ? 'رقم الهاتف' : 'Phone number'} {star}</span>
        <input type="tel" required inputMode="numeric" dir="ltr" maxLength={11} placeholder="010xxxxxxxx" autoComplete="tel" value={phone} onChange={(e) => { setPhone(asDigits(e.target.value).slice(0, 11)); setError(null); }} aria-invalid={show('phone')} className={`${field} font-mono ${show('phone') ? red : ''}`} />
        {changed && <span className="block text-[10px] text-amber-700">{isAr ? 'رقم جديد — هنبعتله كود تحقق قبل ما نعمل الكارت.' : 'A new number — we will send it a new verification code before the card is created.'}</span>}
      </label>

      <div className={`flex gap-2 rounded-2xl ${show('gender') ? 'ring-1 ring-red-400 bg-red-50 p-1' : ''}`} role="radiogroup" aria-label={isAr ? 'النوع' : 'Gender'}>
        {(['male', 'female'] as const).map((g) => (
          <button key={g} type="button" role="radio" aria-checked={gender === g} onClick={() => { setGender(g); setError(null); }} className={`flex-1 py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${gender === g ? 'bg-[#941946] text-white border-[#941946]' : 'bg-white text-slate-700 border-slate-300'}`}>
            {g === 'male' ? (isAr ? 'ذكر' : 'Male') : isAr ? 'أنثى' : 'Female'}
          </button>
        ))}
      </div>

      {needsPassword && (
        <div className="space-y-1">
          <span className="text-[11px] font-bold text-slate-700">{isAr ? 'كلمة السر' : 'Password'} {star}</span>
          <PasswordInput value={password} onChange={(v) => { setPassword(v); setError(null); }} autoComplete="new-password" invalid={show('password')} testId="trial-password"
            placeholder={isAr ? `من ${PASSWORD_MIN} لـ ${PASSWORD_MAX} حرف أو رقم` : `${PASSWORD_MIN} to ${PASSWORD_MAX} characters`} className={`${field} ${show('password') ? red : ''}`} />
          <span className="block text-[10px] text-slate-500">{isAr ? 'هتدخل بيها بعد كده برقم موبايلك أو رقم العضوية.' : 'You will sign in with it using your phone or card number.'}</span>
        </div>
      )}

      <label className="block space-y-1">
        <span className="text-[11px] font-bold text-slate-600">{isAr ? 'رقم عضوية اللي دعاك (لو فيه)' : 'Card number of the person who invited you (optional)'}</span>
        <input type="text" inputMode="numeric" dir="ltr" maxLength={32} placeholder="123456" value={referrer} onChange={(e) => { setReferrer(cardDigits(e.target.value)); setError(null); }} className={`${field} font-mono`} data-testid="referrer-input" />
        <span className="block text-[10px] text-slate-500">{isAr ? 'لو زميلك جابك لديلر، اكتب رقم عضويته وهتاخد خصم على الاشتراك.' : 'If a friend brought you to Deilar, enter their card number to get a subscription discount.'}</span>
      </label>

      <p className="text-[11px] text-slate-500 leading-relaxed">
        {isAr
          ? 'الكارت التجريبي ليك إنت بس. عشان تضيف أفراد العيلة اطلب من خدمة العملاء تتصل بيك — أو اشترك في الكارت الكامل.'
          : 'A trial card holds you only. To add family, ask customer service to call you — or subscribe to the full card.'}
      </p>

      {error && <p role="alert" className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{error}</p>}

      <button type="submit" disabled={busy} className="w-full py-3 bg-[#941946] hover:bg-[#7b1439] disabled:opacity-60 text-white rounded-2xl text-xs font-extrabold cursor-pointer">
        {busy ? '…' : changed ? (isAr ? 'أكّد الرقم الجديد' : 'Verify the new number') : isAr ? 'اعمل كارتي المجاني' : 'Create my free card'}
      </button>
    </form>
  );
};
