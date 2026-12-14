import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { usePopupHash } from '../utils/popupHash';

const ITEM = 40; // px, one row of a wheel
const ROWS = 5; // visible rows
const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const pad = (n: number) => String(n).padStart(2, '0');
const daysIn = (y: number, m: number) => new Date(y, m, 0).getDate();

/** One spinning column: scroll-snap rows, the one in the middle is the choice. Tapping a row brings it to the middle. */
const Wheel: React.FC<{ label: string; items: string[]; index: number; onIndex: (i: number) => void; testId: string; width: string }> = ({ label, items, index, onIndex, testId, width }) => {
  const box = useRef<HTMLDivElement>(null);

  // Put the chosen row in the middle whenever the choice changed from outside the scroll (first open, a day cut to the month's length, a tap).
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (Math.round(el.scrollTop / ITEM) !== index) el.scrollTo?.({ top: index * ITEM });
    if (!el.scrollTo) el.scrollTop = index * ITEM;
  }, [index, items.length]);

  return (
    <div
      ref={box}
      role="listbox"
      aria-label={label}
      data-testid={testId}
      className={`${width} overflow-y-scroll overscroll-contain snap-y snap-mandatory no-scrollbar relative z-10`}
      style={{ height: ITEM * ROWS, paddingBlock: ITEM * Math.floor(ROWS / 2), scrollbarWidth: 'none', WebkitMaskImage: 'linear-gradient(transparent, #000 30%, #000 70%, transparent)', maskImage: 'linear-gradient(transparent, #000 30%, #000 70%, transparent)' }}
      onScroll={(e) => {
        const i = Math.max(0, Math.min(items.length - 1, Math.round(e.currentTarget.scrollTop / ITEM)));
        if (i !== index) onIndex(i);
      }}
    >
      {items.map((t, i) => {
        const far = Math.abs(i - index);
        return (
          <button
            key={t + i}
            type="button"
            role="option"
            aria-selected={i === index}
            aria-label={t}
            data-flat
            data-no-click
            onClick={() => onIndex(i)}
            className={`w-full snap-center flex items-center justify-center tabular-nums cursor-pointer ${i === index ? 'text-slate-900 font-black text-xl' : far === 1 ? 'text-slate-400 text-lg' : 'text-slate-300 text-base'}`}
            style={{ height: ITEM }}
          >
            {t}
          </button>
        );
      })}
    </div>
  );
};

interface WheelDatePickerProps {
  /** `YYYY-MM-DD` or ''. */
  value: string;
  onChange: (value: string) => void;
  /** Field look; the caller passes its own so the button matches the form around it. */
  className?: string;
  dark?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  /** Year the wheels open on when there is no value yet. */
  defaultYear?: number;
  oldestYear?: number;
  /** Latest allowed day, `YYYY-MM-DD`; default today. */
  max?: string;
  testId?: string;
  placeholder?: string;
}

export const WheelDatePicker: React.FC<WheelDatePickerProps> = ({ value, onChange, className, dark, disabled, invalid, defaultYear = 1995, oldestYear = 1920, max, testId = 'date', placeholder }) => {
  const { isAr } = useLanguage();
  const [open, setOpen] = useState(false);
  const months = isAr ? MONTHS_AR : MONTHS_EN;
  const today = new Date();
  const maxStr = max || `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  const [maxY, maxM, maxD] = maxStr.split('-').map(Number);

  const shown = value
    ? (() => { const [y, m, d] = value.split('-').map(Number); return `${d} ${months[m - 1]} ${y}`; })()
    : (placeholder ?? (isAr ? 'اختار التاريخ' : 'Choose date'));

  const base = className ?? `w-full px-3 py-2.5 text-sm rounded-xl border ${dark ? 'bg-[#181B26] border-white/[0.08] text-[#F1F5F9]' : 'bg-white border-slate-200 text-slate-900'}`;
  const bad = invalid ? ' !border-red-500 !bg-red-50 ring-1 ring-red-400 !text-red-900' : '';

  return (
    <>
      <button type="button" data-testid={testId} aria-haspopup="dialog" aria-invalid={invalid || undefined} disabled={disabled} onClick={() => setOpen(true)}
        className={`${base}${bad} flex items-center justify-between gap-2 text-start cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed`}>
        <span className={`tabular-nums ${value ? '' : 'opacity-60'}`}>{shown}</span>
        <CalendarDays className="w-4 h-4 shrink-0 opacity-60" />
      </button>
      {open && (
        <WheelsPopup
          value={value} defaultYear={defaultYear} oldestYear={oldestYear} maxY={maxY} maxM={maxM} maxD={maxD} months={months} isAr={isAr} testId={testId}
          onCancel={() => setOpen(false)}
          onDone={(v) => { onChange(v); setOpen(false); }}
        />
      )}
    </>
  );
};

const WheelsPopup: React.FC<{ value: string; defaultYear: number; oldestYear: number; maxY: number; maxM: number; maxD: number; months: string[]; isAr: boolean; testId: string; onCancel: () => void; onDone: (v: string) => void }> = ({ value, defaultYear, oldestYear, maxY, maxM, maxD, months, isAr, testId, onCancel, onDone }) => {
  usePopupHash('birth-date-popup');
  const startYear = Math.min(maxY, Math.max(oldestYear, defaultYear));
  const [y0, m0, d0] = value ? value.split('-').map(Number) : [startYear, 1, 1];
  const [year, setYear] = useState(y0);
  const [month, setMonth] = useState(m0);
  const [day, setDay] = useState(d0);

  const years: number[] = [];
  for (let y = oldestYear; y <= maxY; y++) years.push(y);
  const dayCount = daysIn(year, month);
  const safeDay = Math.min(day, dayCount);

  // The date can never be after the latest allowed day.
  const clamp = (y: number, m: number, d: number): [number, number, number] => {
    if (y > maxY || (y === maxY && (m > maxM || (m === maxM && d > maxD)))) return [maxY, maxM, maxD];
    return [y, m, d];
  };

  const set = (y: number, m: number, d: number) => {
    const [cy, cm, cd] = clamp(y, m, Math.min(d, daysIn(y, m)));
    setYear(cy); setMonth(cm); setDay(cd);
  };

  return createPortal(
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/60 p-4" dir="ltr" onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div role="dialog" aria-modal="true" aria-label={isAr ? 'اختار التاريخ' : 'Choose date'} className="w-full max-w-sm rounded-3xl bg-white p-4 shadow-2xl text-slate-900">
        <h3 className="text-center text-lg font-black pb-2">{isAr ? 'اختار التاريخ' : 'Choose Date'}</h3>
        <div className="relative flex items-center justify-between gap-2 px-2">
          {/* the band behind the chosen row */}
          <div className="absolute inset-x-0 pointer-events-none rounded-xl bg-slate-100" style={{ height: ITEM, top: '50%', transform: 'translateY(-50%)' }} />
          <Wheel testId={`${testId}-day`} label={isAr ? 'اليوم' : 'Day'} width="w-[22%]" index={safeDay - 1} items={Array.from({ length: dayCount }, (_, i) => String(i + 1))} onIndex={(i) => set(year, month, i + 1)} />
          <Wheel testId={`${testId}-month`} label={isAr ? 'الشهر' : 'Month'} width="w-[40%]" index={month - 1} items={months} onIndex={(i) => set(year, i + 1, safeDay)} />
          <Wheel testId={`${testId}-year`} label={isAr ? 'السنة' : 'Year'} width="w-[28%]" index={years.indexOf(year)} items={years.map(String)} onIndex={(i) => set(years[i], month, safeDay)} />
        </div>
        <div className="grid grid-cols-2 gap-2 pt-3" dir={isAr ? 'rtl' : 'ltr'}>
          <button type="button" data-flat onClick={onCancel} className="py-2.5 rounded-xl bg-slate-100 text-slate-700 text-sm font-black cursor-pointer">{isAr ? 'إلغاء' : 'Cancel'}</button>
          <button type="button" data-testid={`${testId}-done`} data-flat onClick={() => onDone(`${year}-${pad(month)}-${pad(safeDay)}`)} className="py-2.5 rounded-xl bg-[#941946] text-white text-sm font-black cursor-pointer">{isAr ? 'تمام' : 'Done'}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
