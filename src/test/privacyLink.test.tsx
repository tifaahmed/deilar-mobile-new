import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LegalSheet } from '../components/LegalPages';

vi.mock('../context/LanguageContext', () => ({ useLanguage: () => ({ isAr: true }) }));
vi.mock('../hooks/useCatalog', () => ({ useContact: () => ({}) }));

describe('privacy policy has one source', () => {
  it('opens the website page and keeps no copy of the text', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    render(<LegalSheet kind="privacy" onClose={() => {}} />);
    expect(document.body.textContent).not.toContain('الشاشات المفتوحة');
    fireEvent.click(screen.getByTestId('privacy-open'));
    expect(open).toHaveBeenCalledWith('https://deilar.com/ar/privacy', '_blank', 'noopener');
  });
});
