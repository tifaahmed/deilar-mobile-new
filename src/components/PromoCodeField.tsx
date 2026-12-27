import React, { useEffect, useState } from 'react';
import { Loader2, Tag, X } from 'lucide-react';
import { useIsAr } from '../context/LanguageContext';
import { checkPromo, type PromoCheck, type PromoContext, type PromoPurchase } from '../api/promo';
import { promoMessage } from '../utils/promoMessages';
import { formatNumber } from '../utils/formatNumber';
import { reportClientError } from '../utils/reportError';

/** The code the buyer applied and what the backend last said about it. `code` is sent with the purchase even when `check` refuses it. */
export interface AppliedPromo {
  code: string;
  check: PromoCheck | null;
}

/** Pounds the applied code takes off (0 while unchecked or refused), split as the backend split them. */
export const promoOff = (p: AppliedPromo | null) =>
  p?.check?.ok ? { total: p.check.discount, goods: p.check.goods_discount, shipping: p.check.shipping_discount } : { total: 0, goods: 0, shipping: 0 };

interface Props {
  context: PromoContext;
  purchase: PromoPurchase;
  token?: string | null;
  value: AppliedPromo | null;
  onChange: (next: AppliedPromo | null) => void;
}

/**
 * «Have a promo code?» — the one field every pay screen uses. The app never works a discount out: it asks the backend,
 * and asks again whenever what is being bought changes. An applied code that stops fitting stays attached with its reason,
 * so the buyer removes it on purpose rather than paying full price without noticing.
 */
export const PromoCodeField: React.FC<Props> = ({ context, purchase, token, value, onChange }) => {
  const isAr = useIsAr();
  const [typed, setTyped] = useState(value?.code ?? '');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const code = value?.code ?? null;
  const key = JSON.stringify(purchase);

  useEffect(() => {
    if (!code) { setBusy(false); return; }
    let live = true;
    setBusy(true);
    setFailed(false);
    const timer = setTimeout(() => {
      checkPromo(context, code, purchase, token).then(
        (check) => { if (live) { setBusy(false); onChange({ code, check }); } },
        (e) => { reportClientError('Promo code check failed', e, { context }); if (live) { setBusy(false); setFailed(true); } },
      );
    }, 300);
    return () => { live = false; clearTimeout(timer); };
    // `purchase` is compared by its contents (`key`); `onChange` is a state setter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [context, code, key, token]);

  const apply = () => {
    const next = typed.replace(/\s+/g, '').toUpperCase();
    if (!next) return;
    setFailed(false);
    onChange({ code: next, check: null });
  };
  const remove = () => { setTyped(''); setFailed(false); onChange(null); };
  const check = value?.check;

  return (
    <div data-testid="promo-field" className="rounded-xl border border-orange-300 bg-orange-50 px-2.5 py-2 space-y-1.5 text-[11px] font-bold text-orange-900">
      <p className="flex items-center gap-1.5"><Tag className="w-3.5 h-3.5" />{isAr ? 'عندك كود خصم؟' : 'Have a promo code?'}</p>
      {value ? (
        <div className="flex items-center gap-2">
          <span dir="ltr" className="font-mono text-xs font-black">{value.code}</span>
          <span className="flex-1 min-w-0">
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {!busy && check?.ok && <span data-testid="promo-saved" className="text-emerald-700">{isAr ? `خصم ${formatNumber(check.discount, true)} ج.م ✓` : `${check.discount} EGP off ✓`}</span>}
          </span>
          <button type="button" onClick={remove} data-testid="promo-remove" className="inline-flex items-center gap-1 rounded-lg border border-orange-300 bg-white px-2 py-1 cursor-pointer"><X className="w-3 h-3" />{isAr ? 'شيل الكود' : 'Remove'}</button>
        </div>
      ) : (
        <div className="flex gap-1.5">
          <input
            dir="ltr" autoCapitalize="off" autoComplete="off" maxLength={40} value={typed}
            onChange={(e) => setTyped(e.target.value)}
            // Enter applies the code; it must not send the form around the field.
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } }}
            placeholder={isAr ? 'اكتب الكود' : 'Type the code'} data-testid="promo-input"
            className="flex-1 min-w-0 rounded-lg border border-orange-300 bg-white px-2.5 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-[#941946]"
          />
          <button type="button" onClick={apply} disabled={!typed.trim()} data-testid="promo-apply" className="rounded-lg bg-[#941946] px-3.5 text-white disabled:opacity-50 cursor-pointer">{isAr ? 'طبّق' : 'Apply'}</button>
        </div>
      )}
      {value && !busy && check?.coupon_store && (
        <p data-testid="promo-store">{isAr ? `الكوبون ده بتاع «${check.coupon_store.name}»، وبيخصم من منتجاته بس.` : `This is ${check.coupon_store.name}'s coupon. It only takes money off their products.`}</p>
      )}
      {value && !busy && check && !check.ok && <p role="alert" data-testid="promo-error" className="text-rose-600">{promoMessage(check.reason, isAr, check)}</p>}
      {value && failed && <p role="alert" className="text-rose-600">{isAr ? 'مقدرناش نتأكد من الكود. اتأكد من النت.' : 'Could not check the code. Check your connection.'}</p>}
    </div>
  );
};
