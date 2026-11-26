import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { BranchRow } from '../api/types';
import { useLanguage } from '../context/LanguageContext';

interface BranchesMapProps {
  branches: BranchRow[];
  /** The member's own position, when known. */
  me?: { lat: number; lng: number };
  selected?: number;
  /** Raised each time a branch is chosen in the list: the map centres on it. */
  centreOn: number;
  onPick: (id: number) => void;
}

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const dot = (chosen: boolean) => `<div class="flex items-center justify-center rounded-full border-2 border-white shadow-lg ${chosen ? 'w-9 h-9 bg-red-600 ring-4 ring-red-300' : 'w-7 h-7 bg-[#941946]'}"><div class="w-2 h-2 rounded-full bg-white"></div></div>`;

/** The branches of one provider / store and the member's own position, nothing else: no range circle, no filters. */
const BranchesMap: React.FC<BranchesMapProps> = ({ branches, me, selected, centreOn, onPick }) => {
  const { isAr } = useLanguage();
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const placed = branches.filter((b) => b.lat != null && b.lng != null);
  const placedKey = placed.map((b) => b.id).join(',');

  useEffect(() => {
    if (!box.current) return;
    const map = L.map(box.current, { center: [placed[0]?.lat ?? 30.0444, placed[0]?.lng ?? 31.2357], zoom: 12, zoomControl: false, scrollWheelZoom: false });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors', maxZoom: 19 }).addTo(map);
    L.control.zoom({ position: 'bottomleft' }).addTo(map);
    layer.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; layer.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const group = layer.current;
    if (!group) return;
    group.clearLayers();
    if (me) {
      const mine = L.marker([me.lat, me.lng], {
        icon: L.divIcon({ html: '<div class="w-6 h-6 rounded-full bg-sky-600 border-2 border-white shadow-lg ring-4 ring-sky-300/70 flex items-center justify-center"><div class="w-2 h-2 rounded-full bg-white"></div></div>', className: 'custom-user-marker', iconSize: [24, 24], iconAnchor: [12, 12] }),
        zIndexOffset: 500,
      });
      mine.bindTooltip(isAr ? 'موقعك' : 'You', { permanent: true, direction: 'top', offset: [0, -12] });
      group.addLayer(mine);
    }
    for (const b of placed) {
      const chosen = b.id === selected;
      const size = chosen ? 36 : 28;
      const marker = L.marker([b.lat as number, b.lng as number], {
        icon: L.divIcon({ html: dot(chosen), className: chosen ? 'branch-marker branch-marker-chosen' : 'branch-marker', iconSize: [size, size], iconAnchor: [size / 2, size / 2] }),
        zIndexOffset: chosen ? 900 : 0,
      });
      const name = [b.area, b.city].filter(Boolean).join(' - ') || b.name || '';
      if (name) marker.bindTooltip(escapeHtml(name), { permanent: chosen, direction: 'bottom', offset: [0, size / 2] });
      marker.on('click', () => pickRef.current(b.id));
      group.addLayer(marker);
    }
  }, [placedKey, selected, me?.lat, me?.lng, isAr]); // eslint-disable-line react-hooks/exhaustive-deps

  // Everything in view: all the branches and me.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || placed.length === 0) return;
    const points: L.LatLngTuple[] = placed.map((b) => [b.lat as number, b.lng as number]);
    if (me) points.push([me.lat, me.lng]);
    map.fitBounds(L.latLngBounds(points), { padding: [32, 32], maxZoom: 15 });
  }, [placedKey, me?.lat, me?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // Chosen in the list: come down to the map and stand on that branch.
  useEffect(() => {
    if (!centreOn) return;
    const b = placed.find((x) => x.id === selected);
    if (!b) return;
    mapRef.current?.setView([b.lat as number, b.lng as number], 15, { animate: true });
    box.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [centreOn]); // eslint-disable-line react-hooks/exhaustive-deps

  // The height sits on the wrapper: the Leaflet box is `height: 100%` (index.css) and needs a sized parent.
  return (
    <div data-testid="branches-map" className="relative z-0 isolate h-80 w-full overflow-hidden rounded-2xl border border-slate-200">
      <div ref={box} className="h-full w-full" />
    </div>
  );
};

export default BranchesMap;
