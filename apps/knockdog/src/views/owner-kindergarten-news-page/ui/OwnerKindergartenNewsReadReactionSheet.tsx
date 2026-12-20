'use client';

import { useMemo, useState } from 'react';
import { Icon, Switch } from '@knockdog/ui';
import { overlay } from 'overlay-kit';

import { ownerKindergartenNewsContent } from '@views/owner-kindergarten-news-page/config/ownerKindergartenNewsContent';
import {
  NEWS_READ_STATUS,
  getNewsReadStatus,
} from '@views/owner-kindergarten-news-page/lib/getNewsReadStatus';
import {
  parseSchoolId,
  postSchoolNewsReminder,
  useSchoolNewsReadersQuery,
  type SchoolNewsReader,
} from '@entities/school-news';

import { BottomSheet } from '@shared/ui/bottom-sheet';
import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';
import { toast } from '@shared/ui/toast';

interface OwnerKindergartenNewsReadReactionSheetProps {
  isOpen: boolean;
  close: () => void;
  schoolId: string | null;
  newsId: string;
}

function compareGuardianName(a: string, b: string) {
  return a.localeCompare(b, 'ko');
}

function showNotifyFailedToast() {
  const { readReactionSheet } = ownerKindergartenNewsContent;

  toast({
    nativeTitle: readReactionSheet.notifyFailedToast.nativeTitle,
    title: readReactionSheet.notifyFailedToast.nativeTitle,
    icon: 'info',
  });
}

function showNotifySuccessToast(guardianName: string) {
  const { readReactionSheet } = ownerKindergartenNewsContent;
  const message = readReactionSheet.notifySuccessToast.nativeTitle.replace('{name}', guardianName);
  toast({ type: 'success', title: message, nativeTitle: message });
}

function OwnerKindergartenNewsReadReactionSheet({
  isOpen,
  close,
  schoolId,
  newsId,
}: OwnerKindergartenNewsReadReactionSheetProps) {
  const { readReactionSheet } = ownerKindergartenNewsContent;
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);
  const [notifyingGuardianId, setNotifyingGuardianId] = useState<string | null>(null);
  const [notifiedGuardianIds, setNotifiedGuardianIds] = useState<string[]>([]);
  const readersQuery = useSchoolNewsReadersQuery({
    schoolId,
    newsId,
    enabled: isOpen,
  });
  const readers = readersQuery.data;
  const guardianTotalCount = readers?.totalGuardianCount ?? 0;
  const readCount = readers?.readCount ?? 0;
  const isAllRead =
    getNewsReadStatus({ readCount, guardianTotalCount }) ===
    NEWS_READ_STATUS.allRead;
  // 모두 읽었으면 '안 읽은 보호자만' 토글은 꺼진 채로 비활성화한다.
  const isUnreadOnlyActive = showUnreadOnly && !isAllRead;

  const visibleReaders = useMemo(() => {
    return (readers?.readers ?? [])
      .filter((reader) => (isUnreadOnlyActive ? reader.readAt == null : true))
      .sort((a, b) => compareGuardianName(a.guardianName, b.guardianName));
  }, [readers?.readers, isUnreadOnlyActive]);

  const handleOpenChange = (open: boolean) => {
    if (!open) close();
  };

  const handleNotifyClick = async (reader: SchoolNewsReader) => {
    if (!reader.connected || reader.reminded || reader.readAt != null || notifyingGuardianId != null || notifiedGuardianIds.includes(reader.guardianId)) return;

    const parsedSchoolId = parseSchoolId(schoolId);
    const parsedNewsId = parseSchoolId(newsId);
    const guardianId = Number(reader.guardianId);
    if (
      parsedSchoolId == null ||
      parsedNewsId == null ||
      !Number.isSafeInteger(guardianId) ||
      guardianId <= 0
    ) {
      showNotifyFailedToast();
      return;
    }

    setNotifyingGuardianId(reader.guardianId);
    try {
      await postSchoolNewsReminder({
        schoolId: parsedSchoolId,
        newsId: parsedNewsId,
        guardianId,
      });
      setNotifiedGuardianIds((ids) => [...ids, reader.guardianId]);
      showNotifySuccessToast(reader.guardianName);
      void readersQuery.refetch();
    } catch {
      showNotifyFailedToast();
    } finally {
      setNotifyingGuardianId(null);
    }
  };

  return (
    <BottomSheet.Root open={isOpen} onOpenChange={handleOpenChange}>
      <BottomSheet.Portal>
        <BottomSheet.Overlay className='z-overlay bg-[#0f141a]/70' style={{ zIndex: 'var(--z-index-overlay)' }} />
        <BottomSheet.Body
          className='z-modal flex rounded-t-[24px] max-h-[calc(100dvh-80px-var(--bottom-bar-height,0px))] flex-col pb-[max(var(--safe-area-inset-bottom,0px),env(safe-area-inset-bottom,0px),var(--bottom-bar-height,0px))]'
          style={{ zIndex: 'var(--z-index-modal)', bottom: 0 }}
        >
          <BottomSheet.Handle className='bg-fill-secondary-400! mb-4 h-1! w-9! opacity-100!' />
          <BottomSheet.Header className='items-center justify-between px-4!'>
            <BottomSheet.Title className='h2-extrabold!'>{readReactionSheet.title}</BottomSheet.Title>
            <BottomSheet.CloseButton aria-label={readReactionSheet.closeAriaLabel} />
          </BottomSheet.Header>

          <div className='border-line-200 shrink-0 border-b px-4 pt-4 pb-3'>
            <div className='flex items-center justify-between'>
              <p className='body2-semibold text-text-primary'>
                {isAllRead ? (
                  readReactionSheet.summaryAllRead
                ) : (
                  <>
                    {guardianTotalCount}
                    {readReactionSheet.summaryMiddle}{' '}
                    <span className='text-text-accent'>{readCount}</span>
                    {readReactionSheet.summarySuffix}
                  </>
                )}
              </p>
              <div className='flex items-center gap-2'>
                <span className='label-medium text-text-secondary'>{readReactionSheet.unreadOnlyLabel}</span>
                <Switch
                  size='sm'
                  aria-label={readReactionSheet.unreadOnlyLabel}
                  pressed={isUnreadOnlyActive}
                  disabled={isAllRead}
                  className='data-[disabled]:opacity-40'
                  onPressedChange={setShowUnreadOnly}
                />
              </div>
            </div>
          </div>

          <div className='min-h-0 flex-1 overflow-y-auto px-4'>
            {readersQuery.isLoading ? <DelayedLoadingSpinner isLoading layout='content' /> : null}
            {readersQuery.isError ? (
              <div className='flex flex-col items-center gap-3 py-8'>
                <p className='body2-regular text-text-secondary'>{readReactionSheet.loadFailed}</p>
                <button
                  type='button'
                  className='body2-semibold text-text-accent'
                  onClick={() => {
                    readersQuery.refetch().catch(() => undefined);
                  }}
                >
                  {readReactionSheet.retryLabel}
                </button>
              </div>
            ) : null}
            {visibleReaders.map((reader) => {
              const dogLabel = reader.petSummary;
              const statusLabel = reader.readAt
                ? readReactionSheet.readLabel
                : reader.reminded || notifiedGuardianIds.includes(reader.guardianId)
                  ? readReactionSheet.notifiedLabel
                  : null;

              return (
                <div
                  key={reader.guardianId}
                  className='border-line-200 flex min-h-[75px] items-center gap-4 border-b last:border-b-0'
                >
                  <div className='flex min-w-0 flex-1 items-center gap-2'>
                    <span className='body1-bold text-text-primary shrink-0 whitespace-nowrap'>
                      {reader.guardianName} 보호자
                    </span>
                    {dogLabel ? (
                      <span className='body2-regular text-text-secondary min-w-0 flex-1 truncate'>
                        {dogLabel}
                      </span>
                    ) : null}
                  </div>

                  {statusLabel ? (
                    <span className='bg-bg-100 radius-r2 body2-semibold text-primitive-neutral-500 shrink-0 px-2 py-2'>
                      {statusLabel}
                    </span>
                  ) : reader.connected ? (
                    <button
                      type='button'
                      disabled={notifyingGuardianId === reader.guardianId}
                      className='bg-fill-primary-50 radius-r2 body2-semibold text-text-accent inline-flex shrink-0 items-center gap-1 px-2 py-2 disabled:opacity-50'
                      onClick={() => {
                        handleNotifyClick(reader).catch(() => undefined);
                      }}
                    >
                      <Icon icon='AlarmLine' className='size-4' aria-hidden />
                      {readReactionSheet.notifyButtonLabel}
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </BottomSheet.Body>
      </BottomSheet.Portal>
    </BottomSheet.Root>
  );
}

function openOwnerKindergartenNewsReadReactionSheet(params: { schoolId: string | null; newsId: string }) {
  overlay.open(({ isOpen, close }) => (
    <OwnerKindergartenNewsReadReactionSheet
      isOpen={isOpen}
      close={close}
      schoolId={params.schoolId}
      newsId={params.newsId}
    />
  ));
}

export {
  OwnerKindergartenNewsReadReactionSheet,
  openOwnerKindergartenNewsReadReactionSheet,
};
