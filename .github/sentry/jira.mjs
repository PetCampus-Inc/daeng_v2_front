import { setTimeout as wait } from 'node:timers/promises';

import { z } from 'zod';

import { clean, isBugCandidate } from './weeklySummary.mjs';

const CREATED = z.object({ key: z.string().regex(/^KD3-\d+$/) });
const BACKLOG = z.object({ issues: z.array(z.object({ key: z.string() })) });

const RESULT = z.object({
  issues: z.array(z.object({
    key: z.string().regex(/^[A-Z][A-Z0-9_]*-\d+$/),
    fields: z.object({
      labels: z.array(z.string()),
      resolutiondate: z.string().nullable(),
      status: z.object({ statusCategory: z.object({ key: z.string() }) }),
    }),
  })),
  nextPageToken: z.string().optional(),
  isLast: z.boolean().optional(),
});

function createClient(env, request) {
  const { JIRA_BASE_URL: base, JIRA_EMAIL: email, JIRA_API_TOKEN: token, JIRA_PROJECT_KEY: project } = env;
  if (!email || !token || !/^[A-Z][A-Z0-9_]*$/.test(project || '')) throw new Error('Jira 설정 확인 필요');
  const { origin, protocol, hostname } = new URL(base);
  if (protocol !== 'https:' || !hostname.endsWith('.atlassian.net')) throw new Error('Jira 주소 확인 필요');
  async function api(path, body) {
    const response = await request(new URL('/rest/' + path, origin), {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Basic ' + Buffer.from(email + ':' + token).toString('base64'),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error('Jira HTTP ' + response.status);
    return response.json();
  }
  return { project, api, link: key => '[' + key + '](' + origin + '/browse/' + key + ')' };
}

async function findBugs(ids, client) {
  const labels = ids.map(id => '"sentry-' + id + '"').join(',');
  const jql = 'project = ' + client.project + ' AND issuetype = Bug AND labels IN (' + labels + ') ORDER BY created ASC';
  const result = RESULT.parse(await client.api('api/3/search/jql', {
    jql, fields: ['resolutiondate', 'status', 'labels'], maxResults: 100,
  }));
  if (result.nextPageToken || result.isLast === false) throw new Error('Jira 검색 결과 초과');
  return result.issues;
}

async function registerBug(client, issue, report) {
  if (!isBugCandidate(issue)) return { jira: '티켓 검토 필요' };
  if (!report.canCreate) return { jira: '백로그 등록 예정' };

  // KD3의 버그 유형 10200과 백로그 보드 103은 프로젝트에 종속된다.
  if (client.project !== 'KD3') return { jira: 'Jira 설정 확인 필요', hasJiraError: true };
  const url = 'https://' + report.organization + '.sentry.io/issues/' + issue.id + '/';
  const lines = [
    report.week + ' · production · ' + issue.project,
    '오류 ' + issue.count + '건 · ' + (issue.users ? '영향 사용자 ' + issue.users + '명' : '사용자 수 확인 불가'),
    '대표 화면 및 환경 · ' + clean(issue.context || '확인 필요', 240),
  ];
  const content = lines.map(text => ({ type: 'paragraph', content: [{ type: 'text', text }] }));
  content.push({ type: 'paragraph', content: [{ type: 'text', text: url, marks: [{ type: 'link', attrs: { href: url } }] }] });
  const fields = {
    project: { key: client.project },
    issuetype: { id: '10200' },
    summary: (issue.isP0 ? '[P0]' : '') + '[' + issue.project + '] ' + clean(issue.title || 'Sentry 이슈 ' + issue.id, 180),
    labels: ['sentry-' + issue.id],
    description: { type: 'doc', version: 1, content },
  };
  let key;
  try {
    // 생성 요청은 재시도하지 않고 백로그 색인 반영만 기다린다.
    key = CREATED.parse(await client.api('api/3/issue', { fields })).key;
    const path = 'agile/1.0/board/103/backlog?fields=key&jql=' + encodeURIComponent('key = ' + key);
    for (const delay of [0, 1000, 3000]) {
      if (delay) await wait(delay);
      const backlog = BACKLOG.parse(await client.api(path));
      if (backlog.issues.some(item => item.key === key)) return { jira: client.link(key) + ' · 백로그 신규 등록' };
    }
  } catch (error) {
    console.error(issue.id, /^Jira HTTP \d+$/.test(error.message) ? error.message : 'Jira 생성 또는 백로그 확인 실패');
  }
  return {
    jira: key ? client.link(key) + ' · 생성됨 · 백로그 확인 필요' : 'Jira 생성 여부 확인 필요',
    hasJiraError: true,
  };
}

async function attachJira(issues, env = process.env, request = fetch, report = {}) {
  if (!issues.length) return;
  let client;
  let bugs;
  try {
    client = createClient(env, request);
    bugs = [];
    const ids = [...new Set(issues.map(issue => issue.id))];
    for (let index = 0; index < ids.length; index += 50) {
      bugs.push(...await findBugs(ids.slice(index, index + 50), client));
    }
  } catch (error) {
    console.error(/^Jira HTTP \d+$/.test(error.message) ? error.message : 'Jira 설정 또는 검색 결과 확인 필요');
    for (const issue of issues) issue.jira = 'Jira 조회 실패';
    return;
  }
  const registrations = new Map();
  for (const issue of issues) {
    const matches = bugs.filter(bug => bug.fields.labels.includes('sentry-' + issue.id));
    if (!matches.length) {
      if (!registrations.has(issue.id)) registrations.set(issue.id, await registerBug(client, issue, report));
      Object.assign(issue, registrations.get(issue.id));
      continue;
    }
    const bug = matches.find(item => item.fields.status.statusCategory.key !== 'done') ?? matches.at(-1);
    const extra = matches.length > 1 ? ' 외 ' + (matches.length - 1) + '건' : '';
    let status = 'Jira 연결됨';
    if (bug.fields.status.statusCategory.key === 'done') {
      const resolved = Date.parse(bug.fields.resolutiondate);
      status = '재발 여부 확인 필요';
      if (Number.isFinite(resolved)) {
        try {
          status = await issue.hasEventsAfter(resolved) ? '재발 확인 필요' : '해결 완료';
        } catch {
          status = '재발 조회 실패';
        }
      }
    }
    issue.jira = client.link(bug.key) + extra + ' · ' + status;
  }
}

export { attachJira };
