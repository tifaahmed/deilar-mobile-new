import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DobPicker } from '../components/DobPicker';
import { WheelDatePicker } from '../components/WheelDatePicker';
import { LanguageProvider } from '../context/LanguageContext';

const pick = async (user: ReturnType<typeof userEvent.setup>, wheel: string, name: string) =>
  user.click(within(screen.getByTestId(wheel)).getByRole('option', { name }));

describe('date wheels', () => {
  it('opens three wheels, keeps the day valid and reports only on Done', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<LanguageProvider><DobPicker value="1996-03-31" onChange={onChange} /></LanguageProvider>);

    await user.click(screen.getByTestId('dob'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await pick(user, 'dob-day', '30');
    await pick(user, 'dob-month', 'February');
    // 30 February does not exist: the day is cut to the month's length.
    await pick(user, 'dob-year', '1995');
    expect(onChange).not.toHaveBeenCalled();

    await user.click(screen.getByTestId('dob-done'));
    expect(onChange).toHaveBeenLastCalledWith('1995-02-28');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('cancel changes nothing, and a date after the latest allowed one is pulled back', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<LanguageProvider><WheelDatePicker testId="d" value="" max="2020-06-15" onChange={onChange} /></LanguageProvider>);

    await user.click(screen.getByTestId('d'));
    await pick(user, 'd-year', '2020');
    await pick(user, 'd-month', 'December');
    await user.click(screen.getByTestId('d-done'));
    expect(onChange).toHaveBeenLastCalledWith('2020-06-15');

    await user.click(screen.getByTestId('d'));
    await user.click(screen.getByRole('button', { name: /Cancel|إلغاء/ }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
