'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon, SwiperRoot, SwiperSlideItem } from '@knockdog/ui';
import { RemoveScroll } from 'react-remove-scroll';

import { ownerKindergartenNewsContent } from '@views/owner-kindergarten-news-page/config/ownerKindergartenNewsContent';
import { ZoomableAlbumPhoto } from '@views/owner-album-page/ui/ZoomableAlbumPhoto';
import { useNativeBackToClose } from '@shared/lib/bridge';
import { useSaveImage } from '@shared/lib/media';
import { AlbumImage } from '@shared/ui/album-image';
import { toast } from '@shared/ui/toast';
import { Header } from '@widgets/Header';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface OwnerKindergartenNewsImageViewerProps {
  isOpen: boolean;
  close: () => void;
  imageUrls: string[];
  initialIndex?: number;
}

function showSaveSuccessToast() {
  const { imageViewer } = ownerKindergartenNewsContent;

  toast({
    type: 'success',
    nativeTitle: imageViewer.saveSuccessToast.nativeTitle,
    title: imageViewer.saveSuccessToast.nativeTitle,
    duration: 3000,
  });
}

function showSaveFailedToast() {
  const { imageViewer } = ownerKindergartenNewsContent;

  toast({
    nativeTitle: imageViewer.saveFailedToast.nativeTitle,
    title: imageViewer.saveFailedToast.nativeTitle,
    icon: 'info',
  });
}

/**
 * 소식 상세 첨부 이미지 뷰어
 * - Close → 상세로 복귀 (오버레이라 스크롤 위치 유지)
 * - 좌우 스와이프(루프 없음), 핀치 줌, 하단 썸네일
 * - 저장 → OS 저장 + 토스트
 */
function OwnerKindergartenNewsImageViewer({
  isOpen,
  close,
  imageUrls,
  initialIndex = 0,
}: OwnerKindergartenNewsImageViewerProps) {
  const { detail, imageViewer } = ownerKindergartenNewsContent;
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [isSaving, setIsSaving] = useState(false);
  const thumbnailRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isSaveInFlightRef = useRef(false);
  const saveImage = useSaveImage();

  const currentUrl = imageUrls[activeIndex];
  const current = activeIndex + 1;
  const total = imageUrls.length;

  useNativeBackToClose(isOpen, close);

  useLayoutEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const firstFocusable = dialogRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    firstFocusable?.focus();

    return () => {
      previousFocusRef.current?.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setActiveIndex(Math.min(Math.max(initialIndex, 0), Math.max(imageUrls.length - 1, 0)));
  }, [imageUrls.length, initialIndex, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (imageUrls.length === 0) {
      close();
      return;
    }
    setActiveIndex((prev) => Math.min(prev, imageUrls.length - 1));
  }, [close, imageUrls.length, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    thumbnailRefs.current[activeIndex]?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [activeIndex, isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        return;
      }

      if (event.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev > 0 ? prev - 1 : prev));
        return;
      }

      if (event.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev < imageUrls.length - 1 ? prev + 1 : prev));
        return;
      }

      if (event.key !== 'Tab') return;

      const container = dialogRef.current;
      if (!container) return;

      const focusable = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
        return;
      }

      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [close, imageUrls.length, isOpen]);

  const handleSlideChange = useCallback((index: number) => {
    setActiveIndex((prev) => (prev === index ? prev : index));
  }, []);

  const handleThumbnailClick = useCallback((index: number) => {
    setActiveIndex((prev) => (prev === index ? prev : index));
  }, []);

  const handleSwipeEdge = useCallback(
    (direction: 'prev' | 'next') => {
      setActiveIndex((prev) => {
        if (direction === 'prev') return prev > 0 ? prev - 1 : prev;
        return prev < imageUrls.length - 1 ? prev + 1 : prev;
      });
    },
    [imageUrls.length]
  );

  const handleSaveClick = useCallback(async () => {
    if (!currentUrl || isSaveInFlightRef.current || isSaving) return;

    isSaveInFlightRef.current = true;
    setIsSaving(true);

    try {
      const saved = await saveImage({
        url: currentUrl,
        fileName: `kindergarten-news-${Date.now()}.jpg`,
      });

      if (saved) {
        showSaveSuccessToast();
        return;
      }

      showSaveFailedToast();
    } catch {
      showSaveFailedToast();
    } finally {
      isSaveInFlightRef.current = false;
      setIsSaving(false);
    }
  }, [currentUrl, isSaving, saveImage]);

  if (!isOpen || !currentUrl || imageUrls.length === 0) return null;

  return (
    <RemoveScroll forwardProps>
      <div
        ref={dialogRef}
        role='dialog'
        aria-modal='true'
        aria-label={detail.imageViewerAriaLabel}
        className='bg-bg-50 z-modal fixed inset-0 flex flex-col'
      >
        <div className='bg-bg-0 z-20 shrink-0 pt-(--safe-area-inset-top,0px)'>
          <Header className='pl-4!' innerClassName='gap-x-1'>
            <Header.LeftSection>
              <Header.CloseButton onClick={close} aria-label={imageViewer.closeAriaLabel} />
            </Header.LeftSection>
            <Header.Title>{imageViewer.title}</Header.Title>
            <Header.RightSection>
              <button
                type='button'
                onClick={() => {
                  void handleSaveClick();
                }}
                disabled={isSaving}
                aria-label={imageViewer.saveAriaLabel}
                data-demo-blocked
                className='inline-flex size-6 items-center justify-center disabled:opacity-50'
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- Figma 사진 저장 아이콘 */}
                <img src='/images/ico_owner_kindergarten_news_download.svg' alt='' width={24} height={24} />
              </button>
            </Header.RightSection>
          </Header>
        </div>

        <div className='bg-bg-50 relative min-h-0 flex-1 overflow-hidden'>
          <SwiperRoot
            className='absolute inset-0 h-full w-full [&>div]:h-full'
            loop={false}
            initialIndex={activeIndex}
            onSlideChange={handleSlideChange}
          >
            {imageUrls.map((url, index) => {
              const shouldMount = Math.abs(index - activeIndex) <= 1;

              return (
                <SwiperSlideItem key={`${url}-${index}`} className='h-full'>
                  {shouldMount ? (
                    <ZoomableAlbumPhoto
                      src={url}
                      fullWidth
                      isActive={index === activeIndex}
                      onSwipeEdge={handleSwipeEdge}
                      canSwipePrev={activeIndex > 0}
                      canSwipeNext={activeIndex < imageUrls.length - 1}
                    />
                  ) : (
                    <div className='bg-bg-50 h-full w-full' aria-hidden='true' />
                  )}
                </SwiperSlideItem>
              );
            })}
          </SwiperRoot>
        </div>

        <div className='bg-bg-0 z-20 shrink-0 pb-(--safe-area-inset-bottom,0px)'>
          <div className='scrollbar-hide flex gap-2 overflow-x-auto px-4 pt-5 pb-3'>
            {imageUrls.map((url, index) => {
              const isSelected = index === activeIndex;

              return (
                <button
                  key={`thumb-${url}-${index}`}
                  ref={(node) => {
                    thumbnailRefs.current[index] = node;
                  }}
                  type='button'
                  onClick={() => handleThumbnailClick(index)}
                  aria-label={detail.imageAriaLabel
                    .replace('{index}', String(index + 1))
                    .replace('{total}', String(total))}
                  aria-current={isSelected}
                  className={`bg-bg-50 radius-r2 relative size-[60px] shrink-0 overflow-hidden ${
                    isSelected ? 'border-line-accent border-2' : ''
                  }`}
                >
                  <AlbumImage
                    src={url}
                    className='absolute inset-0'
                    optimize
                    sizes='60px'
                    loading={Math.abs(index - activeIndex) <= 4 ? 'eager' : 'lazy'}
                  />
                </button>
              );
            })}
          </div>
          <p className='label-medium text-text-secondary flex items-center justify-center gap-2 pb-5'>
            <Icon icon='AlbumNav' className='size-4' aria-hidden />
            {current}/{total}
          </p>
        </div>
      </div>
    </RemoveScroll>
  );
}

export { OwnerKindergartenNewsImageViewer };
