import { describe, expect, it } from 'vitest';

import type { OptionalConsentItem } from '../api/optionalConsents';
import { knownItems, pendingItems, visibleItems } from './optionalConsentItems';

const item = (type: string, needsResponse = true): OptionalConsentItem => ({
  type,
  title: type,
  legalDocumentId: 1,
  agreed: false,
  needsResponse,
  changedAt: null,
});

describe('선택 동의 항목 거르기', () => {
  it('knownItems_dropsUnknownTypes', () => {
    expect(knownItems([item('ANALYTICS_CONSENT'), item('FUTURE_X')]).map((i) => i.type)).toEqual([
      'ANALYTICS_CONSENT',
    ]);
  });

  it('visibleItems_analyticsNeedsSupport', () => {
    const items = [item('ANALYTICS_CONSENT')];
    expect(visibleItems(items, false)).toEqual([]);
    expect(visibleItems(items, null)).toEqual([]);
    expect(visibleItems(items, true)).toHaveLength(1);
  });

  it('pendingItems_onlyNeedsResponse', () => {
    expect(pendingItems([item('ANALYTICS_CONSENT', false)], true)).toEqual([]);
    expect(pendingItems([item('ANALYTICS_CONSENT', true)], true)).toHaveLength(1);
  });
});

describe('설정 표 확인', () => {
  it('knownItems_dropsInheritedPropertyNames', () => {
    expect(knownItems([item('constructor'), item('toString')])).toEqual([]);
  });
});
