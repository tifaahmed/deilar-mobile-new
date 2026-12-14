import React from 'react';
import { WheelDatePicker } from './WheelDatePicker';

interface DobPickerProps {
  /** `YYYY-MM-DD` or ''. */
  value: string;
  onChange: (value: string) => void;
  dark?: boolean;
}

/** Date of birth: one field that opens three spinning wheels (day, month, year). See `WheelDatePicker`. */
export const DobPicker: React.FC<DobPickerProps> = ({ value, onChange, dark }) => (
  <WheelDatePicker testId="dob" dark={dark} value={value} onChange={onChange}
    className={`w-full px-3 py-2.5 text-sm rounded-xl border focus:outline-none focus:border-[#941946] ${dark ? 'bg-[#1E2330] border-white/[0.08] text-[#F1F5F9]' : 'bg-slate-50 border-slate-200 text-slate-900'}`} />
);
