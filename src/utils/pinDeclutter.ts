/**
 * Names that cover each other on the map are LEANED (the left one one way, the right one the other) and the ones behind are RAISED on a
 * thin stem until every name can be read to its end. The front name (the lowest on screen, or the chosen one) stays where it is, and
 * every pointer stays on its spot. Run after each drawing; shared by MapView and StoreMapView.
 */
import type L from 'leaflet';
import type { DrawnGroup } from './clusterMotion';

export const TILT_DEG = 9;
/** The farthest a name is raised above its spot. */
export const MAX_LIFT_PX = 160;
const STEP = 4;
const GAP = 2;
/** From the spot to the bottom of the bubble when it is not raised (the little pointer). */
const POINTER_PX = 4;

export interface LabelBox { x: number; y: number; width: number; height: number; front?: boolean }
export interface LabelPlace { tilt: number; lift: number }

interface Rect { l: number; r: number; t: number; b: number }

function rect(box: LabelBox, tilt: number, lift: number): Rect {
  const a = (Math.abs(tilt) * Math.PI) / 180;
  const w = box.width * Math.cos(a) + box.height * Math.sin(a);
  const h = box.width * Math.sin(a) + box.height * Math.cos(a);
  const cy = box.y - POINTER_PX - lift - box.height / 2;
  return { l: box.x - w / 2, r: box.x + w / 2, t: cy - h / 2, b: cy + h / 2 };
}

const overlap = (a: Rect, b: Rect) => a.l < b.r - GAP && a.r > b.l + GAP && a.t < b.b - GAP && a.b > b.t + GAP;

export function placeLabels(boxes: LabelBox[]): LabelPlace[] {
  // Only the names that are covered (or cover another) as first drawn are touched.
  const flat = boxes.map((b) => rect(b, 0, 0));
  const tilts = boxes.map((box, i) => {
    const others = boxes.filter((_, j) => j !== i && overlap(flat[i], flat[j]));
    if (others.length === 0) return 0;
    const mean = others.reduce((s, o) => s + o.x, 0) / others.length;
    // One above the other: the front one leans one way, the one behind the other way.
    const left = box.x === mean ? others.every((o) => o.y <= box.y) : box.x < mean;
    return left ? -TILT_DEG : TILT_DEG;
  });

  const order = boxes.map((_, i) => i).sort((i, j) => Number(!!boxes[j].front) - Number(!!boxes[i].front) || boxes[j].y - boxes[i].y);
  const placed: Rect[] = [];
  const out: LabelPlace[] = boxes.map(() => ({ tilt: 0, lift: 0 }));
  for (const i of order) {
    let lift = 0;
    while (lift < MAX_LIFT_PX && placed.some((p) => overlap(rect(boxes[i], tilts[i], lift), p))) lift += STEP;
    placed.push(rect(boxes[i], tilts[i], lift));
    out[i] = { tilt: tilts[i], lift };
  }
  return out;
}

export function declutterPinLabels(map: L.Map, groups: DrawnGroup[], selectedId?: string | number): void {
  const labels = groups.flatMap((g) => {
    const root = g.marker.getElement?.();
    const bubble = root?.querySelector<HTMLElement>('[data-pin-bubble]');
    const stem = root?.querySelector<HTMLElement>('[data-pin-stem]');
    if (!bubble || !stem) return [];
    const p = map.latLngToContainerPoint([g.lat, g.lng]);
    return [{ bubble, stem, box: { x: p.x, y: p.y, width: bubble.offsetWidth, height: bubble.offsetHeight, front: selectedId !== undefined && g.ids.includes(selectedId) } }];
  });
  placeLabels(labels.map((l) => l.box)).forEach(({ tilt, lift }, i) => {
    labels[i].bubble.style.transform = tilt ? `rotate(${tilt}deg)` : '';
    labels[i].stem.style.height = `${lift}px`;
  });
}
