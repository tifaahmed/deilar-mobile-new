import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CreditCard, Loader2, MessageCircle, ShieldCheck, Smartphone } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { ApiError } from '../api/http';
import { fetchMembership, quoteSubscription, subscribe, type MemberStatus, type SubscriptionQuote } from '../api/membership';
import { DiscountTag } from './DiscountInfoPopup';
import { paymentDiscountInfo } from '../utils/discountInfo';
import { fetchProfile } from '../api/auth';
import type { OnlineChannel } from '../api/orders';
import { navigate, routeHref } from '../router';
import { reportClientError } from '../utils/reportError';
import { PaymobPixel } from './PaymobPixel';
import { PaymobFrame } from './PaymobFrame';
import { PlanPicker, plansOf, planName } from './PlanPicker';
import { formatNumber } from '../utils/formatNumber';
import { PromoCodeField, type AppliedPromo } from './PromoCodeField';
import { promoErrorText } from '../utils/promoMessages';
import type { PixelSession } from './PayModal';

interface PayPageProps {
  token: string;
  status: MemberStatus;
  /** Called after a payment finished (or a request was filed) so the card state is re-read. */
  onDone: () => void;
}

const CHANNELS: { id: OnlineChannel; icon: React.ElementType; ar: string; en: string; arHint: string; enHint: string }[] = [
  { id: 'card', icon: CreditCard, ar: 'الدفع بالبطاقة', en: 'Pay by card', arHint: 'فيزا / ماستركارد / ميزة', enHint: 'Visa / Mastercard / Meeza' },
  { id: 'wallet', icon: Smartphone, ar: 'الدفع بالمحفظة الإلكترونية', en: 'Pay by mobile wallet', arHint: 'فودافون كاش وباقي المحافظ', enHint: 'Vodafone Cash and other wallets' },
];

/**
 * The page behind "Pay now": the two ways of paying online with Paymob — card or mobile wallet. Which of them are
 * available (and the price) is the backend's call (`can_pay_online`, `online_channels`); a method that is off is
 * drawn disabled, never hidden, so the member sees why. Paymob opens the embedded form, or its hosted page.
 */
/** What the member was trying to do when an ended card sent them here (`?renew=<key>`). */
const RENEW_FIRST = {
  card: { ar: 'تحمّل الكارت', en: 'download your card' },
  physical: { ar: 'تطلب كارت فيزيكال', en: 'order a physical card' },
  copy: { ar: 'تنسخ رقم العضوية', en: 'copy your membership number' },
  share: { ar: 'تشارك الكارت على واتساب', en: 'share your card on WhatsApp' },
};

export const PayPage: React.FC<PayPageProps> = ({ token, status, onDone }) => {
  const { isAr } = useLanguage();
  const [busy, setBusy] = useState<OnlineChannel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pixel, setPixel] = useState<PixelSession | null>(null);
  const Back = isAr ? ArrowRight : ArrowLeft;
  // Sent here from «download the card» or «order a physical card» with an ended card (`?renew=`): say so first. Gone once the card is paid.
  const why = new URLSearchParams(window.location.search).get('renew');
  const renewFirst = status.expired && why && why in RENEW_FIRST ? RENEW_FIRST[why as keyof typeof RENEW_FIRST] : null;
  const plans = plansOf(status);
  const [planKey, setPlanKey] = useState<string | undefined>(plans[0]?.key);
  const plan = plans.find((p) => p.key === planKey) ?? plans[0];
  // Points and the wallet only on a press (the points page lands here with `?points=1`, points already pressed); the backend counts every pound.
  const [usePoints, setUsePoints] = useState(() => new URLSearchParams(window.location.search).get('points') === '1');
  const [useWallet, setUseWallet] = useState(false);
  const [quote, setQuote] = useState<SubscriptionQuote | null>(null);
  const [promo, setPromo] = useState<AppliedPromo | null>(null);
  const promoCode = promo?.code;
  useEffect(() => {
    let alive = true;
    quoteSubscription(token, { plan: plan?.key, usePoints, useWallet, promoCode }).then((q) => { if (alive) setQuote(q); }, (e) => reportClientError('quoteSubscription failed', e));
    return () => { alive = false; };
  }, [token, plan?.key, usePoints, useWallet, promoCode]);
  const currency = isAr ? 'ج.م' : 'EGP';
  const money = (v: number) => `${formatNumber(v, isAr)} ${currency}`;
  const promoSaved = quote?.promo?.ok ? quote.promo.discount : 0;
  const saved = quote ? quote.points_amount + quote.wallet_amount + promoSaved : 0;
  const due = quote ? quote.due : plan?.price ?? 0;
  const covered = !!quote && saved > 0 && quote.due <= 0;
  const rate = quote?.points_per_egp ?? 0;


  const available = new Set<OnlineChannel>(status.can_pay_online ? status.online_channels ?? ['card'] : []);
  const whatsapp = (status.contact?.whatsapp ?? '').replace(/\D/g, '');

  const pay = async (channel: OnlineChannel) => {
    if (busy) return;
    setBusy(channel);
    setError(null);
    try {
      const result = await subscribe(token, { method: 'paymob', plan: plan?.key, paymobChannel: channel, usePoints, useWallet, promoCode });
      if (covered && !result.checkout_url && !result.client_secret) {
        // The code, points or the wallet covered the whole price: the card is already active.
        onDone();
        toCard();
      } else if (channel !== 'wallet' && result.client_secret && result.public_key) {
        setPixel({ clientSecret: result.client_secret, publicKey: result.public_key, checkoutUrl: result.checkout_url });
      } else if (result.checkout_url) {
        // Paymob's own page (wallets always — Pixel cannot draw mobile wallets — and the card form when the embedded one is unavailable),
        // drawn in a frame inside the app; the frame offers the in-app browser if it will not show.
        setPixel({ clientSecret: result.client_secret ?? '', publicKey: result.public_key ?? '', checkoutUrl: result.checkout_url, mode: 'frame' });
      } else {
        setError(isAr ? 'صفحة الدفع مافتحتش. جرّب تاني.' : 'The payment page could not be opened. Please try again.');
      }
      // The card status is re-read when the form FINISHES (onComplete below), not now: a refresh while the form is
      // opening must never tear it down.
    } catch (err) {
      setError(promoErrorText(err, isAr) ?? (err instanceof ApiError && err.message && err.status !== 0 && err.status < 500 ? err.message : isAr ? 'صفحة الدفع مافتحتش. جرّب تاني.' : 'The payment page could not be opened. Please try again.'));
      if (!(err instanceof ApiError) || err.status >= 500) reportClientError('Paymob payment page failed', err, { channel });
    } finally {
      setBusy(null);
    }
  };

  const toCard = () => navigate(routeHref({ tab: 'mycard' }));

  return (
    <section className={`rounded-2xl p-4 border bg-white border-slate-200/90 space-y-4 ${isAr ? 'text-right' : 'text-left'}`}>
      <button type="button" onClick={toCard} className="flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-[#941946] cursor-pointer">
        <Back className="w-4 h-4" />
        {isAr ? 'رجوع لكارتي' : 'Back to my card'}
      </button>

      {renewFirst && (
        <p role="alert" data-testid="renew-first" className="rounded-2xl border-2 border-red-500 bg-red-50 px-4 py-3 text-center text-sm font-black leading-relaxed text-red-700">
          {isAr
            ? `جدّد العضوية الأول عشان ${renewFirst.ar}`
            : `Renew your membership first to ${renewFirst.en}`}
        </p>
      )}

      <div className="space-y-1">
        <h2 className="text-base font-black text-slate-900">{isAr ? 'ادفع عشان تشترك في الكارت الكامل' : 'Pay for the full card'}</h2>
        {plan && (
          <p className="text-sm font-bold text-[#941946]">
            {saved > 0 && <span className="line-through opacity-60 me-1.5">{formatNumber((quote?.price ?? plan.price) + promoSaved, isAr)}</span>}
            {formatNumber(due, isAr)} {isAr ? 'ج.م' : 'EGP'}
            <span className="text-slate-500 font-medium"> · {planName(plan, isAr)} · {isAr ? `${formatNumber(plan.months, true)} شهراً` : `${plan.months} months`}</span>
          </p>
        )}
        <p className="text-xs text-slate-500">{isAr ? 'اختار طريقة الدفع. العملية آمنة عن طريق Paymob وكارتك بيتفعّل لوحده أول ما الدفع ينجح.' : 'Choose how to pay. The payment is handled securely by Paymob and your card is activated automatically once it succeeds.'}</p>
      </div>

      {available.size === 0 && (
        <div className="space-y-2">
          <p role="alert" className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            {isAr ? 'الدفع الإلكتروني مش متاح دلوقتي. كلّم خدمة العملاء عشان يفعّلوا اشتراكك.' : 'Online payment is not available right now. Contact customer service to activate your subscription.'}
          </p>
          <div className="grid grid-cols-1 gap-2">
            {whatsapp && <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" className="py-2.5 rounded-2xl bg-[#25D366] text-white text-xs font-bold flex items-center justify-center gap-1.5"><MessageCircle className="w-4 h-4" />{isAr ? 'واتساب' : 'WhatsApp'}</a>}
          </div>
        </div>
      )}

      {!pixel && <PlanPicker plans={plans} value={plan?.key} onChange={setPlanKey} />}

      {!pixel && status.promo_enabled && (
        <PromoCodeField context="membership" token={token} value={promo} onChange={setPromo}
          purchase={{ plan: plan?.key, use_points: usePoints, use_wallet: useWallet }} />
      )}
      {!pixel && promoSaved > 0 && quote && (
        <p data-testid="promo-line" className="flex justify-between text-[11px] font-bold text-orange-800">
          <span>{isAr ? `🏷️ كود الخصم (${promoCode}) — المطلوب ${money(quote.due)}` : `🏷️ Promo code (${promoCode}) — to pay ${money(quote.due)}`}</span><span>-{money(promoSaved)}</span>
        </p>
      )}

      {!pixel && quote && (quote.points_available > 0 || quote.wallet_balance >= 1) && (
        <div data-testid="pay-discounts" className="space-y-2">
          {quote.points_available > 0 && (
            <label data-testid="points-toggle" className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] font-bold text-amber-900">
              <span>{isAr ? `⭐ استخدم نقاط الولاء (${formatNumber(quote.points_available * rate, true)} نقطة = ${formatNumber(quote.points_available, true)} ج.م خصم)` : `⭐ Use my loyalty points (${quote.points_available * rate} points = ${quote.points_available} EGP off)`}</span>
              <input type="checkbox" checked={usePoints} onChange={(e) => setUsePoints(e.target.checked)} className="h-4 w-4 accent-amber-600" />
            </label>
          )}
          {quote.wallet_balance >= 1 && (
            <label data-testid="wallet-toggle" className="flex items-center justify-between gap-2 rounded-xl border border-violet-300 bg-violet-50 px-2.5 py-2 text-[11px] font-bold text-violet-900">
              <span>{isAr ? `👛 ادفع من محفظتي (رصيدك ${money(quote.wallet_balance)})` : `👛 Pay from my wallet (balance ${money(quote.wallet_balance)})`}</span>
              <input type="checkbox" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} className="h-4 w-4 accent-violet-600" />
            </label>
          )}
          {saved > 0 && (
            <div data-testid="pay-breakdown" className="text-[11px] rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-1">
              <p className="flex justify-between"><span>{isAr ? 'سعر العضوية' : 'Membership price'}</span><span className="font-bold">{money(quote.price)}</span></p>
              {quote.points_amount > 0 && (
                <p data-testid="points-line" className="flex justify-between text-amber-800 font-bold">
                  <DiscountTag className="underline decoration-dotted" info={() => paymentDiscountInfo('points', [
                    { label: isAr ? 'النقاط المستخدمة' : 'Points used', value: `${quote.points_used}` },
                    ...(rate > 0 ? [{ label: isAr ? 'سعر النقطة' : 'Rate', value: isAr ? `كل ${rate} نقطة = 1 ج.م` : `${rate} points = 1 EGP` }] : []),
                    { label: isAr ? 'الخصم' : 'Discount', value: money(quote.points_amount) },
                  ], isAr)}>{isAr ? `⭐ خصم نقاط الولاء (${quote.points_used} نقطة):` : `⭐ Loyalty points discount (${quote.points_used} points):`} ⓘ</DiscountTag>
                  <span>-{money(quote.points_amount)}</span>
                </p>
              )}
              {quote.wallet_amount > 0 && (
                <p data-testid="wallet-line" className="flex justify-between text-violet-800 font-bold">
                  <DiscountTag className="underline decoration-dotted" info={() => paymentDiscountInfo('wallet', [
                    { label: isAr ? 'رصيد المحفظة' : 'Wallet balance', value: money(quote.wallet_balance) },
                    { label: isAr ? 'اتدفع منها' : 'Paid from it', value: money(quote.wallet_amount) },
                  ], isAr)}>{isAr ? '👛 مدفوع من محفظتك:' : '👛 Paid from your wallet:'} ⓘ</DiscountTag>
                  <span>-{money(quote.wallet_amount)}</span>
                </p>
              )}
              <p className="flex justify-between text-sm font-black border-t border-slate-200 pt-1"><span>{isAr ? 'المطلوب دفعه' : 'To pay'}</span><span>{money(quote.due)}</span></p>
            </div>
          )}
        </div>
      )}

      <div className={`grid gap-3 ${pixel ? 'hidden' : ''}`}>
        {CHANNELS.map(({ id, icon: Icon, ar, en, arHint, enHint }) => {
          const on = available.has(id);
          return (
            <button
              key={id}
              type="button"
              disabled={!on || busy !== null}
              onClick={() => pay(id)}
              className={`w-full p-4 rounded-2xl border flex items-center gap-3 text-start transition-all ${
                on ? 'border-[#941946]/40 bg-rose-50/60 hover:border-[#941946] active:scale-[0.99] cursor-pointer' : 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
              }`}
            >
              <span className="w-12 h-12 rounded-2xl bg-[#941946] text-white flex items-center justify-center shrink-0">
                {busy === id ? <Loader2 className="w-6 h-6 animate-spin" /> : <Icon className="w-6 h-6" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-black text-slate-900">{isAr ? ar : en}</span>
                <span className="block text-[11px] text-slate-500">{on ? (isAr ? arHint : enHint) : isAr ? 'مش متاحة دلوقتي' : 'Not available right now'}</span>
                {on && saved > 0 && <span data-testid="channel-due" className="block text-[11px] font-black text-emerald-700">{covered ? (isAr ? `الخصم غطّى كل المبلغ: فعّل العضوية بدون دفع (وفّرت ${money(saved)})` : `The discount covers it all: activate with nothing to pay (you save ${money(saved)})`) : (isAr ? `هتدفع ${money(due)} بعد خصم ${money(saved)}` : `You pay ${money(due)} after ${money(saved)} off`)}</span>}
              </span>
            </button>
          );
        })}
      </div>


      {error && <p role="alert" className="text-[11px] font-bold rounded-xl px-3 py-2 border text-rose-600 bg-rose-50 border-rose-200">{error}</p>}

      <p className="text-[11px] text-slate-400 flex items-center gap-1.5"><ShieldCheck className="w-4 h-4" />{isAr ? 'مبنحتفظش ببيانات كارتك البنكي.' : 'We never store your card details.'}</p>

      {/* The card form is Paymob's, drawn right here in the page (like checkout) — card details never reach our servers. */}
      {pixel && (
        <div className="rounded-2xl border border-slate-200 p-3 space-y-2">
          {pixel.mode === 'frame' && pixel.checkoutUrl ? (
            <PaymobFrame
              url={pixel.checkoutUrl}
              // The server decides: paid means the card is no longer a trial or expired.
              check={async () => {
                const current = await fetchMembership(token);
                return current.has_card && !current.expired && !current.is_trial;
              }}
              onComplete={() => { onDone(); toCard(); }}
            />
          ) : (
            <PaymobPixel
              publicKey={pixel.publicKey}
              clientSecret={pixel.clientSecret}
              fallbackUrl={pixel.checkoutUrl}
              onComplete={() => { onDone(); toCard(); }}
            />
          )}
          <button type="button" onClick={() => setPixel(null)} className="w-full text-[11px] font-bold text-slate-500 hover:text-[#941946] cursor-pointer">
            {isAr ? 'إلغاء ورجوع لاختيار طريقة الدفع' : 'Cancel and choose another way to pay'}
          </button>
        </div>
      )}
    </section>
  );
};
