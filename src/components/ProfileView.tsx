import { appProgress } from '../utils/profileProgress';
import React, { useEffect, useRef, useState } from 'react';
import { 
  User, 
  CreditCard, 
  ShieldCheck, 
  ExternalLink, 
  MessageCircle, 
  Check, 
  ChevronRight, 
  ChevronDown,
  ChevronLeft,
  Users, 
  Clock,
  Sparkles,
  ArrowUpRight,
  Download,
  AlertCircle,
  RotateCw,
  CalendarX2,
  Share2,
  Copy,
  QrCode,
  CheckCircle2,
  Headphones,
  UserCheck,
  Palette,
  Sun,
  Moon,
  Plus,
  Save,
  MapPin,
  TriangleAlert,
  Mail,
  Phone,
  FileText,
  Send,
  Languages,
  Globe,
  Lock,
  LogOut,
  Trash2,
  PackageSearch,
  Wallet,
  Gift,
} from 'lucide-react';
import { Beneficiary } from '../types';
import { MembershipCardImage } from './MembershipCardImage';
import { downloadCardImageFile, fetchProfile, updateProfile } from '../api/auth';
import { fetchLocations } from '../api/endpoints';
import { ApiError, postContactMessage } from '../api/http';
import { getSession } from '../utils/session';
import { useApi } from '../hooks/useApi';
import { fetchFamily } from '../api/family';
import { AddChildForm } from './AddChildForm';
import { AddMemberForm } from './AddMemberForm';
import { WalletScreen } from './WalletScreen';
import { ReferralScreen } from './ReferralScreen';
import { PointsSharing } from './PointsSharing';
import { ReferralCodeEntry } from './ReferralCodeEntry';
import { CardStatusBanner } from './CardStatusBanner';
import { CardExpiry } from './CardExpiry';
import { SubscribePanel } from './SubscribePanel';
import { FamilyCircle } from './FamilyCircle';
import { RelativeFeePanel } from './RelativeFeePanel';
import { PhysicalCardOrder } from './PhysicalCardOrder';
import { fetchMembership, requestRelatives, type CardStatus } from '../api/membership';
import { AreaPicker } from './AreaPicker';
import { PayPage } from './PayPage';
import { AddressesTab } from './AddressesTab';
import { saveHomeAddress, uploadAvatar, fetchSavedAddress } from '../api/auth';
import { navigate, routeHref } from '../router';
import { onMembershipChanged } from '../utils/membershipEvents';
import { AvatarCropper } from './AvatarCropper';
import { ImageViewer } from './ImageViewer';
import { NationalIdChange } from './NationalIdChange';
import { reportClientError } from '../utils/reportError';
import { useContact } from '../hooks/useCatalog';
import { DobPicker } from './DobPicker';
import { downloadDeilarCardImage } from '../utils/downloadCard';
import { useLanguage } from '../context/LanguageContext';
import { LegalSheet, type LegalKind } from './LegalPages';
import { DeleteAccountModal } from './DeleteAccountModal';
import { SHARE_URL } from '../utils/shareResult';

export type ProfileSubSection = 'card' | 'list' | 'members' | 'support' | 'personal' | 'addresses' | 'theme' | 'pay' | 'physical' | 'wallet' | 'invite' | 'share';

export interface ProfileAccount {
  name: string;
  phone: string;
  number: string;
  validTo: string | null;
  signedIn: boolean;
}

interface ProfileViewProps {
  /** `card`: the «كارتي» tab (card, relatives, subscription). `account`: the «حسابي» tab (a list; each row opens its page). */
  mode: 'card' | 'account';
  account: ProfileAccount;
  onLogout: () => void;
  /** The account is deleted on the server: sign it out at once (no «add / switch account» popup). Defaults to `onLogout`. */
  onDeleted?: () => void;
  /** «إضافة حساب» / «تبديل حساب» beside the logout button. */
  onAddAccount?: () => void;
  onSwitchAccount?: () => void;
  beneficiaries: Beneficiary[];
  onOpenCard?: () => void;
  theme?: 'light' | 'dark';
  onThemeChange?: (theme: 'light' | 'dark') => void;
  onAddBeneficiary?: (newBen: Beneficiary) => void;
  /** Opens the phone + code sign-in. */
  onSignIn: () => void;
  /** Open sub-section, driven by the URL (null = the card). */
  section: Exclude<ProfileSubSection, 'card' | 'list'> | null;
  onSectionChange: (section: Exclude<ProfileSubSection, 'card' | 'list'> | null) => void;
  /** The card's state from the backend (trial / expired / active, price, contacts). */
  status?: CardStatus;
}

const FIELD_LABELS: Record<string, { ar: string; en: string }> = {
  name: { ar: 'الاسم', en: 'name' },
  gender: { ar: 'النوع', en: 'gender' },
  governorate_id: { ar: 'المحافظة', en: 'governorate' },
  city_id: { ar: 'المدينة', en: 'city' },
  national_id: { ar: 'الرقم القومي', en: 'national ID' },
  address: { ar: 'العنوان', en: 'address' },
  avatar: { ar: 'الصورة الشخصية', en: 'profile photo' },
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  mode,
  account,
  onLogout,
  onDeleted,
  onAddAccount,
  onSwitchAccount,
  beneficiaries,
  theme = 'light',
  onThemeChange,
  onAddBeneficiary,
  onSignIn,
  section,
  onSectionChange,
  status,
}) => {
  const { language, setLanguage, t, isAr, brandName } = useLanguage();
  const contact = useContact();

  // Active sub-section state (Default to 'card')
  const activeSection: ProfileSubSection = section ?? (mode === 'card' ? 'card' : 'list');
  const setActiveSection = (s: ProfileSubSection) => onSectionChange(s === 'card' || s === 'list' ? null : (s as Exclude<ProfileSubSection, 'card' | 'list'>));
  const isCardMode = mode === 'card';

  // Card sub-section states
  const [selectedBeneficiaryId, setSelectedBeneficiaryId] = useState<string>(beneficiaries[0]?.id || 'ben-1');
  const [isFlipped, setIsFlipped] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Personal Info form state
  const [personalInfo, setPersonalInfo] = useState({
    fullName: account.name,
    phone: account.phone,
    governorateId: '' as string,
    cityId: '' as string,
    nationalId: '',
    gender: '' as '' | 'male' | 'female',
    companyName: '',
    dob: '',
    address: '',
    building: '',
  });
  // The profile photo: picked here, framed in a circle (AvatarCropper), uploaded at once, then shown across the app.
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [viewAvatar, setViewAvatar] = useState(false);
  const [legal, setLegal] = useState<LegalKind | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ percent: number; missing: string[] } | null>(null);
  const [idChange, setIdChange] = useState<import('../api/auth').Profile['idChange']>(null);
  const [personalSaveSuccess, setPersonalSaveSuccess] = useState(false);
  const [personalBusy, setPersonalBusy] = useState(false);
  const [personalError, setPersonalError] = useState<string | null>(null);
  const [nameTried, setNameTried] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);

  // The member's saved details come from the backend once they are signed in (phone + code).
  const personalOpen = activeSection === 'personal' && account.signedIn;
  const token = getSession().token;
  const family = useApi(token ? `family:${token}` : null, () => fetchFamily(token!));
  const people = family.data?.members ?? [];
  // Only a male member adds children (by first name); anyone else asks customer service.
  const canAddChildren = family.data?.canAddChildren === true;
  const awaiting = people.filter((p) => p.approval_status !== 'approved');
  // The signed-in member's own card state: the trial / relatives rules and the open payment. Never cached.
  const membership = useApi(token ? `membership:${token}` : null, () => fetchMembership(token!));
  const reloadMembership = membership.reload;
  useEffect(() => onMembershipChanged(reloadMembership), [reloadMembership]);
  const relatives = membership.data?.relatives;
  const [relativesAsked, setRelativesAsked] = useState(false);
  const [relativesError, setRelativesError] = useState(false);
  const askRelatives = async () => {
    if (!token) return;
    setRelativesError(false);
    try {
      await requestRelatives(token);
      setRelativesAsked(true);
    } catch (err) {
      setRelativesError(true);
      reportClientError('Relatives request failed', err);
    }
  };
  const governorates = useApi(personalOpen ? `all-governorates:${language}` : null, (signal) => fetchLocations(signal));

  useEffect(() => {
    const t = getSession().token;
    if (!t) return;
    let alive = true;
    fetchProfile(t).then((p) => { if (alive) { setAvatarUrl(p.avatarUrl); setProgress(p.progress ? appProgress(p.progress) : null); } }, () => undefined);
    return () => { alive = false; };
  }, []);

  const saveAvatar = async (cropped: File) => {
    const t = getSession().token;
    if (!t) return;
    const url = await uploadAvatar(t, cropped);
    // The same address now serves the new picture: ask the browser for it afresh.
    setAvatarUrl(url ? `${url}${url.includes('?') ? '&' : '?'}v=${Date.now()}` : null);
    setCropFile(null);
    setAvatarError(null);
  };

  useEffect(() => {
    const token = getSession().token;
    if (!personalOpen || !token) return;
    let cancelled = false;

    fetchProfile(token).then(
      (p) => {
        if (cancelled) return;
        setPersonalInfo((cur) => ({
          fullName: p.name ?? cur.fullName,
          phone: p.phone ?? cur.phone,
          governorateId: p.governorateId ? String(p.governorateId) : '',
          cityId: p.cityId ? String(p.cityId) : '',
          nationalId: p.nationalId ?? '',
          gender: p.gender ?? '',
          companyName: p.companyName ?? '',
          dob: p.dob ?? '',
          address: cur.address,
          building: cur.building,
        }));
        setProgress(p.progress ? appProgress(p.progress) : null);
        setIdChange(p.idChange);
        setSavedNationalId(p.nationalId ?? '');
        fetchSavedAddress(token).then(
          (a) => { if (!cancelled && a) setPersonalInfo((cur) => ({ ...cur, address: a.street ?? '', building: a.building_number ?? '' })); },
          () => undefined,
        );
      },
      (err) => {
        if (!cancelled && err instanceof ApiError && err.status === 401) setSessionExpired(true);
      },
    );

    return () => {
      cancelled = true;
    };
  }, [personalOpen]);

  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  // Bumped after a relative is added: FamilyCircle and RelativeFeePanel fetch on their own, so they remount and read again.
  const [familyTick, setFamilyTick] = useState(0);
  const addFormRef = useRef<HTMLDivElement>(null);
  // What the member is adding: a son / daughter (first name only) or another relative (wife / husband / mother / father).
  const [addKind, setAddKind] = useState<'child' | 'member' | null>(null);
  // Bring the add form into view whenever it opens or changes step (it may open below the fold).
  useEffect(() => {
    if (!showAddMemberModal) return;
    const id = window.setTimeout(() => addFormRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }), 60);
    return () => window.clearTimeout(id);
  }, [showAddMemberModal, addKind]);

  // Support ticket form state
  const [ticketTopic, setTopic] = useState('ticketTopicGeneral');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketSent, setTicketSent] = useState(false);
  const [ticketPhone, setTicketPhone] = useState(account.phone);
  const [ticketBusy, setTicketBusy] = useState(false);
  const [ticketError, setTicketError] = useState<string | null>(null);

  const currentBeneficiary = beneficiaries.find((b) => b.id === selectedBeneficiaryId) || beneficiaries[0];

  const memId = currentBeneficiary.cardNumber;

  const handleCopyCardId = () => {
    if (cardEnded) { goRenew('copy'); return; }
    navigator.clipboard.writeText(memId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleDownload = async (side: 'front' | 'back' = 'front') => {
    setIsDownloading(true);
    try {
      // The real artwork first; the locally drawn card only if the server cannot give it.
      await downloadCardImageFile(account.number, side).catch(() => downloadDeilarCardImage(currentBeneficiary, side));
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to download card:', err);
    } finally {
      setIsDownloading(false);
    }
  };

  /** An ended card cannot be downloaded, copied, shared or ordered in plastic: the member goes to the renewal page, which says why. A card shown by number only signs in first. */
  const goRenew = (why: 'card' | 'physical' | 'copy' | 'share') => {
    if (token) navigate(`${routeHref({ tab: 'mycard', section: 'pay' })}?renew=${why}`);
    else onSignIn?.();
  };

  /** The family card is its two sides: front, then back. */
  const handleDownloadBoth = async () => {
    if (cardEnded) { goRenew('card'); return; }
    await handleDownload('front');
    await handleDownload('back');
  };

  const handleShareWhatsApp = () => {
    if (cardEnded) { goRenew('share'); return; }
    const cardTitle = isAr ? `بطاقة ${brandName} المعتمدة للخصم 🎫` : `${brandName} Certified Medical Discount Card 🎫`;
    const text = encodeURIComponent(
      `${cardTitle}\n${isAr ? 'الاسم' : 'Name'}: ${currentBeneficiary.name}\n${isAr ? 'رقم العضوية' : 'Membership ID'}: ${memId}\n${isAr ? 'الصلاحية' : 'Validity'}: ${account.validTo ?? '-'}\n${isAr ? 'خصومات تصل حتى 70% في المستشفيات والمعامل.' : 'Discounts up to 70% at hospitals & labs.'}\n${SHARE_URL}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  // Once the card carries a national ID it is read-only here.
  const [savedNationalId, setSavedNationalId] = useState('');
  const idLocked = savedNationalId !== '';

  const handleSavePersonalInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getSession().token;
    if (!token || personalBusy) return;

    // Spaces alone are not a name.
    if (personalInfo.fullName.trim().length < 3) {
      setNameTried(true);
      setPersonalSaveSuccess(false);
      setPersonalError(isAr ? 'لازم تكتب اسمك (٣ حروف على الأقل). كمّل البيانات الناقصة وبعدها احفظ.' : 'Your name is required (at least 3 characters). Fill in what is missing, then save.');
      return;
    }

    setPersonalBusy(true);
    setPersonalError(null);
    setPersonalSaveSuccess(false);

    try {
      await updateProfile(token, {
        name: personalInfo.fullName.trim(),
        ...(personalInfo.gender ? { gender: personalInfo.gender } : {}),
        company_name: personalInfo.companyName.trim() || null,
        date_of_birth: personalInfo.dob || null,
        // An ID that is already on the card is changed only through a request (see <NationalIdChange>).
        ...(idLocked ? {} : { national_id: personalInfo.nationalId.trim() || null }),
        governorate_id: personalInfo.governorateId ? Number(personalInfo.governorateId) : null,
        city_id: personalInfo.cityId ? Number(personalInfo.cityId) : null,
      });
      // The address belongs to a governorate (the backend requires it); the photo is its own upload.
      if (personalInfo.address.trim()) {
        if (!personalInfo.governorateId) {
          setPersonalError(isAr ? 'اختار المحافظة الأول عشان العنوان يتحفظ' : 'Choose your governorate first so the address can be saved');
          return;
        }
        await saveHomeAddress(token, {
          governorate_id: Number(personalInfo.governorateId),
          city_id: personalInfo.cityId ? Number(personalInfo.cityId) : null,
          street: personalInfo.address.trim(),
          building_number: personalInfo.building.trim() || undefined,
        });
      }
      // The percentage is the backend's count; ask it again rather than guessing what changed.
      fetchProfile(token).then((p) => setProgress(p.progress ? appProgress(p.progress) : null), () => undefined);
      setPersonalSaveSuccess(true);
      setTimeout(() => setPersonalSaveSuccess(false), 3500);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setSessionExpired(true);
      } else {
        const first = err instanceof ApiError && err.status === 422 ? Object.values((err.body?.errors ?? {}) as Record<string, string[]>)[0]?.[0] : undefined;
        setPersonalError(first ?? (isAr ? 'مقدرناش نحفظ بياناتك، جرّب تاني' : 'Could not save your details, please try again'));
      }
    } finally {
      setPersonalBusy(false);
    }
  };

  // Lands in the Contact Us inbox of the back office, like the website's contact form.
  const handleSendSupportTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const message = ticketMessage.trim();
    const phone = ticketPhone.replace(/[\s-]/g, '');
    if (!message || ticketBusy) return;

    if (!/^\+?\d{8,15}$/.test(phone)) {
      setTicketError(isAr ? 'اكتب رقم موبايل صح عشان نتواصل معاك' : 'Enter a valid phone number so we can reach you');
      return;
    }

    setTicketBusy(true);
    setTicketError(null);

    try {
      await postContactMessage({
        phone,
        name: account.name || undefined,
        message: `[${t(ticketTopic as Parameters<typeof t>[0])}] ${message}${account.number ? `\n${isAr ? 'رقم العضوية' : 'Membership'}: ${account.number}` : ''}`,
        source: 'contact_form',
      });
      setTicketSent(true);
      setTicketMessage('');
      setTimeout(() => setTicketSent(false), 4000);
    } catch (err) {
      setTicketError(err instanceof ApiError && err.status === 429 ? (isAr ? 'حاولت كتير، جرّب بعدين' : 'Too many attempts, try later') : isAr ? 'مقدرناش نبعت رسالتك، جرّب تاني' : 'Could not send your message, please try again');
    } finally {
      setTicketBusy(false);
    }
  };

  const isDark = theme === 'dark';
  // Whether the card is over / still a trial, from the backend's answer (never worked out here).
  const cardEnded = (membership.data?.expired ?? status?.expired) === true;
  const cardTrial = !cardEnded && (membership.data?.is_trial ?? status?.is_trial) === true;
  // Red once the name is empty or too short, and from the first failed save.
  const nameBad = personalInfo.fullName.trim().length < 3 && (nameTried || !personalInfo.fullName.trim());

  const physicalBlocked = activeSection === 'physical' && cardEnded && !!token;
  useEffect(() => {
    if (physicalBlocked) navigate(`${routeHref({ tab: 'mycard', section: 'pay' })}?renew=physical`, { replace: true });
  }, [physicalBlocked]);

  // The way back on the stand-alone screens (wallet, share, invite → account list; physical card, pay → the card).
  const backRow = (to: ProfileSubSection, label: string) => (
    <button type="button" onClick={() => setActiveSection(to)} data-testid="section-back" className={`mb-3 flex items-center gap-1.5 text-xs font-bold cursor-pointer ${isDark ? 'text-[#94A3B8]' : 'text-slate-500'} hover:text-[#941946]`}>
      <ChevronRight className={`w-4 h-4 ${isAr ? '' : 'rotate-180'}`} />
      <span>{label}</span>
    </button>
  );
  const toAccount = backRow('list', isAr ? 'حسابي' : 'Account');
  const toCard = backRow('card', isAr ? 'كارتي' : 'My card');

  // /account/wallet is the wallet screen and nothing else.
  if (activeSection === 'wallet') {
    return (
      <div className={`pb-24 pt-2 animate-in fade-in duration-200 ${isAr ? 'text-right' : 'text-left'}`}>
        {toAccount}
        <WalletScreen />
      </div>
    );
  }

  // /account/share: send loyalty points to a player or a relative, and the log of what was shared.
  if (activeSection === 'share') {
    return (
      <div className={`pb-24 pt-2 animate-in fade-in duration-200 ${isAr ? 'text-right' : 'text-left'}`}>
        {toAccount}
        {account.signedIn ? <PointsSharing /> : (
          <p className="p-3 rounded-xl text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">{isAr ? 'سجّل دخول الأول عشان تشارك نقاطك.' : 'Sign in first to share your points.'}</p>
        )}
      </div>
    );
  }

  // /account/invite: my code, the QR, the share buttons and who I brought.
  if (activeSection === 'invite') {
    return (
      <div className={`pb-24 pt-2 animate-in fade-in duration-200 ${isAr ? 'text-right' : 'text-left'}`}>
        {toAccount}
        <ReferralScreen />
      </div>
    );
  }

  // /card/physical is the physical-card order form and nothing else.
  if (activeSection === 'physical') {
    return (
      <div className={`pb-24 pt-2 animate-in fade-in duration-200 ${isAr ? 'text-right' : 'text-left'}`}>
        {toCard}
        {token ? <PhysicalCardOrder token={token} /> : (
          <p className="p-3 rounded-xl text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">{isAr ? 'سجّل دخول برقم موبايلك الأول عشان تطلب كارت فيزيكال.' : 'Sign in with your phone first to order a physical card.'}</p>
        )}
      </div>
    );
  }

  // /card/pay is the payment form and nothing else: no banners, tabs or card around it.
  if (activeSection === 'pay') {
    return (
      <div className={`pb-24 pt-2 animate-in fade-in duration-200 ${isAr ? 'text-right' : 'text-left'}`}>
        {toCard}
        {token && membership.data ? (
          <PayPage token={token} status={membership.data} onDone={membership.reload} />
        ) : (
          <div className="py-10 flex justify-center text-slate-400" aria-hidden><span className="w-6 h-6 rounded-full border-2 border-slate-300 border-t-[#941946] animate-spin" /></div>
        )}
      </div>
    );
  }

  return (
    <div className={`space-y-4 pb-24 pt-2 animate-in fade-in duration-200 ${isAr ? 'text-right' : 'text-left'}`}>
      {/* A scan of an expired card says so first, in red, with every way to pay or call. */}
      {isCardMode && <CardStatusBanner status={status} number={account.number} />}

      {/* The name is required: say what is missing and take the member straight to the field. */}
      {isCardMode && account.signedIn && !account.name.trim() && (
        <div role="alert" className="rounded-2xl border border-red-300 bg-red-50 p-3.5 flex items-start gap-3 text-red-800">
          <TriangleAlert className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="flex-1 space-y-2">
            <p className="text-sm font-black">{isAr ? 'فيه بيانات ناقصة: لازم الاسم' : 'Missing details: your name is required'}</p>
            <p className="text-xs leading-relaxed">{isAr ? 'ضيف اسمك بالكامل عشان يظهر على كارتك.' : 'Add your full name so it appears on your card.'}</p>
            <button type="button" onClick={() => setActiveSection('personal')} className="px-3.5 py-2 rounded-xl bg-red-700 text-white text-xs font-bold cursor-pointer">
              {isAr ? 'ضيف الاسم دلوقتي' : 'Add my name now'}
            </button>
          </div>
        </div>
      )}

      {/* Subscribe or renew: while on trial, once expired, or within a month of the end. */}
      {isCardMode && activeSection === 'card' && token && membership.data && (membership.data.is_trial || membership.data.expired || membership.data.days_left <= 30 || membership.data.is_relative) && (
        <div className="space-y-2">
          {membership.data.is_relative && (
            <div className="rounded-2xl border border-[#c89e43] bg-[#c89e43]/10 p-3.5 text-xs leading-6 text-slate-800">
              <p className="font-black">{isAr ? 'إنت فرد على كارت عيلتك' : 'You are a relative member on your family\'s card'}</p>
              <p>{isAr ? 'اشترك في كارتك الخاص عشان تبقى عضو أساسي وتضيف أسرتك إنت. هتفضل شايف عيلتك الحالية ونقاطهم وإنجازاتهم بعد الاشتراك.' : 'Subscribe to your own card to become a primary member and add your own family. You keep seeing your current family, their points and achievements after subscribing.'}</p>
            </div>
          )}
          <SubscribePanel token={token} status={membership.data} onDone={membership.reload} />
        </div>
      )}

      {/* 1. Profile Identity Header */}
      {(isCardMode || activeSection === 'list') && (
      <section className={`rounded-2xl p-4 border transition-colors shadow-2xs ${
        isDark ? 'bg-[#181B26] border-white/[0.08] text-[#F1F5F9]' : 'bg-white border-slate-200/90 text-slate-900'
      }`}>
        <div className="relative flex items-center justify-between gap-3">
          {/* An ended card is stamped, big and slightly tilted, across the whole header; presses go through it. */}
          {cardEnded && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <span data-testid="card-expired-stamp" className="w-full -rotate-[8deg] rounded-2xl border-[5px] border-double border-red-600/85 bg-red-50/55 px-2 py-2 text-center text-[clamp(1.5rem,8.5vw,2.25rem)] font-black leading-tight text-red-700/90 shadow-sm">
                {isAr ? 'انتهت صلاحية الكارت' : 'Card expired'}
              </span>
            </div>
          )}
          <div className="flex items-center gap-3">
            <div
              className="relative w-[68px] h-[68px] shrink-0"
              role={progress ? 'progressbar' : undefined}
              aria-valuenow={progress?.percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              {progress && (
                <svg viewBox="0 0 68 68" className="absolute inset-0 w-full h-full -rotate-90" aria-hidden="true">
                  <circle cx="34" cy="34" r="31" fill="none" strokeWidth="4" className={isDark ? 'stroke-white/10' : 'stroke-slate-200'} />
                  <circle
                    cx="34" cy="34" r="31" fill="none" strokeWidth="4" strokeLinecap="round"
                    className={progress.percent >= 100 ? 'stroke-emerald-500' : 'stroke-[#941946]'}
                    strokeDasharray={2 * Math.PI * 31}
                    strokeDashoffset={2 * Math.PI * 31 * (1 - Math.min(progress.percent, 100) / 100)}
                    style={{ transition: 'stroke-dashoffset 0.6s' }}
                  />
                </svg>
              )}
              <div
                role={avatarUrl ? 'button' : undefined}
                onClick={avatarUrl ? () => setViewAvatar(true) : undefined}
                className={`absolute inset-[7px] rounded-full overflow-hidden bg-gradient-to-br from-[#941946] to-[#6d1132] text-white flex items-center justify-center font-bold text-xl shadow-md ${avatarUrl ? 'cursor-pointer' : ''}`}
              >
                {avatarUrl ? <img src={avatarUrl} alt="" className="w-full h-full object-cover" /> : <span>{personalInfo.fullName.charAt(0) || 'D'}</span>}
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h2 className={`text-base font-bold ${isDark ? 'text-[#F1F5F9]' : 'text-slate-900'}`}>{personalInfo.fullName}</h2>
                {/* The word follows the card's real state (the backend's): an ended card is never «active». The big stamp is extra. */}
                <span data-testid="member-state" className={`text-[10px] font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 ${cardEnded ? 'text-red-700 bg-red-500/10 border-red-500/30' : cardTrial ? 'text-amber-800 bg-amber-500/10 border-amber-500/30' : 'text-emerald-700 bg-emerald-500/10 border-emerald-500/30'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${cardEnded ? 'bg-red-500' : cardTrial ? 'bg-amber-500' : 'bg-emerald-500'}`}></span>
                  {cardEnded ? (isAr ? 'منتهي' : 'Expired') : cardTrial ? (isAr ? 'تجريبي' : 'Trial') : t('activeMember')}
                </span>
                {membership.data?.is_relative ? (
                  <span className="text-[10px] font-bold text-slate-700 bg-slate-200 px-2 py-0.5 rounded-full">{isAr ? 'فرد على كارت العيلة' : 'Relative member'}</span>
                ) : membership.data?.member_type === 'primary' && (
                  <span className="text-[10px] font-black text-[#7a5a14] bg-gradient-to-r from-[#f3d98b] to-[#c89e43] px-2 py-0.5 rounded-full shadow-sm">{isAr ? '★ عضو أساسي' : '★ Primary member'}</span>
                )}
              </div>
              <p className="text-xs text-[#c89e43] font-bold mt-0.5">{t('membershipId')}: {account.number}</p>
              <p className={`text-[11px] font-mono ${isDark ? 'text-[#94A3B8]' : 'text-slate-400'}`}>{personalInfo.phone}</p>
            </div>
          </div>

        </div>

        {!isCardMode && account.signedIn && onAddAccount && onSwitchAccount && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" data-testid="profile-add-account" onClick={onAddAccount} className="py-2.5 rounded-xl bg-[#941946] hover:bg-[#7d1439] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              <span>{isAr ? 'إضافة حساب' : 'Add account'}</span>
            </button>
            <button type="button" data-testid="profile-switch-account" onClick={onSwitchAccount} className={`py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${isDark ? 'border-white/20 text-slate-200' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'}`}>
              <span>{isAr ? 'تبديل حساب' : 'Switch account'}</span>
            </button>
          </div>
        )}

        {!isCardMode && (account.signedIn ? (
          <button
            onClick={onLogout}
            className={`mt-3 w-full py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              isDark
                ? 'border-rose-400/40 text-rose-300 hover:bg-rose-500/10'
                : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
            }`}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{isAr ? 'تسجيل الخروج' : 'Log out'}</span>
          </button>
        ) : (
          <button
            onClick={onLogout}
            className={`mt-3 text-[11px] font-bold hover:underline cursor-pointer ${isDark ? 'text-rose-300' : 'text-[#941946]'}`}
          >
            {isAr ? 'شيل الكارت من الموبايل ده' : 'Remove card from this device'}
          </button>
        ))}
      </section>
      )}

      {/* 2. The card tab's two pages: the card and its relatives */}
      {isCardMode && (
      <div className={`p-1.5 rounded-2xl border transition-colors flex items-center gap-1 overflow-x-auto no-scrollbar shadow-2xs ${
        isDark ? 'bg-[#181B26] border-white/[0.08]' : 'bg-white border-slate-200/90'
      }`}>
        <button
          onClick={() => setActiveSection('card')}
          className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
            activeSection === 'card'
              ? 'bg-[#941946] text-white shadow-xs'
              : isDark ? 'text-[#94A3B8] hover:bg-[#1E2330]' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <CreditCard className="w-3.5 h-3.5" />
          <span>{t('tabCard')}</span>
        </button>

        <button
          onClick={() => setActiveSection('members')}
          className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
            activeSection === 'members'
              ? 'bg-[#941946] text-white shadow-xs'
              : isDark ? 'text-[#94A3B8] hover:bg-[#1E2330]' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>{t('tabMembers')}</span>
          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-white/20">
            {beneficiaries.length}
          </span>
        </button>

      </div>
      )}

      {/* The account tab: a plain list, each row opens its own page. */}
      {!isCardMode && activeSection === 'list' && (
        <nav className={`rounded-2xl border overflow-hidden shadow-2xs divide-y ${isDark ? 'bg-[#181B26] border-white/[0.08] divide-white/[0.08]' : 'bg-white border-slate-200/90 divide-slate-100'}`}>
          {([
            { key: 'personal', icon: UserCheck, label: t('tabPersonal'), go: () => setActiveSection('personal') },
            { key: 'addresses', icon: MapPin, label: isAr ? 'عناويني' : 'Addresses', go: () => setActiveSection('addresses') },
            { key: 'orders', icon: PackageSearch, label: isAr ? 'طلباتي' : 'My orders', go: () => navigate(routeHref({ orders: { code: null } })) },
            ...(account.signedIn ? [{ key: 'wallet', icon: Wallet, label: isAr ? 'محفظتي' : 'My wallet', go: () => setActiveSection('wallet') }] : []),
            ...(account.signedIn ? [{ key: 'share', icon: Gift, label: isAr ? 'مشاركة نقاط الولاء' : 'Share loyalty points', go: () => setActiveSection('share') }] : []),
            ...(account.signedIn ? [{ key: 'invite', icon: Gift, label: isAr ? 'ادعي صحابك واكسب' : 'Invite friends & earn', go: () => setActiveSection('invite') }] : []),
            ...(account.signedIn ? [{ key: 'physical', icon: CreditCard, label: isAr ? 'طلب كارت فيزيكال' : 'Order a physical card', go: () => (cardEnded ? goRenew('physical') : navigate(routeHref({ tab: 'mycard', section: 'physical' }))) }] : []),
            { key: 'support', icon: Headphones, label: t('tabSupport'), go: () => setActiveSection('support') },
            { key: 'theme', icon: Palette, label: t('tabTheme'), go: () => setActiveSection('theme') },
            { key: 'privacy', icon: ShieldCheck, label: isAr ? 'سياسة الخصوصية' : 'Privacy Policy', go: () => setLegal('privacy') },
            { key: 'terms', icon: FileText, label: isAr ? 'شروط الاستخدام' : 'Terms of Use', go: () => setLegal('terms') },
            ...(account.signedIn ? [{ key: 'delete', icon: Trash2, label: isAr ? 'حذف الحساب' : 'Delete account', go: () => setDeleting(true) }] : []),
          ] as const).map(({ key, icon: Icon, label, go }) => (
            <button key={key} onClick={go} className={`w-full flex items-center gap-3 px-4 py-3.5 text-sm font-bold cursor-pointer transition-colors ${isDark ? 'text-[#F1F5F9] hover:bg-[#1E2330]' : 'text-slate-800 hover:bg-slate-50'}`}>
              <span className="w-9 h-9 rounded-xl bg-[#941946]/10 text-[#941946] flex items-center justify-center shrink-0"><Icon className="w-4.5 h-4.5" /></span>
              <span className="flex-1 text-start">{label}</span>
              <ChevronLeft className={`w-4 h-4 text-slate-400 ${isAr ? '' : 'rotate-180'}`} />
            </button>
          ))}
        </nav>
      )}

      {/* An account page: a way back to the list. */}
      {!isCardMode && activeSection !== 'list' && (
        <button onClick={() => setActiveSection('list')} className={`flex items-center gap-1.5 text-xs font-bold cursor-pointer ${isDark ? 'text-[#94A3B8]' : 'text-slate-500'} hover:text-[#941946]`}>
          <ChevronRight className={`w-4 h-4 ${isAr ? '' : 'rotate-180'}`} />
          <span>{isAr ? 'حسابي' : 'Account'}</span>
        </button>
      )}

      {legal && <LegalSheet kind={legal} onClose={() => setLegal(null)} />}
      {deleting && getSession().token && (
        <DeleteAccountModal
          token={getSession().token as string}
          hasRelatives={beneficiaries.length > 1}
          onClose={() => setDeleting(false)}
          onDeleted={() => { setDeleting(false); (onDeleted ?? onLogout)(); }}
        />
      )}

      {viewAvatar && avatarUrl && <ImageViewer images={[avatarUrl]} index={0} onIndexChange={() => undefined} onClose={() => setViewAvatar(false)} />}
      {cropFile && <AvatarCropper file={cropFile} onConfirm={saveAvatar} onCancel={() => setCropFile(null)} />}

      {/* 3. Section 1: مكان اشوف الكارت (Official Deilar Card & Downloads) */}
      {activeSection === 'card' && (
        <section className={`rounded-2xl p-4 border transition-colors shadow-2xs space-y-3.5 animate-in fade-in duration-150 ${
          isDark ? 'bg-[#181B26] border-white/[0.08] text-[#F1F5F9]' : 'bg-white border-slate-200/90 text-slate-900'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#941946]" />
              <h3 className="text-xs font-bold">{t('userCardTitle')}</h3>
            </div>
            <span className="text-[10px] font-bold text-[#c89e43] bg-amber-400/10 px-2 py-0.5 rounded-full border border-amber-400/30">
              {t('officialCertified')}
            </span>
          </div>

          {/* The 3D Realistic Interactive Deilar Card */}
          <div className="relative">
            {/* An ended card is never drawn, signed in or shown by its number alone. */}
            {cardEnded ? (
              <button
                type="button"
                data-testid="card-hidden-expired"
                onClick={() => (token ? navigate(routeHref({ tab: 'mycard', section: 'pay' })) : onSignIn?.())}
                className="w-full max-w-sm mx-auto flex flex-col items-center justify-center gap-2 aspect-[1.586/1] rounded-2xl border-2 border-red-400 bg-red-50 text-red-800 px-5 text-center cursor-pointer active:scale-[0.99] transition-transform"
              >
                <CalendarX2 className="w-9 h-9" />
                <span className="text-base font-black leading-snug">{isAr ? 'خلصت فترة الاشتراك' : 'Your subscription period has ended'}</span>
                <span className="text-sm font-bold underline">{isAr ? 'دوس هنا واشتري عضوية' : 'Tap here to buy a membership'}</span>
              </button>
            ) : (
              <>
              <MembershipCardImage
                number={account.number}
                beneficiary={currentBeneficiary}
                isFlipped={isFlipped}
                onToggleFlip={() => setIsFlipped(!isFlipped)}
                className="w-full max-w-sm mx-auto"
              />

              <p className={`text-center text-[10px] mt-2 flex items-center justify-center gap-1 ${
                isDark ? 'text-[#94A3B8]' : 'text-slate-400'
              }`}>
                <RotateCw className="w-3 h-3 text-[#c89e43]" />
                <span>{t('tapToFlip')}</span>
              </p>
              </>
            )}

            {token && membership.data && <CardExpiry status={membership.data} dark={isDark} />}
          </div>

          {/* Download & Actions Toolbar */}
          <div className="pt-1 space-y-2">
            <button
              onClick={handleDownloadBoth}
              disabled={isDownloading}
              className="w-full py-2.5 px-3 bg-[#941946] hover:bg-[#7b1439] disabled:opacity-60 active:scale-[0.99] text-white rounded-xl text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t('downloadFamilyCard')}</span>
            </button>

            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                onClick={handleCopyCardId}
                className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-colors border cursor-pointer ${
                  isDark ? 'bg-[#1E2330] hover:bg-[#252c3d] text-[#F1F5F9] border-white/[0.08]' : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200/70'
                }`}
              >
                {copiedId ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400">{t('copied')}</span>
                  </>
                ) : (
                  <>
                    <Copy className={`w-3.5 h-3.5 ${isDark ? 'text-[#94A3B8]' : 'text-slate-400'}`} />
                    <span>{t('copyId')}</span>
                  </>
                )}
              </button>

              <button
                onClick={handleShareWhatsApp}
                className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-colors border cursor-pointer ${
                  isDark 
                    ? 'bg-emerald-950/40 hover:bg-emerald-900/60 text-emerald-300 border-emerald-800/40' 
                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200/70'
                }`}
              >
                <Share2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>{t('shareWhatsapp')}</span>
              </button>
            </div>

            {downloadSuccess && (
              <div className="p-2.5 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-xs text-emerald-400 flex items-center justify-center gap-1.5 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-bold">{t('cardDownloadSuccess')}</span>
              </div>
            )}

            {/* A plastic card delivered to the member and the family; who may order is the backend's call (the page explains when not). */}
            {token && membership.data?.has_card && (
              <button
                type="button"
                onClick={() => (cardEnded ? goRenew('physical') : navigate(routeHref({ tab: 'mycard', section: 'physical' })))}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#c89e43] to-[#e6c068] text-slate-900 text-xs font-black flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                <span>{isAr ? 'اطلب كارت فيزيكال يوصلك إنت وأسرتك' : 'Order a physical card for you and your family'}</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* 4. Section 2: مكان تانى اشوف الاعضاء (Family Members / Beneficiaries) */}
      {activeSection === 'addresses' && (token ? <AddressesTab token={token} dark={isDark} /> : (
        <p className="p-3 rounded-xl text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">{isAr ? 'سجّل دخول برقم موبايلك الأول عشان تضيف عناوينك.' : 'Sign in with your phone first to add your addresses.'}</p>
      ))}

      {activeSection === 'members' && (
        <section className={`rounded-2xl p-4 border transition-colors shadow-2xs space-y-3 animate-in fade-in duration-150 ${
          isDark ? 'bg-[#181B26] border-white/[0.08] text-[#F1F5F9]' : 'bg-white border-slate-200/90 text-slate-900'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#941946]" />
              <h3 className="text-xs font-bold">{t('familyMembersCount')} ({beneficiaries.length})</h3>
            </div>
            
            {/* A trial card holds the owner alone; a full one takes up to the cap, first degree only. */}
            {/* A trial card cannot take members: the button is there but locked, and leads to payment. */}
            {relatives?.must_contact_support && (
              <button
                onClick={() => navigate(routeHref({ tab: 'mycard', section: 'pay' }))}
                className="px-2.5 py-1 bg-slate-200 text-slate-600 rounded-xl text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                title={isAr ? 'لازم تدفع عشان تضيف أفراد' : 'Payment is required to add members'}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{t('addNewMember')}</span>
              </button>
            )}
            {!membership.data?.is_relative && (!relatives || relatives.can_add) && (
              <button
                onClick={() => { setAddKind(null); setShowAddMemberModal(true); }}
                className="px-2.5 py-1 bg-[#941946] hover:bg-[#7b1439] text-white rounded-xl text-[11px] font-bold flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('addNewMember')}</span>
              </button>
            )}
          </div>

          {token && <FamilyCircle key={`fc-${familyTick}`} token={token} dark={isDark} />}
          {token && <RelativeFeePanel key={`rf-${familyTick}`} token={token} />}

          {membership.data?.is_relative && (
            <p className="p-3 rounded-2xl border border-amber-300 bg-amber-50 text-amber-900 text-[11px] font-black flex items-center gap-1.5"><Lock className="w-4 h-4" />{isAr ? 'الفرد على كارت العيلة مبيضيفش أقارب' : 'A relative member cannot add relatives'}</p>
          )}

          {relatives && !membership.data?.is_relative && (
            <div className={`p-3 rounded-2xl border text-[11px] space-y-2 ${isDark ? 'bg-[#1E2330] border-white/[0.08] text-[#CBD5E1]' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
              <p className="font-bold">
                {isAr ? `${relatives.count} فرد على الكارت` : `${relatives.count} on the card`}
                {' · '}
                {isAr ? 'أقارب الدرجة الأولى (الأب والأم والزوج/الزوجة والأولاد)' : 'first-degree relatives (parents, spouse, children)'}
              </p>
              {relatives.must_contact_support ? (
                <>
                  <div role="alert" className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 space-y-2">
                    <p className="font-black flex items-center gap-1.5"><Lock className="w-4 h-4" />{isAr ? 'لازم تدفع عشان تضيف أفراد العيلة' : 'You need to pay to add family members'}</p>
                    <p>{isAr ? 'الكارت التجريبي ليك إنت بس. اشترك في الكارت الكامل عشان تقدر تضيف أفراد العيلة.' : 'The trial card covers only you. Subscribe to the full card to add your children and first-degree relatives.'}</p>
                    <button onClick={() => navigate(routeHref({ tab: 'mycard', section: 'pay' }))} className="px-3.5 py-2 rounded-xl bg-[#941946] text-white text-[11px] font-bold cursor-pointer">
                      {isAr ? 'ادفع دلوقتي عشان تضيف الأفراد' : 'Pay now to add members'}
                    </button>
                  </div>
                  <p>{isAr ? 'أثناء التجربة الكارت ليك إنت بس. دوس على الزرار وخدمة العملاء هتتصل بيك عشان تضيف أقاربك.' : 'During the trial your card holds you only. Press the button and customer service will call you to add your relatives.'}</p>
                  <button
                    onClick={askRelatives}
                    disabled={relativesAsked}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-[11px] font-bold disabled:opacity-60 cursor-pointer"
                  >
                    {relativesAsked ? (isAr ? 'اتبعت — خدمة العملاء هتتصل بيك' : 'Sent — customer service will call you') : isAr ? 'كلموني عشان أضيف أقاربي' : 'Call me to add my relatives'}
                  </button>
                  {relativesError && <p className="text-rose-600 font-bold">{isAr ? 'مقدرناش نبعت الطلب. جرّب تاني.' : 'The request could not be sent. Please try again.'}</p>}
                </>
              ) : !canAddChildren && relatives.can_add ? (
                <>
                  <p>{isAr ? 'عشان تضيف أقاربك كلّم خدمة العملاء. دوس على الزرار وهنتصل بيك.' : 'To add your relatives, contact customer service. Press the button and we will call you.'}</p>
                  <button
                    onClick={askRelatives}
                    disabled={relativesAsked}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-[11px] font-bold disabled:opacity-60 cursor-pointer"
                  >
                    {relativesAsked ? (isAr ? 'اتبعت — خدمة العملاء هتتصل بيك' : 'Sent — customer service will call you') : isAr ? 'كلموني عشان أضيف أقاربي' : 'Call me to add my relatives'}
                  </button>
                  {relativesError && <p className="text-rose-600 font-bold">{isAr ? 'مقدرناش نبعت الطلب. جرّب تاني.' : 'The request could not be sent. Please try again.'}</p>}
                </>
              ) : !relatives.can_add ? (
                <p>{isAr ? 'جدّد الكارت عشان تضيف أقارب.' : 'Renew your card to add relatives.'}</p>
              ) : (
                <p>{isAr ? 'ضيف أولادك بالاسم الأول بس — اسمك بيتضاف لوحده، والفرد بيشتغل أول ما تدفع اشتراكه.' : 'Add your children by first name only — your name is added automatically, and each child starts as soon as you pay for them.'}</p>
              )}
            </div>
          )}

          {relatives && !membership.data?.is_relative && !relatives.must_contact_support && (
            <p role="note" className="p-2.5 rounded-xl border text-[11px] font-bold bg-[#c89e43]/10 border-[#c89e43]/40 text-slate-800">
              {isAr
                ? 'تقدر تضيف أي عدد من أفراد أسرتك (الوالدان والزوج/الزوجة والأبناء).'
                : 'You can add any number of your family members (parents, spouse, children).'}
            </p>
          )}

          <p className={`text-[11px] ${isDark ? 'text-[#94A3B8]' : 'text-slate-500'}`}>
            {t('familyMembersDesc')}
          </p>

          {/* Signed in: ONE list (FamilyCircle above, with pending and rejected people marked). The device-only list below is for a visitor with no account. */}
          {!token && (
          <div className="space-y-2 pt-1">
            {beneficiaries.map((b) => {
              const open = expandedId === b.id;
              const fam = b.id.startsWith('member-') ? people.find((f) => `member-${f.id}` === b.id) : undefined;
              const rows: [string, string | null | undefined][] = [
                [isAr ? 'الاسم' : 'Name', b.name],
                [isAr ? 'الصلة' : 'Relation', b.relation || t('primaryAccount')],
                [isAr ? 'رقم الكارت' : 'Card number', b.cardNumber],
                [isAr ? 'الرقم القومي' : 'National ID', b.nationalId],
                [isAr ? 'تاريخ الميلاد' : 'Date of birth', b.dob],
                [isAr ? 'الحالة' : 'Status', fam ? (fam.is_active ? (isAr ? 'مفعل' : 'Active') : isAr ? 'مش مفعّل' : 'Inactive') : cardEnded ? (isAr ? 'منتهي' : 'Expired') : b.status === 'active' ? t('activeStatus') : isAr ? 'مستني الدفع' : 'Awaiting payment'],
              ];
              return (
                <div
                  key={b.id}
                  className={`rounded-2xl border transition-all ${
                    selectedBeneficiaryId === b.id
                      ? isDark ? 'bg-[#941946]/20 border-[#941946]' : 'bg-rose-50/80 border-[#941946]/40 shadow-xs'
                      : isDark ? 'bg-[#1E2330] hover:bg-[#252c3d] border-white/[0.08]' : 'bg-slate-50 hover:bg-slate-100/80 border-slate-200/70'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => { setExpandedId(open ? null : b.id); setSelectedBeneficiaryId(b.id); }}
                    className="w-full p-3 flex items-center justify-between cursor-pointer text-start"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#941946]/15 text-[#941946] flex items-center justify-center font-bold text-sm shrink-0">
                        {b.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-xs font-bold truncate">{b.name}</p>
                          <span className={`text-[10px] px-2 py-0.2 rounded-md shrink-0 ${isDark ? 'bg-[#252c3d] text-[#94A3B8]' : 'bg-slate-200/80 text-slate-500'}`}>
                            {b.relation || t('primaryAccount')}
                          </span>
                        </div>
                        <p className={`text-[10px] font-mono mt-0.5 ${isDark ? 'text-[#94A3B8]' : 'text-slate-400'}`}>{b.cardNumber}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${cardEnded ? 'text-red-500 bg-red-500/10 border-red-500/30' : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30'}`}>
                        {cardEnded ? (isAr ? 'منتهي' : 'Expired') : t('activeStatus')}
                      </span>
                      <ChevronDown className={`w-4 h-4 text-[#941946] transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
                    </div>
                  </button>

                  {open && (
                    <div className={`px-3 pb-3 pt-1 space-y-2 border-t animate-in fade-in slide-in-from-top-1 duration-150 ${isDark ? 'border-white/[0.08]' : 'border-slate-200/70'}`}>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
                        {rows.filter(([, v]) => v).map(([k, v]) => (
                          <div key={k} className="min-w-0">
                            <dt className={isDark ? 'text-[#94A3B8]' : 'text-slate-500'}>{k}</dt>
                            <dd className="font-bold truncate" dir={k === 'Name' || k === 'الاسم' || k === 'Relation' || k === 'الصلة' || k === 'Status' || k === 'الحالة' ? undefined : 'ltr'}>{v}</dd>
                          </div>
                        ))}
                      </dl>
                      <button
                        type="button"
                        onClick={() => { setSelectedBeneficiaryId(b.id); setActiveSection('card'); }}
                        className="w-full py-2.5 rounded-xl bg-[#941946] hover:bg-[#7b1439] text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <span>{t('viewCardAction')}</span>
                        <ChevronLeft className={`w-3.5 h-3.5 ${isAr ? '' : 'rotate-180'}`} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          )}

          {/* Add member: every field + camera pictures, then pay for them */}
          {showAddMemberModal && (
            <div
              ref={addFormRef}
              data-testid="add-form-open"
              className="rounded-2xl ring-2 ring-[#941946] shadow-lg shadow-[#941946]/25 animate-in fade-in zoom-in-95 slide-in-from-top-2 duration-300 scroll-mt-20"
            >
            {token ? (
              addKind === null ? (
                <div data-testid="add-kind" className={`p-3 rounded-2xl border space-y-2 ${isDark ? 'bg-[#1E2330] border-white/[0.08]' : 'bg-rose-50/40 border-rose-200'}`}>
                  <p className="text-xs font-bold">{isAr ? 'تضيف مين؟' : 'Who do you want to add?'}</p>
                  <button type="button" disabled={!canAddChildren} onClick={() => setAddKind('child')} className="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-[11px] font-bold text-start disabled:opacity-50 cursor-pointer">
                    {isAr ? 'ابن / ابنة (بالاسم الأول بس)' : 'Son / daughter (first name only)'}
                  </button>
                  {!canAddChildren && <p className="text-[10.5px] font-bold text-amber-700">{isAr ? 'عشان تضيف أولاد لازم تضيف الزوج الأول (وهنكمّل اسم الولد باسمه).' : 'To add children, add your husband first (the child carries his name).'}</p>}
                  <button type="button" onClick={() => setAddKind('member')} className="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-[11px] font-bold text-start cursor-pointer">
                    {isAr ? 'زوج / زوجة / أب / أم' : 'Husband / wife / father / mother'}
                  </button>
                  <button type="button" onClick={() => setShowAddMemberModal(false)} className="text-[11px] font-bold text-slate-500 cursor-pointer">{isAr ? 'إلغاء' : 'Cancel'}</button>
                </div>
              ) : addKind === 'child' ? (
                <AddChildForm
                  token={token}
                  isAr={isAr}
                  isDark={isDark}
                  fatherName={personalInfo.gender === 'female' ? (family.data?.members.find((m) => m.relationship === 'husband' && m.approval_status !== 'rejected')?.name ?? '') : account.name}
                  onCancel={() => setShowAddMemberModal(false)}
                  onSent={() => { setShowAddMemberModal(false); family.reload(); setFamilyTick((n) => n + 1); }}
                />
              ) : (
                <AddMemberForm
                  token={token}
                  isAr={isAr}
                  isDark={isDark}
                  gender={personalInfo.gender}
                  onCancel={() => setShowAddMemberModal(false)}
                  onSent={() => { setShowAddMemberModal(false); family.reload(); setFamilyTick((n) => n + 1); }}
                />
              )
            ) : (
              <p className={`p-3 rounded-xl text-[11px] font-bold ${isDark ? 'bg-[#1E2330] text-amber-300' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
                {isAr ? 'سجّل دخول برقم موبايلك الأول عشان تضيف فرد جديد.' : 'Sign in with your phone number first to add a family member.'}
              </p>
            )}
            </div>
          )}
        </section>
      )}

      {/* 5. Section 3: مكان للدعم الفنى (Customer Support & Inquiries) */}
      {activeSection === 'support' && (
        <section className={`rounded-2xl p-4 border transition-colors shadow-2xs space-y-4 animate-in fade-in duration-150 ${
          isDark ? 'bg-[#181B26] border-white/[0.08] text-[#F1F5F9]' : 'bg-white border-slate-200/90 text-slate-900'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Headphones className="w-4 h-4 text-[#941946]" />
              <h3 className="text-xs font-bold">{t('supportTitle')}</h3>
            </div>
            <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
              {t('supportAvailable247')}
            </span>
          </div>

          <p className={`text-[11px] ${isDark ? 'text-[#94A3B8]' : 'text-slate-500'}`}>
            {t('supportDesc')}
          </p>

          {/* Quick Direct Buttons */}
          <div className="grid grid-cols-1 gap-2">
            <a
              href={contact.whatsapp ? `https://wa.me/${contact.whatsapp}` : undefined}
              target="_blank"
              rel="noreferrer"
              className={`${contact.whatsapp ? '' : 'opacity-40 pointer-events-none '}py-3 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-2xs`}
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t('directWhatsapp')}</span>
            </a>
          </div>

          {/* Company contact details */}
          <div className={`rounded-2xl border divide-y ${isDark ? 'bg-[#1E2330] border-white/[0.08] divide-white/[0.08]' : 'bg-slate-50 border-slate-200/80 divide-slate-200/80'}`}>
            {[
              ...(contact.email ? [{ href: `mailto:${contact.email}`, Icon: Mail, label: isAr ? 'البريد الإلكتروني' : 'Email', value: contact.email, plain: false }] : []),
            ].map(({ href, Icon, label, value, plain }) => (
              <a key={href} href={href} {...(plain ? { target: '_blank', rel: 'noreferrer' } : {})} className="flex items-center gap-3 px-3.5 py-3">
                <span className="w-9 h-9 rounded-xl bg-[#941946]/10 text-[#941946] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <span className="min-w-0">
                  <span className={`block text-[10px] ${isDark ? 'text-[#94A3B8]' : 'text-slate-500'}`}>{label}</span>
                  <span dir={plain ? undefined : 'ltr'} className={`block text-xs font-bold ${plain ? 'leading-relaxed' : 'font-mono truncate'}`}>{value}</span>
                </span>
              </a>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <a
              href="https://deilar.com/"
              target="_blank"
              rel="noreferrer"
              className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors border ${
                isDark ? 'bg-[#1E2330] hover:bg-[#252c3d] text-[#F1F5F9] border-white/[0.08]' : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
              }`}
            >
              <span>{t('officialWebsite')}</span>
              <ExternalLink className={`w-3.5 h-3.5 ${isDark ? 'text-[#94A3B8]' : 'text-slate-400'}`} />
            </a>

            <a
              href={contact.facebook ?? undefined}
              target="_blank"
              rel="noreferrer"
              className={`${contact.facebook ? '' : 'opacity-40 pointer-events-none '}py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-2xs`}
            >
              <span>{t('facebookPage')}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Support Ticket Submission Form */}
          <div className={`p-3.5 rounded-2xl border space-y-2.5 ${
            isDark ? 'bg-[#1E2330] border-white/[0.08]' : 'bg-slate-50 border-slate-200/80'
          }`}>
            <h4 className="text-xs font-bold flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#941946]" />
              <span>{t('ticketSectionTitle')}</span>
            </h4>

            <form onSubmit={handleSendSupportTicket} className="space-y-2">
              <select
                value={ticketTopic}
                onChange={(e) => setTopic(e.target.value)}
                className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:border-[#941946] ${
                  isDark ? 'bg-[#181B26] border-white/[0.08] text-[#F1F5F9]' : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <option value="ticketTopicGeneral">{t('ticketTopicGeneral')}</option>
                <option value="ticketTopicComplaint">{t('ticketTopicComplaint')}</option>
                <option value="ticketTopicBooking">{t('ticketTopicBooking')}</option>
                <option value="ticketTopicSuggest">{t('ticketTopicSuggest')}</option>
              </select>

              <input
                type="tel"
                required
                dir="ltr"
                inputMode="tel"
                placeholder={isAr ? 'رقم موبايلك للتواصل' : 'Your phone number'}
                value={ticketPhone}
                onChange={(e) => { setTicketPhone(e.target.value); setTicketError(null); }}
                className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:border-[#941946] font-mono ${
                  isDark ? 'bg-[#181B26] border-white/[0.08] text-[#F1F5F9] placeholder-[#94A3B8]' : 'bg-white border-slate-200 text-slate-900'
                }`}
              />

              <textarea
                required
                rows={3}
                placeholder={t('ticketPlaceholder')}
                value={ticketMessage}
                onChange={(e) => setTicketMessage(e.target.value)}
                className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:border-[#941946] ${
                  isDark ? 'bg-[#181B26] border-white/[0.08] text-[#F1F5F9] placeholder-[#94A3B8]' : 'bg-white border-slate-200 text-slate-900'
                }`}
              />

              <button
                type="submit"
                disabled={ticketBusy}
                className="w-full py-2.5 bg-[#941946] hover:bg-[#7b1439] disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{t('sendTicketBtn')}</span>
              </button>

              {ticketError && (
                <p className="text-[11px] text-rose-500 font-bold" role="alert">
                  {ticketError}
                </p>
              )}

              {ticketSent && (
                <div className="p-2.5 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-xs text-emerald-400 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{t('ticketSuccess')}</span>
                </div>
              )}
            </form>
          </div>
        </section>
      )}

      {/* 6. Section 4: مكان لتغيير بياناتى الشخصيه (Personal Profile Settings) */}
      {activeSection === 'personal' && (
        <section className={`rounded-2xl p-4 border transition-colors shadow-2xs space-y-4 animate-in fade-in duration-150 ${
          isDark ? 'bg-[#181B26] border-white/[0.08] text-[#F1F5F9]' : 'bg-white border-slate-200/90 text-slate-900'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#941946]" />
              <h3 className="text-xs font-bold">{t('personalInfoTitle')}</h3>
            </div>
            <span className={`text-[10px] ${isDark ? 'text-[#94A3B8]' : 'text-slate-400'}`}>{t('instantUpdate')}</span>
          </div>

          {account.signedIn && !sessionExpired && <ReferralCodeEntry />}

          {!account.signedIn || sessionExpired ? (
            <div className="py-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#941946]/10 text-[#941946] flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <p className={`text-xs leading-relaxed ${isDark ? 'text-[#94A3B8]' : 'text-slate-500'}`}>
                {sessionExpired ? (isAr ? 'الجلسة خلصت، سجّل دخول تاني بكود التحقق.' : 'Your session expired, sign in again with a verification code.') : isAr ? 'سجّل دخول برقم موبايلك وكود التحقق عشان تعدّل بياناتك.' : 'Sign in with your phone number and the verification code to edit your personal data.'}
              </p>
              <button type="button" onClick={onSignIn} className="w-full py-3 bg-[#941946] hover:bg-[#7b1439] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                <Phone className="w-4 h-4" />
                <span>{isAr ? 'الدخول برقم الموبايل' : 'Sign in with phone number'}</span>
              </button>
            </div>
          ) : (
          <form onSubmit={handleSavePersonalInfo} className="space-y-3">
            {progress && progress.percent < 100 && (
              <div className={`p-3 rounded-2xl border space-y-2 ${isDark ? 'bg-[#1E2330] border-white/[0.08]' : 'bg-amber-50 border-amber-200'}`}>
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span>{isAr ? 'بياناتك اكتملت قد إيه' : 'Your profile'}</span>
                  <span dir="ltr">{progress.percent}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 overflow-hidden"><div className="h-full bg-[#941946] transition-all" style={{ width: `${progress.percent}%` }} /></div>
                <p className="text-[11px] leading-relaxed">
                  {isAr ? 'الناقص: ' : 'Missing: '}
                  {progress.missing.map((k) => (FIELD_LABELS[k] ? (isAr ? FIELD_LABELS[k].ar : FIELD_LABELS[k].en) : k)).join(isAr ? '، ' : ', ')}
                </p>
              </div>
            )}
            <div>
              <label className={`text-[11px] font-bold block mb-1 ${isDark ? 'text-[#F1F5F9]' : 'text-slate-700'}`}>
                {t('fullNamePrompt')} <span className="text-red-600 font-black" aria-hidden>*</span>
              </label>
              <div className="relative">
                <User className={`w-4 h-4 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 ${isDark ? 'text-[#94A3B8]' : 'text-slate-400'}`} />
                <input
                  type="text"
                  required
                  minLength={3}
                  aria-invalid={nameBad}
                  value={personalInfo.fullName}
                  onChange={(e) => setPersonalInfo({ ...personalInfo, fullName: e.target.value })}
                  className={`w-full ${isAr ? 'pr-9 pl-3 text-right' : 'pl-9 pr-3 text-left'} py-2.5 text-xs rounded-xl border focus:outline-none ${
                    nameBad
                      ? 'border-red-500 bg-red-50 text-red-900 focus:border-red-600 ring-1 ring-red-400'
                      : `focus:border-[#941946] ${isDark ? 'bg-[#1E2330] border-white/[0.08] text-[#F1F5F9]' : 'bg-slate-50 border-slate-200 text-slate-900'}`
                  }`}
                />
              </div>
              {nameBad && <p className="mt-1 text-[11px] font-bold text-red-600">{isAr ? 'لازم تكتب الاسم' : 'Name is required'}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={`text-[11px] font-bold block mb-1 ${isDark ? 'text-[#F1F5F9]' : 'text-slate-700'}`}>
                  {t('phonePrompt')}
                </label>
                <div className="relative">
                  <Phone className={`w-4 h-4 absolute ${isAr ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 ${isDark ? 'text-[#94A3B8]' : 'text-slate-400'}`} />
                  <input
                    type="tel"
                    readOnly
                    dir="ltr"
                    title={isAr ? 'رقم الموبايل هو اللي بتدخل بيه ومبيتغيرش من هنا' : 'Your phone is your sign-in and cannot be changed here'}
                    value={personalInfo.phone}
                    className={`w-full ${isAr ? 'pr-9 pl-3 text-right' : 'pl-9 pr-3 text-left'} py-2.5 text-xs rounded-xl border focus:outline-none focus:border-[#941946] font-mono ${
                      isDark ? 'bg-[#1E2330] border-white/[0.08] text-[#F1F5F9]' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

            </div>

            <div>
              <span className={`text-[11px] font-bold block mb-1 ${isDark ? 'text-[#F1F5F9]' : 'text-slate-700'}`}>{isAr ? 'النوع' : 'Gender'}</span>
              <div className="flex gap-2" role="radiogroup" aria-label={isAr ? 'النوع' : 'Gender'}>
                {(['male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={personalInfo.gender === g}
                    onClick={() => setPersonalInfo({ ...personalInfo, gender: g })}
                    className={`flex-1 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      personalInfo.gender === g
                        ? 'bg-[#941946] text-white border-[#941946]'
                        : isDark ? 'bg-[#1E2330] border-white/[0.08] text-[#F1F5F9]' : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    {g === 'male' ? (isAr ? 'ذكر' : 'Male') : isAr ? 'أنثى' : 'Female'}
                  </button>
                ))}
              </div>
            </div>

            <AreaPicker
              dark={isDark}
              governorateId={personalInfo.governorateId ? Number(personalInfo.governorateId) : null}
              cityId={personalInfo.cityId ? Number(personalInfo.cityId) : null}
              onChange={(gov, city) => setPersonalInfo({ ...personalInfo, governorateId: gov ? String(gov) : '', cityId: city ? String(city) : '' })}
            />

            {idLocked ? (
              <NationalIdChange
                dark={isDark}
                current={savedNationalId}
                request={idChange}
                token={getSession().token ?? ''}
                onSent={() => setIdChange({ status: 'pending', new_national_id: '', review_note: null })}
              />
            ) : (
              <div>
                <label className={`text-[11px] font-bold block mb-1 ${isDark ? 'text-[#F1F5F9]' : 'text-slate-700'}`}>
                  {t('nationalIdPrompt')}
                </label>
                <input
                  type="text"
                  value={personalInfo.nationalId}
                  maxLength={14}
                  inputMode="numeric"
                  onChange={(e) => setPersonalInfo({ ...personalInfo, nationalId: e.target.value.replace(/\D/g, '') })}
                  className={`w-full px-3 py-2.5 text-xs rounded-xl border focus:outline-none focus:border-[#941946] font-mono ${
                    isDark ? 'bg-[#1E2330] border-white/[0.08] text-[#F1F5F9]' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>
            )}

            <div>
              <label className={`text-[11px] font-bold block mb-1 ${isDark ? 'text-[#F1F5F9]' : 'text-slate-700'}`}>{isAr ? 'تاريخ الميلاد' : 'Date of birth'}</label>
              <DobPicker dark={isDark} value={personalInfo.dob} onChange={(dob) => setPersonalInfo({ ...personalInfo, dob })} />
            </div>

            <div>
              <label className={`text-[11px] font-bold block mb-1 ${isDark ? 'text-[#F1F5F9]' : 'text-slate-700'}`}>
                {isAr ? 'اسم شركتك (لو حابب)' : 'Your company name (optional)'}
              </label>
              <input
                type="text"
                value={personalInfo.companyName}
                maxLength={255}
                onChange={(e) => setPersonalInfo({ ...personalInfo, companyName: e.target.value })}
                className={`w-full px-3 py-2.5 text-xs rounded-xl border focus:outline-none focus:border-[#941946] ${isDark ? 'bg-[#1E2330] border-white/[0.08] text-[#F1F5F9]' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className={`text-[11px] font-bold block mb-1 ${isDark ? 'text-[#F1F5F9]' : 'text-slate-700'}`}>{isAr ? 'العنوان (الشارع والمنطقة)' : 'Address (street and area)'}</label>
                <input
                  type="text"
                  value={personalInfo.address}
                  maxLength={255}
                  onChange={(e) => setPersonalInfo({ ...personalInfo, address: e.target.value })}
                  className={`w-full px-3 py-2.5 text-xs rounded-xl border focus:outline-none focus:border-[#941946] ${isDark ? 'bg-[#1E2330] border-white/[0.08] text-[#F1F5F9]' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                />
              </div>
              <div>
                <label className={`text-[11px] font-bold block mb-1 ${isDark ? 'text-[#F1F5F9]' : 'text-slate-700'}`}>{isAr ? 'رقم العمارة' : 'Building no.'}</label>
                <input
                  type="text"
                  value={personalInfo.building}
                  maxLength={50}
                  onChange={(e) => setPersonalInfo({ ...personalInfo, building: e.target.value })}
                  className={`w-full px-3 py-2.5 text-xs rounded-xl border focus:outline-none focus:border-[#941946] ${isDark ? 'bg-[#1E2330] border-white/[0.08] text-[#F1F5F9]' : 'bg-slate-50 border-slate-200 text-slate-900'}`}
                />
              </div>
            </div>

            <div>
              <label className={`text-[11px] font-bold block mb-1 ${isDark ? 'text-[#F1F5F9]' : 'text-slate-700'}`}>{isAr ? 'الصورة الشخصية' : 'Profile photo'}</label>
              <div className="flex items-center gap-3">
                <div className="w-20 h-20 rounded-full overflow-hidden bg-slate-100 border-2 border-[#941946]/30 flex items-center justify-center shrink-0">
                  {avatarUrl ? <img src={avatarUrl} alt="" className="w-full h-full object-cover" /> : <User className="w-8 h-8 text-slate-300" />}
                </div>
                <div className="flex-1 space-y-1">
                  <label className="inline-block px-3.5 py-2 rounded-xl bg-[#941946] hover:bg-[#7b1439] text-white text-[11px] font-bold cursor-pointer">
                    {avatarUrl ? (isAr ? 'تغيير الصورة' : 'Change photo') : isAr ? 'اختار صورة' : 'Choose a photo'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        if (file.size > 15 * 1024 * 1024) { setAvatarError(isAr ? 'الصورة كبيرة أوي' : 'That photo is too large'); return; }
                        setAvatarError(null);
                        setCropFile(file);
                      }}
                    />
                  </label>
                  {avatarError && <p className="text-[10px] font-bold text-rose-600">{avatarError}</p>}
                </div>
              </div>
            </div>

            {personalError && (
              <p className="text-[11px] text-rose-500 font-bold" role="alert">
                {personalError}
              </p>
            )}

            <button
              type="submit"
              disabled={personalBusy}
              className="w-full py-3 bg-[#941946] hover:bg-[#7b1439] disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{t('saveChangesBtn')}</span>
            </button>

            {personalSaveSuccess && (
              <div className="p-2.5 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-xs text-emerald-400 flex items-center justify-center gap-2 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-bold">{t('saveChangesSuccess')}</span>
              </div>
            )}
          </form>
          )}
        </section>
      )}

      {/* 7. Section 5: مكان الشكل العام للتطبيق ولغة التطبيق (Theme & Language) */}
      {activeSection === 'theme' && (
        <section className={`rounded-2xl p-4 border transition-colors shadow-2xs space-y-5 animate-in fade-in duration-150 ${
          isDark ? 'bg-[#181B26] border-white/[0.08] text-[#F1F5F9]' : 'bg-white border-slate-200/90 text-slate-900'
        }`}>
          {/* Header */}
          <div className="flex items-center justify-between border-b pb-3 border-inherit">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-[#941946]" />
              <h3 className="text-xs font-bold">{t('appearanceSectionTitle')}</h3>
            </div>
            <span className={`text-[10px] ${isDark ? 'text-[#94A3B8]' : 'text-slate-400'}`}>{t('instantUpdate')}</span>
          </div>

          {/* 1. LANGUAGE SWITCHER (العربية "ديلر" / English "deilar") */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Languages className="w-4 h-4 text-[#c89e43]" />
              <h4 className="text-xs font-bold">{t('languageChoiceTitle')}</h4>
            </div>
            <p className={`text-[11px] leading-relaxed ${isDark ? 'text-[#94A3B8]' : 'text-slate-500'}`}>
              {t('languageChoiceDesc')}
            </p>

            <div className="grid grid-cols-2 gap-3 pt-0.5">
              {/* Arabic Option */}
              <div
                onClick={() => setLanguage('ar')}
                className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex items-center justify-between gap-2 relative ${
                  language === 'ar'
                    ? 'border-[#941946] bg-rose-50/50 dark:bg-[#941946]/20 shadow-md ring-2 ring-[#941946]/20'
                    : isDark 
                      ? 'border-white/[0.08] hover:border-white/20 bg-[#1E2330]' 
                      : 'border-slate-200 hover:border-slate-300 bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">🇪🇬</span>
                  <div>
                    <h5 className="text-xs font-bold">العربية</h5>
                    <p className="text-[10px] text-amber-500 font-bold">اسم المنصة: ديلر</p>
                  </div>
                </div>
                {language === 'ar' && (
                  <div className="w-5 h-5 rounded-full bg-[#941946] text-white flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3" />
                  </div>
                )}
              </div>

              {/* English Option */}
              <div
                onClick={() => setLanguage('en')}
                className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex items-center justify-between gap-2 relative ${
                  language === 'en'
                    ? 'border-[#941946] bg-rose-50/50 dark:bg-[#941946]/20 shadow-md ring-2 ring-[#941946]/20'
                    : isDark 
                      ? 'border-white/[0.08] hover:border-white/20 bg-[#1E2330]' 
                      : 'border-slate-200 hover:border-slate-300 bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">🇬🇧</span>
                  <div>
                    <h5 className="text-xs font-bold">English</h5>
                    <p className="text-[10px] text-amber-500 font-bold">Brand: deilar</p>
                  </div>
                </div>
                {language === 'en' && (
                  <div className="w-5 h-5 rounded-full bg-[#941946] text-white flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3" />
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-inherit pt-3 space-y-2.5">
            {/* 2. THEME SWITCHER */}
            <div className="flex items-center gap-2">
              <Sun className="w-4 h-4 text-amber-500" />
              <h4 className="text-xs font-bold">{t('themeChoiceTitle')}</h4>
            </div>
            <p className={`text-[11px] leading-relaxed ${isDark ? 'text-[#94A3B8]' : 'text-slate-500'}`}>
              {t('themeChoiceDesc')}
            </p>

            <div className="grid grid-cols-2 gap-3 pt-1">
              {/* Light Theme Card */}
              <div
                onClick={() => onThemeChange && onThemeChange('light')}
                className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex flex-col items-center justify-center text-center gap-2.5 relative ${
                  theme === 'light'
                    ? 'border-[#941946] bg-rose-50/50 shadow-md ring-2 ring-[#941946]/20'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                {theme === 'light' && (
                  <div className={`absolute top-2 ${isAr ? 'left-2' : 'right-2'} w-5 h-5 rounded-full bg-[#941946] text-white flex items-center justify-center`}>
                    <Check className="w-3 h-3" />
                  </div>
                )}
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shadow-xs">
                  <Sun className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">{t('lightMode')}</h4>
                  <p className="text-[10px] text-slate-500 mt-0.5">{t('lightModeDesc')}</p>
                </div>
              </div>

              {/* Dark Theme Card */}
              <div
                onClick={() => onThemeChange && onThemeChange('dark')}
                className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex flex-col items-center justify-center text-center gap-2.5 relative ${
                  theme === 'dark'
                    ? 'border-[#941946] bg-[#181B26] shadow-md ring-2 ring-[#941946]/30 text-[#F1F5F9]'
                    : 'border-white/[0.08] hover:border-white/20 bg-[#181B26] text-[#94A3B8]'
                }`}
              >
                {theme === 'dark' && (
                  <div className={`absolute top-2 ${isAr ? 'left-2' : 'right-2'} w-5 h-5 rounded-full bg-[#941946] text-white flex items-center justify-center`}>
                    <Check className="w-3 h-3" />
                  </div>
                )}
                <div className="w-12 h-12 rounded-2xl bg-[#1E2330] text-indigo-300 flex items-center justify-center shadow-xs border border-white/[0.08]">
                  <Moon className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-[#F1F5F9]">{t('darkMode')}</h4>
                  <p className="text-[10px] text-[#94A3B8] mt-0.5">{t('darkModeDesc')}</p>
                </div>
              </div>
            </div>

            {/* Palette Details Box */}
            <div className={`p-3 rounded-xl border text-[11px] space-y-1.5 mt-2 ${
              isDark ? 'bg-[#1E2330] border-white/[0.08] text-[#94A3B8]' : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#c89e43] shrink-0" />
                <span className={isDark ? 'text-[#F1F5F9]' : 'text-slate-900'}>
                  {t('activeThemeLabel')} <b>{theme === 'dark' ? t('darkMode') : t('lightMode')}</b> • {t('activeLangLabel')} <b>{isAr ? 'العربية (ديلر)' : 'English (deilar)'}</b>
                </span>
              </div>
              {isDark && (
                <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10px] text-[#94A3B8]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0A0E17] border border-white/20"></span>
                    <span>Background: #0A0E17</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#181B26] border border-white/20"></span>
                    <span>Cards: #181B26</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F1F5F9] border border-slate-400"></span>
                    <span>Text Primary: #F1F5F9</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#94A3B8]"></span>
                    <span>Text Secondary: #94A3B8</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
