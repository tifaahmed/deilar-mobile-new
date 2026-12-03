import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, CreditCard, Loader2, Minus, Plus, Smartphone, Truck, Wallet } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { ApiError } from '../api/http';
import { fetchProfile, fetchSavedAddress } from '../api/auth';
import { fetchMyCards, fetchPhysicalCards, placePhysicalCardOrder, type MyCard, type PhysicalCardInfo } from '../api/physicalCards';
import { fetchMyOrdersFrom, fetchOrder, payOrder, uploadReceipt, type OnlineChannel, type OrderDetail, type PlacedOrder } from '../api/orders';
import { refreshLoyalty, useLoyalty } from '../utils/quizStore';
import { DiscountTag } from './DiscountInfoPopup';
import { paymentDiscountInfo } from '../utils/discountInfo';
import { OrderDetailView } from './OrdersPage';
import { fetchShopSettings } from '../api/endpoints';
import { navigate, routeHref } from '../router';
import { reportClientError } from '../utils/reportError';
import { formatNumber } from '../utils/formatNumber';
import { PromoCodeField, promoOff, type AppliedPromo } from './PromoCodeField';
import { promoErrorText } from '../utils/promoMessages';
import { PaymobPixel } from './PaymobPixel';
import { PaymobFrame } from './PaymobFrame';
import type { PixelSession } from './PayModal';

type Choice = 'paymob:card' | 'paymob:wallet' | 'cod' | 'transfer-wallet';

/**
 * /card/physical — order plastic cards for yourself and the family (the same number can be ordered several times).
 * Who may order and every price come from the backend (`/mobile/physical-cards`, edited at /admin/setting); the order is an
 * ordinary order paid with the ways the admin switched on. The totals shown here are only a preview: the server's figure
 * on the confirmation is the one charged.
 */
export const PhysicalCardOrder: React.FC<{ token: string }> = ({ token }) => {
  const { isAr } = useLanguage();
  const Back = isAr ? ArrowRight : ArrowLeft;
  const [info, setInfo] = useState<PhysicalCardInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [copies, setCopies] = useState<Record<string, number>>({});
  const [form, setForm] = useState({ name: '', phone: '', governorate: '', city: '', street: '', specialMark: '', notes: '' });
  const [choice, setChoice] = useState<Choice | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);
  const [pixel, setPixel] = useState<PixelSession | null>(null);
  const [walletNumber, setWalletNumber] = useState<string | null>(null);
  const [receiptSent, setReceiptSent] = useState(false);
  const [myCards, setMyCards] = useState<MyCard[]>([]);
  // Neither points nor the wallet are spent unless the member presses for it (the backend counts the pounds; this is only the preview).
  const [usePoints, setUsePoints] = useState(false);
  const [useWallet, setUseWallet] = useState(false);
  const [promo, setPromo] = useState<AppliedPromo | null>(null);
  const loyalty = useLoyalty();
  // The points rate, the cap and the balance come from the backend; a member who opens this page directly has not loaded them yet.
  useEffect(() => { void refreshLoyalty(); }, []);
  // The card orders live HERE, never in the products' orders list.
  const [cardOrders, setCardOrders] = useState<OrderDetail[]>([]);
  const [openOrder, setOpenOrder] = useState<string | null>(null);
  const loadOrders = () => { fetchMyOrdersFrom(token, 'physical_card').then(setCardOrders, (e) => reportClientError('fetchMyOrdersFrom failed', e)); };
  useEffect(() => { loadOrders(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  // The cards already held (physical and soft); the list is a nicety, so a failure only hides it.
  useEffect(() => {
    let alive = true;
    fetchMyCards(token).then((c) => { if (alive) setMyCards(c); }, (e) => reportClientError('fetchMyCards failed', e));
    return () => { alive = false; };
  }, [token]);

  useEffect(() => {
    let alive = true;
    fetchPhysicalCards(token).then(
      (d) => {
        if (!alive) return;
        setInfo(d);
        // Everyone starts with one card for the holder.
        const me = d.cards.find((c) => c.is_me);
        if (me) setCopies({ [me.membership_number]: 1 });
      },
      (e) => { reportClientError('fetchPhysicalCards failed', e); if (alive) setFailed(true); },
    );
    // Name, phone, e-mail and the saved address come from the member's profile; they can be changed here.
    Promise.all([fetchProfile(token).catch(() => null), fetchSavedAddress(token).catch(() => null)]).then(([p, a]) => {
      if (!alive) return;
      setForm((f) => ({
        ...f,
        name: f.name || p?.name || '',
        phone: f.phone || (p?.phone ?? '').replace(/\D/g, ''),
        governorate: f.governorate || a?.governorate || '',
        city: f.city || a?.city || '',
        street: f.street || a?.street || '',
      }));
    });
    fetchShopSettings().then((s) => alive && setWalletNumber(s.wallet_number), () => undefined);
    return () => { alive = false; };
  }, [token]);

  const toCard = () => navigate(routeHref({ tab: 'mycard' }));
  const input = (bad: boolean) => `w-full px-3 py-2.5 rounded-xl border text-xs focus:outline-none focus:border-[#941946] ${bad ? 'border-red-500 bg-red-50 text-red-900' : 'border-slate-300 bg-white text-slate-900'}`;

  if (failed) return <p role="alert" className="p-3 rounded-xl text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">{isAr ? 'الصفحة مافتحتش. جرّب تاني.' : 'Could not load the page. Please try again.'}</p>;
  if (!info) return <div className="py-10 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;

  if (openOrder) {
    return <OrderDetailView code={openOrder} onBack={() => { setOpenOrder(null); loadOrders(); }} backLabel={isAr ? 'طلبات الكروت' : 'Card orders'} />;
  }

  const header = (
    <button type="button" onClick={toCard} className="flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-[#941946] cursor-pointer">
      <Back className="w-4 h-4" />{isAr ? 'رجوع لكارتي' : 'Back to my card'}
    </button>
  );

  if (!info.eligible) {
    const text = info.reason === 'relative'
      ? isAr ? 'إنت فرد على كارت عيلتك. اشترك في كارتك الخاص عشان تبقى عضو أساسي وبعدها اطلب كارت فيزيكال.' : 'You are a relative on your family\'s card. Subscribe to your own card to become a primary member, then order a physical card.'
      : info.reason === 'not_current'
        ? isAr ? 'الكارت الفيزيكال متاح للكارت المدفوع والساري بس. اشترك أو جدّد كارتك الأول.' : 'Physical cards are for a paid, current card only. Subscribe or renew your card first.'
        : isAr ? 'لسه مفيش كارت على حسابك.' : 'There is no card on your account yet.';

    return (
      <section className="rounded-2xl p-4 border bg-white border-slate-200/90 space-y-3">
        {header}
        <h2 className="text-base font-black text-slate-900">{isAr ? 'اطلب كارت فيزيكال' : 'Order a physical card'}</h2>
        <p role="alert" className="text-xs font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">{text}</p>
        {info.reason !== 'no_card' && (
          <button type="button" onClick={() => navigate(routeHref({ tab: 'mycard', section: 'pay' }))} className="w-full py-3 rounded-2xl bg-[#941946] text-white text-sm font-bold cursor-pointer">{isAr ? 'اشترك دلوقتي' : 'Subscribe now'}</button>
        )}
      </section>
    );
  }

  const count = Object.values(copies).reduce((n, q) => n + q, 0);
  // A preview from the backend's own unit prices; the order answers with the real total.
  const fee = choice === 'cod' ? info.cod_fee : 0;
  const off = promoOff(promo);
  // What the cards cost after the code: points and the wallet pay this.
  const cardsTotal = Math.max(0, count * info.price - off.goods);
  const rate = loyalty.money?.points_per_egp ?? 0;
  const held = Math.max(0, loyalty.total - loyalty.pending);
  const orderCap = loyalty.money?.points_max_per_order ?? null;
  const pointsBlocked = loyalty.money?.points_blocked ?? null;
  const eligible = orderCap != null && orderCap > 0 && rate > 0 ? Math.min(cardsTotal, orderCap / rate) : cardsTotal;
  const pointsAvailable = rate > 0 && !pointsBlocked ? Math.floor(Math.min(held / rate, eligible)) : 0;
  const pointsEgp = usePoints ? pointsAvailable : 0;
  const walletBalance = loyalty.money?.wallet_balance ?? 0;
  const walletUsable = Math.floor(Math.min(walletBalance, Math.max(0, cardsTotal - pointsEgp)));
  const walletEgp = useWallet ? walletUsable : 0;
  const preview = Math.max(0, cardsTotal + info.shipping_price - off.shipping + fee - pointsEgp - walletEgp);
  const money = (v: number) => `${formatNumber(v, isAr)} ${isAr ? 'ج.م' : 'EGP'}`;

  const choices: { id: Choice; icon: React.ElementType; ar: string; en: string }[] = [
    ...(info.payment_methods.online_card ? [{ id: 'paymob:card' as const, icon: CreditCard, ar: 'الدفع بالبطاقة (Paymob)', en: 'Pay by card (Paymob)' }] : []),
    ...(info.payment_methods.online_wallet ? [{ id: 'paymob:wallet' as const, icon: Smartphone, ar: 'الدفع بمحفظة إلكترونية (Paymob)', en: 'Pay by mobile wallet (Paymob)' }] : []),
    ...(info.payment_methods.cod ? [{ id: 'cod' as const, icon: Truck, ar: 'الدفع عند الاستلام', en: 'Cash on delivery' }] : []),
    ...(info.payment_methods.wallet && walletNumber ? [{ id: 'transfer-wallet' as const, icon: Wallet, ar: 'تحويل على محفظة (فودافون كاش…)', en: 'Wallet transfer (Vodafone Cash…)' }] : []),
  ];

  const bad = {
    name: form.name.trim().length < 3,
    phone: !/^01\d{9}$/.test(form.phone),
    governorate: form.governorate.trim() === '',
    city: form.city.trim() === '',
    street: form.street.trim() === '',
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    setError(null);
    if (count === 0) { setError(isAr ? 'اختار كارت واحد على الأقل.' : 'Choose at least one card.'); return; }
    if (Object.values(bad).some(Boolean)) { setError(isAr ? 'كمّل بيانات التوصيل (الاسم، رقم موبايل من 11 رقم، المحافظة، المدينة، العنوان).' : 'Complete the delivery details (name, an 11-digit phone, governorate, city, address).'); return; }
    if (!choice) { setError(isAr ? 'اختار طريقة الدفع.' : 'Choose how to pay.'); return; }

    setBusy(true);
    try {
      const order = await placePhysicalCardOrder(token, {
        items: Object.entries(copies).filter(([, q]) => q > 0).map(([membership_number, quantity]) => ({ membership_number, quantity })),
        name: form.name.trim(), phone: form.phone, governorate: form.governorate.trim(), city: form.city.trim(), street: form.street.trim(),
        specialMark: form.specialMark, notes: form.notes,
        payment: choice.startsWith('paymob') ? 'paymob' : (choice as 'cod' | 'transfer-wallet'),
        usePoints: usePoints && pointsAvailable > 0,
        useWallet: useWallet && walletUsable > 0,
        promoCode: promo?.code,
      });
      loadOrders();
      setPlaced(order);

      // A code, points or the wallet may cover it all: then there is no payment page to open.
      if (choice.startsWith('paymob') && (order.amount_due ?? order.total_amount) > 0) {
        const channel = choice.split(':')[1] as OnlineChannel;
        const link = await payOrder(order.order_code, channel);
        if (channel !== 'wallet' && link.client_secret && link.public_key) setPixel({ clientSecret: link.client_secret, publicKey: link.public_key, checkoutUrl: link.checkout_url });
        else if (link.checkout_url) setPixel({ clientSecret: link.client_secret ?? '', publicKey: link.public_key ?? '', checkoutUrl: link.checkout_url, mode: 'frame' });
        else setError(isAr ? 'الطلب اتسجّل لكن صفحة الدفع مافتحتش. افتح الطلب وجرّب تاني.' : 'The order was placed but the payment page could not be opened. Open the order to try again.');
      }
    } catch (err) {
      setError(promoErrorText(err, isAr) ?? (err instanceof ApiError && err.message && err.status !== 0 && err.status < 500 ? err.message : isAr ? 'مقدرناش نبعت الطلب، جرّب تاني.' : 'Could not send the order, please try again.'));
      if (!(err instanceof ApiError) || err.status >= 500) reportClientError('Physical card order failed', err);
    } finally {
      setBusy(false);
    }
  };

  // The order opens inside this page (never in the products' list).
  const toOrder = () => { if (placed) { setOpenOrder(placed.order_code); setPlaced(null); setPixel(null); } };

  if (placed) {
    return (
      <section className="rounded-2xl p-4 border bg-white border-slate-200/90 space-y-3 text-slate-900">
        {header}
        <div className="text-center space-y-1">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <h2 className="text-base font-black">{isAr ? 'طلب الكروت اتسجّل' : 'Your card order is placed'}</h2>
          <p dir="ltr" className="font-mono text-sm font-bold text-[#941946]">{placed.order_code}</p>
          <p className="text-sm font-bold">{isAr ? 'الإجمالي:' : 'Total:'} {money(placed.total_amount)}</p>
          {(placed.promo_discount ?? 0) > 0 && <p data-testid="placed-promo" className="text-[11px] font-bold text-orange-800">{isAr ? `🏷️ كود الخصم ${placed.promo_code}: -${money(placed.promo_discount ?? 0)}` : `🏷️ Promo code ${placed.promo_code}: -${money(placed.promo_discount ?? 0)}`}</p>}
          {((placed.points_amount ?? 0) > 0 || (placed.wallet_amount ?? 0) > 0) && (
            <div data-testid="placed-breakdown" className="text-[11px] text-start rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-0.5">
              {(placed.points_amount ?? 0) > 0 && <p className="flex justify-between text-amber-800 font-bold"><span>{isAr ? `⭐ خصم نقاط الولاء (${placed.points_used ?? 0} نقطة)` : `⭐ Loyalty points (${placed.points_used ?? 0} points)`}</span><span>-{money(placed.points_amount ?? 0)}</span></p>}
              {(placed.wallet_amount ?? 0) > 0 && <p className="flex justify-between text-violet-800 font-bold"><span>{isAr ? '👛 اتدفع من محفظتك' : '👛 Paid from your wallet'}</span><span>-{money(placed.wallet_amount ?? 0)}</span></p>}
              <p className="flex justify-between font-black border-t border-slate-200 pt-1"><span>{isAr ? 'المتبقي تدفعه فلوس' : 'Left to pay in cash'}</span><span>{money(placed.amount_due ?? placed.total_amount)}</span></p>
            </div>
          )}
        </div>

        {pixel && (
          <div className="rounded-2xl border border-slate-200 p-3 space-y-2">
            {pixel.mode === 'frame' && pixel.checkoutUrl ? (
              <PaymobFrame url={pixel.checkoutUrl} check={async () => (await fetchOrder(placed.order_code))?.payment_status.value === 'accepted'} onComplete={toOrder} />
            ) : (
              <PaymobPixel publicKey={pixel.publicKey} clientSecret={pixel.clientSecret} fallbackUrl={pixel.checkoutUrl} onComplete={toOrder} />
            )}
          </div>
        )}

        {choice === 'transfer-wallet' && (
          <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs space-y-2">
            <p className="font-bold">{isAr ? `حوّل ${money(placed.amount_due ?? placed.total_amount)} على المحفظة:` : `Transfer ${money(placed.amount_due ?? placed.total_amount)} to the wallet:`}</p>
            <p dir="ltr" className="font-mono text-base font-black">{walletNumber}</p>
            <p>{isAr ? 'وبعدها ارفع صورة إيصال التحويل. فريقنا بيأكد الدفع وبعدين بنجهز الكروت.' : 'Then upload the transfer receipt. Our team confirms the payment and prepares your cards.'}</p>
            {receiptSent ? (
              <p className="font-black text-emerald-700">{isAr ? 'الإيصال اترفع ✓' : 'Receipt uploaded ✓'}</p>
            ) : (
              <input type="file" accept="image/*" onChange={async (ev) => {
                const file = ev.target.files?.[0];
                if (!file) return;
                try { await uploadReceipt(placed.order_code, file); setReceiptSent(true); } catch (err) { reportClientError('Receipt upload failed', err); setError(isAr ? 'الإيصال ماترفعش.' : 'Could not upload the receipt.'); }
              }} />
            )}
          </div>
        )}

        {choice === 'cod' && <p className="text-xs font-bold text-slate-700 text-center">{isAr ? 'هتدفع وقت ما تستلم الكروت.' : 'You will pay when the cards arrive.'}</p>}
        {error && <p role="alert" className="text-[11px] font-bold rounded-xl px-3 py-2 border text-rose-600 bg-rose-50 border-rose-200">{error}</p>}
        <button type="button" onClick={toOrder} className="w-full py-3 rounded-2xl bg-[#941946] text-white text-sm font-bold cursor-pointer">{isAr ? 'عرض الطلب' : 'View the order'}</button>
      </section>
    );
  }

  const currency = isAr ? 'ج.م' : 'EGP';
  const ordersBox = cardOrders.length > 0 && (
    <div data-testid="card-orders" className="rounded-2xl p-4 border bg-white border-slate-200/90 space-y-2 text-slate-900 mt-3">
      <h3 className="text-xs font-black">{isAr ? 'طلبات الكروت' : 'Card orders'}</h3>
      {cardOrders.map((o) => (
        <button key={o.order_code} type="button" onClick={() => setOpenOrder(o.order_code)} className="w-full flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs text-start cursor-pointer hover:border-[#941946]/40">
          <span dir="ltr" className="font-mono font-black">{o.order_code}</span>
          <span className="flex-1 min-w-0 truncate text-slate-500">{o.delivery_status.label} · {o.payment_status.label}</span>
          <span className="font-black text-[#941946]">{o.total_amount} {currency}</span>
        </button>
      ))}
    </div>
  );

  return (
    <>
    <form noValidate onSubmit={submit} className="rounded-2xl p-4 border bg-white border-slate-200/90 space-y-4 text-slate-900">
      {header}
      {myCards.length > 0 && (
        <div className="space-y-2" data-testid="my-cards">
          <h3 className="text-xs font-black">{isAr ? 'كروتي' : 'My cards'}</h3>
          {myCards.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs">
              <span className="flex-1 min-w-0 truncate font-bold">{c.is_me ? (isAr ? 'أنت' : 'You') : c.holder_name}</span>
              <span dir="ltr" className="tabular-nums">{c.number}</span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5">{c.kind === 'physical' ? (isAr ? 'فيزيكال' : 'Physical') : (isAr ? 'سوفت' : 'Soft')}</span>
              {c.status === 'requested' && <span className="rounded-md bg-amber-100 px-2 py-0.5 text-amber-800">{isAr ? 'مستني الموافقة' : 'Waiting for approval'}</span>}
            </div>
          ))}
        </div>
      )}
      <div className="space-y-1">
        <h2 className="text-base font-black">{isAr ? 'اطلب كارت فيزيكال' : 'Order a physical card'}</h2>
        <p className="text-xs text-slate-500">{isAr ? 'هيوصلك كارت حقيقي إنت وأفراد أسرتك، وتقدر تطلب أكتر من كارت لنفس الرقم.' : 'A real card is delivered to you and your family; you can order several copies of the same number.'}</p>
        <p className="text-sm font-bold text-[#941946]">{money(info.price)} {isAr ? 'للكارت' : 'per card'} · {isAr ? 'الشحن' : 'Shipping'} {money(info.shipping_price)}</p>
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-black">{isAr ? 'الكروت لمين؟' : 'Who are the cards for?'}</h3>
        {info.cards.map((c) => {
          const q = copies[c.membership_number] ?? 0;
          const set = (n: number) => setCopies((m) => ({ ...m, [c.membership_number]: Math.max(0, Math.min(info.max_per_card, n)) }));
          return (
            <div key={c.membership_number} className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold truncate">{c.name}{c.is_me && <span className="ms-1.5 text-[10px] px-1.5 py-0.5 rounded-full bg-[#941946] text-white">{isAr ? 'أنت' : 'You'}</span>}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button type="button" aria-label="-" onClick={() => set(q - 1)} className="w-8 h-8 rounded-lg border border-slate-300 bg-white flex items-center justify-center cursor-pointer"><Minus className="w-4 h-4" /></button>
                <span className="w-6 text-center text-sm font-black" aria-live="polite">{q}</span>
                <button type="button" aria-label="+" onClick={() => set(q + 1)} className="w-8 h-8 rounded-lg border border-slate-300 bg-white flex items-center justify-center cursor-pointer"><Plus className="w-4 h-4" /></button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-black">{isAr ? 'بيانات التوصيل' : 'Delivery details'}</h3>
        <input className={input(tried && bad.name)} placeholder={isAr ? 'الاسم' : 'Name'} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className={input(tried && bad.phone)} dir="ltr" inputMode="numeric" maxLength={11} placeholder="01xxxxxxxxx" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })} />
        <div className="grid grid-cols-2 gap-2">
          <input className={input(tried && bad.governorate)} placeholder={isAr ? 'المحافظة' : 'Governorate'} value={form.governorate} onChange={(e) => setForm({ ...form, governorate: e.target.value })} />
          <input className={input(tried && bad.city)} placeholder={isAr ? 'المدينة' : 'City'} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
        </div>
        <input className={input(tried && bad.street)} placeholder={isAr ? 'العنوان (الشارع، العمارة، الدور، الشقة)' : 'Address (street, building, floor, flat)'} value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} />
        <input className={input(false)} placeholder={isAr ? 'علامة مميزة (اختياري)' : 'Landmark (optional)'} value={form.specialMark} onChange={(e) => setForm({ ...form, specialMark: e.target.value })} />
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-black">{isAr ? 'طريقة الدفع' : 'How to pay'}</h3>
        {choices.length === 0 && <p role="alert" className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">{isAr ? 'مفيش طريقة دفع متاحة دلوقتي. كلّم خدمة العملاء.' : 'No way of paying is available right now. Contact customer service.'}</p>}
        {choices.map(({ id, icon: Icon, ar, en }) => (
          <button key={id} type="button" role="radio" aria-checked={choice === id} onClick={() => setChoice(id)}
            className={`w-full p-3 rounded-2xl border flex items-center gap-3 text-start cursor-pointer ${choice === id ? 'border-[#941946] bg-rose-50' : 'border-slate-200 bg-white'}`}>
            <span className="w-9 h-9 rounded-xl bg-[#941946] text-white flex items-center justify-center shrink-0"><Icon className="w-5 h-5" /></span>
            <span className="text-xs font-bold">{isAr ? ar : en}</span>
          </button>
        ))}
      </div>

      {info.promo_enabled && count > 0 && (
        <PromoCodeField context="physical_cards" token={token} value={promo} onChange={setPromo}
          purchase={{ cards: count, use_points: usePoints && pointsAvailable > 0, use_wallet: useWallet && walletUsable > 0 }} />
      )}

      {pointsBlocked && held > 0 && <p data-testid="points-blocked" className="rounded-xl border border-red-200 bg-red-50 px-2.5 py-2 text-[11px] font-bold text-red-700">{isAr ? '⭐ كارتك منتهي، فمش هتقدر تستخدم نقاط الولاء. جدّد الكارت الأول.' : '⭐ Your card has expired, so loyalty points cannot be used. Renew the card first.'}</p>}
      {pointsAvailable > 0 && (
        <label data-testid="points-toggle" className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] font-bold text-amber-900">
          <span>{isAr ? `⭐ استخدم نقاط الولاء (${pointsAvailable * rate} نقطة = ${pointsAvailable} ج.م خصم)` : `⭐ Use my loyalty points (${pointsAvailable * rate} points = ${pointsAvailable} EGP off)`}</span>
          <input type="checkbox" checked={usePoints} onChange={(e) => setUsePoints(e.target.checked)} className="h-4 w-4 accent-amber-600" />
        </label>
      )}
      {pointsAvailable <= 0 && !(pointsBlocked && held > 0) && (
        <p data-testid="points-hint" className="rounded-xl border border-amber-200 bg-amber-50/60 px-2.5 py-2 text-[11px] font-bold text-amber-900">
          {rate <= 0
            ? (isAr ? '⭐ الدفع بنقاط الولاء: بنحمّل رصيدك…' : '⭐ Paying with loyalty points: loading your balance…')
            : held < rate
              ? (isAr ? `⭐ الدفع بنقاط الولاء: رصيدك ${held} نقطة (الجنيه = ${rate} نقطة). اكسب نقاط من اللعبة وارجع.` : `⭐ Paying with loyalty points: you have ${held} points (1 EGP = ${rate} points). Earn more in the game.`)
              : (isAr ? `⭐ الدفع بنقاط الولاء: رصيدك ${held} نقطة (≈ ${Math.floor(held / rate)} ج.م). اختار كارت واحد على الأقل وهتظهر لك خيار الخصم.` : `⭐ Paying with loyalty points: you have ${held} points (≈ ${Math.floor(held / rate)} EGP). Pick at least one card to use them.`)}
        </p>
      )}
      {walletUsable > 0 && (
        <label data-testid="wallet-toggle" className="flex items-center justify-between gap-2 rounded-xl border border-violet-300 bg-violet-50 px-2.5 py-2 text-[11px] font-bold text-violet-900">
          <span>{isAr ? `👛 ادفع من محفظتي (${walletUsable} ج.م من رصيد ${walletBalance} ج.م)` : `👛 Pay from my wallet (${walletUsable} EGP of ${walletBalance} EGP)`}</span>
          <input type="checkbox" checked={useWallet} onChange={(e) => setUseWallet(e.target.checked)} className="h-4 w-4 accent-violet-600" />
        </label>
      )}
      {(pointsAvailable > 0 || walletUsable > 0) && <p className="text-[10px] text-slate-500">{isAr ? 'النقاط والمحفظة بتخصم من تمن الكروت بس، مش من الشحن.' : 'Points and the wallet pay for the cards only, never the shipping.'}</p>}

      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
        <p className="flex justify-between"><span>{isAr ? `${count} كارت × ${money(info.price)}` : `${count} card(s) × ${money(info.price)}`}</span><span className="font-bold">{money(count * info.price)}</span></p>
        <p className="flex justify-between"><span>{isAr ? 'الشحن' : 'Shipping'}</span><span className="font-bold">{money(info.shipping_price)}</span></p>
        {fee > 0 && <p className="flex justify-between"><span>{isAr ? 'رسوم الدفع عند الاستلام' : 'Cash on delivery fee'}</span><span className="font-bold">{money(fee)}</span></p>}
        {off.total > 0 && <p data-testid="promo-line" className="flex justify-between text-orange-800 font-bold"><span>{isAr ? `🏷️ كود الخصم (${promo?.code})` : `🏷️ Promo code (${promo?.code})`}</span><span>-{money(off.total)}</span></p>}
        {pointsEgp > 0 && (
          <p data-testid="points-line" className="flex justify-between text-amber-800 font-bold">
            <DiscountTag className="underline decoration-dotted" info={() => paymentDiscountInfo('points', [
              { label: isAr ? 'النقاط المستخدمة' : 'Points used', value: `${pointsEgp * rate}` },
              ...(rate > 0 ? [{ label: isAr ? 'سعر النقطة' : 'Rate', value: isAr ? `كل ${rate} نقطة = 1 ج.م` : `${rate} points = 1 EGP` }] : []),
              { label: isAr ? 'الخصم' : 'Discount', value: money(pointsEgp) },
            ], isAr)}>{isAr ? `⭐ خصم نقاط الولاء (${pointsEgp * rate} نقطة):` : `⭐ Loyalty points discount (${pointsEgp * rate} points):`} ⓘ</DiscountTag>
            <span>-{money(pointsEgp)}</span>
          </p>
        )}
        {walletEgp > 0 && (
          <p data-testid="wallet-line" className="flex justify-between text-violet-800 font-bold">
            <DiscountTag className="underline decoration-dotted" info={() => paymentDiscountInfo('wallet', [
              { label: isAr ? 'رصيد المحفظة' : 'Wallet balance', value: money(walletBalance) },
              { label: isAr ? 'اتدفع منها' : 'Paid from it', value: money(walletEgp) },
            ], isAr)}>{isAr ? '👛 مدفوع من محفظتك:' : '👛 Paid from your wallet:'} ⓘ</DiscountTag>
            <span>-{money(walletEgp)}</span>
          </p>
        )}
        <p className="flex justify-between text-sm font-black border-t border-slate-200 pt-1"><span>{isAr ? 'المطلوب دفعه' : 'To pay'}</span><span>{money(preview)}</span></p>
      </div>

      {error && <p role="alert" className="text-[11px] font-bold rounded-xl px-3 py-2 border text-rose-600 bg-rose-50 border-rose-200">{error}</p>}

      <button type="submit" disabled={busy || choices.length === 0} className="w-full py-3 bg-[#941946] hover:bg-[#7b1439] disabled:opacity-60 text-white rounded-2xl text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer">
        {busy && <Loader2 className="w-4 h-4 animate-spin" />}
        <span>{isAr ? 'تأكيد الطلب والدفع' : 'Confirm the order and pay'}</span>
      </button>
    </form>
    {ordersBox}
    </>
  );
};
