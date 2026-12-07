import { overlay } from 'overlay-kit';

import { openConfirmDialog } from '@shared/lib/bridge';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';

interface OpenConfirmActionParams {
  title: string;
  description: string;
  cancelLabel: string;
  confirmLabel: string;
}

/**
 * 확인 모달을 띄우고 사용자가 확인을 눌렀는지 돌려준다.
 * 앱에서는 네이티브 확인창을, 웹이거나 네이티브가 안 되면 웹 ConfirmDialog를 쓴다.
 * 닫기·바깥 터치 등 확인이 아닌 모든 경우는 false다.
 */
const openConfirmAction = async (params: OpenConfirmActionParams): Promise<boolean> => {
  const result = await openConfirmDialog(params);

  if (result.status === 'resolved') return result.action === 'confirm';
  if (result.status === 'pending') return false;

  return new Promise<boolean>((resolve) => {
    overlay.open(({ isOpen, close }) => (
      <ConfirmDialog
        {...params}
        isOpen={isOpen}
        onClose={() => {
          close();
          resolve(false);
        }}
        onConfirm={() => {
          close();
          resolve(true);
        }}
      />
    ));
  });
};

export { openConfirmAction };
export type { OpenConfirmActionParams };
