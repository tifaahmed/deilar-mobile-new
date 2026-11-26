import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** How fast the row drifts (px a second): slow enough to read and press. */
const SPEED = 22;
/** After a finger or the mouse leaves the row it waits this long before moving again (ms). */
const RESUME_MS = 2000;
const GAP = 6;

export interface PillItem {
  id: number | null;
  name: string;
}

interface MovingPillsProps {
  items: PillItem[];
  /** The chosen kind: it leaves the moving row and stays still at its start (right in Arabic). null = «all», nothing pinned. */
  selected: number | null;
  onPick: (id: number | null) => void;
}

const look = (on: boolean) => `shrink-0 px-3 py-1.5 rounded-full font-bold whitespace-nowrap transition-colors cursor-pointer ${on ? 'bg-rose-700 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`;

/**
 * The kinds under a map's search box, drifting slowly round and round with no end (the list is repeated as often as needed). It stops
 * under a finger or the mouse, can still be swiped by hand, and keeps the chosen kind pinned at the side. Shared by both maps.
 */
export const MovingPills: React.FC<MovingPillsProps> = ({ items, selected, onPick }) => {
  const pinned = selected === null ? undefined : items.find((i) => i.id === selected);
  const moving = pinned ? items.filter((i) => i.id !== pinned.id) : items;
  const scroller = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLDivElement>(null);
  const [copies, setCopies] = useState(1);
  const restUntil = useRef(0);
  const key = moving.map((i) => `${i.id}:${i.name}`).join('|');

  // Enough copies to fill the row and one more, so the start comes round before the end shows.
  useLayoutEffect(() => {
    const measure = () => {
      const set = first.current?.offsetWidth ?? 0;
      const box = scroller.current?.clientWidth ?? 0;
      setCopies(set > 0 && box > 0 ? Math.ceil(box / (set + GAP)) + 1 : 1);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [key]);

  useEffect(() => {
    const box = scroller.current;
    if (!box || copies < 2 || typeof requestAnimationFrame !== 'function') return;
    // Right-to-left rows scroll towards negative numbers.
    const sign = getComputedStyle(box).direction === 'rtl' ? -1 : 1;
    let at = Math.abs(box.scrollLeft);
    let before = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const passed = Math.min(50, now - before);
      before = now;
      const period = (first.current?.offsetWidth ?? 0) + GAP;
      if (now < restUntil.current) {
        at = Math.abs(box.scrollLeft); // the hand may have moved it
      } else if (period > GAP) {
        at = (at + (SPEED * passed) / 1000) % period;
        box.scrollLeft = sign * at;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [copies, key]);

  const hold = () => { restUntil.current = Number.POSITIVE_INFINITY; };
  const release = () => { restUntil.current = performance.now() + RESUME_MS; };

  return (
    <div className="flex items-center gap-1.5 text-xs">
      {pinned && (
        <button type="button" data-testid="pinned-pill" aria-pressed onClick={() => onPick(pinned.id)} className={`${look(true)} max-w-[45%] truncate ring-2 ring-rose-300`}>
          {pinned.name}
        </button>
      )}
      <div
        ref={scroller}
        data-testid="moving-pills"
        onMouseEnter={hold}
        onMouseLeave={release}
        onTouchStart={hold}
        onTouchEnd={release}
        onTouchCancel={release}
        onWheel={release}
        className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
      >
        {Array.from({ length: copies }, (_, copy) => (
          // The repeats are only there to look endless: hidden from screen readers and the keyboard.
          <div key={copy} ref={copy === 0 ? first : undefined} aria-hidden={copy > 0 || undefined} className="flex shrink-0 items-center gap-1.5">
            {moving.map((item) => (
              <button key={item.id ?? 'all'} type="button" tabIndex={copy > 0 ? -1 : undefined} aria-pressed={selected === item.id} onClick={() => onPick(item.id)} className={look(selected === item.id)}>
                {item.name}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
