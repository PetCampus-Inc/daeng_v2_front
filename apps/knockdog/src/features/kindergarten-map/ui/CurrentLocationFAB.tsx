import { FloatingActionButton } from '@knockdog/ui';
import { useSearchMachine } from '../model/useSearchMachine';
import { getLocationPermission, isEqualCoord, LocationPermissionError, requestLocationPermission, useGeolocationQuery } from '@shared/lib';
import { useBasePointType } from '@shared/store';

interface CurrentLocationFABProps {
  onPermissionDenied: () => void;
}

export function CurrentLocationFAB({ onPermissionDenied }: CurrentLocationFABProps) {
  const { dispatch, liveState } = useSearchMachine();
  const { data: currentLocation, error, refetch } = useGeolocationQuery({ enabled: false });
  const { setBaseType } = useBasePointType();
  const isPermissionDenied = error instanceof LocationPermissionError;
  const isAtCurrentLocation = !isPermissionDenied && !!currentLocation && isEqualCoord(liveState.center, currentLocation);

  const handleClick = async () => {
    try {
      const initialStatus = await getLocationPermission();
      const status = initialStatus === 'undetermined' ? (await requestLocationPermission()).status : initialStatus;

      if (status === 'denied') {
        onPermissionDenied();
        return;
      }
      if (status !== 'allowed') return;

      setBaseType('CURRENT');
      // 권한이 있을 때만 위치 정보 가져오기
      const result = await refetch();
      if (result.data) {
        dispatch({ type: 'BASEPOINT_SYNC', payload: { basePoint: result.data, reason: 'explicit' } });
      }
    } catch (error) {
      // 권한 요청 실패 시 조용히 처리
    }
  };

  return (
    <FloatingActionButton
      icon='LocationSearching'
      label='현재 위치'
      variant='neutralLight'
      size='medium'
      onClick={handleClick}
      extended={false}
      aria-pressed={isAtCurrentLocation}
      className='h-12 min-w-12 max-w-12 shadow-[0_2px_6px_#0000001f]'
      iconClassName={isAtCurrentLocation ? 'text-info' : isPermissionDenied ? 'text-text-caption' : 'text-fill-secondary-700'}
    />
  );
}
