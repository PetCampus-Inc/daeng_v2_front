'use client';

import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import { Icon, Toast, ToastProvider } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';
import type { Store } from '../model/types';
import type { ToastPosition, ToastShape, ToastType } from '@knockdog/bridge-core';
import { getPositionClassName } from '../lib/position-styles';

type ToastContainerProps = {
  store: Store;
  position?: ToastPosition;
  viewportClassName?: string;
};

const ANIMATION_DURATION = 300; // Radix Toast 애니메이션 시간

function ToastItem({
  id,
  title,
  description,
  duration,
  className,
  shape,
  type,
  icon,
  open,
  onDismiss,
  onRemove,
  action,
}: {
  id: string;
  title?: ReactNode;
  description?: string;
  duration: number;
  className?: string;
  shape?: ToastShape;
  type?: ToastType;
  icon?: import('@knockdog/bridge-core').ToastIcon;
  open: boolean;
  onDismiss: (id: string) => void;
  onRemove: (id: string) => void;
  action?: import('../model/types').ToastItem['action'];
}) {
  const handleDismissWithRemove = (toastId: string) => {
    onDismiss(toastId);
    setTimeout(() => onRemove(toastId), ANIMATION_DURATION);
  };

  return (
    <Toast
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) handleDismissWithRemove(id);
      }}
      duration={duration}
      title={action ? (
        <span className='gap-x2 flex w-full items-center justify-between'>
          <span>{title}</span>
          <button
            type='button'
            className={cn('body2-semibold shrink-0 px-2 text-primitive-neutral-300', action.className)}
            onClick={() => {
              handleDismissWithRemove(id);
              action.onSelect();
            }}
          >
            {action.label}
          </button>
        </span>
      ) : icon === 'info' ? (
        <span className='flex min-w-0 items-center gap-2'>
          <Icon icon='InfoLine' className='text-text-primary-inverse size-5 shrink-0' />
          <span className='min-w-0 flex-1'>{title}</span>
        </span>
      ) : (
        title
      )}
      description={description}
      className={className}
      variant={shape}
      toastType={type}
    />
  );
}

export function ToastContainer({ store, position = 'bottom', viewportClassName }: ToastContainerProps) {
  const items = useStore(store, (state) => state.items);
  const dismiss = useStore(store, (state) => state.dismiss);
  const remove = useStore(store, (state) => state.remove);

  // position을 className으로 변환, viewportClassName이 있으면 그게 우선
  const positionClassName = getPositionClassName(position);
  const finalClassName = viewportClassName || positionClassName;

  return (
    <ToastProvider className={finalClassName}>
      {items.map((item) => (
        <ToastItem key={item.id} {...item} onDismiss={dismiss} onRemove={remove} />
      ))}
    </ToastProvider>
  );
}
