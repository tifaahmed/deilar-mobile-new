/** How a used code is named: a store's own coupon says whose it is, the administration's codes stay «promo code». */
export function promoLabel(store: string | null | undefined, code: string | null | undefined, isAr: boolean): string {
  const tail = code ? ` (${code})` : '';
  if (store) return isAr ? `كوبون المتجر: ${store}${tail}` : `${store} store coupon${tail}`;
  return isAr ? `خصم كود الخصم${tail}` : `Promo code discount${tail}`;
}
