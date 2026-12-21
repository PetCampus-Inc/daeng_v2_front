import { expect, test } from 'vitest';

import { buildUrlSyncState, transition } from '../lib/searchMachine';
import { getSearchCriteria, searchQueries } from './searchQueries';

const CENTER = { lat: 37.517, lng: 127.047 };
const CONTEXT = { refPointFromBase: null };
const REGION = buildUrlSyncState(
  {
    query: '강남구',
    scope: 'global',
    center: CENTER,
    searchCenter: CENTER,
    zoom: 14,
    searchedLevel: null,
    refPoint: null,
    bounds: null,
    searchLock: null,
    filters: null,
  },
  null
);

test('지역 자동완성 선택 후 위치 갱신과 필터 적용에도 검색어와 지도 위치를 유지한다', () => {
  const selected = transition(
    { ...REGION, query: '', zoom: 9 },
    { type: 'URL_SYNC', payload: REGION, isRegionSearch: true },
    CONTEXT
  );
  const located = transition(
    selected,
    {
      type: 'BASEPOINT_SYNC',
      payload: { basePoint: { lat: 37.6, lng: 127.1 }, reason: 'passive' },
    },
    CONTEXT
  );
  const filtered = transition(located, { type: 'FILTERS_CHANGED', filters: ['OPEN_NOW'] }, CONTEXT);
  expect(filtered).toMatchObject({
    query: '강남구',
    center: CENTER,
    searchCenter: CENTER,
    zoom: 14,
    filters: ['OPEN_NOW'],
  });
  expect(getSearchCriteria(filtered, '11680')).toMatchObject({ query: '강남구', region: '11680' });
  expect(getSearchCriteria(filtered, '11680')).not.toHaveProperty('bounds');
});

test('지역별로 집계 캐시를 구분하고 검색어 삭제 시 지역 조건을 해제한다', () => {
  const key = (region: string) => searchQueries.keys.aggregation({ state: REGION, region });
  expect(key('11680')).not.toEqual(key('00000'));
  expect(getSearchCriteria(REGION, '00000').region).toBe('00000');
  const cleared = transition(REGION, { type: 'CLEAR_QUERY' }, CONTEXT);
  expect(getSearchCriteria(cleared, '11680').region).toBeUndefined();
});
