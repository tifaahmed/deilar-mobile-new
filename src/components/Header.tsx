import React, { lazy, Suspense } from 'react';
import { MapPin, PackageSearch, ShoppingCart } from 'lucide-react';
import { placeName } from '../utils/geo';
import { isAwaitingDelivery, useStoredOrders } from '../utils/orders';
import { Link } from '../router';
import { useArea } from '../utils/area';
import { useSession } from '../utils/session';
const AreaModal = lazy(() => import('./AreaModal').then((m) => ({ default: m.AreaModal })));
import { DeilarLogo } from './DeilarLogo';
import { useLanguage } from '../context/LanguageContext';

interface HeaderProps {
  currentLocationName: string;
  /** Where the visitor is now; the popup ranks governorates and cities by distance from it. */
  currentPoint: { lat: number; lng: number };
  cartCount?: number;
  onOpenCart?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentLocationName,
  currentPoint,
  cartCount = 0,
  onOpenCart,
}) => {
  const [isVisible, setIsVisible] = React.useState(true);
  const { language, brandName, t, isAr } = useLanguage();
  const area = useArea();
  // The header names the person (first name only); the marker beside it opens the location popup.
  const session = useSession();
  const firstName = (session.name ?? '').trim().split(/\s+/)[0];
  const ordersCount = useStoredOrders().filter(isAwaitingDelivery).length;

  const [showCityPopup, setShowCityPopup] = React.useState(false);
  // One thing only, with or without a saved area: the popup that changes the governorate and the city. Never a dropdown.
  const openLocation = () => setShowCityPopup(true);
  const areaLabel = area ? [area.governorate.name, area.city?.name].filter(Boolean).join(' - ') : placeName(currentLocationName, isAr);

  // Dynamic Scroll Direction Detection:
  // - Scroll DOWN -> Hide header smoothly
  // - Scroll UP or near top -> Show header smoothly
  React.useEffect(() => {
    let lastScrollY = window.scrollY;

    const handleScroll = () => {
      const currentScrollY = window.scrollY;

      // At top of page: always visible
      if (currentScrollY < 40) {
        setIsVisible(true);
        lastScrollY = currentScrollY;
        return;
      }

      const diff = currentScrollY - lastScrollY;
      if (Math.abs(diff) > 10) {
        if (diff > 0) {
          // Scrolling DOWN -> Hide header
          setIsVisible(false);
        } else {
          // Scrolling UP -> Show header
          setIsVisible(true);
        }
        lastScrollY = currentScrollY;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', handleScroll, { capture: true });
  }, []);

  return (
    <header
      className={`sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs transition-transform duration-300 ease-out ${
        isVisible ? 'translate-y-0' : '-translate-y-full pointer-events-none'
      }`}
    >
      <div className="max-w-6xl mx-auto px-3.5 py-2 flex items-center justify-between gap-2.5">
        {/* Brand Lockup with Official Deilar Ticket Logo */}
        <Link to={{ tab: 'home' }} aria-label={brandName} className="flex items-center gap-2 cursor-pointer">
          <DeilarLogo className="h-8 sm:h-9 w-auto" />
          {/* The name gives way to the logo on narrow phones, where the area and cart buttons need the room. */}
          <div className="hidden min-[400px]:block">
            <div className="flex items-center gap-1.5">
              <span className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight whitespace-nowrap">
                {brandName}
              </span>
            </div>
            <p className="text-[10px] text-slate-500 font-medium hidden xs:block">
              {t('tagline')}
            </p>
          </div>
        </Link>

        {/* Middle: Geographic Location Selector */}
        <div>
          {firstName ? (
            <div className="flex items-center gap-1.5">
              <span className="max-w-[6.875rem] sm:max-w-[8.75rem] truncate text-sm font-extrabold text-slate-900">
                <span className="hidden sm:inline font-semibold text-slate-500">{isAr ? 'أهلاً ' : 'Hi '}</span>
                {firstName}
              </span>
              <button
                type="button"
                onClick={openLocation}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200/70 border border-slate-200/60 transition-colors cursor-pointer"
                title={t('selectLocationPrompt')}
                aria-label={t('selectLocationPrompt')}
              >
                <MapPin className="w-4 h-4 text-[#931A47]" />
              </button>
            </div>
          ) : (
            <button
              onClick={openLocation}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/70 rounded-full transition-colors border border-slate-200/60 cursor-pointer"
              title={t('selectLocationPrompt')}
            >
              <MapPin className="w-3.5 h-3.5 text-[#931A47] shrink-0" />
              <span className="max-w-[6.875rem] sm:max-w-[8.75rem] truncate text-[11px] font-semibold">{areaLabel}</span>
            </button>
          )}
        </div>

        {/* Right Actions: Cart & Frame Toggle */}
        <div className="flex items-center gap-1.5">
          <Link
            to={{ orders: { code: null } }}
            className="relative p-2 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-800 rounded-full transition-all border border-slate-200/80 cursor-pointer"
            title={isAr ? 'طلباتي' : 'My orders'}
            aria-label={isAr ? 'طلباتي' : 'My orders'}
          >
            <PackageSearch className="w-4 h-4 text-slate-700" />
            {ordersCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-amber-400 text-slate-900 text-[10px] font-bold rounded-full flex items-center justify-center">{ordersCount}</span>
            )}
          </Link>

          {onOpenCart && (
            <button
              onClick={onOpenCart}
              className="relative p-2 bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-800 rounded-full transition-all border border-slate-200/80 cursor-pointer"
              title={t('cart')}
            >
              <ShoppingCart className="w-4 h-4 text-slate-700" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#931A47] text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-scale-in">
                  {cartCount}
                </span>
              )}
            </button>
          )}
        </div>
      </div>
      {showCityPopup && (
        <Suspense fallback={null}>
          <AreaModal lat={(area?.point ?? currentPoint).lat} lng={(area?.point ?? currentPoint).lng} allGovernorates onClose={() => setShowCityPopup(false)} />
        </Suspense>
      )}
    </header>
  );
};
