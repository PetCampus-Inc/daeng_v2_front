'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CompositionEvent,
} from 'react';
import { ActionButton, Textarea, TextareaInput } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

import { openConfirmAction } from '../lib/openConfirmAction';

import {
  countMemoCharacters,
  MEMO_INPUT_MAX_CONTENT_LENGTH,
  normalizeMemoContent,
  truncateMemoContent,
} from '@entities/memo';
import { BottomSheet } from '@shared/ui/bottom-sheet';

interface MemoEditSheetProps {
  isOpen: boolean;
  close: () => void;
  /** 이미 저장한 메모. 값이 있으면 수정 모드(입력창에 채워 열고 '메모 삭제'를 보여준다) */
  initialContent?: string;
  /** 저장 요청. 성공하면 true를 돌려주고, 시트는 저절로 닫힌다 */
  onSave: (content: string) => Promise<boolean>;
  /** 삭제 요청. 성공하면 true를 돌려주고, 시트는 저절로 닫힌다 */
  onDelete?: () => Promise<boolean>;
}

/**
 * 저장한 유치원 메모 입력·수정 바텀시트 (S-03, S-03 B)
 * 텍스트만 최대 100자. 비어 있으면 저장할 수 없고, 수정 모드에서는 아래 '메모 삭제'로 지울 수 있다.
 */
function MemoEditSheet({ isOpen, close, initialContent = '', onSave, onDelete }: MemoEditSheetProps) {
  const [content, setContent] = useState(initialContent);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isComposingRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const isEditMode = initialContent.length > 0;
  const characterCount = Math.min(countMemoCharacters(content), MEMO_INPUT_MAX_CONTENT_LENGTH);
  const canSave = normalizeMemoContent(content).length > 0 && !isSubmitting;

  /** 입력한 줄 수만큼 입력창 높이를 늘린다 */
  const fitTextareaHeight = useCallback((textarea: HTMLTextAreaElement) => {
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, []);

  /** 시트 본문은 열린 뒤에 그려지므로, 입력창이 붙는 순간에도 높이를 맞춘다(수정 모드에서 첫 줄만 보이는 문제 방지) */
  const handleTextareaRef = useCallback(
    (textarea: HTMLTextAreaElement | null) => {
      textareaRef.current = textarea;
      if (textarea) fitTextareaHeight(textarea);
    },
    [fitTextareaHeight]
  );

  useLayoutEffect(() => {
    if (textareaRef.current) fitTextareaHeight(textareaRef.current);
  }, [content, isOpen, fitTextareaHeight]);

  // 키보드가 올라오면 시트를 키보드 바로 위에 붙인다. vaul의 자동 위치 조정은 끄고(repositionInputs=false),
  // 눈에 보이는 화면(visualViewport)의 아래 끝에 맞춘다. iOS는 화면이 위로 밀려 있어도(offsetTop) 그만큼 빼야 틈이 안 생긴다.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!isOpen || !viewport) return;

    const syncKeyboardInset = () => {
      const sheet = sheetRef.current;
      if (!sheet) return;
      const keyboardInset = Math.max(window.innerHeight - viewport.height - viewport.offsetTop, 0);
      sheet.style.bottom = `${keyboardInset}px`;
    };

    viewport.addEventListener('resize', syncKeyboardInset);
    viewport.addEventListener('scroll', syncKeyboardInset);
    return () => {
      viewport.removeEventListener('resize', syncKeyboardInset);
      viewport.removeEventListener('scroll', syncKeyboardInset);
    };
  }, [isOpen]);

  const handleContentChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    // 한글 조합 중에는 글자를 자르지 않고, 조합이 끝나는 순간 100자로 맞춘다
    if (isComposingRef.current) {
      setContent(event.target.value);
      return;
    }
    setContent(truncateMemoContent(event.target.value, MEMO_INPUT_MAX_CONTENT_LENGTH));
  };

  const handleCompositionEnd = (event: CompositionEvent<HTMLTextAreaElement>) => {
    isComposingRef.current = false;
    setContent(truncateMemoContent(event.currentTarget.value, MEMO_INPUT_MAX_CONTENT_LENGTH));
  };

  const handleSaveClick = async () => {
    if (!canSave) return;

    setIsSubmitting(true);
    const isSaved = await onSave(normalizeMemoContent(content));
    setIsSubmitting(false);
    if (isSaved) close();
  };

  const handleDeleteClick = async () => {
    if (!onDelete || isSubmitting) return;

    const isConfirmed = await openConfirmAction({
      title: '메모를 삭제할까요?',
      description: '메모는 나중에 다시 추가할 수 있어요.',
      cancelLabel: '닫기',
      confirmLabel: '삭제하기',
    });
    if (!isConfirmed) return;

    setIsSubmitting(true);
    const isDeleted = await onDelete();
    setIsSubmitting(false);
    if (isDeleted) close();
  };

  return (
    <BottomSheet.Root open={isOpen} repositionInputs={false} onOpenChange={(open) => !open && close()}>
      <BottomSheet.Overlay className='z-overlay' />
      <BottomSheet.Body ref={sheetRef} className='z-modal overflow-hidden rounded-t-[24px]'>
        <BottomSheet.Handle className='bg-fill-secondary-400 mb-x4 h-1' />
        <BottomSheet.Header className='pr-x5'>
          <BottomSheet.Title>메모</BottomSheet.Title>
        </BottomSheet.Header>

        <div className='px-x4 py-x3'>
          <Textarea className='gap-x8 flex flex-col'>
            <TextareaInput
              ref={handleTextareaRef}
              rows={1}
              value={content}
              placeholder='이 유치원에 대한 메모를 남겨보세요.'
              className='h-auto min-h-6'
              onChange={handleContentChange}
              onCompositionStart={() => {
                isComposingRef.current = true;
              }}
              onCompositionEnd={handleCompositionEnd}
            />
            <p className='body2-regular text-text-caption text-right'>
              {characterCount}/{MEMO_INPUT_MAX_CONTENT_LENGTH}
            </p>
          </Textarea>
        </div>

        <div className={cn('flex flex-col', isEditMode ? 'px-x4 gap-x1' : 'p-x4')}>
          <ActionButton size='large' className='body1-bold' disabled={!canSave} onClick={handleSaveClick}>
            저장
          </ActionButton>
          {isEditMode && onDelete && (
            <button
              type='button'
              disabled={isSubmitting}
              // 삭제 글자색 Figma accents/red(#ff383c)는 디자인 토큰에 없다 (text-error는 #f03838로 다르다)
              className='label-semibold radius-r1 px-x2 cursor-pointer py-[14px] text-[#ff383c] disabled:opacity-50'
              onClick={handleDeleteClick}
            >
              메모 삭제
            </button>
          )}
        </div>
        <div
          aria-hidden
          className='h-[max(34px,var(--safe-area-inset-bottom,0px),env(safe-area-inset-bottom,0px))] shrink-0 bg-white'
        />
      </BottomSheet.Body>
    </BottomSheet.Root>
  );
}

export { MemoEditSheet };
export type { MemoEditSheetProps };
