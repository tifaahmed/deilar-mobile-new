import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NearMeButton } from '../components/NearMeButton';
import { getSavedGps, saveGps } from '../utils/gps';

vi.mock('../context/LanguageContext', () => ({ useLanguage: () => ({ isAr: true }) }));

const locate = vi.fn((ok: PositionCallback) => ok({ coords: { latitude: 31.2, longitude: 29.9 } } as GeolocationPosition));

describe('location is read only on «قريب مني»', () => {
  beforeEach(() => {
    saveGps(null);
    locate.mockClear();
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: locate } });
  });

  it('shows the button without reading anything, then reads once on the tap and stores nothing', async () => {
    render(<NearMeButton />);
    expect(locate).not.toHaveBeenCalled();
    expect(getSavedGps()).toBeNull();

    fireEvent.click(screen.getByTestId('near-me'));

    await waitFor(() => expect(getSavedGps()).toEqual({ lat: 31.2, lng: 29.9 }));
    expect(locate).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('deilar_gps')).toBeNull();
  });

  it('a fix saved by an older build is removed and never used', async () => {
    localStorage.setItem('deilar_gps', '{"lat":1,"lng":2}');
    vi.resetModules();
    const fresh = await import('../utils/gps');

    expect(fresh.getSavedGps()).toBeNull();
    expect(localStorage.getItem('deilar_gps')).toBeNull();
  });
});
