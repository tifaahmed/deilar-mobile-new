import React from 'react';
import { CreditCard, Phone, Facebook, LogOut, Mail, MessageCircle, Moon, Palette, Sun, UserRound } from 'lucide-react';
import { useContact } from '../hooks/useCatalog';
import { useLanguage } from '../context/LanguageContext';
import { ErrorState, Skeleton } from './ui/Feedback';
import { TrialCardForm } from './TrialCardForm';
import { useLoyalty } from '../utils/quizStore';
import { LegalSheet, type LegalKind } from './LegalPages';
import { DeleteAccountModal } from './DeleteAccountModal';

interface AccountGateProps {
  /** What the profile cannot show yet. */
  state: 'guest' | 'no-card' | 'loading' | 'error';
  signedIn: boolean;
  onSignIn: () => void;
  onEnterCard: () => void;
  onLogout: () => void;
  onDeleted?: () => void;
  onRetry: () => void;
  /** The signed-in member's token; with it, a member who holds no card is offered the free trial. */
  token?: string;
  defaultName?: string;
  /** The trial card was created: show it. */
  onTrialCreated?: (number: string, name: string) => void;
  theme?: 'light' | 'dark';
  onThemeChange?: (theme: 'light' | 'dark') => void;
}

/** Customer-service details, shown while there is no card to show. Numbers come from the admin settings. */
const ContactUs: React.FC = () => {
  const { isAr } = useLanguage();
  const contact = useContact();
  const rows = [
    contact.whatsapp && { href: `https://wa.me/${contact.whatsapp}`, icon: MessageCircle, label: isAr ? 'واتساب' : 'WhatsApp', value: `+${contact.whatsapp}`, tone: 'bg-[#25D366] text-white', ltr: true },
    contact.email && { href: `mailto:${contact.email}`, icon: Mail, label: isAr ? 'البريد الإلكتروني' : 'Email', value: contact.email, tone: 'bg-slate-100 text-slate-800', ltr: true },
    contact.facebook && { href: contact.facebook, icon: Facebook, label: 'Facebook', value: isAr ? 'صفحتنا' : 'Our page', tone: 'bg-slate-100 text-slate-800', ltr: false },
  ].filter(Boolean) as { href: string; icon: React.ElementType; label: string; value: string; tone: string; ltr: boolean }[];

  if (rows.length === 0) return null;

  return (
    <div className={`bg-white rounded-3xl p-4 border border-slate-200/90 shadow-2xs space-y-2.5 mt-3 ${isAr ? 'text-right' : 'text-left'}`}>
      <h3 className="text-sm font-black text-slate-900">{isAr ? 'كلّمنا' : 'Contact us'}</h3>
      <div className="grid gap-2">
        {rows.map((r) => (
          <a key={r.label} href={r.href} target={r.href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" className={`${r.tone} rounded-2xl px-4 py-3 flex items-center gap-3 active:scale-[0.99] transition-transform`}>
            <r.icon className="w-5 h-5 shrink-0" />
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-bold leading-tight">{r.label}</span>
              <span dir={r.ltr ? 'ltr' : undefined} className={`block text-xs opacity-80 truncate ${r.ltr && isAr ? 'text-right' : ''}`}>{r.value}</span>
            </span>
          </a>
        ))}
      </div>
    </div>
  );
};

/** Language and light/dark: open to everyone, no sign-in needed. */
const AppearanceQuick: React.FC<{ theme: 'light' | 'dark'; onThemeChange: (t: 'light' | 'dark') => void }> = ({ theme, onThemeChange }) => {
  const { isAr, setLanguage } = useLanguage();
  const pill = (on: boolean) => `flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border-2 transition-colors ${on ? 'border-[#941946] bg-rose-50 text-[#941946]' : 'border-slate-200 bg-white text-slate-600'}`;
  return (
    <div className={`bg-white rounded-3xl p-4 border border-slate-200/90 shadow-2xs space-y-3 mt-3 ${isAr ? 'text-right' : 'text-left'}`}>
      <h3 className="text-sm font-black text-slate-900 flex items-center gap-2"><Palette className="w-4 h-4 text-[#941946]" />{isAr ? 'المظهر' : 'Appearance'}</h3>
      <div className="flex gap-2">
        <button onClick={() => onThemeChange('light')} className={pill(theme === 'light')}><Sun className="w-4 h-4" />{isAr ? 'فاتح' : 'Light'}</button>
        <button onClick={() => onThemeChange('dark')} className={pill(theme === 'dark')}><Moon className="w-4 h-4" />{isAr ? 'داكن' : 'Dark'}</button>
      </div>
      <div className="flex gap-2">
        <button onClick={() => setLanguage('ar')} className={pill(isAr)}>العربية</button>
        <button onClick={() => setLanguage('en')} className={pill(!isAr)}>English</button>
      </div>
    </div>
  );
};

/** Said to a player who earned points in the quiz but has no card yet: why to fill in the data below. For a visitor the box is a button that opens the phone sign-in. */
const QuizPointsNotice: React.FC<{ onSignIn?: () => void }> = ({ onSignIn }) => {
  const { isAr } = useLanguage();
  const { total, answers } = useLoyalty();

  if (answers === 0 && total === 0) return null;

  const Box = onSignIn ? 'button' : 'div';

  return (
    <Box {...(onSignIn ? { type: 'button' as const, onClick: onSignIn } : {})} data-testid="quiz-points-notice" className={`mb-3 block w-full rounded-3xl border-2 border-amber-300 bg-amber-50 p-4 text-right ${onSignIn ? 'cursor-pointer active:scale-[0.98] transition-transform' : ''}`} dir={isAr ? 'rtl' : 'ltr'}>
      <p className="text-sm font-black text-amber-900">
        🎁 {isAr ? 'عندك ' : 'You have '}
        <span dir="ltr">{total}</span>
        {isAr ? ' نقطة ولاء من اللعبة!' : ' loyalty points from the game!'}
      </p>
      <p className="mt-1 text-xs font-semibold leading-relaxed text-amber-800">
        {isAr
          ? 'سجّل بياناتك واعمل كارت العضوية التجريبي المجاني عشان نحتفظ بنقاطك في حسابك، وتقدر تستفيد بيها بعدين.'
          : 'Fill in your details and get your free trial card so your points are saved to your account and you can use them later.'}
      </p>
    </Box>
  );
};

/** The Profile tab before there is a card to show: both ways in, or what is still missing. */
export const AccountGate: React.FC<AccountGateProps> = ({ state, signedIn, onSignIn, onEnterCard, onLogout, onDeleted, onRetry, token, defaultName, onTrialCreated, theme = 'light', onThemeChange }) => {
  const { isAr } = useLanguage();
  const [legal, setLegal] = React.useState<LegalKind | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  if (state === 'loading') {
    return (
      <div className="space-y-3 pt-2" aria-hidden>
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="space-y-3 pt-2">
        <ErrorState onRetry={onRetry} />
        <button onClick={onLogout} className="w-full text-xs font-bold text-[#941946] cursor-pointer">
          {isAr ? 'استخدم رقم تاني' : 'Use a different number'}
        </button>
      </div>
    );
  }

  const noCard = state === 'no-card';

  // Signed in with no card: the free trial card is the first thing offered, the number lookup stays below it.
  if (noCard && token && onTrialCreated) {
    return (
      <div className="space-y-2">
        <QuizPointsNotice onSignIn={signedIn ? undefined : onSignIn} />
        <TrialCardForm token={token} defaultName={defaultName} onCreated={onTrialCreated} />
        <button onClick={onEnterCard} className="w-full py-2.5 text-xs font-bold text-slate-600 hover:text-[#941946] flex items-center justify-center gap-1.5 cursor-pointer">
          <CreditCard className="w-3.5 h-3.5" />
          <span>{isAr ? 'معايا كارت — شوفه برقم العضوية' : 'I already have a card — view it by number'}</span>
        </button>
        <ContactUs />
        {onThemeChange && <AppearanceQuick theme={theme} onThemeChange={onThemeChange} />}
      </div>
    );
  }

  return (
    <>
    <QuizPointsNotice onSignIn={signedIn ? undefined : onSignIn} />
    <div className={`bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs space-y-4 text-center mt-2 ${isAr ? 'text-right' : 'text-left'}`}>
      <div className="w-14 h-14 rounded-2xl bg-[#941946]/10 text-[#941946] flex items-center justify-center mx-auto">
        <UserRound className="w-7 h-7" />
      </div>

      <div className="text-center space-y-1">
        <h2 className="text-sm font-black text-slate-900">
          {noCard ? (isAr ? 'مفيش كارت مربوط برقمك' : 'No card is linked to your number') : isAr ? 'حسابي' : 'My account'}
        </h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          {noCard
            ? isAr ? 'لو معاك كارت، اكتب رقم العضوية عشان تشوف بياناته.' : 'If you have a card, enter its membership number to see it.'
            : isAr ? 'سجّل دخول برقم موبايلك وكارتك هيظهرلك لوحده، أو شوف كارتك برقم العضوية.' : 'Sign in with your phone and your card appears automatically, or view it with its membership number.'}
        </p>
      </div>

      <div className="space-y-2">
        {!signedIn && (
          <button onClick={onSignIn} className="w-full py-3 bg-[#941946] hover:bg-[#7b1439] text-white rounded-2xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
            <Phone className="w-4 h-4" />
            <span>{isAr ? 'الدخول برقم الموبايل' : 'Sign in with phone number'}</span>
          </button>
        )}

        <button onClick={onEnterCard} className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
          <CreditCard className="w-4 h-4 text-amber-400" />
          <span>{isAr ? 'شوف الكارت برقم العضوية' : 'View card with membership number'}</span>
        </button>

        {signedIn && (
          <button onClick={onLogout} className="w-full py-2.5 text-xs font-bold text-slate-600 hover:text-[#941946] flex items-center justify-center gap-1.5 cursor-pointer">
            <LogOut className="w-3.5 h-3.5" />
            <span>{isAr ? 'تسجيل الخروج' : 'Sign out'}</span>
          </button>
        )}

        <div className="flex items-center justify-center gap-4 pt-1 text-[11px] font-bold text-slate-500">
          <button onClick={() => setLegal('privacy')} className="underline cursor-pointer">{isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}</button>
          <button onClick={() => setLegal('terms')} className="underline cursor-pointer">{isAr ? 'شروط الاستخدام' : 'Terms of Use'}</button>
        </div>

        {signedIn && token && (
          <button onClick={() => setDeleting(true)} className="w-full py-2 text-[11px] font-bold text-rose-600 hover:underline cursor-pointer">
            {isAr ? 'حذف الحساب' : 'Delete account'}
          </button>
        )}
      </div>
    </div>
    <ContactUs />
    {onThemeChange && <AppearanceQuick theme={theme} onThemeChange={onThemeChange} />}
    {legal && <LegalSheet kind={legal} onClose={() => setLegal(null)} />}
    {deleting && token && <DeleteAccountModal token={token} hasRelatives={false} onClose={() => setDeleting(false)} onDeleted={() => { setDeleting(false); (onDeleted ?? onLogout)(); }} />}
    </>
  );
};