import { ownerTourContent } from '../config/ownerTourContent';
import type { DemoTask } from '../model/demoTypes';
import { getPositionClassName, toast } from '@shared/ui/toast';

const TASK_TOAST_ID = 'owner-tour-task';
/** 덮은 토스트(2초 + 사라지는 시간)가 끝난 뒤에 다시 띄운다(ms) */
const RESTORE_DELAY = 2400;

/** 아직 버튼을 누르지 않은 완료 안내를 다시 띄우는 함수 */
let reshowTaskToast: (() => void) | null = null;
let restoreTimer: number | undefined;

/** 기능 하나를 써 봤을 때의 안내. 밀어서 닫을 수 없고, 다른 토스트에 덮이면 다시 띄운다. */
function showTaskToast(task: DemoTask, onAction: () => void) {
  const { title, description, action } = ownerTourContent.taskToasts[task];
  reshowTaskToast = () => showTaskToast(task, onAction);

  toast({
    id: TASK_TOAST_ID,
    shape: 'rounded',
    position: 'bottom',
    // 승인 완료 모달의 어두운 배경 위에도 보이고 눌려야 한다.
    viewportClassName: `${getPositionClassName('bottom')} z-[1000]`,
    className: 'pointer-events-auto bg-fill-secondary-800! py-3! pr-3! pl-[18px]!',
    duration: Infinity,
    isSwipeDisabled: true,
    onClose: restoreTaskToast,
    nativeTitle: title,
    title: (
      <span className='flex flex-col gap-1'>
        <span className='body1-bold'>{title}</span>
        <span className='caption1-regular'>{description}</span>
      </span>
    ),
    action: {
      label: action,
      onSelect: () => {
        reshowTaskToast = null;
        onAction();
      },
      className:
        "text-text-accent flex items-center gap-1 px-2 after:size-4 after:bg-[url('/images/owner-tour/toast-arrow.svg')] after:bg-center after:bg-no-repeat after:content-['']",
    },
  });
  // 새로 띄우면서 지운 이전 안내의 `onClose`가 예약한 되살리기는 취소한다.
  window.clearTimeout(restoreTimer);
}

/** 화면에는 토스트가 하나만 떠서, 다른 토스트가 덮은 완료 안내를 잠시 뒤 되살린다. */
function restoreTaskToast() {
  window.clearTimeout(restoreTimer);
  restoreTimer = window.setTimeout(() => reshowTaskToast?.(), RESTORE_DELAY);
}

/** 안내를 치우고 되살리지 않는다. */
function dismissTaskToast() {
  const isShowing = reshowTaskToast !== null;
  reshowTaskToast = null;
  window.clearTimeout(restoreTimer);
  if (isShowing) toast.dismiss(TASK_TOAST_ID);
}

export { dismissTaskToast, showTaskToast };
