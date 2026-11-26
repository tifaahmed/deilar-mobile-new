import React, { useEffect, useState } from 'react';
import { animate, motion } from 'motion/react';
import { useIsAr } from '../context/LanguageContext';

/** When the coins start flying, and how long the two counters take to move (seconds). */
export const COINS_DELAY_S = 0.7;
export const COUNT_S = 2;
const COINS = 14;
const FLIGHT_S = 0.7;

const Coin: React.FC<{ className?: string }> = ({ className = '' }) => (
  // Drawn, not an emoji: the coin emoji is missing on older phones.
  <span className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-amber-200 bg-gradient-to-br from-yellow-300 to-amber-500 text-sm font-black text-amber-800 shadow-md ${className}`}>★</span>
);

interface QuizEndHeroProps {
  /** Points this play won (0 or less = nothing to fly over). */
  score: number;
  /** The player's balance NOW, this play included. */
  total: number;
  /** True right after a play: the coins fly and the counters move. False (a reload of the result) draws the end state. */
  play: boolean;
}

/**
 * The top of the end-of-game page: «my points» beside «won now», coins flying from the second into the first while one counter
 * climbs and the other runs down to zero. Only a picture: the points were already booked when each answer was given.
 */
export const QuizEndHero: React.FC<QuizEndHeroProps> = ({ score, total, play }) => {
  const isAr = useIsAr();
  const moving = play && score > 0;
  // How many of the won points are still on the «won now» side.
  const [left, setLeft] = useState(moving ? score : 0);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    if (!moving) return;
    const run = animate(score, 0, { delay: COINS_DELAY_S, duration: COUNT_S, ease: 'easeInOut', onUpdate: (v) => setLeft(Math.round(v)) });
    return () => run.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const num = (n: number) => n.toLocaleString('en-US');
  // «My points» is first in reading order (right in Arabic, left in English); the coins fly towards it.
  const from = isAr ? '25%' : '75%';
  const to = isAr ? '75%' : '25%';

  return (
    <div data-testid="quiz-end-hero" className="rounded-3xl bg-gradient-to-b from-indigo-600 to-slate-900 p-4 text-center shadow-lg">
      <motion.h1 initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 12 }} className="mb-3 text-2xl font-black leading-snug text-white" data-testid="quiz-end-title">
        {score > 0
          ? isAr ? `🎉 مبروك! كسبت ${num(score)} نقطة` : `🎉 Congratulations! You won ${num(score)} points`
          : score < 0
            ? isAr ? `خسرت ${num(-score)} نقطة، جرّب تاني 💪` : `You lost ${num(-score)} points, try again 💪`
            : isAr ? 'مكسبتش نقط المرة دي، جرّب تاني 💪' : 'No points this time, try again 💪'}
      </motion.h1>
      <div className="relative grid grid-cols-2 gap-3" dir={isAr ? 'rtl' : 'ltr'}>
        <div className="rounded-2xl bg-white p-3">
          <p className="text-xs font-black text-slate-500">{isAr ? 'نقاطي' : 'My points'}</p>
          <motion.div animate={moving ? { scale: [1, 1.25, 1] } : {}} transition={{ delay: COINS_DELAY_S + FLIGHT_S, duration: 0.25, repeat: 6 }} className="my-1 flex justify-center">
            <Coin />
          </motion.div>
          <p dir="ltr" className="text-3xl font-black tabular-nums text-slate-900 break-all" data-testid="quiz-end-total">{num(total - left)}</p>
        </div>
        <div className="rounded-2xl bg-amber-400 p-3">
          <p className="text-xs font-black text-amber-900">{isAr ? 'كسبت دلوقتي' : 'Won now'}</p>
          <div className="my-1 flex justify-center"><Coin /></div>
          <p dir="ltr" className="text-3xl font-black tabular-nums text-slate-900 break-all" data-testid="quiz-end-won">{left > 0 ? `+${num(left)}` : num(score > 0 ? 0 : score)}</p>
        </div>
        {moving && (
          <div className="pointer-events-none absolute inset-0" aria-hidden data-testid="quiz-end-coins">
            {Array.from({ length: COINS }, (_, i) => (
              <motion.span
                key={i}
                className="absolute -ml-4 -mt-4"
                initial={{ left: from, top: '50%', opacity: 0, scale: 0.6 }}
                animate={{ left: to, top: ['50%', `${i % 2 ? 4 : 18}%`, '50%'], opacity: [0, 1, 1, 0], scale: [0.6, 1.2, 0.8] }}
                transition={{ delay: COINS_DELAY_S + (i * (COUNT_S - FLIGHT_S)) / (COINS - 1), duration: FLIGHT_S, ease: 'easeInOut' }}
              >
                <Coin />
              </motion.span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
