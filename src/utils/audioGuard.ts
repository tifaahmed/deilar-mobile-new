/**
 * The app makes no sound while it is out of sight (the phone's home button, another app on top, the screen off, the browser tab hidden).
 * Every AudioContext the app creates is remembered; going to the background suspends them all, coming back resumes them, and while the app
 * is hidden nothing can resume one (a clock running out in the background cannot buzz). Installed once in `main.tsx`.
 */
let hidden = false;
const contexts = new Set<AudioContext>();

/** True while the app is not on screen. */
export const appIsHidden = (): boolean => hidden;

function apply(next: boolean): void {
  if (hidden === next) return;
  hidden = next;
  contexts.forEach((c) => {
    try {
      void (next ? c.suspend() : c.resume());
    } catch {
      /* a closed context: nothing to do */
    }
  });
}

export function installAudioGuard(onBackground?: (hiddenNow: boolean) => void): void {
  if (typeof window === 'undefined') return;

  const Native = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (Native && !(window as unknown as { __audioGuard?: boolean }).__audioGuard) {
    (window as unknown as { __audioGuard?: boolean }).__audioGuard = true;
    class GuardedAudioContext extends Native {
      constructor(...args: ConstructorParameters<typeof AudioContext>) {
        super(...args);
        contexts.add(this);
        if (hidden) void super.suspend();
      }

      resume(): Promise<void> {
        return hidden ? Promise.resolve() : super.resume();
      }
    }
    window.AudioContext = GuardedAudioContext as unknown as typeof AudioContext;
  }

  const sync = () => { const h = document.visibilityState === 'hidden'; apply(h); onBackground?.(h); };
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => { apply(true); onBackground?.(true); });
  window.addEventListener('pageshow', sync);
  sync();
}

/** Called by the native shell too (Capacitor's appStateChange), which is more reliable than the page events on some phones. */
export const setAppActive = (active: boolean): void => apply(!active);
