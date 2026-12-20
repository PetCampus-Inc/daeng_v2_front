import { useQueryClient } from '@tanstack/react-query';

import { startTour } from './tourSession';

import { useMypageRoleViewStore } from '@features/role-conversion';

import { useTabNavigation } from '@shared/lib/bridge';

/**
 * 체험을 처음 데이터로 시작하고 원장 홈으로 간다.
 * 둘러보기 안내 시트와 원장 인증 안내 시트(체험을 끝낸 계정의 재진입)가 함께 쓴다.
 */
function useStartOwnerTour() {
  const queryClient = useQueryClient();
  const { navigateToTab } = useTabNavigation();

  return (userId: string) => {
    startTour(userId);
    useMypageRoleViewStore.getState().setPrefersGuardianView(false);
    // 보호자로 받아 둔 응답(원장 아님)이 남아 있으면 원장 화면에서 쫓겨난다.
    queryClient.removeQueries();
    void navigateToTab('/owner', undefined, 'owner');
  };
}

export { useStartOwnerTour };
