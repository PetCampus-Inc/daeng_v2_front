const assert = require('node:assert/strict');
const { test } = require('node:test');
const { aggregateByPage, assessCompleteness } = require('./lib/metrics.cjs');
const { assessPriority, rankPages } = require('./lib/priority.cjs');
const { weeklyReport, getTraffic, readInputs } = require('./weeklyReport.cjs');
const { estimateSeconds } = require('./estimate.cjs');

function page(path, values) {
  const url = 'http://localhost:3000' + path;
  return aggregateByPage(values.map((lcp, index) => ({
    requestedUrl: url, finalUrl: url, fetchedAt: index + 1,
    lcp, tbt: 30, cls: 0.01, performance: 0.9, fcp: 1200,
  })).reverse())[0];
}

test('최초, 최대, 불량 횟수를 시간순으로 계산하고 단발성 불량을 P1으로 분류한다', () => {
  const result = page('/save', [15000, 2000, 2100]);
  assert.equal(result.lcp, 2100);
  assert.equal(result.samples.firstLcp, 15000);
  assert.equal(result.samples.maxLcp, 15000);
  assert.equal(result.samples.poorRuns, 1);
  assert.equal(assessPriority(result).tier, 'P1');
});

test('중앙값 불량, 개선 필요, 양호, 누락을 구분한다', () => {
  const normal = page('/', [2000, 2100, 2200]);
  assert.equal(assessPriority(normal).tier, 'P2');
  assert.equal(assessPriority({ ...normal, cls: 0.26 }).tier, 'P0');
  assert.equal(assessPriority({ ...normal, tbt: 210 }).tier, 'P1');
  const invalid = page('/', [2500, null, 3000]);
  assert.equal(assessPriority(invalid).tier, '미집계');
  assert.deepEqual(assessCompleteness([invalid]).invalid, ['/']);
});

test('조회수는 같은 우선순위 안에서 반영하고 직전 주 LCP와 비교한다', () => {
  const pages = [page('/', [3000, 3000, 3000]), page('/save', [2800, 2800, 2800]), page('/owner', [5000, 5000, 5000])];
  const traffic = { '/save': { views: 500 }, '/': { views: 50 } };
  assert.deepEqual(rankPages(pages, traffic).map(item => item.pathname), ['/owner', '/save', '/']);
  const report = weeklyReport({ pages }, { pages: [{ pathname: '/', lcp: 2000 }] }, null);
  assert.match(report, /잠정 순위/);
  assert.match(report, /\+50.0%/);
});

test('GA4 미연결 시 조회하지 않고 연결 시 최근 7일 경로별 조회수를 읽는다', async t => {
  assert.equal(await getTraffic('123', ''), null);
  t.mock.method(global, 'fetch', async (url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.dimensions[0].name, 'pagePath');
    assert.equal(body.dateRanges[0].startDate, '7daysAgo');
    assert.deepEqual(body.metrics.map(metric => metric.name), ['activeUsers', 'screenPageViews']);
    const rows = [{ dimensionValues: [{ value: '/' }], metricValues: [{ value: '20' }, { value: '50' }] }];
    return { ok: true, json: async () => ({ rows }) };
  });
  assert.deepEqual(await getTraffic('123', 'mock'), { '/': { activeUsers: 20, views: 50 } });
});

test('운영 p75 세 지표가 모두 있을 때만 INP를 포함해 분류한다', () => {
  const lab = page('/', [5100, 5200, 5300]);
  const tier = p75 => rankPages([lab], null, { '/': { p75 } })[0].tier;
  assert.equal(tier({ lcpMs: 2500, inpMs: 200, cls: 0.1 }), 'P2');
  assert.equal(tier({ lcpMs: 4000, inpMs: 500, cls: 0.25 }), 'P1');
  assert.equal(tier({ lcpMs: 2100, inpMs: 501, cls: 0.1 }), 'P0');
  assert.equal(tier({ lcpMs: 2100, cls: 0.1 }), 'P0');
});

test('실제 불량 경험자 기준 RICE를 계산하고 공수가 누락되면 영향 인원으로 비교한다', () => {
  const pages = [page('/', [4100, 4200, 4300]), page('/save', [4100, 4200, 4300])];
  const entry = { users: 100, poorUsers: 40, impact: 2, confidence: 0.5, effortMonths: 2 };
  const inputs = { '/': entry, '/save': { ...entry, poorUsers: 30, effortMonths: 1 } };
  const ranked = rankPages(pages, null, inputs);
  assert.equal(ranked[0].pathname, '/save');
  assert.equal(ranked[0].rice, 30);
  assert.equal(ranked[0].rate, 0.3);
  inputs['/'].effortMonths = 0;
  assert.equal(rankPages(pages, null, inputs)[0].pathname, '/');
  inputs['/'].poorUsers = 101;
  assert.equal(rankPages(pages, null, inputs).find(item => item.pathname === '/').affected, null);
});

test('운영 입력이 없을 때 불량 회차와 활성 사용자, 조회수 순으로 비교한다', () => {
  const pages = [page('/', [3000, 3000, 3000]), page('/save', [2500, 2800, 2900]), page('/owner', [5000, 3000, 3000])];
  const traffic = { '/': { activeUsers: 2, views: 80 }, '/save': { activeUsers: 4, views: 6 }, '/owner': { activeUsers: 1, views: 2 } };
  const ranked = rankPages(pages, traffic);
  assert.deepEqual(ranked.map(item => item.pathname), ['/owner', '/save', '/']);
  assert.ok(ranked.every(item => item.rice === null && item.affected === null));
});

test('KST 전날 기준 운영 데이터만 반영한다', () => {
  const raw = JSON.stringify({ periodEnd: '2026-12-22', pages: { '/': { users: 20 } } });
  assert.equal(readInputs(raw, Date.parse('2026-12-22T15:01:00Z'))['/'].users, 20);
  assert.deepEqual(readInputs(raw, Date.parse('2026-12-23T15:01:00Z')), {});
});

test('베이스라인 재측정 시 빌드와 수집 시간만 두 번 더한다', () => {
  assert.deepEqual(estimateSeconds(0, false), [0, 0]);
  assert.deepEqual(estimateSeconds(2, false), [294, 350]);
  assert.deepEqual(estimateSeconds(2, true), [548, 660]);
});
