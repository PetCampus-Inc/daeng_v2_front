import assert from 'node:assert/strict';
import test from 'node:test';

import { attachJira } from './jira.mjs';

const ENV = {
  JIRA_PROJECT_KEY: 'KD3', JIRA_BASE_URL: 'https://example.atlassian.net',
  JIRA_EMAIL: 'test@example.com', JIRA_API_TOKEN: 'test',
};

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
