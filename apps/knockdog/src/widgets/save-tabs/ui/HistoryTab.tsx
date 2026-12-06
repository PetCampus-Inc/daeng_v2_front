'use client';

import { useMemo, useState } from 'react';
import { ActionButton, Checkbox } from '@knockdog/ui';
import { Header } from '@widgets/Header';
import {
  ComparisonHistoryCard,
  useComparisonHistoryQuery,
  useDeleteComparisonHistoryMutation,
} from '@features/compare';
import type { ComparisonHistoryItem } from '@entities/compare';
import { useNativeBackToClose } from '@shared/lib/bridge';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';
import { toast } from '@shared/ui/toast';
import { EmptyResultSection } from './EmptyResultSection';

const MAX_DELETE_COUNT = 100;

function formatDate([year, month, day]: number[]) {
  return `${year}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}`;
}

function compareDates(left: ComparisonHistoryItem, right: ComparisonHistoryItem) {
  for (const [index, value] of right.comparedAt.entries()) {
    const difference = value - (left.comparedAt[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

interface HistoryTabProps {
  searchQuery?: string;
  onBack: () => void;
}

function HistoryTab({ searchQuery = '', onBack }: HistoryTabProps) {
  const { data: historyItems, isLoading, isError } = useComparisonHistoryQuery();
  const { mutateAsync: deleteHistory, isPending: isDeleting } = useDeleteComparisonHistoryMutation();
  const [isEditing, setIsEditing] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set<number>());
  const [deletionIds, setDeletionIds] = useState<number[] | null>(null);

  const rows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return (historyItems ?? [])
      .flatMap((item) => {
        const [left, right] = item.kindergartens;
        if (item.kindergartens.length !== 2 || !left || !right) return [];
        if (query && ![left, right].some(({ name }) => name.toLowerCase().includes(query))) return [];
        return [{ ...item, kindergartens: [left, right] as [typeof left, typeof right] }];
      })
      .sort(compareDates);
  }, [historyItems, searchQuery]);

  const selected = rows.filter(({ id }) => selectedIds.has(id)).map(({ id }) => id);
  const isAllSelected = rows.length > 0 && selected.length === rows.length;

  const handleBack = () => {
    if (isDeleting) return;
    if (deletionIds) {
      setDeletionIds(null);
    } else if (isEditing) {
      setIsEditing(false);
      setSelectedIds(new Set());
    } else {
      onBack();
    }
  };

  useNativeBackToClose(true, handleBack);

  const handleToggle = (id: number, checked: boolean) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const handleDelete = async () => {
    if (!deletionIds?.length || deletionIds.length > MAX_DELETE_COUNT || isDeleting) return;
    try {
      await deleteHistory(deletionIds);
      setSelectedIds(new Set());
      setIsEditing(false);
      toast({ title: '비교기록을 삭제했어요', type: 'success' });
    } catch {
      toast('삭제하지 못했어요. 다시 시도해 주세요');
    } finally {
      setDeletionIds(null);
    }
  };

  return (
    <div className='flex min-h-0 flex-1 flex-col bg-white'>
      <Header className='shrink-0'>
        <Header.LeftSection>
          <Header.BackButton aria-label='뒤로' onClick={handleBack} disabled={isDeleting} />
        </Header.LeftSection>
        <Header.Title>비교기록</Header.Title>
        {!isEditing && rows.length > 0 && (
          <Header.RightSection>
            <button type='button' className='body1-bold text-text-tertiary' onClick={() => setIsEditing(true)}>
              편집하기
            </button>
          </Header.RightSection>
        )}
      </Header>

      {isEditing && (
        <div className='flex shrink-0 items-center justify-between px-4 pt-6 pb-4'>
          <Checkbox
            size='sm'
            checked={isAllSelected}
            disabled={isDeleting || rows.length === 0}
            onCheckedChange={(checked) => setSelectedIds(new Set(checked ? rows.map(({ id }) => id) : []))}
            className='[&_[data-slot=checkbox-indicator][data-checked]]:border-fill-secondary-700 [&_[data-slot=checkbox-indicator][data-checked]]:bg-fill-secondary-700 cursor-pointer gap-3 [&_[data-slot=checkbox-indicator]]:rounded-full'
          >
            <span className='body2-semibold text-text-primary'>전체 선택</span>
          </Checkbox>
          <span
            className={`caption1-semibold ${selected.length > 0 ? 'text-text-accent' : 'text-text-caption'}`}
            aria-live='polite'
          >
            {selected.length}개 선택
          </span>
        </div>
      )}

      <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain px-4'>
        {isLoading ? (
          <DelayedLoadingSpinner isLoading layout='content' className='h-full' />
        ) : isError && rows.length === 0 ? (
          <p className='body1-regular text-text-tertiary flex h-full items-center justify-center text-center'>
            데이터를 불러오는 중 오류가 발생했습니다.
          </p>
        ) : rows.length > 0 ? (
          <ul className={isEditing ? '' : 'pt-5'}>
            {rows.map(({ id, kindergartens, comparedAt }) => (
              <li key={id} className='border-line-100 not-last:border-b'>
                <ComparisonHistoryCard
                  kindergartens={kindergartens}
                  date={formatDate(comparedAt)}
                  selection={
                    isEditing
                      ? {
                          checked: selectedIds.has(id),
                          disabled: isDeleting,
                          onChange: (checked) => handleToggle(id, checked),
                        }
                      : undefined
                  }
                />
              </li>
            ))}
          </ul>
        ) : searchQuery.trim() && historyItems?.length ? (
          <EmptyResultSection searchQuery={searchQuery} />
        ) : (
          <div className='flex h-full flex-col items-center justify-center gap-1 pb-14 text-center'>
            <p className='h2-extrabold text-text-primary'>아직 비교한 유치원이 없어요</p>
            <p className='body1-regular text-text-tertiary'>
              관심 있는 유치원을 비교하면
              <br />
              이곳에서 다시 확인할 수 있어요.
            </p>
          </div>
        )}
      </div>

      {isEditing && (
        <div className='shrink-0 p-4' data-bottom-cta>
          {selected.length > MAX_DELETE_COUNT && (
            <p role='status' className='caption1-regular text-text-secondary mb-2 text-center'>
              한 번에 {MAX_DELETE_COUNT}개까지 삭제할 수 있어요.
            </p>
          )}
          <ActionButton
            size='large'
            disabled={selected.length === 0 || selected.length > MAX_DELETE_COUNT || isDeleting}
            onClick={() => setDeletionIds(selected)}
          >
            <span className='body1-bold'>삭제하기</span>
          </ActionButton>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deletionIds}
        title='비교 기록을 삭제할까요?'
        description='비교 기록을 삭제하면 다시 볼 수 없어요.'
        cancelLabel='닫기'
        confirmLabel='삭제하기'
        onClose={() => !isDeleting && setDeletionIds(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}

export { HistoryTab };
