import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock('@shared/api', () => ({ api: { get: mocks.get, put: mocks.put } }));

import { getOptionalConsents, putOptionalConsent } from './optionalConsents';

const ITEM = {
  type: 'ANALYTICS_CONSENT',
  title: '[선택] 개인정보 국외 이전 동의 (서비스 이용 분석)',
  legalDocumentId: 21,
  agreed: false,
  needsResponse: true,
  changedAt: null,
};

/** 응답을 직접 풀 수 있는 `json()` 약속. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe('선택 동의 API', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mocks.get.mockReset();
    mocks.put.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('get_observedAtIsRequestStartTime', async () => {
    vi.setSystemTime(1000);
    const body = deferred<{ data: { items: unknown[] } }>();
    mocks.get.mockReturnValue({ json: () => body.promise });

    const pending = getOptionalConsents();
    vi.setSystemTime(2000);
    body.resolve({ data: { items: [ITEM] } });

    expect((await pending).observedAt).toBe(1000);
  });

  it('put_observedAtIsResponseTime', async () => {
    vi.setSystemTime(1000);
    const body = deferred<{ data: unknown }>();
    mocks.put.mockReturnValue({ json: () => body.promise });

    const pending = putOptionalConsent({ type: 'ANALYTICS_CONSENT', legalDocumentId: 21, agreed: true });
    vi.setSystemTime(2000);
    body.resolve({ data: { ...ITEM, agreed: true, needsResponse: false } });

    const result = await pending;
    expect(result.observedAt).toBe(2000);
    expect(result.item.agreed).toBe(true);
  });

  it('get_mapsServerFields', async () => {
    mocks.get.mockReturnValue({ json: () => Promise.resolve({ data: { items: [ITEM] } }) });

    expect((await getOptionalConsents()).items).toEqual([ITEM]);
    expect(mocks.get).toHaveBeenCalledWith('user/optional-consents');
  });

  it('put_sendsTypeInPathAndBody', async () => {
    mocks.put.mockReturnValue({ json: () => Promise.resolve({ data: ITEM }) });

    await putOptionalConsent({ type: 'ANALYTICS_CONSENT', legalDocumentId: 21, agreed: false });

    expect(mocks.put).toHaveBeenCalledWith('user/optional-consents/ANALYTICS_CONSENT', {
      json: { agreed: false, legalDocumentId: 21 },
    });
  });
});
