import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ apiPost: vi.fn(), apiDelete: vi.fn() }));
const plugin = vi.hoisted(() => {
  const handlers: Record<string, (v: unknown) => void> = {};
  return {
    handlers,
    addListener: vi.fn(async (name: string, fn: (v: unknown) => void) => { handlers[name] = fn; }),
    checkPermissions: vi.fn(async () => ({ receive: 'granted' })),
    requestPermissions: vi.fn(),
    register: vi.fn(async () => { handlers.registration({ value: 'device-token-0123456789-abcdef' }); }),
  };
});
vi.mock('../api/http', () => api);
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' } }));
vi.mock('@capacitor/push-notifications', () => ({ PushNotifications: plugin }));
vi.mock('@capacitor/browser', () => ({ Browser: { open: vi.fn() } }));
vi.mock('../router', () => ({ navigate: vi.fn() }));

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('push token', () => {
  beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
    api.apiPost.mockReset().mockResolvedValue({});
    api.apiDelete.mockReset().mockResolvedValue({});
  });

  it('is deleted on sign-out and not sent straight back', async () => {
    const { startPush, stopPush } = await import('../utils/push');
    await startPush('member-token');
    await flush();
    expect(api.apiPost).toHaveBeenCalledTimes(1);

    await stopPush();
    await startPush(undefined);

    expect(api.apiDelete).toHaveBeenCalledWith('/mobile/push-token', '', { token: 'device-token-0123456789-abcdef' });
    expect(api.apiPost).toHaveBeenCalledTimes(1);
  });

  it('retries a delete that could not reach the server', async () => {
    api.apiDelete.mockRejectedValueOnce(new Error('offline'));
    const first = await import('../utils/push');
    await first.startPush('member-token');
    await flush();
    await first.stopPush();
    vi.resetModules();
    api.apiDelete.mockClear();

    const next = await import('../utils/push');
    await next.startPush(undefined);

    expect(api.apiDelete).toHaveBeenCalledWith('/mobile/push-token', '', { token: 'device-token-0123456789-abcdef' });
  });
});

describe('where a notification may lead', () => {
  it('allows app paths and https://deilar.com only', async () => {
    const { pushTarget } = await import('../utils/push');
    expect(pushTarget('/store/map')).toBe('app');
    expect(pushTarget('https://deilar.com/ar/privacy')).toBe('site');
    for (const url of ['http://deilar.com/x', 'https://www.deilar.com/x', 'https://deilar.com.evil.example/x', 'https://evil.example/?u=https://deilar.com',
      'https://deilar.com@evil.example/', 'https://deilar.com:8443/', '//evil.example/x', '/\\evil.example', 'javascript:alert(1)', 'deilar.com']) {
      expect(pushTarget(url), url).toBeNull();
    }
  });
});
