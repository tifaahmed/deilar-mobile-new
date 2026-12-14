import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

/**
 * Apple 2.5.19 (2026-12-14): what the iOS build must keep doing.
 * - Find friends reads phone numbers ONLY (the consent screen and NSContactsUsageDescription say "no names").
 * - Saving a picture on iOS goes through the share sheet (GallerySaver is Android-only).
 * - «Update now» on iOS opens the App Store page fixed in the build, never a server URL (e.g. TestFlight).
 */
const native = vi.hoisted(() => ({
  getContacts: vi.fn(async (_o: unknown) => ({ contacts: [{ name: { display: 'Secret Name' }, phones: [{ number: '01022222222' }] }] })),
  requestPermissions: vi.fn(async () => ({ contacts: 'granted' })),
  gallerySave: vi.fn(async () => ({ path: '' })),
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios', isPluginAvailable: () => true },
  registerPlugin: (name: string) => (name === 'Contacts' ? { getContacts: native.getContacts, requestPermissions: native.requestPermissions } : { save: native.gallerySave }),
}));
const fs = vi.hoisted(() => ({ writeFile: vi.fn(async () => ({ uri: 'file:///cache/card.png' })) }));
vi.mock('@capacitor/filesystem', () => ({ Filesystem: fs, Directory: { Cache: 'CACHE' } }));
const share = vi.hoisted(() => ({ share: vi.fn(async () => ({})) }));
vi.mock('@capacitor/share', () => ({ Share: share }));
vi.mock('@capacitor/app', () => ({ App: { getInfo: async () => ({ build: '14' }) } }));
const http = vi.hoisted(() => ({ apiGet: vi.fn() }));
vi.mock('../api/http', () => ({ apiGet: http.apiGet }));

beforeEach(() => vi.clearAllMocks());

describe('Apple review: iOS build', () => {
  it('reads phone numbers only from the contacts, never names', async () => {
    const { readContacts } = await import('../utils/contacts');
    const list = await readContacts();
    expect(native.getContacts).toHaveBeenCalledWith({ projection: { name: false, phones: true } });
    expect(list).toEqual([{ phone: '01022222222', name: '' }]);
  });

  it('saves a picture through the share sheet on iOS, not the Android gallery plugin', async () => {
    const { saveImage } = await import('../utils/saveImage');
    await saveImage(new Blob(['x'], { type: 'image/png' }), 'card.png');
    expect(fs.writeFile).toHaveBeenCalled();
    expect(share.share).toHaveBeenCalledWith({ files: ['file:///cache/card.png'] });
    expect(native.gallerySave).not.toHaveBeenCalled();
  });

  it('closing the share sheet is not an error', async () => {
    share.share.mockRejectedValueOnce(new Error('Share canceled'));
    const { saveImage } = await import('../utils/saveImage');
    await expect(saveImage(new Blob(['x']), 'card.png')).resolves.toBeUndefined();
  });

  it('force update on iOS uses its own build number and always the App Store page', async () => {
    http.apiGet.mockResolvedValue({ ios_min_build: 15, ios_store_url: 'https://testflight.apple.com/join/x' });
    const { useForceUpdate, APP_STORE_URL } = await import('../utils/forceUpdate');
    const { result } = renderHook(() => useForceUpdate());
    await waitFor(() => expect(result.current.required).toBe(true));
    expect(result.current.storeUrl).toBe(APP_STORE_URL);
    expect(APP_STORE_URL).toMatch(/^https:\/\/apps\.apple\.com\//);
  });

  it('no forced update when the iOS build is new enough', async () => {
    http.apiGet.mockResolvedValue({ ios_min_build: 7, ios_store_url: 'https://testflight.apple.com/join/x' });
    const { useForceUpdate } = await import('../utils/forceUpdate');
    const { result } = renderHook(() => useForceUpdate());
    await waitFor(() => expect(http.apiGet).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    expect(result.current.required).toBe(false);
  });
});
