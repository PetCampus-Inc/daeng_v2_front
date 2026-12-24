// This file configures the initialization of Sentry on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";

import { filterSentryBreadcrumb, filterSentryEvent } from "./src/shared/lib/sentry/filterSentryEvent";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? "development",
  enabled: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT === "production",
  // 서버의 샘플링 제외 결정을 상속하지 않고 브라우저에서 10% 기준을 적용한다.
  tracesSampler: () => 0.1,
  integrations: [
    Sentry.replayIntegration({
      // 입력값과 미디어(이미지·영상)는 마스킹하고, 디버깅을 위해 화면 텍스트는 남긴다.
      maskAllText: false,
      maskAllInputs: true,
      blockAllMedia: true,
    }),
  ],
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 0.05,

  // Turns off collection of data that could identify users. Adjust per category:
  // https://docs.sentry.io/platforms/javascript/configuration/options/#dataCollection
  dataCollection: {
    userInfo: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    httpBodies: [],
    httpHeaders: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
    cookies: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
    urlQueryParams: { deny: ["forwarded", "-ip", "remote-", "via", "-user", "address", "lat", "lng"] },
  },
  beforeSend: (event, hint) => {
    const hasOwnError = event.exception?.values?.some(
      (exception) => exception.type === "TypeError" && exception.value === "Object.hasOwn is not a function",
    );
    return hasOwnError ? null : filterSentryEvent(event, hint);
  },
  beforeBreadcrumb: filterSentryBreadcrumb,
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
