const assert = require('node:assert/strict');
const { test } = require('node:test');
const { execFileSync } = require('node:child_process');
const { selectPages } = require('./selectPages.cjs');
const { pages } = require('../lighthouserc.cjs');

test('문서, 모바일, E2E만 바뀌면 측정하지 않는다', () => {
  assert.deepEqual(selectPages(['docs/guide.md', 'README.md', 'apps/mobile/App.tsx', 'e2e/login.ts']), []);
});

test('페이지와 뷰가 함께 변경되어도 같은 경로는 한 번만 선택한다', () => {
  assert.deepEqual(selectPages([
    'apps/knockdog/app/(main)/owner/album/page.tsx',
    'apps/knockdog/src/views/owner-album-page/ui/OwnerAlbumPage.tsx',
    'docs/update.md',
  ]), ['/owner/album']);
});

test('홈과 여러 화면의 변경을 합친다', () => {
  assert.deepEqual(selectPages([
    'apps/knockdog/app/(main)/(home)/page.tsx',
    'apps/knockdog/app/(stack)/kindergarten/album/page.tsx',
    'apps/knockdog/src/views/owner-kindergarten-news-page/index.ts',
  ]), ['/kindergarten/album', '/', '/owner/news']);
});

test('공통 UI는 핵심 화면과 개별 변경 화면을 합쳐서 측정한다', () => {
  const selected = selectPages(['packages/ui/index.ts', 'apps/knockdog/app/(main)/save/page.tsx']);
  assert.deepEqual(new Set(selected), new Set(['/', '/mypage', '/save']));
});

test('구성원 데이터 변경은 연결된 원장 화면을 모두 선택한다', () => {
  const selected = selectPages(['apps/knockdog/src/entities/owner-member/api/index.ts']);
  assert.deepEqual(new Set(selected), new Set(['/owner', '/owner/members', '/owner/daily']));
});

test('테스트, Storybook, 개발 도구는 단독 및 혼합 변경에서 제외한다', () => {
  const ignored = [
    'apps/storybook/package.json', 'packages/ui/Button.stories.tsx', 'apps/knockdog/.storybook/main.ts',
    'apps/knockdog/src/views/mypage/ui/Page.test.tsx', 'packages/ui/__tests__/Button.tsx',
    'lighthouse/selectPages.test.cjs', 'src/util.spec.ts', 'vitest.workspace.ts', 'eslint.config.js',
    'packages/config-eslint/base.js', '.prettierrc.json', '.husky/pre-commit',
  ];
  assert.deepEqual(selectPages(ignored), []);
  const cli = files => execFileSync(process.execPath, ['lighthouse/selectPages.cjs'], {
    input: files.join('\0') + '\0', encoding: 'utf8',
  }).trim();
  assert.equal(cli(ignored), 'LHCI_SKIP=true');
  assert.equal(cli([...ignored, 'apps/knockdog/app/(main)/save/page.tsx']), 'LHCI_PATHS=["/save"]');
  assert.match(cli(['pnpm-lock.yaml']), /^LHCI_REMEASURE=true/);
});

test('공통 코드와 미등록 변경은 핵심 두 화면과 직접 영향받는 화면을 합친다', () => {
  for (const file of [
    'apps/knockdog/src/shared/lib/date.ts', 'apps/knockdog/src/shared/hooks/useData.ts',
    'apps/knockdog/src/views/new/index.ts', 'apps/knockdog/app/(main)/new/page.tsx',
  ]) {
    assert.deepEqual(new Set(selectPages([file])), new Set(['/', '/mypage']));
    assert.deepEqual(new Set(selectPages([file, 'apps/knockdog/src/widgets/save-tabs/index.ts'])),
      new Set(['/', '/mypage', '/save']));
  }
});

test('레이아웃, 빌드 설정, 측정 환경 변경은 전체 측정한다', () => {
  for (const file of [
    'apps/knockdog/app/layout.tsx', 'apps/knockdog/app/(main)/layout.tsx', 'apps/knockdog/next.config.js',
    'pnpm-lock.yaml', 'turbo.json', 'packages/ui/package.json', 'lighthouserc.cjs',
    'lighthouse/selectPages.cjs', '.github/workflows/lighthouse.yml',
  ]) {
    assert.deepEqual(selectPages(['apps/knockdog/app/(main)/save/page.tsx', file]), Object.keys(pages));
  }
});

test('경로 수별 수집 및 완전성 검사 범위가 같다', () => {
  for (const count of [1, 3, 5, 8, 11]) {
    const paths = Object.keys(pages).slice(0, count);
    assert.equal(paths.length, count);
    execFileSync(process.execPath, ['-e', `
      const assert = require('node:assert/strict');
      const { ci } = require('./lighthouserc.cjs');
      const { assessCompleteness, REQUIRED_RUNS } = require('./lighthouse/lib/metrics.cjs');
      const paths = JSON.parse(process.env.LHCI_PATHS);
      assert.deepEqual(ci.collect.url.map(url => new URL(url).pathname), paths);
      assert.equal(ci.collect.numberOfRuns, REQUIRED_RUNS);
      const results = paths.map(pathname => ({ pathname, runs: REQUIRED_RUNS }));
      assert.equal(assessCompleteness(results).complete, true);
      results[0].runs--;
      assert.equal(assessCompleteness(results).complete, false);
    `], { env: { ...process.env, LHCI_PATHS: JSON.stringify(paths) } });
  }
});
