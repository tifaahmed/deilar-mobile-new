import { describe, expect, it } from 'vitest';
import { MAX_LIFT_PX, TILT_DEG, placeLabels } from '../utils/pinDeclutter';

const box = (x: number, y: number) => ({ x, y, width: 120, height: 26 });

describe('map names that cover each other', () => {
  it('leaves a name alone when nothing covers it', () => {
    expect(placeLabels([box(0, 100), box(400, 100)])).toEqual([{ tilt: 0, lift: 0 }, { tilt: 0, lift: 0 }]);
  });

  it('leans both apart, keeps the front one in place and raises the one behind', () => {
    const [behind, front] = placeLabels([box(100, 100), box(150, 112)]);
    expect(front).toEqual({ tilt: TILT_DEG, lift: 0 });
    expect(behind.tilt).toBe(-TILT_DEG);
    expect(behind.lift).toBeGreaterThan(0);
    expect(behind.lift).toBeLessThan(MAX_LIFT_PX);
  });

  it('keeps the chosen place in front', () => {
    const [chosen, other] = placeLabels([{ ...box(100, 100), front: true }, box(100, 108)]);
    expect(chosen.lift).toBe(0);
    expect(other.lift).toBeGreaterThan(0);
    expect(other.tilt).toBe(-chosen.tilt);
  });
});
