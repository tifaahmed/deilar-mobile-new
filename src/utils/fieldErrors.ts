import { ApiError } from '../api/http';

const LABELS: Record<string, { ar: string; en: string }> = {
  name: { ar: 'الاسم', en: 'Name' },
  first_name: { ar: 'الاسم الأول', en: 'First name' },
  relationship: { ar: 'صلة القرابة', en: 'Relationship' },
  national_id: { ar: 'الرقم القومي', en: 'National ID' },
  phone: { ar: 'رقم الموبايل', en: 'Phone' },
  date_of_birth: { ar: 'تاريخ الميلاد', en: 'Date of birth' },
  id_front: { ar: 'وش البطاقة', en: 'ID front' },
  id_back: { ar: 'ضهر البطاقة', en: 'ID back' },
  photo: { ar: 'صورة الفرد', en: 'Member photo' },
};

export interface FieldErrors {
  /** field name → why it was refused (one short sentence) */
  fields: Record<string, string>;
  /** A sentence for the top of the form naming every field that has a problem. */
  summary: string;
}

/** Plain-language reason for a server message (the server's text is English / terse, so we explain it). */
function explain(field: string, raw: string, isAr: boolean): string {
  const m = raw.toLowerCase();
  const has = (...k: string[]) => k.some((x) => m.includes(x));
  if (has('taken', 'already', 'unique', 'مستخدم', 'موجود')) {
    if (field === 'national_id') return isAr ? 'الرقم القومي ده متسجل قبل كده على كارت تاني.' : 'This National ID is already registered on another card.';
    if (field === 'phone') return isAr ? 'رقم الموبايل ده متسجل قبل كده على حساب تاني.' : 'This phone number is already used by another account.';
    return isAr ? 'القيمة دي متسجلة قبل كده.' : 'This value is already in use.';
  }
  if (has('required', 'مطلوب')) return isAr ? 'الخانة دي مطلوبة، لازم تتملّي.' : 'This field is required.';
  if (has('digits', '14')) return isAr ? 'لازم يكون 14 رقم بالظبط.' : 'Must be exactly 14 digits.';
  if (has('image', 'mimes', 'jpg', 'png')) return isAr ? 'لازم تكون صورة صالحة (JPG أو PNG).' : 'Must be a valid image (JPG or PNG).';
  if (has('greater than', 'may not', 'max', 'kilobytes')) return isAr ? 'الحجم أو الطول أكبر من المسموح، قلّله وجرّب تاني.' : 'Too big or too long, reduce it and try again.';
  if (has('valid', 'invalid', 'format', 'regex')) return isAr ? 'الصيغة مش صحيحة، راجع اللي كتبته.' : 'The format is not valid, check what you typed.';
  if (has('date', 'before', 'after')) return isAr ? 'التاريخ مش مقبول، راجعه.' : 'The date is not accepted, check it.';
  return raw;
}

/** Turns a backend 422 into per-field reasons; null when the error carries none. */
export function fieldErrorsOf(err: unknown, isAr: boolean): FieldErrors | null {
  if (!(err instanceof ApiError) || err.status !== 422) return null;
  const errors = (err.body?.errors ?? {}) as Record<string, string[] | string>;
  const fields: Record<string, string> = {};
  for (const [key, val] of Object.entries(errors)) {
    const raw = Array.isArray(val) ? val[0] : val;
    if (raw) fields[key.split('.')[0]] = explain(key, String(raw), isAr);
  }
  const keys = Object.keys(fields);
  if (keys.length === 0) return null;
  const names = keys.map((k) => (LABELS[k] ? (isAr ? LABELS[k].ar : LABELS[k].en) : k)).join(isAr ? '، ' : ', ');
  return {
    fields,
    summary: isAr ? `في مشكلة في: ${names}. صلّحها (باللون الأحمر) وابعت تاني.` : `Please fix: ${names} (marked in red) and send again.`,
  };
}

export const RED_FIELD = 'border-red-500 bg-red-50 ring-1 ring-red-400 text-red-900';
