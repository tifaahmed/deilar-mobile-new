import { ApiError } from '../api/http';

/** Why a code was refused, in the app's words. `reason` is the backend's slug. */
export function promoMessage(reason: string | null | undefined, isAr: boolean, extra: { min_amount?: number; order_code?: string } = {}): string {
  const min = extra.min_amount ?? 0;
  const order = extra.order_code ?? '';
  const texts: Record<string, [string, string]> = {
    disabled: ['أكواد الخصم مش متاحة دلوقتي.', 'Promo codes are not available right now.'],
    not_found: ['الكود ده مش صح.', 'This code is not valid.'],
    inactive: ['الكود ده مش صح.', 'This code is not valid.'],
    not_started: ['الكود ده لسه مبدأش.', 'This code has not started yet.'],
    expired: ['الكود ده انتهى.', 'This code has expired.'],
    usage_limit: ['الكود ده خلص.', 'This code has been used up.'],
    user_limit: ['إنت استخدمت الكود ده قبل كده.', 'You have already used this code.'],
    pending_order: [`الكود محجوز في طلبك ${order} اللي لسه مدفعتوش. ادفعه أو الغيه الأول.`, `This code is held by your unpaid order ${order}. Pay it or cancel it first.`],
    wrong_context: ['الكود ده مش بيشتغل على العملية دي.', 'This code does not work on this purchase.'],
    wrong_channel: ['الكود ده مش بيشتغل في التطبيق.', 'This code does not work in the app.'],
    min_amount: [`الكود محتاج مشتريات بـ ${min} ج.م على الأقل.`, `This code needs a purchase of at least ${min} EGP.`],
    not_applicable: ['الكود ده مش بيشمل اللي إنت بتشتريه.', 'This code does not cover what you are buying.'],
    wrong_plan: ['الكود ده مش على الباقة دي.', 'This code does not work on this plan.'],
    wrong_kind: ['الكود ده مش على نوع عضويتك.', 'This code does not work on your type of membership.'],
    sign_in_required: ['سجّل دخول الأول عشان تستخدم الكود ده.', 'Sign in to use this code.'],
    members_only: ['الكود ده لأصحاب الكروت السارية بس.', 'This code is for current card holders only.'],
    not_allowed: ['الكود ده مش معمول لرقمك.', 'This code was not issued to your number.'],
    first_purchase: ['الكود ده لأول مرة تشتري بس.', 'This code is for the first purchase only.'],
    not_with_points: ['الكود ده مينفعش مع نقاط الولاء. شيل النقاط أو الكود.', 'This code cannot be used with loyalty points.'],
    not_with_wallet: ['الكود ده مينفعش مع المحفظة. شيل المحفظة أو الكود.', 'This code cannot be used with the wallet.'],
    not_with_referral: ['الكود ده مينفعش مع خصم الدعوة.', 'This code cannot be added to the referral discount.'],
    no_shipping: ['مفيش مصاريف شحن عشان الكود يشيلها.', 'There is no delivery charge for this code to remove.'],
  };
  const [ar, en] = texts[reason ?? ''] ?? ['مقدرناش نستخدم الكود ده.', 'This code could not be used.'];
  return isAr ? ar : en;
}

/** The words for a purchase the backend refused because of its code (`reason: promo_*`), else null. */
export function promoErrorText(err: unknown, isAr: boolean): string | null {
  if (!(err instanceof ApiError) || !err.reason?.startsWith('promo_')) return null;
  return promoMessage(err.reason.slice('promo_'.length), isAr, (err.body?.promo ?? {}) as { min_amount?: number; order_code?: string });
}
