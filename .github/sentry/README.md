# Sentry 운영 및 주간 리포트

웹·앱 운영 오류는 [Sentry petcampus](https://petcampus.sentry.io/issues/)에서 확인한다. 매주 월요일 오전 9시 7분(KST)에
GitHub Actions가 지난주 오류를 집계하고, 필요한 버그를
[KD3 백로그](https://jira-knockdog.atlassian.net/jira/software/projects/KD3/boards/103/backlog)에 등록한 뒤 Discord
`#weekly-frontend-monitor`에 결과를 보낸다.

## 접근 권한 및 운영 상태 확인

1. Sentry에서 `knockdog-web`, `knockdog-mobile` 두 프로젝트와 `production` 환경을 선택한다. Jira에서 KD3 보드 103이
   보이는지, Discord에서 주간 채널을 읽을 수 있는지 확인한다.
2. [Sentry Weekly Report 실행 기록](https://github.com/PetCampus-Inc/daeng_v2_front/actions/workflows/sentry-weekly-report.yml)에서
   최근 **예약 실행**의 Summary를 열고, 같은 기간의 Discord 메시지와 Jira 링크를 대조한다. 실행 성공 여부와 실제 수신을
   각각 확인한다.
3. 운영 데이터를 변경하지 않고 확인하려면 **Run workflow → develop → preview → Run workflow**를 선택한다. Summary에
   웹·앱 수치와 기존 Jira 키 또는 `백로그 등록 예정` 등이 표시된다. 새 티켓과 Discord 메시지는 생기지 않는다.
4. [Sentry priority 실행 기록](https://github.com/PetCampus-Inc/daeng_v2_front/actions/workflows/sentry-priority.yml)에서
   최근 실행의 `updated` 건수와 오류를 확인한다. **이 워크플로는 수동 실행도 실제 우선순위를 변경하고 메모를 남긴다.**

| 실행 경로                                                                | 시점                                   | 읽기 및 변경 범위                                                  |
| ------------------------------------------------------------------------ | -------------------------------------- | ------------------------------------------------------------------ |
| [Sentry priority](../workflows/sentry-priority.yml)                      | 매시 정각 또는 수동                    | 미해결 이슈를 분류하고 등급이 달라진 이슈의 우선순위와 메모를 변경 |
| [Sentry Weekly Report](../workflows/sentry-weekly-report.yml) · `sample` | 수동                                   | 예시 데이터로 출력 형식만 확인                                     |
| 같은 워크플로 · `preview`                                                | 수동                                   | 실제 Sentry·Jira 조회 및 등록 대상 확인                            |
| 같은 워크플로 · `send` | 월요일 09:07 KST 예약(UTC `7 0 * * 1`) 또는 수동 | 실제 조회 → Jira 버그 생성 및 백로그 확인 → Discord 발송 |

### 예약이 늦거나 누락됐을 때

1. Actions → Sentry Weekly Report → Run workflow에서 `develop`과 `preview`를 선택해 기간과 등록 대상을 확인한다.
2. 같은 메뉴에서 `send`를 선택하면 직전 완료 주의 Jira 버그 생성과 Discord 발송이 실제로 실행된다.
3. 예약과 수동 발송은 같은 대기열을 사용한다. [발송 기록 확인](./weeklyDelivery.mjs) 단계에서 보고 기간 시작일(KST) 기준
   `weekly-discord-YYYY-MM-DD` 아티팩트가 있으면 Jira 생성과 발송을 모두 건너뛴다. 기록은 14일 보관하며 메시지 본문은 담지 않는다.
4. 첫 메시지가 HTTP 4xx로 거절되면 설정을 수정하고 다시 실행할 수 있다. 일부만 전송됐거나 응답이 불확실하면
   기록을 유지한다. Discord에 아무 메시지도 도착하지 않았음을 확인한 경우에만 해당 실행의 기록 아티팩트를 삭제하고 재실행한다.
   발송 후 기록 업로드 전에 실행이 강제 종료되거나 업로드가 실패하면 중복 방지가 적용되지 않으므로 채널부터 확인한다.

## 설정 위치와 권한

[저장소 Actions Secrets](https://github.com/PetCampus-Inc/daeng_v2_front/settings/secrets/actions)와
[Actions Variables](https://github.com/PetCampus-Inc/daeng_v2_front/settings/variables/actions)에서 관리한다. Vercel·EAS
빌드 환경과 GitHub Actions 설정은 별개다.

| 이름                                 | 위치         | 용도와 확인할 권한                                                                                                |
| ------------------------------------ | ------------ | ----------------------------------------------------------------------------------------------------------------- |
| `SENTRY_AUTH_TOKEN`                  | Secret       | 시간별 분류 전용. 두 프로젝트의 이슈·이벤트·태그 조회, 우선순위 변경 및 메모 작성                                 |
| `SENTRY_MONITOR_AUTH_TOKEN`          | Secret       | 주간 집계 전용. Sentry의 Project, Issue & Event, Organization 읽기 권한(`project:read`, `event:read`, `org:read`) |
| `JIRA_BASE_URL`                      | Secret       | `https://jira-knockdog.atlassian.net`만 입력. 보드 경로와 쿼리 제외                                               |
| `JIRA_EMAIL`, `JIRA_API_TOKEN`       | Secret       | 같은 Atlassian 계정의 이메일과 API 토큰. KD3 버그 조회·생성 및 보드 103 백로그 조회 필요                          |
| `JIRA_PROJECT_KEY`                   | **Variable** | `KD3`. 현재 생성 코드는 KD3, 버그 유형 ID `10200`, 보드 ID `103`을 사용                                           |
| `DISCORD_WEEKLY_MONITOR_WEBHOOK_URL` | Secret       | `#weekly-frontend-monitor` 전용 웹훅. 일반 배포 알림용 `DISCORD_WEBHOOK_URL`과 구분                               |

담당자가 바뀌면 토큰 소유 계정, 만료일과 프로젝트 접근 권한을 확인한다. 개인 계정에 종속된 값은 새 담당 계정으로
교체하고 검증 후 이전 값을 폐기한다. `preview`는 Jira 쓰기 권한이나 Discord 수신까지 검증하지 않으므로 다음 예약
실행에서 확인한다. 토큰과 웹훅 원문은 문서·로그·커밋에 남기지 않는다.

## 웹·앱 오류 수집

| 대상                 | 수집 조건과 설정 파일                                                                                                                                                                                                                                                                         |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 웹 `knockdog-web`    | [Next.js 설정](../../apps/knockdog/next.config.js)에서 `VERCEL_ENV=production`일 때만 `NEXT_PUBLIC_SENTRY_ENVIRONMENT`를 `production`으로 설정한다. `NEXT_PUBLIC_SENTRY_DSN`이 웹 프로젝트를 가리키는지 확인한다.                                                                             |
| 웹 실행 환경         | [브라우저](../../apps/knockdog/instrumentation-client.ts), [서버](../../apps/knockdog/sentry.server.config.ts), [Edge](../../apps/knockdog/sentry.edge.config.ts)별로 초기화한다. [instrumentation.ts](../../apps/knockdog/instrumentation.ts)가 서버 런타임을 구분하고 요청 오류를 연결한다. |
| 앱 `knockdog-mobile` | [EAS 프로필](../../apps/mobile/eas.json)의 `EXPO_PUBLIC_SENTRY_DSN`과 `EXPO_PUBLIC_SENTRY_ENVIRONMENT`를 사용한다. [앱 진입점](../../apps/mobile/index.tsx)에서 `production`일 때만 활성화한다. development와 preview 프로필은 수집하지 않는다.                                               |

- **사용자와 화면** · 웹의 [SentryUserSync](../../apps/knockdog/src/features/role-conversion/ui/SentryUserSync.tsx)는
  사용자 ID, `user_role`, `platform`(web/webview)을 설정한다. 앱은
  [분석 브리지](../../apps/mobile/bridges/handlers/register-analytics.ts)에서 사용자 ID를 동기화한다. WebView 내부의 웹
  오류와 [앱의 WebView 로드 오류](../../apps/mobile/bridges/ui/BridgeWebView.tsx)는 서로 다른 프로젝트에서 확인할 수
  있다.
- **수집 제외** · [웹 API 판정](../../apps/knockdog/src/shared/lib/sentry/apiErrorReport.ts)과
  [오류 보고 함수](../../apps/knockdog/src/shared/lib/sentry/reportUnexpectedApiError.ts)를 확인한다. 일반 API 경로는
  5xx와 예상 밖의 401을 보고한다. 핵심 흐름에는 별도 예외가 있다. 브라우저는
  `TypeError: Object.hasOwn is not a function`을 명시적으로 제외하므로 이 오류의 수집 중단만으로 해결 여부를 판단할 수
  없다.
- **민감 정보와 Replay** · [웹 필터](../../apps/knockdog/src/shared/lib/sentry/filterSentryEvent.ts)와
  [앱 필터](../../apps/mobile/lib/sentry/filterSentryData.ts)가 이벤트와 Breadcrumb의 민감 값을 가린다. 웹 클라이언트와
  앱의 일반 세션 Replay 비율은 0%, 오류 발생 시 샘플링 설정은 5%다. 웹은 텍스트·입력·미디어 일괄 마스킹이 꺼져 있으므로
  Replay나 오류 원문을 공유하기 전 노출 정보를 확인한다.
- **스택 추적** · 코드 위치가 난독화돼 보이면 해당 릴리스의 소스맵 업로드 로그를 확인한다. 웹은 Next.js의
  `withSentryConfig`, 앱은 [Expo 플러그인](../../apps/mobile/app.config.ts)과
  [Metro 설정](../../apps/mobile/metro.config.js)을 확인한다.

## Sentry 우선순위 판정

[apply-priority.mjs](./apply-priority.mjs)는 프로젝트별 미해결 이슈를 최대 5페이지(페이지당 100개) 조회한다. 최신
이벤트에 `feature`와 `user_outcome`이 모두 없으면 건너뛴다. 나머지는 [classify.mjs](./classify.mjs)가
[priority-rules.yml](./priority-rules.yml)의 **위에서 처음 일치한 규칙**으로 분류한다.

| 등급        | 판정 기준                                                                                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0 · high   | 운영에서 데이터 피해가 확인됐거나, 운영 핵심 기능이 차단되고 우회가 불가능하며 이슈 사용자 수가 10명 이상                                                         |
| P1 · medium | 핵심 기능 차단이 특정 환경에 집중되거나 영향 범위 또는 우회 여부가 불명확한 경우. 우회 가능한 차단·복구 또는 복구된 오류가 사용자 3명 이상에게 발생한 경우도 포함 |
| P2 · low    | 위 규칙에 해당하지 않는 분류 대상                                                                                                                                 |

핵심 기능은 `login`, `album_upload`, `webview`, `logout`, `bridge`다. 기능과 `stage`를 기준으로 실패 지점을 찾고
`user_outcome`과 `workaround`를 확인한다. 사용자 2명 이상이고 OS·기기·릴리스·브라우저 중 한 항목의 최다 값 비율이 80%
이상이면 특정 환경에 집중된 것으로 본다.

팀이 확인한 데이터 피해는 `confirmed_data_harm`, 우회 가능 여부는 `workaround_overrides`에 기록한다. 수동 변경한
우선순위는 다음 분류 때 다시 바뀔 수 있다. 변경 시 Sentry 이슈에 분류 근거를 메모로 남기며, 이 자동화는 이슈 제목을
바꾸지 않는다.

## 주간 집계와 Jira 자동 생성

[weeklySummary.mjs](./weeklySummary.mjs)는 `production` 오류 이벤트를 KST 월요일 00:00부터 다음 월요일 00:00 직전까지
집계하고 직전 완료 주와 비교한다. 예를 들어 12월 21일 실행분은 12월 14~20일과 7~13일을 비교한다. 수동 미리보기도 실행일
기준 직전 완료 주를 사용한다.

- 이벤트 수는 `count()`, 영향 사용자 수는 `count_unique(user)`로 집계한다. 같은 사용자가 반복해서 오류를 내거나 여러
  이슈에 포함될 수 있어 이슈별 사용자 수를 합산하지 않는다.
- 전주가 0건이면 `0 → 8건`처럼 표시한다. 정상 조회한 0건과 `조회 실패`를 구분한다. `신규`는 Sentry 이슈의 `firstSeen`이
  보고 기간에 포함된 경우다.
- 웹과 앱을 따로 발생 건수순으로 정렬한다. 각 프로젝트의 **상위 3개와 순위 밖의 모든 P0**를 표시한다. P0도 상위 3개 순위
  계산에 포함된다.

**우선순위 분류의 10명과 Jira 생성의 2명은 다른 기준이다.** 시간별 분류는 Sentry 이슈의 `userCount`를 사용한다. 주간
리포트는 조회 시점의 Sentry 우선순위가 `high`이면 P0로 보고, 그 외에는 해당 주의 이슈별 사용자 수를 사용한다.

| 보고 주간에 발생한 이슈                                      | 기존 버그가 없을 때 예약 실행 결과 |
| ------------------------------------------------------------ | ---------------------------------- |
| P0, 순위·사용자 수 무관                                      | 사용자 수를 확인하지 못해도 생성   |
| 그 외, 프로젝트별 1~3위, 영향 사용자 2명 이상                | 생성                               |
| 그 외, 프로젝트별 1~3위, 영향 사용자 1명 이하 또는 확인 불가 | `티켓 검토 필요` 표시              |
| 그 외, 프로젝트별 4위 이하                                   | 주간 목록과 자동 생성에서 제외     |

### 기존 티켓 연결 및 재발 확인

1. Sentry 이슈 URL의 숫자 ID를 확인한다. 예를 들어 `/issues/1234567890/`이면 기존 KD3 버그에 `sentry-1234567890` 라벨을
   붙인다. 설명에 URL만 있으면 검색되지 않는다.
2. Jira에서 아래 JQL로 매칭을 확인한다. [jira.mjs](./jira.mjs)는 기존 버그가 여러 개면 미완료 건을 우선 표시한다. 테스트
   티켓도 라벨이 남아 있으면 연결되므로 실제 버그와 중복되는지 확인한다.

   ```jql
   project = KD3 AND issuetype = Bug AND labels = "sentry-1234567890"
   ```

3. 완료된 티켓은 해결 시각 이후 보고 주간에 같은 오류가 발생했으면 `재발 확인 필요`로 표시한다. 해결 시각이 없으면 직접
   확인한다. 자동 재오픈은 하지 않는다.
4. 생성 대상이면 Sentry 라벨, 원본 링크, 기간, 발생 건수와 대표 환경을 담아 스프린트가 비어 있는 버그를 한 번 생성한다.
   보드 103에서 키가 확인되면 `백로그 신규 등록`으로 표시한다. [weeklyReport.mjs](./weeklyReport.mjs)가 이 결과를
   Summary와 Discord에 반영한다.

## 장애 대응

### Sentry priority에서 403이 발생할 때

1. `Apply priority rules` 로그에서 실패한 프로젝트와 HTTP 메서드를 확인한다.
   [이슈 목록 조회](https://docs.sentry.io/api/events/list-a-projects-issues/)에는 `event:read`,
   [우선순위 변경](https://docs.sentry.io/api/events/update-an-issue/)에는 `event:write`가 필요하다.
2. 토큰 발급 계정이 `petcampus`의 `knockdog-web`과 `knockdog-mobile` 모두에 접근하고 이슈를 수정할 수 있는지 확인한다.
   웹 조회에서 중단되면 앱 권한은 아직 검증되지 않은 상태다.
3. 필요한 경우 [Sentry Personal Tokens](https://sentry.io/settings/account/api/auth-tokens/)에서
   Issue & Event의 읽기·쓰기 권한을 포함한 토큰을 발급하고 저장소 Actions Secret `SENTRY_AUTH_TOKEN`을 교체한다.
   주간 리포트의 `SENTRY_MONITOR_AUTH_TOKEN`과 빌드 환경 토큰은 그대로 둔다.
4. 교체 후 [Sentry priority](https://github.com/PetCampus-Inc/daeng_v2_front/actions/workflows/sentry-priority.yml)를
   `develop`에서 새로 실행한다. 두 프로젝트 처리 후 `updated N`으로 끝나는지 확인한다.
   `updated 0`이면 변경 대상이 없어 쓰기 권한은 실제로 사용되지 않았다.

### 주간 리포트

| 증상                        | 확인 순서                                                                                                                                                                         |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 알림이 오지 않음            | Actions에서 예약 실행 여부와 실패 단계를 확인한다. `sample`과 `preview`는 발송하지 않는다. 테스트·의존성 설치 단계가 실패하면 조회와 발송도 시작되지 않는다.                      |
| 웹 또는 앱만 조회 실패      | 동일한 프로젝트·운영 환경·KST 기간으로 Sentry를 조회한다. Actions 로그에서 HTTP 상태와 모니터링 토큰의 프로젝트 접근 권한을 확인한다. 정상 프로젝트 결과는 별도로 발송될 수 있다. |
| `Jira 조회 실패`            | 계정·토큰 조합, KD3 접근 권한과 JQL을 확인한다. 조회 실패 시 새 버그 생성은 건너뛴다.                                                                                             |
| `Jira 생성 여부 확인 필요`  | 재실행 전에 숫자 ID 라벨로 검색한다. 결과가 없으면 생성 권한, 버그 유형 ID와 Jira 필수 필드를 확인한다.                                                                           |
| `생성됨 · 백로그 확인 필요` | 표시된 Jira 키로 먼저 조회한다. 보드 필터, 초기 상태, 스프린트, 조회 권한을 확인한다. 생성 코드는 백로그 조회만 재시도한다.                                                       |
| Discord 발송 실패           | Jira 생성이 먼저 끝났을 수 있다. Summary와 실제 채널을 비교하고 전용 웹훅이 유효한지 확인한다. 긴 리포트는 여러 메시지로 나뉘므로 일부만 도착했는지도 확인한다.                   |

## 변경 후 검증

저장소 루트에서 Node.js 22로 실행한다. 아래 명령은 Jira를 변경하거나 Discord로 발송하지 않는다.

```sh
cd .github/sentry
npm ci --ignore-scripts
node --test
node weeklyReport.mjs sample
```

- 분류 규칙은 [classify.test.mjs](./classify.test.mjs), 기간·순위는 [weeklySummary.test.mjs](./weeklySummary.test.mjs),
  생성·중복·재발은 [jira.test.mjs](./jira.test.mjs)에서 검증한다.
- 자동화 변경은 기본 브랜치 `develop`에 반영한 뒤 `preview`에서 실제 결과를 확인한다. 다음 예약 실행에서 생성 대상의
  백로그 등록, Discord의 Jira 키와 링크, 기존 티켓 재사용까지 확인한다.
- 웹·앱 수집 코드나 빌드 환경을 변경했다면 해당 웹 또는 앱에 배포한 뒤 새 릴리스의 이벤트를 확인한다. 리포트 코드만
  변경한 경우에는 웹·앱 배포가 필요 없다.
