import React, { useState } from 'react';
import { Loader2, Navigation } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { requestNearMe, useSharedPoint } from '../utils/gps';

/** The only way the app reads the device location (Apple 2.5.19). */
export const NearMeButton: React.FC = () => {
  const { isAr } = useLanguage();
  const point = useSharedPoint();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const tap = async () => {
    setBusy(true);
    setFailed(false);
    const p = await requestNearMe();
    setBusy(false);
    setFailed(!p);
  };

  return (
    <div className="space-y-1">
      <button type="button" data-testid="near-me" onClick={tap} disabled={busy} aria-pressed={!!point} className={`w-full flex items-center justify-center gap-2 rounded-xl border py-2 text-xs font-black cursor-pointer disabled:opacity-60 ${point ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-amber-300 bg-amber-50 text-slate-900'}`}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Navigation className="w-4 h-4" />}
        {point ? (isAr ? 'بنرتّب حسب مكانك (دوس للتحديث)' : 'Sorted by your location (tap to refresh)') : isAr ? 'قريب مني' : 'Near me'}
      </button>
      {failed && <p role="alert" className="text-[11px] font-bold text-rose-700">{isAr ? 'مقدرناش نحدد مكانك. اسمح بالموقع من إعدادات الموبايل وجرّب تاني.' : 'Could not get your location. Allow it in the phone settings and try again.'}</p>}
    </div>
  );
};
