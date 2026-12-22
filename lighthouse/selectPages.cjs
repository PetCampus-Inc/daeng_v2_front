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

function selectPages(files) {
  const selected = new Set();
  for (const file of files) {
    if (/^(docs|e2e|apps\/mobile)\/|\.md$/.test(file)) continue;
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
    // 레이아웃, 공통 모듈, 매핑되지 않은 변경은 누락 방지를 위해 전체 측정한다.
    if (!paths.includes(path)) return paths;
    selected.add(path);
  }
  return paths.filter(path => selected.has(path));
}

if (require.main === module) {
  const files = fs.readFileSync(0, 'utf8').split('\0').filter(Boolean);
  const selected = selectPages(files);
  if (!selected.length) process.exit(0);
  console.log(`LHCI_PATHS=${JSON.stringify(selected)}`);
}

module.exports = { selectPages, corePaths };
