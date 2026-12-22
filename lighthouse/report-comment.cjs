#!/usr/bin/env node
const {
  COMMENT_MARKER, PAGE_LABELS, REQUIRED_RUNS, REGRESSION, loadRuns, aggregateByPage,
  loadBaseline, attachRegression, assessCompleteness, formatMs, formatMsRaw, formatPct,
} = require('./lib/metrics.cjs');
const { assessPriority, formatSamples } = require('./lib/priority.cjs');

const metrics = [
  ['lcp', 'LCP', formatMs],
  ['tbt', 'TBT', formatMsRaw],
  ['cls', 'CLS', value => value?.toFixed(3) ?? '—'],
  ['performance', '성능 점수', value => value ?? '—'],
  ['fcp', 'FCP', formatMs],
];
const verdict = {
  bad: '🔴 성능 저하',
  warn: '🟡 주의',
  good: '🟢 안정',
  none: '⚪ 기준 없음',
  incomplete: '⚪ 측정 미완료',
};
const health = { Good: '양호', NI: '개선 필요', Poor: '불량' };

function changePercent(id, change) {
  if (!change?.baseline || change.ratio == null || (id === 'cls' && change.baseline < 0.05)) return '';
  return formatPct(id === 'performance' ? -change.ratio : change.ratio);
}

function summarize(page) {
  if (!page.samples) return { page, key: 'incomplete' };
  const changes = metrics.filter(([id]) => id !== 'fcp').map(([id, label, format]) => {
    const change = page.regressions?.[id];
    if (change?.ratio == null) return null;
    const { baseline, current, ratio, grade } = change;
    const delta = changePercent(id, change);
    const percent = delta ? ` (${delta})` : '';
    return { key: grade.key, ratio, text: `${label} ${format(baseline)} → ${format(current)}${percent}` };
  });
  if (changes.includes(null)) return { page, key: 'none' };
  const worst = changes.sort((a, b) => b.ratio - a.ratio)[0];
  return { page, ...worst };
}

function buildMarkdown(pages, outcome = 'success') {
  const { complete, missing, expectedPaths } = assessCompleteness(pages);
  const rows = pages.filter(page => expectedPaths.includes(page.pathname)).map(summarize)
    .sort((a, b) => (b.ratio ?? -Infinity) - (a.ratio ?? -Infinity));
  const incomplete = outcome !== 'success' || !complete;
  const overall = incomplete ? 'incomplete' : rows.some(row => row.key === 'none') ? 'none' : rows[0].key;
  const lines = [
    COMMENT_MARKER,
    `## Lighthouse · ${verdict[overall]}`,
    '',
    `**${rows.filter(row => row.page.samples).length}/${expectedPaths.length}개 화면 측정 완료** · 화면별 ${REQUIRED_RUNS}회 중앙값 · 머지 차단 없음`,
    '',
  ];
  if (incomplete) {
    lines.push('> 측정이 끝나지 않아 전체 판정을 보류했습니다. Actions 로그와 유효 측정 횟수를 확인하세요.', '');
    if (missing.length) lines.push(`누락 화면 · ${missing.map(path => PAGE_LABELS[path]).join(', ')}`, '');
  } else if (overall === 'none') {
    lines.push('> 일부 또는 전체 화면의 기준값이 없어 전체 비교를 생략했습니다.', '');
  }
  for (const row of rows) {
    if (row.key === 'bad' || row.key === 'warn') lines.push(`- **${row.page.label}** · ${row.text}`);
  }
  if (!rows.length) return lines.join('\n');

  lines.push('', '| 화면 | 기준 대비 | 우선순위 | 점수 | LCP | TBT | CLS |',
    '| --- | --- | --- | ---: | ---: | ---: | ---: |');
  for (const { page, key } of rows) {
    const { tier } = assessPriority(page);
    lines.push(`| ${page.label} | ${verdict[key]} | ${tier} | ${page.performance ?? '—'} | ${formatMs(page.lcp)} | ${formatMsRaw(page.tbt)} | ${page.cls?.toFixed(3) ?? '—'} |`);
  }
  lines.push('', '기준 대비는 이번 변경의 영향이고, P0~P2는 현재 화면의 개선 우선순위입니다. P0가 가장 시급합니다.', '',
    '<details><summary>화면별 지표와 판정 기준 보기</summary>', '',
    `악화율 ${REGRESSION.GOOD_MAX * 100}% 이하 안정 · ${REGRESSION.WARN_MAX * 100}% 이하 주의 · 그 이상 성능 저하`,
    '', '점수는 낮아질수록, 시간과 CLS는 높아질수록 악화됩니다. 기준 CLS가 0.05 미만이면 증가량 0.05 초과는 주의, 0.10 초과는 성능 저하입니다. FCP는 참고용입니다.', '');
  for (const { page } of rows) {
    const { tier, reason } = assessPriority(page);
    lines.push(`### ${page.label} · \`${page.pathname}\``, '',
      `**${tier}** · ${reason} · 유효 ${page.runs}회 · 리다이렉트 제외 ${page.redirectCount}회`, '',
      formatSamples(page), '');
    if (page.baseline?.measuredAt) {
      lines.push(`기준 측정 · ${page.baseline.measuredAt} · ${page.baseline.commitSha?.slice(0, 12) ?? '직접 측정'}`, '');
    }
    lines.push('| 지표 | 기준 | PR | 현재 상태 | 기준 대비 |', '| --- | ---: | ---: | --- | --- |');
    for (const [id, label, format] of metrics) {
      const grade = page[`${id}Grade`];
      const change = page.samples && page.regressions?.[id];
      const percent = changePercent(id, change);
      lines.push(`| ${label} | ${format(page.baseline?.[id])} | ${format(page[id])} | ${health[grade?.label] ?? '—'} | ${verdict[change?.grade.key] ?? '—'} ${percent} |`);
    }
    lines.push('');
  }
  return [...lines, '</details>', ''].join('\n');
}

if (require.main === module) {
  const pages = attachRegression(aggregateByPage(loadRuns()), loadBaseline());
  process.stdout.write(buildMarkdown(pages, process.env.LHCI_OUTCOME));
}

module.exports = { buildMarkdown };
