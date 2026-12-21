'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ActionButton, Divider, Icon } from '@knockdog/ui';
import { cn } from '@knockdog/ui/lib';
import { useParams } from 'next/navigation';

import {
  resolveSchoolReviewImages,
  toLocalReviewPhoto,
  uploadSchoolReviewPhotos,
  type ReviewPhotoSource as ReviewPhoto,
} from '@views/write-review-page/lib/uploadSchoolReviewImages';
import { WriteReviewComplete } from '@views/write-review-page/ui/WriteReviewComplete';

import { Header } from '@widgets/Header';
import { useKindergartenMainQuery } from '@features/kindergarten-main';
import { useManagedKindergarten } from '@features/role-conversion';
import {
  saveKnockdogReviewEdit,
  markWrittenKindergartenReview,
  useSchoolReviewDetailQuery,
  useCreateSchoolReview,
  useKnockdogReviews,
  useUpdateSchoolReview,
} from '@features/review';
import { kindergartenQueries, type Kindergarten } from '@entities/kindergarten';
import { parseSchoolId, postReviewSchool } from '@entities/review';
import { useBasePoint } from '@entities/user';
import { openConfirmDialog, useNativeBackHandler, useStackNavigation } from '@shared/lib/bridge';
import { useImagePicker } from '@shared/lib/media';
import { openUnsavedExitDialog } from '@shared/lib/openUnsavedExitDialog';
import { resolvePublicImageSrc } from '@shared/lib/utils';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { Skeleton } from '@shared/ui/skeleton';
import { ActionLoadingOverlay } from '@shared/ui/loading-spinner';
import { toast } from '@shared/ui/toast';
import { BottomCta } from '@shared/ui/bottom-cta';

const FALLBACK_COORD = { lng: 126.883439, lat: 37.511281 };
const MAX_REVIEW_LENGTH = 2000;
const MAX_PHOTO_COUNT = 10;
const SCROLLBAR_THUMB_WIDTH = 50;

const REVIEW_PLACEHOLDER = '유치원 이용에 대한 경험과 팁을 작성해 주세요. 적절하지 않은 내용은 삭제될 수 있어요.';
const REVIEW_NOTICES = [
  '유치원 경험과 관련된 내용만 작성해 주세요.',
  '개인정보, 허위사실, 비방∙욕설, 광고성 내용, 무단 복사한 사진이나 글이 포함되면 숨김 또는 삭제될 수 있어요.',
  '작성한 리뷰 내용은 AI 리뷰 요약 기능에 활용될 수 있어요.',
] as const;
const INVALID_PHOTO_MESSAGE = '20MB 이하의 JPG, JPEG, PNG, HEIC, HEIF 사진만 올릴 수 있어요.';
const PHOTO_NETWORK_MESSAGE = '사진을 올리지 못했어요. 네트워크 연결을 확인한 뒤 다시 시도해 주세요.';

const showPhotoToast = (message: string) => toast({ nativeTitle: message, title: message });

type EditDialog = 'confirm' | 'failure' | null;
/** 제출 결과. skipped: 조건이 안 맞아 요청을 보내지 않음 */
type SubmitOutcome = 'skipped' | 'done' | 'failed';

/** 수정 확인창·실패 안내창 문구. 앱 확인창과 웹 확인창이 같이 쓴다. */
const EDIT_CONFIRM_COPY = { title: '리뷰를 수정할까요?', cancelLabel: '아니요', confirmLabel: '네' };
const EDIT_FAILURE_COPY = {
  title: '리뷰를 수정하지 못했어요',
  description: '잠시 후 다시 시도해 주세요.',
  cancelLabel: '닫기',
  confirmLabel: '다시 시도',
};
const CREATE_FAILURE_COPY = {
  title: '리뷰를 등록하지 못했어요',
  description: '잠시 후 다시 시도해 주세요.',
  cancelLabel: '닫기',
  confirmLabel: '다시 시도',
};

function formatScore(rating: number) {
  return rating > 0 ? rating.toFixed(1) : '0';
}

function toStoredPhotos(photos: { imageId?: number | null; url: string }[]): ReviewPhoto[] {
  return photos.map((photo, index) => ({
    id: `${photo.imageId ?? photo.url}-${index}`,
    url: photo.url,
    imageId: photo.imageId ?? undefined,
    fileName: '',
    contentType: '',
    size: 0,
  }));
}

function toPhotos(images: string[]) {
  return toStoredPhotos(images.map((url) => ({ url })));
}

function isSameImages(original: string[], photos: ReviewPhoto[]) {
  return original.length === photos.length && original.every((url, index) => photos[index]?.url === url);
}

function ReviewStars({ rating, onChange }: { rating: number; onChange: (rating: number) => void }) {
  return (
    <div className='mt-4 flex w-60 items-center justify-between' role='group' aria-label='만족도'>
      {Array.from({ length: 5 }, (_, index) => {
        const value = index + 1;
        const isFilled = value <= rating;

        return (
          <button
            key={value}
            type='button'
            aria-label={`${value}점`}
            aria-pressed={isFilled}
            className='flex size-10 items-center justify-center'
            onClick={() => onChange(value)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- 별 SVG 원본 크기 유지 */}
            <img src={isFilled ? '/images/img_review_star_fill.svg' : '/images/img_review_star.svg'} alt='' />
          </button>
        );
      })}
    </div>
  );
}

function PhotoStrip({
  photos,
  canAdd,
  onAdd,
  onRemove,
}: {
  photos: ReviewPhoto[];
  canAdd: boolean;
  onAdd: () => void;
  onRemove?: (photoId: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState({ visible: false, left: 0 });

  const updateThumb = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;

    const maxScroll = element.scrollWidth - element.clientWidth;
    const visible = maxScroll > 1;
    const maxLeft = Math.max(element.clientWidth - SCROLLBAR_THUMB_WIDTH, 0);
    const left = visible ? (element.scrollLeft / maxScroll) * maxLeft : 0;
    setThumb({ visible, left });
  }, []);

  useEffect(() => {
    updateThumb();
    const element = scrollRef.current;
    if (!element) return;

    const observer = new ResizeObserver(updateThumb);
    observer.observe(element);
    return () => observer.disconnect();
  }, [photos.length, canAdd, updateThumb]);

  return (
    <div>
      <div ref={scrollRef} className='scrollbar-hide flex gap-2 overflow-x-auto' onScroll={updateThumb}>
        {photos.map((photo) => (
          <div key={photo.id} className='relative size-[72px] shrink-0'>
            {/* eslint-disable-next-line @next/next/no-img-element -- 선택한 사진 미리보기 */}
            <img src={photo.url} alt='' className='radius-r2 size-full object-cover' />
            {onRemove ? (
              <button
                type='button'
                aria-label='사진 삭제'
                className='absolute top-1 right-1 z-20 inline-flex size-5 items-center justify-center'
                onClick={() => onRemove(photo.id)}
              >
                <Icon icon='DeleteInput' className='text-fill-secondary-700 !size-5' />
              </button>
            ) : null}
          </div>
        ))}
        {canAdd ? (
          <button
            type='button'
            aria-label='사진 추가'
            className='bg-bg-50 radius-r2 flex size-[72px] shrink-0 items-center justify-center'
            onClick={onAdd}
          >
            <Icon icon='Plus' className='text-fill-secondary-500 size-5' />
          </button>
        ) : null}
      </div>
      {thumb.visible ? (
        <div className='bg-bg-50 relative mt-2 h-1 w-full rounded-full'>
          <div
            className='bg-fill-secondary-700 absolute top-0 h-1 w-[50px] rounded-full'
            style={{ transform: `translateX(${thumb.left}px)` }}
          />
        </div>
      ) : null}
    </div>
  );
}

function KindergartenSummary({ id }: { id: string }) {
  const { coord } = useBasePoint();
  const { data, isLoading } = useKindergartenMainQuery({
    id,
    lng: coord?.lng ?? FALLBACK_COORD.lng,
    lat: coord?.lat ?? FALLBACK_COORD.lat,
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <div className='flex items-center gap-2 px-4 py-5'>
        <Skeleton className='radius-r2 size-11 shrink-0' />
        <div className='flex min-w-0 flex-1 flex-col gap-1'>
          <Skeleton className='h-6 w-32' />
          <Skeleton className='h-5 w-52' />
        </div>
      </div>
    );
  }

  const imageSrc = resolvePublicImageSrc(data?.banner?.[0]);

  return (
    <div className='flex items-center gap-2 px-4 py-5'>
      {imageSrc ? (
        // eslint-disable-next-line @next/next/no-img-element -- 썸네일은 절대 URL 또는 S3 키
        <img src={imageSrc} alt='' className='radius-r2 size-11 shrink-0 object-cover' />
      ) : (
        <div className='bg-bg-50 radius-r2 size-11 shrink-0' />
      )}
      <div className='min-w-0 flex-1'>
        <p className='body1-bold text-text-primary truncate'>{data?.title}</p>
        <p className='body2-regular text-text-secondary truncate'>{data?.roadAddress}</p>
      </div>
    </div>
  );
}

export function WriteReviewPage() {
  const params = useParams<{ id: string; reviewId?: string }>();
  const id = params?.id;

  if (!id) throw new Error('Company ID is required for write review page');

  const reviewId = params.reviewId;
  const reviews = useKnockdogReviews();
  const editingReview = reviewId ? reviews.find((review) => review.id === reviewId) : undefined;

  const { back, replace } = useStackNavigation();
  const queryClient = useQueryClient();
  const { pickImage } = useImagePicker();
  const { mutateAsync: createSchoolReview } = useCreateSchoolReview();
  const { coord } = useBasePoint();
  const { data: kindergarten, isPending: isKindergartenPending } = useKindergartenMainQuery({
    id,
    lng: coord?.lng ?? FALLBACK_COORD.lng,
    lat: coord?.lat ?? FALLBACK_COORD.lat,
    enabled: Boolean(id),
  });
  const schoolId = parseSchoolId(kindergarten?.schoolId);
  const { isManaged, isResolved: isOwnerRoleResolved } = useManagedKindergarten(id, schoolId);
  const { data: apiReview, isLoading: isApiReviewLoading } = useSchoolReviewDetailQuery(schoolId, reviewId);
  const { mutateAsync: updateSchoolReview } = useUpdateSchoolReview();
  const [isComplete, setIsComplete] = useState(false);
  const [rating, setRating] = useState(editingReview?.score ?? 0);
  const [content, setContent] = useState(editingReview?.content ?? '');
  const [photos, setPhotos] = useState<ReviewPhoto[]>(() => toPhotos(editingReview?.images ?? []));
  const [dialog, setDialog] = useState<EditDialog>(null);
  const [isCreateFailed, setIsCreateFailed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const isPickingPhotoRef = useRef(false);
  const isSubmittingRef = useRef(false);
  const didSaveRef = useRef(false);
  const didHydrateRef = useRef(false);
  const photosRef = useRef(photos);
  const updatePhotos = useCallback((nextPhotos: ReviewPhoto[]) => {
    photosRef.current = nextPhotos;
    setPhotos(nextPhotos);
  }, []);

  const isEdit = Boolean(reviewId);
  const baseline = editingReview
    ? { score: editingReview.score, content: editingReview.content, images: editingReview.images }
    : apiReview
      ? { score: apiReview.rating, content: apiReview.content, images: apiReview.photos.map((photo) => photo.url) }
      : null;
  const isDirty = baseline
    ? rating !== baseline.score || content !== baseline.content || !isSameImages(baseline.images, photos)
    : rating > 0 || content.length > 0 || photos.length > 0;
  const canSubmit = isEdit
    ? Boolean(baseline) && isDirty && rating > 0 && content.trim().length > 0 && !isSubmitting
    : isOwnerRoleResolved && !isManaged && rating > 0 && content.trim().length > 0 && !isSubmitting;

  const openKnockdogReviewTab = useCallback(() => {
    void replace({
      pathname: `/kindergarten/${id}`,
      query: { tab: '후기' },
      params: { entrySource: 'kindergarten-list' },
    });
  }, [id, replace]);

  useEffect(() => {
    if (!reviewId || editingReview || apiReview || isKindergartenPending || isApiReviewLoading) return;
    back();
  }, [apiReview, back, editingReview, isApiReviewLoading, isKindergartenPending, reviewId]);

  useEffect(() => {
    if (!apiReview || editingReview || didHydrateRef.current) return;
    didHydrateRef.current = true;
    setRating(apiReview.rating);
    setContent(apiReview.content);
    updatePhotos(toStoredPhotos(apiReview.photos));
  }, [apiReview, editingReview, updatePhotos]);

  useEffect(() => {
    return () => {
      if (didSaveRef.current) return;
      photosRef.current.forEach((photo) => {
        if (photo.url.startsWith('blob:')) URL.revokeObjectURL(photo.url);
      });
    };
  }, []);

  const handleBack = useCallback(() => {
    if (isSubmittingRef.current || isPickingPhotoRef.current) return;
    if (dialog || isCreateFailed) {
      setDialog(null);
      setIsCreateFailed(false);
      return;
    }
    if (isComplete) {
      openKnockdogReviewTab();
      return;
    }
    if (!isDirty) {
      back();
      return;
    }

    openUnsavedExitDialog({
      title: isEdit ? '수정하지 않고 나갈까요?' : '저장하지 않고 나갈까요?',
      description: isEdit ? '변경된 내용은 저장되지 않아요.' : '변경한 내용은 저장되지 않아요.',
      cancelLabel: '닫기',
      confirmLabel: '나가기',
      onConfirm: () => back(),
    });
  }, [back, dialog, isComplete, isCreateFailed, isDirty, isEdit, openKnockdogReviewTab]);

  useNativeBackHandler(handleBack);

  const resolveReviewSchoolId = async () => {
    if (schoolId != null) return schoolId;

    const issuedSchoolId = await postReviewSchool(id);
    queryClient.setQueriesData<Kindergarten>(
      { queryKey: [...kindergartenQueries.keys.all(), 'main', id] },
      (current) => (current ? { ...current, schoolId: issuedSchoolId } : current)
    );
    return issuedSchoolId;
  };

  const handlePickPhoto = async () => {
    if (isPickingPhotoRef.current || isSubmittingRef.current || (!isEdit && (!isOwnerRoleResolved || isManaged)))
      return;

    const remaining = MAX_PHOTO_COUNT - photosRef.current.length;
    if (remaining <= 0) {
      showPhotoToast('사진은 최대 10장까지 올릴 수 있어요');
      return;
    }

    isPickingPhotoRef.current = true;

    try {
      const usesReviewUpload = !editingReview;
      const result = await pickImage({
        source: 'library',
        mediaTypes: 'images',
        allowsMultipleSelection: true,
        orderedSelection: true,
        selectionLimit: remaining,
        quality: 1,
        skipUpload: usesReviewUpload,
      });

      if (result.cancelled) return;
      if (result.exceededLimit || result.assets.length > remaining) {
        showPhotoToast('사진은 최대 10장까지 올릴 수 있어요');
      }
      if (result.failure === 'network') {
        showPhotoToast(PHOTO_NETWORK_MESSAGE);
        return;
      }

      const selectedAssets = result.assets.slice(0, remaining);
      const nextPhotos: ReviewPhoto[] = usesReviewUpload
        ? selectedAssets.flatMap((asset, index) => {
            const photo = toLocalReviewPhoto(asset, photos.length + index);
            return photo ? [photo] : [];
          })
        : selectedAssets.flatMap((asset) => {
            const url = asset.preSignedUrl || asset.uri;
            if (!url || !asset.key) return [];
            return [{ id: asset.key, url, fileName: '', contentType: '', size: 0 }];
          });
      const invalidCount = (result.skipped?.invalidSpecCount ?? 0) + (result.skipped?.oversizedCount ?? 0);
      const unreadableCount = (result.skipped?.unreadableCount ?? 0) + selectedAssets.length - nextPhotos.length;
      const excludedCount = invalidCount + unreadableCount;
      if (excludedCount > 0 || nextPhotos.length === 0) {
        const notice = nextPhotos.length === 0 ? '올릴 수 있는 사진이 없어요.' : '';
        const excluded = excludedCount > 0 ? `사진 ${excludedCount}장을 제외했어요.` : '';
        const format =
          invalidCount > 0 || (nextPhotos.length === 0 && excludedCount === 0) ? INVALID_PHOTO_MESSAGE : '';
        const unreadable = unreadableCount > 0 ? '읽을 수 없는 사진이 포함되어 있어요.' : '';
        showPhotoToast([notice, excluded, format, unreadable].filter(Boolean).join(' '));
      }
      if (nextPhotos.length === 0) return;

      let uploadedPhotos = nextPhotos;
      if (usesReviewUpload) {
        setIsUploadingPhotos(true);
        try {
          uploadedPhotos = await uploadSchoolReviewPhotos(await resolveReviewSchoolId(), nextPhotos);
        } catch (error) {
          nextPhotos.forEach((photo) => {
            if (photo.url.startsWith('blob:')) URL.revokeObjectURL(photo.url);
          });
          throw error;
        }
      }
      const currentPhotos = photosRef.current;
      const availableSlots = Math.max(0, MAX_PHOTO_COUNT - currentPhotos.length);
      const rejectedPhotos = uploadedPhotos.slice(availableSlots);
      for (const photo of rejectedPhotos) {
        if (photo.url.startsWith('blob:')) URL.revokeObjectURL(photo.url);
      }
      if (rejectedPhotos.length > 0) showPhotoToast('사진은 최대 10장까지 올릴 수 있어요');
      updatePhotos([...currentPhotos, ...uploadedPhotos.slice(0, availableSlots)]);
    } catch (error) {
      if (error === 'NO_PERMISSION_LIBRARY' || error === 'NO_PERMISSION_CAMERA') return;
      showPhotoToast(PHOTO_NETWORK_MESSAGE);
    } finally {
      isPickingPhotoRef.current = false;
      setIsUploadingPhotos(false);
    }
  };

  const handleRemovePhoto = (photoId: string) => {
    if (isSubmittingRef.current) return;

    const current = photosRef.current;
    const target = current.find((photo) => photo.id === photoId);
    if (target?.url.startsWith('blob:')) URL.revokeObjectURL(target.url);
    updatePhotos(current.filter((photo) => photo.id !== photoId));
  };

  /** 리뷰 등록 요청을 보낸다. 실패 안내는 호출한 쪽이 맡는다. */
  const createReview = async (): Promise<SubmitOutcome> => {
    if (isEdit || isSubmittingRef.current || isPickingPhotoRef.current || !canSubmit) return 'skipped';
    if (isKindergartenPending) return 'skipped';

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      const resolvedSchoolId = await resolveReviewSchoolId();

      const images = await resolveSchoolReviewImages(resolvedSchoolId, photos);
      await createSchoolReview({
        schoolId: resolvedSchoolId,
        rating,
        content,
        images,
      });
      didSaveRef.current = true;
      markWrittenKindergartenReview(id);
      setIsCreateFailed(false);
      setIsComplete(true);
      return 'done';
    } catch {
      return 'failed';
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  /**
   * 등록 실패 안내창을 연다. 앱에서는 앱 확인창을 먼저 시도하고, 쓸 수 없으면 웹 확인창을 띄운다.
   * `다시 시도`를 누르면 안내창이 바로 닫히고 등록 요청이 다시 시작된다. 또 실패하면 다시 안내한다.
   */
  const showCreateFailure = async () => {
    const result = await openConfirmDialog(CREATE_FAILURE_COPY);
    if (result.status === 'pending') return;

    if (result.status === 'unavailable') {
      setIsCreateFailed(true);
      return;
    }

    if (result.action === 'confirm') await handleCreate();
  };

  const handleCreate = async () => {
    const outcome = await createReview();
    if (outcome === 'failed') await showCreateFailure();
  };

  /** 리뷰 수정 요청을 보낸다. 실패 안내는 호출한 쪽이 맡는다. */
  const saveReview = async (): Promise<SubmitOutcome> => {
    if (isSubmittingRef.current || isPickingPhotoRef.current || !canSubmit || !baseline) return 'skipped';
    const photosToSave = photosRef.current;
    if (photosToSave.length > MAX_PHOTO_COUNT) {
      setDialog(null);
      showPhotoToast('사진은 최대 10장까지 올릴 수 있어요');
      return 'skipped';
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      if (apiReview && schoolId != null && !editingReview) {
        const reviewIdNumber = parseSchoolId(apiReview.id);
        if (reviewIdNumber == null) throw new Error('reviewId required');
        const images = await resolveSchoolReviewImages(schoolId, photosToSave);
        await updateSchoolReview({
          schoolId,
          reviewId: reviewIdNumber,
          rating,
          content,
          images,
          version: apiReview.version,
        });
      } else if (editingReview) {
        await saveKnockdogReviewEdit(editingReview.id, {
          score: rating,
          content,
          images: photosToSave.map((photo) => photo.url),
        });
      } else {
        throw new Error('review required');
      }
      didSaveRef.current = true;
      setDialog(null);
      openKnockdogReviewTab();
      return 'done';
    } catch {
      return 'failed';
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  /**
   * 수정 실패 안내창을 연다. 앱에서는 앱 확인창을 먼저 시도하고, 쓸 수 없으면 웹 확인창을 띄운다.
   * `다시 시도`를 누르면 안내창이 바로 닫히고 수정 요청이 다시 시작된다. 또 실패하면 다시 안내한다.
   */
  const showSaveFailure = async () => {
    const result = await openConfirmDialog(EDIT_FAILURE_COPY);
    if (result.status === 'pending') return;

    if (result.status === 'unavailable') {
      setDialog('failure');
      return;
    }

    if (result.action === 'confirm') await handleSave();
  };

  const handleSave = async () => {
    const outcome = await saveReview();
    if (outcome === 'failed') await showSaveFailure();
  };

  /**
   * 수정 확인창을 연다. 앱에서는 앱 확인창을 먼저 시도하고, 쓸 수 없으면 웹 확인창을 띄운다.
   * 확인을 누르면 확인창이 바로 닫히고 수정 요청이 시작된다.
   */
  const openSaveConfirmDialog = async () => {
    const result = await openConfirmDialog(EDIT_CONFIRM_COPY);
    if (result.status === 'pending') return;

    if (result.status === 'unavailable') {
      setDialog('confirm');
      return;
    }

    if (result.action === 'confirm') await handleSave();
  };

  const handleCompleteConfirm = () => {
    openKnockdogReviewTab();
  };

  if (isComplete) return <WriteReviewComplete id={id} onConfirm={handleCompleteConfirm} />;

  if (!isEdit && isManaged) {
    return (
      <div className='bg-bg-0 flex h-full flex-col'>
        <Header>
          <Header.LeftSection>
            <Header.BackButton onClick={handleBack} />
          </Header.LeftSection>
          <Header.Title>유치원 후기 작성</Header.Title>
        </Header>
        <main className='flex flex-1 items-center justify-center px-4 text-center'>
          <p className='body1-regular text-text-secondary'>운영 중인 유치원에는 리뷰를 작성할 수 없어요.</p>
        </main>
      </div>
    );
  }

  return (
    <div className='bg-bg-0 flex h-full flex-col'>
      <Header>
        <Header.LeftSection>
          <Header.BackButton onClick={handleBack} />
        </Header.LeftSection>
        <Header.Title>유치원 후기 작성</Header.Title>
      </Header>

      <div className='min-h-0 flex-1 overflow-y-auto'>
        <KindergartenSummary id={id} />
        <Divider size='thick' />

        <div className='flex flex-col items-center pt-6'>
          <p className='h3-semibold text-text-primary'>유치원은 만족하셨나요?</p>
          <ReviewStars rating={rating} onChange={setRating} />
          <p className={cn('body1-bold mt-2', rating > 0 ? 'text-text-accent' : 'text-fill-secondary-500')}>
            ({formatScore(rating)})
          </p>
        </div>

        <div className='mt-5 flex flex-col gap-2 px-4 py-3'>
          <p className='body2-bold text-text-primary'>리뷰 작성</p>
          <label className='bg-bg-50 radius-r2 flex flex-col gap-2 px-4 py-3'>
            <textarea
              value={content}
              rows={3}
              maxLength={MAX_REVIEW_LENGTH}
              placeholder={REVIEW_PLACEHOLDER}
              className='body1-regular text-text-primary placeholder:text-fill-secondary-500 h-[4.5rem] w-full resize-none overflow-y-auto bg-transparent outline-none'
              onChange={(event) => setContent(event.target.value)}
            />
            <p className='body2-regular text-text-caption'>
              {content.length.toLocaleString('ko-KR')}/{MAX_REVIEW_LENGTH.toLocaleString('ko-KR')}
            </p>
          </label>
        </div>

        <div className='flex flex-col gap-2 px-4'>
          <p className='body2-bold text-text-primary'>사진 등록</p>
          <PhotoStrip
            photos={photos}
            canAdd={photos.length < MAX_PHOTO_COUNT}
            onAdd={handlePickPhoto}
            onRemove={handleRemovePhoto}
          />
        </div>

        <div className='mt-5 px-4 pb-4'>
          <div className='bg-bg-50 radius-r4 p-4'>
            <ul className='body2-regular text-fill-secondary-500 list-disc pl-[21px] [&>li:not(:last-child)]:mb-2.5'>
              {REVIEW_NOTICES.map((notice) => (
                <li key={notice}>{notice}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <BottomCta className='bg-bg-0 shrink-0 px-4 pt-4'>
        <ActionButton
          type='button'
          size='large'
          className='body1-bold! radius-r2!'
          disabled={!canSubmit || isUploadingPhotos || (!editingReview && isKindergartenPending)}
          onClick={() => {
            if (isEdit) {
              openSaveConfirmDialog();
              return;
            }
            void handleCreate();
          }}
        >
          {isEdit ? '수정하기' : '등록하기'}
        </ActionButton>
      </BottomCta>

      {isEdit ? (
        <>
          <ConfirmDialog
            isOpen={dialog === 'confirm'}
            {...EDIT_CONFIRM_COPY}
            onClose={() => setDialog(null)}
            onConfirm={() => {
              setDialog(null);
              handleSave();
            }}
          />
          <ConfirmDialog
            isOpen={dialog === 'failure'}
            {...EDIT_FAILURE_COPY}
            onClose={() => setDialog(null)}
            onConfirm={() => {
              setDialog(null);
              handleSave();
            }}
          />
        </>
      ) : (
        <ConfirmDialog
          isOpen={isCreateFailed}
          {...CREATE_FAILURE_COPY}
          onClose={() => setIsCreateFailed(false)}
          onConfirm={() => {
            setIsCreateFailed(false);
            void handleCreate();
          }}
        />
      )}
      <ActionLoadingOverlay isPending={isUploadingPhotos || (isSubmitting && !isEdit && !isCreateFailed)} />
    </div>
  );
}
