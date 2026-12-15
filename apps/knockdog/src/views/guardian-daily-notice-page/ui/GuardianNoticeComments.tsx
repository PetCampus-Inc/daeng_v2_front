'use client';

import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import Image from 'next/image';
import { cn } from '@knockdog/ui/lib';
import { useGuardianNoticeComments } from '@entities/guardian-home';
import { formatKoreanAmPmTime } from '@views/guardian-kindergarten-page/lib/formatGuardianAttendance';
import { ReservationAlertDialog } from '@views/guardian-reservation-page/ui/ReservationAlertDialog';
import { toast } from '@shared/ui/toast';

interface GuardianNoticeCommentsProps {
  recordId: string;
  userId: string;
  children: ReactNode;
}

export const GuardianNoticeComments = ({ recordId, userId, children }: GuardianNoticeCommentsProps) => {
  const { query, create, remove } = useGuardianNoticeComments({ recordId, userId });
  const [draft, setDraft] = useState('');
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const canWrite = query.data?.canWrite;
  const comments = query.data?.comments ?? [];
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const content = draft.trim();
    if (!canWrite || !content || content.length > 500 || create.isPending) return;
    create.mutate(content, {
      onSuccess: () => {
        setDraft('');
        requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: 'end' }));
      },
      onError: () => toast({ title: '댓글을 등록하지 못했어요. 다시 시도해 주세요.' }),
    });
  };
  const handleDeleteConfirm = () => {
    if (deleteId === null || !canWrite || remove.isPending) return;
    remove.mutate(deleteId, { onError: () => toast({ title: '댓글을 삭제하지 못했어요. 다시 시도해 주세요.' }) });
    setDeleteId(null);
  };
  return (
    <>
      <div className='min-h-0 flex-1 overflow-y-auto'>
        {children}
        <section aria-label='댓글' className='border-line-100 flex flex-col gap-[18px] border-t-8 px-4 pt-5'>
          <h2 className='body2-bold text-text-primary'>댓글 {query.data && comments.length}</h2>
          {query.isError ? (
            <button type='button' onClick={() => void query.refetch()}>
              댓글 다시 불러오기
            </button>
          ) : query.isPending ? (
            <p role='status'>댓글을 불러오는 중이에요.</p>
          ) : !comments.length ? (
            <p className='body2-regular text-text-tertiary py-5 text-center'>아직 댓글이 없어요.</p>
          ) : null}
          {comments.map((comment) => (
            <article key={comment.id} className='flex items-start gap-2.5'>
              <span
                aria-hidden='true'
                className={cn(
                  'caption1-semibold flex size-8 shrink-0 items-center justify-center rounded-full',
                  comment.isOwner
                    ? 'bg-primitive-orange-100 text-text-accent'
                    : 'bg-primitive-neutral-150 text-text-tertiary'
                )}
              >
                {comment.isOwner ? '원' : comment.authorName[0]}
              </span>
              <div className='flex min-w-0 flex-1 flex-col gap-1'>
                <div className='flex flex-wrap items-center gap-1.5'>
                  <h3 className='body2-bold text-text-primary break-all'>
                    {comment.authorName}
                    {!comment.isOwner && !comment.authorName.endsWith('보호자') ? ' 보호자' : ''}
                  </h3>
                  {comment.createdAt && (
                    <time className='caption1-regular text-text-tertiary'>
                      {formatKoreanAmPmTime(comment.createdAt)}
                    </time>
                  )}
                </div>
                <p className='body2-regular text-text-primary [overflow-wrap:anywhere] whitespace-pre-wrap'>
                  {comment.content}
                </p>
                {canWrite && !comment.isOwner && comment.canDelete && (
                  <button
                    type='button'
                    disabled={remove.isPending}
                    className='caption1-regular text-text-caption self-end'
                    onClick={() => setDeleteId(comment.id)}
                  >
                    삭제
                  </button>
                )}
              </div>
            </article>
          ))}
          <div ref={endRef} />
        </section>
      </div>
      {canWrite && (
        <form
          onSubmit={handleSubmit}
          className='border-line-200 bg-bg-0 flex shrink-0 items-end gap-2 border-t px-4 pt-5 pb-5'
        >
          <textarea
            aria-label='댓글 달기'
            placeholder='댓글 달기...'
            rows={1}
            maxLength={500}
            value={draft}
            readOnly={create.isPending}
            onChange={(event) => setDraft(event.target.value)}
            className='body2-semibold placeholder:text-text-tertiary field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-[22px] bg-[#f7f7f8] px-4 py-3'
          />
          <button
            type='submit'
            disabled={create.isPending || !draft.trim()}
            aria-label='댓글 보내기'
            className='bg-fill-primary-500 flex size-11 shrink-0 items-center justify-center rounded-full'
          >
            <Image src='/images/notice-comment-up.svg' width={22} height={22} alt='' unoptimized />
          </button>
        </form>
      )}
      <ReservationAlertDialog
        isOpen={deleteId !== null}
        title='댓글을 삭제할까요?'
        body='삭제한 댓글은 복구할 수 없어요.'
        cancelLabel='취소'
        confirmLabel='삭제하기'
        onClose={() => setDeleteId(null)}
        onConfirm={handleDeleteConfirm}
      />
    </>
  );
};
