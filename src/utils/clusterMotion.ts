import L from 'leaflet';

/**
 * The movement of the map's circles when the zoom changes: zooming in, the new circles / names start on the circle they came out of and
 * slide to their own places; zooming out, copies of the old ones slide into the circle that swallows them, which then pops up.
 * One instance per map: it remembers what the previous drawing showed. Shared by MapView and StoreMapView (CSS in index.css).
 */

/** How long a slide takes (ms). Keep in step with `.cluster-glide` in index.css. */
export const GLIDE_MS = 750;
const POP_MS = 500;
/** When the swallowing circle starts to appear: just before the copies arrive. */
const POP_AFTER_GLIDE_MS = 480;

export interface DrawnGroup {
  lat: number;
  lng: number;
  /** The pins this marker stands for. */
  ids: (string | number)[];
  /** Already added to the map. */
  marker: L.Marker;
}

function glide(marker: L.Marker, from: L.LatLngExpression, to: L.LatLngExpression, fade: boolean, done?: () => void) {
  marker.setLatLng(from);
  const el = marker.getElement();
  if (!el) { marker.setLatLng(to); done?.(); return; }
  void el.offsetWidth; // the start place is painted before the slide begins
  el.classList.add('cluster-glide');
  if (fade) el.classList.add('cluster-fade');
  marker.setLatLng(to);
  window.setTimeout(() => { el.classList.remove('cluster-glide', 'cluster-fade'); done?.(); }, GLIDE_MS + 30);
}

function pop(marker: L.Marker, delay: number) {
  const el = marker.getElement();
  if (!el) return;
  el.style.setProperty('--pop-delay', `${delay}ms`);
  el.classList.add('cluster-pop');
  window.setTimeout(() => el.classList.remove('cluster-pop'), delay + POP_MS + 30);
}

export function createClusterMotion() {
  let before: DrawnGroup[] = [];
  let zoomBefore: number | null = null;

  /** Call after every drawing. It moves things only when the zoom changed since the last one (a pan or a tap redraws in place). */
  return function show(map: L.Map, layer: L.LayerGroup, groups: DrawnGroup[]) {
    const zoom = map.getZoom();
    const was = zoomBefore;
    const old = before;
    before = groups;
    zoomBefore = zoom;
    if (was === null || zoom === was || old.length === 0) return;

    const cameFrom = new Map<string | number, DrawnGroup>();
    old.forEach((g) => g.ids.forEach((id) => cameFrom.set(id, g)));
    const view = map.getBounds().pad(0.3);
    const apart = (a: DrawnGroup, b: DrawnGroup) => map.latLngToLayerPoint([a.lat, a.lng]).distanceTo(map.latLngToLayerPoint([b.lat, b.lng])) > 2;

    for (const group of groups) {
      const to: L.LatLngTuple = [group.lat, group.lng];
      const sources = [...new Set(group.ids.flatMap((id) => cameFrom.get(id) ?? []))];
      const moved = sources.filter((s) => apart(s, group) && (view.contains(to) || view.contains([s.lat, s.lng])));

      if (sources.length === 0) { pop(group.marker, 0); continue; }
      if (moved.length === 0) continue;

      if (zoom > was) {
        // Spreading out: this one leaves the circle that held (most of) its pins.
        glide(group.marker, [moved[0].lat, moved[0].lng], to, false);
        continue;
      }

      // Gathering: copies of the old ones travel in, then the new circle appears.
      for (const source of moved) {
        const icon = source.marker.options.icon;
        if (!icon) continue;
        const ghost = L.marker([source.lat, source.lng], { icon, interactive: false, keyboard: false, zIndexOffset: 800 });
        layer.addLayer(ghost);
        glide(ghost, [source.lat, source.lng], to, true, () => layer.removeLayer(ghost));
      }
      pop(group.marker, POP_AFTER_GLIDE_MS);
    }
  };
}
