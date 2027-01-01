import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { z } from 'zod';

import { getWeeks } from './weeklySummary.mjs';

const ARTIFACTS = z.object({
  artifacts: z.array(z.object({ name: z.string(), expired: z.boolean() })),
});

async function checkDelivery(env, now, request = fetch) {
  const { label } = getWeeks(now);
  const marker = 'weekly-discord-' + label.slice(0, 10);
  const url = new URL('/repos/' + env.GITHUB_REPOSITORY + '/actions/artifacts', env.GITHUB_API_URL);
  url.searchParams.set('name', marker);
  const response = await request(url, {
    headers: { Authorization: 'Bearer ' + env.GH_TOKEN },
    signal: AbortSignal.timeout(20000),
    redirect: 'error',
  });
  if (!response.ok) throw new Error('발송 기록 조회 실패 HTTP ' + response.status);
  const { artifacts } = ARTIFACTS.parse(await response.json());
  const isPending = !artifacts.some(item => item.name === marker && !item.expired);
  return { marker, isPending, label };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const now = Date.now();
  const { marker, isPending, label } = await checkDelivery(process.env, now);
  appendFileSync(process.env.GITHUB_OUTPUT, `now=${now}\nmarker=${marker}\npending=${isPending}\n`);
  if (!isPending) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, label + ' 발송 기록이 있어 Jira 생성과 Discord 전송을 건너뜁니다.\n');
  }
}

async function sendMessages(url, messages, record, request = fetch) {
  for (const [index, content] of messages.entries()) {
    // 응답을 잃거나 일부만 전송된 경우에도 다음 실행이 전부 다시 보내지 않도록 한다.
    record(`attempt ${index + 1}/${messages.length}`);
    const response = await request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(20000),
      redirect: 'error',
    });
    if (!response.ok) {
      if (index === 0 && response.status >= 400 && response.status < 500) record(null);
      throw new Error('Discord HTTP ' + response.status);
    }
    record(`sent ${index + 1}/${messages.length}`);
  }
}

export { checkDelivery, sendMessages };
