const fs = require('node:fs');
const { pages } = require('../lighthouserc.cjs');
const { selectPages } = require('./selectPages.cjs');

const paths = Object.keys(pages);
const metrics = ['performance', 'fcp', 'lcp', 'tbt', 'cls'];
// PR과 push는 7일에 하루의 여유를 두고 경로별 실측 시각을 검사한다.
const maxAge = 8 * 24 * 60 * 60 * 1000;

function isValidBaseline(snapshot, sha) {
  return snapshot?.commitSha === sha && /^[a-f0-9]{40}$/.test(sha) &&
    Array.isArray(snapshot.pages) && snapshot.pages.length === paths.length &&
    paths.every(path => snapshot.pages.some(page => page?.pathname === path &&
      /^[a-f0-9]{40}$/.test(page.commitSha) && Number.isFinite(Date.parse(page.measuredAt)) &&
      metrics.every(key => Number.isFinite(page[key])) && Number.isInteger(page.samples?.poorRuns)));
}

function hasFullMeasurement(snapshot, sha) {
  return isValidBaseline(snapshot, sha) && snapshot.pages.every(page => page.commitSha === sha);
}

function selectUpdates(previous, files, now = Date.now()) {
  const selected = new Set(selectPages(files, { forBaseline: true }));
  for (const page of previous.pages) {
    if (now - Date.parse(page.measuredAt) >= maxAge) selected.add(page.pathname);
  }
  return paths.filter(path => selected.has(path));
}

function mergeBaseline(previous, measured, selected, sha) {
  const fresh = new Map(measured?.pages.map(page => [page.pathname, page]));
  if (fresh.size !== selected.length || selected.some(path => !fresh.has(path))) {
    throw new Error('Missing or unexpected Lighthouse results');
  }
  const snapshot = {
    commitSha: sha,
    savedAt: new Date().toISOString(),
    updatedPaths: selected,
    pages: paths.map(path => fresh.has(path)
      ? { ...fresh.get(path), commitSha: sha, measuredAt: fresh.get(path).measuredAt ?? measured.savedAt }
      : previous?.pages.find(page => page.pathname === path)),
  };
  if (!isValidBaseline(snapshot, sha)) throw new Error('Incomplete develop baseline');
  return snapshot;
}

if (require.main === module) {
  const [command, file, sha, previousFile] = process.argv.slice(2);
  const read = name => JSON.parse(fs.readFileSync(name, 'utf8'));
  if (command === 'validate') {
    const snapshot = read(file);
    if (!isValidBaseline(snapshot, sha)) process.exit(1);
    if (process.env.GITHUB_EVENT_NAME === 'pull_request') {
      const requested = JSON.parse(process.env.LHCI_PATHS || JSON.stringify(paths));
      if (selectUpdates(snapshot, []).some(path => requested.includes(path))) process.exit(1);
    }
  } else if (command === 'scheduled') {
    // 증분 갱신 시 최상위 SHA만 최신일 수 있으므로 각 화면의 실측 커밋을 확인한다.
    if (hasFullMeasurement(read(file), sha)) {
      fs.appendFileSync(process.env.GITHUB_ENV, 'LHCI_SKIP=true\n');
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
        '마지막 전체 측정 이후 develop 변경 없음 · 빌드 및 측정 생략\n');
    }
  } else if (command === 'plan') {
    const files = fs.readFileSync(0, 'utf8').split('\0').filter(Boolean);
    const selected = selectUpdates(read(file), files);
    if (selected.length) fs.appendFileSync(process.env.GITHUB_ENV, 'LHCI_PATHS=' + JSON.stringify(selected) + '\n');
    else fs.appendFileSync(process.env.GITHUB_OUTPUT, 'reuse=true\n');
  } else if (command === 'merge') {
    const selected = process.env.REUSE_ONLY === 'true' ? [] : JSON.parse(process.env.LHCI_PATHS || JSON.stringify(paths));
    const previous = fs.existsSync(previousFile) ? read(previousFile) : null;
    const snapshot = mergeBaseline(previous, selected.length ? read(file) : null, selected, sha);
    fs.writeFileSync(file, JSON.stringify(snapshot, null, 2) + '\n');
    const summary = `develop · ${selected.length}개 갱신 · ${paths.length - selected.length}개 유지`;
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
  } else {
    throw new Error('Expected validate, scheduled, plan or merge');
  }
}

module.exports = { isValidBaseline, hasFullMeasurement, selectUpdates, mergeBaseline };
