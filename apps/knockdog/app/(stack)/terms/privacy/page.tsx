import { Suspense } from 'react';
import { PrivacyPolicyPage } from '@views/terms-page';

// PrivacyPolicyPage(TermsDetailPage)가 useSearchParams(versionId)를 쓰므로 정적 프리렌더 시 Suspense 경계가 필요하다.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <PrivacyPolicyPage />
    </Suspense>
  );
}
