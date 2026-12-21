'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { overlay } from 'overlay-kit';

import { Icon } from '@knockdog/ui';

import {
  useOwnerNoticeTemplateDetailQuery,
  useOwnerNoticeTemplateMutation,
} from '@entities/owner-notice-template';
import { useUserStore } from '@entities/user';
import { ownerDailyNoticeTemplateDetailContent } from '@views/owner-daily-notice-template-detail-page/config/ownerDailyNoticeTemplateDetailContent';
import {
  useExpiredNoticeDialog,
  useReturnToOwnerDailyToday,
} from '@views/owner-daily-notice-write-page/lib/useExpiredNoticeDialog';

import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';
import { Header } from '@widgets/Header';

import { route } from '@shared/constants/route';
import { openConfirmDialog, useStackNavigation } from '@shared/lib/bridge';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { toast } from '@shared/ui/toast';

interface FieldLabelProps {
  label: string;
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
 * 원장 일과 탭 — 알림장 템플릿 상세
 */
function OwnerDailyNoticeTemplateDetailPage() {
  const params = useParams<{ id: string; templateId: string }>();
  const searchParams = useSearchParams();
  const noticeId = params?.id;
  const templateId = params?.templateId;
  const isExpired = searchParams.get('expired') === 'true';
  const userId = useUserStore((state) => state.user?.userId);
  const { back, push } = useStackNavigation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { deleteMutation } = useOwnerNoticeTemplateMutation();
  const { data: template, isLoading } = useOwnerNoticeTemplateDetailQuery({
    templateId,
    userId,
    enabled: Boolean(templateId) && !isExpired,
  });

  const returnToToday = useReturnToOwnerDailyToday();
  useExpiredNoticeDialog(isExpired, returnToToday);

  const handleDeleteClick = () => {
    setIsMenuOpen(false);
    if (isExpired) return;
    if (!templateId) return;

    const confirmCopy = {
      title: ownerDailyNoticeTemplateDetailContent.deleteDialogTitle,
      description: ownerDailyNoticeTemplateDetailContent.deleteDialogDescription,
      cancelLabel: ownerDailyNoticeTemplateDetailContent.deleteDialogCloseLabel,
      confirmLabel: ownerDailyNoticeTemplateDetailContent.deleteDialogConfirmLabel,
    };
    const deleteTemplate = async () => {
      try {
        await deleteMutation.mutateAsync(templateId);
        toast({
          type: 'success',
          shape: 'rounded',
          position: 'bottom',
          nativeTitle: ownerDailyNoticeTemplateDetailContent.deletedToast,
          title: ownerDailyNoticeTemplateDetailContent.deletedToast,
        });
        back();
      } catch {
        toast({
          nativeTitle: '템플릿을 삭제하지 못했어요',
          titleParts: [
            { text: '템플릿', bold: true },
            { text: '을 삭제하지 못했어요. 다시 시도해 주세요' },
          ],
          title: (
            <>
              <span className='body1-bold text-text-primary-inverse'>템플릿</span>
              <span className='text-text-primary-inverse'>을 삭제하지 못했어요. 다시 시도해 주세요</span>
            </>
          ),
        });
      }
    };
    openConfirmDialog(confirmCopy).then((result) => {
      if (result.status === 'resolved') {
        if (result.action === 'confirm') void deleteTemplate();
        return;
      }
      if (result.status === 'pending') return;

      overlay.open(({ isOpen, close }) => (
        <ConfirmDialog
          {...confirmCopy}
          isOpen={isOpen}
          onClose={close}
          onConfirm={() => {
            close();
            deleteTemplate();
          }}
        />
      ));
    });
  };

  const handleEditClick = () => {
    setIsMenuOpen(false);
    if (isExpired) return;
    if (!noticeId || !templateId) return;

    push({
      pathname: route.owner.daily.notice.template.create.root.replace('[id]', noticeId),
      query: { templateId },
    });
  };

  if (isLoading) {
    return (
      <div className='bg-bg-50 flex min-h-0 flex-1 flex-col'>
        <Header className='bg-bg-50'>
          <Header.LeftSection>
            <Header.BackButton />
          </Header.LeftSection>
          <Header.Title>{ownerDailyNoticeTemplateDetailContent.pageTitle}</Header.Title>
        </Header>
        <DelayedLoadingSpinner isLoading={isLoading} layout='content' />
      </div>
    );
  }

  if (!template) {
    return (
      <div className='bg-bg-50 flex min-h-0 flex-1 flex-col'>
        <Header className='bg-bg-50'>
          <Header.LeftSection>
            <Header.BackButton />
          </Header.LeftSection>
          <Header.Title>{ownerDailyNoticeTemplateDetailContent.pageTitle}</Header.Title>
        </Header>
        <div className='flex flex-1 items-center justify-center px-4'>
          <p className='body1-regular text-text-secondary'>템플릿을 찾을 수 없어요</p>
        </div>
      </div>
    );
  }

  return (
    <div className='bg-bg-0 flex min-h-0 flex-1 flex-col'>
      <div className='relative shrink-0'>
        <Header>
          <Header.LeftSection>
            <Header.BackButton />
          </Header.LeftSection>
          <Header.Title>{ownerDailyNoticeTemplateDetailContent.pageTitle}</Header.Title>
          <Header.RightSection>
            <Header.MenuButton
              aria-label='더보기'
              aria-expanded={isMenuOpen}
              onClick={() => setIsMenuOpen((open) => !open)}
            />
          </Header.RightSection>
        </Header>
        {isMenuOpen ? (
          <>
            <button
              type='button'
              aria-label='메뉴 닫기'
              className='fixed inset-0 z-20'
              onClick={() => setIsMenuOpen(false)}
            />
            <div className='bg-bg-0 border-line-200 radius-r2 absolute top-[58px] right-4 z-30 flex w-[120px] flex-col gap-4 border p-3'>
              <button
                type='button'
                className='body2-semibold text-text-primary flex items-center justify-between'
                onClick={handleEditClick}
              >
                {ownerDailyNoticeTemplateDetailContent.editButtonLabel}
                <Icon icon='Edit' className='size-4' />
              </button>
              <button
                type='button'
                className='body2-semibold text-error flex items-center justify-between'
                disabled={deleteMutation.isPending}
                onClick={handleDeleteClick}
              >
                {ownerDailyNoticeTemplateDetailContent.deleteButtonLabel}
                <Icon icon='Trash' className='text-error size-4' />
              </button>
            </div>
          </>
        ) : null}
      </div>

      <div className='flex min-h-0 flex-1 flex-col px-4'>
        <section className='flex shrink-0 flex-col gap-2 py-3'>
          <FieldLabel label={ownerDailyNoticeTemplateDetailContent.titleSectionLabel} />
          <div className='bg-fill-secondary-50 border-line-200 radius-r2 flex items-center border px-4 py-3'>
            <p className='body1-regular text-text-secondary'>{template.title}</p>
          </div>
        </section>

        <section className='flex min-h-0 flex-1 flex-col py-3'>
          <div className='bg-fill-secondary-50 border-line-200 radius-r2 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain border px-4 py-3'>
            <p className='body1-regular text-text-secondary whitespace-pre-wrap'>{template.content}</p>
          </div>
        </section>
      </div>
    </div>
  );
}

export { OwnerDailyNoticeTemplateDetailPage };
