'use client';

import {
  autoUpdate,
  flip,
  FloatingFocusManager,
  offset,
  shift,
  useClick,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
} from '@floating-ui/react';
import { Icon } from '@knockdog/ui';
import { useState, type MouseEvent } from 'react';
import { RemoveScroll } from 'react-remove-scroll';

import { ownerKindergartenNewsContent } from '@views/owner-kindergarten-news-page/config/ownerKindergartenNewsContent';
import {
  openOwnerKindergartenNewsDeleteDialog,
  showOwnerKindergartenNewsDeleteSuccessToast,
} from '@views/owner-kindergarten-news-page/ui/OwnerKindergartenNewsDeleteDialog';
import { useNativeBackToClose, useStackNavigation } from '@shared/lib/bridge';
import { route } from '@shared/constants/route';

interface OwnerKindergartenNewsMoreMenuProps {
  newsId: string;
  isAnnouncement: boolean;
  isNoticePending: boolean;
  onNoticeClick: () => void;
  onDelete: (newsId: string) => Promise<boolean>;
  onEdited: () => void;
}

function OwnerKindergartenNewsMoreMenu({
  newsId,
  isAnnouncement,
  isNoticePending,
  onNoticeClick,
  onDelete,
  onEdited,
}: OwnerKindergartenNewsMoreMenuProps) {
  const { list } = ownerKindergartenNewsContent;
  const { pushForResult } = useStackNavigation();
  const [isOpen, setIsOpen] = useState(false);

  const { refs, floatingStyles, context } = useFloating({
    placement: 'bottom-end',
    open: isOpen,
    onOpenChange: setIsOpen,
    middleware: [offset(4), flip(), shift({ padding: 16 })],
    whileElementsMounted: autoUpdate,
  });

  const { getReferenceProps, getFloatingProps } = useInteractions([
    useClick(context),
    useDismiss(context, {
      outsidePress: true,
      outsidePressEvent: 'pointerdown',
    }),
    useRole(context, { role: 'menu' }),
  ]);

  useNativeBackToClose(isOpen, () => setIsOpen(false));

  const handleEditClick = (event: MouseEvent) => {
    event.stopPropagation();
    setIsOpen(false);
    void pushForResult<boolean>(
      { pathname: route.owner.news.edit.root.replace('[id]', newsId) },
      30 * 60 * 1000
    ).then((updated) => {
      if (updated) onEdited();
    }).catch((error: unknown) => {
      console.error('소식 수정 결과를 받지 못했어요.', error);
    });
  };

  const handleDeleteClick = (event: MouseEvent) => {
    event.stopPropagation();
    setIsOpen(false);
    openOwnerKindergartenNewsDeleteDialog(async () => {
      if (await onDelete(newsId)) showOwnerKindergartenNewsDeleteSuccessToast();
    });
  };

  return (
    <>
      <button
        ref={refs.setReference}
        {...getReferenceProps({
          onClick: (event: MouseEvent) => {
            event.stopPropagation();
          },
        })}
        type='button'
        aria-label={list.moreAriaLabel}
        data-demo-blocked
        aria-expanded={isOpen}
        className='inline-flex size-6 shrink-0 items-center justify-center'
      >
        <Icon
          icon='More'
          className='text-primitive-neutral-1000 size-6'
        />
      </button>

      {isOpen ? (
        <RemoveScroll forwardProps>
          <FloatingFocusManager context={context} modal={false}>
            <div
              ref={refs.setFloating}
              style={floatingStyles}
              {...getFloatingProps({
                onClick: (event: MouseEvent) => {
                  event.stopPropagation();
                },
              })}
              className='border-line-200 bg-bg-0 radius-r2 z-999 flex w-[120px] flex-col gap-4 border p-3 shadow-sm'
              onClick={(event) => {
                event.stopPropagation();
              }}
            >
              <button
                type='button'
                role='menuitem'
                className='body2-semibold text-text-primary flex w-full items-center justify-between'
                onClick={handleEditClick}
              >
                {list.editLabel}
                {/* eslint-disable-next-line @next/next/no-img-element -- Figma 메뉴 아이콘 */}
                <img src='/images/ico_owner_kindergarten_news_menu_edit.svg' alt='' width={16} height={16} />
              </button>
              <button
                type='button'
                role='menuitem'
                disabled={isNoticePending}
                className='body2-semibold text-text-primary flex w-full items-center justify-between disabled:opacity-50'
                onClick={() => {
                  setIsOpen(false);
                  onNoticeClick();
                }}
              >
                {isAnnouncement ? list.unpinLabel : list.pinLabel}
                {/* eslint-disable-next-line @next/next/no-img-element -- Figma 메뉴 아이콘 */}
                <img src='/images/ico_owner_kindergarten_news_menu_pin.svg' alt='' width={14} height={14} />
              </button>
              <button
                type='button'
                role='menuitem'
                className='body2-semibold text-error flex w-full items-center justify-between'
                onClick={handleDeleteClick}
              >
                {list.deleteLabel}
                <Icon icon='Trash' className='text-error size-4' />
              </button>
            </div>
          </FloatingFocusManager>
        </RemoveScroll>
      ) : null}
    </>
  );
}

export { OwnerKindergartenNewsMoreMenu };
