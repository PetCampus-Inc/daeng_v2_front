import { useEffect, useState } from 'react';

import { useStackNavigation } from '@shared/lib/bridge';
import { isNativeWebView } from '@shared/lib/device';
import { toast } from '@shared/ui/toast';

const useTermsDetailNavigation = () => {
  const { push } = useStackNavigation();
  const [isViewingDetail, setIsViewingDetail] = useState(false);

  useEffect(() => {
    const handleFocus = () => setIsViewingDetail(false);
    window.addEventListener('knockdog:native-tab-focus', handleFocus);
    return () => window.removeEventListener('knockdog:native-tab-focus', handleFocus);
  }, []);

  const openTermsDetail = async (pathname: string, versionId?: number) => {
    // 네이티브 스택 전환이 끝나기 전에 탭이 blur되므로 복귀할 때까지 동의 화면을 유지한다.
    if (isNativeWebView()) setIsViewingDetail(true);
    try {
      await push({ pathname, query: versionId != null ? { versionId } : undefined });
    } catch {
      setIsViewingDetail(false);
      toast({ title: '약관을 열지 못했어요. 다시 시도해 주세요.' });
    }
  };

  return { isViewingDetail, openTermsDetail };
};

export { useTermsDetailNavigation };
