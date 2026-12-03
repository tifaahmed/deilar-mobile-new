import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DobPicker } from '../components/DobPicker';
import { LanguageProvider } from '../context/LanguageContext';

describe('date of birth', () => {
  it('takes day, month and year from a popup grid, keeping the day valid', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<LanguageProvider><DobPicker value="1996-03-31" onChange={onChange} /></LanguageProvider>);

    await user.click(screen.getByTestId('dob-day'));
    await user.click(screen.getByRole('button', { name: '30' }));
    expect(onChange).toHaveBeenLastCalledWith('1996-03-30');

    await user.click(screen.getByTestId('dob-month'));
    await user.click(screen.getByRole('button', { name: /February/ }));
    expect(onChange).toHaveBeenLastCalledWith('1996-02-29');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('dob-year'));
    await user.click(screen.getByRole('button', { name: '1995' }));
    expect(onChange).toHaveBeenLastCalledWith('1995-02-28');
  });
});
