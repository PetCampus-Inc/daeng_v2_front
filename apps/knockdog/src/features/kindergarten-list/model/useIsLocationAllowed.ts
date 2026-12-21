import { useEffect, useState } from 'react';
import { getLocationPermission } from '@shared/lib/geolocation';

/**
 * 위치 권한이 허용돼 있는지 확인하는 훅 (거리 정보 노출 여부 판단용)
 * - 권한을 확인하기 전, 확인에 실패했을 때는 허용되지 않은 것으로 본다
 * - 설정 화면에서 돌아온 경우를 위해 화면이 다시 보일 때 한 번 더 확인한다
 */
function useIsLocationAllowed() {
  const [isLocationAllowed, setIsLocationAllowed] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    const checkPermission = async () => {
      try {
        const status = await getLocationPermission();
        if (!isCancelled) setIsLocationAllowed(status === 'allowed');
      } catch {
        if (!isCancelled) setIsLocationAllowed(false);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') checkPermission();
    };

    checkPermission();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isCancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return isLocationAllowed;
}

export { useIsLocationAllowed };
