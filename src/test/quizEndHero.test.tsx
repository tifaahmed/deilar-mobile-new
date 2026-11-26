import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { LanguageProvider } from '../context/LanguageContext';
import { QuizEndHero } from '../components/QuizEndHero';

const show = (score: number, total: number, play: boolean) => render(<LanguageProvider><QuizEndHero score={score} total={total} play={play} /></LanguageProvider>);
const text = (id: string) => screen.getByTestId(id).textContent;

describe('the end-of-game points', () => {
  beforeEach(() => { localStorage.setItem('deilar_language', 'ar'); vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined); });
  afterEach(() => { cleanup(); localStorage.clear(); });

  it('starts with the old balance and the won points, then moves them across', async () => {
    show(750, 2000, true);
    expect(text('quiz-end-title')).toContain('مبروك! كسبت 750 نقطة');
    expect(text('quiz-end-total')).toBe('1,250');
    expect(text('quiz-end-won')).toBe('+750');
    await waitFor(() => expect(text('quiz-end-total')).toBe('2,000'), { timeout: 5000 });
    expect(text('quiz-end-won')).toBe('0');
  }, 8000);

  it('draws the end state after a reload, with no coins', () => {
    show(750, 2000, false);
    expect(text('quiz-end-total')).toBe('2,000');
    expect(screen.queryByTestId('quiz-end-coins')).toBeNull();
  });

  it('says nothing was won without coins', () => {
    show(0, 300, true);
    expect(text('quiz-end-title')).toContain('مكسبتش');
    expect(screen.queryByTestId('quiz-end-coins')).toBeNull();
  });
});
