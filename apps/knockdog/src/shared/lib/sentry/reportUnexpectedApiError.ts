import * as Sentry from '@sentry/nextjs';

import { ApiError } from '@shared/api/model/error';

import { shouldReportApiError } from './apiErrorReport';

const reportedApiErrors = new WeakSet<ApiError<string>>();

const FEATURES = {
  login: { label: '로그인', impact: 'login_attempt_failed' },
  album_upload: { label: '앨범 업로드', impact: 'album_action_failed' },
  blog_reviews: { label: '블로그 리뷰', impact: 'review_request_failed' },
} as const;

const STAGE_LABELS: Record<string, string> = {
  social_bridge: '앱 소셜 인증',
  social_provider: '웹 소셜 인증',
  verify_oidc: '소셜 인증 검증',
  session: '세션 생성',
  image_picker: '사진 선택',
  'upload-urls': '업로드 URL 발급',
  upload: '사진 전송',
  s3_upload: '사진 전송',
  commit: '업로드 확정',
  publish: '앨범 게시',
  fetch: '목록 조회',
};

type Feature = keyof typeof FEATURES;

const getFailureTags = (feature: Feature, stage: string, userOutcome: 'blocked' | 'recovered' = 'blocked') => ({
  feature,
  stage,
  user_outcome: userOutcome,
  workaround: 'unknown' as const,
  user_impact: FEATURES[feature].impact,
});

const getFailureTitle = (feature: Feature, stage: string, status?: number) =>
  `[${FEATURES[feature].label}] ${STAGE_LABELS[stage] ?? stage} 실패${status ? ` (HTTP ${status})` : ''}`;

function reportUnexpectedApiError(error: ApiError<string>, pathname: string) {
  if (!shouldReportApiError(error)) return;
  reportedApiErrors.add(error);

  const loginStage = /\/auth\/(verify\/oidc|login)$/.exec(pathname)?.[1];
  const albumStage = /\/albums\/[^/]+\/photos\/(upload-urls|commit)$/.exec(pathname)?.[1];
  const context = loginStage
    ? { feature: 'login' as const, stage: loginStage === 'login' ? 'session' : 'verify_oidc' }
    : albumStage
      ? { feature: 'album_upload' as const, stage: albumStage }
      : /\/kindergarten\/[^/]+\/blog-reviews$/.test(pathname)
        ? { feature: 'blog_reviews' as const, stage: 'fetch' }
        : undefined;
  const tags = context
    ? getFailureTags(context.feature, context.stage)
    : {
        feature: 'api',
        stage: 'response',
        user_outcome: 'unknown' as const,
        workaround: 'unknown' as const,
        user_impact: 'unknown',
      };
  const reportedError = context
    ? new ApiError(error.status, error.code, getFailureTitle(context.feature, context.stage, error.status))
    : error;
  if (context) reportedError.stack = error.stack;

  Sentry.captureException(reportedError, { tags: { ...tags, source: 'api', http_status: String(error.status) } });
}

function reportCriticalFailure(feature: 'login' | 'album_upload', stage: string, error: unknown) {
  if (error instanceof ApiError) {
    if (reportedApiErrors.has(error)) return;
    if (error.status < 500 && ![403, 408, 429].includes(error.status)) return;
  }

  // Provider errors and upload failures can contain URLs, file paths or credentials.
  const status = error instanceof ApiError ? error.status : undefined;
  Sentry.captureException(new Error(getFailureTitle(feature, stage, status)), {
    tags: {
      ...getFailureTags(feature, stage),
      source: 'critical_flow',
      ...(status !== undefined ? { http_status: String(status) } : {}),
    },
  });
}

export { reportCriticalFailure, reportUnexpectedApiError };
