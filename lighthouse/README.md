# Lighthouse CI 운영 가이드

PR에서는 변경한 화면의 성능을 최신 `develop` 기준값과 비교한다. `develop`에서는 변경된 화면의 기준값을 갱신하고, 마지막 전체 측정 이후 커밋이 바뀌면 새벽에 전체 화면을 다시 측정한다. **측정할 URL을 추가할 때는 [페이지 추가 절차](#측정-페이지-추가)를 따른다.**

배포 후 실제 사용자가 경험한 페이지 성능을 확인하려면 [Sentry Web Vitals 운영 가이드](./sentry-web-vitals-dashboard.md)를 참고한다.

## 실행 시점과 결과 확인

| 실행 시점(KST) | 측정 범위 | 결과 확인 |
| --- | --- | --- |
| `develop` 대상 PR 생성·재오픈 | 변경의 영향을 받는 경로 | PR 코멘트와 Lighthouse CI 실행의 Summary |
| `develop` push | 마지막 성공 기준 이후 변경 경로와 8일 이상 지난 경로 | Lighthouse CI의 Summary와 `lighthouse-<SHA>` 아티팩트 |
| 매일 03:00 | 현재 `develop` 커밋에서 전체 화면을 이미 측정했다면 생략하고, 그 외에는 전체 측정 | Lighthouse CI의 Summary와 측정 시 생성한 아티팩트 |
| 매주 월요일 09:10 또는 수동 실행 | 최근 7일과 직전 7일의 마지막 유효 기준값 비교 | Lighthouse Weekly Report의 Summary |

- [Lighthouse CI](../.github/workflows/lighthouse.yml)는 열린 PR에 커밋을 추가로 push해도 재실행되지 않는다. 성능 경고는 머지를 차단하지 않는다.
- [주간 리포트](../.github/workflows/lighthouse-weekly.yml)는 새로 빌드하지 않는다. GitHub의 **Actions → Lighthouse Weekly Report → Run workflow**로 수동 실행할 수 있다. 최근 7일간 유효한 기준값이 없으면 안내만 표시한다.
- Chrome 모바일 환경(390 × 844)에서 경로별 3회 중앙값을 사용한다. [인증 스크립트](auth.cjs)는 DEV API의 6번 계정으로 세션을 준비한다. 다른 경로로 이동한 결과는 제외한다.

## 측정 경로 선택

전체 URL은 [lighthouserc.cjs](../lighthouserc.cjs)의 `pages`에서 관리한다. 현재 11개 경로를 측정한다.

| 구분 | 경로 |
| --- | --- |
| 보호자 | `/`, `/save`, `/reservation`, `/kindergarten`, `/kindergarten/album` |
| 원장 | `/owner`, `/owner/daily`, `/owner/album`, `/owner/members`, `/owner/news` |
| 공통 | `/mypage` (두 역할이 같은 URL을 사용해 1회차에 한 번만 수집) |

[selectPages.cjs](selectPages.cjs)가 변경 파일을 다음 규칙으로 처리한다. 여러 규칙에 해당하면 경로를 합치고 중복을 제거한다.

| 변경 파일 | 선택 규칙 |
| --- | --- |
| `docs/**`, `**/*.md`, `apps/mobile/**`, `e2e/**` | 해당 파일은 제외한다. 이 파일들만 바뀐 PR은 실행하지 않는다. |
| `apps/knockdog/app/(main)` 또는 `(stack)` 아래 `page.tsx` | 라우트 그룹을 제외한 등록 경로를 선택한다. `(home)`은 `/`로 처리한다. |
| `apps/knockdog/src/views/**` | `views`에 등록된 화면을 선택한다. |
| `src/entities/**`, `src/widgets/**` | `modulePaths`에 등록한 관련 경로를 모두 선택한다. |
| `packages/ui/**`, `packages/headless-ui/**`, `apps/knockdog/src/shared/ui/**` | `corePaths`의 `/`와 `/mypage`를 선택한다. 주간 순위가 바뀌어도 자동 교체되지 않는다. |
| 단위 테스트, Storybook, ESLint·Prettier·Vitest 등 개발 도구 설정 | 선택에서 제외한다. 제외 대상만 바뀌면 PR 빌드와 측정, 코멘트 작성을 건너뛴다. |
| 공통 유틸·Hooks·전역 상태, 미등록 화면 등 매핑되지 않은 변경 | PR에서는 `/`와 `/mypage`를 선택한다. 다른 화면도 직접 수정했으면 해당 화면을 추가한다. |
| 앱 레이아웃, 빌드 설정, 패키지 명세·잠금 파일, Lighthouse 측정 설정 | 한 파일만 포함돼도 전체 경로를 측정한다. |

예를 들어 공통 유틸만 변경한 PR은 기준값 재사용 시 약 4분 54초~5분 50초로 예상한다. 핵심 화면 밖의 성능 저하는 PR에서 놓칠 수 있어 `develop`에서는 매핑되지 않은 변경에 대해 전체 기준값을 갱신한다. 일부 개발 도구 변경은 워크플로우가 시작된 뒤 파일 선택 단계에서 종료되므로 준비 시간은 발생할 수 있다.

## 측정 페이지 추가

아래에서는 가상의 임시 페이지 `/sample`과 뷰 폴더 `sample-page`를 예로 든다. 실제 화면을 추가할 때는 예시의 경로와 폴더명을 해당 화면에 맞게 바꾼다.

### 1. 최종 경로 등록

DEV 계정으로 직접 진입했을 때 목적 화면이 열리는지 확인한다. [lighthouserc.cjs](../lighthouserc.cjs)의 기존 `pages` 객체 안에 한 줄을 추가한다.

```js
'/sample': 'Sample Page',
```

- 키는 `/`로 시작하는 최종 pathname, 값은 리포트에 표시할 이름이다. 도메인, 쿼리, 해시, 라우트 그룹은 넣지 않는다.
- 동적 경로의 `[id]`는 자동 치환되지 않는다. 지속적으로 접근 가능한 데이터가 필요한 화면은 계정 권한과 데이터 유지 여부를 먼저 확인한다. 쿼리만 다른 두 화면은 현재 집계로 구분할 수 없다.
- `collect.url`, 지표 집계, 기준값 검증, GA4 웹 경로 필터와 예상 시간 계산은 등록 목록을 사용한다. 별도로 URL을 복사하거나 `baselines/latest.json`을 직접 수정할 필요가 없다.

### 2. 변경 파일과 연결

[selectPages.cjs](selectPages.cjs)의 `views` 객체에 `apps/knockdog/src/views/` 아래의 뷰 폴더 이름과 경로를 연결한다. 이 매핑을 생략하면 PR에서 해당 뷰 대신 핵심 화면 2개를 측정한다.

```js
'sample-page': '/sample',
```

여러 화면이 공유하는 데이터나 위젯은 `modulePaths`에 영향을 받는 경로를 배열로 등록한다. 예를 들어 기존 `entities/guardian-album`은 똑똑로그와 보호자 앨범을 함께 선택한다. 하나의 뷰가 여러 URL을 담당하면 기존 `views` 값은 단일 경로만 지원하므로 선택 로직과 테스트도 함께 확장한다. 공통 UI 변경 때마다 검사할 화면만 `corePaths`에 넣는다.

### 3. 선택 결과 검증

[selectPages.test.cjs](selectPages.test.cjs)에 라우트와 뷰를 각각 수정했을 때의 기대값을 추가한다.

```js
test('임시 페이지의 라우트 또는 뷰 변경 시 해당 페이지만 선택한다', () => {
  for (const file of [
    'apps/knockdog/app/(stack)/sample/page.tsx',
    'apps/knockdog/src/views/sample-page/index.ts',
  ]) {
    assert.deepEqual(selectPages([file]), ['/sample']);
  }
});
```

같은 파일의 경로 수별 테스트에서 `[1, 3, 5, 8, 11]`에 새 전체 개수를 포함한다. 예를 들어 12개로 늘리면 `[1, 3, 5, 8, 11, Object.keys(pages).length]`로 변경한다. 위의 측정 경로 표도 갱신한다.

### 4. CI에서 확인

1. 아래 로컬 검증으로 새 경로에서 3회 모두 같은 최종 URL이 기록되는지 확인한다. 로그인 화면, 빈 오류 화면, 404가 표시되지 않는지도 확인한다.
2. 설정을 바꾼 PR에서는 전체 측정이 실행된다. 새 화면이 아직 `develop`에 없으면 비교할 정상 기준값이 없으므로 해당 화면의 회귀 등급을 성과로 해석하지 않는다.
3. 머지 후 기존 아티팩트의 경로 목록이 달라지므로 전체 기준값을 새로 만든다. Summary의 갱신 수와 `develop.json`의 새 경로를 확인한다. 예시에서 `sample-page` 뷰만 바꾼 PR에서는 `/sample`만 선택돼야 한다.

URL 변경·삭제 시에도 `pages`, `views`, `modulePaths`, `corePaths`, 테스트와 운영 데이터의 경로 키를 함께 확인한다. 등록된 경로가 사라지면 전체 기준값 저장이 실패할 수 있다.

## 로컬 검증

저장소 루트에서 다음 명령으로 선택·집계·증분 갱신·우선순위 테스트를 실행한다. 브라우저나 DEV 서버는 필요 없다.

```sh
node --test lighthouse/selectPages.test.cjs lighthouse/developBaseline.test.cjs lighthouse/priority.test.cjs
```

실측에는 의존성을 설치한 환경과 Chrome, DEV API 접속이 필요하다. **3000번 포트만 사용한다.** 이미 사용 중이면 해당 서버의 작업 폴더와 브랜치를 확인하고 임의로 종료하지 않는다.

첫 번째 PowerShell 터미널에서 측정용 빌드를 실행하고 서버를 시작한다. `LIGHTHOUSE_BUILD`는 이 터미널에서만 설정한다. 일반 빌드와 달리 ESLint, 타입 검사, Sentry 소스맵 생성을 생략한다.

```powershell
$env:NEXT_PUBLIC_API_BASE_URL = 'https://dev-api.knockdog.net'
$env:NEXT_PUBLIC_WEB_URL = 'http://localhost:3000'
$env:NEXT_PUBLIC_ENABLE_GUEST_LOGIN = 'false'
$env:LIGHTHOUSE_BUILD = 'true'
pnpm turbo run build --filter=knockdog...
if ($LASTEXITCODE -eq 0) { pnpm --filter knockdog start }
```

두 번째 PowerShell 터미널에서 아래 명령을 실행한다. 예시는 현재 등록된 원장 앨범이다. 새 화면을 검증할 때는 `LHCI_PATHS`에 실제로 구현하고 등록한 경로를 넣는다.

```powershell
$env:LHCI_PATHS = '["/owner/album"]'
$env:LHCI_BASELINE_PATH = Join-Path $env:TEMP 'knockdog-lhci-preview.json'
node lighthouse/estimate.cjs
pnpm lighthouse
```

첫 수집이 성공하면 `pnpm lighthouse:baseline`으로 임시 기준값을 저장한다. 코드를 변경하고 다시 빌드·수집한 뒤 같은 터미널에서 `pnpm lighthouse:comment`로 비교한다. 이 명령은 마크다운을 출력하며 PR에 게시하지 않는다. 전체 측정은 새 터미널에서 `LHCI_PATHS`를 설정하지 않고 실행한다. 로컬 기본 저장 경로는 `lighthouse/baselines/latest.json`이므로 부분 측정 시에는 위처럼 임시 경로를 지정한다.

## 기준값과 PR 결과 읽기

- [developBaseline.cjs](developBaseline.cjs)는 최신 성공 기록 중 현재 커밋의 조상인 기준값과 비교한다. 연속 push로 실행이 취소되면 마지막 성공 시점 이후 변경분을 합친다. 유효한 기록이 없으면 전체를 측정한다.
- 정기 실행은 모든 화면의 실측 커밋이 현재 `develop`과 같으면 요일이나 경과 일수에 관계없이 빌드·측정·아티팩트 업로드를 생략한다. 일부 화면만 갱신했거나 유효한 아티팩트를 찾지 못하면 전체를 측정한다. 월요일에도 같은 규칙을 적용한다.
- PR과 push에서는 실측 후 8일(7일 + 여유 1일)이 지난 기준값을 만료로 처리한다. PR에서는 선택한 화면에 만료된 값이 있으면 그 범위의 기준값을 다시 측정한다.
- 각 아티팩트는 30일 보관한다. 최상위 `commitSha`는 기준값을 묶은 커밋이다. 경로별 `commitSha`와 `measuredAt`은 그 화면을 실제로 측정한 커밋과 시각이다. 변경도 만료도 없는 경우에는 빌드 없이 이전 측정값을 유지한다.
- PR은 실행 시점의 `develop`에 PR을 병합한 결과를 검사한다. 같은 SHA의 기준값이 없거나 선택 경로가 만료됐거나 측정 설정이 달라지면 해당 범위의 `develop`도 측정한다. 기준값 확보에 실패하면 절대 지표만 표시한다.
- PR 코멘트 상단의 **기준 대비**는 화면별로 가장 많이 악화된 지표의 등급이다. 악화율 15% 이하는 안정, 25% 이하는 주의, 초과는 성능 저하다. CLS 기준값이 0.05 미만이면 [절대 변화량 예외 규칙](lib/metrics.cjs)을 적용한다. **우선순위**는 현재 화면의 상태를 나타내므로 기준 대비 안정이어도 P0일 수 있다. 측정 미완료 시 유효 측정 3회와 누락 지표를 확인한다.
- 측정용 Chrome에서 [blockedUrlPatterns](../lighthouserc.cjs)로 Google 태그 스크립트와 GA4 수집 요청을 차단한다. 태그 로딩 비용은 측정에서 제외되며 일반 사용자 이벤트와 주간 GA4 Data API 조회는 유지된다.
- Lighthouse CI는 PR에서 pnpm, Turbo, Next.js 캐시를 복원만 한다. 캐시가 없으면 새로 설치·빌드하며 PR에서 기준값을 재측정할 때도 저장하지 않는다. `develop` 푸시와 예약 실행에서만 새 키를 저장한다. 기준값 JSON은 별도 Actions 아티팩트다.
- [예상 시간](estimate.cjs)은 준비 40초에 빌드 96초(캐시 재사용) 또는 152초(캐시 비움)와 경로당 79초를 더한다. 기준을 재측정하면 빌드와 수집을 두 번 계산한다. 실제 소요 시간은 Actions Summary에서 확인한다.

## 주간 성능 개선 순위

주간 순위는 PR 회귀 판정과 별도로 계산한다. GA4를 사용하려면 저장소 Actions의 변수 또는 시크릿에 `GA4_PROPERTY_ID`(숫자 속성 ID), 시크릿에 `GA4_CREDENTIALS_JSON`(뷰어 권한 서비스 계정 키)을 등록한다. 키는 저장소에 커밋하지 않는다. GA4를 조회할 수 없으면 확보한 지표로 잠정 순위를 표시한다.

- 운영 데이터가 있으면 [Google Core Web Vitals](https://web.dev/articles/vitals)의 p75를 기준으로 한다. LCP 2,500ms, INP 200ms, CLS 0.1 이하는 양호하다. 각각 4,000ms, 500ms, 0.25를 넘으면 불량이다.
- 하나라도 불량이면 P0, 개선 필요가 있으면 P1, 모두 양호하면 P2다. 세 값이 모두 확보되지 않으면 Lighthouse의 LCP·TBT·CLS 중앙값으로 잠정 분류하며 한 회차라도 불량이면 최소 P1이다. TBT를 INP로 환산하지 않는다.
- 같은 등급 안에서 RICE → 불량 경험 순 사용자 수 → Lighthouse 불량 회차 → GA4 활성 사용자 → 조회수 → Lighthouse LCP 순으로 내림차순 정렬한다. 등급 내 한 곳이라도 누락된 항목은 비교에서 제외한다.
- [Intercom RICE](https://www.intercom.com/blog/rice-simple-prioritization-for-product-managers/)를 페이지별 대표 개선 작업 하나에 적용한다. Reach는 같은 화면에서 불량을 한 번 이상 경험한 순 사용자다. 개선 효과와 신뢰도, 공수는 작업 담당자가 추정해 입력한다.

### 운영 데이터 입력

GitHub Actions 저장소 변수 `LHCI_PRIORITY_JSON`에 아래 구조의 집계값을 넣는다. 아래 수치는 예시다. 자동 Sentry 연동 전에는 생략할 수 있다.

```json
{
  "periodEnd": "2026-12-22",
  "pages": {
    "/": {
      "p75": { "lcpMs": 3300, "inpMs": 210, "cls": 0.04 },
      "users": 1000,
      "poorUsers": 150,
      "impact": 2,
      "confidence": 0.8,
      "effortMonths": 0.5
    }
  }
}
```

- 실행일 전날(KST)을 종료일로 한 7일간의 경로별 집계만 사용한다. 날짜가 다르면 입력 전체를 무시한다. GA4 기간은 해당 속성의 시간대를 따른다.
- users와 poorUsers는 같은 기간·경로·사용자 집단에서 중복을 제거한다. 사용자 ID나 개인 정보는 넣지 않는다. 불량 경험 비율은 poorUsers ÷ users다. Lighthouse 3회 측정 비율이나 세션 비율로 대체하지 않는다.
- impact는 사용자 한 명당 기대 개선 효과(예: 0.25, 0.5, 1, 2, 3), confidence는 0 초과 1 이하, effortMonths는 양수인 인월이다. 예시 RICE는 150 × 2 × 0.8 ÷ 0.5 = 480이다.
- GA4는 웹 pagePath별 activeUsers와 screenPageViews를 조회한다. 앱의 Firebase 화면명은 별도로 합산하지 않는다.
