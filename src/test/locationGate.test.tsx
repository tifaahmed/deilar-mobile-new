import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { LocationGate, NearestPrompt } from '../components/LocationGate';

vi.mock('../context/LanguageContext', () => ({ useLanguage: () => ({ isAr: true }) }));
vi.mock('../utils/popupHash', () => ({ usePopupHash: () => undefined }));

describe('LocationGate', () => {
  it('skip button works even while a fix is being fetched', () => {
    (navigator as any).geolocation = { getCurrentPosition: vi.fn() };
    const onSkip = vi.fn();
    render(<LocationGate onGranted={vi.fn()} onSkip={onSkip} />);
    fireEvent.click(screen.getByText('اسمح بتحديد الموقع'));
    fireEvent.click(screen.getByText('تخطي'));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it('tapping outside the card dismisses it, tapping inside does not', () => {
    const onSkip = vi.fn();
    render(<LocationGate onGranted={vi.fn()} onSkip={onSkip} />);
    fireEvent.click(screen.getByText(/عشان نوريك أقرب/));
    expect(onSkip).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('location-backdrop'));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it('the "location is set" popup also has Skip and closes on a tap outside', () => {
    const onSkip = vi.fn();
    const onGo = vi.fn();
    render(<NearestPrompt onGo={onGo} onSkip={onSkip} />);
    fireEvent.click(screen.getByText('موقعك اتحدد'));
    expect(onSkip).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('تخطي'));
    expect(onSkip).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('nearest-backdrop'));
    expect(onSkip).toHaveBeenCalledTimes(2);
    expect(onGo).not.toHaveBeenCalled();
  });
});
