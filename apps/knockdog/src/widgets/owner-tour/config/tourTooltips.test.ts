import { describe, expect, it } from 'vitest';

import { getTooltipSteps } from './tourTooltips';
import { createDemoDb } from './demoSeed';
import type { DemoDb } from '../model/demoTypes';

/** 마친 과제만 'shown'으로 바꾼 체험 데이터 */
const createDb = (...doneTasks: (keyof DemoDb['tasks'])[]) => {
  const db = createDemoDb('user');
  doneTasks.forEach((task) => {
    db.tasks[task] = 'shown';
  });

  return db;
};

const getHomeKeys = (db: DemoDb) => getTooltipSteps('/owner', db).map((step) => step.key);

describe('원장 홈 말풍선 순서', () => {
  it('알림장 카드 → 구성원 탭 → 소식 관리 순서로, 아직 안 마친 것 하나만 가리킨다', () => {
    expect(getHomeKeys(createDb())).toEqual(['home-notice']);
    expect(getHomeKeys(createDb('notice'))).toEqual(['home-members']);
    expect(getHomeKeys(createDb('notice', 'approval', 'charge'))).toEqual(['home-news']);
  });

  it('모두 마치면 말풍선이 없다', () => {
    expect(getHomeKeys(createDb('notice', 'approval', 'charge', 'news'))).toEqual([]);
  });
});
