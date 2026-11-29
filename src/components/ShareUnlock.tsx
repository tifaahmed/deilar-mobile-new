import React from 'react';
import { Gift } from 'lucide-react';
import { navigate } from '../router';
import { useIsAr } from '../context/LanguageContext';
import { useSession } from '../utils/session';
import { useShareRefillsLeft } from '../utils/quizLimit';
import { requestAccess } from '../utils/accessEvents';

/**
 * The way back into a quiz whose daily plays are used up: goes to the invite screen. The extra play comes when a friend REGISTERS
 * with the code (the backend decides); tapping share earns nothing. The "already used" note shows only if the backend reports
 * `share_refills_left_today` = 0 (it sends the figure only while an admin has the share refill switched on). A guest signs in first.
 */
export const ShareUnlockButton: React.FC<{ className?: string }> = ({ className = '' }) => {
  const isAr = useIsAr();
  const { token } = useSession();
  const left = useShareRefillsLeft();
  // A guest has no referral code yet: the button is still there and opens sign-in first (the code needs a card).
  if (token && left === 0) {
    return (
      <p role="status" data-testid="quiz-share-used" className={`rounded-xl bg-slate-50 p-2 text-xs font-bold text-slate-600 ${className}`}>
        {isAr ? 'استخدمت فتح المحاولات بالمشاركة النهارده. هتقدر تفتحها تاني بكرة.' : "You already unlocked plays by sharing today. You can do it again tomorrow."}
      </p>
    );
  }

  return (
    <button type="button" dir={isAr ? 'rtl' : 'ltr'} onClick={() => (token ? navigate('/account/invite') : requestAccess('choose'))} data-testid="quiz-share-unlock" className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-3 text-sm font-black text-white shadow-md ${className}`}>
      <Gift className="h-4 w-4 shrink-0" />
      {token ? (isAr ? 'ادعي صاحبك: لما يسجّل بكودك تتفتحلك محاولة كمان' : 'Invite a friend: you get another play when they sign up with your code') : isAr ? 'سجّل وادعي صاحبك: لما يسجّل بكودك تتفتحلك محاولة كمان' : 'Sign in and invite a friend to get another play'}
    </button>
  );
};
