import { describe, expect, it, vi } from 'vitest';

describe('no sound while the app is out of sight', () => {
  it('suspends every audio context in the background, resumes them on return and cannot resume one while hidden', async () => {
    const log: string[] = [];
    class FakeContext {
      state = 'running';
      suspend() { log.push('suspend'); return Promise.resolve(); }
      resume() { log.push('resume'); return Promise.resolve(); }
    }
    (window as unknown as { AudioContext: unknown }).AudioContext = FakeContext;
    const { installAudioGuard, setAppActive, appIsHidden } = await import('../utils/audioGuard');
    installAudioGuard();

    const c = new window.AudioContext();
    setAppActive(false);
    expect(appIsHidden()).toBe(true);
    expect(log).toEqual(['suspend']);

    // A clock running out in the background asks for sound: nothing resumes.
    await c.resume();
    expect(log).toEqual(['suspend']);

    // A context made while hidden starts suspended.
    new window.AudioContext();
    expect(log).toEqual(['suspend', 'suspend']);

    setAppActive(true);
    expect(appIsHidden()).toBe(false);
    expect(log.filter((l) => l === 'resume').length).toBe(2);
    vi.restoreAllMocks();
  });
});
