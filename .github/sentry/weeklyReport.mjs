import { appendFileSync, readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

import { parse } from 'yaml';

import { attachJira } from './jira.mjs';
import { sendMessages } from './weeklyDelivery.mjs';
import { formatReport, getProject, getWeeks } from './weeklySummary.mjs';

const MODE = process.argv[2] ?? 'sample';
const CONFIG = parse(readFileSync(new URL('./priority-rules.yml', import.meta.url), 'utf8'));
const SAMPLE = [
  { count: 42, previous: 60, users: 12, issues: [{ title: '로그인 초기화 실패', count: 24, users: 8, context: '로그인 · Android WebView 90' }] },
  { count: 8, previous: 0, users: 5, issues: [{ title: '소셜 로그인 실패', count: 8, users: 5, isNew: true }] },
];

async function main() {
  if (!['sample', 'preview', 'send'].includes(MODE)) throw new Error('지원하지 않는 실행 모드');
  const token = process.env.SENTRY_MONITOR_AUTH_TOKEN;
  const webhook = process.env.DISCORD_WEEKLY_MONITOR_WEBHOOK_URL;
  const isSample = MODE === 'sample';
  if (!isSample && !token) throw new Error('SENTRY_MONITOR_AUTH_TOKEN 등록 필요');
  if (MODE === 'send' && !webhook) throw new Error('DISCORD_WEEKLY_MONITOR_WEBHOOK_URL 등록 필요');

  const weeks = getWeeks(process.env.REPORT_NOW ? Number(process.env.REPORT_NOW) : Date.now());
  const projects = await Promise.all(CONFIG.projects.map(async (slug, index) => {
    const name = slug === 'knockdog-web' ? '웹' : '앱';
    try {
      const summary = isSample ? SAMPLE[index] : await getProject(CONFIG, slug, weeks, token);
      return { name, ...summary };
    } catch (error) {
      console.error(slug, /^Sentry HTTP \d+$/.test(error.message) ? error.message : '응답 조회 또는 검증 실패');
      return { name, failed: true };
    }
  }));
  const issues = projects.flatMap(project => project.issues ?? []);
  if (!isSample) {
    await attachJira(issues, process.env, fetch, {
      canCreate: MODE === 'send',
      week: weeks.label,
      organization: CONFIG.organization,
    });
  }
  if (issues.some(issue => issue.hasJiraError)) process.exitCode = 1;
  if (issues.some(issue => issue.jira?.includes('조회 실패'))) process.exitCode = 1;
  const content = formatReport(weeks.label, projects, CONFIG.organization, isSample);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, content + '\n');
  else console.log(content);

  if (MODE === 'send') {
    const url = new URL(webhook);
    url.searchParams.set('wait', 'true');
    const messages = [''];
    for (const line of content.split('\n')) {
      const combined = messages.at(-1) + '\n' + line;
      if (combined.length > 2000) messages.push(line);
      else messages[messages.length - 1] = combined.trimStart();
    }
    await sendMessages(url, messages, status => {
      if (!process.env.GITHUB_ACTIONS) return;
      const file = join(process.env.RUNNER_TEMP, 'weekly-discord-delivery.txt');
      if (status === null) unlinkSync(file);
      else appendFileSync(file, weeks.label + ' ' + status + '\n');
    });
  }
  if (projects.some(project => project.failed || project.hasWarning)) process.exitCode = 1;
}

main().catch(error => {
  console.error(/^(SENTRY_MONITOR_AUTH_TOKEN|DISCORD_WEEKLY_MONITOR_WEBHOOK_URL) 등록 필요$|^Discord HTTP \d+$/.test(error.message)
    ? error.message : '리포트 생성 또는 전송 실패');
  process.exitCode = 1;
});
