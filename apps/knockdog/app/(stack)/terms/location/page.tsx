import { Suspense } from 'react';
import { TermsDetailPage } from '@views/terms-page';

// TermsDetailPage가 useSearchParams(versionId)를 쓰므로 정적 프리렌더 시 Suspense 경계가 필요하다.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <TermsDetailPage title='위치기반서비스 이용약관' type='LOCATION_SERVICE_TERMS' />
    </Suspense>
  );
}
