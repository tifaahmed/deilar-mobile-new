import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useIsAr } from '../context/LanguageContext';

/** The length the backend accepts for a new sign-in password (`MemberPassword::MIN` / `MAX`). */
export const PASSWORD_MIN = 4;
export const PASSWORD_MAX = 12;

export const passwordRuleText = (isAr: boolean) =>
  isAr
    ? `كلمة السر من ${PASSWORD_MIN} لـ ${PASSWORD_MAX} حرف أو رقم.`
    : `The password must be ${PASSWORD_MIN} to ${PASSWORD_MAX} characters.`;

interface Props {
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  placeholder: string;
  className: string;
  autoFocus?: boolean;
  invalid?: boolean;
  testId?: string;
}

/** A password box with a show / hide eye: typed on a phone, people need to check what they wrote. */
export const PasswordInput: React.FC<Props> = ({ value, onChange, autoComplete, placeholder, className, autoFocus, invalid, testId = 'password-input' }) => {
  const isAr = useIsAr();
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  // A NEW password is drawn as dots without `type="password"`, so Google never offers to make one up over the buttons.
  const choosing = autoComplete === 'new-password';
  const masked = choosing && typeof CSS !== 'undefined' && !!CSS.supports?.('-webkit-text-security', 'disc');

  return (
    <div className="relative" dir="ltr">
      <input
        type={shown || masked ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} maxLength={choosing ? PASSWORD_MAX : 72} dir="ltr"
        style={masked && !shown ? ({ WebkitTextSecurity: 'disc' } as React.CSSProperties) : undefined}
        autoComplete={choosing ? 'off' : autoComplete} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoFocus={autoFocus} aria-invalid={invalid}
        placeholder={placeholder} data-testid={testId} className={`${className} !pr-11 !pl-3 !text-left`}
      />
      <button type="button" onClick={() => setShown((s) => !s)} aria-label={shown ? (isAr ? 'خبّي كلمة السر' : 'Hide password') : isAr ? 'ورّيني كلمة السر' : 'Show password'} data-no-delay data-flat
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 cursor-pointer">
        <Icon className="w-5 h-5" />
      </button>
    </div>
  );
};
