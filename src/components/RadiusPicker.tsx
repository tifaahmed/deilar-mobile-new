import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Navigation, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { usePopupHash } from '../utils/popupHash';
import { RADIUS_OPTIONS } from '../utils/widenRadius';

/**
 * The search range of a map: a button showing the chosen distance, which opens a popup over the whole screen with every choice as a big
 * button (instead of the phone's small select list). Shared by both maps. 0 = no limit.
 */
export const RadiusPicker: React.FC<{ id: string; value: number; onChange: (km: number) => void }> = ({ id, value, onChange }) => {
  const { isAr } = useLanguage();
  const [open, setOpen] = useState(false);
  usePopupHash('radius-popup', open);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const label = (km: number) => (km === 0 ? (isAr ? 'الكل' : 'All') : `${km} ${isAr ? 'كيلو' : 'km'}`);
  const title = isAr ? 'نطاق البحث' : 'Search range';

  return (
    <>
      <button
        type="button"
        id={id}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`${title}: ${label(value)}`}
        className="flex items-center gap-0.5 bg-slate-100 hover:bg-slate-200 text-slate-900 text-[11px] font-black rounded-md px-2 py-1 border border-slate-200 whitespace-nowrap cursor-pointer active:scale-95"
      >
        {label(value)}
        <ChevronDown className="w-3 h-3 text-rose-600" />
      </button>

      {open && createPortal(
        <div role="dialog" aria-modal="true" aria-label={title} dir={isAr ? 'rtl' : 'ltr'} data-testid="radius-popup" className="fixed inset-0 z-[1000] flex flex-col bg-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] animate-in fade-in duration-150">
          <div className="flex items-center justify-between gap-3 px-4 py-4 border-b border-slate-100">
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-2"><Navigation className="w-5 h-5 text-[#941946]" />{title}</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label={isAr ? 'إغلاق' : 'Close'} className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"><X className="w-5 h-5" /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <div className="mx-auto grid max-w-md grid-cols-2 gap-3">
              {RADIUS_OPTIONS.map((km) => (
                <button
                  key={km}
                  type="button"
                  aria-pressed={km === value}
                  onClick={() => { setOpen(false); if (km !== value) onChange(km); }}
                  className={`min-h-16 rounded-2xl border-2 text-xl font-black flex items-center justify-center gap-2 cursor-pointer active:scale-95 transition-transform ${km === 0 ? 'col-span-2' : ''} ${km === value ? 'bg-[#941946] border-[#941946] text-white' : 'bg-white border-slate-200 text-slate-800'}`}
                >
                  {km === value && <Check className="w-5 h-5" />}
                  {label(km)}
                </button>
              ))}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
};
