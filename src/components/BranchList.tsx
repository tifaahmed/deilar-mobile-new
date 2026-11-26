import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, MessageCircle, Navigation, Phone } from 'lucide-react';
import type { BranchPage, BranchRow } from '../api/types';
import { directionsUrl, formatKm, whatsappNumber } from '../api/adapters';
import { isAbort } from '../api/http';
import { useLanguage } from '../context/LanguageContext';
import { Skeleton } from './ui/Feedback';

// The map library is fetched only for an owner that has branches to place.
const BranchesMap = lazy(() => import('./BranchesMap'));
/** Pages of the map's own request (the backend allows 40 a page); the limit only stops a runaway loop. */
const MAP_MAX_PAGES = 25;

interface BranchListProps {
  /** First page, already delivered with the parent's detail response. */
  first: BranchRow[] | undefined;
  hasMore: boolean;
  loading: boolean;
  /** Fetches page `n` (n >= 2). */
  loadPage: (page: number) => Promise<BranchPage>;
  /** A new owner / position means a new list. */
  resetKey: string;
  /** A branch to scroll to and outline (opened from a map pin). */
  focusId?: number;
  /** Every branch for the map under the list, a big page at a time. No map without it. */
  loadMapPage?: (page: number) => Promise<BranchPage>;
  /** The member's position, shown on that map. */
  me?: { lat: number; lng: number };
}

/** A card of an owner's branches: the first page is free, the rest is one tap each. */
export const BranchList: React.FC<BranchListProps> = ({ first, hasMore, loading, loadPage, resetKey, focusId, loadMapPage, me }) => {
  const { isAr } = useLanguage();
  const [extra, setExtra] = useState<BranchRow[]>([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(hasMore);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setExtra([]);
    setPage(1);
    setMore(hasMore);
    setFailed(false);
  }, [resetKey, first, hasMore]);

  const loadMore = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const res = await loadPage(page + 1);
      setExtra((prev) => [...prev, ...res.branches]);
      setPage((p) => p + 1);
      setMore(res.has_more);
    } catch (e) {
      if (!isAbort(e)) setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const listed = [...(first ?? []), ...extra];

  // ---- The map under the list: every branch, asked for separately so the list keeps its small pages ----------
  const [mapRows, setMapRows] = useState<BranchRow[]>([]);
  const hasAny = !loading && listed.length > 0;
  useEffect(() => {
    setMapRows([]);
    if (!loadMapPage || !hasAny) return;
    let live = true;
    void (async () => {
      try {
        const all: BranchRow[] = [];
        for (let n = 1; n <= MAP_MAX_PAGES && live; n++) {
          const res = await loadMapPage(n);
          all.push(...res.branches);
          if (live) setMapRows([...all]);
          if (!res.has_more) break;
        }
      } catch (e) {
        // The map keeps what arrived (at least the branches already listed).
        if (!isAbort(e)) console.warn('branches map', e);
      }
    })();
    return () => { live = false; };
  }, [resetKey, hasAny]); // eslint-disable-line react-hooks/exhaustive-deps
  const onMap = mapRows.length ? mapRows : listed;

  // ---- The chosen branch, from the map, from the list, or from outside (a pin on the big map) ---------------
  const [pick, setPick] = useState<{ id?: number; from: 'outside' | 'map' | 'list'; n: number }>({ id: focusId, from: 'outside', n: 0 });
  useEffect(() => setPick((p) => ({ id: focusId, from: 'outside', n: p.n + 1 })), [focusId, resetKey]);
  const selected = pick.id;
  // A branch tapped on the map that the list has not loaded yet is shown first, at once.
  const fromMap = selected != null && !listed.some((b) => b.id === selected) ? mapRows.find((b) => b.id === selected) : undefined;
  const branches = fromMap ? [fromMap, ...listed] : listed;
  const focusRef = useRef<HTMLDivElement | null>(null);
  const found = selected != null && branches.some((b) => b.id === selected);

  // The wanted branch may sit on a later page: keep loading until it shows up.
  useEffect(() => {
    if (pick.from === 'outside' && selected != null && !found && more && !busy && !failed && !loading) loadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, found, more, busy, failed, loading, page]);

  useEffect(() => {
    if (found && pick.from !== 'list') focusRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [found, pick.n]); // eslint-disable-line react-hooks/exhaustive-deps

  const chooseInList = (id: number) => setPick((p) => ({ id, from: 'list', n: p.n + 1 }));
  const chooseOnMap = (id: number) => setPick((p) => ({ id, from: 'map', n: p.n + 1 }));
  const canMap = !!loadMapPage && onMap.some((b) => b.lat != null && b.lng != null);

  // Nothing to list (e.g. an online-only store): no empty "Branches" card.
  if (!loading && branches.length === 0) return null;

  return (
    <div className="bg-white rounded-3xl p-4 border border-slate-200/90 shadow-2xs space-y-3">
      <h3 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
        <MapPin className="w-4 h-4 text-[#941946]" />
        <span>{isAr ? 'الفروع' : 'Branches'}</span>
      </h3>

      {loading && (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      )}

      <div className="divide-y divide-slate-100">
        {branches.map((branch) => {
          const dir = directionsUrl(branch.lat, branch.lng, branch.maps_url);
          return (
            <div
              key={branch.id}
              ref={branch.id === selected ? focusRef : undefined}
              data-testid="branch-row"
              {...(canMap && branch.lat != null && branch.lng != null
                ? {
                    role: 'button',
                    tabIndex: 0,
                    'aria-pressed': branch.id === selected,
                    // The call / WhatsApp / directions links keep their own job.
                    onClick: (e: React.MouseEvent) => { if (!(e.target as Element).closest('a')) chooseInList(branch.id); },
                    onKeyDown: (e: React.KeyboardEvent) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); chooseInList(branch.id); } },
                  }
                : {})}
              className={`py-3 flex items-start justify-between gap-3 ${canMap && branch.lat != null ? 'cursor-pointer' : ''} ${branch.id === selected ? 'border-2 border-red-600 bg-red-50 rounded-xl px-3 my-1.5' : ''}`}
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-bold text-slate-900">{[branch.governorate, branch.city].filter(Boolean).join(' - ') || branch.name}</p>
                {(branch.address || branch.area) && (
                  <p className="text-[11px] text-slate-500 leading-relaxed">{[branch.area, branch.address].filter(Boolean).join(isAr ? '، ' : ', ')}</p>
                )}
                {(branch.phone || branch.whatsapp) && (
                  <p dir="ltr" className={`text-[11px] font-mono text-slate-600 ${isAr ? 'text-right' : 'text-left'}`}>
                    {branch.phone}
                    {branch.whatsapp && branch.whatsapp !== branch.phone && <span className="text-[#25D366]">{branch.phone ? ' · ' : ''}WhatsApp {branch.whatsapp}</span>}
                  </p>
                )}
                {branch.distance_km != null && (
                  <p className="text-[11px] font-bold text-rose-700">{isAr ? `المسافة ${formatKm(branch.distance_km, isAr)}` : `${formatKm(branch.distance_km, isAr)} away`}</p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {branch.phone && (
                  <a href={`tel:${branch.phone}`} className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-emerald-600" title={branch.phone}>
                    <Phone className="w-3.5 h-3.5" />
                  </a>
                )}
                {whatsappNumber(branch.whatsapp) && (
                  <a href={`https://wa.me/${whatsappNumber(branch.whatsapp)}`} target="_blank" rel="noreferrer" className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#25D366]" title="WhatsApp">
                    <MessageCircle className="w-3.5 h-3.5" />
                  </a>
                )}
                {dir && (
                  <a href={dir} target="_blank" rel="noreferrer" className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-rose-700">
                    <Navigation className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {more && (
        <button
          onClick={loadMore}
          disabled={busy}
          className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
        >
          {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{failed ? (isAr ? 'التحميل فشل — جرّب تاني' : 'Failed - retry') : isAr ? 'اعرض فروع أكتر' : 'Show more branches'}</span>
        </button>
      )}

      {canMap && (
        <Suspense fallback={<Skeleton className="h-80 w-full" />}>
          <BranchesMap branches={onMap} me={me} selected={selected} centreOn={pick.from === 'list' ? pick.n : 0} onPick={chooseOnMap} />
        </Suspense>
      )}
    </div>
  );
};
