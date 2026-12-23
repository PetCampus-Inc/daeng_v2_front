import { Suspense } from 'react';
import { TermsDetailPage } from '@views/terms-page';

// TermsDetailPage가 useSearchParams(versionId)를 쓰므로 정적 프리렌더 시 Suspense 경계가 필요하다.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <TermsDetailPage title='[선택] 개인정보 국외 이전 동의 (서비스 이용 분석)' type='ANALYTICS_CONSENT' />
    </Suspense>
  );
}
