import { useState, type ReactNode } from 'react';
import Image from 'next/image';
import { BottomSheet } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';

interface NeighborSheetProps {
  title: string;
  headingIcon?: ReactNode;
  description?: ReactNode;
  titleClassName?: string;
  children: ReactNode;
  isPending?: boolean;
  layout?: 'entry' | 'bubble' | 'received' | 'compose';
  onClose: () => void;
}

const NeighborSheet = ({
  title,
  headingIcon,
  description,
  titleClassName,
  children,
  isPending,
  layout = 'bubble',
  onClose,
}: NeighborSheetProps) => (
  <BottomSheet.Root
    open
    dismissible={!isPending}
    onOpenChange={(open) => {
      if (!open) onClose();
    }}
  >
    <BottomSheet.Portal>
      <BottomSheet.Overlay className='z-overlay bg-[rgba(15,20,26,0.7)] data-[vaul-keyboard-open=true]:opacity-0!' />
      <BottomSheet.Body className='group/neighbor-sheet z-modal mx-auto max-w-120 overflow-y-auto rounded-t-[20px]'>
        <BottomSheet.Handle
          className={cn(
            'bg-primitive-neutral-300 mt-2 h-1 w-10',
            layout === 'received' ? 'mb-4' : 'mb-5',
            'group-data-[vaul-keyboard-compact]/neighbor-sheet:mt-1 group-data-[vaul-keyboard-compact]/neighbor-sheet:mb-0'
          )}
        />
        <BottomSheet.Header
          className={cn(
            'flex-col items-start gap-1 px-6 pt-8 pb-4',
            layout === 'entry' && 'pt-[22px] pb-5',
            layout === 'entry' && headingIcon && 'gap-1.5 pt-5 pb-0',
            layout !== 'entry' && 'py-[14px] pr-5',
            (layout === 'compose' || layout === 'bubble') && 'mt-4',
            headingIcon && 'items-center text-center',
            'group-data-[vaul-keyboard-compact]/neighbor-sheet:mt-0 group-data-[vaul-keyboard-compact]/neighbor-sheet:gap-0 group-data-[vaul-keyboard-compact]/neighbor-sheet:py-1'
          )}
        >
          {headingIcon}
          <BottomSheet.Title className={cn(!headingIcon && 'text-xl! leading-7! tracking-[-0.4px]!', titleClassName)}>
            {title}
          </BottomSheet.Title>
          {description && (
            <p
              className={cn(
                'text-text-secondary whitespace-pre-line',
                layout === 'entry' ? 'body2-regular' : 'body1-regular'
              )}
            >
              {description}
            </p>
          )}
        </BottomSheet.Header>
        <BottomSheet.Content
          padded={false}
          className={cn(
            'px-4 pt-4 pb-[calc(2.5rem+var(--safe-area-inset-bottom,0px))]',
            layout === 'entry' && 'pt-0 pb-[max(2rem,var(--safe-area-inset-bottom,0px))]',
            layout === 'entry' && headingIcon && 'pt-5 pb-[max(34px,var(--safe-area-inset-bottom,0px))]',
            layout === 'received' && 'pb-[calc(1.25rem+var(--safe-area-inset-bottom,0px))]',
            (layout === 'bubble' || layout === 'compose') && 'pb-[calc(4rem+var(--safe-area-inset-bottom,0px))]',
            'group-data-[vaul-keyboard-compact]/neighbor-sheet:pt-0 group-data-[vaul-keyboard-compact]/neighbor-sheet:pb-1 group-data-[vaul-keyboard-open=true]/neighbor-sheet:pb-4'
          )}
        >
          {children}
        </BottomSheet.Content>
      </BottomSheet.Body>
    </BottomSheet.Portal>
  </BottomSheet.Root>
);

interface NeighborPhotoProps {
  src?: string | null;
  isPrivate?: boolean;
  shape?: 'circle' | 'pin';
  className?: string;
}

const NeighborPhoto = ({ src, isPrivate, shape = 'circle', className }: NeighborPhotoProps) => {
  const [failedSource, setFailedSource] = useState<string>();
  const photoClass = cn('size-11 shrink-0 bg-bg-50', shape === 'pin' ? 'rounded-[16px]' : 'rounded-full', className);
  // 비공개 멍이웃은 사진 없는 경우와 같은 모양으로 보여준다
  if (!src || failedSource === src || isPrivate) {
    return (
      <span aria-hidden className={cn(photoClass, 'grid place-items-center')}>
        <Image alt='' src='/images/dog-neighbors-photo-empty.svg' width={20} height={17.3335} unoptimized />
      </span>
    );
  }
  return (
    <Image
      alt=''
      src={src}
      width={52}
      height={52}
      unoptimized
      className={cn(photoClass, 'object-cover')}
      onError={() => setFailedSource(src)}
    />
  );
};

export { NeighborPhoto, NeighborSheet };
