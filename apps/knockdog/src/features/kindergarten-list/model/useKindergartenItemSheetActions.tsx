import { useCallback } from 'react';
import { overlay } from 'overlay-kit';
import { useShare } from '@shared/lib';
import { useKindergartenSaveFlow } from '@features/memo';
import type { KindergartenMain } from '@entities/kindergarten';
import { PhoneCallSheet } from '../ui/PhoneCallSheet';
import { useDetailBookmarkToggle } from './useDetailBookmarkToggle';

const WEB_URL = process.env.NEXT_PUBLIC_WEB_URL ?? '';

interface UseKindergartenItemSheetActionsParams {
  displayData?: KindergartenMain;
  id: string;
  coords: { lat: number; lng: number };
}

export function useKindergartenItemSheetActions({
  displayData,
  id,
  coords,
}: UseKindergartenItemSheetActionsParams) {
  const share = useShare();
  const { mutate: toggleBookmark } = useDetailBookmarkToggle(
    { id, lng: coords.lng, lat: coords.lat },
    'map'
  );

  // 저장 전엔 저장 + snackbar, 저장 후엔 삭제 확인 모달을 거친다
  const { handleSaveClick: onBookmarkClick } = useKindergartenSaveFlow({ toggleBookmark });

  const onShare = useCallback(() => {
    if (!displayData) return;
    share({ url: `${WEB_URL}/kindergarten/${displayData.id}` });
  }, [displayData, share]);

  const onPhoneCall = useCallback(() => {
    const phoneNumber = displayData?.phoneNumber?.trim();
    if (!phoneNumber) return;
    overlay.open(({ isOpen, close }) => (
      <PhoneCallSheet isOpen={isOpen} close={close} phoneNumber={phoneNumber} />
    ));
  }, [displayData?.phoneNumber]);

  return { onBookmarkClick, onShare, onPhoneCall };
}
