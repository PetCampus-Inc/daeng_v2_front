'use client';

import { ActionButton } from '@knockdog/ui';

import { useAppVersion } from '@shared/lib/device';
import { useSyncRequiredTermsOverlay } from '@features/required-terms-consent/lib/useSyncRequiredTermsOverlay';

import { useForcedUpdate } from '../model/useForcedUpdate';

/** 업데이트 창이 떠 있는 동안에만 마운트된다. 하단 탭바를 숨기고(약관 시트와 같은 경로), 닫히면 되살린다. */
function ForcedUpdateDialog() {
  const { openStore } = useAppVersion();
  useSyncRequiredTermsOverlay(true);

  return (
    <div className='z-modal fixed inset-0 flex items-center justify-center bg-[rgba(15,20,26,0.7)] p-6'>
      <div
        role='alertdialog'
        aria-modal='true'
        aria-labelledby='forced-update-title'
        aria-describedby='forced-update-description'
        className='bg-bg-0 flex w-full max-w-80 flex-col gap-5 rounded-3xl p-6'
      >
        <div className='flex flex-col gap-2 text-center'>
          <h2 id='forced-update-title' className='text-lg font-bold'>
            업데이트가 필요해요
          </h2>
          <p id='forced-update-description' className='text-sm text-neutral-600'>
            더 안정적으로 이용할 수 있도록 최신 버전으로 업데이트해 주세요.
          </p>
        </div>
        <ActionButton onClick={openStore}>업데이트하기</ActionButton>
      </div>
    </div>
  );
}

/** 최소 버전 미만 앱을 막는 전체 화면 덮개. 닫는 방법이 없고, 앱(네이티브 웹뷰)에서만 동작한다. */
function ForcedUpdateGate() {
  const { isRequired } = useForcedUpdate();
  // 필요하지 않을 때는 탭바 요청을 보내지 않는다(스택 화면의 웹뷰에서도 이 게이트가 마운트된다).
  return isRequired ? <ForcedUpdateDialog /> : null;
}

export { ForcedUpdateGate };
