const { gradeLcp, gradeCls, gradeTbt, formatMs, REQUIRED_RUNS } = require('./metrics.cjs');

function assessPriority(page, field) {
  if (!field && !page.samples) return { tier: '미집계', reason: '유효한 측정값 부족' };
  const grades = field ? {
    LCP: gradeLcp(field.lcpMs).label,
    CLS: gradeCls(field.cls).label,
    INP: field.inpMs <= 200 ? 'Good' : field.inpMs <= 500 ? 'NI' : 'Poor',
  } : {
    LCP: gradeLcp(page.lcp).label,
    CLS: gradeCls(page.cls).label,
    TBT: gradeTbt(page.tbt).label,
  };
  const poor = Object.keys(grades).filter(key => grades[key] === 'Poor');
  const needsWork = Object.keys(grades).filter(key => grades[key] === 'NI');
  if (poor.length) return { tier: 'P0', reason: poor.join(', ') + ' 불량' };
  const reasons = [];
  if (needsWork.length) reasons.push(needsWork.join(', ') + ' 개선 필요');
  if (!field && page.samples.poorRuns) reasons.push('일부 회차 불량');
  if (reasons.length) return { tier: 'P1', reason: reasons.join(' · ') };
  return { tier: 'P2', reason: '지표 양호' };
}

function getImpact(input = {}) {
  const { users, poorUsers, impact, confidence, effortMonths } = input;
  // 같은 기간·화면의 순 사용자만 사용한다. Lighthouse 불량 회차 비율은 사용자 비율이 아니다.
  const valid = Number.isSafeInteger(users) && users > 0 &&
    Number.isSafeInteger(poorUsers) && poorUsers >= 0 && poorUsers <= users;
  const canScore = valid && Number.isFinite(impact) && impact > 0 &&
    Number.isFinite(confidence) && confidence > 0 && confidence <= 1 &&
    Number.isFinite(effortMonths) && effortMonths > 0;
  return {
    affected: valid ? poorUsers : null,
    rate: valid ? poorUsers / users : null,
    rice: canScore ? poorUsers * impact * confidence / effortMonths : null,
  };
}

function rankPages(pages, traffic, inputs = {}) {
  const ranked = pages.map(page => {
    const input = inputs[page.pathname] ?? {};
    const { p75 } = input;
    const field = [p75?.lcpMs, p75?.inpMs, p75?.cls].every(value => Number.isFinite(value) && value >= 0)
      ? p75 : null;
    const { activeUsers = null, views = null } = traffic?.[page.pathname] ?? {};
    return { ...page, ...assessPriority(page, field), ...getImpact(input), field, activeUsers, views,
      poorRuns: page.samples?.poorRuns };
  });
  // 일부 페이지만 입력된 항목은 등급 전체에서 정렬 기준으로 쓰지 않는다.
  const tiers = ['P0', 'P1', 'P2', '미집계'];
  return tiers.flatMap(tier => {
    const group = ranked.filter(page => page.tier === tier);
    const keys = ['rice', 'affected', 'poorRuns', 'activeUsers', 'views', 'lcp']
      .filter(key => group.every(page => Number.isFinite(page[key])));
    return group.map(page => ({ ...page, sortKeys: keys }))
      .sort((a, b) => {
        for (const key of keys) {
          if (a[key] !== b[key]) return b[key] - a[key];
        }
        return a.pathname.localeCompare(b.pathname);
      });
  });
}

function formatSamples(page) {
  const stats = page.samples;
  if (!stats) return '측정값 부족';
  return `첫 LCP ${formatMs(stats.firstLcp)} · 최대 LCP ${formatMs(stats.maxLcp)} · 최대 TBT ${Math.round(stats.maxTbt)}ms · 최대 CLS ${stats.maxCls.toFixed(3)} · 불량 ${stats.poorRuns}/${REQUIRED_RUNS}회`;
}

module.exports = { assessPriority, rankPages, formatSamples };
