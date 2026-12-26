import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useCardSrc } from './useCardSrc';
import type { Beneficiary } from '../types';
import { OfficialDeilarCard } from './OfficialDeilarCard';

interface MembershipCardImageProps {
  number: string;
  /** Drawn locally if the real artwork cannot be loaded. */
  beneficiary: Beneficiary;
  isFlipped: boolean;
  onToggleFlip: () => void;
  className?: string;
  /** False = this card has no back: it never flips (`status.card_has_back`). */
  hasBack?: boolean;
}

/** The member's real card — front and back as rendered by the backend — with the same tap-to-flip as before. */
export const MembershipCardImage: React.FC<MembershipCardImageProps> = ({ number, beneficiary, isFlipped, onToggleFlip, className = '', hasBack = true }) => {
  const [frontReady, setFrontReady] = useState(false);
  const [frontFailed, setFrontFailed] = useState(false);
  const [backFailed, setBackFailed] = useState(false);
  // Front first: the back is only requested once the front has painted (or someone flips early), so the two never compete for the connection.
  const [backWanted, setBackWanted] = useState(false);

  useEffect(() => {
    setFrontReady(false);
    setFrontFailed(false);
    setBackFailed(false);
    setBackWanted(false);
  }, [number]);

  useEffect(() => {
    if (hasBack && (isFlipped || frontReady)) setBackWanted(true);
  }, [hasBack, isFlipped, frontReady]);

  const front = useCardSrc(number, 'front');
  const back = useCardSrc(number, 'back', backWanted);
  useEffect(() => { if (front.failed) setFrontFailed(true); }, [front.failed]);
  useEffect(() => { if (back.failed) setBackFailed(true); }, [back.failed]);

  // No back (switched off, or its picture cannot be had): the card stays on its front instead of turning to an empty face.
  const flips = hasBack && !backFailed;
  const flipped = flips && isFlipped;
  const toggle = flips ? onToggleFlip : () => undefined;

  if (frontFailed) {
    return <OfficialDeilarCard beneficiary={beneficiary} isFlipped={flipped} onToggleFlip={toggle} className={className} />;
  }

  return (
    <div className={`perspective-1000 select-none ${className}`}>
      <div
        onClick={toggle}
        data-testid="member-card"
        {...(flips ? {} : { 'data-no-click': true, 'data-flat': true })}
        className={`relative w-full aspect-[1.62/1] rounded-2xl transition-transform duration-700 transform-style-3d shadow-2xl ${flips ? 'cursor-pointer' : ''} ${flipped ? 'rotate-y-180' : ''}`}
      >
        <div className="absolute inset-0 rounded-2xl overflow-hidden backface-hidden bg-slate-100">
          {!frontReady && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-[#941946] animate-spin" />
            </div>
          )}
          <img
            src={front.src}
            alt="Membership card front"
            decoding="async"
            fetchPriority="high"
            onLoad={() => setFrontReady(true)}
            onError={() => setFrontFailed(true)}
            className="w-full h-full object-contain"
          />
        </div>

        {flips && (
          <div className="absolute inset-0 rounded-2xl overflow-hidden backface-hidden rotate-y-180 bg-slate-100">
            {backWanted && (
              <img
                src={back.src}
                alt="Membership card back"
                decoding="async"
                fetchPriority="low"
                onError={() => setBackFailed(true)}
                className="w-full h-full object-contain"
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
};
