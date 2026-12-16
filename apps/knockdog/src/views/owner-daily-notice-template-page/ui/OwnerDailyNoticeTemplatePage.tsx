'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import {
  ActionButton,
  Icon,
  RadioGroup,
} from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

import {
  saveLoadedNoticeTemplateContent,
  type OwnerNoticeTemplate,
  useOwnerNoticeTemplates,
} from '@entities/owner-notice-template';
import { ownerDailyNoticeTemplateContent } from '@views/owner-daily-notice-template-page/config/ownerDailyNoticeTemplateContent';
import { OwnerNoticeTemplateRadioCard } from '@views/owner-daily-notice-template-page/ui/OwnerNoticeTemplateRadioCard';
import { useExpiredNoticeDialog } from '@views/owner-daily-notice-write-page/lib/useExpiredNoticeDialog';

import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';
import { Header } from '@widgets/Header';

import { route } from '@shared/constants/route';
import { useNavigationResult, useStackNavigation } from '@shared/lib/bridge';
import { toast } from '@shared/ui/toast';
import { BottomCta } from '@shared/ui/bottom-cta';

/**
 * 원장 일과 탭 — 알림장 템플릿 목록
 */
function OwnerDailyNoticeTemplatePage() {
  const MAX_TEMPLATE_COUNT = 10;
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const noticeId = params?.id;
  const isExpired = searchParams.get('expired') === 'true';
  const { back, push } = useStackNavigation();
  const navResult = useNavigationResult<{ content: string }>();
  const {
    templates,
    selectedTemplateId,
    setSelectedTemplateId,
    hasTemplates,
    templateIds,
    isLoading,
  } = useOwnerNoticeTemplates();

  const hasSelection = Boolean(selectedTemplateId);
  const isLoadTemplateEnabled = hasTemplates && hasSelection;
  const [blockedTemplateCount, setBlockedTemplateCount] = useState<number | null>(null);
  const isAddBlocked = templates.length >= MAX_TEMPLATE_COUNT && blockedTemplateCount === templates.length;

  useExpiredNoticeDialog(isExpired, back);

  const handleCreateTemplateClick = () => {
    if (isExpired) return;
    if (!noticeId) return;
    if (templates.length >= MAX_TEMPLATE_COUNT) {
      if (!isAddBlocked) {
        toast({
          nativeTitle: ownerDailyNoticeTemplateContent.templateLimitToast,
          icon: 'info',
          title: (
            <div className='flex items-center gap-1'>
              <Icon icon='InfoLine' className='text-text-primary-inverse size-6 shrink-0' />
              <span className='body1-medium text-text-primary-inverse'>
                {ownerDailyNoticeTemplateContent.templateLimitToast}
              </span>
            </div>
          ),
        });
        setBlockedTemplateCount(templates.length);
      }
      return;
    }

    push({
      pathname: route.owner.daily.notice.template.create.root.replace('[id]', noticeId),
    });
  };

  const handlePreviewTemplate = (template: OwnerNoticeTemplate) => {
    if (isExpired) return;
    if (!noticeId) return;

    push({
      pathname: route.owner.daily.notice.template.detail.root
        .replace('[id]', noticeId)
        .replace('[templateId]', template.id),
    });
  };

  const handleLoadTemplateClick = () => {
    if (isExpired) return;
    const template = templates.find((item) => item.id === selectedTemplateId);

    if (!template || !noticeId) return;

    // remount 시 bridge 결과가 유실될 수 있어 noticeId 스코프 fallback을 항상 남김
    saveLoadedNoticeTemplateContent(noticeId, template.content);

    try {
      navResult.send({ content: template.content });
    } catch {
      // sessionStorage fallback already saved
    }

    back();
  };

  return (
    // `(stack)/layout` SafeArea가 이미 top/bottom inset + h-dvh 적용.
    // 여기서 h-dvh / safe-area를 또 넣으면 iOS에서 빈 상태가 아래로 쏠림.
    <div className='bg-bg-0 flex min-h-0 flex-1 flex-col'>
      <div className='bg-bg-0 shrink-0'>
        <Header className='bg-bg-0'>
          <Header.LeftSection>
            <Header.BackButton />
          </Header.LeftSection>
          <Header.Title>{ownerDailyNoticeTemplateContent.pageTitle}</Header.Title>
        </Header>
      </div>

      {isLoading ? (
        <DelayedLoadingSpinner isLoading={isLoading} layout='content' />
      ) : hasTemplates ? (
        <div className='bg-bg-0 flex min-h-0 flex-1 flex-col overflow-y-auto'>
          <RadioGroup
            key={templateIds || 'empty'}
            value={selectedTemplateId ?? ''}
            onValueChange={(value) => {
              if (!value) return;
              setSelectedTemplateId(value);
            }}
            className='gap-0'
          >
            {templates.map((template) => (
              <OwnerNoticeTemplateRadioCard
                key={template.id}
                template={template}
                onPreview={handlePreviewTemplate}
              />
            ))}
          </RadioGroup>
        </div>
      ) : (
        <div className='flex min-h-0 flex-1 flex-col items-center justify-center px-4 py-4'>
          <div className='flex w-full flex-col items-center gap-1 text-center'>
            <p className='h2-extrabold text-text-primary'>{ownerDailyNoticeTemplateContent.emptyTitle}</p>
            <p className='body1-regular text-primitive-neutral-500 whitespace-pre-line'>
              {ownerDailyNoticeTemplateContent.emptyDescription}
            </p>
          </div>
        </div>
      )}

      <BottomCta className='bg-bg-0 shrink-0'>
        <div className='flex gap-2 px-4 pt-5'>
          <ActionButton
            type='button'
            variant='secondaryLine'
            size='large'
            className={hasTemplates ? 'flex-1' : 'w-full'}
            disabled={isAddBlocked}
            onClick={handleCreateTemplateClick}
          >
            <Icon icon='Plus' className='size-5' />
            {hasTemplates
              ? ownerDailyNoticeTemplateContent.addTemplateLabel
              : ownerDailyNoticeTemplateContent.createTemplateLabel}
          </ActionButton>
          {hasTemplates ? (
            <ActionButton
              type='button'
              variant={isLoadTemplateEnabled ? 'primaryFill' : 'tertiaryFill'}
              size='large'
              className={cn(
                'flex-1',
                !hasSelection && 'disabled:!text-text-secondary-inverse data-[disabled]:!text-text-secondary-inverse'
              )}
              disabled={!isLoadTemplateEnabled}
              onClick={handleLoadTemplateClick}
            >
              {ownerDailyNoticeTemplateContent.loadTemplateLabel}
            </ActionButton>
          ) : null}
        </div>
      </BottomCta>
    </div>
  );
}

export { OwnerDailyNoticeTemplatePage };
