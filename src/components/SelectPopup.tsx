import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, X } from 'lucide-react';
import { usePopupHash } from '../utils/popupHash';

interface Option { value: string; label: string }

const Sheet: React.FC<{ title: string; options: Option[]; value: string; closeLabel: string; onPick: (v: string) => void; onClose: () => void; testId: string }> = ({ title, options, value, closeLabel, onPick, onClose, testId }) => {
  usePopupHash('select-popup');
  return createPortal(
    <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/60 p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-sm max-h-[80dvh] flex flex-col rounded-3xl bg-white p-3 shadow-2xl text-slate-900">
        <div className="flex items-center justify-between px-1 pb-2">
          <h3 className="text-sm font-black">{title}</h3>
          <button type="button" onClick={onClose} aria-label={closeLabel} data-flat className="p-1.5 text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        <div role="listbox" aria-label={title} className="overflow-y-auto overscroll-contain space-y-1.5 p-1">
          {options.map((o) => (
            <button key={o.value} type="button" role="option" aria-selected={o.value === value} data-testid={`${testId}-${o.value}`} onClick={() => onPick(o.value)}
              className={`w-full min-h-12 px-3 rounded-xl border text-sm font-black flex items-center justify-between cursor-pointer ${o.value === value ? 'bg-[#941946] border-[#941946] text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
              <span>{o.label}</span>
              {o.value === value && <Check className="w-4 h-4" />}
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
};

/** A choice list shown as a popup instead of the phone's own select. Every option, the first included, can be picked again at any time. */
export const SelectPopup: React.FC<{ value: string; options: Option[]; onChange: (v: string) => void; title: string; closeLabel: string; className: string; testId?: string }> = ({ value, options, onChange, title, closeLabel, className, testId = 'select' }) => {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <>
      <button type="button" data-testid={testId} aria-haspopup="dialog" onClick={() => setOpen(true)} className={`${className} flex items-center justify-between gap-2 text-start cursor-pointer`}>
        <span className="truncate">{current?.label ?? ''}</span>
        <ChevronDown className="w-4 h-4 shrink-0 opacity-60" />
      </button>
      {open && <Sheet title={title} options={options} value={value} closeLabel={closeLabel} testId={testId} onPick={(v) => { onChange(v); setOpen(false); }} onClose={() => setOpen(false)} />}
    </>
  );
};
