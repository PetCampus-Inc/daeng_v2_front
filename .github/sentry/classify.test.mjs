import assert from 'node:assert/strict';
import test from 'node:test';

import { classifyIssue, isDataHarmConfirmed, resolveWorkaround, scopeFromStats } from './classify.mjs';

const config = {
  sentry_priority: { P0: 'high', P1: 'medium', P2: 'low' },
  thresholds: { wide_user_count: 10, repeated_user_count: 3, concentration_ratio: 0.8 },
  confirmed_data_harm: [{ feature: 'reservation', stage: 'submit' }],
  workaround_overrides: [{ feature: 'login', stage: 'screen_init', workaround: 'unavailable' }],
  rules: [
    { id: 'confirmed-data-harm', priority: 'P0', when: { data_harm: 'confirmed', environment: 'production' } },
    {
      id: 'core-blocked-no-workaround-wide',
      priority: 'P0',
      when: { environment: 'production', user_outcome: 'blocked', feature: 'core', workaround: 'unavailable', scope: 'wide' },
    },
    {
      id: 'core-blocked-narrow-or-unknown-scope',
      priority: 'P1',
      when: {
        user_outcome: 'blocked',
        feature: 'core',
        any: [{ scope: 'concentrated' }, { scope: 'unknown' }, { workaround: 'unknown' }],
      },
    },
    {
      id: 'repeated-despite-workaround',
      priority: 'P1',
      when: { user_outcome: ['blocked', 'recovered'], workaround: 'available', scope: 'repeated' },
    },
    { id: 'recovered-repeated', priority: 'P1', when: { user_outcome: 'recovered', scope: 'repeated' } },
    { id: 'observe', priority: 'P2', when: {} },
  ],
};

function issue(overrides) {
  return {
    id: '1',
    feature: 'login',
    stage: 'session',
    environment: 'production',
    userOutcome: 'blocked',
    workaround: 'unknown',
    coreFeature: true,
    dataHarmConfirmed: false,
    scope: scopeFromStats(config, 1, []),
    ...overrides,
  };
}

test('운영에서 확인된 데이터 피해는 한 건이어도 P0', () => {
  const result = classifyIssue(config, issue({
    feature: 'reservation',
    stage: 'submit',
    coreFeature: false,
    dataHarmConfirmed: true,
    userOutcome: 'unknown',
  }));
  assert.equal(result.priority, 'P0');
  assert.equal(result.id, 'confirmed-data-harm');
});

test('핵심 기능이 막히고 우회가 없으며 영향이 넓으면 P0', () => {
  const result = classifyIssue(config, issue({
    workaround: 'unavailable',
    scope: scopeFromStats(config, 10, []),
  }));
  assert.equal(result.priority, 'P0');
});

test('핵심 기능 차단이 특정 환경에 몰리면 P1', () => {
  const result = classifyIssue(config, issue({
    workaround: 'unavailable',
    scope: scopeFromStats(config, 4, [0.9]),
  }));
  assert.equal(result.priority, 'P1');
  assert.equal(result.id, 'core-blocked-narrow-or-unknown-scope');
});

test('우회가 있어도 여러 사용자에게 반복되면 P1', () => {
  const result = classifyIssue(config, issue({
    feature: 'blog_reviews',
    coreFeature: false,
    workaround: 'available',
    scope: scopeFromStats(config, 3, []),
  }));
  assert.equal(result.priority, 'P1');
  assert.equal(result.id, 'repeated-despite-workaround');
});

test('정상 취소와 영향이 확인되지 않은 오류는 P2', () => {
  assert.equal(classifyIssue(config, issue({ userOutcome: 'cancelled' })).priority, 'P2');
  assert.equal(classifyIssue(config, issue({
    feature: 'blog_reviews',
    coreFeature: false,
    userOutcome: 'unknown',
  })).priority, 'P2');
});

test('개발 환경의 데이터 피해 후보는 P0가 아니다', () => {
  const result = classifyIssue(config, issue({
    feature: 'reservation',
    environment: 'development',
    dataHarmConfirmed: true,
    coreFeature: false,
    userOutcome: 'unknown',
  }));
  assert.equal(result.priority, 'P2');
});

test('우회 설정이 없으면 unknown이고 확인된 항목만 덮어쓴다', () => {
  assert.equal(resolveWorkaround(config, { id: '1', feature: 'album_upload', stage: 'upload' }, null), 'unknown');
  assert.equal(resolveWorkaround(config, { id: '1', feature: 'login', stage: 'screen_init' }, 'unknown'), 'unavailable');
});

test('데이터 피해 항목에 id가 있으면 해당 이슈만 확인한다', () => {
  const idConfig = { ...config, confirmed_data_harm: [{ id: '99', feature: 'reservation', stage: 'submit' }] };
  assert.equal(isDataHarmConfirmed(idConfig, { id: '99', feature: 'login', stage: 'session' }), true);
  assert.equal(isDataHarmConfirmed(idConfig, { id: '1', feature: 'reservation', stage: 'submit' }), false);
});
