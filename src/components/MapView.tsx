import { useFab } from '../utils/floatingFabs';
import { MapListHandle } from './MapListHandle';
import { useFitMapHeight } from '../hooks/useFitMapHeight';
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { createPortal } from 'react-dom';
import { SlidersHorizontal, MapPin, Navigation, Phone, Search, X, List, Compass, Loader2, Percent, Eye, Clock } from 'lucide-react';
import type { SortKey } from '../router';
import type { FacilityCard, MapPin as Pin } from '../api/types';
import { api, PATHS } from '../api/endpoints';
import { directionsUrl, formatKm, roundCoord } from '../api/adapters';
import { useApi } from '../hooks/useApi';
import { radiusToTryNext } from '../utils/widenRadius';
import { placeName } from '../utils/geo';
import { useDebounced } from '../hooks/useDebounced';
import { usePaged } from '../hooks/usePaged';
import { isAbort } from '../api/http';
import { useFacilityTypes } from '../hooks/useCatalog';
import { useArea } from '../utils/area';
import { getSavedGps } from '../utils/gps';
import { usePopupHash } from '../utils/popupHash';
import { fetchLocations, fetchNearestAreas, searchDirectory, type Locations, type SearchGroup } from '../api/endpoints';
import { useLanguage } from '../context/LanguageContext';
import { ErrorState, ListSkeleton, LoadMore } from './ui/Feedback';
import { Thumb } from './ui/Thumb';
import { VisitsTag } from './ui/VisitsTag';
import { NearMeButton } from './NearMeButton';
import { openReferProvider } from './ReferProviderButton';
import { pinLabelHtml } from '../utils/pinLabel';
import { declutterPinLabels } from '../utils/pinDeclutter';
import { createClusterMotion, type DrawnGroup } from '../utils/clusterMotion';
import { MapPinFacts } from './MapPinFacts';
import { RadiusPicker } from './RadiusPicker';
import { MovingPills } from './MovingPills';
import { backToTop, FloatingBackToMap } from './FloatingBackToMap';

interface MapViewProps {
  userLocation: { lat: number; lng: number; name: string };
  view: 'map' | 'list';
  onViewChange: (view: 'map' | 'list') => void;
  selectedTypeId: number | null;
  onSelectType: (typeId: number | null) => void;
  /** Search range in km (0 = everywhere); kept in the URL by the caller. */
  radius: number;
  onRadiusChange: (radius: number) => void;
  /** List order; kept in the URL by the caller. */
  sort: SortKey | null;
  onSortChange: (sort: SortKey | null) => void;
  /** Clears type, range and order in one navigation (several at once would overwrite each other in the URL). */
  onResetFilters: () => void;
  onSelectProvider: (provider: FacilityCard) => void;
  onRequestGps: () => void;
  isGpsLoading: boolean;
}

/** Past this range an automatic widening opens the filter popup (a range the visitor picks never does). */
const AUTO_WIDEN_FILTER_KM = 10;

/** Pins fetched per request, nearest first. The backend allows up to 3000 and only ~2000 branches have coordinates, so with a wide radius the map shows them all (the pins are tiny and the map clusters them). */
const PIN_PAGE = 2500;
/** What every deployed backend accepts. */
const PIN_PAGE_FALLBACK = 500;

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

export const MapView: React.FC<MapViewProps> = ({ userLocation, view, onViewChange, selectedTypeId, onSelectType, radius: radiusProp, onRadiusChange, sort, onSortChange, onResetFilters, onSelectProvider, onRequestGps, isGpsLoading }) => {
  // The round filter button can be dragged anywhere and keeps its place (the same one in every page that has it).
  const fab = useFab('filter');
  const { isAr } = useLanguage();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [activePin, setActivePin] = useState<Pin | null>(null);
  // Remembers the last drawing, so a zoom can slide the circles together / apart.
  const clusterMotion = useRef(createClusterMotion());
  // The list of what the map shows sits under it; a button on the map's bottom edge scrolls down to it.
  const listRef = useRef<HTMLDivElement>(null);
  const mapBoxRef = useRef<HTMLDivElement>(null);
  const mapHeight = useFitMapHeight(mapBoxRef, view);
  // The box was resized to fit this phone (or it turned): the map redraws to its new size.
  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => mapInstanceRef.current?.invalidateSize());
    observer.observe(el);
    return () => observer.disconnect();
  }, [mapHeight]);
  const [shown, setShown] = useState(30);
  const [inView, setInView] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const maxRadiusKm = radiusProp;
  // The map opens at 1 km; while nothing is found it widens one step at a time until a facility shows. The same happens
  // when a kind of place is picked and none of it is in range (pharmacies all around, clinics 3 km away): the range grows
  // until the nearest ones show. Choosing a range by hand or typing a search ends the automatic widening.
  const autoWiden = useRef(radiusProp === 1);
  const [widenedFrom, setWidenedFrom] = useState<number | null>(null);
  const setMaxRadiusKm = (km: number) => { autoWiden.current = false; setWidenedFrom(null); onRadiusChange(km); };
  const pickType = (id: number | null) => { autoWiden.current = true; setWidenedFrom(null); onSelectType(id); };
  const viewMode = view;
  const setViewMode = onViewChange;

  const q = useDebounced(searchQuery.trim(), 350);
  const types = useFacilityTypes();

  // List-only area filter: browse other governorates/cities, with the member's own one marked.
  const myArea = useArea();
  // A real position (GPS fix) ranks by distance; the member's governorate/city is only a fallback without one.
  const hasGps = !!getSavedGps();
  const [govId, setGovId] = useState<number | null>(null);
  const [cityId, setCityId] = useState<number | null>(null);
  const [locations, setLocations] = useState<Locations['governorates']>([]);
  useEffect(() => {
    const c = new AbortController();
    fetchLocations(c.signal).then(setLocations, () => undefined);
    return () => c.abort();
  }, []);
  // Suggestions under the search box: facilities, branches, cities, governorates and types matching what is typed.
  const [suggestOpen, setSuggestOpen] = useState(false);
  // An empty, unfocused search box shrinks so the map / list buttons beside it can be bigger.
  const [searchFocused, setSearchFocused] = useState(false);
  const suggestions = useApi<SearchGroup[]>(
    suggestOpen && q.length >= 2 ? `suggest:${q}:${isAr}` : null,
    (signal) => searchDirectory(q, signal),
  );
  /** Closing the search's list empties the box: nothing typed stays behind. */
  const searchBox = useRef<HTMLDivElement>(null);
  const closeSearch = useCallback(() => {
    setSuggestOpen(false);
    setSearchQuery('');
  }, []);
  useEffect(() => {
    if (!suggestOpen) return;
    // A press anywhere else closes it (not a blur: scrolling the results on a phone must not close them).
    const outside = (e: Event) => { if (!searchBox.current?.contains(e.target as Node)) closeSearch(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeSearch(); };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', onKey); };
  }, [suggestOpen, closeSearch]);
  const pickSuggestion = (g: SearchGroup['type'], item: SearchGroup['items'][number]) => {
    closeSearch();
    if (g === 'facility' || g === 'branch') {
      const slug = g === 'facility' ? item.slug : item.facility_slug;
      if (!slug) return;
      onSelectProvider({ id: g === 'facility' ? item.id : item.facility_id ?? item.id, slug, name: (g === 'facility' ? item.name : item.facility_name) ?? item.name, logo: item.logo ?? '', discount: item.discount_percent ?? null, type: null, distance_km: null, branch: null });
      return;
    }
    if (g === 'facility_type') { pickType(item.id); return; }
    onViewChange('list');
    if (g === 'governorate') { setGovId(item.id); setCityId(null); return; }
    const gov = locations.find((x) => x.cities.some((c) => c.id === item.id));
    if (gov) { setGovId(gov.id); setCityId(item.id); }
  };
  const groupLabel: Record<SearchGroup['type'], string> = {
    facility: isAr ? 'المنشآت' : 'Facilities',
    branch: isAr ? 'الفروع' : 'Branches',
    city: isAr ? 'المدن' : 'Cities',
    governorate: isAr ? 'المحافظات' : 'Governorates',
    facility_type: isAr ? 'التخصصات' : 'Types',
  };

  // Distance from the visitor to each governorate / city, so the chips run closest first.
  const [govDist, setGovDist] = useState<Map<number, number>>(new Map());
  const [cityDist, setCityDist] = useState<Map<number, number>>(new Map());
  useEffect(() => {
    if (viewMode !== 'list') return;
    const c = new AbortController();
    fetchNearestAreas('governorate', userLocation.lat, userLocation.lng, 40, c.signal).then((r) => setGovDist(new Map(r.map((x) => [x.id, x.distance_km]))), () => undefined);
    return () => c.abort();
  }, [viewMode, userLocation.lat, userLocation.lng]);
  useEffect(() => {
    setCityDist(new Map());
    if (viewMode !== 'list' || !govId) return;
    const c = new AbortController();
    fetchNearestAreas('city', userLocation.lat, userLocation.lng, 200, c.signal, govId).then((r) => setCityDist(new Map(r.map((x) => [x.id, x.distance_km]))), () => undefined);
    return () => c.abort();
  }, [viewMode, govId, userLocation.lat, userLocation.lng]);
  /** Own area first, then nearest, then the rest by name. */
  const byCloseness = <T extends { id: number; name: string }>(items: T[], dist: Map<number, number>, mineId?: number) =>
    [...items].sort((a, b) =>
      Number(b.id === mineId) - Number(a.id === mineId) ||
      (dist.get(a.id) ?? Infinity) - (dist.get(b.id) ?? Infinity) ||
      a.name.localeCompare(b.name, isAr ? 'ar' : 'en'));
  const sortedGovs = useMemo(() => byCloseness(locations, govDist, myArea?.governorate.id), [locations, govDist, myArea, isAr]); // eslint-disable-line react-hooks/exhaustive-deps
  const cities = useMemo(
    () => byCloseness(locations.find((g) => g.id === govId)?.cities ?? [], cityDist, govId === myArea?.governorate.id ? myArea?.city?.id : undefined),
    [locations, govId, cityDist, myArea, isAr], // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ~1 km grid for the map, ~110 m for the list: nearby positions share one cached URL.
  const mapPoint = { lat: roundCoord(userLocation.lat, 2), lng: roundCoord(userLocation.lng, 2) };
  const listPoint = { lat: roundCoord(userLocation.lat), lng: roundCoord(userLocation.lng) };
  const radius = maxRadiusKm || null;

  // ---- Map mode: only light pins, fetched for the visible mode alone -------------------------
  // The typed name is NOT here (nor in the list below): the search box only fills its own list of results (owner, 2026-11-26).
  const pinParams = { ...mapPoint, radius_km: radius, facility_type_id: selectedTypeId, limit: PIN_PAGE };
  const pinsQuery = useApi(
    viewMode === 'map' ? `pins:${JSON.stringify(pinParams)}` : null,
    // A server that predates the larger page refuses anything over 500: ask again for what it allows
    // rather than leaving the map on an error screen.
    (signal) => api.mapPins(pinParams, signal).catch((err) => {
      if (isAbort(err) || PIN_PAGE_FALLBACK >= PIN_PAGE) throw err;
      return api.mapPins({ ...pinParams, limit: PIN_PAGE_FALLBACK }, signal);
    }),
  );
  const pins: Pin[] = useMemo(() => pinsQuery.data?.data ?? [], [pinsQuery.data]);
  useEffect(() => {
    if (viewMode !== 'map') return;
    const next = radiusToTryNext({ armed: autoWiden.current, loaded: !pinsQuery.loading && !!pinsQuery.data, pinCount: pins.length, searching: false, current: maxRadiusKm });
    if (!autoWiden.current || pinsQuery.loading || !pinsQuery.data) return;
    if (next === null) { autoWiden.current = false; return; }
    if (selectedTypeId) setWidenedFrom((from) => from ?? maxRadiusKm);
    // Automatic widening went past 10 km: keep widening, but open the filters so the visitor can narrow it down.
    // A kind of place that is not within 10 km opens «recommend a provider» (so the team can add one); with no kind picked the filters open instead.
    if ((next === 0 || next > AUTO_WIDEN_FILTER_KM) && maxRadiusKm !== 0 && maxRadiusKm <= AUTO_WIDEN_FILTER_KM) {
      if (selectedTypeId) openReferProvider();
      else setDrawerOpen(true);
    }
    onRadiusChange(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinsQuery.loading, pinsQuery.data, pins, viewMode]);
  const capped = !!pinsQuery.data?.has_more;

  // The popup card is fetched when a pin is tapped — never shipped with every pin.
  const [swipeX, setSwipeX] = useState(0);
  const swipeStart = useRef<{ x: number; y: number; lock: boolean } | null>(null);
  const popup = useApi<FacilityCard>(activePin ? `pin:${activePin.id}:${isAr}` : null, (signal) => api.branchCard(activePin!.id, signal));

  // ---- List mode: server-side search / filter / nearest-first, infinite scroll ---------------
  // «No ordering» (`none`): kept here, not in the URL. Pressing the active order again, or choosing a governorate / city, turns every order off.
  const [noSort, setNoSort] = useState(false);
  const sorted = sort !== null;
  const listParams = { ...listPoint, radius_km: null, governorate_id: govId, city_id: cityId, ...(hasGps ? {} : { home_governorate_id: myArea?.governorate.id, home_city_id: myArea?.city?.id }), type: selectedTypeId, per_page: 12, sort: noSort ? 'none' : (sort ?? 'nearest') };
  const list = usePaged<FacilityCard>(PATHS.facilities, listParams, (page, signal) => api.facilities({ ...listParams, page }, signal), viewMode === 'list');

  // Initialize Leaflet Map (only while the map view is showing)
  useEffect(() => {
    if (viewMode !== 'map' || !mapContainerRef.current) return;

    const map = L.map(mapContainerRef.current, { center: [userLocation.lat, userLocation.lng], zoom: 12, zoomControl: false });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: 'bottomleft' }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  // Update map center when userLocation changes
  useEffect(() => {
    mapInstanceRef.current?.setView([userLocation.lat, userLocation.lng], 13);
  }, [userLocation]);

  // Draw the user, the search radius, and clustered pins
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (viewMode !== 'map' || !map || !markersLayerRef.current) return;

    const render = () => {
      const layer = markersLayerRef.current;
      if (!layer) return;
      layer.clearLayers();

      if (maxRadiusKm > 0) {
        const circle = L.circle([userLocation.lat, userLocation.lng], {
          radius: maxRadiusKm * 1000,
          color: '#941946',
          weight: 3,
          opacity: 1,
          dashArray: '8, 6',
          fillColor: '#941946',
          fillOpacity: 0.12,
          interactive: false,
        });
        circle.bindTooltip(escapeHtml(`${isAr ? 'نطاق البحث' : 'Search range'}: ${maxRadiusKm} ${isAr ? 'كيلو' : 'km'}`), { direction: 'top', offset: [0, -10] });
        layer.addLayer(circle);
      }

      const userIcon = L.divIcon({
        html: `
        <div class="relative flex items-center justify-center">
          <div class="w-6 h-6 rounded-full bg-[#941946] border-2 border-white shadow-lg user-gps-pulse flex items-center justify-center text-white">
            <div class="w-2 h-2 rounded-full bg-white"></div>
          </div>
        </div>`,
        className: 'custom-user-marker',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      // Above the branch pins, whose labels sit over their point: a branch at the same spot shows its label and the user's dot together.
      const userMarker = L.marker([userLocation.lat, userLocation.lng], { icon: userIcon, zIndexOffset: 1000 });
      userMarker.bindTooltip(`<b>${isAr ? 'موقعك' : 'You'}:</b> ${escapeHtml(placeName(userLocation.name, isAr))}`, { direction: 'top', offset: [0, -10] });
      if (getSavedGps()) layer.addLayer(userMarker);

      // Merge pins that would overlap on screen into one numbered cluster.
      const CLUSTER_DISTANCE_PX = 52;
      const clusters: { lat: number; lng: number; pins: Pin[]; x: number; y: number }[] = [];

      for (const pin of pins) {
        const point = map.latLngToLayerPoint([pin.lat, pin.lng]);
        // The chosen place stays on its own (never inside a numbered group), so choosing it really shows it.
        const hit = pin.id === activePin?.id ? undefined : clusters.find((c) => c.pins[0].id !== activePin?.id && Math.hypot(point.x - c.x, point.y - c.y) <= CLUSTER_DISTANCE_PX);

        if (hit) {
          const n = hit.pins.push(pin);
          hit.lat = (hit.lat * (n - 1) + pin.lat) / n;
          hit.lng = (hit.lng * (n - 1) + pin.lng) / n;
          hit.x = (hit.x * (n - 1) + point.x) / n;
          hit.y = (hit.y * (n - 1) + point.y) / n;
        } else {
          clusters.push({ lat: pin.lat, lng: pin.lng, pins: [pin], x: point.x, y: point.y });
        }
      }

      const drawn: DrawnGroup[] = [];
      for (const cluster of clusters) {
        if (cluster.pins.length > 1) {
          const count = cluster.pins.length;
          const marker = L.marker([cluster.lat, cluster.lng], {
            icon: L.divIcon({
              html: `
            <div class="relative flex items-center justify-center cursor-pointer group hover:scale-110 active:scale-95 transition-transform">
              <div class="w-10 h-10 rounded-full bg-gradient-to-tr from-[#941946] via-[#7d143b] to-[#540c26] border-2 border-white shadow-xl flex flex-col items-center justify-center text-white ring-2 ring-[#941946]/30">
                <span class="text-xs font-black font-mono leading-none">${count}</span>
                <span class="text-[8px] font-bold text-amber-300 leading-none mt-0.5">${isAr ? 'فرع' : 'br.'}</span>
              </div>
              <div class="w-2 h-2 bg-[#941946] rotate-45 -mt-1 shadow-xs absolute -bottom-1"></div>
            </div>`,
              className: 'custom-cluster-marker',
              iconSize: [40, 44],
              iconAnchor: [20, 42],
            }),
          });
          marker.on('click', () => map.setView([cluster.lat, cluster.lng], Math.min(map.getZoom() + 2, 18), { animate: true }));
          layer.addLayer(marker);
          drawn.push({ lat: cluster.lat, lng: cluster.lng, ids: cluster.pins.map((x) => x.id), marker: marker });
          continue;
        }

        const pin = cluster.pins[0];
        const isSelected = activePin?.id === pin.id;
        const marker = L.marker([pin.lat, pin.lng], {
          icon: L.divIcon({ html: pinLabelHtml(escapeHtml(pin.name), isSelected), className: 'custom-provider-marker', iconSize: [0, 0], iconAnchor: [0, 0] }),
          // The chosen one is drawn over its neighbours, so its name can be read.
          zIndexOffset: isSelected ? 900 : 0,
        });
        marker.on('click', () => {
          setActivePin(pin);
          map.panTo([pin.lat, pin.lng], { animate: true });
        });
        layer.addLayer(marker);
        drawn.push({ lat: pin.lat, lng: pin.lng, ids: [pin.id], marker: marker });
      }
      declutterPinLabels(map, drawn, activePin?.id);
      clusterMotion.current(map, layer, drawn);
    };

    render();
    // `moveend` also follows every zoom; listening to `zoomend` as well would redraw twice and cut the movement short.
    map.on('moveend', render);
    return () => {
      map.off('moveend', render);
    };
  }, [viewMode, pins, activePin, userLocation, maxRadiusKm, isAr]);

  // The chosen one leads the list (red border), so it is seen at once even when it was far down or not drawn yet.
  const chosen = activePin ? pins.find((p) => p.id === activePin.id) : undefined;
  const listed = chosen ? [chosen, ...pins.slice(0, shown).filter((p) => p.id !== chosen.id)] : pins.slice(0, shown);

  /** A place chosen from the list: the map comes into view, centred on it, with its card open. */
  const showOnMap = (pin: Pin) => {
    setActivePin(pin);
    mapInstanceRef.current?.setView([pin.lat, pin.lng], 15, { animate: true });
    mapBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // A popup belongs to the pin set it was tapped in.
  useEffect(() => setActivePin(null), [selectedTypeId, maxRadiusKm, viewMode]);

  // Branches inside the part of the map on screen right now (updates as the map is moved or zoomed).
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (viewMode !== 'map' || !map) return;
    const count = () => { const b = map.getBounds(); setInView(pins.filter((p) => b.contains([p.lat, p.lng])).length); };
    count();
    map.on('moveend zoomend', count);
    return () => { map.off('moveend zoomend', count); };
  }, [viewMode, pins]);

  // Picking a wider range (or the type) must actually show what it found: zoom the map out to
  // the search circle, or to every pin when there is no limit. Runs once per choice, not per pan.
  const fittedKey = useRef('');
  useEffect(() => {
    const map = mapInstanceRef.current;
    const key = `${selectedTypeId}:${maxRadiusKm}`;
    if (viewMode !== 'map' || !map || fittedKey.current === key) return;
    // A fixed range fits its circle straight away; "no limit" waits for the pins it must frame.
    if (maxRadiusKm === 0 && (pinsQuery.loading || !pinsQuery.data)) return;
    fittedKey.current = key;
    const points: L.LatLngExpression[] = [[userLocation.lat, userLocation.lng]];
    pins.forEach((p) => points.push([p.lat, p.lng]));
    const bounds = maxRadiusKm > 0
      ? L.latLng(userLocation.lat, userLocation.lng).toBounds(maxRadiusKm * 2000)
      : L.latLngBounds(points);
    map.invalidateSize();
    map.fitBounds(bounds, { padding: [24, 24], maxZoom: 15, animate: true });
  }, [viewMode, pinsQuery.loading, pinsQuery.data, pins, maxRadiusKm, selectedTypeId, userLocation.lat, userLocation.lng]);

  const handleCenterOnUser = () => mapInstanceRef.current?.setView([userLocation.lat, userLocation.lng], 14, { animate: true });

  const resetFilters = () => {
    setSearchQuery('');
    onResetFilters();
  };

  const popupCard = popup.data;

  const listFilters = (
    <>
          <div className="bg-white rounded-2xl px-3 py-2 border border-slate-200/90 shadow-2xs space-y-2 text-[11px]">
            {[
              { items: [{ id: null as number | null, name: isAr ? 'كل المحافظات' : 'All governorates' }, ...sortedGovs], value: govId, mine: myArea?.governorate.id, pick: (id: number | null) => { setGovId(id); setCityId(null); setNoSort(true); onSortChange(null); } },
              ...(govId ? [{ items: [{ id: null as number | null, name: isAr ? 'كل المدن' : 'All cities' }, ...cities], value: cityId, mine: govId === myArea?.governorate.id ? myArea?.city?.id : undefined, pick: (id: number | null) => { setCityId(id); setNoSort(true); onSortChange(null); } }] : []),
            ].map((row, i) => (
              <div key={i} className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {row.items.map((o) => {
                  const isMine = o.id != null && o.id === row.mine;
                  const isOn = row.value === o.id;
                  return (
                    <button
                      key={o.id ?? 'all'}
                      type="button"
                      onClick={() => row.pick(o.id)}
                      className={`px-2.5 py-1 rounded-lg font-bold shrink-0 border transition-colors ${
                        isMine
                          ? isOn ? 'bg-emerald-600 border-emerald-600 text-white' : 'bg-emerald-50 border-emerald-400 text-emerald-700'
                          : isOn ? 'bg-rose-700 border-rose-700 text-white' : 'bg-slate-100 border-transparent text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {isMine && '★ '}{o.name}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="bg-white rounded-2xl px-3 py-2 border border-slate-200/90 shadow-2xs flex items-center gap-2 overflow-x-auto no-scrollbar text-xs font-bold text-slate-800">
            {/* Nearest first (the default; inside a chosen governorate / city, nearest within it); no km range in the list. */}
            <button
              type="button"
              onClick={() => { if (!noSort && !sorted) setNoSort(true); else { setNoSort(false); onSortChange(null); } }}
              aria-pressed={!noSort && !sorted}
              className={`shrink-0 whitespace-nowrap px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                !noSort && !sorted ? 'bg-[#941946] border-[#941946] text-white' : 'bg-white border-slate-300 text-slate-700 hover:border-[#941946]'
              }`}
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>{isAr ? 'الأقرب' : 'Nearest'}</span>
            </button>
            {/* Biggest discount first, most visited first, newest first. */}
            {([['discount', isAr ? 'الأعلى خصم' : 'Top discount', Percent], ['visits', isAr ? 'الأكتر زيارة' : 'Most visited', Eye], ['newest', isAr ? 'الأحدث' : 'Newest', Clock]] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => { if (sort === id) { onSortChange(null); setNoSort(true); } else { setNoSort(false); onSortChange(id); } }}
                aria-pressed={sort === id}
                className={`shrink-0 whitespace-nowrap px-2.5 py-1 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                  sort === id ? 'bg-[#941946] border-[#941946] text-white' : 'bg-white border-slate-300 text-slate-700 hover:border-[#941946]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

    </>
  );

  // Once the list is scrolled, a fixed button on the left opens the same filters in a drawer.
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  usePopupHash('filter-popup', drawerOpen);
  useEffect(() => {
    setScrolled(false);
    setDrawerOpen(false);
    // List mode: once scrolled. Map mode: once the list under the map has come up the screen.
    const onScroll = () => setScrolled(viewMode === 'list' ? window.scrollY > 240 : !!listRef.current && listRef.current.getBoundingClientRect().top < window.innerHeight * 0.6);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [viewMode]);
  /** Closes the filters and, under the map, goes back to the start of the list (never up to the map). */
  const showResults = () => {
    setDrawerOpen(false);
    if (viewMode === 'map') window.requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  /** A choice closes the popup at once and its places are shown (there is no «show results» button). */
  const pickInDrawer = (id: number | null) => {
    pickType(id);
    showResults();
  };
  // The list screen's other filters in the popup (governorate, city, order) close it the same way.
  useEffect(() => setDrawerOpen(false), [govId, cityId, sort]); // eslint-disable-line react-hooks/exhaustive-deps
  // Under the map only the kind applies; the other filters belong to the list screen.
  const activeFilters = (selectedTypeId ? 1 : 0) + (viewMode === 'list' ? (govId ? 1 : 0) + (cityId ? 1 : 0) + (sorted ? 1 : 0) : 0);

  return (
    <div className={`${viewMode === 'map' ? '-mt-2.5 space-y-1.5' : 'space-y-2'} pb-16 animate-in fade-in duration-200`}>
      {/* 1. Search & type filters */}
      <div className={viewMode === 'map' ? 'space-y-1' : 'bg-white rounded-2xl p-1.5 border border-slate-200/80 shadow-xs space-y-1'}>
        <div className="flex items-center gap-2">
          <div ref={searchBox} className={`relative transition-all duration-200 ${searchFocused || searchQuery ? 'flex-1' : 'w-28 shrink-0'}`}>
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder={searchFocused || searchQuery ? (isAr ? 'اسم أو فرع أو عنوان أو رقم أو مدينة…' : 'Name, branch, address, phone or city…') : (isAr ? 'بحث…' : 'Search…')}
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setSuggestOpen(true); }}
              onFocus={() => { setSuggestOpen(true); setSearchFocused(true); }}
              onBlur={(e) => {
                setSearchFocused(false);
                // Focus moved to something else on the page (keyboard): that closes the list too.
                if (e.relatedTarget && !searchBox.current?.contains(e.relatedTarget as Node)) closeSearch();
              }}
              className="w-full pl-8 pr-9 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-rose-600 transition-colors"
            />
            {searchQuery && (
              <button onClick={closeSearch} aria-label={isAr ? 'امسح' : 'Clear'} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {suggestOpen && q.length >= 2 && suggestions.data?.length === 0 && (
              <div className="absolute z-[460] mt-1 inset-x-0 bg-white rounded-2xl border border-slate-200 shadow-xl px-3 py-3 text-xs font-bold text-slate-500">{isAr ? 'مفيش نتايج بالاسم ده' : 'Nothing found by that name'}</div>
            )}
            {suggestOpen && q.length >= 2 && (suggestions.data?.length ?? 0) > 0 && (
              <div className="absolute z-[460] mt-1 inset-x-0 max-h-80 overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-xl divide-y divide-slate-100 text-xs">
                {suggestions.data!.map((group) => (
                  <div key={group.type} className="py-1">
                    <div className="px-3 py-1 text-[11px] font-black text-slate-400">{groupLabel[group.type]}</div>
                    {group.items.map((item) => (
                      <button
                        key={`${group.type}-${item.id}`}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => pickSuggestion(group.type, item)}
                        className="w-full px-3 py-2 flex items-center gap-2.5 text-start hover:bg-rose-50 cursor-pointer"
                      >
                        {(group.type === 'facility' || group.type === 'branch') && <Thumb src={item.logo ?? undefined} alt={item.name} kind="facility" fit="contain" className="w-8 h-8 rounded-lg border border-slate-200 shrink-0" />}
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold text-slate-900 truncate">{item.name}</span>
                          {(item.address || item.governorate || item.type_name) && (
                            <span className="block text-[11px] text-slate-500 truncate">{item.address ?? [item.city, item.governorate].filter(Boolean).join(' - ') ?? item.type_name}</span>
                          )}
                        </span>
                      </button>
                    ))}
                    {group.total > group.items.length && (
                      <div className="px-3 pb-1 text-[11px] text-slate-400">{isAr ? `+${group.total - group.items.length} أخرى` : `+${group.total - group.items.length} more`}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={`flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 transition-all duration-200 ${searchFocused || searchQuery ? '' : 'flex-1'}`}>
            {(['map', 'list'] as const).map((mode) => {
              const Icon = mode === 'map' ? Compass : List;
              return (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  className={`${searchFocused || searchQuery ? 'p-1.5' : 'flex-1 justify-center py-1.5'} rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                    viewMode === mode ? 'bg-white text-rose-700 shadow-xs' : mode === 'list' ? 'list-attention' : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title={mode === 'map' ? (isAr ? 'اعرض الخريطة' : 'Map') : isAr ? 'اعرض كقائمة' : 'List'}
                >
                  {/* While the list is not open its button glows (`list-attention`, index.css) and its icon hops, so it is not missed. */}
                  <Icon className={`${searchFocused || searchQuery ? 'w-4 h-4' : 'w-4 h-4'} ${mode === 'list' && viewMode !== 'list' ? 'animate-bounce' : ''}`} />
                  <span className={searchFocused || searchQuery ? 'hidden sm:inline' : ''}>{mode === 'map' ? (isAr ? 'الخريطة' : 'Map') : isAr ? 'القائمة' : 'List'}</span>
                </button>
              );
            })}
          </div>
        </div>

        <MovingPills items={[{ id: null, name: isAr ? 'الكل' : 'All' }, ...(types.data ?? [])]} selected={selectedTypeId} onPick={pickType} />
        {widenedFrom !== null && selectedTypeId && pins.length > 0 && (
          <p data-testid="widened-note" className="text-[11px] font-bold text-amber-700 bg-amber-50 rounded-lg px-2 py-1">
            {isAr ? `مفيش منها في ${widenedFrom} كيلو، وسّعنا البحث لـ ${maxRadiusKm || 'كل'} ${maxRadiusKm ? 'كيلو' : 'المسافات'} عشان نوصل لأقرب فروع.` : `None within ${widenedFrom} km, so we widened the search to ${maxRadiusKm || 'any distance'}${maxRadiusKm ? ' km' : ''} to find the nearest.`}
          </p>
        )}
      </div>

      <NearMeButton />

      {/* 2. Map or list */}
      {viewMode === 'map' ? (
        <>
        <div ref={mapBoxRef} style={{ height: mapHeight }} className="relative flex flex-col w-full rounded-3xl overflow-hidden border border-slate-200/90 shadow-sm">
          <div ref={mapContainerRef} className="w-full flex-1 min-h-0" />

          <div className="absolute top-1.5 right-1.5 z-[400] flex items-center gap-1">
            <button
              onClick={handleCenterOnUser}
              className="w-6 h-6 bg-white/95 backdrop-blur-md hover:bg-slate-50 text-slate-800 rounded-lg shadow-sm border border-slate-200 flex items-center justify-center transition-all active:scale-95"
              title={isAr ? 'التركيز على موقعي الحالي' : 'Center on my location'}
            >
              <Navigation className="w-3 h-3 text-rose-600 fill-rose-100" />
            </button>

            <div className="flex items-center gap-1 bg-white/95 backdrop-blur-md rounded-lg px-1.5 py-0.5 shadow-sm border border-slate-200/90 text-[10px] font-bold text-slate-800 [&_select]:text-[10px] [&_select]:py-0 [&_select]:px-1 [&_select]:rounded-md">
              <Navigation className="w-3 h-3 text-rose-600 shrink-0" />
              <label htmlFor="map-radius-select" className="text-[10px] font-bold text-slate-700 whitespace-nowrap">
                {isAr ? 'النطاق:' : 'Range:'}
              </label>
              <RadiusPicker id="map-radius-select" value={maxRadiusKm} onChange={setMaxRadiusKm} />
              <span title={isAr ? 'في الشاشة / الإجمالي' : 'on screen / total'} className="text-[9px] text-slate-500 font-semibold px-1 border-x border-slate-200 whitespace-nowrap">
                {pinsQuery.loading ? <Loader2 className="w-3 h-3 animate-spin" /> : `${inView}/${pins.length}${capped ? '+' : ''} ${isAr ? 'فرع' : 'br.'}`}
              </span>
            </div>
          </div>

          {pinsQuery.error && (
            <div className="absolute inset-x-3 top-16 z-[450]">
              <ErrorState onRetry={pinsQuery.reload} />
            </div>
          )}

          {/* Popup for the tapped pin */}
          {/* On the bottom edge of the map: one press scrolls down to the list of what the map shows. */}
          <MapListHandle visible={pins.length > 0 && !activePin} onOpen={() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />
          <button
            type="button"
            data-testid="map-list-button"
            onClick={() => (scrolled ? backToTop() : listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))}
            className={`relative z-[450] shrink-0 w-full h-12 bg-[#941946] hover:bg-[#7b1439] text-white text-sm font-black whitespace-nowrap flex items-center justify-center gap-2 active:brightness-90 cursor-pointer ${pins.length > 0 && !activePin ? '' : 'invisible'}`}
          >
            {/* Down in the list the same bar takes the reader back up. */}
            {scrolled ? <Compass className="w-5 h-5" /> : <List className="w-5 h-5" />}
            <span>{scrolled ? (isAr ? 'ارجع للخريطة' : 'Back to the map') : isAr ? `شوف القايمة (${pins.length})` : `See the list (${pins.length})`}</span>
            <span aria-hidden="true">{scrolled ? '↑' : '↓'}</span>
          </button>

          {activePin && (
            <div
              className="absolute bottom-3 left-3 right-3 z-[950] bg-white rounded-2xl p-3.5 shadow-2xl border border-slate-200/90 animate-in slide-in-from-bottom-4 duration-200 touch-pan-y"
              style={{ transform: `translateX(${swipeX}px)`, opacity: 1 - Math.min(Math.abs(swipeX) / 300, 0.6), transition: swipeStart.current ? 'none' : 'transform 0.2s, opacity 0.2s' }}
              onTouchStart={(e) => { swipeStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, lock: false }; }}
              onTouchMove={(e) => {
                const s = swipeStart.current;
                if (!s) return;
                const dx = e.touches[0].clientX - s.x;
                if (!s.lock && Math.abs(e.touches[0].clientY - s.y) > Math.abs(dx)) { swipeStart.current = null; setSwipeX(0); return; }
                s.lock = true;
                setSwipeX(dx);
              }}
              onTouchEnd={() => {
                swipeStart.current = null;
                if (Math.abs(swipeX) > 80) setActivePin(null);
                setSwipeX(0);
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => (popupCard && Math.abs(swipeX) < 10 ? onSelectProvider({ ...popupCard, focus_branch_id: activePin.id }) : undefined)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && popupCard) onSelectProvider({ ...popupCard, focus_branch_id: activePin.id }); }}
                  className="flex items-start gap-3 min-w-0 flex-1 cursor-pointer"
                >
                  <Thumb src={popupCard?.logo} alt={activePin.name} kind="facility" fit="contain" className="w-12 h-12 rounded-xl border border-rose-100 shrink-0" />
                  <div className="min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 break-words">{popupCard?.name ?? activePin.name}</h4>
                    {popup.loading ? (
                      <p className="text-[11px] text-slate-400 mt-0.5">{isAr ? 'بنحمّل...' : 'Loading...'}</p>
                    ) : (
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2 flex items-center gap-1.5 flex-wrap">
                        {(popupCard?.distance_km ?? activePin.distance_km) != null && <span className="font-bold text-rose-700 flex items-center gap-0.5 shrink-0"><MapPin className="w-3.5 h-3.5" />{formatKm((popupCard?.distance_km ?? activePin.distance_km) as number, isAr)}</span>}
                        {(popupCard?.distance_km ?? activePin.distance_km) != null && (popupCard?.branch?.city || popupCard?.branch?.governorate) && <span>•</span>}
                        <span>{[popupCard?.branch?.city, popupCard?.branch?.governorate].filter(Boolean).join(' - ')}</span>
                      </p>
                    )}
                    {(popupCard?.type || popupCard?.discount != null) && (
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        {popupCard?.type && <span className="text-[10px] font-bold text-slate-600">{popupCard.type.name}</span>}
                        {popupCard?.discount != null && (
                          <span className="text-[10px] font-bold text-white bg-rose-600 px-2 py-0.5 rounded-md shrink-0">
                            {isAr ? `خصم ${popupCard.discount}%` : `${popupCard.discount}% OFF`}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <button onClick={() => setActivePin(null)} className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-slate-100">
                <a
                  href={directionsUrl(activePin.lat, activePin.lng) ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5 text-rose-700" />
                  <span>{isAr ? 'الاتجاهات' : 'Directions'}</span>
                </a>

                <a
                  href={popupCard?.branch?.phone ? `tel:${popupCard.branch.phone}` : undefined}
                  aria-disabled={!popupCard?.branch?.phone}
                  className={`py-2 bg-slate-100 text-slate-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors ${popupCard?.branch?.phone ? 'hover:bg-slate-200' : 'opacity-40 pointer-events-none'}`}
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{isAr ? 'اتصال' : 'Call'}</span>
                </a>

                <button
                  onClick={() => (popupCard ? onSelectProvider({ ...popupCard, focus_branch_id: activePin.id }) : undefined)}
                  disabled={!popupCard}
                  className="py-2 bg-rose-700 hover:bg-rose-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors shadow-xs"
                >
                  <span>{isAr ? 'شوف الخصومات' : 'View discounts'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
        <FloatingBackToMap mapBox={mapBoxRef} list={listRef} />
        <div ref={listRef} data-testid="map-list" className="space-y-2 pt-1 min-h-[100dvh] scroll-mt-16">
          <h3 className="text-xs font-black text-slate-800 flex items-center gap-1.5"><List className="w-4 h-4 text-[#941946]" />{isAr ? `الأماكن على الخريطة (${pins.length})` : `On the map (${pins.length})`}</h3>
          {/* The whole card is the button: a press shows the place on the map. City and governorate are never cut. */}
          {listed.map((pin) => (
            <div
              key={pin.id}
              role="button"
              tabIndex={0}
              data-testid="map-list-item"
              aria-pressed={activePin?.id === pin.id}
              onClick={() => showOnMap(pin)}
              onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); showOnMap(pin); } }}
              className={`p-3 bg-white rounded-xl border shadow-2xs flex items-center justify-between gap-2 cursor-pointer active:scale-[0.99] transition-transform ${activePin?.id === pin.id ? 'border-2 border-red-600 ring-2 ring-red-200' : 'border-slate-200/90'}`}
            >
              <Thumb src={pin.logo} alt={pin.name} kind="facility" fit="contain" className="w-14 h-14 rounded-xl border border-slate-200/80 shrink-0" />
              <MapPinFacts pin={pin} />
              <a href={directionsUrl(pin.lat, pin.lng) ?? undefined} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} aria-label={isAr ? 'الاتجاهات' : 'Directions'} className="w-8 h-8 shrink-0 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center"><Navigation className="w-3.5 h-3.5 text-rose-700" /></a>
            </div>
          ))}
          {pins.length > shown && <button type="button" onClick={() => setShown((n) => n + 30)} className="w-full py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer">{isAr ? 'عرض المزيد' : 'Show more'}</button>}
          {/* At the end of the list: one press goes back to the very top of the page (the map). It pulses so it is seen. */}
          <button type="button" data-testid="map-back-button" onClick={backToTop} className="back-pulse w-full h-12 rounded-2xl bg-[#941946] hover:bg-[#7d1439] text-white text-sm font-black flex items-center justify-center gap-2 active:scale-95 cursor-pointer">
            <Compass className="back-pulse-icon w-5 h-5" />
            <span>{isAr ? 'ارجع للخريطة' : 'Back to the map'}</span>
          </button>
        </div>
        </>
      ) : (
        <div className="space-y-2.5 min-h-[100dvh]">
          {listFilters}

          {list.loading && <ListSkeleton rows={5} />}
          {list.error && <ErrorState onRetry={list.reload} />}

          {list.items.map((provider) => (
            <div
              key={provider.id}
              onClick={() => onSelectProvider(provider)}
              className="p-3.5 bg-white rounded-xl border border-slate-200/90 shadow-xs hover:border-rose-300 hover:shadow-md transition-all cursor-pointer flex flex-col gap-3 group"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="relative shrink-0">
                  <Thumb src={provider.logo} alt={provider.name} kind="facility" fit="contain" className="w-16 h-16 rounded-xl border border-slate-200/80" />
                  <VisitsTag visits={provider.visits} className="absolute bottom-0.5 left-1/2 -translate-x-1/2 whitespace-nowrap" />
                </div>

                <div className="min-w-0">
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-rose-700 transition-colors line-clamp-2 break-words">{provider.name}</h4>
                  {(provider.distance_km != null || provider.branch?.city || provider.branch?.governorate) && (
                    <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500 flex-wrap">
                      {provider.distance_km != null && (
                        <span className="font-bold text-rose-700 flex items-center gap-0.5 shrink-0"><MapPin className="w-3.5 h-3.5" />{formatKm(provider.distance_km, isAr)}</span>
                      )}
                      {provider.distance_km != null && (provider.branch?.city || provider.branch?.governorate) && <span>•</span>}
                      <span>{[provider.branch?.city, provider.branch?.governorate].filter(Boolean).join(' - ')}</span>
                    </div>
                  )}

                  {(provider.type || provider.discount != null) && (
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      {provider.type && <span className="text-[11px] text-slate-500">{provider.type.name}</span>}
                      {provider.discount != null && (
                        <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-100 shrink-0">
                          {isAr ? `خصم ${provider.discount}%` : `${provider.discount}% OFF`}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-stretch gap-2 pt-2 border-t border-slate-100 w-full">
                {provider.branch?.phone && (
                  <a
                    href={`tel:${provider.branch.phone}`}
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs flex items-center justify-center gap-1 font-semibold"
                  >
                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{provider.branch.phone}</span>
                  </a>
                )}

                <button
                  onClick={() => onSelectProvider(provider)}
                  className="flex-1 px-3.5 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-xs font-bold transition-colors shadow-xs"
                >
                  {isAr ? 'تفاصيل الخصم' : 'Discount details'}
                </button>
              </div>
            </div>
          ))}

          <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onLoadMore={list.loadMore} />

          {!list.loading && !list.error && list.items.length === 0 && (
            <div className="p-8 text-center bg-white rounded-2xl border border-slate-200">
              <MapPin className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-700">{isAr ? 'مفيش فروع مطابقة' : 'No matching branches found'}</p>
              <p className="text-xs text-slate-500 mt-1">{isAr ? 'وسّع نطاق البحث أو غيّر كلمة البحث' : 'Try a wider range or a different search'}</p>
              <button onClick={resetFilters} className="mt-3 px-4 py-2 bg-rose-700 text-white rounded-xl text-xs font-bold">
                {isAr ? 'رجّع الفلاتر' : 'Reset filters'}
              </button>
            </div>
          )}
        </div>
      )}

      {scrolled && !drawerOpen && createPortal(
        <button
          onClick={() => setDrawerOpen(true)}
          className="fixed z-40 bottom-[calc(14.5rem+env(safe-area-inset-bottom))] left-4 w-10 h-10 rounded-full bg-[#941946] hover:bg-[#7b1439] text-white shadow-lg shadow-rose-900/30 flex items-center justify-center active:scale-95 transition-all cursor-pointer animate-in fade-in zoom-in-90 duration-150"
          {...fab.props({ left: 'max(1rem, calc(50% - 384px + 1rem))' })}
          title={isAr ? 'تصفية' : 'Filters'}
          aria-label={isAr ? 'تصفية' : 'Filters'}
        >
          <SlidersHorizontal className="w-5 h-5" />
          {activeFilters > 0 && (
            <span className="absolute -top-1 -end-1 min-w-5 h-5 px-1 rounded-full bg-amber-400 text-slate-900 text-[10px] font-black flex items-center justify-center border-2 border-white">{activeFilters}</span>
          )}
        </button>,
        document.body,
      )}

      {drawerOpen && createPortal(
        <div className="fixed inset-0 z-[999] flex items-end justify-center bg-black/60 backdrop-blur-xs animate-in fade-in duration-150" onClick={() => setDrawerOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} dir={isAr ? 'rtl' : 'ltr'} className="bg-white w-full max-w-md max-h-[88dvh] rounded-t-3xl flex flex-col animate-in slide-in-from-bottom duration-200">
            <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#941946]" />
                {isAr ? 'تصفية الفروع' : 'Filter branches'}
              </h3>
              <button onClick={() => setDrawerOpen(false)} className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 cursor-pointer" aria-label={isAr ? 'إغلاق' : 'Close'}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 overflow-y-auto text-xs">
              <div className="flex items-center gap-1.5 flex-wrap">
                {[{ id: null as number | null, name: isAr ? 'الكل' : 'All' }, ...(types.data ?? [])].map((type) => (
            <button
              key={type.id ?? 'all'}
              onClick={() => pickInDrawer(type.id)}
              className={`px-3 py-1.5 rounded-full font-bold whitespace-nowrap transition-colors ${
                selectedTypeId === type.id ? 'bg-rose-700 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {type.name}{'branches_count' in type && type.branches_count != null && <span className={`ms-1.5 inline-block min-w-5 rounded-full px-1.5 text-[10px] font-black tabular-nums ${selectedTypeId === type.id ? 'bg-white/25' : 'bg-white text-slate-500'}`}>{type.branches_count}</span>}
            </button>
          ))}
              </div>
              {viewMode === 'list' && listFilters}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
};
