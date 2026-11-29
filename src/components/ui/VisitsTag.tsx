import React from 'react';
import { Eye } from 'lucide-react';
import { useIsAr } from '../../context/LanguageContext';

/** How many times a place's page was opened (the backend's counter), as a small tag over its picture. Nothing from an older backend. */
export const VisitsTag: React.FC<{ visits?: number; className?: string }> = ({ visits, className = '' }) => {
  const isAr = useIsAr();
  if (visits === undefined) return null;
  return (
    <span data-testid="visits-tag" title={isAr ? 'عدد الزيارات' : 'Visits'} aria-label={isAr ? `${visits} زيارة` : `${visits} visits`} className={`pointer-events-none flex items-center gap-0.5 rounded-md bg-slate-900/80 px-1.5 py-0.5 text-[9px] font-black text-white ${className}`}>
      <Eye className="w-3 h-3" aria-hidden="true" />
      {visits.toLocaleString('en-US')}
    </span>
  );
};
