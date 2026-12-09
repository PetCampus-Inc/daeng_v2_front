import { beforeEach, describe, expect, it, vi } from 'vitest';
import { METHODS } from '@knockdog/bridge-core';

const mocks = vi.hoisted(() => ({
  initialize: vi.fn(),
  consent: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
  isPaused: vi.fn(),
  setOnSessionStartedCallback: vi.fn(),
}));
vi.mock('@microsoft/react-native-clarity', () => mocks);

type Handler = (params: unknown) => Promise<unknown>;

async function setup(projectId: string | null = 'pid') {
  vi.resetModules();
  if (projectId === null) delete process.env.EXPO_PUBLIC_CLARITY_PROJECT_ID;
  else process.env.EXPO_PUBLIC_CLARITY_PROJECT_ID = projectId;

  const handlers: Record<string, Handler> = {};
  const { registerRecordingHandlers } = await import('./register-recording');
  registerRecordingHandlers({
    register: (method: string, handler: Handler) => {
      handlers[method] = handler;
    },
  } as unknown as Parameters<typeof registerRecordingHandlers>[0]);

  return {
    support: () => handlers[METHODS.analyticsGetRecordingSupport]!({}),
    set: (params: unknown) => handlers[METHODS.analyticsSetRecordingConsent]!(params),
    /** 캡처해 둔 시작 콜백을 SDK처럼 호출한다. */
    fireSessionStarted: () => {
      const callback = mocks.setOnSessionStartedCallback.mock.calls.at(-1)?.[0] as (id: string) => void;
      callback('session-1');
    },
  };
}

describe('녹화 컨트롤러', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.pause.mockResolvedValue(true);
    mocks.resume.mockResolvedValue(true);
    mocks.setOnSessionStartedCallback.mockReturnValue(true);
  });

  it('getRecordingSupport_falseWithoutProjectId', async () => {
    const { support } = await setup(null);
    expect(await support()).toEqual({ supported: false });
  });

  it('getRecordingSupport_falseWithBlankProjectId', async () => {
    const { support } = await setup('   ');
    expect(await support()).toEqual({ supported: false });
  });

  it('getRecordingSupport_trueWithProjectId', async () => {
    const { support } = await setup('pid');
    expect(await support()).toEqual({ supported: true });
  });

  it('enableFirstTime_initializesOnceWithProjectId', async () => {
    const { set } = await setup('pid');
    expect(await set({ enabled: true, observedAt: 100 })).toEqual({ ok: true });
    expect(mocks.initialize).toHaveBeenCalledTimes(1);
    expect(mocks.initialize.mock.calls[0]![0]).toBe('pid');
    expect(mocks.consent).not.toHaveBeenCalled();
  });

  it('enableTwice_initializesOnce', async () => {
    const { set } = await setup();
    await set({ enabled: true, observedAt: 100 });
    await set({ enabled: true, observedAt: 200 });
    expect(mocks.initialize).toHaveBeenCalledTimes(1);
  });

  it('disableAfterEnable_pauses', async () => {
    const { set } = await setup();
    await set({ enabled: true, observedAt: 100 });
    await set({ enabled: false, observedAt: 200 });
    expect(mocks.pause).toHaveBeenCalledTimes(1);
  });

  it('disableBeforeEnable_isNoop', async () => {
    const { set } = await setup();
    await set({ enabled: false, observedAt: 100 });
    expect(mocks.initialize).not.toHaveBeenCalled();
    expect(mocks.pause).not.toHaveBeenCalled();
  });

  it('reenableAfterDisable_resumes', async () => {
    const { set } = await setup();
    await set({ enabled: true, observedAt: 100 });
    await set({ enabled: false, observedAt: 200 });
    await set({ enabled: true, observedAt: 300 });
    expect(mocks.resume).toHaveBeenCalledTimes(1);
    expect(mocks.initialize).toHaveBeenCalledTimes(1);
  });

  it('staleMessageIgnored', async () => {
    const { set } = await setup();
    await set({ enabled: true, observedAt: 200 });
    await set({ enabled: false, observedAt: 100 });
    expect(mocks.pause).not.toHaveBeenCalled();
  });

  it('sameObservedAtAccepted', async () => {
    const { set } = await setup();
    await set({ enabled: true, observedAt: 200 });
    await set({ enabled: false, observedAt: 200 });
    expect(mocks.pause).toHaveBeenCalledTimes(1);
  });

  it('disableDuringStartup_endsPaused', async () => {
    const { set, fireSessionStarted } = await setup();
    await set({ enabled: true, observedAt: 100 });
    await set({ enabled: false, observedAt: 200 });
    const pausesBeforeStart = mocks.pause.mock.calls.length;

    fireSessionStarted();
    await vi.waitFor(() => expect(mocks.pause.mock.calls.length).toBeGreaterThan(pausesBeforeStart));
  });

  it('startCallbackDoesNotPauseWhenStillEnabled', async () => {
    const { set, fireSessionStarted } = await setup();
    await set({ enabled: true, observedAt: 100 });
    fireSessionStarted();
    await Promise.resolve();
    expect(mocks.pause).not.toHaveBeenCalled();
  });

  it('noProjectId_neverTouchesSdk', async () => {
    const { set } = await setup(null);
    expect(await set({ enabled: true, observedAt: 100 })).toEqual({ ok: true });
    expect(mocks.initialize).not.toHaveBeenCalled();
    expect(mocks.setOnSessionStartedCallback).not.toHaveBeenCalled();
  });

  it('sdkError_isSwallowed', async () => {
    mocks.initialize.mockImplementationOnce(() => {
      throw new Error('boom');
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { set } = await setup();
    expect(await set({ enabled: true, observedAt: 100 })).toEqual({ ok: true });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it.each([
    [{ enabled: 'yes', observedAt: 1 }],
    [{ enabled: true }],
    [{ enabled: true, observedAt: Number.NaN }],
    [undefined],
  ])('invalidParams_throwsEINVALID %j', async (params) => {
    const { set } = await setup();
    await expect(set(params)).rejects.toMatchObject({ code: 'EINVALID' });
  });
});
