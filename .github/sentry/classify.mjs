const TAG_KEYS = ['feature', 'stage', 'user_outcome', 'workaround', 'environment'];

function tagValue(tags, key) {
  const found = tags?.find((tag) => tag.key === key);
  return found?.value ?? null;
}

function matchesValue(expected, actual) {
  if (Array.isArray(expected)) return expected.includes(actual);
  return expected === actual;
}

function isWide(scope) {
  return scope.userCount >= scope.wideUserCount;
}

function isRepeated(scope) {
  return scope.userCount >= scope.repeatedUserCount;
}

function matchesClause(clause, issue) {
  if (clause.data_harm === 'confirmed' && !issue.dataHarmConfirmed) return false;
  if (clause.environment && !matchesValue(clause.environment, issue.environment)) return false;
  if (clause.user_outcome && !matchesValue(clause.user_outcome, issue.userOutcome)) return false;
  if (clause.feature === 'core' && !issue.coreFeature) return false;
  if (clause.feature && clause.feature !== 'core' && !matchesValue(clause.feature, issue.feature)) return false;
  if (clause.workaround && !matchesValue(clause.workaround, issue.workaround)) return false;
  if (clause.scope === 'wide' && !isWide(issue.scope)) return false;
  if (clause.scope === 'repeated' && !isRepeated(issue.scope)) return false;
  if (clause.scope === 'concentrated' && !issue.scope.concentrated) return false;
  if (clause.scope === 'unknown' && !issue.scope.unknown) return false;
  if (clause.any && !clause.any.some((item) => matchesClause(item, issue))) return false;
  return true;
}

function classifyIssue(config, issue) {
  const rule = config.rules.find((candidate) => matchesClause(candidate.when ?? {}, issue));
  if (!rule) return null;
  return {
    id: rule.id,
    priority: rule.priority,
    sentryPriority: config.sentry_priority[rule.priority],
  };
}

function isDataHarmConfirmed(config, issue) {
  return config.confirmed_data_harm.some((entry) => {
    if (entry.id && String(entry.id) === String(issue.id)) return true;
    if (entry.feature && entry.feature !== issue.feature) return false;
    if (entry.stage && entry.stage !== issue.stage) return false;
    return Boolean(entry.feature || entry.id);
  });
}

function resolveWorkaround(config, issue, eventWorkaround) {
  const override = config.workaround_overrides.find((entry) => {
    if (entry.id && String(entry.id) === String(issue.id)) return true;
    return entry.feature === issue.feature && (!entry.stage || entry.stage === issue.stage);
  });
  return override?.workaround ?? eventWorkaround ?? 'unknown';
}

function scopeFromStats(config, userCount, tagShares) {
  const count = Number(userCount) || 0;
  const concentrated = tagShares.some((share) => share >= config.thresholds.concentration_ratio && count >= 2);
  return {
    userCount: count,
    wideUserCount: config.thresholds.wide_user_count,
    repeatedUserCount: config.thresholds.repeated_user_count,
    concentrated,
    unknown: count < 2 && !concentrated,
  };
}

export {
  TAG_KEYS,
  tagValue,
  classifyIssue,
  isDataHarmConfirmed,
  resolveWorkaround,
  scopeFromStats,
};
