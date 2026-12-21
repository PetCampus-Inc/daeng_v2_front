'use client';

import { useMemo, useSyncExternalStore } from 'react';

import { parseDemoDb, readDemoDbSnapshot, subscribeDemoDb } from './demoStore';

const getServerSnapshot = () => null;

/** 체험 데이터. 다른 WebView에서 바뀌어도 다시 그린다. 체험 중이 아니면 null */
function useDemoDb() {
  const snapshot = useSyncExternalStore(subscribeDemoDb, readDemoDbSnapshot, getServerSnapshot);

  return useMemo(() => parseDemoDb(snapshot), [snapshot]);
}

export { useDemoDb };
