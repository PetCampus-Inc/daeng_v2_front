'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { overlay } from 'overlay-kit';

import { ActionButton, Icon, TextField, TextFieldInput } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

import {
  useOwnerNoticeTemplateDetailQuery,
  useOwnerNoticeTemplateMutation,
} from '@entities/owner-notice-template';
import { useUserStore } from '@entities/user';
import { ownerDailyNoticeTemplateCreateContent } from '@views/owner-daily-notice-template-create-page/config/ownerDailyNoticeTemplateCreateContent';
import { TemplateContentTextarea } from '@views/owner-daily-notice-template-create-page/ui/TemplateContentTextarea';
import { useExpiredNoticeDialog } from '@views/owner-daily-notice-write-page/lib/useExpiredNoticeDialog';

import { Header } from '@widgets/Header';

import { openConfirmDialog, useStackNavigation } from '@shared/lib/bridge';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { useFocusScrollLock, useKeyboardAwareScrollHeight } from '@shared/lib/device';
import { toast } from '@shared/ui/toast';
import { BottomCta } from '@shared/ui/bottom-cta';

interface FieldLabelProps {
  label: string;
}

interface TemplateCreateFormState {
  title: string;
  content: string;
  initialTitle: string;
  initialContent: string;
}

function FieldLabel({ label }: FieldLabelProps) {
  return (
    <div className='body2-bold flex items-center gap-px'>
      <span className='text-text-primary'>{label}</span>
      <span className='text-text-accent'>*</span>
    </div>
  );
}

/**
 * 원장 일과 탭 — 알림장 템플릿 생성/수정
 */
function OwnerDailyNoticeTemplateCreatePage() {
  const searchParams = useSearchParams();
  const editingTemplateId = searchParams.get('templateId');
  const isExpired = searchParams.get('expired') === 'true';
  const { back } = useStackNavigation();
  const contentRef = useKeyboardAwareScrollHeight<HTMLDivElement>();
  const {
    fieldRef: titleFieldRef,
    handleFocus: handleTitleFocus,
    handleBlur: handleTitleBlur,
    handlePointerDown: handleTitlePointerDown,
  } = useFocusScrollLock<HTMLInputElement>();
  const userId = useUserStore((state) => state.user?.userId);
  const { createMutation, updateMutation } = useOwnerNoticeTemplateMutation();
  const { data: editingTemplate } = useOwnerNoticeTemplateDetailQuery({
    templateId: editingTemplateId ?? undefined,
    userId,
    enabled: Boolean(editingTemplateId) && !isExpired,
  });
  const [formState, setFormState] = useState<TemplateCreateFormState>({
    title: '',
    content: '',
    initialTitle: '',
    initialContent: '',
  });

  const { title, content, initialTitle, initialContent } = formState;
  const isSaving = createMutation.isPending || updateMutation.isPending;
  const isEditing = Boolean(editingTemplateId);

  useExpiredNoticeDialog(isExpired, back);

  useEffect(() => {
    if (isExpired || !editingTemplateId || !editingTemplate) return;

    const nextTitle = editingTemplate.title.slice(
      0,
      ownerDailyNoticeTemplateCreateContent.titleMaxLength
    );
    const nextContent = editingTemplate.content.slice(
      0,
      ownerDailyNoticeTemplateCreateContent.contentMaxLength
    );

    const timerId = window.setTimeout(() => {
      setFormState({
        title: nextTitle,
        content: nextContent,
        initialTitle: nextTitle,
        initialContent: nextContent,
      });
    }, 0);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [editingTemplate, editingTemplateId, isExpired]);

  const hasTitle = title.trim().length > 0;
  const hasContent = content.trim().length > 0;
  const isSaveEnabled = hasTitle && !isSaving;
  const hasDraft = title !== initialTitle || content !== initialContent;

  const handleBackClick = () => {
    if (isExpired) return;
    if (!hasDraft) {
      back();
      return;
    }

    const confirmCopy = {
      title: '저장하지 않고 나갈까요?',
      description: '지금 나가면 현재까지 쓴 내용이 사라져요.',
      cancelLabel: '닫기',
      confirmLabel: '나가기',
    };
    openConfirmDialog(confirmCopy).then((result) => {
      if (result.status === 'pending') return;

      if (result.status === 'resolved') {
        if (result.action === 'confirm') {
          back();
        }
        return;
      }

      overlay.open(({ isOpen, close }) => (
        <ConfirmDialog
          {...confirmCopy}
          isOpen={isOpen}
          onClose={close}
          onConfirm={() => {
            close();
            back();
          }}
        />
      ));
    });
  };

  const handleSaveClick = async () => {
    if (isExpired) return;
    if (!isSaveEnabled) return;
    if (!hasContent) {
      toast({
        nativeTitle: '본문을 작성해 주세요',
        icon: 'info',
        title: (
          <div className='flex items-center gap-1'>
            <Icon icon='InfoLine' className='text-text-primary-inverse size-6 shrink-0' />
            <span className='body1-medium text-text-primary-inverse'>본문을 작성해 주세요</span>
          </div>
        ),
      });
      return;
    }

    const input = {
      title: title.trim().slice(0, ownerDailyNoticeTemplateCreateContent.titleMaxLength),
      content: content.trim().slice(0, ownerDailyNoticeTemplateCreateContent.contentMaxLength),
    };

    try {
      if (editingTemplateId) {
        await updateMutation.mutateAsync({ templateId: editingTemplateId, input });
      } else {
        await createMutation.mutateAsync(input);
      }
      back();
    } catch {
      toast({
        nativeTitle: '템플릿을 저장하지 못했어요',
        titleParts: [
          { text: '템플릿', bold: true },
          { text: '을 저장하지 못했어요. 다시 시도해 주세요' },
        ],
        title: (
          <>
            <span className='body1-bold text-text-primary-inverse'>템플릿</span>
            <span className='text-text-primary-inverse'>을 저장하지 못했어요. 다시 시도해 주세요</span>
          </>
        ),
      });
    }
  };

  return (
    <div className='bg-bg-0 flex min-h-0 flex-1 flex-col overflow-hidden'>
      <div className='bg-bg-0 shrink-0'>
        <Header className='bg-bg-0'>
          <Header.LeftSection>
            {isEditing ? (
              <Header.CloseButton aria-label='닫기' onClick={handleBackClick} />
            ) : (
              <Header.BackButton onClick={handleBackClick} />
            )}
          </Header.LeftSection>
          <Header.Title>
            {isEditing
              ? ownerDailyNoticeTemplateCreateContent.editPageTitle
              : ownerDailyNoticeTemplateCreateContent.pageTitle}
          </Header.Title>
          {isEditing ? (
            <Header.RightSection>
              <button
                type='button'
                className={cn('body1-bold', isSaveEnabled ? 'text-primitive-neutral-500' : 'text-text-caption')}
                disabled={!isSaveEnabled}
                onClick={handleSaveClick}
              >
                {ownerDailyNoticeTemplateCreateContent.doneLabel}
              </button>
            </Header.RightSection>
          ) : null}
        </Header>
      </div>

      <div ref={contentRef} className='flex min-h-0 flex-1 flex-col overflow-hidden px-4'>
        <section className='flex shrink-0 flex-col gap-2 py-4'>
          <FieldLabel label={ownerDailyNoticeTemplateCreateContent.titleSectionLabel} />
          <TextField variant='default' className='h-x13 focus-within:!border-line-200'>
            <TextFieldInput
              ref={titleFieldRef}
              value={title}
              maxLength={ownerDailyNoticeTemplateCreateContent.titleMaxLength}
              placeholder={ownerDailyNoticeTemplateCreateContent.titlePlaceholder}
              onChange={(event) =>
                setFormState((prev) => ({
                  ...prev,
                  title: event.target.value,
                }))
              }
              onPointerDown={handleTitlePointerDown}
              onFocus={handleTitleFocus}
              onBlur={handleTitleBlur}
            />
          </TextField>
        </section>

        <section className='flex min-h-0 flex-1 flex-col pb-4 [&>div]:min-h-0 [&>div]:flex-1 [&>div]:h-full'>
          <TemplateContentTextarea
            value={content}
            maxLength={ownerDailyNoticeTemplateCreateContent.contentMaxLength}
            placeholder={ownerDailyNoticeTemplateCreateContent.contentPlaceholder}
            onChange={(value) =>
              setFormState((prev) => ({
                ...prev,
                content: value,
              }))
            }
          />
        </section>

        {isEditing ? null : (
          <BottomCta className='bg-bg-0 shrink-0'>
            <div className='pt-5'>
              <ActionButton
                type='button'
                variant='primaryFill'
                size='large'
                className='w-full'
                disabled={!isSaveEnabled}
                onClick={handleSaveClick}
              >
                {ownerDailyNoticeTemplateCreateContent.createButtonLabel}
              </ActionButton>
            </div>
          </BottomCta>
        )}
      </div>
    </div>
  );
}

export { OwnerDailyNoticeTemplateCreatePage };
