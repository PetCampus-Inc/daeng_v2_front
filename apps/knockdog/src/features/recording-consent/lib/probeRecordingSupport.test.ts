import { describe, expect, it, vi } from 'vitest';

import { probeRecordingSupport } from './probeRecordingSupport';

describe('probeRecordingSupport', () => {
  it('notNative_returnsFalseWithoutRequest', async () => {
    const request = vi.fn();
    expect(await probeRecordingSupport({ isNative: false, request })).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });

  it('native_supportedTrue', async () => {
    const request = vi.fn().mockResolvedValue({ supported: true });
    expect(await probeRecordingSupport({ isNative: true, request })).toBe(true);
    expect(request).toHaveBeenCalledWith('analytics.getRecordingSupport', {}, { timeoutMs: 3000 });
  });

  it('native_supportedFalse', async () => {
    const request = vi.fn().mockResolvedValue({ supported: false });
    expect(await probeRecordingSupport({ isNative: true, request })).toBe(false);
  });

  it('native_rejects_returnsFalse', async () => {
    const request = vi.fn().mockRejectedValue(new Error('ENOENT'));
    expect(await probeRecordingSupport({ isNative: true, request })).toBe(false);
  });
});
