import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Header } from '../components/Header';
import { LanguageProvider } from '../context/LanguageContext';
import { updateSession } from '../utils/session';
import { saveArea } from '../utils/area';

vi.mock('../components/AreaModal', () => ({ AreaModal: () => <div>area-popup</div> }));
vi.mock('../router', async (orig) => ({ ...(await orig<typeof import('../router')>()), Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a> }));

const header = () => render(
  <LanguageProvider>
    <Header currentLocationName="Giza" currentPoint={{ lat: 30, lng: 31 }} />
  </LanguageProvider>,
);

describe('Header', () => {
  it('shows the first name and a marker that opens the area popup, never a dropdown', async () => {
    updateSession({ name: 'Mostafa Ahmed Ali' });
    const { container } = header();
    expect(screen.getByText('Mostafa')).toBeTruthy();
    expect(screen.queryByText(/Ahmed/)).toBeNull();
    expect(screen.queryByText('Giza')).toBeNull();

    // No saved area (this is when the old dropdown used to appear).
    fireEvent.click(container.querySelector('button[aria-label]') as HTMLElement);
    expect(await screen.findByText('area-popup')).toBeTruthy();
    expect(container.querySelector('div.absolute.top-full')).toBeNull();
  });

  it('opens the same popup when an area is already saved', async () => {
    saveArea({ governorate: { id: 1, name: 'Giza' } });
    updateSession({ name: 'Mostafa' });
    const { container } = header();
    fireEvent.click(container.querySelector('button[aria-label]') as HTMLElement);
    expect(await screen.findByText('area-popup')).toBeTruthy();
    saveArea(null);
  });

  it('never hides the name, signed in or not', () => {
    updateSession({ name: 'Mostafa Ahmed Ali', token: 't' });
    header();
    expect(screen.getByText('Mostafa').className).not.toContain('hidden');
  });
});
