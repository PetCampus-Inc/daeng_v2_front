'use client';

import { HistoryTab } from '@widgets/save-tabs';
import { useStackNavigation } from '@shared/lib/bridge';
import { useRequireAuth } from '@shared/ui/private-access/model/useRequireAuth';

export default function CompareHistoryPage() {
  const { back } = useStackNavigation();
  const hasAuth = useRequireAuth();

  return hasAuth ? <HistoryTab onBack={() => void back()} /> : null;
}
