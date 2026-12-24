---
title: Knockdog 프로덕션 Web Vitals 대시보드와 샘플링 설정
date: 2026-12-24
tags: [sentry, web-vitals, production]
---

# Knockdog 프로덕션 Web Vitals 대시보드

[운영 대시보드 열기](https://petcampus.sentry.io/dashboard/11217863/?project=4512350513725440&environment=production&statsPeriod=7d) · [최근 1시간 운영 Traces 보기](https://petcampus.sentry.io/explore/traces/?project=4512350513725440&environment=production&statsPeriod=1h&table=span)

## 운영 상태

2026-12-24 기준으로 Sentry에서 확인한 최신 운영 릴리스는 `1815017e`다. 대시보드의 프로젝트와 환경, 위젯 12개는 저장되어 있다. 최근 7일간 운영 span은 0건이며 LCP, INP, CLS의 P75는 값이 없다. 빈 지표를 0초로 해석하지 않는다.

브라우저 샘플링 수정 커밋 `7a8aa37a`은 운영 배포와 수집 검증이 남아 있다. 배포 후 같은 대시보드에서 확인할 수 있다.

## 수집 설정 변경

### 최초 활성화 · #956

- [브라우저 설정](../apps/knockdog/instrumentation-client.ts)에서 `tracesSampleRate`를 0에서 0.1로 변경했다. [Next.js 설정](../apps/knockdog/next.config.js)에서 Vercel 프로덕션 배포일 때만 Sentry를 활성화한다.
- 요청 URL의 `address`, `lat`, `lng`를 `dataCollection.urlQueryParams.deny`에 추가했다. 로컬 SDK 검증에서 요청 span의 `url.full`과 `url.query`에 세 값이 `[Filtered]`로 표시됐다.

### 초기 샘플링 비율을 10%로 정한 이유

페이지별 성능을 비교할 표본을 확보하면서 Sentry의 span 할당량 소모를 줄이기 위해 10%로 시작했다. 실제 트래픽과 사용량을 확인하기 전에 정한 초기값이다.

독립적인 트레이스가 하루 1,000건 발생하면 평균 약 100건을 수집할 것으로 예상한다. 트레이스마다 포함된 span 수가 달라 실제 할당량 사용량은 Sentry에서 별도로 확인한다.

수집이 정상화되면 최근 7일간 주요 페이지별 측정 건수와 남은 할당량을 함께 확인한다. 표본이 적어 P75가 크게 흔들리고 할당량에 여유가 있으면 비율을 높인다. 현재 사용 속도로 다음 갱신 전에 할당량이 소진될 것으로 예상되면 비율을 낮춘다.

### 브라우저 샘플링 수정 · 7a8aa37a

```diff
- tracesSampleRate: 0.1,
+ tracesSampler: () => 0.1,
```

기존 설정은 부모 트레이스가 수집을 거부하면 브라우저도 그 결정을 따랐다. 변경 후에는 부모의 수집 여부와 관계없이 브라우저에서 10% 기준을 적용한다. [서버](../apps/knockdog/sentry.server.config.ts)와 [Edge](../apps/knockdog/sentry.edge.config.ts)는 0%를 유지한다. 향후 서버 추적을 켜면 브라우저와 서버의 수집 결정이 달라질 수 있어 함께 검토한다.

설치된 Sentry SDK 11.15.0에 균등한 난수 입력 100개를 넣어 확인한 결과다. 실제 운영 표본 수는 달라질 수 있다.

| 부모 결정 | 변경 전 수집 | 변경 후 수집 |
| --- | ---: | ---: |
| 제외 | 0건 | 10건 |
| 허용 | 100건 | 10건 |
| 결정 없음 | 10건 | 10건 |

조사 당시 프로젝트 전체에서 `client_discard / sample_rate`로 제외된 span은 18,679건이었다. 한 트레이스에 여러 span이 포함될 수 있다. 운영 메인 페이지의 캐시 응답에서는 `sentry-trace`가 확인되지 않아 부모 결정 상속이 수집 누락의 원인인지는 확정하지 못했다.

## 대시보드 읽는 법

**[PROD] Knockdog Web Performance**는 `knockdog-web` 프로젝트의 `production` 환경을 최근 7일 기준으로 보여준다. P75는 측정값의 75%가 해당 값 이하라는 뜻이다.

| 위젯 | 개수 | 확인할 내용 |
| --- | ---: | --- |
| 성능 지표 | 5 | LCP 주요 콘텐츠 표시 시간, INP 상호작용 반응 시간, CLS 화면 밀림 점수, FCP 첫 콘텐츠 표시 시간, TTFB 첫 응답 바이트까지 걸린 시간의 P75 |
| 페이지 로드 수 | 1 | `span.op:pageload` 건수. 샘플링의 영향을 받으므로 전체 방문자 수와 구분한다. |
| 추이 | 3 | LCP, INP, CLS의 P75가 배포 전후에 어떻게 변했는지 확인한다. |
| 페이지별 초기 로딩 | 1 | `pageload`의 건수와 LCP, FCP, TTFB P75 |
| 페이지별 반응 속도 | 1 | `has:measurements.inp`에 해당하는 건수와 INP P75 |
| 페이지별 내부 이동 시간 | 1 | `navigation`의 건수와 `span.duration` P75 |

페이지별 표는 `transaction`으로 묶는다. 느린 페이지를 찾을 때는 건수를 함께 보고, 첫 접속과 앱 내부 이동을 구분한다.

## 배포 후 확인 순서

1. Sentry Releases에서 수정 커밋을 포함한 릴리스가 `production`에 배포됐는지 확인한다. 로컬과 Preview에서는 수집이 비활성화된다.
2. [운영 서비스](https://app.knockdog.net/)에 새로 접속하거나 새로고침한다. 검색 화면에서 버튼을 누르고 상세 페이지로 이동한 뒤 탭을 백그라운드로 전환한다.
3. 상단 Traces 링크에서 배포 이후 기간을 선택하고 `span.op:[pageload,navigation]`을 검색한다. 최초 로드와 내부 이동 기록을 각각 확인한다. 수집률이 10%이므로 한 번의 방문으로 판단하지 않는다.
4. 대시보드에서 페이지 로드 수와 페이지별 표를 확인한다. 특정 지표가 비면 Traces에서 `has:measurements.lcp`, `has:measurements.inp`, `has:measurements.cls`를 각각 검색해 해당 측정값이 들어왔는지 확인한다.
5. 테스트용 주소로 위치를 변경한 뒤 수집된 `address/geo`, `address/reverse-geo` 요청 span에서 주소와 좌표의 원문이 남지 않았는지 확인한다. 해당 요청이 수집되지 않았다면 마스킹 검증은 보류한다.

모든 span이 계속 비어 있으면 브라우저 개발자 도구에서 HTML의 `sentry-trace` 메타 태그와 응답의 `Server-Timing` 헤더, Sentry `envelope` 요청의 전송 여부와 응답 상태를 확인한다. 오류나 리플레이도 같은 전송 경로를 쓰므로 요청에 span 또는 transaction이 포함됐는지 확인한다.
