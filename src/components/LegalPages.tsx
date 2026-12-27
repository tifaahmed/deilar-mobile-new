import React, { useState } from 'react';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useContact } from '../hooks/useCatalog';

export type LegalKind = 'privacy' | 'terms';

type Section = { h: string; p: string[] };

/** The privacy policy lives in ONE place, the website; the app never keeps its own copy of the text. */
export const privacyUrl = (isAr: boolean) => `https://deilar.com/${isAr ? 'ar' : 'en'}/privacy`;

const PRIVACY = {
  ar: { title: 'سياسة الخصوصية', intro: 'السياسة كاملة ومحدّثة على موقع ديلار.', open: 'افتح سياسة الخصوصية' },
  en: { title: 'Privacy Policy', intro: 'The full, current policy is on the Deilar website.', open: 'Open the Privacy Policy' },
};

const TERMS: Record<'ar' | 'en', { title: string; sections: Section[] }> = {
  ar: {
    title: 'شروط الاستخدام',
    sections: [
      { h: 'الخدمة', p: ['ديلار كارت خصومات لدى منشآت طبية ومتاجر شريكة، وتطبيق لعرضها وطلب المنتجات. الخصومات والعروض تحددها المنشآت الشريكة وقد تتغير.'] },
      { h: 'الحساب والكارت', p: [
        'الدخول برقم الهاتف وكود التحقق. أنت مسؤول عن صحة بياناتك وسرية الكود، والكارت شخصي ولا يُعار.',
        'التجربة المجانية مرة واحدة لكل رقم هاتف وللمالك فقط. الكارت المنتهي لا يعطي خصماً حتى يُجدَّد.',
      ] },
      { h: 'الأقارب', p: ['يضم الكارت أي عدد من أفراد الأسرة من الدرجة الأولى (زوج/زوجة، ابن/ابنة، أب، أم) بعد الاشتراك المدفوع، ويراجعهم فريقنا قبل التفعيل. إساءة استخدام الكارت قد تؤدي إلى إيقافه.'] },
      { h: 'الاشتراك والدفع', p: [
        'الاشتراك سنوي أو نصف سنوي بالسعر المعروض داخل التطبيق، ويُدفع إلكترونياً أو عبر خدمة العملاء. الاشتراك خدمة تُستهلك خارج التطبيق لدى المنشآت الشريكة.',
        'يتم التفعيل بعد تأكيد الدفع. سياسة الاسترداد والإلغاء متاحة عبر خدمة العملاء.',
      ] },
      { h: 'الطلبات', p: ['أسعار المنتجات وتوفرها كما تظهر وقت الطلب. نبلغك بأي تعذّر في التنفيذ ونرد المبلغ في هذه الحالة.'] },
      { h: 'لعبة الأسئلة والنقاط', p: ['النقاط للتسلية ولا قيمة نقدية لها، وتُحتسب من الخادم، وللشركة تعديل قواعدها أو تعديل رصيد ثبت فيه خطأ أو غش.'] },
      { h: 'حذف الحساب', p: ['يمكنك حذف حسابك من «حسابي ← حذف الحساب». حذف صاحب الكارت الأساسي يحذف الأقارب التابعين له، والحذف نهائي: التسجيل مجدداً بنفس الرقم ينشئ حساباً جديداً دون تجربة مجانية أخرى، وتبقى سجلات الطلبات والمدفوعات. لا يُسترد ما تبقى من مدة اشتراك بعد الحذف.'] },
      { h: 'المسؤولية والتغييرات', p: [
        'الخدمات الطبية يقدمها مقدموها المستقلون، ولا تتحمل ديلار مسؤولية جودتها. قد نعدّل هذه الشروط وسنعرض النسخة الأحدث داخل التطبيق.',
        'تخضع هذه الشروط لقوانين جمهورية مصر العربية.',
      ] },
    ],
  },
  en: {
    title: 'Terms of Use',
    sections: [
      { h: 'The service', p: ['Deilar is a discount card for partner medical facilities and stores, and an app to browse them and order products. Discounts and offers are set by the partners and may change.'] },
      { h: 'Account and card', p: [
        'You sign in with your phone number and a verification code. You are responsible for the accuracy of your details and for keeping your code private; the card is personal and must not be lent.',
        'The free trial is once per phone number and for the owner only. An expired card gives no discount until renewed.',
      ] },
      { h: 'Relatives', p: ['A card can hold any number of first-degree relatives (spouse, son/daughter, father, mother) once the subscription is paid; our team reviews them before activation. Misuse of the card may lead to its suspension.'] },
      { h: 'Subscription and payment', p: [
        'The subscription is yearly or half-yearly at the price shown in the app, paid online or through customer service. It is a service used outside the app, at partner facilities.',
        'The card is activated once payment is confirmed. Refund and cancellation terms are available from customer service.',
      ] },
      { h: 'Orders', p: ['Product prices and availability are as shown when you order. If we cannot fulfil an order we tell you and refund it.'] },
      { h: 'Quiz and points', p: ['Points are for fun and have no cash value; they are computed by the server, and the company may adjust rules or correct a balance affected by error or cheating.'] },
      { h: 'Deleting your account', p: ['You can delete your account under Account → Delete account. Deleting a primary card holder also deletes their relatives; deletion is permanent: signing up again with the same number creates a new account without another free trial, and order and payment records are kept. Remaining subscription time is not refunded after deletion.'] },
      { h: 'Liability and changes', p: [
        'Medical services are provided by independent providers and Deilar is not responsible for their quality. We may change these terms and will show the latest version in the app.',
        'These terms are governed by the laws of the Arab Republic of Egypt.',
      ] },
    ],
  },
};

/** A policy as a full-screen sheet, opened from the account list, the sign-in popup and the delete-account screen. */
export const LegalSheet: React.FC<{ kind: LegalKind; onClose: () => void }> = ({ kind, onClose }) => {
  const { isAr } = useLanguage();
  const contact = useContact();
  const lang = isAr ? 'ar' : 'en';
  const privacy = kind === 'privacy' ? PRIVACY[lang] : null;
  const doc = privacy ? { title: privacy.title, sections: [] as Section[] } : TERMS[lang];
  const openPolicy = () => {
    if (Capacitor.isNativePlatform()) void Browser.open({ url: privacyUrl(isAr) });
    else window.open(privacyUrl(isAr), '_blank', 'noopener');
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={doc.title} dir={isAr ? 'rtl' : 'ltr'} className="fixed inset-0 z-[1000] bg-white text-slate-900 flex flex-col animate-in fade-in duration-150">
      <header className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
        <h2 className="text-base font-black">{doc.title}</h2>
        <button onClick={onClose} aria-label={isAr ? 'إغلاق' : 'Close'} className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer">
          <X className="w-5 h-5" />
        </button>
      </header>
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 text-[13px] leading-6" style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
        {privacy && (
          <div className="space-y-3">
            <p className="text-slate-700">{privacy.intro}</p>
            <button type="button" data-testid="privacy-open" onClick={openPolicy} className="w-full rounded-2xl bg-[#931A47] py-3 text-sm font-black text-white cursor-pointer">{privacy.open}</button>
            <p className="text-xs text-slate-500" dir="ltr">{privacyUrl(isAr)}</p>
          </div>
        )}
        {doc.sections.map((s, i) => (
          <section key={s.h}>
            <h3 className="text-sm font-black text-[#941946] mb-1">{i + 1}. {s.h}</h3>
            {s.p.map((line) => <p key={line} className="text-slate-700 mb-1.5">{line}</p>)}
          </section>
        ))}
        {(contact.phone || contact.email) && (
          <p className="text-slate-500 text-xs pt-2 border-t border-slate-100">
            {isAr ? 'خدمة العملاء: ' : 'Customer service: '}
            {[contact.phone, contact.email].filter(Boolean).join(' • ')}
          </p>
        )}
      </div>
    </div>
  );
};

/** "By continuing you accept the Terms and the Privacy Policy" with both opening in place. */
export const LegalConsent: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { isAr } = useLanguage();
  const [open, setOpen] = useState<LegalKind | null>(null);
  const link = 'underline font-bold cursor-pointer';

  return (
    <>
      <p className={`text-[11px] leading-5 ${className}`}>
        {isAr ? 'بالمتابعة فأنت توافق على ' : 'By continuing you accept the '}
        <button type="button" onClick={() => setOpen('terms')} className={link}>{isAr ? 'شروط الاستخدام' : 'Terms of Use'}</button>
        {isAr ? ' و' : ' and the '}
        <button type="button" onClick={() => setOpen('privacy')} className={link}>{isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}</button>
        {isAr ? '.' : '.'}
      </p>
      {open && <LegalSheet kind={open} onClose={() => setOpen(null)} />}
    </>
  );
};
