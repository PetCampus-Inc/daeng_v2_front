import { describe, expect, it } from 'vitest';

import type { OptionalConsents } from '@entities/user';

import { resolveRecordingConsentMessage } from './resolveRecordingConsentMessage';

const consents = (agreed: boolean | null): OptionalConsents => ({
  observedAt: 500,
  items:
    agreed === null
      ? []
      : [
          {
            type: 'ANALYTICS_CONSENT',
            title: 't',
            legalDocumentId: 1,
            agreed,
            needsResponse: false,
            changedAt: null,
          },
        ],
});

describe('resolveRecordingConsentMessage', () => {
  it('noUser_returnsDisabledWithNow', () => {
    expect(resolveRecordingConsentMessage({ userId: null, consents: undefined, now: 900 })).toEqual({
      enabled: false,
      observedAt: 900,
    });
  });

  it('userButConsentsNotLoaded_returnsNull', () => {
    expect(resolveRecordingConsentMessage({ userId: 'user1', consents: undefined, now: 900 })).toBeNull();
  });

  it('consentsLoadFailedWithoutData_returnsDisabledWithNow', () => {
    expect(
      resolveRecordingConsentMessage({ userId: 'user1', consents: undefined, now: 900, loadFailed: true })
    ).toEqual({ enabled: false, observedAt: 900 });
  });

  it('consentsLoadFailedButCached_usesCachedValue', () => {
    expect(
      resolveRecordingConsentMessage({ userId: 'user1', consents: consents(true), now: 900, loadFailed: true })
    ).toEqual({ enabled: true, observedAt: 500 });
  });

  it('agreedTrue_returnsEnabledWithObservedAt', () => {
    expect(resolveRecordingConsentMessage({ userId: 'user1', consents: consents(true), now: 900 })).toEqual({
      enabled: true,
      observedAt: 500,
    });
  });

  it('agreedFalse_returnsDisabled', () => {
    expect(resolveRecordingConsentMessage({ userId: 'user1', consents: consents(false), now: 900 })).toEqual({
      enabled: false,
      observedAt: 500,
    });
  });

  it('noAnalyticsItem_returnsDisabled', () => {
    expect(resolveRecordingConsentMessage({ userId: 'user1', consents: consents(null), now: 900 })).toEqual({
      enabled: false,
      observedAt: 500,
    });
  });

  it('excludedUser_alwaysDisabled', () => {
    expect(resolveRecordingConsentMessage({ userId: '4LPWCATV', consents: consents(true), now: 900 })).toEqual({
      enabled: false,
      observedAt: 500,
    });
  });
});
