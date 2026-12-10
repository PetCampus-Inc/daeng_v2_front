import { describe, expect, it } from 'vitest';

import type { OptionalConsentItem } from '@entities/user';

import { resolveTermsConsentScreen } from './resolveTermsConsentScreen';

const item = (overrides: Partial<OptionalConsentItem> = {}): OptionalConsentItem => ({
  type: 'ANALYTICS_CONSENT',
  title: 't',
  legalDocumentId: 1,
  agreed: false,
  needsResponse: true,
  changedAt: null,
  ...overrides,
});

describe('resolveTermsConsentScreen', () => {
  it('requiredUnknown_returnsNull', () => {
    expect(resolveTermsConsentScreen({ hasAgreedRequiredTerms: undefined, recordingSupported: true, items: [item()] })).toBeNull();
  });

  it('supportUnknown_returnsNull', () => {
    expect(resolveTermsConsentScreen({ hasAgreedRequiredTerms: false, recordingSupported: null, items: [item()] })).toBeNull();
  });

  it('notAgreed_supported_AWithItem', () => {
    const i = item();
    expect(resolveTermsConsentScreen({ hasAgreedRequiredTerms: false, recordingSupported: true, items: [i] })).toEqual({
      type: 'A',
      optionalItems: [i],
    });
  });

  it('notAgreed_notSupported_AWithoutOptional', () => {
    expect(resolveTermsConsentScreen({ hasAgreedRequiredTerms: false, recordingSupported: false, items: [item()] })).toEqual({
      type: 'A',
      optionalItems: [],
    });
  });

  it('notAgreed_itemsUndefined_AWithoutOptional', () => {
    expect(resolveTermsConsentScreen({ hasAgreedRequiredTerms: false, recordingSupported: true, items: undefined })).toEqual({
      type: 'A',
      optionalItems: [],
    });
  });

  it('notAgreed_noDocument_AWithoutOptional', () => {
    expect(resolveTermsConsentScreen({ hasAgreedRequiredTerms: false, recordingSupported: true, items: [] })).toEqual({
      type: 'A',
      optionalItems: [],
    });
  });

  it('agreed_pendingItem_B', () => {
    const i = item();
    expect(resolveTermsConsentScreen({ hasAgreedRequiredTerms: true, recordingSupported: true, items: [i] })).toEqual({
      type: 'B',
      optionalItems: [i],
    });
  });

  it('agreed_alreadyAnswered_null', () => {
    expect(
      resolveTermsConsentScreen({ hasAgreedRequiredTerms: true, recordingSupported: true, items: [item({ needsResponse: false })] })
    ).toBeNull();
  });

  it('agreed_notSupported_null', () => {
    expect(resolveTermsConsentScreen({ hasAgreedRequiredTerms: true, recordingSupported: false, items: [item()] })).toBeNull();
  });

  it('agreed_itemsUndefined_null', () => {
    expect(resolveTermsConsentScreen({ hasAgreedRequiredTerms: true, recordingSupported: true, items: undefined })).toBeNull();
  });

  it('unknownTypeIgnored', () => {
    expect(
      resolveTermsConsentScreen({ hasAgreedRequiredTerms: true, recordingSupported: true, items: [item({ type: 'FUTURE_X' })] })
    ).toBeNull();
  });
});
