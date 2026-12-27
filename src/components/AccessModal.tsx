import { cardDigits } from '../utils/cardNumber';
import React, { useEffect, useRef, useState } from 'react';
import { LegalConsent } from './LegalPages';
import { ArrowLeft, Phone, CheckCircle2, CreditCard, Loader2, MessageCircle, ShieldCheck, Sparkles, UserPlus, UserRound, X } from 'lucide-react';
import { pendingReferralCode } from '../utils/referral';
import { ApiError } from '../api/http';
import { previewSignIn } from '../utils/quizStore';
import { getTrialDays, trialPhrase } from '../utils/trialDays';
import { cardPhoneHint, fetchCard, passwordLogin, phoneHasCard, phoneHasPassword, requestCardOtp, requestCardPhone, requestOtp, verifyCardOtp, verifyCardPhone, verifyOtp, type Verified } from '../api/auth';
import { PasswordInput } from './PasswordInput';
import { navigate, routeHref } from '../router';
import { claimOrders } from '../api/orders';
import { storedOrders } from '../utils/orders';
import { getSession, updateSession } from '../utils/session';
import { useLanguage } from '../context/LanguageContext';
import { usePopupHash } from '../utils/popupHash';
import { useContact } from '../hooks/useCatalog';

/** Egyptian mobile: 11 digits starting with 01. */
const PHONE_RE = /^01\d{9}$/;
const PHONE_LEN = 11;

export type AccessStep = 'choose' | 'phone' | 'code' | 'card' | 'addphone' | 'visitor' | 'offer' | 'confirm' | 'password';

/** Whose phone the code on screen was sent to: the one typed, the one already on a card, or a new one being added to a card. */
type CodeFor = 'phone' | 'card' | 'addphone';

interface AccessModalProps {
  onClose: () => void;
  initialStep?: AccessStep;
  /** Signing in ANOTHER account beside the one already held: nothing of the current session (card number) is carried over. */
  newAccount?: boolean;
}

/**
 * The app's two doors, in one popup:
 *  1. sign in with a phone number + the code texted by the backend — the member's
 *     own card is attached automatically;
 *  2. "just show my card" by typing a membership number, no sign-in.
 *
 * Typing a card number first never blocks signing in later: the session keeps
 * the number that was entered, and a later sign-in only fills it in when it is empty.
 * The popup does NOT write to the Contact Us inbox (owner decision 2026-11-23): a visitor who types name +
 * phone goes straight to sign-up / the free card.
 */
export const AccessModal: React.FC<AccessModalProps> = ({ onClose, initialStep = 'choose', newAccount = false }) => {
  // Shrinks the whole card to the screen when its content is taller than the viewport, so nothing ever scrolls.
  const fitRef = useRef<HTMLDivElement>(null);
  const { isAr, brandName } = useLanguage();
  const [step, setStep] = useState<AccessStep>(initialStep);
  /** Set when the backend says this member's code is a fixed one from the admin (no SMS is sent): its end date, or null for none. */
  const [fixed, setFixed] = useState<{ until: string | null } | null>(null);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [visitorName, setVisitorName] = useState('');
  const [cardNumber, setCardNumber] = useState(() => getSession().pendingCard ?? '');
  const [codeFor, setCodeFor] = useState<CodeFor>('phone');
  const [codeLength, setCodeLength] = useState(4);
  const [maskedPhone, setMaskedPhone] = useState('');
  /** The phone on the typed card (last 4 digits), shown for the holder to check BEFORE the code is sent. */
  const [cardHint, setCardHint] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [password, setPassword] = useState('');
  /** What the password on screen belongs to: the typed phone or the typed card. */
  const [passwordFor, setPasswordFor] = useState<'phone' | 'card'>('phone');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const contact = useContact();
  const [welcome, setWelcome] = useState<string | null>(null);

  // The URL names the form on screen (/map#otp-popup), so a link, a refresh or a bug report says where the visitor is.
  usePopupHash(
    welcome !== null
      ? 'welcome-popup'
      : ({
          choose: 'new-visit-popup',
          phone: 'sign-in-popup',
          code: 'otp-popup',
          visitor: 'new-visitor-popup',
          offer: 'free-card-offer-popup',
          confirm: 'free-card-confirm-popup',
          password: 'password-popup',
          card: 'card-number-popup',
          addphone: 'add-phone-popup',
        } satisfies Record<AccessStep, string>)[step],
  );
  /** The visitor accepted the free trial card: after the code the card page (/card) takes over. */
  const [trialFlow, setTrialFlow] = useState(false);
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const id = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendIn]);

  useEffect(() => {
    if (step === 'code') codeInput.current?.focus();
  }, [step]);

  // An existing member is signed in as soon as the code is right: show who they are for a moment, then close.
  useEffect(() => {
    if (welcome === null || !getSession().cardNumber) return;
    const id = setTimeout(onClose, 1600);
    return () => clearTimeout(id);
  }, [welcome, onClose]);

  const messageOf = (e: unknown, fallbackAr: string, fallbackEn: string) =>
    e instanceof ApiError && e.status !== 0 && e.reason ? e.message : isAr ? fallbackAr : fallbackEn;

  const cleanPhone = phone;

  /** Said BEFORE a code is sent when signing in would move or delete the quiz points on this phone. */
  const [notice, setNotice] = useState<{ move: { answers: number; points: number }; remove: { answers: number; points: number }; go: () => void } | null>(null);
  /** The typed card number does not exist: say so and offer to open a new account instead of leaving a dead end. */
  const [cardMissing, setCardMissing] = useState(false);
  /* A ref, not state: `go` re-calls a function captured by an older render, which would still see the old value and ask again forever. */
  const acked = useRef('');

  /** Runs `go` now, or asks first when it would add guest points to the account or delete another account's points. */
  const confirmPoints = (who: { card?: string; phone?: string }, go: () => void): boolean => {
    const key = JSON.stringify(who);
    const preview = previewSignIn(who);
    if (acked.current === key || (preview.move.answers === 0 && preview.remove.answers === 0)) return true;

    setNotice({ ...preview, go: () => { acked.current = key; setNotice(null); go(); } });
    return false;
  };

  const sendCode = async (target: string = cleanPhone) => {
    if (!PHONE_RE.test(target)) {
      setError(isAr ? 'اكتب رقم موبايل صح من 11 رقم بيبدأ بـ 01' : 'Enter a valid 11-digit number starting with 01');
      return;
    }

    if (!confirmPoints({ phone: target }, () => void sendCode(target))) return;

    setBusy(true);
    setError(null);

    try {
      const sent = await requestOtp(target);
      setFixed(sent.member_fixed ? { until: sent.fixed_until ?? null } : null);
      setCodeLength(sent.code_length);
      // The visitor typed this number themselves, so it is shown whole; the card-number flow below keeps the masked one.
      setMaskedPhone(target);
      setResendIn(sent.resend_after);
      setCode('');
      setStep('code');
    } catch (e) {
      // A code is already on its way (cooldown): go to the code step instead of an error.
      if (e instanceof ApiError && e.reason === 'cooldown') {
        setResendIn(Number(e.body?.retry_after ?? 60));
        setStep('code');
      } else {
        setError(messageOf(e, 'مقدرناش نبعت الكود، جرّب تاني', 'Could not send the code, please try again'));
      }
    } finally {
      setBusy(false);
    }
  };

  const askPassword = (kind: 'phone' | 'card') => {
    setPasswordFor(kind);
    setPassword('');
    setError(null);
    setStep('password');
  };

  /** A known phone: its password when it has one, else the code. A failed question falls back to the code. */
  const startPhoneSignIn = async () => {
    if (!PHONE_RE.test(cleanPhone)) {
      setError(isAr ? 'اكتب رقم موبايل صح من 11 رقم بيبدأ بـ 01' : 'Enter a valid 11-digit number starting with 01');
      return;
    }
    setBusy(true);
    setError(null);
    let has = false;
    try {
      has = await phoneHasPassword(cleanPhone);
    } catch {
      has = false;
    }
    setBusy(false);
    if (has) askPassword('phone');
    else await sendCode();
  };

  /** Sends the code for a card number: to the phone on the card, or to the new phone being added to it. */
  const sendCardCode = async (mode: 'card' | 'addphone') => {
    if (mode === 'addphone' && !PHONE_RE.test(cleanPhone)) {
      setError(isAr ? 'اكتب رقم موبايل صح من 11 رقم بيبدأ بـ 01' : 'Enter a valid 11-digit number starting with 01');
      return;
    }

    if (!confirmPoints({ card: cardNumber.trim(), phone: mode === 'addphone' ? cleanPhone : undefined }, () => void sendCardCode(mode))) return;

    setBusy(true);
    setError(null);

    try {
      const number = cardNumber.trim();
      const sent = mode === 'card' ? await requestCardOtp(number) : await requestCardPhone(number, cleanPhone);

      if (!sent.has_phone && mode === 'card') {
        // The card holds no phone: nothing was sent and nothing opens. Only the number is remembered, to ask for the phone.
        updateSession({ pendingCard: number });
        setStep('addphone');
        return;
      }

      setFixed(sent.member_fixed ? { until: sent.fixed_until ?? null } : null);
      setCodeFor(mode);
      setCodeLength(sent.code_length ?? 4);
      setMaskedPhone(sent.phone_masked ?? '');
      setResendIn(sent.resend_after ?? 60);
      setCode('');
      setStep('code');
    } catch (e) {
      if (e instanceof ApiError && e.reason === 'cooldown') {
        setCodeFor(mode);
        setResendIn(Number(e.body?.retry_after ?? 60));
        setStep('code');
      } else if (e instanceof ApiError && e.status === 404) {
        // A remembered card that no longer exists must not keep the "add your phone" reminder alive.
        if (getSession().pendingCard) updateSession({ pendingCard: undefined });
        setCardMissing(true);
        setError(isAr ? 'رقم العضوية ده مش موجود' : 'Membership number not found');
      } else {
        setError(messageOf(e, 'مقدرناش نبعت الكود، جرّب تاني', 'Could not send the code, please try again'));
      }
    } finally {
      setBusy(false);
    }
  };

  /** What every way of signing in does with the answer. */
  const finishSignIn = (result: Verified, by: CodeFor) => {
    const session = newAccount ? ({} as ReturnType<typeof getSession>) : getSession();

    updateSession({
      token: result.token,
      pendingCard: undefined,
      phone: result.user.phone ?? (by === 'card' ? undefined : cleanPhone),
      name: result.user.name ?? undefined,
      leadPhone: result.user.phone ?? cleanPhone,
      // A card number the visitor already typed wins; otherwise the member's own card comes with the sign-in.
      // A `REG-` number is a placeholder from a sign-up that holds no card yet — it is not a card to look up.
      cardNumber: (by === 'phone' ? session.cardNumber : cardNumber.trim()) ?? (result.membership?.membership_number.startsWith('REG-') ? undefined : result.membership?.membership_number),
    });
    // Orders placed on this device as a guest now belong to the member (already-owned ones are left alone).
    const guestCodes = storedOrders().map((o) => o.code);
    if (guestCodes.length > 0) claimOrders(result.token, guestCodes).catch(() => undefined);
    const hasRealCard = !!result.membership && !result.membership.membership_number.startsWith('REG-');

    if (!hasRealCard) {
      // A new member (signed in with the code but holding no card): the free card is made on the card page, not in
      // this popup. The name typed so far travels with the session; an existing member is simply signed in.
      const typed = visitorName.trim() || result.user.name || undefined;
      if (typed) updateSession({ name: typed });
      onClose();
      navigate(routeHref({ tab: 'mycard' }));
    } else {
      setWelcome(result.user.name || cleanPhone);
    }
  };

  const submitPassword = async () => {
    if (!password || busy) return;
    const who = passwordFor === 'card' ? { card_number: cardNumber.trim() } : { phone: cleanPhone };
    if (!confirmPoints(passwordFor === 'card' ? { card: cardNumber.trim() } : { phone: cleanPhone }, () => void submitPassword())) return;
    setBusy(true);
    setError(null);
    try {
      finishSignIn(await passwordLogin(who, password), passwordFor);
    } catch (e) {
      const reason = e instanceof ApiError ? e.reason : undefined;
      const left = e instanceof ApiError ? Number(e.body?.attempts_left) : NaN;
      setError(
        reason === 'invalid_password' ? (isAr ? `كلمة السر غلط${Number.isFinite(left) ? ` — فاضل ${left} محاولات` : ''}` : `Wrong password${Number.isFinite(left) ? ` — ${left} tries left` : ''}`)
          : reason === 'too_many_attempts' ? (isAr ? 'جرّبت كلمة سر غلط كتير. دوس «جرّب طريقة تانية» وادخل بالكود، أو استنى ربع ساعة.' : 'Too many wrong tries. Tap “Try another way” to use a code, or wait 15 minutes.')
            : reason === 'no_password' ? (isAr ? 'الحساب ده ملوش كلمة سر. دوس «جرّب طريقة تانية».' : 'This account has no password. Tap “Try another way”.')
              : isAr ? 'مقدرناش ندخلك، جرّب تاني' : 'Could not sign you in, please try again',
      );
    } finally {
      setBusy(false);
    }
  };

  /** «Try another way»: the code — texted to the typed phone, or to the phone on the card (a card with none adds one). */
  const useCodeInstead = () => {
    setError(null);
    if (passwordFor === 'phone') void sendCode();
    else if (cardHint !== null) void sendCardCode('card');
    else setStep('addphone');
  };

  const verify = async (value: string) => {
    setBusy(true);
    setError(null);

    try {
      const card = cardNumber.trim();
      const result =
        codeFor === 'card' ? await verifyCardOtp(card, value) : codeFor === 'addphone' ? await verifyCardPhone(card, cleanPhone, value) : await verifyOtp(cleanPhone, value);
      finishSignIn(result, codeFor === 'phone' ? 'phone' : codeFor);
    } catch (e) {
      setCode('');
      // Said in the app's own words (the API's text is English): a stale code asks for a new one, a wrong one counts down.
      const reason = e instanceof ApiError ? e.reason : undefined;
      const left = e instanceof ApiError ? Number(e.body?.attempts_left) : NaN;
      if (reason === 'expired') {
        setError(isAr ? 'الكود خلص وقته. دوس «ابعت الكود تاني» واكتب الكود الجديد.' : 'That code has expired. Tap “Resend code” and enter the new one.');
        setResendIn(0);
      } else if (reason === 'too_many_attempts') {
        setError(isAr ? 'جرّبت كود غلط كتير. دوس «ابعت الكود تاني» وجرّب بكود جديد.' : 'Too many wrong tries. Tap “Resend code” for a new one.');
        setResendIn(0);
      } else if (reason === 'invalid') {
        setError(isAr ? `الكود غلط${Number.isFinite(left) ? ` — فاضل ${left} محاولات` : ''}` : `That code is not right${Number.isFinite(left) ? ` — ${left} tries left` : ''}`);
      } else {
        setError(messageOf(e, 'الكود غلط', 'That code is not right'));
      }
      codeInput.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const submitVisitor = async () => {
    const name = visitorName.trim();
    if (!name) {
      setError(isAr ? 'اكتب اسمك' : 'Enter your name');
      return;
    }
    if (!PHONE_RE.test(cleanPhone)) {
      setError(isAr ? 'اكتب رقم موبايل صح من 11 رقم بيبدأ بـ 01' : 'Enter a valid 11-digit number starting with 01');
      return;
    }

    setBusy(true);
    setError(null);

    try {
      updateSession({ name, phone: cleanPhone, leadPhone: cleanPhone });

      // A number that holds no card yet is offered the free trial. One that already has a card is signed in with
      // its code. A failed lookup says so — the popup never closes without an answer.
      const hasCard = await phoneHasCard(cleanPhone).then((v) => v, () => null);
      if (hasCard === null) {
        setError(isAr ? 'مقدرناش نتأكد من الرقم دلوقتي، جرّب تاني' : 'Could not check the number right now, please try again');
      } else if (hasCard) {
        setBusy(false);
        await startPhoneSignIn();
        return;
      } else {
        setStep('offer');
      }
    } catch (e) {
      setError(messageOf(e, 'مقدرناش نبعت بياناتك، جرّب تاني', 'Could not send your details, please try again'));
    } finally {
      setBusy(false);
    }
  };

  /** A card number is only a key to look the card up: the data opens after the code texted to the phone on the card. */
  const showCard = async () => {
    const number = cardNumber.trim();
    if (!number) return;

    setBusy(true);
    setError(null);

    try {
      const card = await fetchCard(number);
      setCardNumber(card.number);

      if (card.has_phone === false && !(await cardPhoneHint(card.number).then((h) => h.has_password, () => false))) {
        // The card is real but holds no phone: nothing opens until one is added and confirmed by its code.
        updateSession({ pendingCard: card.number });
        setStep('addphone');
      } else {
        // Show the last 4 digits first; the code is sent only when the holder confirms them.
        const hint = await cardPhoneHint(card.number);
        if (hint.has_password) {
          // The password comes first; the code (to the number shown there) is «another way».
          setCardHint(hint.has_phone === false ? null : hint.phone_masked ?? '');
          askPassword('card');
        } else if (hint.has_phone === false) {
          updateSession({ pendingCard: card.number });
          setStep('addphone');
        } else {
          setCardHint(hint.phone_masked ?? '');
        }
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        if (getSession().pendingCard) updateSession({ pendingCard: undefined });
        setCardMissing(true);
      }
      setError(
        e instanceof ApiError && e.status === 404
          ? isAr ? 'رقم العضوية ده مش موجود' : 'Membership number not found'
          : e instanceof ApiError && e.status === 429
            ? isAr ? 'حاولت كتير، استنى شوية وجرّب تاني' : 'Too many attempts, wait a moment and try again'
            : isAr ? 'مقدرناش نتأكد من الرقم، جرّب تاني' : 'Could not check the number, please try again',
      );
    } finally {
      setBusy(false);
    }
  };

  const onPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhone(e.target.value.replace(/\D/g, '').slice(0, PHONE_LEN));
    setError(null);
  };
  const phoneValid = PHONE_RE.test(phone);
  const phoneCounter = (
    <span dir="ltr" className={`absolute ${isAr ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 text-base font-mono font-bold ${phoneValid ? 'text-emerald-400' : phone.length ? 'text-amber-400' : 'text-slate-500'}`}>
      {phone.length}/{PHONE_LEN}
    </span>
  );

  const field = `w-full ${isAr ? 'pr-11 pl-3 text-right' : 'pl-11 pr-3 text-left'} py-3.5 text-base rounded-2xl bg-slate-900 border border-slate-700 text-white placeholder-slate-500 font-mono tracking-wider focus:outline-none focus:border-amber-400 transition-colors`;
  const primary =
    'w-full py-3.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black rounded-2xl text-base flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer';
  const secondary =
    'w-full py-3.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold rounded-2xl text-base flex items-center justify-center gap-1.5 transition-colors cursor-pointer';
  const back = (to: AccessStep) => (
    <button onClick={() => { setStep(to); setError(null); setCardMissing(false); }} className="text-base text-slate-400 hover:text-white font-bold cursor-pointer">
      {isAr ? '← رجوع' : '← Back'}
    </button>
  );

  useEffect(() => {
    const el = fitRef.current;
    if (!el) return;
    const fit = () => {
      el.style.zoom = '1';
      const room = window.innerHeight - 24;
      el.style.zoom = el.offsetHeight > room ? String(Math.max(0.5, room / el.offsetHeight)) : '1';
    };
    fit();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    ro?.observe(el);
    window.addEventListener('resize', fit);
    return () => { ro?.disconnect(); window.removeEventListener('resize', fit); };
  });

  return (
    <div
      data-testid="access-backdrop"
      onClick={(e) => {
        // A tap on the dark area (not the card) closes the forms that hold nothing secret; the code step keeps what was typed.
        if (e.target === e.currentTarget && (step === 'visitor' || step === 'choose') && !notice && !busy) onClose();
        else e.stopPropagation();
      }}
      className="fixed inset-0 z-[999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in duration-150">
      {notice && (
        <div role="alertdialog" aria-modal="true" dir={isAr ? 'rtl' : 'ltr'} className="absolute inset-0 z-10 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white text-slate-900 rounded-3xl p-5 space-y-3">
            <h3 className="text-base font-black">{isAr ? 'نقاط على الموبايل ده' : 'Points on this phone'}</h3>
            {notice.move.answers > 0 && (
              <p className="text-[13px] leading-6">
                {isAr
                  ? `النقاط اللي لعبتها على الموبايل ده من غير حساب (${notice.move.points} نقطة من ${notice.move.answers} إجابة) هتتضاف على الحساب اللي هتدخل بيه.`
                  : `The points played on this phone without an account (${notice.move.points} points from ${notice.move.answers} answers) will be added to the account you sign in to.`}
              </p>
            )}
            {notice.remove.answers > 0 && (
              <p className="text-[13px] leading-6 font-bold text-rose-700">
                {isAr
                  ? `على الموبايل نقاط تبع حساب تاني (${notice.remove.points} نقطة من ${notice.remove.answers} إجابة). مش هتتمسح، هتفضل محفوظة على الموبايل لحد ما صاحب الحساب ده يدخل تاني.`
                  : `This phone holds points of another account (${notice.remove.points} points from ${notice.remove.answers} answers). They are not deleted: they stay saved on this phone until that account signs in again.`}
              </p>
            )}
            <p className="text-[12px] text-slate-500">{isAr ? 'أول ما توافق هنبعتلك كود التحقق.' : 'If you agree, we send the verification code.'}</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setNotice(null)} className="py-3 rounded-2xl bg-slate-100 text-slate-800 text-sm font-bold cursor-pointer">{isAr ? 'إلغاء' : 'Cancel'}</button>
              <button onClick={notice.go} className="py-3 rounded-2xl bg-[#941946] text-white text-sm font-bold cursor-pointer">{isAr ? 'موافق، ابعت الكود' : 'Agree, send code'}</button>
            </div>
          </div>
        </div>
      )}
      <div ref={fitRef} className={`bg-slate-950 text-white rounded-3xl max-w-md w-full border border-amber-400/40 shadow-2xl overflow-hidden relative animate-in zoom-in-95 duration-150 ${isAr ? 'text-right' : 'text-left'}`}>
        <div className="px-3.5 pt-3 pb-2 flex items-center justify-between border-b border-slate-800/80">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
            <h3 className="text-base font-black text-amber-300">{isAr ? `كارت ${brandName}` : `${brandName} medical card`}</h3>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer" title={isAr ? 'إغلاق' : 'Close'}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 space-y-3">
          {welcome ? (
            <div className="py-3 text-center space-y-3.5 animate-in fade-in">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-400 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="text-base font-black">{isAr ? `أهلاً ${welcome}` : `Welcome ${welcome}`}</h4>
              <p className="text-base text-amber-300 font-bold">
                {getSession().cardNumber
                  ? isAr ? `كارتك رقم ${getSession().cardNumber} جاهز` : `Your card ${getSession().cardNumber} is ready`
                  : isAr ? 'لسه مفيش كارت على رقمك' : 'No card is linked to your number yet'}
              </p>
              <button onClick={onClose} className="w-full py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-2xl text-base flex items-center justify-center gap-1 cursor-pointer">
                <span>{isAr ? 'الدخول للتطبيق' : 'Enter app'}</span>
                <ArrowLeft className={`w-4 h-4 ${isAr ? '' : 'rotate-180'}`} />
              </button>
            </div>
          ) : (
            <>
              {step === 'choose' && (
                <div className="space-y-3.5">
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {isAr ? 'سجّل دخول برقم موبايلك وكارتك هيظهرلك لوحده، أو شوف كارتك برقم العضوية.' : 'Sign in with your phone to get your card automatically, or view your card with its membership number.'}
                  </p>
                  <button onClick={() => setStep('phone')} className={primary}>
                    <Phone className="w-5 h-5" />
                    <span>{isAr ? 'الدخول برقم الموبايل' : 'Sign in with phone number'}</span>
                  </button>
                  <button onClick={() => { setCardHint(null); setStep('card'); }} className={secondary}>
                    <CreditCard className="w-7 h-7 text-amber-400" />
                    <span>{isAr ? 'شوف الكارت برقم العضوية' : 'View card with membership number'}</span>
                  </button>
                  <button onClick={() => setStep('visitor')} className={secondary}>
                    <UserPlus className="w-7 h-7 text-amber-400" />
                    <span>{isAr ? 'زائر جديد' : 'New visitor'}</span>
                  </button>
                </div>
              )}

              {step === 'phone' && (
                <form onSubmit={(e) => { e.preventDefault(); void startPhoneSignIn(); }} className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-200">{isAr ? 'اكتب رقم موبايلك' : 'Enter your phone number'}</span>
                    {back('choose')}
                  </div>
                  <div className="relative">
                    <Phone className={`w-7 h-7 text-amber-400 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                    <input type="tel" inputMode="numeric" required autoFocus dir="ltr" maxLength={PHONE_LEN} placeholder="010xxxxxxxx" value={phone} onChange={onPhoneChange} className={field} />
                    {phoneCounter}
                  </div>
                  <button type="submit" disabled={busy || !phoneValid} className={primary}>
                    {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <ShieldCheck className="w-5 h-5" />}
                    <span>{isAr ? 'ابعت كود التحقق' : 'Send verification code'}</span>
                  </button>
                  <button type="button" data-testid="phone-to-card" onClick={() => { setCardHint(null); setStep('card'); }} className="w-full flex items-center justify-center gap-2 py-2.5 rounded-2xl border border-white/15 text-sm font-bold text-amber-300 hover:bg-white/5 cursor-pointer">
                    <CreditCard className="w-5 h-5" />
                    <span>{isAr ? 'أو ادخل برقم العضوية' : 'Or sign in with your membership number'}</span>
                  </button>
                  <LegalConsent className="text-slate-400 text-center" />
                </form>
              )}

              {step === 'code' && (
                <form onSubmit={(e) => { e.preventDefault(); if (code.length === codeLength) verify(code); }} className="space-y-3.5">
                  {fixed && (
                    <div role="status" className="rounded-2xl border border-amber-400/50 bg-amber-400/10 px-3.5 py-3 text-xs font-bold leading-relaxed text-amber-200">
                      {isAr
                        ? `الرقم ده ليه كود دخول ثابت من الإدارة${fixed.until ? ` لحد ${new Date(fixed.until).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}، فمش هيتبعتلك رسالة. اكتب الكود اللي خدته من خدمة العملاء.`
                        : `This number has a fixed sign-in code set by the admin${fixed.until ? ` until ${new Date(fixed.until).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}, so no message will be sent. Enter the code customer service gave you.`}
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-200">
                      {fixed ? (isAr ? 'اكتب الكود الثابت للرقم ' : 'Enter the fixed code for ') : isAr ? 'اكتب الكود اللي اتبعت على ' : 'Enter the code sent to '}
                      {/* Digits keep their left-to-right order inside the Arabic sentence (••••1460, not 1460••••). */}
                      {maskedPhone ? <bdi dir="ltr" className="font-mono">{maskedPhone}</bdi> : isAr ? 'هاتفك' : 'your phone'}
                    </span>
                    {back(codeFor === 'card' ? 'card' : codeFor === 'addphone' ? 'addphone' : trialFlow ? 'confirm' : 'phone')}
                  </div>
                  <input
                    ref={codeInput}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    dir="ltr"
                    maxLength={codeLength}
                    value={code}
                    placeholder={'•'.repeat(codeLength)}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '');
                      setCode(value);
                      setError(null);
                      if (value.length === codeLength && !busy) verify(value);
                    }}
                    className="w-full text-center text-2xl py-4 rounded-2xl bg-slate-900 border border-slate-700 text-white font-mono tracking-[0.6em] focus:outline-none focus:border-amber-400"
                  />
                  <button type="submit" disabled={busy || code.length !== codeLength} className={primary}>
                    {busy && <Loader2 className="w-5 h-5 animate-spin" />}
                    <span>{isAr ? 'أكّد وادخل' : 'Verify & sign in'}</span>
                  </button>
                  <button type="button" disabled={resendIn > 0 || busy} onClick={() => (codeFor === 'phone' ? sendCode() : sendCardCode(codeFor))} className="w-full text-base font-bold text-slate-400 hover:text-white disabled:opacity-50 cursor-pointer">
                    {resendIn > 0 ? (isAr ? `ابعت تاني بعد ${resendIn} ث` : `Resend in ${resendIn}s`) : isAr ? 'ابعت الكود تاني' : 'Resend code'}
                  </button>
                  {codeFor === 'phone' && !trialFlow && (
                    <button type="button" data-testid="use-password-instead" onClick={() => askPassword('phone')} className="w-full text-base font-bold text-slate-400 hover:text-white cursor-pointer">
                      {isAr ? 'ادخل بكلمة السر' : 'Sign in with my password'}
                    </button>
                  )}
                </form>
              )}

              {step === 'password' && (
                <form onSubmit={(e) => { e.preventDefault(); void submitPassword(); }} className="space-y-3.5" data-testid="password-step">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-200">
                      {isAr ? 'اكتب كلمة السر بتاعة ' : 'Enter the password for '}
                      <bdi dir="ltr" className="font-mono">{passwordFor === 'card' ? cardNumber.trim() : cleanPhone}</bdi>
                    </span>
                    {back(passwordFor === 'card' ? 'card' : 'phone')}
                  </div>
                  <PasswordInput value={password} onChange={(v) => { setPassword(v); setError(null); }} autoComplete="current-password" autoFocus placeholder={isAr ? 'كلمة السر' : 'Password'} className={field.replace('font-mono tracking-wider', '')} />
                  <button type="submit" disabled={busy || !password} className={primary}>
                    {busy && <Loader2 className="w-5 h-5 animate-spin" />}
                    <span>{isAr ? 'ادخل' : 'Sign in'}</span>
                  </button>
                  <button type="button" disabled={busy} onClick={useCodeInstead} data-testid="try-another-way" className={secondary}>
                    <ShieldCheck className="w-5 h-5 text-amber-400" />
                    <span>{isAr ? 'جرّب طريقة تانية' : 'Try another way'}</span>
                  </button>
                  <p className="text-xs text-slate-400 text-center">
                    {passwordFor === 'card' && cardHint
                      ? <>{isAr ? 'هنبعت كود على الموبايل اللي بينتهي بـ ' : 'We will text a code to the phone ending in '}<bdi dir="ltr" className="font-mono">{cardHint}</bdi></>
                      : isAr ? 'هنبعتلك كود على موبايلك تدخل بيه. ولو نسيت كلمة السر غيّرها من «حسابي».' : 'We text you a code to sign in. Forgot the password? Change it afterwards in your account.'}
                  </p>
                </form>
              )}

              {step === 'visitor' && (
                <form onSubmit={(e) => { e.preventDefault(); submitVisitor(); }} className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-200">{isAr ? 'زائر جديد' : 'New visitor'}</span>
                    {back('choose')}
                  </div>
                  {pendingReferralCode() && (
                    <p data-testid="visitor-referral" className="rounded-2xl border border-emerald-400/50 bg-emerald-400/10 px-3 py-2 text-xs font-bold leading-relaxed text-emerald-200">
                      {isAr ? <>كود الدعوة <bdi dir="ltr" className="font-mono">{pendingReferralCode()}</bdi> جاهز — هيتحط تلقائي لما تكمّل تسجيلك.</> : <>Invitation code <bdi dir="ltr" className="font-mono">{pendingReferralCode()}</bdi> is ready — it is added automatically when you finish signing up.</>}
                    </p>
                  )}
                  <div className="relative">
                    <UserRound className={`w-7 h-7 text-amber-400 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                    <input type="text" required autoFocus placeholder={isAr ? 'الاسم' : 'Name'} value={visitorName} onChange={(e) => { setVisitorName(e.target.value); setError(null); }} className={field.replace('font-mono tracking-wider', '')} />
                  </div>
                  <div className="relative">
                    <Phone className={`w-7 h-7 text-amber-400 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                    <input type="tel" inputMode="numeric" required dir="ltr" maxLength={PHONE_LEN} placeholder="010xxxxxxxx" value={phone} onChange={onPhoneChange} className={field} />
                    {phoneCounter}
                  </div>
                  <button type="submit" disabled={busy || !visitorName.trim() || !phoneValid} className={primary}>
                    {busy && <Loader2 className="w-5 h-5 animate-spin" />}
                    <span>{isAr ? 'ابعت' : 'Submit'}</span>
                  </button>
                </form>
              )}

              {step === 'offer' && (
                <div className="space-y-3.5 text-center">
                  <div className="w-14 h-14 rounded-full bg-amber-400/20 border border-amber-400 text-amber-400 mx-auto flex items-center justify-center">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <h4 className="text-base font-black">{isAr ? 'عايز تكمّل الخطوات؟' : 'Do you want to complete the process?'}</h4>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {(() => { const d = getTrialDays(); return isAr ? `لو لسه معندكش كارت، كمّل دلوقتي وخد كارت ديلر ببلاش${d ? ` لمدة ${trialPhrase(d, true)}` : ''}.` : `If you do not have a card yet, complete now and get your Deilar card free${d ? ` for ${trialPhrase(d, false)}` : ''}.`; })()}
                  </p>
                  <button onClick={() => { setTrialFlow(true); setStep('confirm'); }} className={primary}>
                    <Sparkles className="w-5 h-5" />
                    <span>{isAr ? 'أيوه، عايز الكارت المجاني' : 'Yes, get my free card'}</span>
                  </button>
                  <button onClick={onClose} className="w-full text-base font-bold text-slate-400 hover:text-white cursor-pointer">
                    {isAr ? 'مش دلوقتي' : 'Not now'}
                  </button>
                </div>
              )}

              {step === 'confirm' && (
                <form onSubmit={(e) => { e.preventDefault(); sendCode(); }} className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-200">{isAr ? 'أكّد بياناتك' : 'Confirm your details'}</span>
                    {back('offer')}
                  </div>
                  <div className="relative">
                    <UserRound className={`w-7 h-7 text-amber-400 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                    <input type="text" required minLength={3} placeholder={isAr ? 'الاسم' : 'Name'} value={visitorName} onChange={(e) => { setVisitorName(e.target.value); setError(null); }} className={field.replace('font-mono tracking-wider', '')} />
                  </div>
                  <div className="relative">
                    <Phone className={`w-7 h-7 text-amber-400 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                    <input type="tel" inputMode="numeric" required dir="ltr" maxLength={PHONE_LEN} placeholder="010xxxxxxxx" value={phone} onChange={onPhoneChange} className={field} />
                    {phoneCounter}
                  </div>
                  <button type="submit" disabled={busy || visitorName.trim().length < 3 || !phoneValid} className={primary}>
                    {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <ShieldCheck className="w-5 h-5" />}
                    <span>{isAr ? 'أكّد وابعت كود التحقق' : 'Confirm & send verification code'}</span>
                  </button>
                </form>
              )}

              {step === 'card' && (
                <form onSubmit={(e) => { e.preventDefault(); if (cardHint !== null) void sendCardCode('card'); else void showCard(); }} className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-200">{isAr ? 'اكتب رقم العضوية' : 'Enter the membership number'}</span>
                    {back('choose')}
                  </div>
                  {cardHint !== null && (
                    <div role="status" className="p-3 rounded-2xl border border-amber-400/40 bg-amber-400/10 space-y-1 text-center">
                      <p className="text-sm text-slate-300">{isAr ? 'هنبعت الكود على الموبايل اللي بينتهي بـ' : 'We will text the code to the phone ending in'}</p>
                      <p dir="ltr" className="text-2xl font-black tracking-widest text-amber-300" data-testid="card-phone-hint">{cardHint}</p>
                      <p className="text-xs text-slate-400">{isAr ? 'اتأكد إنه رقمك قبل ما نبعت. لو مش رقمك راجع رقم العضوية.' : 'Check it is your number before sending. If not, re-check the membership number.'}</p>
                    </div>
                  )}
                  <div className="relative">
                    <CreditCard className={`w-7 h-7 text-amber-400 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                    <input type="text" required autoFocus dir="ltr" placeholder="1234" inputMode="numeric" value={cardNumber} onChange={(e) => { setCardNumber(cardDigits(e.target.value)); setCardHint(null); setCardMissing(false); setError(null); }} className={field} />
                  </div>
                  <button type="submit" disabled={busy || !cardNumber.trim()} className={primary}>
                    {busy && <Loader2 className="w-5 h-5 animate-spin" />}
                    <span>{cardHint !== null ? (isAr ? 'ابعت كود التحقق' : 'Send verification code') : isAr ? 'كمّل' : 'Continue'}</span>
                  </button>
                  <p className="text-base text-slate-500 text-center">
                    {isAr ? 'هنبعت كود على الموبايل المربوط بالكارت عشان نتأكد إنه إنت' : 'We text a code to the phone linked to the card to confirm it is you'}
                  </p>
                </form>
              )}

              {step === 'addphone' && (
                <form onSubmit={(e) => { e.preventDefault(); sendCardCode('addphone'); }} className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-200">{isAr ? 'ضيف رقم موبايل لكارتك' : 'Add a phone to your card'}</span>
                    {back('card')}
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {isAr
                      ? `كارت رقم ${cardNumber} مش مربوط برقم موبايل. ضيف رقمك وهنبعتله كود تأكيد تدخل بيه. الرقم مبيتغيرش بعد ما تضيفه.`
                      : `Card ${cardNumber} has no phone number yet. Add yours and we will text it a code to sign in. The number cannot be changed once added.`}
                  </p>
                  <div className="relative">
                    <Phone className={`w-7 h-7 text-amber-400 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2`} />
                    <input type="tel" inputMode="numeric" required autoFocus dir="ltr" maxLength={PHONE_LEN} placeholder="010xxxxxxxx" value={phone} onChange={onPhoneChange} className={field} />
                    {phoneCounter}
                  </div>
                  <button type="submit" disabled={busy || !phoneValid} className={primary}>
                    {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <ShieldCheck className="w-5 h-5" />}
                    <span>{isAr ? 'ابعت كود التحقق' : 'Send verification code'}</span>
                  </button>
                </form>
              )}

              {error && (
                <p className="text-base text-rose-400 font-bold" role="alert">
                  {error}
                </p>
              )}

              {cardMissing && (step === 'card' || step === 'addphone') && (
                <button
                  type="button"
                  onClick={() => { setCardMissing(false); setCardHint(null); setError(null); setStep('phone'); }}
                  className={primary}
                  data-testid="create-new-account"
                >
                  <UserPlus className="w-5 h-5" />
                  <span>{isAr ? 'إنشاء حساب جديد' : 'Create a new account'}</span>
                </button>
              )}

              {/* Whatever went wrong, the member can reach customer service from here (numbers come from the admin settings). */}
              {error && contact.whatsapp && (
                <div className="space-y-2 pt-1">
                  <p className="text-sm text-slate-400 font-bold">{isAr ? 'كلّم خدمة العملاء:' : 'Contact customer service:'}</p>
                  <div className="grid grid-cols-1 gap-2">
                    {contact.whatsapp && (
                      <a href={`https://wa.me/${contact.whatsapp}`} target="_blank" rel="noreferrer" className="py-3 rounded-2xl bg-[#25D366] text-white text-sm font-bold flex items-center justify-center gap-1.5">
                        <MessageCircle className="w-4 h-4" />
                        <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
                      </a>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
