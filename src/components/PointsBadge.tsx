import React from 'react';
import { useIsAr } from '../context/LanguageContext';
import type { Product } from '../types';
import { formatNumber } from '../utils/formatNumber';

/** Says whether loyalty points can pay part of this product, and the most points it may take in one order. */
export const PointsBadge: React.FC<{ product: Pick<Product, 'pointsPayable' | 'pointsMax'>; compact?: boolean; iconOnly?: boolean }> = ({ product, compact, iconOnly }) => {
  const isAr = useIsAr();
  const size = compact ? 'text-[9px] px-1.5 py-0.5' : 'text-[11px] px-2 py-1';

  // Icon only (drawn on the product's picture): a star when points are accepted, nothing otherwise; the words stay as its label.
  if (iconOnly) {
    if (!product.pointsPayable) return null;
    const label = isAr ? 'بيقبل نقاط الولاء' : 'Accepts loyalty points';
    return <span data-testid="points-badge-yes" role="img" aria-label={label} title={label} className="w-6 h-6 rounded-full bg-amber-400 text-white shadow-sm flex items-center justify-center text-[13px] leading-none">⭐</span>;
  }

  if (!product.pointsPayable) {
    return <span data-testid="points-badge-no" className={`inline-block rounded-lg bg-slate-100 text-slate-500 font-bold ${size}`}>{isAr ? 'مبيقبلش نقاط الولاء' : 'No loyalty points'}</span>;
  }

  const max = product.pointsMax;
  const text = max != null && max > 0
    ? isAr ? `⭐ بيقبل نقاط الولاء — لحد ${formatNumber(max, true)} نقطة` : `⭐ Accepts loyalty points — up to ${max} points`
    : isAr ? '⭐ بيقبل نقاط الولاء' : '⭐ Accepts loyalty points';
  return <span data-testid="points-badge-yes" className={`inline-block rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold ${size}`}>{text}</span>;
};
