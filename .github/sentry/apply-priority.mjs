import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parse } from 'yaml';

import {
  classifyIssue,
  isDataHarmConfirmed,
  resolveWorkaround,
  scopeFromStats,
  tagValue,
} from './classify.mjs';

const CONCENTRATION_TAGS = ['os.name', 'device', 'release', 'browser'];

function requireToken() {
  const token = process.env.SENTRY_AUTH_TOKEN;
  if (!token) throw new Error('SENTRY_AUTH_TOKEN secret is missing');
  return token;
}

async function sentry(token, base, path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Sentry ${options.method ?? 'GET'} ${path} failed (${response.status}): ${body.slice(0, 300)}`);
  }
  if (response.status === 204) return { json: null, link: response.headers.get('link') };
  return { json: await response.json(), link: response.headers.get('link') };
}

function nextPage(link) {
  const match = link?.match(/<([^>]+)>;\s*rel="next"/);
  return match?.[1] ?? null;
}

async function listIssues(token, config, project) {
  const issues = [];
  let url = `${config.api_base}/api/0/projects/${config.organization}/${project}/issues/?query=is:unresolved&limit=100`;
  for (let page = 0; page < 5 && url; page += 1) {
    const response = await sentry(token, '', url);
    issues.push(...response.json);
    const next = nextPage(response.link);
    url = next;
  }
  return issues;
}

async function latestTags(token, config, issueId) {
  const { json } = await sentry(token, config.api_base, `/api/0/issues/${issueId}/events/latest/`);
  return json?.tags ?? [];
}

async function topShare(token, config, issueId, key) {
  const response = await fetch(
    `${config.api_base}/api/0/issues/${issueId}/tags/${encodeURIComponent(key)}/values/`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (response.status === 404) return 0;
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Sentry GET tag ${key} failed (${response.status}): ${body.slice(0, 300)}`);
  }
  const json = await response.json();
  const values = Array.isArray(json) ? json : [];
  const total = values.reduce((sum, item) => sum + Number(item.count ?? 0), 0);
  if (!total) return 0;
  const top = Math.max(...values.map((item) => Number(item.count ?? 0)));
  return top / total;
}

function toIssue(config, raw, tags, shares) {
  const feature = tagValue(tags, 'feature');
  const stage = tagValue(tags, 'stage');
  const draft = { id: raw.id, feature, stage };
  return {
    ...draft,
    environment: tagValue(tags, 'environment'),
    userOutcome: tagValue(tags, 'user_outcome') ?? 'unknown',
    workaround: resolveWorkaround(config, draft, tagValue(tags, 'workaround')),
    coreFeature: config.core_features.includes(feature),
    dataHarmConfirmed: isDataHarmConfirmed(config, { ...draft, feature, stage }),
    scope: scopeFromStats(config, raw.userCount, shares),
  };
}

async function applyProject(token, config, project) {
  const issues = await listIssues(token, config, project);
  let updated = 0;
  for (const raw of issues) {
    const tags = await latestTags(token, config, raw.id);
    if (!tagValue(tags, 'feature') && !tagValue(tags, 'user_outcome')) continue;
    const shares = [];
    for (const key of CONCENTRATION_TAGS) {
      shares.push(await topShare(token, config, raw.id, key));
    }
    const classified = classifyIssue(config, toIssue(config, raw, tags, shares));
    if (!classified?.sentryPriority || raw.priority === classified.sentryPriority) continue;

    await sentry(token, config.api_base, `/api/0/issues/${raw.id}/`, {
      method: 'PUT',
      body: JSON.stringify({ priority: classified.sentryPriority }),
    });
    await sentry(token, config.api_base, `/api/0/issues/${raw.id}/notes/`, {
      method: 'POST',
      body: JSON.stringify({
        text: `[${classified.priority}] ${classified.id}. Priority API는 제목을 바꾸지 않는다.`,
      }),
    });
    updated += 1;
    console.log(`${project} ${raw.shortId ?? raw.id} -> ${classified.priority} (${classified.id})`);
  }
  return updated;
}

async function main() {
  const token = requireToken();
  const configPath = join(dirname(fileURLToPath(import.meta.url)), 'priority-rules.yml');
  const config = parse(readFileSync(configPath, 'utf8'));
  let updated = 0;
  for (const project of config.projects) {
    updated += await applyProject(token, config, project);
  }
  console.log(`updated ${updated}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
