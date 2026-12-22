const test = require('node:test');
const assert = require('node:assert/strict');
process.env.LHCI_PATHS = JSON.stringify(['/owner/album']);
const { aggregateByPage, attachRegression } = require('./lib/metrics.cjs');
const { buildMarkdown } = require('./report-comment.cjs');

const url = 'http://localhost:3000/owner/album';
const base = { pathname: '/owner/album', performance: 90, lcp: 2000, tbt: 20, cls: 0, fcp: 1000 };
function report(values = {}, count = 3, baseline = { pages: [base] }, outcome) {
  const page = { ...base, ...values };
  const runs = Array(count).fill({ ...page, performance: page.performance / 100, requestedUrl: url, finalUrl: url });
  return buildMarkdown(attachRegression(aggregateByPage(runs), baseline), outcome);
}

test('현재 우선순위와 기준 대비 판정을 구분한다', () => {
  const result = report({ lcp: 2600 });
  assert.match(result, /Lighthouse · 🔴 성능 저하/);
  assert.match(result, /앨범 \(원장\).*LCP 2.0s → 2.6s \(\+30.0%\)/);
  assert.match(result, /P1/);
  assert.match(report({ performance: 72 }), /90 → 72 \(-20.0%\)/);
  assert.doesNotMatch(report({ cls: 0.11 }), /\+30.0%/);
});

test('측정 누락, 실행 실패, 기준 부재를 안정으로 판정하지 않는다', () => {
  assert.match(report(), /Lighthouse · 🟢 안정/);
  assert.match(report({}, 0), /누락 화면/);
  assert.match(report({}, 2), /Lighthouse · ⚪ 측정 미완료/);
  assert.match(report({}, 3, undefined, 'failure'), /Lighthouse · ⚪ 측정 미완료/);
  assert.match(report({}, 3, null), /Lighthouse · ⚪ 기준 없음/);
});
