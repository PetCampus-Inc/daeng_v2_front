const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pages } = require('../lighthouserc.cjs');
const { isValidBaseline, hasFullMeasurement, selectUpdates, mergeBaseline } = require('./developBaseline.cjs');

const paths = Object.keys(pages);
const oldSha = 'a'.repeat(40);
const newSha = 'b'.repeat(40);
const now = Date.now();
const measured = {
  savedAt: new Date(now).toISOString(),
  pages: paths.map(pathname => ({
    pathname, performance: 80, lcp: 3100, fcp: 1500, tbt: 20, cls: 0.01, samples: { poorRuns: 0 },
  })),
};
const previous = mergeBaseline(null, measured, paths, oldSha);

test('최초 및 새벽 전체 측정은 모든 페이지의 커밋을 갱신한다', () => {
  const full = mergeBaseline(null, measured, paths, newSha);
  assert.ok(isValidBaseline(full, newSha));
  assert.ok(full.pages.every(page => page.commitSha === newSha));
  assert.equal(isValidBaseline(full, oldSha), false);
});

test('누적 변경 경로만 갱신하고 이전 실측 시각과 커밋을 보존한다', () => {
  const selected = selectUpdates(previous, [
    'apps/knockdog/app/(main)/owner/album/page.tsx',
    'apps/knockdog/app/(main)/save/page.tsx',
  ], now);
  assert.deepEqual(selected, ['/owner/album', '/save']);
  const subset = measured.pages.filter(page => selected.includes(page.pathname));
  const updated = mergeBaseline(previous, {
    savedAt: new Date(now + 30000).toISOString(),
    pages: subset.map(page => ({ ...page, lcp: 2000 })),
  }, selected, newSha);
  assert.equal(updated.pages.length, paths.length);
  for (const page of updated.pages) {
    if (selected.includes(page.pathname)) {
      assert.equal(page.lcp, 2000);
      assert.equal(page.commitSha, newSha);
    } else {
      assert.deepEqual(page, previous.pages.find(old => old.pathname === page.pathname));
    }
  }
});

test('문서만 바뀌면 측정 없이 최신 SHA에 연결하고 8일이 지나면 재측정한다', () => {
  assert.deepEqual(selectUpdates(previous, ['README.md'], now), []);
  const reused = mergeBaseline(previous, null, [], newSha);
  assert.ok(isValidBaseline(reused, newSha));
  assert.deepEqual(reused.pages, previous.pages);
  const day = 24 * 3600000;
  assert.deepEqual(selectUpdates(reused, [], now + 8 * day - 1), []);
  assert.deepEqual(selectUpdates(reused, [], now + 8 * day), paths);
});

test('정기 측정은 모든 화면을 현재 커밋에서 측정한 경우에만 생략한다', () => {
  assert.equal(hasFullMeasurement(null, oldSha), false);
  assert.equal(hasFullMeasurement(previous, oldSha), true);
  assert.equal(hasFullMeasurement(previous, newSha), false);
  const reused = mergeBaseline(previous, null, [], newSha);
  assert.equal(hasFullMeasurement(reused, newSha), false);
  const partial = mergeBaseline(previous, { ...measured, pages: measured.pages.slice(0, 1) }, [paths[0]], newSha);
  assert.equal(hasFullMeasurement(partial, newSha), false);
  assert.equal(hasFullMeasurement(mergeBaseline(partial, measured, paths, newSha), newSha), true);
  const oldPages = previous.pages.map(page => ({ ...page, measuredAt: '2020-01-01T00:00:00Z' }));
  assert.equal(hasFullMeasurement({ ...previous, pages: oldPages }, oldSha), true);
});

test('develop은 미등록 코드의 기준값을 전체 갱신하고 테스트 변경은 제외한다', () => {
  assert.deepEqual(selectUpdates(previous, ['apps/knockdog/src/shared/lib/date.ts'], now), paths);
  assert.deepEqual(selectUpdates(previous, ['lighthouse/selectPages.test.cjs', 'apps/storybook/package.json'], now), []);
});

test('불완전한 결과는 이전 값으로 덮어 감추지 않는다', () => {
  assert.throws(() => mergeBaseline(previous, null, ['/'], newSha));
  assert.throws(() => mergeBaseline(null, null, [], newSha));
  assert.equal(isValidBaseline({ ...previous, pages: previous.pages.slice(1) }, oldSha), false);
  assert.equal(isValidBaseline(measured, oldSha), false);
});
