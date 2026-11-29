import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { HomeShelf } from '../components/HomeShelf';
import { LanguageProvider } from '../context/LanguageContext';

vi.mock('../router', async (orig) => ({ ...(await orig<typeof import('../router')>()), Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a> }));

const items = [{ id: 1, name: 'A', slug: 'a', logo: null, discount: null, type: null }] as never;
const shelves = () => render(
  <LanguageProvider>
    <HomeShelf kind="medical" sort="visits" title="one" items={items} />
    <HomeShelf kind="medical" sort="newest" title="two" items={items} />
  </LanguageProvider>,
);
const shaking = (key: string) => !!screen.getByTestId(`shelf-strip-${key}`).querySelector('.shelf-nudge');

describe('home strip shake', () => {
  it('stops only on the strip that was slid, and stays stopped', () => {
    const first = shelves();
    const strip = screen.getByTestId('shelf-strip-medical-visits');
    Object.defineProperty(strip, 'scrollLeft', { value: -40, configurable: true });
    fireEvent.scroll(strip);
    expect(shaking('medical-visits')).toBe(false);
    expect(shaking('medical-newest')).toBe(true);

    first.unmount();
    shelves();
    expect(shaking('medical-visits')).toBe(false);
    expect(shaking('medical-newest')).toBe(true);
  });
});
