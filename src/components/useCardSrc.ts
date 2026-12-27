import { useEffect, useState } from 'react';
import { cardImageSrc, cardImageUrl } from '../api/auth';
import { getSession } from '../utils/session';

/** The source of one card side; `failed` when this viewer may not (or could not) load it. */
export function useCardSrc(number: string, side: 'front' | 'back', wanted = true): { src: string | undefined; failed: boolean } {
  const direct = !getSession().token;
  const [state, setState] = useState<{ key: string; src?: string; failed: boolean }>({ key: '', failed: false });
  const key = `${number}|${side}`;

  useEffect(() => {
    if (direct || !wanted || !number) return;
    let alive = true;
    cardImageSrc(number, side).then(
      (src) => alive && setState({ key, src, failed: false }),
      () => alive && setState({ key, failed: true }),
    );
    return () => { alive = false; };
  }, [direct, wanted, number, side, key]);

  if (direct) return { src: wanted && number ? cardImageUrl(number, side) : undefined, failed: false };
  return state.key === key ? { src: state.src, failed: state.failed } : { src: undefined, failed: false };
}
