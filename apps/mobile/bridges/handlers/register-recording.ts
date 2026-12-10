import { initialize, pause, resume, setOnSessionStartedCallback } from '@microsoft/react-native-clarity';
import {
  METHODS,
  type RecordingSupportResult,
  type SetRecordingConsentParams,
  type SetRecordingConsentResult,
} from '@knockdog/bridge-core';
import type { NativeBridgeRouter } from '@knockdog/bridge-native';

/*
 * Clarity 화면 녹화 컨트롤러.
 * - 앱을 켤 때는 SDK를 초기화하지 않는다. 웹이 `enabled=true`를 보낸 뒤 처음 초기화한다.
 * - 동의 값은 앱에 저장하지 않는다(재시작하면 웹이 다시 알려 줄 때까지 꺼진 채다).
 * - 상태는 모듈 안에 하나만 둔다(웹뷰가 여러 개여도 공유).
 */

/** 이 시각보다 오래된(`observedAt`이 작은) 메시지는 무시한다. */
let lastObservedAt = Number.NEGATIVE_INFINITY;
let desiredEnabled = false;
let initialized = false;
let paused = false;
let sdkQueue: Promise<void> = Promise.resolve();

function enqueue(task: () => Promise<void>) {
  const run = sdkQueue.then(task, task);
  sdkQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/** 프로젝트 ID는 호출 때마다 읽는다. 없거나 비어 있으면 녹화는 꺼진 빌드다. */
function readProjectId(): string | null {
  const projectId = process.env.EXPO_PUBLIC_CLARITY_PROJECT_ID?.trim();
  return projectId ? projectId : null;
}

async function pauseRecording() {
  await pause();
  paused = true;
}

/** 그 시점의 "원하는 상태"에 맞춰 SDK를 켜거나 멈춘다. 호출은 큐로 순서대로 실행된다. */
async function applyDesiredState(projectId: string) {
  try {
    if (desiredEnabled) {
      if (!initialized) {
        // 시작 중에 끄기가 왔다면, 시작이 끝나는 시점에 멈춘다.
        setOnSessionStartedCallback(() => {
          if (desiredEnabled) return;
          void enqueue(async () => {
            try {
              await pauseRecording();
            } catch (error) {
              console.warn('[recording] pause after session start failed', error);
            }
          });
        });
        initialize(projectId);
        initialized = true;
        paused = false;
      } else if (paused) {
        await resume();
        paused = false;
      }
      return;
    }

    // 초기화 전이면 아무것도 하지 않는다(끄려고 SDK를 초기화하지 않는다).
    if (initialized && !paused) await pauseRecording();
  } catch (error) {
    console.warn('[recording] apply state failed', error);
  }
}

function registerRecordingHandlers(router: NativeBridgeRouter) {
  router.register(
    METHODS.analyticsGetRecordingSupport,
    async (): Promise<RecordingSupportResult> => ({ supported: readProjectId() !== null }),
  );

  router.register(
    METHODS.analyticsSetRecordingConsent,
    async (params: SetRecordingConsentParams): Promise<SetRecordingConsentResult> => {
      const enabled = params?.enabled;
      const observedAt = params?.observedAt;
      if (typeof enabled !== 'boolean' || typeof observedAt !== 'number' || !Number.isFinite(observedAt)) {
        throw { code: 'EINVALID', message: 'recording consent requires boolean enabled and numeric observedAt' };
      }

      const projectId = readProjectId();
      if (!projectId) return { ok: true as const };
      if (observedAt < lastObservedAt) return { ok: true as const };

      lastObservedAt = observedAt;
      desiredEnabled = enabled;
      await enqueue(() => applyDesiredState(projectId));
      return { ok: true as const };
    },
  );
}

export { registerRecordingHandlers };
