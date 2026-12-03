import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

const apiGet = vi.hoisted(() => vi.fn());
vi.mock('../api/http', () => ({ apiGet }));

import { useFloatingIcons } from '../utils/floatingIcons';

beforeEach(() => { localStorage.clear(); apiGet.mockReset(); });

describe('floating icon switches', () => {
  it('draws what the dashboard says and remembers it', async () => {
    apiGet.mockResolvedValue({ floating_icons: { refer_provider: true, whatsapp: false } });
    const first = renderHook(() => useFloatingIcons());
    await waitFor(() => expect(first.result.current).toEqual({ referProvider: true, whatsapp: false }));
    apiGet.mockRejectedValue(new Error('offline'));
    expect(renderHook(() => useFloatingIcons()).result.current).toEqual({ referProvider: true, whatsapp: false });
  });

  it('keeps WhatsApp only when never told', () => {
    apiGet.mockResolvedValue({});
    expect(renderHook(() => useFloatingIcons()).result.current).toEqual({ referProvider: false, whatsapp: true });
  });
});

describe('floating icon stacking', () => {
  // Above everything on the page, under every popup (owner, 2026-12-01).
  it('sits at 900, below the popups at 950 and up', async () => {
    const { readFileSync } = await import('node:fs');
    for (const file of ['FloatingContactButton', 'ReferProviderButton']) {
      expect(readFileSync(`src/components/${file}.tsx`, 'utf8')).toContain('z-[900]');
    }
  });
});
