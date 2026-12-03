import { useEffect, useState } from 'react';
import { apiGet } from '../api/http';

/** Which floating icons to draw: the admin's switches (`/mobile/app-config`). */
export interface FloatingIcons {
  referProvider: boolean;
  whatsapp: boolean;
}

const KEY = 'deilar_floating_icons';
/** Until the server answers (first launch offline, or an older backend): WhatsApp shown, recommend-a-provider hidden. */
const DEFAULTS: FloatingIcons = { referProvider: false, whatsapp: true };

const saved = (): FloatingIcons => {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<FloatingIcons>) };
  } catch {
    return DEFAULTS;
  }
};

export function useFloatingIcons(): FloatingIcons {
  const [icons, setIcons] = useState(saved);

  useEffect(() => {
    let live = true;
    const read = () =>
      apiGet<{ floating_icons?: { refer_provider?: boolean; whatsapp?: boolean } }>('/mobile/app-config', {}, { ttl: 0 }).then(
        (cfg) => {
          const f = cfg?.floating_icons;
          if (!live || !f) return;
          const next = { referProvider: f.refer_provider === true, whatsapp: f.whatsapp !== false };
          setIcons(next);
          try {
            localStorage.setItem(KEY, JSON.stringify(next));
          } catch {
            /* asked again next launch */
          }
        },
        () => undefined,
      );

    void read();
    // A switch flipped while the app sat in the background applies when the member comes back.
    const onVisible = () => document.visibilityState === 'visible' && void read();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return icons;
}
