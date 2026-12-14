import { useEffect, useState } from 'react';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { apiGet } from '../api/http';

export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.deilar.card';
/**
 * iOS: «Update now» always opens THIS app's App Store page, fixed in the build — never a URL from the server (a TestFlight or
 * other link would send store users outside the App Store; Apple 2.2 / 2.5.19, 2026-12-14). The server only says which build is the oldest allowed.
 */
const IS_IOS = Capacitor.getPlatform() === 'ios';
export const APP_STORE_URL = 'https://apps.apple.com/app/id6825271113';

interface AppConfig {
  /** Lowest Android versionCode still allowed to run; anything older must update. */
  min_version_code?: number;
  /** Where "Update now" goes; defaults to this app's Play Store page. */
  store_url?: string;
  /** iOS: lowest build still allowed, and the App Store page. */
  ios_min_build?: number;
  ios_store_url?: string;
}

export interface ForceUpdate {
  required: boolean;
  storeUrl: string;
}

/**
 * Asks the server which build is the oldest allowed. Fails open: if the check
 * can't be made (offline, endpoint missing) the app keeps working rather than
 * locking everyone out.
 */
export function useForceUpdate(): ForceUpdate {
  const [state, setState] = useState<ForceUpdate>({ required: false, storeUrl: IS_IOS ? APP_STORE_URL : PLAY_STORE_URL });

  useEffect(() => {
    if (!__APP_VERSION_CODE__) return;

    // iOS compares its OWN build number (CFBundleVersion); __APP_VERSION_CODE__ is Android's versionCode.
    const iosBuild = IS_IOS ? App.getInfo().then((i) => Number(i.build) || 0, () => 0) : Promise.resolve(0);

    const check = () =>
      Promise.all([apiGet<AppConfig>('/mobile/app-config', {}, { ttl: 0 }), iosBuild]).then(
        ([cfg, build]) =>
          setState({
            required: IS_IOS ? build > 0 && (cfg.ios_min_build ?? 0) > build : (cfg.min_version_code ?? 0) > __APP_VERSION_CODE__,
            storeUrl: IS_IOS ? APP_STORE_URL : cfg.store_url || PLAY_STORE_URL,
          }),
        () => {},
      );

    check();

    // Re-check when the user comes back to the app, so a release made while it sat in the background is enforced.
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  return state;
}
