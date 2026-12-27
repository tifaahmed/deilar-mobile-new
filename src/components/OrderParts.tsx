import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import type { OrderPart } from '../api/orders';
import { promoLabel } from '../utils/promoLabel';

/** What each status says, in both languages. The API's own labels are English only, so the app names them by value. */
const WORDS = {
  approval: {
    pending: { ar: 'بانتظار موافقة المتجر', en: 'Awaiting the store' },
    success: { ar: 'تمت الموافقة', en: 'Approved' },
    failed: { ar: 'مرفوض', en: 'Rejected' },
  },
  delivery: {
    pending: { ar: 'وصل المتجر', en: 'Received' },
    processing: { ar: 'بيتجهّز', en: 'Being prepared' },
    'on-delivery': { ar: 'مع المندوب', en: 'Out for delivery' },
    completed: { ar: 'اتسلّم', en: 'Delivered' },
  },
  payment: {
    pending: { ar: 'مستني التأكيد', en: 'Awaiting confirmation' },
    accepted: { ar: 'مدفوع', en: 'Paid' },
    rejected: { ar: 'مش مقبول', en: 'Not accepted' },
    canceled: { ar: 'ملغي', en: 'Cancelled' },
    refunded: { ar: 'مسترجع', en: 'Refunded' },
  },
} as const;

type Kind = keyof typeof WORDS;

const tone = (kind: Kind, value: string) => {
  const good = (kind === 'approval' && value === 'success') || (kind === 'delivery' && value === 'completed') || (kind === 'payment' && value === 'accepted');
  const bad = (kind === 'approval' && value === 'failed') || (kind === 'payment' && ['rejected', 'canceled'].includes(value));
  if (good) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (bad) return 'bg-rose-50 text-rose-700 border-rose-200';
  if (value === 'refunded') return 'bg-sky-50 text-sky-700 border-sky-200';
  if (value === 'processing' || value === 'on-delivery') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  return 'bg-amber-50 text-amber-800 border-amber-200';
};

/** The order store by store: each part's own approval, delivery and payment status, tracking, and its small items. */
export const PartsSection: React.FC<{ parts: OrderPart[]; currency: string }> = ({ parts, currency }) => {
  const { isAr } = useLanguage();
  const word = (kind: Kind, value: string, fallback: string) => {
    const w = (WORDS[kind] as Record<string, { ar: string; en: string }>)[value];
    return w ? (isAr ? w.ar : w.en) : fallback;
  };
  const heading = { approval: isAr ? 'الموافقة' : 'Approval', delivery: isAr ? 'التوصيل' : 'Delivery', payment: isAr ? 'الدفع' : 'Payment' };

  return (
    <div data-testid="order-parts" className="pt-2.5 border-t border-slate-100 space-y-1.5 text-xs">
      <p className="font-black text-slate-900">{isAr ? 'حالة طلبك عند كل متجر' : 'Your order, store by store'}</p>
      <p className="text-[11px] text-slate-500 leading-relaxed">{isAr ? 'كل متجر بيجهّز ويوصّل جزءه، وحالة الطلب العامة بتتحدد من حالة كل الأجزاء.' : 'Each store prepares and delivers its own part; the overall status follows all the parts.'}</p>
      {parts.map((p) => (
        <div key={p.store_id} data-testid="order-part" className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold text-slate-800 truncate">{p.store_name || (isAr ? 'متجر' : 'Store')}</p>
            <p className="text-[11px] text-slate-500 shrink-0">
              {isAr ? `${p.items_count} قطعة` : `${p.items_count} item(s)`} · <span className="font-mono">{p.subtotal} {currency}</span>
              {p.delivery_price !== null && <> · {isAr ? 'الشحن' : 'Shipping'} {p.delivery_price > 0 ? `${p.delivery_price} ${currency}` : isAr ? 'مجاناً' : 'Free'}</>}
            </p>
          </div>
          {(p.promo_discount ?? 0) > 0 && (
            <p data-testid="part-promo" className="text-[11px] font-bold text-orange-800">{promoLabel(p.promo_store?.name, p.promo_code, isAr)} -{p.promo_discount} {currency}</p>
          )}
          <div className="flex flex-wrap gap-1">
            {(['approval', 'delivery', 'payment'] as const).map((kind) => {
              const s = kind === 'approval' ? p.order_status : kind === 'delivery' ? p.delivery_status : p.payment_status;
              return <span key={kind} className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${tone(kind, s.value)}`}>{heading[kind]}: {word(kind, s.value, s.label)}</span>;
            })}
          </div>
          {(p.courier || p.tracking_number) && (
            <p className="text-[11px] text-slate-500" dir="auto">
              {p.courier && <>{isAr ? 'شركة الشحن' : 'Courier'}: {p.courier}</>}{p.courier && p.tracking_number && ' · '}
              {p.tracking_number && <>{isAr ? 'رقم التتبع' : 'Tracking'}: <span className="font-mono">{p.tracking_number}</span></>}
            </p>
          )}
          <ul className="divide-y divide-slate-200/70">
            {p.items.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-2 py-1">
                <span className="min-w-0 text-slate-700 break-words">{i.quantity} × {i.name}</span>
                <span className="shrink-0 font-mono text-slate-600">{i.line_total} {currency}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
};
