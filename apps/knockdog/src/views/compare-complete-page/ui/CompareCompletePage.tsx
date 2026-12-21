'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { ActionButton, Avatar, AvatarFallback, AvatarImage, Icon } from '@knockdog/ui';
import { Header } from '@widgets/Header';
import { CompareCompleteTabs } from '@widgets/compare-complete-tabs';
import { useComparisonsQuery } from '@features/compare';
import {
  comparisonsQueryKeys,
  serializeCategories,
  resolveIds,
  s3ToUrl,
  resolveCoords,
  REFERENCE_POINT_TYPE,
  type ReferencePointType,
} from '@entities/compare';
import { useUserStore } from '@entities/user';
import { useNativeBackHandler, useStackNavigation } from '@shared/lib/bridge';
import { useCompareStore } from '@shared/store';
import { LoadingSpinner } from '@shared/ui/loading-spinner';
import { useShare } from '@shared/lib/device/useShare';
import { syncWebViewQuery } from '@shared/lib/sync-webview-query';

function CompareCompletePage() {
  const params = useSearchParams();
  const share = useShare();
  const { back, push, replace } = useStackNavigation();
  const queryClient = useQueryClient();
  const user = useUserStore((state) => state.user);

  const qsKey = params.toString();
  const fromSelection = params.get('fromSelection') === '1';
  const ids = useMemo(() => resolveIds(new URLSearchParams(qsKey)), [qsKey]);
  const coords = useMemo(() => resolveCoords(new URLSearchParams(qsKey)), [qsKey]);
  const [referencePoint, setReferencePoint] = useState<ReferencePointType>();

  const referencePointOptions = coords
    ? [{ value: 'OTHER' as const, label: REFERENCE_POINT_TYPE.OTHER }]
    : (user?.addresses ?? [])
        .filter(({ type, alias }) => type === 'HOME' || !!alias)
        .map(({ type, alias }) => ({
          value: type as ReferencePointType,
          label:
            type === 'HOME' ? REFERENCE_POINT_TYPE.HOME : alias || REFERENCE_POINT_TYPE[type as ReferencePointType],
        }))
        .sort((first, second) => Number(second.value === 'HOME') - Number(first.value === 'HOME'));
  const referencePointIndex = Math.max(0, referencePointOptions.findIndex(({ value }) => value === referencePoint));
  const activeReferencePoint = referencePointOptions[referencePointIndex]?.value;
  const selectedAddress = user?.addresses?.find((address) => address.type === activeReferencePoint);

  const { data, isPending, isFetching, isError, refetch } = useComparisonsQuery(ids, coords);
  const [left, right] = ids.map((id) => data?.find((item) => item && String(item.id) === id));
  const isLoadingResult = ids.length === 2 && (isPending || (isFetching && (!left || !right)));

  const handleBack = () => void back();
  useNativeBackHandler(handleBack, fromSelection);

  const handleShare = () => {
    if (!left || !right || !selectedAddress) return;

    const url = `https://app.knockdog.net/compare-complete?ids=${left.id},${right.id}&lat=${selectedAddress.lat}&lng=${selectedAddress.lng}`;
    share({ message: `${left.name}와 ${right.name}의 비교 결과를 확인해보세요!\n ${url}`, url });
  };

  const handleComplete = () => {
    if (fromSelection) {
      useCompareStore.getState().reset();
      syncWebViewQuery.syncCompareStore(useCompareStore.getState().selectedIds);
    }
    const queryKey = comparisonsQueryKeys.history();
    void queryClient.invalidateQueries({ queryKey });
    syncWebViewQuery.invalidate(queryKey);
    void replace({ pathname: '/compare-history' });
  };

  return (
    <div className='flex h-full min-h-0 flex-col bg-white'>
      <Header className='shrink-0'>
        <Header.LeftSection>
          <Header.BackButton />
        </Header.LeftSection>
        <Header.Title>유치원 비교</Header.Title>
        <Header.RightSection>
          {!coords && (
            <button
              type='button'
              className='body1-bold text-text-tertiary py-1 disabled:opacity-50'
              disabled={!left || !right || !selectedAddress}
              onClick={handleShare}
            >
              공유하기
            </button>
          )}
        </Header.RightSection>
      </Header>

      {isLoadingResult ? (
        <LoadingSpinner layout='content' />
      ) : !left || !right || isError ? (
        <div className='flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center'>
          <p className='body2-regular text-text-secondary'>유치원 비교 정보를 불러오지 못했어요.</p>
          {ids.length === 2 && (
            <ActionButton size='small' variant='secondaryLine' onClick={() => void refetch()}>
              다시 시도
            </ActionButton>
          )}
        </div>
      ) : (
        <>
          <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain'>
            <div className='divide-line-100 grid grid-cols-2 divide-x bg-white px-4'>
              {[left, right].map(({ id, thumbnailS3Key }) => (
                <div key={id} className='pt-4 first:pr-3 last:pl-3'>
                  <Avatar className='h-[100px] w-full rounded-xl'>
                    <AvatarImage src={s3ToUrl(thumbnailS3Key)} alt='' className='object-cover' />
                    <AvatarFallback>
                      <Icon icon='Kindergarten' className='text-fill-secondary-400 size-10' />
                    </AvatarFallback>
                  </Avatar>
                </div>
              ))}
            </div>
            <div className='divide-line-100 border-line-100 sticky top-0 z-10 grid grid-cols-2 divide-x border-b bg-white px-4'>
              {[left, right].map(({ id, name, categories }) => (
                <div key={id} className='min-w-0 pt-2 pb-3 first:pr-3 last:pl-3'>
                  <button
                    type='button'
                    className='h3-extrabold text-text-primary flex max-w-full items-center gap-1 text-left'
                    onClick={() => void push({ pathname: `/kindergarten/${id}`, params: { entrySource: 'compare' } })}
                  >
                    <span className='truncate'>{name}</span>
                    <Icon icon='ChevronRight' className='text-text-secondary size-4 shrink-0' />
                  </button>
                  <p className='body2-regular text-text-tertiary mt-0.5 truncate'>{serializeCategories(categories)}</p>
                </div>
              ))}
            </div>
            <CompareCompleteTabs
              left={left}
              right={right}
              referencePointOptions={referencePointOptions}
              referencePointIndex={referencePointIndex}
              onReferencePointChange={setReferencePoint}
            />
          </div>

          <div className='shrink-0 p-4'>
            <ActionButton size='large' className='rounded-xl' onClick={handleComplete}>
              <span className='body1-bold'>비교 완료하기</span>
            </ActionButton>
          </div>
        </>
      )}
    </div>
  );
}

export { CompareCompletePage };
