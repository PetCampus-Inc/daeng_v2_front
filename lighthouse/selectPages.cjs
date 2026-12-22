const fs = require('node:fs');
const { pages } = require('../lighthouserc.cjs');

const paths = Object.keys(pages);
// 공통 UI는 LCP와 CLS가 각각 불량이었던 두 화면을 기본으로 검사한다.
const corePaths = ['/', '/mypage'];
const modulePaths = {
  'entities/owner-album': ['/owner/album'],
  'entities/guardian-album': ['/kindergarten', '/kindergarten/album'],
  'entities/guardian-reservation': ['/reservation'],
  'entities/owner-member': ['/owner', '/owner/members', '/owner/daily'],
  'entities/school-news': ['/owner/news', '/kindergarten'],
  'widgets/save-tabs': ['/save'],
};
const views = {
  'guardian-kindergarten-page': '/kindergarten',
  'guardian-album-page': '/kindergarten/album',
  'owner-album-page': '/owner/album',
  mypage: '/mypage',
  'owner-members-page': '/owner/members',
  'kindergarten-main-page': '/',
  'save-main-page': '/save',
  'guardian-reservation-page': '/reservation',
  'owner-home-page': '/owner',
  'owner-daily-page': '/owner/daily',
  'owner-kindergarten-news-page': '/owner/news',
};

function isIgnored(file) {
  return /^(docs|e2e|apps\/(mobile|storybook)|packages\/config-eslint|packages\/headless-ui\/vaul\/test|\.husky|\.vscode)\//.test(file) ||
    /(^|\/)(__tests__|tests|\.storybook|stories)\//.test(file) ||
    /\.md$|\.(test|spec|stories|story)\.[cm]?[jt]sx?$/.test(file) ||
    /(^|\/)(\.prettier(ignore|rc.*)|\.eslintrc.*|\.eslintignore|\.editorconfig|(?:eslint|prettier|jest|playwright|commitlint|lint-staged|vitest)\.(config|workspace)\.[cm]?[jt]s)$/.test(file);
}

function changesMeasurement(file) {
  return /^(lighthouse\/|lighthouserc\.cjs$|\.github\/workflows\/lighthouse\.yml$|pnpm-lock\.yaml$)/.test(file);
}

function requiresAllPages(file) {
  return changesMeasurement(file) ||
    /^apps\/knockdog\/app\/(?:.*\/)?layout\.[jt]sx?$/.test(file) ||
    /^packages\/config-typescript\//.test(file) ||
    /(^|\/)(package\.json|pnpm-workspace\.yaml|turbo\.json|tsconfig(?:\..+)?\.json|\.npmrc|(?:next|postcss|tailwind|vite|webpack|babel|rollup|tsup)\.config\.[cm]?[jt]s)$/.test(file);
}

function selectPages(files, { forBaseline = false } = {}) {
  const selected = new Set();
  for (const file of files) {
    if (isIgnored(file)) continue;
    if (requiresAllPages(file)) return paths;
    if (/^(packages\/(ui|headless-ui)|apps\/knockdog\/src\/shared\/ui)\//.test(file)) {
      corePaths.forEach(path => selected.add(path));
      continue;
    }
    const moduleName = file.match(/^apps\/knockdog\/src\/((?:entities|widgets)\/[^/]+)\//)?.[1];
    if (modulePaths[moduleName]) {
      modulePaths[moduleName].forEach(path => selected.add(path));
      continue;
    }
    const view = file.match(/^apps\/knockdog\/src\/views\/([^/]+)\//)?.[1];
    const route = file.match(/^apps\/knockdog\/app\/\((?:main|stack)\)(.*?)\/page\.tsx$/)?.[1];
    const path = view ? views[view] : route?.replace(/^\/\(home\)$/, '/');
    if (paths.includes(path)) {
      selected.add(path);
    } else if (forBaseline) {
      // develop에서는 미등록 변경의 영향을 다른 화면의 기준값에도 반영한다.
      return paths;
    } else {
      corePaths.forEach(corePath => selected.add(corePath));
    }
  }
  return paths.filter(path => selected.has(path));
}

if (require.main === module) {
  const files = fs.readFileSync(0, 'utf8').split('\0').filter(Boolean);
  const selected = selectPages(files);
  if (!selected.length) {
    console.log('LHCI_SKIP=true');
    process.exit(0);
  }
  if (files.some(file => !isIgnored(file) && changesMeasurement(file))) {
    console.log('LHCI_REMEASURE=true');
  }
  console.log(`LHCI_PATHS=${JSON.stringify(selected)}`);
}

module.exports = { selectPages, corePaths };
