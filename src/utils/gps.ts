import { useSyncExternalStore } from 'react';
import { calculateDistanceKm } from './geo';

const KEY = 'deilar_gps';

/** Two fixes closer than this (km) are the same place for the "your location is set" prompt. */
export const SAME_SPOT_KM = 0.5;

export interface GpsPoint {
  lat: number;
  lng: number;
}

/*
 * Apple 2.5.19: the device location is taken ONLY when the member presses «قريب مني» and lives in memory
 * until the app closes. It is never written to the phone, so opening the app sends no location.
 */
let shared: GpsPoint | null = null;
const listeners = new Set<() => void>();

// Older builds kept the last fix here and sent it again on every launch.
try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ }

/** The point shared with «قريب مني» in this session, or null. */
export function getSavedGps(): GpsPoint | null {
  return shared;
}

export function saveGps(point: GpsPoint | null) {
  shared = point;
  listeners.forEach((l) => l());
}

export const useSharedPoint = (): GpsPoint | null =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getSavedGps,
  );

/** Asks the phone once. Call it from a tap only. Resolves null when refused or unavailable. */
export function requestNearMe(): Promise<GpsPoint | null> {
  if (!navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        saveGps(p);
        resolve(p);
      },
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60_000 },
    );
  });
}

/** Whether two fixes are the same place or very near each other. */
export const isSameSpot = (a: GpsPoint, b: GpsPoint): boolean => calculateDistanceKm(a.lat, a.lng, b.lat, b.lng) <= SAME_SPOT_KM;
