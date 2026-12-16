'use client';

import { cn } from '@knockdog/ui/lib';
import * as ToastPrimitive from '@radix-ui/react-toast';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { Icon } from '../icon';

interface ToastProviderProps extends ToastPrimitive.ToastProviderProps {
  className?: string;
}

function ToastProvider(props: ToastProviderProps) {
  const { swipeDirection = 'right', className, ...restProps } = props;

  return (
    <ToastPrimitive.Provider swipeDirection={swipeDirection} {...restProps}>
      <ToastPrimitive.Viewport className={cn('fixed z-toast flex flex-col', className)} hotkey={['F8']} />
      {props.children}
    </ToastPrimitive.Provider>
  );
}

const toastVariants = cva(
  [
    'bg-fill-secondary-700 text-text-primary-inverse body1-medium data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-10 data-[state=closed]:slide-out-to-top-10 p-3 shadow-[0_8px_20px_rgba(0,0,0,0.1)] data-[state=closed]:duration-300 data-[state=open]:duration-300',
    'data-[swipe=move]:translate-x-[var(--radix-toast-swipe-move-x)]',
    'data-[swipe=cancel]:translate-x-0 data-[swipe=cancel]:transition-transform',
    'data-[swipe=end]:translate-x-[calc(100%+var(--viewport-padding,0px))] data-[swipe=end]:transition-transform',
  ],
  {
    variants: {
      variant: {
        rounded: [
          'radius-r3',
          'mx-3',
          'block',
          // viewport(max-w-120) 기준 — 100vw면 데스크톱 웹에서 브라우저 전체 너비로 늘어남
          'w-[calc(100%-1.5rem)]',
        ],
        square: 'radius-r0 w-full',
      },
    },
    defaultVariants: {
      variant: 'square',
    },
  }
);

type ToastType = 'default' | 'success';

interface ToastProps extends Omit<ToastPrimitive.ToastProps, 'title' | 'type'> {
  className?: string;
  variant?: VariantProps<typeof toastVariants>['variant'];
  toastType?: ToastType;
  icon?: 'info';
  iconAccent?: boolean;
  title?: ReactNode;
  description?: string;
}

function Toast(props: ToastProps) {
  const { className, variant, toastType = 'default', icon, iconAccent, title, description, duration = 2000, ...restProps } = props;

  return (
    <ToastPrimitive.Root
      className={cn(
        toastVariants({ variant }),
        variant === 'rounded' && icon === 'info' && 'mx-4 w-[calc(100%-2rem)]',
        className
      )}
      duration={duration}
      {...restProps}
    >
      <div className='flex items-center gap-2'>
        {toastType === 'success' && <Icon icon='Check' className='text-text-primary-inverse size-6 shrink-0' />}
        {icon === 'info' && (
          <Icon
            icon='InfoLine'
            className={cn('size-5 shrink-0', iconAccent ? 'text-text-accent' : 'text-text-primary-inverse')}
            aria-hidden
          />
        )}
        <div className='min-w-0 flex-1'>
          {title && <ToastPrimitive.Title className='flex items-center'>{title}</ToastPrimitive.Title>}
          {description && (
            <ToastPrimitive.Description className='caption1-regular'>{description}</ToastPrimitive.Description>
          )}
        </div>
      </div>
    </ToastPrimitive.Root>
  );
}

export { Toast, ToastProvider };
export type { ToastProps, ToastProviderProps };
