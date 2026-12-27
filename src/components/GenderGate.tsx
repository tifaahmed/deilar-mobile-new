import React, { useEffect, useState } from 'react';
import { fetchProfile } from '../api/auth';

type Gender = 'male' | 'female' | '';

/**
 * Adding a relative needs the member's own gender (the backend refuses without it). Ask the profile before the form is
 * drawn, so nobody fills every field only to be turned down. If the profile cannot be read the form opens as before:
 * the backend stays the judge.
 */
export const GenderGate: React.FC<{ token: string; isAr: boolean; onSetGender: () => void; children: (gender: Gender) => React.ReactNode }> = ({ token, isAr, onSetGender, children }) => {
  const [state, setState] = useState<{ gender: Gender; missing: boolean } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchProfile(token).then(
      (p) => { if (!cancelled) setState({ gender: (p.gender as Gender) || '', missing: !p.gender }); },
      () => { if (!cancelled) setState({ gender: '', missing: false }); },
    );
    return () => { cancelled = true; };
  }, [token]);

  if (state === null) return <p className="p-3 text-[11px] font-bold text-slate-500">{isAr ? 'لحظة…' : 'One moment…'}</p>;
  if (state.missing) {
    return (
      <div data-testid="gender-needed" className="p-3 space-y-2 rounded-2xl bg-amber-50 border border-amber-200">
        <p className="text-[11px] font-bold text-amber-800">{isAr ? 'عشان تضيف أفراد لازم تختار النوع في بياناتك الأول.' : 'Choose your gender in your details before adding relatives.'}</p>
        <button type="button" data-testid="gender-needed-go" onClick={onSetGender} className="px-3.5 py-2 rounded-xl bg-[#941946] text-white text-xs font-bold cursor-pointer">
          {isAr ? 'افتح بياناتي' : 'Open my details'}
        </button>
      </div>
    );
  }
  return <>{children(state.gender)}</>;
};
