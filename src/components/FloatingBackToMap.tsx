import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Compass } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

/** The very top of the page, where the map is. */
export const backToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

/**
 * «ارجع للخريطة» fixed above the bottom bar while the reader is down in the list under a map: it takes over from the map's own bar once that
 * has scrolled out of sight, and steps aside when the same button at the end of the list comes into view. Shared by both maps.
 */
export const FloatingBackToMap: React.FC<{ mapBox: React.RefObject<HTMLDivElement | null>; list: React.RefObject<HTMLDivElement | null> }> = ({ mapBox, list }) => {
  const { isAr } = useLanguage();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const check = () => {
      const map = mapBox.current?.getBoundingClientRect();
      const end = list.current?.querySelector('[data-testid="map-back-button"]')?.getBoundingClientRect();
      // Gone under the fixed header (about 80px), and the end-of-list button not on screen.
      setShown(!!map && map.height > 0 && map.bottom < 90 && !(end && end.top < window.innerHeight - 80));
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, [mapBox, list]);

  if (!shown) return null;

  return createPortal(
    <div className="fixed inset-x-0 z-40 flex justify-center pointer-events-none bottom-[calc(5.25rem+env(safe-area-inset-bottom))]">
      <button type="button" data-testid="map-back-floating" onClick={backToTop} className="back-pulse pointer-events-auto h-11 px-6 rounded-full bg-[#941946] text-white text-sm font-black whitespace-nowrap flex items-center gap-2 border-2 border-white cursor-pointer">
        <Compass className="back-pulse-icon w-5 h-5" />
        <span>{isAr ? 'ارجع للخريطة' : 'Back to the map'}</span>
        <span aria-hidden="true">↑</span>
      </button>
    </div>,
    document.body,
  );
};
