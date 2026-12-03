import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MembershipCardImage } from '../components/MembershipCardImage';
import type { Beneficiary } from '../types';

const beneficiary = { id: 'holder', name: 'Mona', cardNumber: '123456' } as Beneficiary;

describe('a card with no back', () => {
  it('never flips and never asks for the back picture', () => {
    const onToggle = vi.fn();
    render(<MembershipCardImage number="123456" beneficiary={beneficiary} isFlipped onToggleFlip={onToggle} hasBack={false} />);
    fireEvent.load(screen.getByAltText('Membership card front'));
    fireEvent.click(screen.getByTestId('member-card'));
    expect(onToggle).not.toHaveBeenCalled();
    expect(screen.getByTestId('member-card').className).not.toContain('rotate-y-180');
    expect(screen.queryByAltText('Membership card back')).toBeNull();
  });

  it('flips when it has one, and turns back to the front if that picture cannot be had', () => {
    const onToggle = vi.fn();
    render(<MembershipCardImage number="123456" beneficiary={beneficiary} isFlipped onToggleFlip={onToggle} />);
    fireEvent.click(screen.getByTestId('member-card'));
    expect(onToggle).toHaveBeenCalled();
    fireEvent.error(screen.getByAltText('Membership card back'));
    expect(screen.getByTestId('member-card').className).not.toContain('rotate-y-180');
  });
});
