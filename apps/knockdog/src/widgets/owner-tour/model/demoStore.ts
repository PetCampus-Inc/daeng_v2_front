/**
 * 체험 데이터 저장소. localStorage에 두어 모든 WebView가 같은 값을 읽는다.
 */
import type { DemoDb, DemoTask } from './demoTypes';
import { addAttendanceProfile } from '../config/demoSeed';
import { safeLocalStorage } from '@shared/lib/storage';

const DEMO_DB_KEY = 'knockdog-owner-tour-db';
const DEMO_EXIT_ACTION_KEY = 'knockdog-owner-tour-exit';
const DEMO_BLOCKED_ARRIVAL_KEY = 'knockdog-owner-tour-blocked';
const DEMO_CHANGE_EVENT = 'knockdog:owner-tour-change';

/** 저장된 원문. `useSyncExternalStore`의 스냅샷으로 쓴다. */
const readDemoDbSnapshot = () => safeLocalStorage.get(DEMO_DB_KEY) ?? null;

/** 저장된 체험 데이터. 없거나 깨졌으면 null */
function parseDemoDb(snapshot: string | null): DemoDb | null {
  if (!snapshot) return null;

  try {
    const db = JSON.parse(snapshot) as DemoDb;
    return { ...db, pets: db.pets.map(addAttendanceProfile) };
  } catch {
    return null;
  }
}

const readDemoDb = () => parseDemoDb(readDemoDbSnapshot());
/** 체험 중이고 연결 신청을 아직 승인하지 않았는지 */
const isDemoApprovalPending = () => readDemoDb()?.tasks.approval === 'todo';

const notifyDemoChange = () => window.dispatchEvent(new Event(DEMO_CHANGE_EVENT));

/** 체험 데이터를 저장하고 구독자에게 알린다. */
function writeDemoDb(db: DemoDb) {
  safeLocalStorage.set(DEMO_DB_KEY, JSON.stringify(db));
  notifyDemoChange();
}

/** 저장된 체험 데이터를 고쳐 다시 저장한다. */
function updateDemoDb(update: (db: DemoDb) => void) {
  const db = readDemoDb();
  if (!db) return;

  update(db);
  writeDemoDb(db);
}

/** 데이터만 지운다. 체험 표시까지 끈 뒤 `notifyDemoChange`를 불러야 구독자가 중간 상태를 보지 않는다. */
const removeDemoDb = () => safeLocalStorage.remove(DEMO_DB_KEY);

/** 이 화면(`CustomEvent`)과 다른 WebView(`storage`)의 변경을 모두 구독한다. */
function subscribeDemoDb(listener: () => void) {
  window.addEventListener(DEMO_CHANGE_EVENT, listener);
  window.addEventListener('storage', listener);
  window.addEventListener('knockdog:native-tab-focus', listener);

  return () => {
    window.removeEventListener(DEMO_CHANGE_EVENT, listener);
    window.removeEventListener('storage', listener);
    window.removeEventListener('knockdog:native-tab-focus', listener);
  };
}

/** 처음 마친 기능만 완료로 센다. */
function completeDemoTask(db: DemoDb, task: DemoTask) {
  if (db.tasks[task] === 'todo') db.tasks[task] = 'done';
}

const countDoneTasks = (db: DemoDb) => Object.values(db.tasks).filter((state) => state !== 'todo').length;

/** 체험을 끝낸 뒤 보호자 마이 화면에서 이어서 할 일 */
type TourExitAction = 'abort-sheet' | 'create-profile';

/** 끝낸 뒤 할 일을 남긴다. 탭마다 WebView가 달라 저장소로 건넨다. */
function setTourExitAction(action: TourExitAction) {
  safeLocalStorage.set(DEMO_EXIT_ACTION_KEY, action);
}

/** 남은 일을 한 번만 꺼낸다. */
function takeTourExitAction() {
  const action = safeLocalStorage.get(DEMO_EXIT_ACTION_KEY) as TourExitAction | null;
  if (action) safeLocalStorage.remove(DEMO_EXIT_ACTION_KEY);

  return action;
}

/** 범위 밖 화면에서 돌려보낸 것을 남긴다. 안내는 도착한 화면이 띄워야 보인다. */
function markBlockedArrival() {
  safeLocalStorage.set(DEMO_BLOCKED_ARRIVAL_KEY, '1');
}

/** 돌려보내진 뒤 도착한 것인지 한 번만 알려 준다. */
function takeBlockedArrival() {
  const isArrival = safeLocalStorage.get(DEMO_BLOCKED_ARRIVAL_KEY) === '1';
  if (isArrival) safeLocalStorage.remove(DEMO_BLOCKED_ARRIVAL_KEY);

  return isArrival;
}

export {
  isDemoApprovalPending,
  completeDemoTask,
  countDoneTasks,
  markBlockedArrival,
  notifyDemoChange,
  parseDemoDb,
  readDemoDb,
  readDemoDbSnapshot,
  removeDemoDb,
  setTourExitAction,
  subscribeDemoDb,
  takeBlockedArrival,
  takeTourExitAction,
  updateDemoDb,
  writeDemoDb,
};
