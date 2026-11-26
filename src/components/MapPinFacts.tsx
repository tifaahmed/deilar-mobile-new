import React from 'react';
import { MapPin as PinIcon } from 'lucide-react';
import type { MapPin } from '../api/types';
import { formatKm } from '../api/adapters';
import { useLanguage } from '../context/LanguageContext';

/**
 * The words of one place in the list under a map, laid out like the card that opens on the map: name, distance • city - governorate,
 * then the kind and the red discount tag. Shared by both maps. City and governorate are never cut.
 */
export const MapPinFacts: React.FC<{ pin: MapPin }> = ({ pin }) => {
  const { isAr } = useLanguage();
  const place = [pin.city, pin.governorate].filter(Boolean).join(' - ');
  const kind = pin.type_name ?? (pin.category_names ?? []).join(' · ');
  const percent = pin.discount ?? pin.offer_to ?? null;
  const range = pin.discount == null && pin.offer_from != null && pin.offer_from !== pin.offer_to ? `${pin.offer_from}–` : '';

  return (
    <div className="min-w-0 flex-1">
      <span className="block text-xs sm:text-sm font-bold text-slate-900 break-words">{pin.name}</span>
      {(pin.distance_km != null || place) && (
        <span className="mt-0.5 flex items-center gap-1.5 flex-wrap text-[11px] text-slate-500">
          {pin.distance_km != null && <span className="font-bold text-rose-700 flex items-center gap-0.5 shrink-0"><PinIcon className="w-3.5 h-3.5" />{formatKm(pin.distance_km, isAr)}</span>}
          {pin.distance_km != null && place && <span>•</span>}
          {place && <span className="break-words">{place}</span>}
        </span>
      )}
      {(kind || percent != null) && (
        <span className="mt-1 flex items-center gap-1.5 flex-wrap">
          {kind && <span className="text-[10px] font-bold text-slate-600">{kind}</span>}
          {percent != null && percent > 0 && <span className="text-[10px] font-bold text-white bg-rose-600 px-2 py-0.5 rounded-md shrink-0">{isAr ? `خصم ${range}${percent}%` : `${range}${percent}% OFF`}</span>}
        </span>
      )}
    </div>
  );
};
