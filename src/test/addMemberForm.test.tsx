import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fam = vi.hoisted(() => ({ addFamilyMember: vi.fn() }));
vi.mock('../api/family', async (orig) => ({ ...(await orig<typeof import('../api/family')>()), addFamilyMember: fam.addFamilyMember }));

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AddMemberForm } from '../components/AddMemberForm';

const setup = (onSent = vi.fn()) => {
  const { container } = render(<AddMemberForm token="t" isAr isDark={false} onCancel={() => {}} onSent={onSent} />);
  const text = container.querySelectorAll('input[type="text"]');
  return { container, name: text[0] as HTMLInputElement };
};
const fill = (c: ReturnType<typeof setup>, phone = '01012345678') => {
  fireEvent.change(c.name, { target: { value: 'Mona Hassan' } });
  fireEvent.change(screen.getByLabelText('رقم الهاتف'), { target: { value: phone } });
};

describe('adding a relative other than a child', () => {
  beforeEach(() => { vi.clearAllMocks(); fam.addFamilyMember.mockResolvedValue(undefined); });

  it('stays disabled until name and phone are given, and does not show national id', () => {
    const c = setup();
    expect(c.container.querySelectorAll('input[type="file"]').length).toBe(0);
    expect(screen.queryByLabelText('الرقم القومي')).toBeNull();
    expect(screen.queryByText('الرقم القومي')).toBeNull();
    const send = screen.getByRole('button', { name: /^ضيف$/ }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fireEvent.change(c.name, { target: { value: 'Mona' } }); // not a full name
    expect(send.disabled).toBe(true);
    fill(c);
    expect(send.disabled).toBe(false);
  });

  it('refuses a phone that is too short, and letters never get into the field', () => {
    const c = setup();
    fill(c, '123');
    const send = screen.getByRole('button', { name: /^ضيف$/ }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('رقم الهاتف'), { target: { value: 'abc' } });
    expect((screen.getByLabelText('رقم الهاتف') as HTMLInputElement).value).toBe('');
    expect(send.disabled).toBe(true);
  });

  it('posts the phone and no national id/picture fields', async () => {
    const c = setup();
    fill(c, '01012345678');
    fireEvent.click(screen.getByRole('button', { name: /^ضيف$/ }));
    await waitFor(() => expect(fam.addFamilyMember).toHaveBeenCalledTimes(1));
    const body = fam.addFamilyMember.mock.calls[0][1] as FormData;
    expect(body.get('phone')).toBe('01012345678');
    expect(body.has('national_id')).toBe(false);
    expect(['id_front', 'id_back', 'photo'].some((k) => body.has(k))).toBe(false);
  });
});

describe('relationship popup', () => {
  it('opens as a popup, and the first option can be picked again after another', () => {
    setup();
    const trigger = screen.getByTestId('relationship');
    expect(trigger.textContent).toContain('زوجة');
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('relationship-mother'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger.textContent).toContain('والدة');
    expect(window.location.hash).toBe('#relative-mother');
    fireEvent.click(trigger);
    fireEvent.click(screen.getByTestId('relationship-wife'));
    expect(trigger.textContent).toContain('زوجة');
  });
});
