import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, animate, useMotionValue, useTransform } from 'motion/react';
import { ArrowRight, CloudCheck, Smartphone, Trophy, RotateCcw, Star, Volume2, VolumeX } from 'lucide-react';
import { loadExtraQuestions } from '../data/quizExtra';
import { SECTIONS as BASE_SECTIONS, sectionIn, type Question, type QuizDesign, type QuizSection } from '../data/quizSections';
import { navigate, useRoute } from '../router';
import { QUIZ_SPEED_TIERS, quizPoints, flushQuizAnswers, markBadgesSeen, newId, recordQuizAnswer, refreshBadgeCatalog, refreshHistory, refreshLoyalty, useBadgeCatalog, useBadges, useLoyalty, useLoyaltyHistory, useQueuedPlayIds } from '../utils/quizStore';
import type { BadgeInfo } from '../utils/quizStore';
import { PointsGallery, PointsMood, sceneFor } from './PointsMood';
import { PointsGuide } from './PointsGuide';
import { blockPullToRefresh } from './PullToRefresh';
import { QuizLaunch } from './QuizLaunch';
import { Key3D } from './ui/Key3D';
import { QuizEndHero } from './QuizEndHero';
import { playClick } from '../utils/clickSound';
import { playRightChime, playWrongBuzz } from '../utils/quizSfx';
import { formatEgp } from './WalletPanel';
import { QuizLeaderboard } from './QuizLeaderboard';
import { QuizFriends } from './QuizFriends';
import { resultShareText } from '../utils/shareResult';
import { PLAY_SIZE, pickQuestions, recordProgress, unansweredOf, useProgress } from '../utils/quizProgress';
import { useSession } from '../utils/session';
import { formatCountdown, lockedSections, notifyPermission, playsADayText, playsLeftText, playsPerDay, registerPlay, requestQuizNotifications, useQuizLimit, useUsageRaw } from '../utils/quizLimit';
import { ShareUnlockButton } from './ShareUnlock';
import { QuizRefillWatcher } from './QuizRefillWatcher';
import type { NotifyPermission } from '../utils/quizLimit';
import { savePlay, useQuizHistory } from '../utils/quizHistory';
import { useIsAr } from '../context/LanguageContext';
import { feedbackPhrase } from '../utils/quizPhrases';
import { setQuizPlaying } from '../utils/quizPlaying';
import { setMusicSpeed, startMusic, stopMusic } from '../utils/quizMusic';
import { setQuizLang, useQuizLang } from '../data/quizLanguage';

/** Everything this player has won or lost: the points the backend holds for the account plus those still on the phone. */
export const PointsBalance: React.FC<{ total: number; pending: number; signedIn: boolean; egp?: number; onOpen?: () => void }> = ({ total, pending, signedIn, egp, onOpen }) => {
  const isAr = useIsAr();
  const held = total - pending;
  const tone = total > 0 ? 'from-emerald-500 to-teal-600' : total < 0 ? 'from-rose-500 to-red-600' : 'from-slate-500 to-slate-600';

  return (
    <div role={onOpen ? 'button' : undefined} tabIndex={onOpen ? 0 : undefined} data-testid="points-balance" onClick={onOpen} onKeyDown={onOpen ? (e) => { if (e.key === 'Enter' || e.key === ' ') onOpen(); } : undefined} className={`rounded-3xl bg-gradient-to-l ${tone} p-4 text-white shadow-md ${onOpen ? 'cursor-pointer active:scale-[0.99]' : ''}`}>
      <p className="text-xs font-bold text-white/85">{isAr ? '🎁 محصلة نقاط الولاء بتاعتي' : '🎁 My loyalty points total'}</p>
      <p dir="ltr" className="text-5xl font-black tabular-nums">{total > 0 ? `+${total}` : total}</p>
      {egp != null && egp > 0 && <p className="text-sm font-black text-white/95">≈ <span dir="ltr">{formatEgp(egp)}</span> {isAr ? 'جنيه' : 'EGP'}</p>}
      {onOpen && <p className="mt-1 text-[11px] font-black text-white">{isAr ? 'دوس هنا تعرف تستخدمها إزاي ◀' : 'Tap to see how to use them ▶'}</p>}
      {signedIn ? (
        <p className="mt-1 text-xs font-semibold text-white/85">
          {isAr ? 'في حسابك' : 'In your account'} <span dir="ltr" className="font-black">{held}</span>
          {pending !== 0 && <> · {isAr ? 'لسه هتتضاف' : 'still to be added'} <span dir="ltr" className="font-black">{pending > 0 ? `+${pending}` : pending}</span></>}
        </p>
      ) : (
        <p className="mt-1 text-xs font-semibold text-white/85">{isAr ? 'النقاط دي على موبايلك بس. سجّل بياناتك وأعمل الكارت التجريبي المجاني عشان تتحفظ في حسابك.' : 'These points are only on your phone. Fill in your details and get the free trial card so they are saved to your account.'}</p>
      )}
    </div>
  );
};

/** Shown instead of "play" when a section's daily allowance is used up: the time until it opens again, and a way to be told. */
const LockedPanel: React.FC<{ title: string; msLeft: number }> = ({ title, msLeft }) => {
  const isAr = useIsAr();
  const [permission, setPermission] = useState<NotifyPermission>(notifyPermission());

  return (
    <div className="rounded-3xl bg-white p-4 text-center text-slate-900 shadow-md">
      <p className="text-4xl">⏳</p>
      <p className="mt-1 text-base font-black">{isAr ? `خلصت محاولاتك النهارده في ${title}` : `You have used today's plays in ${title}`}</p>
      <p className="text-xs font-semibold text-slate-500">{playsADayText(playsPerDay(), isAr)}</p>
      <p dir="ltr" className="my-2 text-4xl font-black tabular-nums">{formatCountdown(msLeft)}</p>
      <p className="text-xs font-bold text-slate-600">{isAr ? 'المحاولات بتتجدد كل يوم الساعة 12 بالليل' : 'Your plays renew every day at midnight'}</p>
      <QuizRefillWatcher />
      <ShareUnlockButton className="mt-3" />
      {permission === 'default' && (
        <button type="button" onClick={async () => setPermission(await requestQuizNotifications())} className="mt-3 w-full cursor-pointer rounded-xl bg-[#931A47] py-3 text-sm font-black text-white">
          {isAr ? '🔔 نبّهني لما أقدر ألعب' : '🔔 Tell me when I can play'}
        </button>
      )}
      {permission === 'granted' && <p className="mt-3 rounded-xl bg-emerald-50 p-2 text-xs font-bold text-emerald-700">{isAr ? '🔔 هنبعتلك إشعار أول ما العداد يخلص' : '🔔 We will notify you as soon as the countdown ends'}</p>}
      {permission === 'denied' && <p className="mt-3 rounded-xl bg-amber-50 p-2 text-xs font-bold text-amber-800">{isAr ? 'إشعارات الجهاز مقفولة من الإعدادات. هيظهرلك تنبيه جوه التطبيق لما تفتحه.' : 'Notifications are turned off in your device settings. You will see a reminder inside the app when you open it.'}</p>}
      {permission === 'unsupported' && <p className="mt-3 rounded-xl bg-slate-50 p-2 text-xs font-bold text-slate-600">{isAr ? 'هيظهرلك تنبيه جوه التطبيق أول ما العداد يخلص.' : 'You will see a reminder inside the app as soon as the countdown ends.'}</p>}
    </div>
  );
};

/** One banner at the top of the sections list while ANY section is used up: the way to open them all again. */
const LockedSectionsBanner: React.FC<{ keys: string[] }> = ({ keys }) => {
  useUsageRaw();
  if (lockedSections(keys).length === 0) return null;
  return <div data-testid="quiz-locked-banner"><ShareUnlockButton /></div>;
};

/** Under a used-up section's card: its own share-to-unlock button (nothing while the section is playable). */
const SectionUnlockRow: React.FC<{ sec: QuizSection }> = ({ sec }) => {
  const limit = useQuizLimit(sec.key);
  return limit.locked ? <div data-testid={`quiz-section-unlock-${sec.id}`}><ShareUnlockButton /></div> : null;
};

/** The small line under a section's name on the sections screen. */
const SectionProgressLine: React.FC<{ sec: QuizSection }> = ({ sec }) => {
  const isAr = useIsAr();
  const p = useProgress(sec.key);
  const limit = useQuizLimit(sec.key);
  return (
    <>
      <span className="block text-xs font-semibold text-white/80">{isAr ? `المرحلة ${p.stage} · حليت ${p.solved.length} سؤال` : `Stage ${p.stage} · ${p.solved.length} solved`}</span>
      <span className="block text-xs font-black text-white" dir="rtl">
        {limit.locked ? <>{isAr ? '🔒 هتفتح بعد' : '🔒 Opens in'} <span dir="ltr" className="tabular-nums">{formatCountdown(limit.msLeft)}</span></> : playsLeftText(limit.left, isAr)}
      </span>
    </>
  );
};

/** One small locked section: greyed, with the time left until it opens again. A press still opens its page (the share-to-unlock is there). */
const LaterSection: React.FC<{ sec: QuizSection; onOpen: (id: string) => void }> = ({ sec, onOpen }) => {
  const isAr = useIsAr();
  const limit = useQuizLimit(sec.key);
  return (
    <Key3D size="sm" face="bg-gradient-to-b from-slate-300 to-slate-400" textClassName="text-slate-700" faceClassName="!gap-1.5 px-2 py-2" onActivate={() => onOpen(sec.id)}>
      <span className="text-2xl grayscale opacity-70">{sec.emoji}</span>
      <span className="flex-1 min-w-0 text-start leading-tight">
        <span className="block text-xs font-black break-words">{sec.title}</span>
        <span className="block text-[10px] font-bold">{isAr ? '🔒 بعد ' : '🔒 in '}<span dir="ltr" className="tabular-nums">{formatCountdown(limit.msLeft)}</span></span>
      </span>
    </Key3D>
  );
};

/** On a section's start page: the OTHER sections, two to a row and small: the ones playable now, then the ones that open later (greyed, with a countdown); none at all → a way back to the games page. */
const PlayableSections: React.FC<{ sections: QuizSection[]; currentId: string; onOpen: (id: string) => void; onBack: () => void }> = ({ sections, currentId, onOpen, onBack }) => {
  const isAr = useIsAr();
  useUsageRaw();
  const locked = lockedSections(sections.map((sec) => sec.key));
  const others = sections.filter((sec) => sec.id !== currentId);
  const open = others.filter((sec) => !locked.includes(sec.key));
  const later = others.filter((sec) => locked.includes(sec.key));
  return (
    <div data-testid="quiz-playable-sections" className="mb-3">
      {others.length > 0 && (
        <div className="grid grid-cols-2 gap-x-2">
          {open.map((sec) => (
            <Key3D key={sec.id} size="sm" face={`bg-gradient-to-l ${sec.color}`} faceClassName="!gap-1.5 px-2 py-2" onActivate={() => onOpen(sec.id)}>
              <span className="text-2xl">{sec.emoji}</span>
              <span className="flex-1 min-w-0 text-start text-xs font-black leading-tight break-words">{sec.title}</span>
            </Key3D>
          ))}
          {later.map((sec) => <LaterSection key={sec.id} sec={sec} onOpen={onOpen} />)}
        </div>
      )}
      {open.length === 0 && (
        <Key3D size="sm" face="bg-gradient-to-b from-white to-slate-100" textClassName="text-slate-800" faceClassName="px-4 py-2.5 justify-center" onActivate={onBack}>
          <span className="text-sm font-black">{isAr ? '🎮 ارجع لصفحة الألعاب' : '🎮 Back to the games'}</span>
        </Key3D>
      )}
    </div>
  );
};

type QuizStep = 'types' | 'intro' | 'result' | 'history' | 'badges' | 'moods' | 'points' | 'leaderboard' | 'friends';

/** The last finished play, kept on the phone so the result page survives a refresh (its own address: /quiz/mcq/<section>/result). */
interface LastResult { section: string; score: number; right: number; total: number; stars: number; stageUp: boolean }
const LAST_RESULT_KEY = 'deilar_quiz_last_result';
const readLastResult = (): LastResult | null => {
  try { return JSON.parse(localStorage.getItem(LAST_RESULT_KEY) ?? 'null') as LastResult | null; } catch { return null; }
};
const saveLastResult = (r: LastResult): void => {
  try { localStorage.setItem(LAST_RESULT_KEY, JSON.stringify(r)); } catch { /* storage unavailable: the result still shows now */ }
};

/** Reads the part of the address after /quiz/: which screen, which section, which points scene. */
export function parseQuizPath(path: string): { step: QuizStep; sectionId: string | null; moodScore: number | null } {
  const [first, second, third] = path.split('/').filter(Boolean);
  const none = { sectionId: null, moodScore: null };

  if (first === 'mcq') {
    const found = BASE_SECTIONS.find((s) => s.id === second);
    return found ? { step: third === 'result' ? 'result' : 'intro', sectionId: found.id, moodScore: null } : { step: 'types', ...none };
  }
  if (first === 'history') return { step: 'history', ...none };
  if (first === 'badges') return { step: 'badges', ...none };
  if (first === 'points') return { step: 'points', ...none };
  if (first === 'leaderboard') return { step: 'leaderboard', ...none };
  if (first === 'friends') return { step: 'friends', ...none };
  if (first === 'moods') {
    const score = second === undefined || second === '' ? NaN : Number(second);
    return { step: 'moods', sectionId: null, moodScore: Number.isFinite(score) ? score : null };
  }

  return { step: 'types', ...none };
}

/** What this player has done in one section: its stage, how many they solved and which questions they met. */
const ProgressPanel: React.FC<{ sec: QuizSection }> = ({ sec }) => {
  const isAr = useIsAr();
  const p = useProgress(sec.key);

  return (
    <div className="rounded-3xl bg-white border border-slate-200 p-3 shadow-2xs">
      <p className="text-sm font-black text-slate-900">{sec.emoji} {sec.title} · {isAr ? 'المرحلة' : 'Stage'} {p.stage}</p>
      <p className="mb-2 text-xs font-semibold text-slate-500">{isAr ? `حليت ${p.solved.length} سؤال في المرحلة دي` : `${p.solved.length} solved in this stage`}{p.stagesDone > 0 ? (isAr ? ` · خلصت ${p.stagesDone} مرحلة` : ` · ${p.stagesDone} stages finished`) : ''}</p>
      {p.seen.length === 0 ? (
        <p className="text-xs font-bold text-slate-400">{isAr ? 'لسه ماشفتش أي سؤال في المرحلة دي.' : 'You have not seen any question in this stage yet.'}</p>
      ) : (
        // Counts only: a question's number is never shown to the player.
        <div className="flex gap-2 text-xs font-black">
          <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700">{isAr ? '✅ حليت' : '✅ Solved'} {p.solved.length}</span>
          <span className="rounded-lg bg-red-50 px-2.5 py-1 text-red-600">{isAr ? '🔁 هتتعاد عليك' : '🔁 To repeat'} {p.seen.length - p.solved.length}</span>
        </div>
      )}
    </div>
  );
};

/**
 * Where a log line is kept, as a tappable icon: «محفوظة» (saved in the account on the server) or «على الجهاز» (still only on this
 * phone, waiting for a connection or a sign-in). Tapping it opens a short explanation under it; tapping again, or anywhere else, closes it.
 */
export function SyncChip({ synced, signedIn }: { synced: boolean; signedIn: boolean }) {
  const isAr = useIsAr();
  const [open, setOpen] = useState(false);
  const Icon = synced ? CloudCheck : Smartphone;
  const explain = synced
    ? isAr ? 'السجل ده اتحفظ في حسابك على السيرفر. نقاطك وشاراتك في أمان ومش هتضيع حتى لو غيّرت الموبايل أو مسحت التطبيق.' : 'This record is saved in your account on the server. Your points and badges are safe even if you change phone or delete the app.'
    : signedIn
      ? isAr ? 'السجل ده لسه على موبايلك بس. هيترفع على حسابك لوحده أول ما النت يرجع، وبعدها يبقى «محفوظ».' : 'This record is still only on your phone. It will be uploaded to your account automatically as soon as there is an internet connection, then it becomes “Saved”.'
      : isAr ? 'السجل ده على موبايلك بس لأنك مسجلتش دخول. سجّل دخول (أو اعمل الكارت المجاني) عشان يتنقل لحسابك ونقاطك ماتضيعش.' : 'This record is only on your phone because you are not signed in. Sign in (or create the free card) so it moves to your account and your points are not lost.';

  return (
    <span className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-label={synced ? (isAr ? 'محفوظ: دوس للشرح' : 'Saved: tap for details') : isAr ? 'على الموبايل بس: دوس للشرح' : 'On this device only: tap for details'}
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-black leading-tight cursor-pointer ${synced ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}
      >
        <Icon className="w-4 h-4" aria-hidden="true" />
        {synced ? (isAr ? 'محفوظة' : 'Saved') : isAr ? 'على الجهاز' : 'On device'}
      </button>
      {open && (
        <span role="status" className="absolute z-20 top-full mt-1 end-0 w-52 rounded-xl bg-slate-900 p-2.5 text-[11px] font-bold leading-5 text-white shadow-lg">
          {explain}
        </span>
      )}
    </span>
  );
}

type LogLine =
  | { kind: 'play'; key: string; at: string; title: string; right: number; wrong: number; points: number; completed: boolean; synced: boolean }
  | { kind: 'badge'; key: string; at: string; title: string; icon: string; points: number; synced: boolean }
  | { kind: 'admin'; key: string; at: string; points: number; note: string | null; synced: boolean }
  | { kind: 'wallet'; key: string; at: string; points: number; synced: boolean }
  | { kind: 'transfer'; key: string; at: string; points: number; synced: boolean };

/** The difficulty sign on a question: a word, a colour and 10 small bars of which `level` are lit. */
function difficultyLook(level: number, isAr = true): { label: string; pill: string; bar: string } {
  if (level <= 3) return { label: isAr ? 'سهل' : 'Easy', pill: 'bg-emerald-600', bar: 'bg-emerald-300' };
  if (level <= 6) return { label: isAr ? 'متوسط' : 'Medium', pill: 'bg-amber-600', bar: 'bg-amber-300' };
  if (level <= 8) return { label: isAr ? 'صعب' : 'Hard', pill: 'bg-orange-600', bar: 'bg-orange-300' };
  return { label: isAr ? 'صعب جداً' : 'Very hard', pill: 'bg-red-600', bar: 'bg-red-300' };
}

/** The kinds of badge, in the order they are drawn; what a kind means and how many levels it has comes from the backend. */
const BADGE_KIND_ORDER = ['solved', 'streak', 'stage', 'plays', 'perfect', 'fast', 'days'];
const BADGE_KIND_TITLES: Record<string, string> = { solved: 'إجابات صحيحة', streak: 'صح ورا بعض', stage: 'مراحل القسم', plays: 'ألعاب كاملة', perfect: 'ألعاب بعلامة كاملة', fast: 'إجابات سريعة', days: 'أيام اللعب' };
const BADGE_KIND_TITLES_EN: Record<string, string> = { solved: 'Right answers', streak: 'Right in a row', stage: 'Section stages', plays: 'Finished plays', perfect: 'Perfect plays', fast: 'Fast answers', days: 'Days played' };
/** The look of a ladder's levels, lowest to highest. */
const BADGE_TIERS = [
  { name: 'برونزي', nameEn: 'Bronze', medal: '🥉', earned: 'border-orange-300 bg-orange-50' },
  { name: 'فضي', nameEn: 'Silver', medal: '🥈', earned: 'border-slate-300 bg-slate-100' },
  { name: 'ذهبي', nameEn: 'Gold', medal: '🥇', earned: 'border-amber-300 bg-amber-50' },
  { name: 'بلاتيني', nameEn: 'Platinum', medal: '💠', earned: 'border-cyan-300 bg-cyan-50' },
  { name: 'ماسي', nameEn: 'Diamond', medal: '💎', earned: 'border-fuchsia-300 bg-fuchsia-50' },
];

/** How a badge from the backend is named and drawn; the kinds and thresholds themselves are the backend's. */
const BADGE_ICONS: Record<string, string> = { solved: '🎯', streak: '🔥', stage: '🏆', plays: '🎮', perfect: '💯', fast: '⚡', days: '📅' };
function badgeIcon(b: { kind?: string | null; icon?: string | null }): string {
  return b.icon || BADGE_ICONS[b.kind ?? ''] || '🏅';
}
/** The admin's title when there is one (/admin/loyalty), otherwise the app words the rule itself. */
function badgeTitle(b: { kind?: string | null; threshold?: number | null; title?: string | null }, isAr = true): string {
  if (b.title) return b.title;
  if (b.threshold == null) return isAr ? 'شارة' : 'Badge';
  if (b.kind === 'solved') return isAr ? `حل ${b.threshold} سؤال صح` : `Solve ${b.threshold} questions right`;
  if (b.kind === 'streak') return isAr ? `${b.threshold} إجابات صح ورا بعض` : `${b.threshold} right answers in a row`;
  if (b.kind === 'stage') return isAr ? `وصلت المرحلة ${b.threshold}` : `Reach stage ${b.threshold}`;
  if (b.kind === 'plays') return isAr ? `${b.threshold} ألعاب كاملة` : `${b.threshold} finished plays`;
  if (b.kind === 'perfect') return isAr ? `${b.threshold} لعبة بعلامة كاملة` : `${b.threshold} perfect plays`;
  if (b.kind === 'fast') return isAr ? `${b.threshold} إجابة سريعة` : `${b.threshold} fast answers`;
  if (b.kind === 'days') return isAr ? `لعبت ${b.threshold} أيام` : `Played ${b.threshold} days`;
  return isAr ? `شارة ${b.threshold}` : `Badge ${b.threshold}`;
}
/** How to earn a badge, in words (the thresholds are the backend's; the wording is the app's). */
function badgeHow(b: { kind?: string | null; threshold: number }, isAr = true): string {
  const n = b.threshold;
  switch (b.kind) {
    case 'solved': return isAr ? `جاوب ${n} سؤال صح في القسم ده (المجموع من كل الألعاب).` : `Answer ${n} questions right in this section (all your plays added up).`;
    case 'streak': return isAr ? `جاوب ${n} أسئلة صح ورا بعض من غير غلطة ولا ما الوقت يخلص.` : `Answer ${n} questions right in a row, with no wrong answer and no time-out.`;
    case 'stage': return isAr ? `وصّل للمرحلة ${n}. المرحلة بتخلص لما تجاوب كل أسئلة القسم صح مرة.` : `Reach stage ${n}. A stage ends when you have answered every question of the section right once.`;
    case 'plays': return isAr ? `كمّل ${n} لعبة (كل لعبة ${PLAY_SIZE} أسئلة) في القسم ده.` : `Finish ${n} plays (${PLAY_SIZE} questions each) in this section.`;
    case 'perfect': return isAr ? `خلّص ${n} لعبة وكل إجاباتها صح.` : `Finish ${n} plays with every answer right.`;
    case 'fast': return isAr ? `جاوب ${n} سؤال صح في أقل من 5 ثواني.` : `Answer ${n} questions right in under 5 seconds.`;
    case 'days': return isAr ? `العب في القسم ده في ${n} أيام مختلفة.` : `Play this section on ${n} different days.`;
    default: return isAr ? 'كمّل اللعب عشان تكسبها.' : 'Keep playing to earn it.';
  }
}
/** Three pictures of a section for its start screen (whatever its file has). */
const OPTION_COLORS = ['from-rose-500 to-rose-600', 'from-sky-500 to-sky-600', 'from-amber-500 to-orange-500', 'from-violet-500 to-purple-600'];
const OPTION_SHAPES = ['🔴', '🔵', '🟡', '🟣'];
type Design = QuizDesign;

/** The look of each design a question can name in its JSON `design` field. */
const LOOKS: Record<Design, { wrap: string; chip: string; title: string; grid?: boolean; tilt?: boolean }> = {
  cards: { wrap: 'bg-white border border-slate-200 shadow-md', chip: 'bg-emerald-50 text-emerald-700', title: 'text-slate-900' },
  grid: { wrap: 'bg-sky-50 border-2 border-sky-200', chip: 'bg-sky-500 text-white', title: 'text-sky-900', grid: true },
  bubbles: { wrap: 'bg-gradient-to-br from-fuchsia-500 via-purple-500 to-indigo-600 text-center', chip: 'bg-white/90 text-purple-700', title: 'text-white', },
  stadium: { wrap: 'bg-emerald-800 border-4 border-emerald-950', chip: 'bg-amber-300 text-emerald-950', title: 'text-white' },
  poster: { wrap: 'bg-slate-900 min-h-56 flex flex-col justify-end', chip: 'bg-rose-500 text-white', title: 'text-white drop-shadow' },
  neon: { wrap: 'bg-slate-950 border-2 border-cyan-400 shadow-[0_0_25px_#22d3ee80]', chip: 'bg-cyan-400 text-slate-950', title: 'text-cyan-100', grid: true },
  comic: { wrap: 'bg-yellow-300 border-4 border-black shadow-[6px_6px_0_#000]', chip: 'bg-black text-yellow-300', title: 'text-black', tilt: true },
  polaroid: { wrap: 'bg-amber-100 border-2 border-dashed border-amber-300 text-center', chip: 'bg-orange-400 text-white', title: 'text-amber-950', tilt: true },
};

/** Option button classes per design; right / wrong answers override the colour. */
function optionClass(design: Design, i: number, right: boolean, wrong: boolean): string {
  const state = right ? 'bg-emerald-500 text-white ring-4 ring-emerald-300' : wrong ? 'bg-slate-500 text-white ring-4 ring-red-300' : '';
  switch (design) {
    case 'grid':
      return `rounded-3xl text-white ${state || `bg-gradient-to-br ${OPTION_COLORS[i]}`}`;
    case 'bubbles':
      return `rounded-full ${state || 'bg-white text-purple-800'}`;
    case 'stadium':
      return `rounded-md border-2 border-white/70 uppercase ${state || 'bg-emerald-950 text-white'}`;
    case 'poster':
      return `rounded-2xl backdrop-blur ${state || 'bg-slate-800 text-white border border-white/20'}`;
    case 'polaroid':
      return `rounded-xl border-2 border-white ${state || ['bg-pink-300 text-pink-950', 'bg-sky-300 text-sky-950', 'bg-lime-300 text-lime-950', 'bg-orange-300 text-orange-950'][i]}`;
    case 'neon':
      return `rounded-2xl border-2 ${state || ['border-cyan-400 text-cyan-200 shadow-[0_0_12px_#22d3ee90]', 'border-pink-500 text-pink-200 shadow-[0_0_12px_#ec489990]', 'border-lime-400 text-lime-200 shadow-[0_0_12px_#a3e63590]', 'border-fuchsia-500 text-fuchsia-200 shadow-[0_0_12px_#d946ef90]'][i] + ' bg-slate-950'}`;
    case 'comic':
      return `rounded-xl border-4 border-black shadow-[4px_4px_0_#000] ${state || ['bg-white text-black', 'bg-pink-300 text-black', 'bg-cyan-300 text-black', 'bg-lime-300 text-black'][i]}`;
    default:
      return `rounded-2xl text-white bg-gradient-to-l ${right ? 'from-emerald-500 to-emerald-600 ring-4 ring-emerald-300' : wrong ? 'from-slate-500 to-slate-600 ring-4 ring-red-300' : OPTION_COLORS[i]}`;
  }
}

/** Seconds a member has for each question, and how long the right / wrong sign stays before the next one. */
const SECONDS_PER_QUESTION = 20;
/** In the last 5 seconds the clock beeps, faster and higher as the time runs out (ms from the start of the question). */
/** The clock warns in three steps: a calm tick each second from 10 s, a rising beep from 15 s, and a fast urgent double beep in the last 2 s. */
const TICKS_MS = [10000, 11000, 12000, 13000, 14000];
const WARNING_BEEPS_MS = [15000, 16000, 17000, 17700, 18300, 18800, 19200, 19550, 19800];
const URGENT_FROM_MS = 18000;
/** How long the right / wrong sign and its little tune stay before the next question: long enough to hear it and get ready. */
const FEEDBACK_MS = 2600;
const JINGLE_RIGHT = [523, 659, 784, 1047, 784, 1047, 1319];
const JINGLE_WRONG = [392, 370, 330, 262];
/** Points won for a right answer and lost for a wrong one or a missed clock; the total may go below zero. Shared with the upload queue, which mirrors the backend's figure. */


/** A short beep made with WebAudio, so the game needs no sound files. */
function useBeep(enabled: boolean) {
  const ctx = useRef<AudioContext | null>(null);

  return (notes: number[], urgent = false, gap = 0.12) => {
    if (!enabled) return;
    try {
      ctx.current ??= new (window.AudioContext || (window as any).webkitAudioContext)();
      const c = ctx.current;
      notes.forEach((freq, i) => {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = urgent ? 'square' : 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(urgent ? 0.1 : 0.18, c.currentTime + i * gap);
        gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + i * gap + Math.max(0.2, gap * 1.5));
        osc.connect(gain).connect(c.destination);
        osc.start(c.currentTime + i * gap);
        osc.stop(c.currentTime + i * gap + Math.max(0.2, gap * 1.5) + 0.02);
      });
    } catch {
      /* no audio: the game still works */
    }
  };
}

const Confetti: React.FC = () => {
  const pieces = useMemo(
    () => Array.from({ length: 28 }, (_, i) => ({ id: i, x: Math.random() * 100, delay: Math.random() * 0.4, size: 8 + Math.random() * 10, emoji: ['⚽', '⭐', '🎉', '🏆', '✨'][i % 5], drift: (Math.random() - 0.5) * 120 })),
    [],
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden>
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          initial={{ y: -40, x: 0, opacity: 1, rotate: 0 }}
          animate={{ y: '105vh', x: p.drift, opacity: [1, 1, 0], rotate: 360 }}
          transition={{ duration: 2.2 + Math.random(), delay: p.delay, ease: 'easeIn' }}
          style={{ left: `${p.x}%`, fontSize: p.size + 8 }}
          className="absolute top-0"
        >
          {p.emoji}
        </motion.span>
      ))}
    </div>
  );
};

/** Asked once per visit when the app is in English: the questions come in Arabic or in English. */
const QuizLanguageChoice: React.FC = () => (
  <div dir="ltr" className="mx-auto max-w-sm space-y-4 pt-8 text-center" data-testid="quiz-language-choice">
    <p className="text-5xl">🌐</p>
    <h1 className="text-xl font-black text-slate-900">Which language for the questions?</h1>
    <p className="text-sm font-semibold text-slate-500">You can pick again next time you open the app.</p>
    <button type="button" onClick={() => setQuizLang('en')} className="w-full rounded-3xl bg-gradient-to-l from-sky-500 to-blue-600 p-4 text-lg font-black text-white shadow-[0_5px_0_rgba(0,0,0,0.2)] cursor-pointer">English questions</button>
    <button type="button" onClick={() => setQuizLang('ar')} className="w-full rounded-3xl bg-gradient-to-l from-emerald-500 to-emerald-600 p-4 text-lg font-black text-white shadow-[0_5px_0_rgba(0,0,0,0.2)] cursor-pointer">الأسئلة بالعربي (Arabic questions)</button>
  </div>
);

/** The quiz. An app in English first asks which language the questions should be in. */
export const QuizGame: React.FC = () => {
  const isAr = useIsAr();
  const lang = useQuizLang();
  if (!isAr && lang === null) return <QuizLanguageChoice />;
  return <QuizGameInner />;
};

const QuizGameInner: React.FC = () => {
  const isAr = useIsAr();
  const quizLang = useQuizLang();
  const SECTIONS = useMemo(() => BASE_SECTIONS.map((sec) => sectionIn(sec, quizLang)), [quizLang]);
  // Where the player is comes from the address (/quiz/mcq/football ...): the back button and shared links work.
  const route = useRoute();
  const { step, sectionId, moodScore } = parseQuizPath(route.quizPath ?? '');
  const go = (path: string) => navigate(path ? `/quiz/${path}` : '/quiz');
  // The 10 questions of this play, drawn when it starts (never-met ones first, see quizProgress.ts).
  // The section being played (chosen on the sections screen); everything below reads its questions, pictures and key.
  const section = SECTIONS.find((s) => s.id === sectionId) ?? SECTIONS[0];
  // The section of the play in progress: leaving it (back button, another link) ends the play.
  const playSection = useRef(section.id);
  // The Arabic section's questions from Wikidata load when it is opened (data/quizExtra.ts); English has none.
  const [extra, setExtra] = useState<Record<string, Question[]>>({});
  useEffect(() => {
    if (quizLang === 'en' || extra[section.id]) return;
    let live = true;
    void loadExtraQuestions(section.id).then((qs) => { if (live) setExtra((e) => ({ ...e, [section.id]: qs })); });
    return () => { live = false; };
  }, [section.id, quizLang, extra]);
  const QUESTIONS = useMemo(() => (quizLang === 'en' || !extra[section.id]?.length ? section.questions : [...section.questions, ...extra[section.id]]), [section, quizLang, extra]);
  const QUIZ_KEY = section.key;
  const imageOf = section.imageOf;
  const [deck, setDeck] = useState<Question[]>(() => pickQuestions(SECTIONS[0].key, SECTIONS[0].questions, PLAY_SIZE));
  const stageAtStart = useRef(1);
  const progress = useProgress(QUIZ_KEY);
  const limit = useQuizLimit(QUIZ_KEY);
  // `progress` changes with every answer, so this stays current: no unanswered question left = the section is finished.
  const allDone = useMemo(() => unansweredOf(QUIZ_KEY, QUESTIONS).length === 0, [QUIZ_KEY, QUESTIONS, progress]); // eslint-disable-line react-hooks/exhaustive-deps
  const { badges: mine, unseen } = useBadges();
  const badgesRef = useRef<BadgeInfo[]>(mine);
  badgesRef.current = mine;
  const catalog = useBadgeCatalog();
  // Every badge on offer (public), with this player's progress laid over it when they are signed in.
  const badges = useMemo<BadgeInfo[]>(
    () => (catalog.length === 0 ? mine : catalog.map((def) => {
      const own = mine.find((b) => b.quiz === def.quiz && b.key === def.key);
      return { ...def, progress: own?.progress ?? 0, earned: own?.earned ?? false, earned_at: own?.earned_at ?? null };
    })),
    [catalog, mine],
  );
  useEffect(() => {
    void refreshBadgeCatalog();
    void refreshLoyalty();
  }, []);
  const [started, setStarted] = useState(false);
  // The history screen: two tabs, and the log is drawn in pages that grow as the player scrolls (a long log never loads at once).
  // The badge whose details are open on the badges screen, and the badge being unwrapped as a gift during a play.
  const [detail, setDetail] = useState<BadgeInfo | null>(null);
  const [gift, setGift] = useState<BadgeInfo | null>(null);
  const [giftOpened, setGiftOpened] = useState(false);
  const [histTab, setHistTab] = useState<'progress' | 'log'>('progress');
  const [logLimit, setLogLimit] = useState(20);
  const logEnd = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = logEnd.current;
    if (!el || histTab !== 'log' || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((e) => { if (e[0]?.isIntersecting) setLogLimit((n) => n + 20); }, { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  });
  /** True while the 1-2-3 lights and the Deilar logo scene play, before the first question. */
  const [launching, setLaunching] = useState(false);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [rightCount, setRightCount] = useState(0);
  const [streak, setStreak] = useState(0);
  // How the play is going, for the line after each answer (see utils/quizPhrases.ts).
  const [wrongRun, setWrongRun] = useState(0);
  const [wrongTotal, setWrongTotal] = useState(0);
  const [phrase, setPhrase] = useState('');
  const sayAfter = (correct: boolean, timedOutNow: boolean) => {
    setPhrase(feedbackPhrase({ correct, timedOut: timedOutNow, rightRun: streak, wrongRun, wrongTotal, isAr }));
    setWrongRun(correct ? 0 : wrongRun + 1);
    setWrongTotal(correct ? wrongTotal : wrongTotal + 1);
  };
  const [finished, setFinished] = useState(false);
  const [last, setLast] = useState<LastResult | null>(readLastResult);
  const [sound, setSound] = useState(true);
  const [timedOut, setTimedOut] = useState(false);
  /** Points the last answer won or lost, and when the open question's clock started. */
  const [gained, setGained] = useState(0);
  const questionStart = useRef(Date.now());
  const [timeLeft, setTimeLeft] = useState(SECONDS_PER_QUESTION);
  // How much of the line around the question card is used up: 0 = full time left, 1 = none.
  const spent = useMotionValue(0);
  const beep = useBeep(sound);
  // The clock effect below lives for a whole question, so it reads the latest beep (sound on / off) through a ref.
  const beepRef = useRef(beep);
  beepRef.current = beep;
  // The line's colour follows the time left: calm blue → green → yellow → orange → red.
  const barWidth = useTransform(spent, [0, 1], ['100%', '0%']);
  const lineColor = useTransform(spent, [0, 0.4, 0.6, 0.75, 1], ['#38bdf8', '#22c55e', '#facc15', '#f97316', '#ef4444']);
  const session = useSession();
  const playId = useRef(newId());
  const loyalty = useLoyalty();
  const plays = useQuizHistory();
  const { entries: serverEntries } = useLoyaltyHistory();
  const queuedPlays = useQueuedPlayIds();
  // The points scenes this player has really got: the result of every play they finished (on this phone or in their account).
  const seenScenes = useMemo(() => {
    const scores = new Set<number>();
    plays.forEach((p) => {
      if (p.completed) scores.add(sceneFor(p.points).score);
    });
    serverEntries.forEach((e) => {
      if (e.type === 'play' && e.right + e.wrong >= PLAY_SIZE) scores.add(sceneFor(e.points).score);
    });
    return scores;
  }, [plays, serverEntries]);
  // One log in time order: what the backend holds (plays, badges and their reward, points from the admin), plus plays
  // still on this phone that have not been uploaded yet.
  const log = useMemo<LogLine[]>(() => {
    const titleOf = (quiz: string | null) => `${isAr ? 'اختيار من متعدد' : 'Multiple choice'} · ${SECTIONS.find((x) => x.key === quiz)?.title ?? SECTIONS[0].title}`;
    const onServer = new Set(serverEntries.flatMap((e) => (e.type === 'play' ? [e.play_id] : [])));
    const lines: LogLine[] = serverEntries.map((e, i): LogLine => {
      if (e.type === 'play') return { kind: 'play', key: `s-${e.play_id}`, at: e.at, title: titleOf(e.quiz), right: e.right, wrong: e.wrong, points: e.points, completed: e.right + e.wrong >= PLAY_SIZE, synced: !queuedPlays.has(e.play_id) };
      if (e.type === 'badge') return { kind: 'badge', key: `b-${e.quiz}-${e.key}-${i}`, at: e.at, title: badgeTitle(e, isAr), icon: badgeIcon(e), points: e.points, synced: true };
      if (e.type === 'wallet') return { kind: 'wallet', key: `w-${e.at}-${i}`, at: e.at, points: e.points, synced: true };
      if (e.type === 'transfer') return { kind: 'transfer', key: `t-${e.at}-${i}`, at: e.at, points: e.points, synced: true };
      return { kind: 'admin', key: `a-${e.at}-${i}`, at: e.at, points: e.points, note: e.note, synced: true };
    });

    plays.filter((p) => !onServer.has(p.id)).forEach((p) => lines.push({ kind: 'play', key: `l-${p.id}`, at: p.played_at, title: p.title, right: p.right, wrong: p.wrong, points: p.points, completed: p.completed, synced: false }));

    return lines.sort((a, b) => b.at.localeCompare(a.at));
  }, [serverEntries, plays, queuedPlays]);
  // A real card, not the placeholder a sign-in leaves: only these players already have somewhere for their points.
  const isMember = !!session.token && !!session.cardNumber;

  const q = deck[index];
  const design: Design = q.design in LOOKS ? q.design : 'cards';
  const look = LOOKS[design];
  const answered = picked !== null || timedOut;
  const correct = answered && picked === q.correctAnswerIndex;

  useEffect(() => {
    if (finished) {
      void flushQuizAnswers();
      logPlay(deck.length, true);
      // The result gets its own address, so a refresh stays on it.
      const r = rightCount / deck.length;
      const result: LastResult = { section: section.id, score, right: rightCount, total: deck.length, stars: r >= 0.9 ? 3 : r >= 0.6 ? 2 : r >= 0.3 ? 1 : 0, stageUp: progress.stage > stageAtStart.current };
      saveLastResult(result);
      setLast(result);
      navigate(`/quiz/mcq/${section.id}/result`, { replace: true });
    }
    if (finished && rightCount >= deck.length / 2) beep([523, 659, 784, 1047]);
  }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps

  // The clock of the open question: it runs only until an answer is given.
  useEffect(() => {
    if (!started || launching || finished || answered || gift) return;
    setTimeLeft(SECONDS_PER_QUESTION);
    questionStart.current = Date.now();
    spent.set(0);
    const line = animate(spent, 1, { duration: SECONDS_PER_QUESTION, ease: 'linear' });
    const tick = setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000);
    const warnings = [
      ...TICKS_MS.map((at) => setTimeout(() => beepRef.current([520]), at)),
      ...WARNING_BEEPS_MS.map((at, i) => setTimeout(() => (at >= URGENT_FROM_MS ? beepRef.current([1100 + i * 60, 1400 + i * 60], true) : beepRef.current([880 + i * 70])), at)),
    ];
    const stop = setTimeout(() => {
      setTimedOut(true);
      book(false, true, SECONDS_PER_QUESTION);
      setGained(quizPoints(false));
      sayAfter(false, true);
      setScore((p) => p + quizPoints(false));
      setStreak(0);
      playWrongBuzz(sound);
    }, SECONDS_PER_QUESTION * 1000);

    return () => {
      line.stop();
      clearInterval(tick);
      clearTimeout(stop);
      warnings.forEach(clearTimeout);
    };
  }, [started, launching, finished, index, answered, gift]); // eslint-disable-line react-hooks/exhaustive-deps

  // Background music: a calm tune in the games menu, a livelier one during a play (faster as the clock runs low). Follows the sound button.
  const playing = started && !launching && !finished;
  useEffect(() => {
    // No tune in the games menu or the intro any more (owner, 2026-11-24): the music is only the section's own tune while a play runs.
    if (!sound || finished || !playing) stopMusic();
    else startMusic(section.id);
  }, [sound, playing, finished, section.id]);
  useEffect(() => { setQuizPlaying(started && !finished); }, [started, finished]);
  useEffect(() => () => { stopMusic(); setQuizPlaying(false); }, []);
  useEffect(() => {
    setMusicSpeed(!playing || answered ? 1 : timeLeft <= 5 ? 1.45 : timeLeft <= 10 ? 1.2 : 1);
  }, [playing, answered, timeLeft]);

  // Badges: at the start of a play everything already earned counts as seen; a badge that turns up earned DURING the play
  // (the backend books it from the uploaded answers) stops the quiz with a gift to unwrap.
  useEffect(() => {
    if (started && !launching) markBadgesSeen(badgesRef.current.filter((b) => b.earned));
  }, [started, launching]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (started && !launching && !gift && unseen.length > 0) {
      setGift(unseen[0]);
      setGiftOpened(false);
    }
  }, [started, launching, gift, unseen]);
  const closeGift = () => {
    if (gift) markBadgesSeen([gift]);
    setGift(null);
    setGiftOpened(false);
  };

  // After the right / wrong sign, the next question comes by itself.
  useEffect(() => {
    if (!answered || finished || gift) return;
    const go = setTimeout(next, FEEDBACK_MS);
    return () => clearTimeout(go);
  }, [answered, finished, index, gift]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Files one answer: in the stage progress, and in the queue that goes up to the backend. */
  function book(correct: boolean, timedOutAnswer: boolean, seconds: number) {
    const { stage } = recordProgress(QUIZ_KEY, QUESTIONS, q.id, correct);
    recordQuizAnswer({ play_id: playId.current, quiz: QUIZ_KEY, question_id: q.id, correct, timed_out: timedOutAnswer, seconds, stage });
  }

  const choose = (i: number) => {
    if (answered) return;
    setPicked(i);

    const seconds = Math.min(SECONDS_PER_QUESTION, Math.max(0, Math.round(((Date.now() - questionStart.current) / 1000) * 100) / 100));
    book(i === q.correctAnswerIndex, false, seconds);
    const won = quizPoints(i === q.correctAnswerIndex, seconds);
    setGained(won);
    sayAfter(i === q.correctAnswerIndex, false);

    if (i === q.correctAnswerIndex) {
      setScore((p) => p + won);
      setRightCount((c) => c + 1);
      setStreak((s) => s + 1);
      playRightChime(sound);
    } else {
      setScore((p) => p + won);
      setStreak(0);
      playWrongBuzz(sound);
    }
  };

  /** Files this play in the log: when it was played and the points it won or lost. `answeredSoFar` is how many questions were answered. */
  const logPlay = (answeredSoFar: number, completed: boolean, rightSoFar = rightCount, pointsSoFar = score) => {
    if (answeredSoFar === 0) return;
    savePlay({ id: playId.current, played_at: new Date().toISOString(), quiz: QUIZ_KEY, title: `${isAr ? 'اختيار من متعدد' : 'Multiple choice'} · ${section.title}`, right: rightSoFar, wrong: answeredSoFar - rightSoFar, completed, points: pointsSoFar });
  };

  const next = () => {
    if (index + 1 >= deck.length) return setFinished(true);
    setIndex(index + 1);
    setPicked(null);
    setTimedOut(false);
  };

  /** Starts a play when the section's daily allowance has one left (and counts it); false when it is used up. */
  const restart = (): boolean => {
    if (limit.left <= 0) return false;
    const fresh = pickQuestions(QUIZ_KEY, QUESTIONS, PLAY_SIZE);
    if (fresh.length === 0) return false; // every question of the section was answered: none is shown twice
    registerPlay(QUIZ_KEY);
    playSection.current = section.id;
    playId.current = newId();
    stageAtStart.current = progress.stage;
    setDeck(fresh);
    setIndex(0);
    setPicked(null);
    setTimedOut(false);
    setScore(0);
    setRightCount(0);
    setStreak(0);
    setWrongRun(0);
    setWrongTotal(0);
    setFinished(false);
    setStarted(true);
    setLaunching(true);
    return true;
  };

  /** Ends the play in progress (a play left half-way is still logged). */
  const exitPlay = () => {
    if (!started) return;
    setLaunching(false);
    if (!finished) logPlay(index + (answered ? 1 : 0), false);
    setStarted(false);
    setLaunching(false);
    setFinished(false);
    setIndex(0);
    setPicked(null);
    setTimedOut(false);
    setScore(0);
    setRightCount(0);
    setStreak(0);
    setWrongRun(0);
    setWrongTotal(0);
  };

  // While a play is on, pulling the page down must not reload it (the play would be lost).
  useEffect(() => (started && !finished ? blockPullToRefresh() : undefined), [started, finished]);

  // The address changed away from the play (the browser's back button, a link): the play ends.
  useEffect(() => {
    // A play in progress ends when the address leaves it; a finished one stays on its result page and ends when the address leaves that.
    if (started && (finished ? step !== 'result' : step !== 'intro' || section.id !== playSection.current)) exitPlay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.quizPath]);

  const goBack = () => {
    if (started) {
      exitPlay();
      go('');
    } else if (step === 'intro') go('');
    else if (step === 'moods' && moodScore !== null) go('moods');
    else if (step === 'history' || step === 'badges' || step === 'moods' || step === 'points' || step === 'leaderboard' || step === 'friends') go('');
    else if (history.length > 1) history.back();
    else navigate('/');
  };

  // The result shows what was just played, or (after a refresh) the one kept on the phone.
  const savedHere = last && last.section === section.id ? last : null;
  const view = finished ? { score, right: rightCount, total: deck.length, stars: (() => { const r = rightCount / deck.length; return r >= 0.9 ? 3 : r >= 0.6 ? 2 : r >= 0.3 ? 1 : 0; })(), stageUp: progress.stage > stageAtStart.current } : savedHere;
  useEffect(() => {
    // A result address with nothing to show (a shared link, cleared storage): back to the section's start page.
    if (!started && step === 'result' && !savedHere) navigate(`/quiz/mcq/${section.id}`, { replace: true });
  }, [started, step, savedHere, section.id]);

  const ratio = rightCount / deck.length;
  const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : ratio >= 0.3 ? 1 : 0;

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className={`relative min-h-[80vh] pb-24 pt-1 ${isAr ? 'text-right' : 'text-left'}`}>
      <div className="flex items-center justify-between mb-1.5">
        <button onClick={goBack} className="flex items-center gap-1 text-sm font-bold text-[#931A47] cursor-pointer">
          <ArrowRight className={`w-4 h-4 ${isAr ? '' : 'rotate-180'}`} /> {isAr ? 'رجوع' : 'Back'}
        </button>
        <button onClick={() => setSound((s) => !s)} className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center cursor-pointer" aria-label={isAr ? 'الصوت' : 'Sound'}>
          {sound ? <Volume2 className="w-4 h-4 text-slate-700" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
        </button>
      </div>

      <AnimatePresence mode="wait">
        {!started && step === 'types' && (
          <motion.div key="types" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
            <PointsBalance total={loyalty.total} pending={loyalty.pending} signedIn={!!session.token} egp={loyalty.egp} onOpen={() => go('points')} />
            <h1 className="text-xl font-black text-slate-900">{isAr ? '🎮 اختار نوع اللعبة' : '🎮 Choose the game'}</h1>
            <h2 className="text-base font-black text-slate-800">{isAr ? '🎯 اختيار من متعدد' : '🎯 Multiple choice'}</h2>
            {!isAr && <button type="button" onClick={() => setQuizLang(null)} className="text-xs font-bold text-sky-700 underline cursor-pointer">{quizLang === 'en' ? 'Questions: English — change' : 'Questions: Arabic — change'}</button>}
            <QuizRefillWatcher />
            <LockedSectionsBanner keys={SECTIONS.map((sec) => sec.key)} />
            {SECTIONS.map((sec) => (
              <React.Fragment key={sec.id}>
              <Key3D face={`bg-gradient-to-l ${sec.color}`} faceClassName="px-4 py-3" onActivate={() => go(`mcq/${sec.id}`)}>
                <motion.span animate={{ y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 1.2 }} className="text-4xl leading-none drop-shadow-md">{sec.emoji}</motion.span>
                <span className="flex-1 text-right"><span className="block text-xl font-black leading-tight drop-shadow">{sec.title}</span><SectionProgressLine sec={sec} /></span>
                <span className="text-2xl">◀</span>
              </Key3D>
              <SectionUnlockRow sec={sec} />
              </React.Fragment>
            ))}
          </motion.div>
        )}

        {!started && step === 'types' && (
          <motion.div key="types-more" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 space-y-3">
            <Key3D face="bg-gradient-to-b from-yellow-50 to-yellow-200" textClassName="text-slate-800" faceClassName="px-4 py-3" onActivate={() => go('leaderboard')}>
              <span className="text-4xl leading-none">🏆</span>
              <span className="flex-1 text-right"><span className="block text-xl font-black">{isAr ? 'ترتيب اللاعبين' : 'Leaderboard'}</span><span className="block text-sm font-bold text-slate-600">{isAr ? 'شوف ترتيبك ومين الأوائل' : 'See your place and who is on top'}</span></span>
              <span className="text-2xl">◀</span>
            </Key3D>
            <Key3D face="bg-gradient-to-b from-sky-50 to-sky-200" textClassName="text-slate-800" faceClassName="px-4 py-3" onActivate={() => go('friends')}>
              <span className="text-4xl leading-none">👥</span>
              <span className="flex-1 text-right"><span className="block text-xl font-black">{isAr ? 'ترتيبك وسط صحابك' : 'Your rank among friends'}</span><span className="block text-sm font-bold text-slate-600">{isAr ? 'شوف مين من صحابك بيلعب وانت فين منهم' : 'See which friends play and where you stand'}</span></span>
              <span className="text-2xl">◀</span>
            </Key3D>
            <Key3D face="bg-gradient-to-b from-white to-slate-100" textClassName="text-slate-800" faceClassName="px-4 py-3" onActivate={() => { void refreshHistory(); void refreshLoyalty(); go('history'); }}>
              <span className="text-4xl leading-none">📜</span>
              <span className="flex-1 text-right"><span className="block text-xl font-black">{isAr ? 'سجل اللعب والتقدم' : 'Play history & progress'}</span><span className="block text-sm font-bold text-slate-600">{isAr ? `${plays.length} مرة لعب · المرحلة ${progress.stage} · حليت ${progress.solved.length}` : `${plays.length} plays · stage ${progress.stage} · ${Object.keys(progress.lifetime).length} answered`}</span></span>
              <span className="text-2xl">◀</span>
            </Key3D>
            <Key3D face="bg-gradient-to-b from-fuchsia-50 to-fuchsia-200" textClassName="text-slate-800" faceClassName="px-4 py-3" onActivate={() => { go('moods'); }}>
              <span className="text-4xl leading-none">🎭</span>
              <span className="flex-1 text-right"><span className="block text-xl font-black">{isAr ? 'شاشات النقاط' : 'Points screens'}</span><span className="block text-sm font-bold text-slate-600">{isAr ? '20 شاشة تفاعلية للربح والخسارة' : '20 interactive win and lose screens'}</span></span>
              <span className="text-2xl">◀</span>
            </Key3D>
            <Key3D face="bg-gradient-to-b from-amber-50 to-amber-200" textClassName="text-slate-800" faceClassName="px-4 py-3" onActivate={() => { markBadgesSeen(badges.filter((b) => b.earned)); void refreshLoyalty(); go('badges'); }}>
              <span className="text-4xl leading-none">🏅</span>
              <span className="flex-1 text-right"><span className="block text-xl font-black">{isAr ? 'كل الشارات' : 'All badges'}</span><span className="block text-sm font-bold text-slate-600">{badges.length === 0 ? (isAr ? 'شوف الشارات اللي تقدر تكسبها وهداياها' : 'See the badges you can earn and their gifts') : isAr ? `حصلت على ${badges.filter((b) => b.earned).length} من ${badges.length} شارة` : `You earned ${badges.filter((b) => b.earned).length} of ${badges.length} badges`}</span></span>
              {unseen.length > 0 && <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-black text-white">{unseen.length} {isAr ? 'جديدة' : 'new'}</span>}
              <span className="text-2xl">◀</span>
            </Key3D>
          </motion.div>
        )}

        {!started && step === 'leaderboard' && (
          <motion.div key="leaderboard" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <QuizLeaderboard />
          </motion.div>
        )}

        {!started && step === 'friends' && (
          <motion.div key="friends" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <QuizFriends />
          </motion.div>
        )}

        {!started && step === 'points' && (
          <motion.div key="points" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <PointsGuide />
          </motion.div>
        )}

        {!started && step === 'moods' && (
          <motion.div key="moods" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <PointsGallery selected={moodScore} onSelect={(score) => go(score === null ? 'moods' : `moods/${score}`)} seen={seenScenes} shareFor={(s) => resultShareText(s, null, PLAY_SIZE, sceneFor(s).emoji, section.topic, isAr)} />
          </motion.div>
        )}

        {!started && step === 'badges' && (
          <motion.div key="badges" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
            <h1 className="text-xl font-black text-slate-900">{isAr ? '🏅 كل الشارات' : '🏅 All badges'}</h1>
            {badges.length === 0 && (
              <p className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-sm font-bold text-slate-600">
                {isAr ? 'مقدرناش نحمّل الشارات دلوقتي. اتأكد من الاتصال بالإنترنت وجرّب تاني.' : 'We could not load the badges now. Check your connection and try again.'}
              </p>
            )}
            {badges.length > 0 && !session.token && (
              <p className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs font-bold text-amber-900">
                {isAr ? 'دي كل الشارات اللي تقدر تكسبها وهدية نقاط الولاء لكل واحدة. سجّل بياناتك واعمل كارت العضوية التجريبي المجاني عشان تتسجل شاراتك وتاخد هداياها.' : 'These are all the badges you can earn, with a loyalty-points gift for each. Fill in your details and get the free trial card so your badges are saved and you get the gifts.'}
              </p>
            )}
            {SECTIONS.map((sec) => {
              const mine = badges.filter((b) => b.quiz === sec.key);
              if (mine.length === 0) return null;
              return (
                <div key={sec.id} className="rounded-3xl bg-white border border-slate-200 p-3 shadow-2xs">
                  <h2 className="text-base font-black text-slate-900">{sec.emoji} {sec.title}</h2>
                  {/* Each kind of badge is a ladder: its levels from the lowest threshold up, as the backend lists them. */}
                  {BADGE_KIND_ORDER.map((kind) => {
                    const levels = mine.filter((b) => b.kind === kind).sort((x, y) => x.threshold - y.threshold);
                    if (levels.length === 0) return null;
                    const next = levels.find((b) => !b.earned);
                    return (
                      <div key={kind} className="mt-3 rounded-2xl border border-slate-200 p-2.5">
                        <div className="mb-2 flex items-center justify-between">
                          <p className="text-sm font-black text-slate-900">{BADGE_ICONS[kind]} {(isAr ? BADGE_KIND_TITLES : BADGE_KIND_TITLES_EN)[kind]}</p>
                          <span className="text-xs font-bold text-slate-500">{levels.filter((b) => b.earned).length}/{levels.length} {isAr ? 'مراحل' : 'levels'}</span>
                        </div>
                        <div className="grid grid-cols-5 gap-1.5">
                          {levels.map((b, i) => {
                            const tier = BADGE_TIERS[Math.min(i, BADGE_TIERS.length - 1)];
                            return (
                              <button type="button" key={b.key} onClick={() => setDetail(b)} title={badgeTitle(b, isAr)} className={`cursor-pointer flex flex-col items-center rounded-xl border-2 px-1 py-2 text-center ${b.earned ? tier.earned : 'border-slate-200 bg-slate-50'}`}>
                                <span className={`text-2xl leading-none ${b.earned ? '' : 'grayscale opacity-60'}`}>{b.icon || tier.medal}</span>
                                <span className="mt-1 text-sm font-black text-slate-900" dir="ltr">{b.threshold}</span>
                                <span className="text-[10px] font-bold leading-tight text-slate-500">{b.title || (isAr ? tier.name : tier.nameEn)}</span>
                                {b.reward_points > 0 && <span className="mt-0.5 text-[10px] font-black text-emerald-600" dir="ltr">🎁 +{b.reward_points}</span>}
                                {b.earned && <span className="text-[10px] font-black text-emerald-600">✔</span>}
                              </button>
                            );
                          })}
                        </div>
                        {next && session.token && (
                          <div className="mt-2">
                            <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                              <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, (next.progress / next.threshold) * 100)}%` }} />
                            </div>
                            <p className="mt-0.5 text-[10px] font-bold text-slate-500" dir="ltr">{next.progress}/{next.threshold}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </motion.div>
        )}

        {!started && step === 'history' && (
          <motion.div key="history" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-2.5">
            <h1 className="text-xl font-black text-slate-900">{isAr ? '📜 سجل اللعب' : '📜 Play history'}</h1>

            <div role="tablist" className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1">
              {([['progress', isAr ? '📊 التقدم' : '📊 Progress'], ['log', isAr ? '📜 السجل' : '📜 Log']] as const).map(([id, label]) => (
                <button key={id} type="button" role="tab" aria-selected={histTab === id} onClick={() => setHistTab(id)} className={`rounded-xl py-2 text-sm font-black cursor-pointer ${histTab === id ? 'bg-white text-[#931A47] shadow-2xs' : 'text-slate-500'}`}>{label}</button>
              ))}
            </div>

            {histTab === 'progress' && SECTIONS.map((sec) => <ProgressPanel key={sec.id} sec={sec} />)}

            {histTab === 'log' && log.length === 0 && <p className="rounded-2xl bg-slate-50 p-4 text-center text-sm font-bold text-slate-500">{isAr ? 'لسه لعبتش. العب أول مرة وهتظهر هنا.' : 'You have not played yet. Play your first game and it will show here.'}</p>}
            {histTab === 'log' && log.slice(0, logLimit).map((line) => {
              const when = new Date(line.at).toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
              const tone = line.points >= 0 ? 'bg-emerald-500' : 'bg-red-500';
              const points = line.points > 0 ? `+${line.points}` : `${line.points}`;

              if (line.kind === 'play') {
                return (
                  <div key={line.key} className="flex items-center gap-3 rounded-2xl bg-white border border-slate-200 p-3 shadow-2xs">
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-lg font-black text-white shrink-0 ${tone}`} dir="ltr">{points}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-black text-slate-900 truncate">🎮 {line.title}</p>
                      <p className="text-xs font-semibold text-slate-500">{when}</p>
                      <p className="text-xs font-bold mt-0.5"><span className="text-emerald-600">✅ {line.right} {isAr ? 'صح' : 'right'}</span> <span className="text-red-600">❌ {line.wrong} {isAr ? 'غلط' : 'wrong'}</span>{!line.completed && <span className="text-slate-400"> · {isAr ? 'ماكملتش' : 'unfinished'}</span>}</p>
                    </div>
                    <SyncChip synced={line.synced} signedIn={!!session.token} />
                  </div>
                );
              }

              if (line.kind === 'badge') {
                return (
                  <div key={line.key} className="flex items-center gap-3 rounded-2xl bg-amber-50 border-2 border-amber-300 p-3 shadow-2xs">
                    <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl bg-white shrink-0">{line.icon}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-black text-amber-900">{isAr ? 'شارة:' : 'Badge:'} {line.title}</p>
                      <p className="text-xs font-semibold text-slate-500">{when}</p>
                    </div>
                    {line.points > 0 && <span className="rounded-xl bg-emerald-500 px-2.5 py-1 text-sm font-black text-white" dir="ltr">{points} 🎁</span>}
                    <SyncChip synced={line.synced} signedIn={!!session.token} />
                  </div>
                );
              }

              if (line.kind === 'wallet') {
                return (
                  <div key={line.key} className="flex items-center gap-3 rounded-2xl bg-violet-50 border-2 border-violet-300 p-3 shadow-2xs">
                    <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-lg font-black text-white shrink-0 bg-violet-600" dir="ltr">{points}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-black text-violet-900">{isAr ? '👛 تحويل نقاط للمحفظة' : '👛 Points converted to the wallet'}</p>
                      <p className="text-xs font-semibold text-slate-500">{when}</p>
                    </div>
                    <SyncChip synced={line.synced} signedIn={!!session.token} />
                  </div>
                );
              }

              if (line.kind === 'transfer') {
                return (
                  <div key={line.key} className="flex items-center gap-3 rounded-2xl bg-indigo-50 border-2 border-indigo-300 p-3 shadow-2xs">
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-lg font-black text-white shrink-0 ${tone}`} dir="ltr">{points}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-black text-indigo-900">{line.points < 0 ? (isAr ? '↗️ تحويل نقاط لعضو' : '↗️ Points sent to a member') : isAr ? '↙️ نقاط وصلتك من عضو' : '↙️ Points received from a member'}</p>
                      <p className="text-xs font-semibold text-slate-500">{when}</p>
                    </div>
                    <SyncChip synced={line.synced} signedIn={!!session.token} />
                  </div>
                );
              }

              return (
                <div key={line.key} className="flex items-center gap-3 rounded-2xl bg-sky-50 border-2 border-sky-300 p-3 shadow-2xs">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-lg font-black text-white shrink-0 ${tone}`} dir="ltr">{points}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-black text-sky-900">{isAr ? '🎁 نقاط ولاء من الإدارة' : '🎁 Loyalty points from the admin'}</p>
                    <p className="text-xs font-semibold text-slate-500">{when}</p>
                    {line.note && <p className="text-xs font-bold text-slate-700 mt-0.5">{line.note}</p>}
                  </div>
                  <SyncChip synced={line.synced} signedIn={!!session.token} />
                </div>
              );
            })}
            {histTab === 'log' && log.length > logLimit && <div ref={logEnd} className="h-10 text-center text-xs font-bold text-slate-400">{isAr ? 'بنحمّل أكتر…' : 'Loading more…'}</div>}
          </motion.div>
        )}

        {!started && step === 'intro' && (
          <motion.div key="intro-wrap" exit={{ opacity: 0 }}>
          <PlayableSections sections={SECTIONS} currentId={section.id} onOpen={(id) => go(`mcq/${id}`)} onBack={() => go('')} />
          <motion.div key="intro" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className={`rounded-3xl bg-gradient-to-b ${section.introBg} p-6 text-center text-white shadow-lg overflow-hidden relative`}>
            <motion.div animate={{ y: [0, -22, 0], rotate: [0, 360] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }} className="text-7xl mb-2 inline-block">{section.emoji}</motion.div>
            <h1 className="text-2xl font-black mb-1">{section.introTitle}</h1>
            <p className="text-sm font-semibold text-emerald-50 mb-2">{isAr ? `جاوب على ${PLAY_SIZE} أسئلة واجمع النقاط!` : `Answer ${PLAY_SIZE} questions and collect points!`}</p>
            <p className="text-xs font-bold text-white/90 mb-4">{isAr ? '⚡ كل ما تجاوب أسرع تكسب أكتر:' : '⚡ The faster you answer, the more you earn:'} {QUIZ_SPEED_TIERS.map((t) => `${t.upTo}${isAr ? 'ث' : 's'} = ${t.points}`).join(' · ')}</p>
            <p className="-mt-3 mb-1 text-xs font-bold text-emerald-100">{isAr ? `المرحلة ${progress.stage} · جاوبت ${Object.keys(progress.lifetime).length} سؤال` : `Stage ${progress.stage} · ${Object.keys(progress.lifetime).length} answered`}</p>
            <p className="mb-4 text-xs font-black text-white">{limit.locked ? (isAr ? '🔒 خلصت محاولات النهارده' : '🔒 No plays left today') : playsLeftText(limit.left, isAr)}</p>
            {allDone ? (
              <p className="rounded-2xl bg-white/20 p-4 text-sm font-black">{isAr ? '🏆 جاوبت على كل أسئلة القسم ده! هنزوّد أسئلة جديدة قريب.' : '🏆 You answered every question in this section! New ones are coming soon.'}</p>
            ) : limit.locked ? (
              <LockedPanel title={section.title} msLeft={limit.msLeft} />
            ) : (
              <motion.button whileTap={{ scale: 0.92 }} animate={{ scale: [1, 1.07, 1] }} transition={{ repeat: Infinity, duration: 1.3 }} onClick={() => { if (restart()) beep([523, 659]); }} className="w-full py-4 rounded-2xl bg-amber-400 text-emerald-900 text-xl font-black shadow-[0_6px_0_#b45309] active:translate-y-1 active:shadow-none cursor-pointer">
                {isAr ? 'ابدأ اللعب 🎮' : 'Start playing 🎮'}
              </motion.button>
            )}
          </motion.div>
          </motion.div>
        )}

        {started && !finished && !launching && (
          <motion.div key={`q${index}`} initial={{ opacity: 0, x: -60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 60 }} transition={{ type: 'spring', stiffness: 200, damping: 22 }}>
            <div className="flex items-center gap-2 mb-2">
              <div className="flex-1 h-3 rounded-full bg-slate-200 overflow-hidden">
                <motion.div className="h-full rounded-full bg-gradient-to-l from-amber-400 to-emerald-500" animate={{ width: `${((index + (answered ? 1 : 0)) / deck.length) * 100}%` }} />
              </div>
              <span className="text-xs font-black text-slate-600">{index + 1}/{deck.length}</span>
              <span className={`relative flex items-center gap-1 text-sm font-black ${score < 0 ? 'text-red-600' : 'text-amber-600'}`}>
                <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                <span dir="ltr">{score}</span>
                <AnimatePresence>
                  {answered && (
                    <motion.span key={`delta-${index}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: -26 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }} dir="ltr" className={`absolute -top-1 left-0 text-lg font-black ${correct ? 'text-emerald-500' : 'text-red-500'}`}>
                      {gained > 0 ? `+${gained}` : `${gained}`}
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
            </div>

            {/* The question alone, big and plain (no picture, no box); the time bar runs down right under it. */}
            <div className="relative">
              <AnimatePresence>
                {answered && (
                  <motion.div initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 15 }} className="absolute inset-0 z-30 flex items-center justify-center bg-black/35 pointer-events-none">
                    <div className={`rounded-2xl px-6 py-3 text-center text-3xl font-black text-white shadow-xl ${correct ? 'bg-emerald-500' : timedOut ? 'bg-orange-500' : 'bg-red-500'}`}>
                      {phrase}
                      <span dir="ltr" className="block text-lg mt-0.5">{gained > 0 ? `+${gained}` : `${gained}`}</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black text-white ${difficultyLook(q.difficulty, isAr).pill}`} title={isAr ? `الصعوبة ${q.difficulty} من 10` : `Difficulty ${q.difficulty} of 10`}>
                    {difficultyLook(q.difficulty, isAr).label}
                    <span className="flex gap-px" dir="ltr" aria-hidden>
                      {Array.from({ length: 10 }, (_, n) => (
                        <span key={n} className={`h-2.5 w-1 rounded-sm ${n < q.difficulty ? difficultyLook(q.difficulty, isAr).bar : 'bg-white/25'}`} />
                      ))}
                    </span>
                  </span>
                  {streak >= 2 && <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-orange-500 text-white shrink-0">🔥 {streak}</span>}
                  {/* The time bar sits beside the level, so the four answers always fit on the screen. */}
                  <div className="flex-1 h-3.5 rounded-full bg-slate-200 overflow-hidden" role="progressbar" aria-label={isAr ? 'الوقت' : 'Time'}>
                    <motion.div className="h-full rounded-full" style={{ width: barWidth, backgroundColor: lineColor }} />
                  </div>
                </div>

                <h2 className="text-3xl font-black leading-tight text-slate-900" dir="auto">{q.question}</h2>
              </div>

            <div className="mt-2 grid grid-cols-1 gap-0">
              {q.options.map((opt, i) => {
                const isRight = correct && i === q.correctAnswerIndex;
                const isWrong = answered && i === picked && !correct;
                // A big 3D key: it stands on a slab (the shadow), sinks when pressed and stays down on the chosen answer.
                const slab = design !== 'neon' && design !== 'comic';
                const SLAB_UP = '0px 7px 0px rgba(0,0,0,0.32)';
                const SLAB_DOWN = '0px 0px 0px rgba(0,0,0,0.32)';
                const chosen = answered && i === picked;
                const rest = chosen ? { y: 7, ...(slab ? { boxShadow: SLAB_DOWN } : {}) } : { y: 0, ...(slab ? { boxShadow: SLAB_UP } : {}) };
                return (
                  <motion.button
                    key={i}
                    data-no-click
                    disabled={answered}
                    onPointerDown={() => { if (!answered) playClick(); }}
                    onClick={() => choose(i)}
                    initial={{ opacity: 0, y: 20 }}
                    animate={isWrong ? { opacity: 1, ...rest, x: [0, -26, 26, -22, 22, -16, 16, -9, 9, 0], rotate: [0, -5, 5, -4, 4, -3, 3, -1.5, 1.5, 0], scale: [1, 1.05, 1.05, 1.05, 1.05, 1.03, 1.03, 1.02, 1.02, 1] } : isRight ? { opacity: 1, ...rest, scale: [1, 1.06, 1] } : { opacity: answered ? 0.45 : 1, ...rest, rotate: look.tilt ? (i % 2 ? 1.5 : -1.5) : 0 }}
                    transition={{ delay: answered ? 0 : i * 0.07, duration: isWrong ? 0.8 : answered ? 0.5 : undefined }}
                    whileTap={{ y: 7, ...(slab ? { boxShadow: SLAB_DOWN } : {}), transition: { duration: 0.08 } }}
                    className={`mb-2 flex items-center gap-3 px-3.5 py-3.5 min-h-16 text-2xl leading-snug font-black text-right cursor-pointer border-t-2 border-white/30 ${optionClass(design, i, isRight, isWrong)}`}
                  >
                    <span className="text-3xl shrink-0">{isRight ? '✅' : isWrong ? '❌' : design === 'stadium' ? 'ABCD'[i] : OPTION_SHAPES[i]}</span>
                    <span className="flex-1 font-black [-webkit-text-stroke:0.9px_currentColor] [paint-order:stroke_fill]" dir="auto">{opt}</span>
                  </motion.button>
                );
              })}
            </div>
            </div>

          </motion.div>
        )}

        {view && (finished || (!started && step === 'result')) && (
          <motion.div key="end" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="space-y-3">
            {view.score > 0 && <Confetti />}
            <QuizEndHero score={view.score} total={loyalty.total} play={finished} />
            {/* The other sections, right under the points: the ones with a play left first, the rest with their countdown. */}
            <PlayableSections sections={SECTIONS} currentId={section.id} onOpen={(id) => go(`mcq/${id}`)} onBack={() => go('')} />
            {/* The scene of this result (one of 20), with the button that shares it. */}
            <PointsMood score={view.score} shareText={resultShareText(view.score, view.right, view.total, sceneFor(view.score).emoji, section.topic, isAr)} />

          <div className="rounded-3xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 p-5 text-center shadow-lg">
            <div className="flex justify-center gap-2 mb-3">
              {[1, 2, 3].map((n) => (
                <motion.div key={n} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.3 + n * 0.25, type: 'spring' }}>
                  <Star className={`w-14 h-14 ${n <= view.stars ? 'fill-white text-white' : 'fill-amber-200/40 text-amber-200'}`} />
                </motion.div>
              ))}
            </div>
            <p dir="ltr" className="text-5xl font-black text-white">{view.score} <span className="text-2xl">{isAr ? 'نقطة ولاء' : 'loyalty points'}</span></p>
            <p className="text-sm font-bold text-white/90 mb-4">{isAr ? `${view.right} إجابة صحيحة من ${view.total}` : `${view.right} right answers out of ${view.total}`}</p>

            {view.stageUp && (
              <p className="mb-3 rounded-2xl bg-white/90 px-3 py-2 text-sm font-black text-emerald-700">{isAr ? `🎉 خلصت كل أسئلة القسم! بدأت المرحلة ${progress.stage} بكل الأسئلة من جديد.` : `🎉 You finished every question in this section! Stage ${progress.stage} starts with all the questions again.`}</p>
            )}
            {unseen.length > 0 && (
              <div className="mb-3 rounded-2xl bg-white/90 px-3 py-2 text-sm font-black text-amber-700">
                {isAr ? '🏅 شارة جديدة!' : '🏅 New badge!'}
                {unseen.map((b) => <span key={`${b.quiz}${b.key}`} className="block text-xs">{badgeIcon(b)} {badgeTitle(b, isAr)}{b.reward_points > 0 && <span dir="ltr"> · 🎁 +{b.reward_points} {isAr ? 'نقطة' : 'points'}</span>}</span>)}
              </div>
            )}

            {isMember ? (
              <p className="mb-4 rounded-2xl bg-white/25 px-3 py-2 text-sm font-bold text-white">
                {isAr ? '🎁 رصيد نقاط الولاء في حسابك:' : '🎁 Loyalty points in your account:'} <span dir="ltr">{loyalty.total}</span>
                {loyalty.egp > 0 && <> (≈ <span dir="ltr">{formatEgp(loyalty.egp)}</span> {isAr ? 'جنيه' : 'EGP'})</>}
              </p>
            ) : (
              <div className="mb-4 rounded-2xl bg-white p-4 text-right shadow-md">
                <p className="text-sm font-black text-slate-900">{isAr ? '🎁 احتفظ بنقاطك!' : '🎁 Keep your points!'}</p>
                <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-600">
                  {isAr ? 'النقاط دي محفوظة على موبايلك. املأ بياناتك واعمل كارت العضوية التجريبي المجاني عشان تتسجل في حسابك وتقدر تستفيد بيها بعدين.' : 'These points are saved on your phone. Fill in your details and get the free trial card so they are recorded in your account and you can use them later.'}
                </p>
                <motion.button whileTap={{ scale: 0.95 }} onClick={() => navigate('/card')} className="mt-3 w-full rounded-xl bg-[#931A47] py-3 text-base font-black text-white cursor-pointer">
                  {isAr ? 'املأ بياناتي واحتفظ بنقاطي ➜' : 'Fill in my details and keep my points ➜'}
                </motion.button>
              </div>
            )}

            {allDone ? (
              <p className="mb-2 rounded-2xl bg-white/20 p-3 text-sm font-black text-white">{isAr ? '🏆 جاوبت على كل أسئلة القسم ده!' : '🏆 You answered every question in this section!'}</p>
            ) : limit.locked ? (
              <LockedPanel title={section.title} msLeft={limit.msLeft} />
            ) : (
              <motion.button whileTap={{ scale: 0.93 }} onClick={() => { navigate(`/quiz/mcq/${section.id}`, { replace: true }); void restart(); }} className="w-full py-4 rounded-2xl bg-white text-orange-600 text-lg font-black shadow-[0_5px_0_#c2410c] flex items-center justify-center gap-2 cursor-pointer">
                <RotateCcw className="w-5 h-5" /> {isAr ? 'العب تاني' : 'Play again'} <span className="text-xs font-bold text-orange-400">({isAr ? 'باقي' : 'left:'} {limit.left})</span>
              </motion.button>
            )}
            {!limit.locked && !allDone && <ShareUnlockButton className="mt-3" />}
            <button onClick={() => navigate('/')} className="mt-3 text-sm font-bold text-white/90 underline cursor-pointer">{isAr ? 'الرجوع للرئيسية' : 'Back to home'}</button>
          </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {detail && (
          <motion.div key="badge-detail" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 p-5" onClick={() => setDetail(null)} role="dialog" aria-modal="true">
            <motion.div initial={{ scale: 0.85, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-3xl bg-white p-5 text-center shadow-2xl">
              <div className={`mx-auto flex h-24 w-24 items-center justify-center rounded-full text-6xl ${detail.earned ? 'bg-amber-100' : 'bg-slate-100 grayscale opacity-70'}`}>{badgeIcon(detail)}</div>
              <h2 className="mt-3 text-lg font-black text-slate-900">{badgeTitle(detail, isAr)}</h2>
              <p className="text-xs font-bold text-slate-500">{SECTIONS.find((x) => x.key === detail.quiz)?.emoji} {SECTIONS.find((x) => x.key === detail.quiz)?.title} · {(isAr ? BADGE_KIND_TITLES : BADGE_KIND_TITLES_EN)[detail.kind] ?? detail.kind}</p>
              <div className="mt-3 rounded-2xl bg-slate-50 p-3 text-start">
                <p className="text-xs font-black text-slate-500">{isAr ? 'إزاي تاخدها؟' : 'How to earn it'}</p>
                <p className="mt-1 text-sm font-bold text-slate-800">{badgeHow(detail, isAr)}</p>
              </div>
              {detail.earned ? (
                <p className="mt-3 rounded-xl bg-emerald-50 py-2 text-sm font-black text-emerald-700">✔ {isAr ? 'كسبتها' : 'Earned'}{detail.earned_at ? ` · ${new Date(detail.earned_at).toLocaleDateString(isAr ? 'ar-EG' : 'en-GB', { dateStyle: 'medium' })}` : ''}</p>
              ) : session.token ? (
                <div className="mt-3">
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-amber-400" style={{ width: `${Math.min(100, (detail.progress / detail.threshold) * 100)}%` }} /></div>
                  <p className="mt-1 text-sm font-black text-slate-700" dir="ltr">{detail.progress} / {detail.threshold}</p>
                </div>
              ) : (
                <p className="mt-3 rounded-xl bg-amber-50 p-2 text-xs font-bold text-amber-900">{isAr ? 'اعمل كارت العضوية التجريبي المجاني عشان يتحسب تقدمك وتاخد هداياك.' : 'Get the free trial card so your progress is counted and you get the gifts.'}</p>
              )}
              {detail.reward_points > 0 && <p className="mt-2 text-sm font-black text-emerald-600" dir="ltr">🎁 +{detail.reward_points} {isAr ? 'نقطة هدية' : 'points gift'}</p>}
              <button type="button" onClick={() => setDetail(null)} className="mt-4 w-full cursor-pointer rounded-2xl bg-[#931A47] py-3 text-sm font-black text-white">{isAr ? 'تمام' : 'OK'}</button>
            </motion.div>
          </motion.div>
        )}
        {gift && (
          <motion.div key="badge-gift" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[1001] flex items-center justify-center bg-black/75 p-5" onClick={() => { if (!giftOpened) { setGiftOpened(true); beep([523, 659, 784, 1047, 1319], false, 0.12); } }} role="dialog" aria-modal="true" aria-label={isAr ? 'هدية' : 'Gift'}>
            {!giftOpened ? (
              <motion.div key="box" className="text-center text-white">
                <motion.div animate={{ rotate: [-8, 8, -8], scale: [1, 1.12, 1] }} transition={{ repeat: Infinity, duration: 0.8 }} className="text-[9rem] leading-none">🎁</motion.div>
                <p className="mt-3 text-xl font-black">{isAr ? 'كسبت شارة جديدة!' : 'You won a new badge!'}</p>
                <p className="mt-1 text-sm font-bold text-white/80">{isAr ? 'دوس في أي مكان عشان تفتح الهدية' : 'Tap anywhere to open the gift'}</p>
              </motion.div>
            ) : (
              <motion.div key="open" initial={{ scale: 0.3, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 14 }} onClick={(e) => e.stopPropagation()} className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-gradient-to-b from-amber-300 to-orange-400 p-6 text-center shadow-2xl">
                <Confetti />
                <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-full bg-white text-7xl shadow-lg">{badgeIcon(gift)}</div>
                <h2 className="mt-3 text-2xl font-black text-slate-900">{badgeTitle(gift, isAr)}</h2>
                <p className="mt-1 text-xs font-bold text-slate-800">{badgeHow(gift, isAr)}</p>
                {gift.reward_points > 0 && <p className="mt-3 rounded-2xl bg-white/90 py-2 text-lg font-black text-emerald-600" dir="ltr">🎁 +{gift.reward_points} {isAr ? 'نقطة هدية' : 'bonus points'}</p>}
                <button type="button" onClick={closeGift} className="mt-4 w-full cursor-pointer rounded-2xl bg-slate-900 py-3 text-base font-black text-white">{isAr ? 'تمام، كمّل' : 'Great, continue'}</button>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>{started && launching && <QuizLaunch key="launch" sound={sound} onDone={() => setLaunching(false)} />}</AnimatePresence>
    </div>
  );
};
