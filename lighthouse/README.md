# 주간 성능 개선 순위

월요일 09:10 KST에 Lighthouse Weekly Report의 Actions Summary에서 확인한다. PR의 회귀 판정은 별도로 유지한다.

- 운영 데이터가 있으면 [Google Core Web Vitals](https://web.dev/articles/vitals)의 p75를 기준으로 한다. LCP 2,500ms, INP 200ms, CLS 0.1 이하는 양호하다. 각각 4,000ms, 500ms, 0.25를 넘으면 불량이다.
- 하나라도 불량이면 P0, 개선 필요가 있으면 P1, 모두 양호하면 P2다. 세 값이 모두 확보되지 않으면 Lighthouse의 LCP·TBT·CLS 중앙값으로 잠정 분류하며 한 회차라도 불량이면 최소 P1이다. TBT를 INP로 환산하지 않는다.
- 같은 등급 안에서 RICE → 불량 경험 순 사용자 수 → Lighthouse 불량 회차 → GA4 활성 사용자 → 조회수 → Lighthouse LCP 순으로 내림차순 정렬한다. 등급 내 한 곳이라도 누락된 항목은 비교에서 제외한다.
- [Intercom RICE](https://www.intercom.com/blog/rice-simple-prioritization-for-product-managers/)를 페이지별 대표 개선 작업 하나에 적용한다. Reach는 같은 화면에서 불량을 한 번 이상 경험한 순 사용자다. 개선 효과와 신뢰도, 공수는 작업 담당자가 추정해 입력한다.

## 운영 데이터 입력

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
