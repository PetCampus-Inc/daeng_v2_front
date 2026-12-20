import { z } from 'zod';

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

async function findBugs(ids, env, request) {
  const { JIRA_BASE_URL: base, JIRA_EMAIL: email, JIRA_API_TOKEN: token, JIRA_PROJECT_KEY: project } = env;
  if (!email || !token || !/^[A-Z][A-Z0-9_]*$/.test(project || '')) throw new Error('Jira 설정 확인 필요');
  const url = new URL('/rest/api/3/search/jql', base);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.atlassian.net')) throw new Error('Jira 주소 확인 필요');
  const labels = ids.map(id => '"sentry-' + id + '"').join(',');
  const jql = 'project = ' + project + ' AND issuetype = Bug AND labels IN (' + labels + ') ORDER BY created ASC';
  const response = await request(url, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(email + ':' + token).toString('base64'),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ jql, fields: ['resolutiondate', 'status', 'labels'], maxResults: 100 }),
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error('Jira HTTP ' + response.status);
  const result = RESULT.parse(await response.json());
  if (result.nextPageToken || result.isLast === false) throw new Error('Jira 검색 결과 초과');
  return result.issues.map(bug => ({ ...bug, link: '[' + bug.key + '](' + url.origin + '/browse/' + bug.key + ')' }));
}

async function attachJira(issues, env = process.env, request = fetch) {
  if (!issues.length) return;
  let bugs;
  try {
    bugs = await findBugs(issues.map(issue => issue.id), env, request);
  } catch (error) {
    console.error(/^Jira HTTP \d+$/.test(error.message) ? error.message : 'Jira 설정 또는 검색 결과 확인 필요');
    for (const issue of issues) issue.jira = 'Jira 조회 실패';
    return;
  }
  for (const issue of issues) {
    const matches = bugs.filter(bug => bug.fields.labels.includes('sentry-' + issue.id));
    if (!matches.length) {
      issue.jira = '티켓 검토 필요';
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
    issue.jira = bug.link + extra + ' · ' + status;
  }
}

export { attachJira };
