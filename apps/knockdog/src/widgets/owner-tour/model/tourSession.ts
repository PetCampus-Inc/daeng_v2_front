/**
 * 체험의 시작과 끝. 끝낼 때는 데이터를 버린다.
 */
import { createDemoDb } from '../config/demoSeed';
import { notifyDemoChange, removeDemoDb, writeDemoDb } from './demoStore';
import { setDemoMode } from '@shared/lib/demo-mode';
import { toast } from '@shared/ui/toast';

function startTour(userId: string) {
  setDemoMode(true);
  writeDemoDb(createDemoDb(userId));
}

function endTour() {
  toast.clear();
  // 데이터를 먼저 지운다. 표시만 먼저 끄면 다른 WebView가 '앱을 껐다 켠 상태'로 오해한다.
  removeDemoDb();
  setDemoMode(false);
  notifyDemoChange();
}

export { endTour, startTour };
