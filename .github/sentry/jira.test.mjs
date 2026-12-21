import assert from 'node:assert/strict';
import test from 'node:test';

import { attachJira } from './jira.mjs';
import { formatReport } from './weeklySummary.mjs';

const ENV = {
  JIRA_PROJECT_KEY: 'KD3', JIRA_BASE_URL: 'https://example.atlassian.net',
  JIRA_EMAIL: 'test@example.com', JIRA_API_TOKEN: 'test',
};

const REPORT = { canCreate: true, organization: 'petcampus', week: '2026-12-14 – 2026-12-20 KST' };
const ISSUE = { id: '123', project: 'knockdog-web', title: 'Login', count: 100, users: 1, isP0: true };

test('영향 사용자 1명인 P0를 한 번 생성하고 백로그 확인 후 리포트에 링크를 표시한다', async () => {
  const issues = [{ ...ISSUE }, { ...ISSUE }];
  const calls = [];
  let fields;
  await attachJira(issues, ENV, async (url, options) => {
    calls.push(url.pathname);
    if (url.pathname.endsWith('/jql')) return Response.json({ issues: [] });
    if (url.pathname.endsWith('/issue')) {
      fields = JSON.parse(options.body).fields;
      return Response.json({ key: 'KD3-42' });
    }
    assert.equal(options.method, 'GET');
    assert.equal(url.searchParams.get('jql'), 'key = KD3-42');
    return Response.json({ issues: [{ key: 'KD3-42' }] });
  }, REPORT);
  assert.deepEqual(calls, ['/rest/api/3/search/jql', '/rest/api/3/issue', '/rest/agile/1.0/board/103/backlog']);
  assert.deepEqual(Object.keys(fields).sort(), ['description', 'issuetype', 'labels', 'project', 'summary']);
  assert.equal(fields.project.key, 'KD3');
  assert.equal(fields.issuetype.id, '10200');
  assert.deepEqual(fields.labels, ['sentry-123']);
  assert.ok(JSON.stringify(fields.description).includes('https://petcampus.sentry.io/issues/123/'));
  assert.equal(issues[0].jira, issues[1].jira);
  const content = formatReport(REPORT.week, [{ name: '웹', count: 100, previous: 0, issues }], REPORT.organization, false);
  assert.match(content, /browse\/KD3-42\) · 백로그 신규 등록/);
});

test('범위 미달, 우선순위 미확인, 기존 버그, 조회 실패, 미리보기에서는 생성하지 않는다', async () => {
  for (const mode of ['filtered', 'existing', 'error', 'preview']) {
    const calls = [];
    const issues = mode === 'filtered'
      ? [
          { ...ISSUE, isTopThree: true, isP0: false, users: 1, count: 999 },
          { ...ISSUE, id: '2', isTopThree: true, isP0: undefined, users: undefined },
          { ...ISSUE, id: '3', isTopThree: false, isP0: false, users: 2 },
        ]
      : [{ ...ISSUE }];
    await attachJira(issues, ENV, async url => {
      calls.push(url.pathname);
      if (mode === 'error') return new Response(null, { status: 403 });
      return Response.json({ issues: mode === 'existing' ? [getBug('new')] : [] });
    }, { ...REPORT, canCreate: mode !== 'preview' });
    assert.deepEqual(calls, ['/rest/api/3/search/jql']);
    if (mode === 'preview') assert.equal(issues[0].jira, '백로그 등록 예정');
    if (mode === 'existing') assert.match(issues[0].jira, /KD3-12/);
    if (mode === 'filtered') assert.ok(issues.every(issue => issue.jira === '티켓 검토 필요'));
  }
});

test('순위 밖 사용자 미확인 P0와 상위 3개 중 사용자 2명인 일반 오류를 생성한다', async () => {
  const issues = [
    { ...ISSUE, isTopThree: false, users: undefined },
    { ...ISSUE, id: '456', isTopThree: true, isP0: false, users: 2 },
  ];
  const titles = [];
  await attachJira(issues, ENV, async (url, options) => {
    if (url.pathname.endsWith('/jql')) return Response.json({ issues: [] });
    if (url.pathname.endsWith('/issue')) {
      titles.push(JSON.parse(options.body).fields.summary);
      return Response.json({ key: 'KD3-' + titles.length });
    }
    return Response.json({ issues: [{ key: 'KD3-' + titles.length }] });
  }, REPORT);
  assert.deepEqual(titles, ['[P0][knockdog-web] Login', '[knockdog-web] Login']);
  assert.ok(issues.every(issue => issue.jira.includes('백로그 신규 등록')));
});

test('생성 실패 후 다음 이슈를 처리하고 백로그 확인 실패 시 생성된 키를 유지한다', async () => {
  const issues = [{ ...ISSUE }, { ...ISSUE, id: '456' }];
  let creates = 0;
  await attachJira(issues, ENV, async url => {
    if (url.pathname.endsWith('/jql')) return Response.json({ issues: [] });
    if (url.pathname.endsWith('/issue') && ++creates === 2) return Response.json({ key: 'KD3-45' });
    return new Response(null, { status: 403 });
  }, REPORT);
  assert.equal(creates, 2);
  assert.ok(issues.every(issue => issue.hasJiraError));
  assert.match(issues[1].jira, /KD3-45.*백로그 확인 필요/);
});

function getBug(status, date = null) {
  return {
    key: 'KD3-12',
    fields: { labels: ['sentry-123'], resolutiondate: date, status: { statusCategory: { key: status } } },
  };
}

test('같은 ID는 반복 실행해도 동일한 버그로 연결하고 다른 ID와 구분한다', async () => {
  const issues = [{ id: '123' }, { id: '12' }];
  for (let index = 0; index < 2; index++) {
    await attachJira(issues, ENV, async (url, options) => {
      assert.equal(url.pathname, '/rest/api/3/search/jql');
      assert.match(JSON.parse(options.body).jql, /project = KD3 AND issuetype = Bug AND labels IN \("sentry-123","sentry-12"\)/);
      return Response.json({ issues: [getBug('new')] });
    });
    assert.match(issues[0].jira, /example.atlassian.net\/browse\/KD3-12/);
    assert.equal(issues[1].jira, '티켓 검토 필요');
  }
});

test('해결 후 보고 기간에 이벤트가 있을 때만 재발로 표시한다', async () => {
  const date = '2026-12-15T12:00:00.000+0900';
  for (const hasEvents of [true, false]) {
    const issue = { id: '123', hasEventsAfter: async time => time === Date.parse(date) && hasEvents };
    await attachJira([issue], ENV, async () => Response.json({ issues: [getBug('done', date)] }));
    assert.ok(issue.jira.endsWith(hasEvents ? '재발 확인 필요' : '해결 완료'));
  }
});

test('권한 오류를 검색 결과 없음으로 처리하지 않는다', async () => {
  const issue = { id: '123' };
  await attachJira([issue], ENV, async () => new Response(null, { status: 403 }));
  assert.equal(issue.jira, 'Jira 조회 실패');
});
