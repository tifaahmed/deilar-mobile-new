import { afterEach, describe, expect, it, vi } from 'vitest';

const { impact, notification, platform } = vi.hoisted(() => ({ impact: vi.fn(() => Promise.resolve()), notification: vi.fn(() => Promise.resolve()), platform: { name: 'web' } }));
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => platform.name } }));
vi.mock('@capacitor/haptics', () => ({ Haptics: { impact, notification }, ImpactStyle: { Medium: 'MEDIUM' }, NotificationType: { Error: 'ERROR' } }));

import { vibrate } from '../utils/quizSfx';

describe('the buzz under the finger', () => {
  const web = vi.fn();
  Object.defineProperty(navigator, 'vibrate', { value: web, configurable: true });
  afterEach(() => vi.clearAllMocks());

  it('uses the browser vibration on Android and the web', () => {
    platform.name = 'android';
    vibrate(35);
    expect(web).toHaveBeenCalledWith(35);
    expect(impact).not.toHaveBeenCalled();
  });

  it('uses the native haptics on an iPhone', () => {
    platform.name = 'ios';
    vibrate(35);
    vibrate([500, 60, 500]);
    expect(impact).toHaveBeenCalledTimes(1);
    expect(notification).toHaveBeenCalledTimes(1);
    expect(web).not.toHaveBeenCalled();
  });
});
