import assert from 'node:assert/strict';
import test from 'node:test';

import { formatChange, formatReport, getProject, getWeeks } from './weeklySummary.mjs';

const WEEKS = getWeeks(Date.parse('2026-12-20T15:00:00Z'));
const CONFIG = { api_base: 'https://us.sentry.io', organization: 'petcampus' };

test('월요일 KST 자정부터 직전 완료 주를 선택한다', () => {
  assert.equal(WEEKS.current.start, '2026-12-13T15:00:00.000Z');
  assert.equal(WEEKS.current.end, '2026-12-20T15:00:00.000Z');
  assert.deepEqual(getWeeks(Date.parse(WEEKS.current.end) - 1).current, WEEKS.previous);
});

test('증감률과 0건 비교', () => {
  assert.equal(formatChange(0, 0), '변동 없음');
  assert.equal(formatChange(8, 0), '0 → 8건');
  assert.equal(formatChange(42, 60), '30% 감소');
  assert.equal(formatChange(18, 12), '50% 증가');
});

test('빈 집계와 실패한 프로젝트를 구분한다', async () => {
  const result = await getProject(CONFIG, 'web', WEEKS, '', async url =>
    Response.json(url.pathname.includes('projects') ? { id: '1' } : { data: [] }));
  assert.equal(result.count, 0);
  await assert.rejects(getProject(CONFIG, 'app', WEEKS, '', async () => new Response(null, { status: 403 })), /403/);
  const report = formatReport(WEEKS.label, [{ name: '웹', ...result }, { name: '앱', failed: true }], 'petcampus', false);
  assert.match(report, /웹 \*\*0건/);
  assert.match(report, /앱 · 조회 실패/);
});

test('운영 기간 집계와 상위 이슈의 최초 발생일, 대표 환경을 표시한다', async () => {
  const rows = [{ id: '123' }, { data: [{ 'count()': 8 }] }, { data: [] },
    { data: [{ 'issue.id': 7, 'count()': 8 }] },
    { title: 'Login', firstSeen: WEEKS.current.start },
    { data: [{ transaction: 'login', browser: 'WebView' }] }];
  const result = await getProject(CONFIG, 'web', WEEKS, '', async url => {
    if (url.pathname.endsWith('/events/')) assert.equal(url.searchParams.get('environment'), 'production');
    return Response.json(rows.shift());
  });
  assert.equal(result.hasWarning, false);
  assert.equal(result.issues[0].isNew, true);
  assert.equal(result.issues[0].context, 'login · WebView');
  assert.equal(result.issues[0].id, '7');
});
