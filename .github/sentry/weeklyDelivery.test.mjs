import assert from 'node:assert/strict';
import test from 'node:test';

import { checkDelivery, sendMessages } from './weeklyDelivery.mjs';

const ENV = { GITHUB_API_URL: 'https://api.github.com', GITHUB_REPOSITORY: 'example/front', GH_TOKEN: 'test' };
const MONDAY = Date.parse('2026-12-28T09:07:00+09:00');
const MARKER = 'weekly-discord-2026-12-21';

test('수동과 예약 발송은 같은 KST 주차를 공유하고 다음 월요일에 새 주차가 열린다', async () => {
  const request = async url => Response.json({
    artifacts: url.searchParams.get('name') === MARKER ? [{ name: MARKER, expired: false }] : [],
  });
  assert.equal((await checkDelivery(ENV, MONDAY, request)).isPending, false);
  const next = Date.parse('2027-01-04T00:00:00+09:00');
  assert.equal((await checkDelivery(ENV, next - 1, request)).isPending, false);
  assert.equal((await checkDelivery(ENV, next, request)).isPending, true);
});

test('기록이 없을 때만 발송하며 조회 실패를 미발송으로 간주하지 않는다', async () => {
  const result = await checkDelivery(ENV, MONDAY, async () => Response.json({ artifacts: [] }));
  assert.equal(result.isPending, true);
  assert.equal(result.marker, MARKER);
  await assert.rejects(checkDelivery(ENV, MONDAY, async () => new Response(null, { status: 403 })), /403/);
  await assert.rejects(checkDelivery(ENV, MONDAY, async () => Response.json({})));
});

test('첫 요청 거절은 재시도 가능하고 일부 발송이나 응답 유실은 기록을 유지한다', async () => {
  const records = [];
  const run = request => sendMessages('mock', ['one', 'two'], status => records.push(status), request);
  await assert.rejects(run(async () => new Response(null, { status: 404 })), /404/);
  assert.equal(records.at(-1), null);
  await assert.rejects(run(async () => { throw new Error('timeout'); }), /timeout/);
  assert.equal(records.at(-1), 'attempt 1/2');
  let count = 0;
  await assert.rejects(run(async () => new Response(null, { status: ++count === 1 ? 200 : 429 })), /429/);
  assert.deepEqual(records.slice(-2), ['sent 1/2', 'attempt 2/2']);
  await run(async () => new Response(null, { status: 200 }));
  assert.equal(records.at(-1), 'sent 2/2');
});
