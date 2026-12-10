import { describe, expect, it } from 'vitest';

import { shouldOpenTermsConsent } from './shouldOpenTermsConsent';

const base = {
  hasScreen: true,
  userId: 'u1',
  isSubmitting: false,
  isNativeTabFocused: true,
  isUpdateRequired: false,
};

describe('약관 화면 노출', () => {
  it('shouldOpen_whenScreenAndFocused', () => {
    expect(shouldOpenTermsConsent(base)).toBe(true);
    expect(shouldOpenTermsConsent({ ...base, hasScreen: false })).toBe(false);
    expect(shouldOpenTermsConsent({ ...base, userId: undefined })).toBe(false);
    expect(shouldOpenTermsConsent({ ...base, isNativeTabFocused: false })).toBe(false);
  });

  it('shouldOpen_keepsOpenWhileSubmittingEvenIfBlurred', () => {
    expect(shouldOpenTermsConsent({ ...base, isSubmitting: true, isNativeTabFocused: false })).toBe(true);
  });

  it('shouldOpen_forcedUpdateWinsEvenWhileSubmitting', () => {
    expect(shouldOpenTermsConsent({ ...base, isSubmitting: true, isUpdateRequired: true })).toBe(false);
  });
});
