import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { usePopupHash } from '../utils/popupHash';

const START_YEAR = 1995;
const OLDEST = 1920;
const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

interface DobPickerProps {
  /** `YYYY-MM-DD` or ''. */
  value: string;
  onChange: (value: string) => void;
  dark?: boolean;
}

/** The month or the year chosen from a grid in a popup, so many are seen at once; it opens scrolled to the current one. */
const GridPopup: React.FC<{ title: string; options: { value: string; label: string; hint?: string }[]; selected: string; focus: string; columns: string; rtl: boolean; closeLabel: string; onPick: (value: string) => void; onClose: () => void }> = ({ title, options, selected, focus, columns, rtl, closeLabel, onPick, onClose }) => {
  const target = useRef<HTMLButtonElement>(null);
  usePopupHash('birth-date-popup');
  useEffect(() => { target.current?.scrollIntoView?.({ block: 'center' }); }, []);

  return createPortal(
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/60 p-4" dir={rtl ? 'rtl' : 'ltr'} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-sm max-h-[80dvh] flex flex-col rounded-3xl bg-white p-3 shadow-2xl">
        <div className="flex items-center justify-between px-1 pb-2">
          <h3 className="text-sm font-black text-slate-900">{title}</h3>
          <button type="button" onClick={onClose} aria-label={closeLabel} data-flat className="p-1.5 text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        <div className={`grid ${columns} gap-2 overflow-y-auto overscroll-contain p-1`}>
          {options.map((o) => (
            <button key={o.value} ref={o.value === focus ? target : undefined} type="button" aria-pressed={o.value === selected} onClick={() => onPick(o.value)}
              className={`min-h-12 rounded-xl border text-sm font-black tabular-nums flex flex-col items-center justify-center cursor-pointer ${o.value === selected ? 'bg-[#941946] border-[#941946] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
              <span>{o.label}</span>
              {o.hint && <span className="text-[10px] font-bold opacity-60">{o.hint}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
};

/**
 * Date of birth without a keyboard: day, month and year each chosen from a popup grid. The year grid
 * opens on 1995 so the member scrolls a few rows instead of thirty years. A date is reported only when day and month are chosen.
 */
export const DobPicker: React.FC<DobPickerProps> = ({ value, onChange, dark }) => {
  const { isAr } = useLanguage();
  const [y0, m0, d0] = value ? value.split('-') : ['', '', ''];
  const [year, setYear] = useState(y0 || String(START_YEAR));
  const [month, setMonth] = useState(m0 ? String(Number(m0)) : '');
  const [day, setDay] = useState(d0 ? String(Number(d0)) : '');

  // The saved value arrives after the profile loads.
  useEffect(() => {
    if (!value) return;
    const [y, m, d] = value.split('-');
    setYear(y);
    setMonth(String(Number(m)));
    setDay(String(Number(d)));
  }, [value]);

  const [popup, setPopup] = useState<'day' | 'month' | 'year' | null>(null);

  const daysInMonth = month ? new Date(Number(year), Number(month), 0).getDate() : 31;

  const commit = (y: string, m: string, d: string) => {
    if (!m || !d) return onChange('');
    const safeDay = Math.min(Number(d), new Date(Number(y), Number(m), 0).getDate());
    onChange(`${y}-${String(m).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`);
  };

  const cls = `w-full px-2 py-2.5 text-xs rounded-xl border focus:outline-none focus:border-[#941946] ${dark ? 'bg-[#1E2330] border-white/[0.08] text-[#F1F5F9]' : 'bg-slate-50 border-slate-200 text-slate-900'}`;
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: thisYear - OLDEST }, (_, i) => thisYear - 1 - i);
  const months = isAr ? MONTHS_AR : MONTHS_EN;

  const trigger = `${cls} flex items-center justify-between gap-1 cursor-pointer`;

  return (
    <div className="grid grid-cols-[1fr_1.6fr_1.2fr] gap-2" dir="ltr">
      <button type="button" data-testid="dob-day" aria-haspopup="dialog" className={trigger} onClick={() => setPopup('day')}>
        <span className="tabular-nums">{day || (isAr ? 'اليوم' : 'Day')}</span>
        <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60" />
      </button>
      <button type="button" data-testid="dob-month" aria-haspopup="dialog" className={trigger} onClick={() => setPopup('month')}>
        <span className="truncate">{month ? months[Number(month) - 1] : isAr ? 'الشهر' : 'Month'}</span>
        <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60" />
      </button>
      <button type="button" data-testid="dob-year" aria-haspopup="dialog" className={trigger} onClick={() => setPopup('year')}>
        <span className="tabular-nums">{year}</span>
        <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60" />
      </button>
      {popup === 'day' && (
        // Seven across, like a calendar, left to right.
        <GridPopup title={isAr ? 'اختار اليوم' : 'Choose the day'} columns="grid-cols-7 !gap-1" rtl={false} closeLabel={isAr ? 'اقفل' : 'Close'}
          options={Array.from({ length: daysInMonth }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} selected={day} focus={day}
          onPick={(d) => { setDay(d); commit(year, month, d); setPopup(null); }} onClose={() => setPopup(null)} />
      )}
      {popup === 'month' && (
        <GridPopup title={isAr ? 'اختار الشهر' : 'Choose the month'} columns="grid-cols-3" rtl={isAr} closeLabel={isAr ? 'اقفل' : 'Close'}
          options={months.map((m, i) => ({ value: String(i + 1), label: m, hint: String(i + 1) }))} selected={month} focus={month}
          onPick={(m) => { setMonth(m); commit(year, m, day); setPopup(null); }} onClose={() => setPopup(null)} />
      )}
      {popup === 'year' && (
        <GridPopup title={isAr ? 'اختار السنة' : 'Choose the year'} columns="grid-cols-4" rtl={isAr} closeLabel={isAr ? 'اقفل' : 'Close'}
          options={years.map((y) => ({ value: String(y), label: String(y) }))} selected={year} focus={year}
          onPick={(y) => { setYear(y); commit(y, month, day); setPopup(null); }} onClose={() => setPopup(null)} />
      )}
    </div>
  );
};
