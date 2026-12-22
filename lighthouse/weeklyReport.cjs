const fs = require('node:fs');
const { PAGE_LABELS, formatMs, formatPct } = require('./lib/metrics.cjs');
const { rankPages, formatSamples } = require('./lib/priority.cjs');

async function getTraffic(property, token) {
  if (!property || !token) return null;
  if (!/^\d+$/.test(property)) throw new Error('Invalid GA4 property');
  const response = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${property}:runReport`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dateRanges: [{ startDate: '7daysAgo', endDate: 'yesterday' }],
      dimensions: [{ name: 'pagePath' }],
      metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }],
      dimensionFilter: {
        filter: { fieldName: 'pagePath', inListFilter: { values: Object.keys(PAGE_LABELS), caseSensitive: true } },
      },
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`GA4 HTTP ${response.status}`);
  const { rows = [] } = await response.json();
  return Object.fromEntries(rows.map(row => [row.dimensionValues[0].value, {
    activeUsers: Number(row.metricValues[0].value),
    views: Number(row.metricValues[1].value),
  }]));
}

function readInputs(raw, now = Date.now()) {
  if (!raw) return {};
  // 매일 갱신되는 GA4 기간과 맞춰 전날(KST)까지 7일치만 반영한다.
  const kst = new Date(now + 9 * 3600000);
  kst.setUTCDate(kst.getUTCDate() - 1);
  const yesterday = kst.toISOString().slice(0, 10);
  try {
    const data = JSON.parse(raw);
    if (data.periodEnd === yesterday && data.pages && typeof data.pages === 'object' && !Array.isArray(data.pages)) {
      return data.pages;
    }
  } catch {
    // 운영 데이터 오류가 있어도 Lighthouse 결과를 제공한다.
  }
  console.error('::warning::LHCI_PRIORITY_JSON 형식 또는 집계 종료일 확인 필요');
  return {};
}

function weeklyReport(current, previous, traffic, inputs = {}) {
  const pages = rankPages(current.pages, traffic, inputs);
  const labels = { rice: 'RICE', affected: '불량 경험자', poorRuns: '불량 회차', activeUsers: '활성 사용자', views: '조회수', lcp: 'LCP' };
  const lines = [
    '## Lighthouse 주간 성능 리포트',
    '',
    `develop 기준 갱신 · ${current.savedAt} · 이전 주 ${previous?.savedAt ?? '기록 없음'}`,
    '',
    '운영 p75(LCP·INP·CLS)가 없으면 Lighthouse 중앙값(LCP·TBT·CLS)으로 잠정 분류합니다. P0는 불량, P1은 개선 필요 또는 실험 일부 회차 불량, P2는 양호입니다.',
    '',
    'RICE = 불량 경험 순 사용자 × 개선 효과 × 신뢰도 ÷ 작업 공수(인월). 동일 등급에서 모두 확보한 항목만 내림차순으로 비교합니다.',
    pages.some(page => page.activeUsers != null)
      ? 'GA4는 최근 7일 웹 경로 기준입니다. — 표시는 데이터 미확보를 뜻합니다.'
      : 'GA4 조회 결과가 없습니다. — 표시는 데이터 미확보를 뜻합니다.',
    ...pages.filter((page, index) => index === 0 || pages[index - 1].tier !== page.tier)
      .map(page => `- ${page.tier} ${page.sortKeys.includes('rice') ? '순위' : '잠정 순위'} · ${page.sortKeys.map(key => labels[key]).join(' → ')}`),
    '',
    '| 순위 | 경로 | 판정 근거 | 운영 p75 (LCP / INP / CLS) | 불량 경험자 (비율) | RICE | GA4 활성 사용자 | 조회수 |',
    '|---|---|---|---|---:|---:|---:|---:|',
  ];
  for (const page of pages) {
    const field = page.field;
    const vitals = field ? `${field.lcpMs}ms / ${field.inpMs}ms / ${field.cls}` : '—';
    const affected = page.affected == null ? '—' : `${page.affected}명 (${(page.rate * 100).toFixed(1)}%)`;
    lines.push(`| ${page.tier} | \`${page.pathname}\` | ${field ? '운영' : '실험'} · ${page.reason} | ${vitals} | ${affected} | ${page.rice?.toFixed(2) ?? '—'} | ${page.activeUsers ?? '—'} | ${page.views ?? '—'} |`);
  }
  lines.push('', '### Lighthouse 실측 추이', '', '각 7일 구간의 마지막 유효 측정값을 비교합니다.', '',
    '| 경로 | Performance | LCP | 전주 대비 LCP | TBT | CLS | 회차별 요약 | 실측 시각(UTC) · 커밋 |',
    '|---|---:|---:|---:|---:|---:|---|---|');
  for (const page of pages) {
    const prev = previous?.pages.find(item => item.pathname === page.pathname);
    const delta = prev?.lcp > 0 ? formatPct((page.lcp - prev.lcp) / prev.lcp) : '—';
    const source = page.measuredAt ? `${page.measuredAt.slice(0, 16)} · \`${page.commitSha?.slice(0, 12) ?? '—'}\`` : '—';
    lines.push(`| \`${page.pathname}\` | ${page.performance} | ${formatMs(page.lcp)} | ${delta} | ${Math.round(page.tbt)}ms | ${page.cls.toFixed(3)} | ${formatSamples(page)} | ${source} |`);
  }
  return lines.join('\n');
}

if (require.main === module) {
  const [now, before] = process.argv.slice(2);
  const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
  getTraffic(process.env.GA4_PROPERTY_ID, process.env.GA4_TOKEN)
    .catch(error => {
      console.error('::warning::GA4 조회 실패', error.message);
      return null;
    })
    .then(traffic => console.log(weeklyReport(read(now), fs.existsSync(before) ? read(before) : null, traffic,
      readInputs(process.env.LHCI_PRIORITY_JSON))));
}

module.exports = { weeklyReport, getTraffic, readInputs };
