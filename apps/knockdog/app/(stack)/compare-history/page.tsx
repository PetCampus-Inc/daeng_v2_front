'use client';

import { HistoryTab } from '@widgets/save-tabs';
import { useTabNavigation } from '@shared/lib/bridge';
import { useRequireAuth } from '@shared/ui/private-access/model/useRequireAuth';

export default function CompareHistoryPage() {
  const { navigateToTab } = useTabNavigation();
  const hasAuth = useRequireAuth();

  return hasAuth ? <HistoryTab onBack={() => void navigateToTab('/', { saved: 'true' })} /> : null;
}
