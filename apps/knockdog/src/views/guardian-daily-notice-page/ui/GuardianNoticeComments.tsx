'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import Image from 'next/image';
import { cn } from '@knockdog/ui/lib';
import { useGuardianNoticeComments } from '@entities/guardian-home';
import { formatKoreanAmPmTime } from '@views/guardian-kindergarten-page/lib/formatGuardianAttendance';
import { ReservationAlertDialog } from '@views/guardian-reservation-page/ui/ReservationAlertDialog';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { toast } from '@shared/ui/toast';

type CommentAction = 'load' | 'create' | 'delete';

function commentErrorMessage(error: unknown, action: CommentAction, fallback: string) {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : null;
  switch (code) {
    case 'ATTENDANCE_COMMENT-403-1':
      if (action === 'delete') return '이 댓글을 삭제할 수 없어요.';
      if (action === 'load') return '댓글을 불러올 수 없어요.';
      return '유치원 연결이 해제되어 댓글을 작성할 수 없어요.';
    case 'ATTENDANCE_COMMENT-404-1':
      return '이미 삭제되었거나 접근할 수 없는 댓글이에요.';
    case 'ATTENDANCE_RECORD-404-1':
      return '알림장을 찾을 수 없어요.';
    default:
      return fallback;
  }
}

interface GuardianNoticeCommentsProps {
  recordId: string;
  userId: string;
  owner?: boolean;
  pinInput?: boolean;
  commentId?: string | null;
  children?: ReactNode;
}

export const GuardianNoticeComments = ({
  recordId,
  userId,
  children,
  owner = false,
  pinInput = false,
  commentId,
}: GuardianNoticeCommentsProps) => {
  const { query, create, remove } = useGuardianNoticeComments({ recordId, userId, owner });
  const [replyId, setReplyId] = useState<number | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const targetRef = useRef<HTMLElement>(null);
  const [draft, setDraft] = useState('');
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const canWrite = !query.isError && query.data?.canWrite;
  const comments = query.data?.comments ?? [];
  const targetCommentId = commentId && comments.some((comment) => String(comment.id) === commentId) ? commentId : null;
  useEffect(() => {
    if (targetCommentId) targetRef.current?.scrollIntoView?.({ block: 'center' });
  }, [targetCommentId]);
  const reply = comments.find((item) => item.id === replyId && item.parentId == null);
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const content = draft.trim();
    if (!canWrite || !content || content.length > 500 || create.isPending) return;
    if (replyId !== null && !reply) {
      setReplyId(null);
      toast({ title: '원 댓글이 삭제되었어요.' });
      return;
    }
    create.mutate(
      { content, ...(owner && reply ? { parentId: reply.id } : {}) },
      {
        onSuccess: () => {
          setDraft('');
          setReplyId(null);
          requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: 'end' }));
        },
        onError: (error) =>
          toast({ title: commentErrorMessage(error, 'create', '댓글을 등록하지 못했어요. 다시 시도해 주세요.') }),
      }
    );
  };
  const handleDeleteConfirm = () => {
    if (deleteId === null || remove.isPending) return;
    if (!comments.some((item) => item.id === deleteId && item.canDelete)) {
      setDeleteId(null);
      toast({ title: '이미 삭제되었거나 삭제할 수 없는 댓글이에요.' });
      return;
    }
    remove.mutate(deleteId, {
      onSuccess: () => {
        if (!owner) return;
        toast({
          type: 'success',
          shape: 'rounded',
          position: 'bottom',
          nativeTitle: '댓글을 삭제했어요',
          title: '댓글을 삭제했어요',
        });
      },
      onError: (error) =>
        toast({ title: commentErrorMessage(error, 'delete', '댓글을 삭제하지 못했어요. 다시 시도해 주세요.') }),
    });
    setDeleteId(null);
  };
  return (
    <div className={pinInput ? 'flex min-h-0 flex-1 flex-col' : undefined}>
      <div className={pinInput ? 'min-h-0 flex-1 overflow-y-auto' : owner ? '' : 'min-h-0 flex-1 overflow-y-auto'}>
        {children}
        <section aria-label='댓글' className='border-line-100 flex flex-col gap-[18px] border-t-8 px-4 py-5'>
          <h2 className='body2-bold text-text-primary'>댓글{comments.length > 0 ? ` ${comments.length}` : ''}</h2>
          {query.isError ? (
            <>
              <p className='body2-regular text-text-secondary text-center'>
                {commentErrorMessage(query.error, 'load', '댓글을 불러오지 못했어요.')}
              </p>
              <button type='button' onClick={() => void query.refetch()}>
                댓글 다시 불러오기
              </button>
            </>
          ) : query.isPending && !pinInput ? (
            <p role='status'>댓글을 불러오는 중이에요.</p>
          ) : !comments.length ? (
            owner ? (
              <div className='flex flex-col items-center gap-1 px-4 text-center'>
                <p className='body1-bold text-text-primary'>아직 남긴 댓글이 없어요</p>
                <p className='body2-regular text-primitive-neutral-500'>첫 댓글을 남겨보세요.</p>
              </div>
            ) : (
              <p className='body2-regular text-text-tertiary py-5 text-center'>아직 댓글이 없어요.</p>
            )
          ) : null}
          {comments.map((comment) => (
            <article
              key={comment.id}
              ref={String(comment.id) === commentId ? targetRef : undefined}
              className={cn(
                'flex items-start gap-2.5',
                !pinInput && comment.parentId != null && 'ml-8',
                String(comment.id) === commentId && 'bg-bg-50'
              )}
            >
              {comment.parentId != null && (!pinInput || !comments.some((item) => item.id === comment.parentId)) && (
                <span className='caption1-regular text-text-tertiary'>
                  {comments.some((item) => item.id === comment.parentId) ? '↳' : '삭제된 댓글의 답글'}
                </span>
              )}
              <span
                aria-hidden='true'
                className={cn(
                  'caption1-semibold flex size-8 shrink-0 items-center justify-center rounded-full',
                  comment.isOwner
                    ? 'bg-primitive-orange-100 text-primitive-orange-400'
                    : 'bg-primitive-neutral-150 text-text-tertiary'
                )}
              >
                {comment.isOwner ? '원' : comment.authorName[0]}
              </span>
              <div className='flex min-w-0 flex-1 flex-col gap-1'>
                <div className='flex flex-wrap items-center gap-1.5'>
                  <h3 className='body2-bold text-text-primary break-all'>
                    {comment.authorName}
                    {!comment.isOwner ? ' 보호자' : ''}
                  </h3>
                  {comment.createdAt && (
                    <time className='caption1-regular text-text-tertiary'>
                      {formatKoreanAmPmTime(comment.createdAt)}
                    </time>
                  )}
                </div>
                <p
                  className={cn(
                    'body2-regular [overflow-wrap:anywhere] whitespace-pre-wrap',
                    owner ? 'text-primitive-neutral-800' : 'text-text-primary'
                  )}
                >
                  {comment.content}
                </p>
                {owner && canWrite && comment.parentId == null && (
                  <button
                    type='button'
                    className='caption1-regular text-text-caption self-end'
                    onClick={() => {
                      setReplyId(comment.id);
                      inputRef.current?.focus();
                    }}
                  >
                    답글
                  </button>
                )}
                {!query.isError && comment.canDelete && (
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
      {owner && canWrite && reply && (
        <button type='button' className='body2-regular px-4 py-2' onClick={() => setReplyId(null)}>
          {reply.authorName}님에게 답글 · 취소
        </button>
      )}
      {(query.data || pinInput) && (
        <form
          onSubmit={handleSubmit}
          className={cn(
            'border-line-150 bg-bg-0 flex shrink-0 gap-2 border-t px-4 pt-5',
            pinInput
              ? 'items-center pb-[calc(1.25rem+max(var(--safe-area-inset-bottom,0px),env(safe-area-inset-bottom,0px)))]'
              : 'items-end pb-5'
          )}
        >
          <textarea
            ref={inputRef}
            disabled={!canWrite}
            aria-label='댓글 달기'
            placeholder={canWrite ? '댓글 달기...' : '댓글을 작성할 수 없어요'}
            rows={1}
            maxLength={500}
            value={draft}
            readOnly={create.isPending}
            onChange={(event) => setDraft(event.target.value)}
            className='body2-semibold placeholder:text-text-tertiary field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-[22px] bg-[#f7f7f8] px-4 py-3'
          />
          <button
            type='submit'
            disabled={!canWrite || create.isPending || !draft.trim()}
            aria-label='댓글 보내기'
            className='bg-fill-primary-500 flex size-11 shrink-0 items-center justify-center rounded-full disabled:opacity-100'
          >
            <Image src='/images/notice-comment-up.svg' width={22} height={22} alt='' unoptimized />
          </button>
        </form>
      )}
      {owner ? (
        <ConfirmDialog
          isOpen={deleteId !== null}
          title='댓글을 삭제할까요?'
          description='삭제한 댓글은 다시 복구할 수 없어요.'
          cancelLabel='닫기'
          confirmLabel='삭제'
          onClose={() => setDeleteId(null)}
          onConfirm={handleDeleteConfirm}
        />
      ) : (
        <ReservationAlertDialog
          isOpen={deleteId !== null}
          title='댓글을 삭제할까요?'
          body='삭제한 댓글은 복구할 수 없어요.'
          cancelLabel='취소'
          confirmLabel='삭제하기'
          onClose={() => setDeleteId(null)}
          onConfirm={handleDeleteConfirm}
        />
      )}
    </div>
  );
};
