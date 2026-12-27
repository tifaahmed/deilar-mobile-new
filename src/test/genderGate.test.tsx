import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const fetchProfile = vi.fn();
vi.mock('../api/auth', () => ({ fetchProfile: (t: string) => fetchProfile(t) }));

import { GenderGate } from '../components/GenderGate';

const gate = (go = () => {}) => render(<GenderGate token="t" isAr={false} onSetGender={go}>{(g) => <p data-testid="form">gender:{g}</p>}</GenderGate>);

describe('a relative is added only once the member has a gender on file', () => {
  it('asks for the gender instead of drawing the form', async () => {
    fetchProfile.mockResolvedValueOnce({ gender: null });
    const go = vi.fn();
    gate(go);
    fireEvent.click(await screen.findByTestId('gender-needed-go'));
    expect(go).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('form')).toBeNull();
  });

  it('passes the saved gender to the form', async () => {
    fetchProfile.mockResolvedValueOnce({ gender: 'female' });
    gate();
    expect((await screen.findByTestId('form')).textContent).toBe('gender:female');
  });

  it('still opens the form when the profile cannot be read', async () => {
    fetchProfile.mockRejectedValueOnce(new Error('offline'));
    gate();
    expect(await screen.findByTestId('form')).toBeTruthy();
  });
});
