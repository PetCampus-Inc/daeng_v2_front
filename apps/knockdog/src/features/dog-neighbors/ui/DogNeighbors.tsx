'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ActionButton, Icon } from '@knockdog/ui';

import {
  deleteNeighborBubble,
  deleteNeighborExposure,
  getNeighborEntry,
  getNeighbors,
  getReceivedKnocks,
  neighborKeys,
  postKnocksRead,
  postNeighborBlock,
  postNeighborBubble,
  postNeighborKnock,
  postNeighborReport,
  type NeighborMap,
  type NeighborPin,
  type Radius,
  type ReportBody,
} from '../api/neighbors';
import { formatNeighborName, formatNeighborTime, toNeighborTimestamp } from '../model/presentation';
import { NeighborBubbleSheet } from './NeighborBubbleSheet';
import { NeighborMapView } from './NeighborMapView';
import { NeighborReportPage } from './NeighborReportPage';
import { NEIGHBOR_PRIVACY, NeighborProfile, NeighborRoster } from './NeighborRoster';
import { NeighborPhoto, NeighborSheet } from './NeighborSheet';

import { useUserStore } from '@entities/user';
import { ApiError, REQUEST_FAILED_MESSAGE } from '@shared/api';
import { openConfirmDialog, useNativeBackToClose, useStackNavigation } from '@shared/lib/bridge';
import { isNativeWebView } from '@shared/lib/device';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { toast } from '@shared/ui/toast';
import { getObjectParticle, getSubjectParticle } from '@shared/utils/text';

const RADIUS_KEY = 'dog-neighbors:radius';
const LOAD_ERROR_TITLE = '멍이웃을 불러오지 못했어요';
const LOAD_ERROR_DESCRIPTION = '네트워크 연결을 확인하고 다시 시도해 주세요.';
const NEIGHBOR_TOAST_CLASS = 'mx-4 w-[calc(100%-2rem)] [&>div]:gap-1';
const DAY_MS = 86_400_000;
const NEIGHBOR_REFRESH_MS = 15_000;
const KOREA_OFFSET_MS = 9 * 60 * 60 * 1000;

type Sheet = 'write' | 'mine' | 'received';
type Confirmation = { kind: 'delete' | 'hide' } | { kind: 'block'; pin: NeighborPin };

const DogNeighbors = () => {
  const userId = useUserStore((state) => state.user?.userId);
  const searchParams = useSearchParams();
  const { back, replace } = useStackNavigation();
  const client = useQueryClient();
  const [radius, setRadius] = useState<Radius>(1);
  const [hasRadius, setHasRadius] = useState(false);
  const [rosterHeight, setRosterHeight] = useState(108);
  const [isExpanded, setIsExpanded] = useState(false);
  const [sheet, setSheet] = useState<Sheet | null>('received');
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [report, setReport] = useState<NeighborPin | null>(null);
  const [bubbleError, setBubbleError] = useState<string>();
  const [hasBanner, setHasBanner] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const lock = useRef(false);
  const mapKey = neighborKeys.map(userId, radius);
  const entryKey = neighborKeys.entry(userId);
  const receivedKey = neighborKeys.received(userId);

  const entry = useQuery({ queryKey: entryKey, queryFn: getNeighborEntry, enabled: !!userId });
  const query = useQuery({
    queryKey: mapKey,
    queryFn: () => getNeighbors(radius),
    enabled: !!userId && hasRadius && !!entry.data?.exposed,
    placeholderData: (previous) => previous,
    staleTime: 0,
    refetchOnWindowFocus: () => !lock.current,
    refetchInterval: () => (lock.current ? false : NEIGHBOR_REFRESH_MS),
  });
  const received = useQuery({
    queryKey: receivedKey,
    queryFn: getReceivedKnocks,
    enabled: !!entry.data?.exposed && sheet === 'received',
  });
  const data = query.data;
  const own = data?.myPin;
  const hasLoadError = entry.isError || query.isLoadingError;
  const loadError = entry.error ?? (query.isLoadingError ? query.error : null);
  const refetchLoadError = entry.isError ? entry.refetch : query.refetch;
  const [nativeFallbackError, setNativeFallbackError] = useState<unknown>(null);
  const usesNativeDialog = isNativeWebView();

  useEffect(() => {
    if (!loadError || !usesNativeDialog) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void openConfirmDialog({
        title: LOAD_ERROR_TITLE,
        description: LOAD_ERROR_DESCRIPTION,
        cancelLabel: '돌아가기',
        confirmLabel: '다시 시도',
      }).then((result) => {
        if (!active) return;
        if (result.status === 'unavailable') setNativeFallbackError(loadError);
        if (result.status === 'resolved') {
          if (result.action === 'confirm') void refetchLoadError();
          else replace({ pathname: '/' });
        }
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadError, refetchLoadError, replace, usesNativeDialog]);
  const name = formatNeighborName(own?.pet.name ?? '우리 강아지');

  useEffect(() => {
    const saved = Number(localStorage.getItem(RADIUS_KEY));
    if (saved === 2 || saved === 3) setRadius(saved);
    setHasRadius(true);
  }, []);

  const handleRadiusChange = (next: Radius) => {
    setRadius(next);
    localStorage.setItem(RADIUS_KEY, String(next));
  };

  useEffect(() => {
    const count = query.isPlaceholderData ? undefined : data?.neighborCount;
    if (count === undefined || count >= 5 || (radius === 3 && count !== 0)) {
      setHasBanner(false);
      return;
    }
    setHasBanner(true);
    const timer = window.setTimeout(() => setHasBanner(false), 4000);
    return () => window.clearTimeout(timer);
  }, [data?.neighborCount, query.isPlaceholderData, radius]);

  useEffect(() => {
    if (!data || query.isPlaceholderData) return;
    const bubbles = [data.myPin, ...data.neighbors]
      .flatMap((pin) => (pin.bubble ? [toNeighborTimestamp(pin.bubble.expiresAt)] : []))
      .filter(Number.isFinite);
    const now = Date.now();
    const midnight = now + DAY_MS - ((now + KOREA_OFFSET_MS) % DAY_MS);
    const timer = window.setTimeout(
      () => {
        const time = Date.now();
        client.setQueriesData<NeighborMap>({ queryKey: neighborKeys.maps(userId) }, (current) => {
          if (!current) return current;
          const expire = <Pin extends NeighborPin>(pin: Pin): Pin =>
            pin.bubble && toNeighborTimestamp(pin.bubble.expiresAt) <= time
              ? { ...pin, bubble: null, knockCount: 0 }
              : pin;
          return {
            ...current,
            myPin: expire(current.myPin),
            neighbors: current.neighbors.map(expire),
          };
        });
        if (own?.bubble && toNeighborTimestamp(own.bubble.expiresAt) <= time) {
          setSheet((current) => (current === 'mine' ? null : current));
        }
        client.invalidateQueries({ queryKey: neighborKeys.maps(userId) });
        client.invalidateQueries({ queryKey: neighborKeys.received(userId) });
      },
      Math.max(Math.min(midnight, ...bubbles) - now, 0) + 50
    );
    return () => window.clearTimeout(timer);
  }, [client, data, own?.bubble, query.isPlaceholderData, userId]);

  useEffect(() => {
    if (sheet !== 'received' || !entry.data?.exposed) return;
    postKnocksRead()
      .then(() => {
        client.setQueryData(entryKey, (value: typeof entry.data) => value && { ...value, hasUnreadKnock: false });
      })
      .catch(() => toast({ title: REQUEST_FAILED_MESSAGE, className: NEIGHBOR_TOAST_CLASS }));
    // Read when the sheet opens or exposure becomes available after loading a deep link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, entry.data?.exposed, userId]);

  const handleBack = () => {
    if (report) {
      if (!isPending) setReport(null);
      return;
    }
    if (sheet) {
      if (!isPending) setSheet(null);
      return;
    }
    if (searchParams.get('from') === 'nearby') {
      back().then((wentBack) => {
        if (!wentBack) replace({ pathname: '/' });
      });
    } else replace({ pathname: '/' });
  };

  useNativeBackToClose(!!report, handleBack);

  const updateMaps = (update: (current: NeighborMap) => NeighborMap) => {
    client.setQueriesData<NeighborMap>(
      { queryKey: neighborKeys.maps(userId) },
      (current) => current && update(current)
    );
  };

  const hideNeighbor = (id: number) =>
    updateMaps((current) => {
      const neighbors = current.neighbors.filter((pin) => pin.neighborId !== id);
      return {
        ...current,
        neighbors,
        neighborCount: current.neighborCount - (current.neighbors.length - neighbors.length),
      };
    });

  const run = async (action: () => Promise<void>, onError?: (error: unknown) => boolean) => {
    if (lock.current) return;
    lock.current = true;
    setIsPending(true);
    try {
      await client.cancelQueries({ queryKey: neighborKeys.maps(userId) });
      await action();
    } catch (error) {
      if (!onError?.(error)) toast({ title: REQUEST_FAILED_MESSAGE, className: NEIGHBOR_TOAST_CLASS });
    } finally {
      lock.current = false;
      setIsPending(false);
    }
  };

  const handleKnock = (id: number, petName: string, reply = false) =>
    run(
      async () => {
        const result = await postNeighborKnock(id, reply);
        updateMaps((current) => ({
          ...current,
          neighbors: current.neighbors.map((pin) =>
            pin.neighborId === id
              ? {
                  ...pin,
                  knockedToday: true,
                  knockCount: pin.knockCount + (result.alreadySent || pin.knockedToday ? 0 : 1),
                }
              : pin
          ),
        }));
        client.setQueryData(
          receivedKey,
          (current: typeof received.data) =>
            current && {
              ...current,
              items: current.items.map((item) =>
                item.neighborId === id ? { ...item, canReply: false, repliedToday: true } : item
              ),
            }
        );
        if (!result.alreadySent) {
          toast({
            title: `${name}${getSubjectParticle(own?.pet.name ?? name)} ${formatNeighborName(petName)}에게 킁킁했어요`,
            type: 'success',
            className: NEIGHBOR_TOAST_CLASS,
          });
        }
      },
      (error) => {
        if (!(error instanceof ApiError) || error.code !== 'NEIGHBOR-404-1') return false;
        hideNeighbor(id);
        client.invalidateQueries({ queryKey: receivedKey });
        toast({
          title: `${formatNeighborName(petName)}${getSubjectParticle(petName) === '이' ? '은' : '는'} 지금 멍이웃에 보이지 않아요`,
          className: NEIGHBOR_TOAST_CLASS,
        });
        return true;
      }
    );

  const handleSave = (content: string) =>
    run(
      async () => {
        const bubble = await postNeighborBubble(content);
        updateMaps((current) => ({ ...current, myPin: { ...current.myPin, bubble, knockCount: 0 } }));
        setSheet(null);
        toast({
          type: 'success',
          shape: 'rounded',
          className: NEIGHBOR_TOAST_CLASS,
          title: '말풍선을 띄웠어요. 24시간 동안 보여요',
        });
      },
      (error) => {
        if (!(error instanceof ApiError) || error.code !== 'NEIGHBOR-400-2') return false;
        setBubbleError(error.message);
        return true;
      }
    );

  const handleReport = (body: ReportBody) => {
    if (!report) return;
    run(async () => {
      await postNeighborReport(report.neighborId, body);
      if (body.target === 'PROFILE') hideNeighbor(report.neighborId);
      else {
        updateMaps((current) => ({
          ...current,
          neighbors: current.neighbors.map((pin) =>
            pin.neighborId === report.neighborId ? { ...pin, bubble: null, knockCount: 0 } : pin
          ),
        }));
      }
      setReport(null);
      toast({
        type: 'success',
        className: NEIGHBOR_TOAST_CLASS,
        title:
          body.target === 'BUBBLE' ? '신고가 접수됐어요. 말풍선을 숨겼어요' : '신고가 접수됐어요. 멍이웃을 숨겼어요',
      });
    });
  };

  const handleConfirm = () => {
    if (!confirmation) return;
    run(async () => {
      if (confirmation.kind === 'block') {
        await postNeighborBlock(confirmation.pin.neighborId);
        hideNeighbor(confirmation.pin.neighborId);
        client.invalidateQueries({ queryKey: receivedKey });
        const blockedName = confirmation.pin.pet.name;
        const blockedLabel = formatNeighborName(blockedName);
        const blockedMessage = `${getObjectParticle(blockedName)} 차단했어요`;
        toast({
          title: (
            <span>
              <strong>{blockedLabel}</strong>
              {blockedMessage}
            </span>
          ),
          nativeTitle: blockedLabel + blockedMessage,
          type: 'success',
          className: NEIGHBOR_TOAST_CLASS,
        });
      } else if (confirmation.kind === 'delete') {
        await deleteNeighborBubble();
        updateMaps((current) => ({ ...current, myPin: { ...current.myPin, bubble: null, knockCount: 0 } }));
        client.invalidateQueries({ queryKey: receivedKey });
        setSheet(null);
        toast({ type: 'success', shape: 'rounded', className: NEIGHBOR_TOAST_CLASS, title: '말풍선을 지웠어요' });
      } else {
        await deleteNeighborExposure();
        client.setQueryData(
          entryKey,
          (value: typeof entry.data) => value && { ...value, exposed: false, hasUnreadKnock: false }
        );
        toast({
          title: `${name}${getObjectParticle(own?.pet.name ?? name)} 우리 동네에서 숨겼어요`,
          type: 'success',
          className: NEIGHBOR_TOAST_CLASS,
        });
        client.removeQueries({ queryKey: neighborKeys.maps(userId) });
        if (searchParams.get('from') !== 'nearby' || !(await back())) replace({ pathname: '/' });
      }
      setConfirmation(null);
    });
  };

  const confirmName = confirmation?.kind === 'block' ? formatNeighborName(confirmation.pin.pet.name) : name;
  const confirmParticle = getObjectParticle(
    confirmation?.kind === 'block' ? confirmation.pin.pet.name : (own?.pet.name ?? name)
  );
  const confirmText: [string, string, string] =
    confirmation?.kind === 'block'
      ? [' 차단할까요?', '서로의 지도에 보이지 않고 킁킁도 주고받을 수 없어요.', '차단하기']
      : confirmation?.kind === 'delete'
        ? ['말풍선을 지울까요?', '말풍선 내용과 인사한 멍이웃 기록이 모두 사라져요.', '지우기']
        : [
            ' 우리 동네에서 숨길까요?',
            '멍이웃을 이용할 수 없고, 다른 멍이웃 지도에서 내 프로필이 사라져요. 저장된 표시 위치도 삭제돼요.',
            '숨기기',
          ];

  const isLoading = !data || query.isPlaceholderData;
  const handleCloseSheet = () => {
    if (!isPending) setSheet(null);
  };

  return (
    <main
      aria-label='킁킁 멍이웃'
      className='bg-bg-100 relative min-h-0 flex-1 overflow-hidden [--neighbor-top-inset:max(var(--safe-area-inset-top,0px),env(safe-area-inset-top,0px))]'
    >
      {data && (
        <NeighborMapView
          data={data}
          radius={radius}
          bottom={rosterHeight}
          isLoading={isLoading}
          onZoomRadiusChange={handleRadiusChange}
          onBubble={() => {
            setBubbleError(undefined);
            setSheet(own?.bubble ? 'mine' : 'write');
          }}
          onReceived={() => setSheet('received')}
          onKnock={(pin) => handleKnock(pin.neighborId, pin.pet.name)}
        />
      )}
      <button
        type='button'
        aria-label='내 주변으로 돌아가기'
        className='bg-bg-0 border-line-200 absolute top-[calc(var(--neighbor-top-inset)+0.375rem)] left-4 grid size-12 place-items-center rounded-full border shadow-[0_2px_6px_#0000001f]'
        onClick={handleBack}
      >
        <Image
          src='/images/dog-neighbors-back.svg'
          width={24}
          height={24}
          alt=''
          unoptimized
          className='-scale-x-100'
        />
      </button>
      <div className='bg-bg-0 body2-semibold absolute top-[calc(var(--neighbor-top-inset)+0.75rem)] left-1/2 flex h-9 max-w-[calc(100%-9rem)] -translate-x-1/2 items-center gap-1 rounded-full px-3.5 leading-[18px]! shadow-[0_2px_6px_#0000001f]'>
        {data?.neighborhoodName && <span className='truncate'>{data.neighborhoodName}</span>}
        <span className='shrink-0'>멍이웃</span>
      </div>
      {isLoading && !data && !hasLoadError && entry.data?.exposed !== false && (
        <div
          role='status'
          aria-label='멍이웃 불러오는 중'
          className='pointer-events-none absolute inset-x-8 top-1/4 flex justify-around'
        >
          <span className='bg-fill-secondary-200 size-11 animate-pulse rounded-2xl' />
          <span className='bg-fill-secondary-200 mt-24 size-11 animate-pulse rounded-2xl' />
          <span className='bg-fill-secondary-200 mt-12 size-11 animate-pulse rounded-2xl' />
          <span className='bg-fill-secondary-200 mt-36 size-11 animate-pulse rounded-2xl' />
        </div>
      )}
      {entry.data?.exposed && (
        <NeighborRoster
          data={data}
          isLoading={isLoading}
          isExpanded={isExpanded}
          radius={radius}
          onExpandedChange={setIsExpanded}
          onHeightChange={setRosterHeight}
          onRadiusChange={handleRadiusChange}
          onHide={() => setConfirmation({ kind: 'hide' })}
          onBlock={(pin) => setConfirmation({ kind: 'block', pin })}
          onReport={setReport}
        />
      )}
      {hasBanner && !isLoading && !hasLoadError && (
        <aside className='bg-bg-0 absolute inset-x-4 top-[calc(var(--neighbor-top-inset)+68px)] flex items-center gap-3 rounded-[16px] px-4 py-3.5 shadow-[0_-4px_16px_#0000001a]'>
          <div className={radius === 3 ? 'min-w-0 flex-1 space-y-1.5' : 'min-w-0 flex-1 space-y-1'}>
            <p className='body1-bold'>
              {data?.neighborCount === 0 ? '아직 근처에 멍이웃이 없어요' : '근처 멍이웃이 아직 적어요'}
            </p>
            <p className='body2-regular text-text-secondary'>
              {radius < 3 ? '반경을 넓혀 보세요.' : '3km 안에 새 멍이웃이 생기면 지도에 보여드릴게요.'}
            </p>
          </div>
          {radius < 3 && (
            <ActionButton
              size='small'
              variant='primaryFill'
              className='radius-r2! h-12! shrink-0 leading-[18px]! font-semibold!'
              onClick={() => handleRadiusChange(radius === 1 ? 2 : 3)}
            >
              {radius + 1}km로 넓히기
            </ActionButton>
          )}
        </aside>
      )}
      {(!userId ||
        entry.data?.exposed === false ||
        (hasLoadError && (!usesNativeDialog || nativeFallbackError === loadError))) && (
        <ConfirmDialog
          isOpen
          title={hasLoadError ? LOAD_ERROR_TITLE : '멍이웃을 이용할 수 없어요'}
          description={hasLoadError ? LOAD_ERROR_DESCRIPTION : '내 주변에서 강아지 프로필을 보여주면 이용할 수 있어요.'}
          cancelLabel={hasLoadError ? '돌아가기' : undefined}
          confirmLabel={hasLoadError ? '다시 시도' : '돌아가기'}
          onClose={() => replace({ pathname: '/' })}
          onConfirm={() => {
            if (!hasLoadError) replace({ pathname: '/' });
            else if (entry.isError) entry.refetch();
            else query.refetch();
          }}
        />
      )}
      {sheet === 'write' && own && (
        <NeighborBubbleSheet
          name={name}
          isPending={isPending}
          serverError={bubbleError}
          onChange={() => setBubbleError(undefined)}
          onClose={handleCloseSheet}
          onSave={handleSave}
        />
      )}
      {sheet === 'mine' && !confirmation && own?.bubble && (
        <NeighborSheet title='내 말풍선' isPending={isPending} onClose={handleCloseSheet}>
          <div className='bg-bg-100 radius-r3 mb-5 px-4 py-3'>
            <p className='caption1-regular text-text-tertiary mb-1 leading-[18px]! font-medium!'>
              {formatNeighborTime(toNeighborTimestamp(own.bubble.expiresAt) - DAY_MS)}
            </p>
            <p className='body1-medium'>{own.bubble.content}</p>
          </div>
          <ActionButton
            variant='primaryFill'
            size='large'
            className='w-full font-bold!'
            onClick={() => setConfirmation({ kind: 'delete' })}
          >
            말풍선 지우기
          </ActionButton>
        </NeighborSheet>
      )}
      {sheet === 'received' && !confirmation && own && (
        <NeighborSheet
          layout='received'
          title='오늘 받은 킁킁'
          titleClassName={received.data?.items.length ? 'leading-[26px]!' : undefined}
          isPending={isPending}
          onClose={handleCloseSheet}
          description={
            received.data?.todayCount ? (
              <>
                <span className='text-text-accent font-semibold'>{received.data.todayCount}</span>
                마리의 강아지가 인사했어요
              </>
            ) : (
              '아직 인사한 멍이웃이 없어요'
            )
          }
        >
          <NeighborProfile
            pin={own}
            neighborhood={data.neighborhoodName}
            radius={radius}
            onHide={() => setConfirmation({ kind: 'hide' })}
          />
          {received.isError && (
            <ActionButton variant='secondaryLine' onClick={() => received.refetch()}>
              다시 시도
            </ActionButton>
          )}
          {received.isPending && (
            <p role='status' className='py-5'>
              받은 킁킁 불러오는 중
            </p>
          )}
          {received.data?.items.length === 0 && (
            <div className='mt-4 space-y-1 py-10 text-center'>
              <p className='body1-bold'>아직 받은 킁킁이 없어요</p>
              <p className='body2-regular text-text-tertiary'>말풍선을 띄우면 멍이웃이 킁킁으로 답해요</p>
            </div>
          )}
          <div className={received.data?.items.length ? 'mt-4 max-h-[35dvh] overflow-auto' : undefined}>
            {received.data?.items.map((item, index) => (
              <div key={item.neighborId ?? `${item.receivedAt}:${index}`} className='flex items-center gap-3 py-3'>
                <NeighborPhoto src={item.petImage} isPrivate={item.privateNeighbor} />
                <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
                  <p className='body1-bold break-words'>{item.privateNeighbor ? '비공개 멍이웃' : item.petName}</p>
                  <p className='caption1-regular text-text-tertiary leading-[18px]!'>
                    {formatNeighborTime(toNeighborTimestamp(item.receivedAt))}
                  </p>
                </div>
                {!item.privateNeighbor && item.neighborId !== null && (item.canReply || item.repliedToday) && (
                  <ActionButton
                    size='small'
                    variant={item.repliedToday ? 'secondaryLine' : 'primaryLine'}
                    className='radius-r2! h-auto leading-[18px]! font-semibold!'
                    disabled={!item.canReply || isPending}
                    onClick={() => {
                      if (item.neighborId !== null) handleKnock(item.neighborId, item.petName ?? '', true);
                    }}
                  >
                    <Icon icon='Paw' className='size-4' />
                    {item.repliedToday ? '보냈어요' : '킁킁 보내기'}
                  </ActionButton>
                )}
              </div>
            ))}
          </div>
          {!!received.data?.items.length && (
            <p
              className='text-text-tertiary mt-4 py-4 text-center text-xs leading-[17px] tracking-[-0.12px]'
              style={{ fontFamily: '"Noto Sans KR", var(--font-suit)' }}
            >
              {NEIGHBOR_PRIVACY}
            </p>
          )}
        </NeighborSheet>
      )}
      {report && (
        <NeighborReportPage
          pin={report}
          isPending={isPending}
          onClose={() => setReport(null)}
          onSubmit={handleReport}
        />
      )}
      {confirmation && (
        <ConfirmDialog
          isOpen
          overlayClassName='bg-[rgba(15,20,26,0.7)]'
          title={
            confirmation.kind === 'delete' ? (
              confirmText[0]
            ) : (
              <>
                <span className='text-text-accent'>{confirmName}</span>
                {confirmParticle}
                {confirmText[0]}
              </>
            )
          }
          description={confirmText[1]}
          cancelLabel='취소'
          confirmLabel={confirmText[2]}
          onClose={() => {
            if (!isPending) setConfirmation(null);
          }}
          onConfirm={handleConfirm}
        />
      )}
    </main>
  );
};

export { DogNeighbors };
