/**
 * The tap «click» with a small buzz under the finger. The sound is ONE file, `src/assets/sounds/click.*` (see the README there):
 * replace it to change the sound everywhere. Played through WebAudio so it starts at once; if the file cannot be played yet, a
 * short synthesised click stands in. Silent if audio is blocked.
 */
import { vibrate } from './quizSfx';

/** Long enough for a phone's motor to be felt, short enough to stay a tap (Android; iPhones have no web vibration). */
export const CLICK_VIBRATE_MS = 35;

const files = import.meta.glob('../assets/sounds/click.{mp3,wav,ogg,m4a}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const CLICK_SOUND_URL: string | undefined = Object.values(files)[0];

let ctx: AudioContext | null = null;
let buffer: AudioBuffer | null = null;
let loading = false;

const context = (): AudioContext =>
  (ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)());

/** Reads and decodes the sound file once, so the first tap already has it. */
export function loadClick(): void {
  if (buffer || loading || !CLICK_SOUND_URL) return;
  try {
    const c = context();
    loading = true;
    void fetch(CLICK_SOUND_URL)
      .then((r) => r.arrayBuffer())
      .then((data) => c.decodeAudioData(data))
      .then((b) => { buffer = b; })
      .catch(() => undefined)
      .finally(() => { loading = false; });
  } catch {
    loading = false;
  }
}

export function playClick(): void {
  vibrate(CLICK_VIBRATE_MS);
  try {
    const c = context();
    if (c.state === 'suspended') void c.resume();
    if (buffer) {
      const source = c.createBufferSource();
      source.buffer = buffer;
      source.connect(c.destination);
      source.start();
      return;
    }
    loadClick();
    const t = c.currentTime;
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
