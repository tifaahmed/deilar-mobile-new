import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const click = vi.hoisted(() => ({ playClick: vi.fn(), loadClick: vi.fn() }));
vi.mock('../utils/clickSound', () => click);

import { installTapFeedback } from '../utils/tapFeedback';
import { KEY_DOWN_MS, KEY_UP_MS } from '../components/ui/Key3D';

describe('every tap is a 3D key', () => {
  let remove: () => void;
  beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); document.documentElement.setAttribute('data-game', ''); remove = installTapFeedback({ trustedOnly: false }); });
  afterEach(() => { document.documentElement.removeAttribute('data-game'); remove(); vi.useRealTimers(); document.body.innerHTML = ''; });

  const make = (html: string, selector: string) => {
    document.body.innerHTML = html;
    const el = document.querySelector(selector) as Element;
    const acted = vi.fn();
    el.addEventListener('click', acted);
    return { el, acted };
  };
  const finger = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));

  it('sinks, comes back up and only then acts, once', () => {
    const { el, acted } = make('<button><i></i></button>', 'i');
    const key = el.parentElement!;
    finger(el);
    expect(click.playClick).toHaveBeenCalledTimes(1);
    expect(key.hasAttribute('data-pressed')).toBe(true);
    expect(acted).not.toHaveBeenCalled();
    vi.advanceTimersByTime(KEY_DOWN_MS);
    expect(key.hasAttribute('data-pressed')).toBe(false);
    expect(acted).not.toHaveBeenCalled();
    vi.advanceTimersByTime(KEY_UP_MS);
    expect(acted).toHaveBeenCalledTimes(1);
    expect(click.playClick).toHaveBeenCalledTimes(1);
  });

  it('does nothing outside the games: no press, no click sound, acts at once', () => {
    document.documentElement.removeAttribute('data-game');
    const { el, acted } = make('<button>x</button>', 'button');
    finger(el);
    expect(click.playClick).not.toHaveBeenCalled();
    expect(el.hasAttribute('data-pressed')).toBe(false);
    expect(acted).toHaveBeenCalledTimes(1);
  });

  it('still submits a form after the delay', () => {
    const { el } = make('<form><button type="submit">x</button></form>', 'button');
    const submit = vi.fn((e: Event) => e.preventDefault());
    document.querySelector('form')!.addEventListener('submit', submit);
    finger(el);
    expect(submit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(KEY_DOWN_MS + KEY_UP_MS);
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('acts at once for links that leave the app, fields, and keyboard or code presses', () => {
    for (const [html, at] of [['<a href="tel:0100">x</a>', 'a'], ['<a target="_blank" href="#x">x</a>', 'a'], ['<input type="checkbox">', 'input']]) {
      const { el, acted } = make(html, at);
      finger(el);
      expect(acted).toHaveBeenCalledTimes(1);
    }
    const { el, acted } = make('<button>x</button>', 'button');
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(acted).toHaveBeenCalledTimes(1);
  });

  it('is silent on plain text, disabled buttons and elements with their own feedback', () => {
    for (const [html, at] of [['<p>x</p>', 'p'], ['<button disabled><span>x</span></button>', 'span'], ['<div data-no-click><button>x</button></div>', 'button']]) finger(make(html, at).el);
    expect(click.playClick).not.toHaveBeenCalled();
  });

  it('does not move an element placed by its own transform', () => {
    const { el, acted } = make('<div role="button" style="transform: translate(5px, 5px)">x</div>', 'div');
    finger(el);
    expect(el.hasAttribute('data-pressed')).toBe(false);
    expect(acted).toHaveBeenCalledTimes(1);
  });

  it('ignores clicks made by code when installed for real', () => {
    remove();
    remove = installTapFeedback();
    finger(make('<button>x</button>', 'button').el);
    expect(click.playClick).not.toHaveBeenCalled();
  });
});
