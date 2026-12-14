import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AddMemberForm } from '../components/AddMemberForm';
import { AddChildForm } from '../components/AddChildForm';
import { LanguageProvider } from '../context/LanguageContext';

describe('going back from an add form to «who do you want to add?»', () => {
  it('the relative form (father) has a back button that calls onBack and drops the #relative-… hash', () => {
    window.history.replaceState(null, '', '/card/members#relative-father');
    const onBack = vi.fn();
    const { unmount } = render(<AddMemberForm token="t" isAr isDark={false} onCancel={() => {}} onBack={onBack} onSent={() => {}} />);
    fireEvent.click(screen.getByTestId('add-back'));
    expect(onBack).toHaveBeenCalledTimes(1);
    unmount();
    expect(window.location.hash).toBe('');
  });

  it('the child form has one too, and none is shown when no onBack is given', () => {
    const onBack = vi.fn();
    const { unmount } = render(<LanguageProvider><AddChildForm token="t" isAr isDark={false} fatherName="Ali" onCancel={() => {}} onBack={onBack} onSent={() => {}} /></LanguageProvider>);
    fireEvent.click(screen.getByTestId('add-back'));
    expect(onBack).toHaveBeenCalledTimes(1);
    unmount();
    render(<AddMemberForm token="t" isAr isDark={false} onCancel={() => {}} onSent={() => {}} />);
    expect(screen.queryByTestId('add-back')).toBeNull();
  });
});
