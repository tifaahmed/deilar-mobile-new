import { describe, expect, it } from 'vitest';
import { parseReferralCode } from '../utils/referral';

describe('referral links', () => {
  it('reads the code from https links, ?ref= and the deilar:// scheme', () => {
    expect(parseReferralCode('https://deilar.com/r/99999')).toBe('99999');
    expect(parseReferralCode('https://deilar.com/?ref=12345')).toBe('12345');
    expect(parseReferralCode('deilar://r/99999')).toBe('99999');
    expect(parseReferralCode('deilar://r/REG-55')).toBeNull();
    expect(parseReferralCode('deilar://other/99999')).toBeNull();
  });
});
