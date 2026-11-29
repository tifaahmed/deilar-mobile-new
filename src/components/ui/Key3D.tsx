import React, { useEffect, useRef, useState } from 'react';
import { playClick } from '../../utils/clickSound';

/** Time the key stays down, then the time it takes to come back up, before what it opens runs (ms). */
export const KEY_DOWN_MS = 170;
export const KEY_UP_MS = 190;

interface Key3DProps {
  /** Tailwind classes for the face colour, e.g. `bg-gradient-to-l from-emerald-500 to-emerald-600`. */
  face: string;
  onActivate: () => void;
  /** Extra classes on the face (padding, text size…). */
  faceClassName?: string;
  /** Text colour of the face (white by default). */
  textClassName?: string;
  /** `sm`: a low key for small buttons (the face rises only a little). */
  size?: 'md' | 'sm';
  className?: string;
  children: React.ReactNode;
}

/**
 * A big 3D key: it rises above a dark base, sinks when pressed (with a click) and comes back up,
 * and only then does `onActivate` run, so the press can be watched.
 */
export const Key3D: React.FC<Key3DProps> = ({ face, onActivate, faceClassName = 'p-5', textClassName = 'text-white', size = 'md', className = '', children }) => {
  const [down, setDown] = useState(false);
  const busy = useRef(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const press = () => {
    if (busy.current) return;
    busy.current = true;
    playClick();
    setDown(true);
    timers.current.push(window.setTimeout(() => setDown(false), KEY_DOWN_MS));
    timers.current.push(window.setTimeout(() => { busy.current = false; onActivate(); }, KEY_DOWN_MS + KEY_UP_MS));
  };

  return (
    <button
      type="button"
      data-no-click
      onClick={press}
      onPointerDown={() => { if (!busy.current) { setDown(true); } }}
      onPointerLeave={() => { if (!busy.current) setDown(false); }}
      onPointerCancel={() => { if (!busy.current) setDown(false); }}
      className={`group relative block w-full ${size === 'sm' ? 'mt-1.5 rounded-2xl' : 'mt-3 rounded-3xl'} bg-black/35 cursor-pointer select-none [-webkit-tap-highlight-color:transparent] ${className}`}
    >
      <span
        className={`flex items-center gap-4 w-full ${size === 'sm' ? 'rounded-2xl' : 'rounded-3xl'} ${textClassName} border-t-2 border-white/60 transition-transform ease-out ${face} ${faceClassName} ${
          down
            ? 'translate-y-0 duration-100 shadow-[inset_0_4px_8px_rgba(0,0,0,0.3)]'
            : size === 'sm' ? '-translate-y-1.5 duration-200 shadow-[0_5px_8px_-4px_rgba(0,0,0,0.45),inset_0_-2px_0_rgba(0,0,0,0.14)]' : '-translate-y-3 duration-200 shadow-[0_10px_16px_-6px_rgba(0,0,0,0.45),inset_0_-4px_0_rgba(0,0,0,0.14)]'
        }`}
      >
        {children}
      </span>
    </button>
  );
};
