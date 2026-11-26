/** The quiz's right / wrong answer sounds, made with WebAudio (no files), and the phone's vibration. */
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** A buzz under the finger. iPhones have no web vibration, so the app there uses the native haptics: a tap for one pulse, an error buzz for a pattern. */
export function vibrate(pattern: number | number[]): void {
  try {
    if (Capacitor.getPlatform() === 'ios') {
      void (Array.isArray(pattern) ? Haptics.notification({ type: NotificationType.Error }) : Haptics.impact({ style: ImpactStyle.Medium })).catch(() => undefined);
      return;
    }
    navigator.vibrate?.(pattern);
  } catch {
    /* no vibration motor */
  }
}

/** A loud, ugly «bzzzt»: two detuned saw waves with a fast wobble, plus a long buzz in the phone. */
export function playWrongBuzz(sound = true): void {
  vibrate([500, 60, 500, 60, 350]);
  const c = ac();
  if (!sound || !c) return;
  const t = c.currentTime;
  const out = c.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(1, t + 0.01);
  out.gain.setValueAtTime(1, t + 0.8);
  out.gain.exponentialRampToValueAtTime(0.001, t + 1.05);
  // A limiter and a big master gain: as loud as the speaker allows.
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -3;
  comp.knee.value = 0;
  comp.ratio.value = 20;
  const master = c.createGain();
  master.gain.value = 3;
  out.connect(comp).connect(master).connect(c.destination);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2600;
  lp.connect(out);
  // The wobble that makes it a buzz.
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  lfo.frequency.value = 38;
  lfoGain.gain.value = 0.5;
  const buzz = c.createGain();
  buzz.gain.value = 0.9;
  lfo.connect(lfoGain).connect(buzz.gain);
  [110, 116, 55].forEach((f) => {
    const o = c.createOscillator();
    o.type = f === 55 ? 'square' : 'sawtooth';
    o.frequency.setValueAtTime(f, t);
    o.frequency.linearRampToValueAtTime(f * 0.8, t + 1.05);
    o.connect(buzz);
    o.start(t);
    o.stop(t + 1.07);
  });
  buzz.connect(lp);
  lfo.start(t);
  lfo.stop(t + 1.07);
}

/** A bright, happy rising chime: a major arpeggio of bell-like notes ending on a sparkle, with a light tap in the phone. */
export function playRightChime(sound = true): void {
  vibrate(60);
  const c = ac();
  if (!sound || !c) return;
  const t = c.currentTime;
  const bell = (freq: number, at: number, len: number, vol: number) => {
    [[1, vol], [2, vol * 0.35], [3, vol * 0.12]].forEach(([mult, v]) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.value = freq * mult;
      g.gain.setValueAtTime(0.0001, t + at);
      g.gain.exponentialRampToValueAtTime(v, t + at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
      o.connect(g).connect(c.destination);
      o.start(t + at);
      o.stop(t + at + len + 0.02);
    });
  };
  // C – E – G – C – E – G (a happy climb), the last two ringing longer.
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(f, i * 0.11, 0.5, 0.28));
  bell(1318.5, 0.46, 0.9, 0.26);
  bell(1567.98, 0.56, 1.1, 0.22);
}
