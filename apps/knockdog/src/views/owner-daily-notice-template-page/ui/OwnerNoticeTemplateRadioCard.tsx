'use client';

import { Icon, RadioGroupItem } from '@knockdog/ui';

import type { OwnerNoticeTemplate } from '@entities/owner-notice-template';
import { ownerDailyNoticeTemplateContent } from '@views/owner-daily-notice-template-page/config/ownerDailyNoticeTemplateContent';

interface OwnerNoticeTemplateRadioCardProps {
  template: OwnerNoticeTemplate;
  onPreview: (template: OwnerNoticeTemplate) => void;
}

function OwnerNoticeTemplateRadioCard({ template, onPreview }: OwnerNoticeTemplateRadioCardProps) {
  return (
    <div className='border-line-200 flex items-start gap-3 border-b px-4 pt-5 pb-2 last:border-b-0'>
      <label htmlFor={template.id} className='flex min-h-20 min-w-0 flex-1 cursor-pointer items-start gap-3'>
        <span className='flex shrink-0 items-center p-[3px] [&>div]:space-x-0'>
          <RadioGroupItem value={template.id} id={template.id} />
        </span>
        <span className='flex min-w-0 flex-1 flex-col gap-1'>
          <span className='body1-medium text-text-primary line-clamp-1'>{template.title}</span>
          <span className='body2-regular text-text-secondary line-clamp-2'>{template.content}</span>
        </span>
      </label>
      <button
        type='button'
        aria-label={ownerDailyNoticeTemplateContent.previewLabel}
        className='flex size-6 shrink-0 items-center justify-center'
        onClick={() => onPreview(template)}
      >
        <Icon icon='ChevronRight' className='text-text-tertiary size-6' />
      </button>
    </div>
  );
}

export { OwnerNoticeTemplateRadioCard };
