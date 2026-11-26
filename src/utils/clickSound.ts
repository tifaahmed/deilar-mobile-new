/** A short crisp «click» with a small buzz under the finger, for big 3D buttons. The sound is made with WebAudio (no file); silent if audio is blocked. */
import { vibrate } from './quizSfx';

/** Long enough for a phone's motor to be felt, short enough to stay a tap (Android; iPhones have no web vibration). */
export const CLICK_VIBRATE_MS = 35;

let ctx: AudioContext | null = null;

export function playClick(): void {
  vibrate(CLICK_VIBRATE_MS);
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const c = ctx;
    if (c.state === 'suspended') void c.resume();
    const t = c.currentTime;
    // High and very short only: any low or long layer is heard as a knock, not a click.
    const len = Math.floor(c.sampleRate * 0.012);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4;
    const noise = c.createBufferSource();
    noise.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3800;
    bp.Q.value = 1.2;
    const ng = c.createGain();
    ng.gain.value = 1.4;
    noise.connect(bp).connect(ng).connect(c.destination);
    noise.start(t);
    const osc = c.createOscillator();
    const og = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = 2000;
    og.gain.setValueAtTime(0.5, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.015);
    osc.connect(og).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.02);
  } catch {
    /* no audio: the button still works */
  }
}
