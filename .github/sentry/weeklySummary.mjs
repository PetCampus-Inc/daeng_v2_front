import { z } from 'zod';

const DAY = 86400000;
const KST = 9 * 3600000;
const MIN_JIRA_USERS = 2;

function isBugCandidate(issue) {
  return issue.isP0 === true || (issue.isTopThree === true && issue.users >= MIN_JIRA_USERS);
}
const COUNT = z.number().int().nonnegative();
const ID = z.union([z.number().int().positive(), z.string().regex(/^\d+$/)]).transform(String);
const TOTAL = z.object({ 'count()': COUNT, 'count_unique(user)': COUNT.nullish() });
const GROUP = TOTAL.extend({ 'issue.id': ID });
const DETAIL = z.object({
  title: z.string(),
  firstSeen: z.iso.datetime({ offset: true }),
  priority: z.string().nullish(),
});

function getWeeks(now = Date.now()) {
  const today = Math.floor((now + KST) / DAY) * DAY;
  const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * DAY;
  const iso = days => new Date(monday + days * DAY - KST).toISOString();
  const date = days => new Date(monday + days * DAY).toISOString().slice(0, 10);
  return {
    label: date(-7) + ' – ' + date(-1) + ' KST',
    current: { start: iso(-7), end: iso(0) },
    previous: { start: iso(-14), end: iso(-7) },
  };
}

function formatChange(current, previous) {
  if (current === previous) return '변동 없음';
  if (!previous) return '0 → ' + current + '건';
  const rate = Math.abs(current - previous) / previous * 100;
  return (rate < 0.1 ? '0.1% 미만' : Number(rate.toFixed(1)) + '%') + (current > previous ? ' 증가' : ' 감소');
}

async function getProject(config, slug, weeks, token, request = fetch) {
  async function read(path, params, page) {
    const url = new URL('/api/0/' + path + '/', config.api_base);
    if (params) url.search = params.toString();
    const response = await request(url, {
      headers: { Authorization: 'Bearer ' + token },
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error('Sentry HTTP ' + response.status);
    if (page) {
      const next = response.headers.get('link')?.split(',').find(part => part.includes('rel="next"') && part.includes('results="true"'));
      page.cursor = next?.match(/cursor="([^"]+)"/)?.[1];
      if (next && !page.cursor) throw new Error('Sentry 다음 페이지 확인 실패');
    }
    return response.json();
  }

  const org = config.organization;
  const project = z.object({ id: ID }).parse(await read('projects/' + org + '/' + slug));
  async function events(range, fields, query = '', limit = 1, page) {
    const params = new URLSearchParams({
      ...range, project: project.id, environment: 'production', dataset: 'errors',
      query, sort: '-count()', per_page: String(limit),
    });
    for (const field of [...fields, 'count()']) params.append('field', field);
    if (page?.cursor) params.set('cursor', page.cursor);
    const result = await read('organizations/' + org + '/events', params, page);
    return z.object({ data: z.array(z.unknown()) }).parse(result).data;
  }

  const totals = async range => {
    const rows = await events(range, ['count_unique(user)']);
    return rows.length ? TOTAL.parse(rows[0]) : { 'count()': 0 };
  };
  const current = await totals(weeks.current);
  const previous = await totals(weeks.previous);
  const issues = [];
  let hasWarning = false;
  if (current['count()']) {
    try {
      const groups = new Map();
      const page = {};
      do {
        const rows = await events(weeks.current, ['issue.id', 'count_unique(user)'], '', 100, page);
        for (const row of z.array(GROUP).parse(rows)) groups.set(row['issue.id'], row);
      } while (page.cursor);
      if (!groups.size) hasWarning = true;
      for (const [index, row] of [...groups.values()].entries()) {
        const id = row['issue.id'];
        const issue = { id, project: slug, isTopThree: index < 3, count: row['count()'], users: row['count_unique(user)'] };
        issue.hasEventsAfter = async resolved => {
          if (resolved < Date.parse(weeks.current.start)) return true;
          if (resolved >= Date.parse(weeks.current.end) - 1) return false;
          const range = { ...weeks.current, start: new Date(resolved + 1).toISOString() };
          const rows = await events(range, [], 'issue.id:' + id);
          return rows.length > 0 && TOTAL.parse(rows[0])['count()'] > 0;
        };
        try {
          const detail = DETAIL.parse(await read('organizations/' + org + '/issues/' + id));
          issue.title = detail.title;
          issue.isP0 = Boolean(detail.priority && detail.priority === config.sentry_priority.P0);
          const first = Date.parse(detail.firstSeen);
          issue.isNew = first >= Date.parse(weeks.current.start) && first < Date.parse(weeks.current.end);
          if (!issue.isTopThree && !issue.isP0) continue;
          const contexts = await events(weeks.current, ['transaction', 'browser', 'os.name', 'release'], 'issue.id:' + id);
          const tag = z.string().nullish();
          const context = z.object({ transaction: tag, browser: tag, 'os.name': tag, release: tag }).parse(contexts[0]);
          issue.context = [context.transaction, context.browser, context['os.name'], context.release].filter(Boolean).join(' · ');
        } catch {
          hasWarning = true;
        }
        if (issue.isTopThree || issue.isP0) issues.push(issue);
      }
    } catch {
      hasWarning = true;
    }
  }
  return { count: current['count()'], users: current['count_unique(user)'], previous: previous['count()'], issues, hasWarning };
}

function clean(value, limit) {
  return value.replace(/https?:\/\/\S+|\S+@\S+/gi, '[숨김]').replace(/[\x00-\x1f<>@*_~`|[\]\\]/g, ' ').slice(0, limit);
}

function formatReport(label, projects, org, isSample) {
  const lines = [(isSample ? '[예시] ' : '') + '**Sentry 주간 운영 리포트**', label + ' · 직전 주 대비', '', '**운영 오류 추이**'];
  const users = count => count ? '사용자 ' + count + '명' : '사용자 수 확인 불가';
  for (const project of projects) {
    const { name, count, previous } = project;
    lines.push('- ' + name + (project.failed ? ' · 조회 실패' :
      ' **' + count + '건** · 전주 ' + previous + '건 · ' + formatChange(count, previous) + (count ? ' · ' + users(project.users) : '')));
  }
  lines.push('', '**프로젝트별 빈도 상위 3개 및 전체 P0 이슈**');
  for (const project of projects) {
    if (project.failed) continue;
    if (project.hasWarning) lines.push('- ' + project.name + ' · 이슈 상세 일부 조회 실패');
    if (!project.count) lines.push('- ' + project.name + ' · 0건');
    for (const issue of project.issues) {
      const link = isSample ? '예시' : '[Sentry](https://' + org + '.sentry.io/issues/' + issue.id + '/)';
      lines.push('- ' + project.name + ' ' + issue.count + '건 · ' + users(issue.users) + (issue.isNew ? ' · 신규' : '') +
        ' · ' + (issue.isP0 ? '**P0** ' : '') + clean(issue.title || '이슈 ' + issue.id, 50),
        '  ' + clean(issue.context || '화면·환경 확인 필요', 55) + ' · ' + link + ' · ' + (issue.jira ?? 'Jira 미조회'));
    }
  }
  return lines.join('\n');
}

export { clean, formatChange, formatReport, getProject, getWeeks, isBugCandidate };
