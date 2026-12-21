import type { DemoTask } from '../model/demoTypes';

/** 완료 안내마다, 여기에 오면 다음 단계에 들어선 것으로 보는 화면. 마지막 기능(`news`)은 다음 단계가 없다. */
const NEXT_STEP_SCREENS: Partial<Record<DemoTask, RegExp>> = {
  notice: /^\/owner(\/members)?$/,
  approval: /^\/owner\/members\/\d+(\/ticket-charge)?$/,
  charge: /^\/owner(\/news)?$/,
};

/** 그 완료 안내의 다음 단계 화면에 왔는지 */
const hasReachedNextStep = (task: DemoTask, pathname: string) => NEXT_STEP_SCREENS[task]?.test(pathname) ?? false;

export { hasReachedNextStep };
