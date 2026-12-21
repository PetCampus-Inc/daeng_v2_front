'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { overlay } from 'overlay-kit';
import {
  Icon,
} from '@knockdog/ui';

import { ownerKindergartenNewsContent } from '@views/owner-kindergarten-news-page/config/ownerKindergartenNewsContent';
import {
  dismissOwnerKindergartenNewsSettingsBanner,
  isOwnerKindergartenNewsSettingsBannerDismissed,
} from '@views/owner-kindergarten-news-page/lib/ownerKindergartenNewsSettingsBanner';
import { clearOwnerKindergartenNewsDraft } from '@views/owner-kindergarten-news-page/lib/ownerKindergartenNewsDraft';
import {
  createSchoolNews,
  NewsImageUploadError,
  saveSchoolNewsDraft,
  toKeptNewsImage,
  toNewsImageSource,
  updateSchoolNews,
  type NewsImageSource,
} from '@views/owner-kindergarten-news-page/lib/uploadOwnerNewsImages';
import { OWNER_KINDERGARTEN_NEWS_PAGE_SIZE } from '@views/owner-kindergarten-news-page/model/ownerKindergartenNews';
import { OwnerKindergartenNewsWriteSettingsSheet } from '@views/owner-kindergarten-news-page/ui/OwnerKindergartenNewsWriteSettingsSheet';
import { openOwnerKindergartenNewsImageAlert } from '@views/owner-kindergarten-news-page/ui/OwnerKindergartenNewsImageAlertDialog';

import { useOwnerHomeQuery } from '@entities/owner-home';
import {
  SCHOOL_NEWS_QUERY_KEY,
  SCHOOL_NEWS_PREVIEW_QUERY_KEY,
  SCHOOL_NEWS_SEARCH_QUERY_KEY,
  deleteSchoolNewsDraft,
  parseSchoolId,
  schoolNewsDetailQueryKey,
  schoolNewsDraftQueryKey,
  useSchoolNewsDraftQuery,
  useSchoolNewsInfiniteQuery,
  useSchoolNewsDetailQuery,
  type SchoolNewsDraft,
  type SchoolNewsImage,
} from '@entities/school-news';
import { useUserStore } from '@entities/user';

import { route } from '@shared/constants/route';
import { isDemoModeActive } from '@shared/lib/demo-mode';
import { getCurrentTxId, openConfirmDialog, useNavigationResult, useNativeBackHandler, useStackNavigation } from '@shared/lib/bridge';
import { ConfirmDialog } from '@shared/ui/confirm-dialog';
import { DelayedLoadingSpinner } from '@shared/ui/loading-spinner';
import { PageError } from '@shared/ui/page-error';
import { BottomCta } from '@shared/ui/bottom-cta';
import { MiniPhotoBox } from '@shared/ui/photo-uploader';
import { useImagePicker } from '@shared/lib/media';
import { toast } from '@shared/ui/toast';
import { Header } from '@widgets/Header';

import { OWNER_TOUR_NEWS_EXAMPLE } from '../config/ownerTourNewsExample';

const TITLE_MAX = ownerKindergartenNewsContent.write.titleMaxLength;
const MAX_PHOTO_COUNT = ownerKindergartenNewsContent.write.maxPhotoCount;
/** schoolId를 아직 모르면 로컬 드래프트 키 */
const BANNER_KINDERGARTEN_KEY = 'default';

function unsourcedNewsImage(previewUrl: string): NewsImageSource {
  return {
    previewUrl,
    fileName: 'image.jpg',
    contentType: 'image/jpeg',
    size: 0,
  };
}

function sourcesFromServerDraft(images: SchoolNewsImage[]): NewsImageSource[] {
  return images.map((image) => ({
    previewUrl: image.url,
    fileName: image.originalFilename || 'image.jpg',
    contentType: 'image/jpeg',
    size: 0,
    ...(image.imageId != null ? { imageId: image.imageId } : {}),
    ...(image.tempKey ? { tempKey: image.tempKey } : {}),
  }));
}

function collectComposerImages(urls: string[], sources: NewsImageSource[]) {
  if (sources.length === urls.length) return sources;
  return urls.map((url, index) => sources[index] ?? unsourcedNewsImage(url));
}

type ComposerMode = 'write' | 'edit';

interface OwnerKindergartenNewsComposerProps {
  mode: ComposerMode;
  newsId?: string;
}

function showDraftSaveToast() {
  const { draftSaveToast } = ownerKindergartenNewsContent.write;

  toast({
    type: 'success',
    nativeTitle: draftSaveToast.nativeTitle,
    title: draftSaveToast.nativeTitle,
  });
}

function showDraftSaveFailedToast() {
  const { draftSaveFailedToast } = ownerKindergartenNewsContent.write;

  toast({
    nativeTitle: draftSaveFailedToast.nativeTitle,
    title: draftSaveFailedToast.nativeTitle,
  });
}

function showMaxPhotoCountToast() {
  const message = ownerKindergartenNewsContent.write.imageUpload.maxCountToast.nativeTitle;
  toast({ title: message, nativeTitle: message, duration: 3000 });
}

function showPhotoUploadError(error: NewsImageUploadError) {
  const photos = ownerKindergartenNewsContent.write.imageUpload;
  const unreadable = error.reason === 'unreadable';
  openOwnerKindergartenNewsImageAlert(
    unreadable ? photos.unreadableTitle : photos.networkFailedTitle,
    unreadable ? photos.unreadableDescription : photos.networkFailedDescription
  );
}

/**
 * 원장 유치원 소식 등록/수정 공통
 * - write: 제목·본문 입력 시 등록 활성, 소식 0건 배너
 * - edit: [수정] 버튼, 알림 토글 매 진입 OFF, 수정 성공 토스트
 */
function OwnerKindergartenNewsComposer({ mode, newsId }: OwnerKindergartenNewsComposerProps) {
  const { write, edit } = ownerKindergartenNewsContent;
  const isEditMode = mode === 'edit';
  const { back, replace } = useStackNavigation();
  const { send: sendEditResult } = useNavigationResult<boolean>();
  const { pickImage } = useImagePicker();
  const queryClient = useQueryClient();
  const userId = useUserStore((state) => state.user?.userId);
  const homeQuery = useOwnerHomeQuery({ userId });
  const { data: ownerHome, isPending: isHomePending } = homeQuery;
  const schoolId = ownerHome?.school.schoolId ?? null;
  const parsedSchoolId = parseSchoolId(schoolId);
  const parsedNewsId = parseSchoolId(newsId);
  const kindergartenKey = schoolId ?? BANNER_KINDERGARTEN_KEY;
  const newsQuery = useSchoolNewsInfiniteQuery({
    schoolId,
    size: OWNER_KINDERGARTEN_NEWS_PAGE_SIZE,
    enabled: !isEditMode,
  });
  const hasServerNews = (newsQuery.data?.pages ?? []).some((page) => page.items.length > 0);
  const existingNewsQuery = useSchoolNewsDetailQuery({
    schoolId,
    newsId,
    viewer: 'OWNER',
    enabled: isEditMode && !isHomePending && Boolean(newsId),
  });
  const { data: existingNews, isLoading: isExistingNewsResolving } = existingNewsQuery;
  const draftQuery = useSchoolNewsDraftQuery({
    schoolId,
    enabled: !isEditMode && !isHomePending,
  });

  const seedRef = useRef<{
    title: string;
    body: string;
    imageUrls: string[];
    sources: NewsImageSource[];
    isAnnouncement: boolean;
    notifyGuardiansOnUpload: boolean;
    hydrateKey: string | null;
  } | null>(null);

  if (!seedRef.current) {
    seedRef.current = {
      title: '',
      body: '',
      imageUrls: [],
      sources: [],
      isAnnouncement: false,
      notifyGuardiansOnUpload: false,
      hydrateKey: null,
    };
  }

  const seed = seedRef.current;

  const [title, setTitle] = useState(seed.title);
  const [body, setBody] = useState(seed.body);
  const [imageUrls, setImageUrls] = useState<string[]>(seed.imageUrls);
  const imageSourcesRef = useRef<NewsImageSource[]>(seed.sources);
  const createAttemptRef = useRef<{ signature: string; idempotencyKey: string } | null>(null);
  const [isAnnouncement, setIsAnnouncement] = useState(seed.isAnnouncement);
  const [notifyGuardiansOnUpload, setNotifyGuardiansOnUpload] = useState(
    seed.notifyGuardiansOnUpload
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDraftSaving, setIsDraftSaving] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [isTitleLimitVisible, setIsTitleLimitVisible] = useState(false);
  const isExitDialogOpenRef = useRef(false);
  const isDraftSavingRef = useRef(false);
  const isPickingPhotoRef = useRef(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const initialSnapshotRef = useRef({
    title: seed.title,
    body: seed.body,
    imageUrls: seed.imageUrls,
    isAnnouncement: seed.isAnnouncement,
    notifyGuardiansOnUpload: seed.notifyGuardiansOnUpload,
  });
  const hydratedKeyRef = useRef<string | null>(seed.hydrateKey);

  const applyDraft = useCallback((draft: SchoolNewsDraft) => {
    const sources = sourcesFromServerDraft(draft.images);
    const draftImageUrls = sources.map((source) => source.previewUrl);
    setTitle(draft.title);
    setBody(draft.body);
    setImageUrls(draftImageUrls);
    imageSourcesRef.current = sources;
    setIsAnnouncement(draft.isAnnouncement);
    setNotifyGuardiansOnUpload(draft.notifyGuardiansOnUpload);
    initialSnapshotRef.current = {
      title: draft.title,
      body: draft.body,
      imageUrls: draftImageUrls,
      isAnnouncement: draft.isAnnouncement,
      notifyGuardiansOnUpload: draft.notifyGuardiansOnUpload,
    };
  }, []);

  /** 수정은 서버 원본으로, 작성은 임시저장 확인 후 초기화한다. */
  useEffect(() => {
    const hydrateKey = isEditMode ? `${kindergartenKey}:${newsId}` : `${kindergartenKey}:write`;
    if (hydratedKeyRef.current === hydrateKey) return;

    if (isEditMode) {
      if (!existingNews) return;

      const sources = existingNews.images.map(toKeptNewsImage);
      const urls = sources.map((source) => source.previewUrl);
      setTitle(existingNews.title);
      setBody(existingNews.body);
      setImageUrls(urls);
      imageSourcesRef.current = sources;
      setIsAnnouncement(existingNews.isAnnouncement);
      setNotifyGuardiansOnUpload(false);
      initialSnapshotRef.current = {
        title: existingNews.title,
        body: existingNews.body,
        imageUrls: urls,
        isAnnouncement: existingNews.isAnnouncement,
        notifyGuardiansOnUpload: false,
      };

      hydratedKeyRef.current = hydrateKey;
      return;
    }

    if (isHomePending || draftQuery.isLoading || draftQuery.isError) return;

    hydratedKeyRef.current = hydrateKey;
    if (isDemoModeActive()) {
      const { title, body, imageNames } = OWNER_TOUR_NEWS_EXAMPLE;
      applyDraft({
        title,
        body,
        images: imageNames.map((originalFilename) => {
          const url = `/images/owner-tour/${originalFilename}`;
          return { imageId: null, url, tempKey: url, originalFilename };
        }),
        isAnnouncement: false,
        notifyGuardiansOnUpload: false,
        modifiedAt: null,
      });
      return;
    }

    const draft = draftQuery.data;
    if (!draft) return;

    const confirmCopy = {
      title: write.resumeDraftTitle,
      description: write.resumeDraftDescription,
      cancelLabel: write.resumeDraftNewLabel,
      confirmLabel: write.resumeDraftContinueLabel,
    };
    openConfirmDialog(confirmCopy).then((result) => {
      if (result.status === 'pending') return;

      if (result.status === 'resolved') {
        if (result.action === 'confirm') {
          applyDraft(draft);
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
            applyDraft(draft);
          }}
        />
      ));
    });
  }, [
    applyDraft,
    draftQuery.data,
    draftQuery.isLoading,
    draftQuery.isError,
    existingNews,
    isEditMode,
    isHomePending,
    kindergartenKey,
    newsId,
    write,
  ]);

  const canSubmit =
    title.trim().length > 0 && body.trim().length > 0 && parsedSchoolId != null && !isHomePending;
  const isDirty =
    title !== initialSnapshotRef.current.title ||
    body !== initialSnapshotRef.current.body ||
    isAnnouncement !== initialSnapshotRef.current.isAnnouncement ||
    notifyGuardiansOnUpload !== initialSnapshotRef.current.notifyGuardiansOnUpload ||
    imageUrls.length !== initialSnapshotRef.current.imageUrls.length ||
    imageUrls.some((url, index) => url !== initialSnapshotRef.current.imageUrls[index]);

  const submitLabel = isEditMode ? edit.submitLabel : write.submitLabel;
  const bannerText = isEditMode ? edit.bannerText : write.bannerText;
  const failedTitle = isEditMode ? edit.submitFailedTitle : write.submitFailedTitle;
  const failedDescription = isEditMode
    ? edit.submitFailedDescription
    : write.submitFailedDescription;
  const failedCloseLabel = isEditMode ? edit.submitFailedCloseLabel : write.submitFailedCloseLabel;
  const failedRetryLabel = isEditMode ? edit.submitFailedRetryLabel : write.submitFailedRetryLabel;

  useEffect(() => {
    const dismissed = isOwnerKindergartenNewsSettingsBannerDismissed(kindergartenKey);
    if (isEditMode) {
      setShowBanner(!dismissed);
      return;
    }
    setShowBanner(newsQuery.isSuccess && !hasServerNews && !dismissed);
  }, [hasServerNews, isEditMode, kindergartenKey, newsQuery.isSuccess]);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const leaveToList = useCallback(() => {
    void back();
  }, [back]);

  const goToDetailAfterSubmit = useCallback(
    (targetNewsId: string, draftCleanupFailed = false) => {
      void replace({
        pathname: route.owner.news.detail.root.replace('[id]', targetNewsId),
        params: { newsSubmitMode: mode, draftCleanupFailed },
      });
    },
    [mode, replace]
  );

  const handleBack = useCallback(() => {
    if (isSubmitting || isDraftSaving) return;

    if (!isDirty) {
      leaveToList();
      return;
    }

    if (isExitDialogOpenRef.current) return;
    isExitDialogOpenRef.current = true;

    const confirmCopy = {
      title: write.unsavedExitTitle,
      description: write.unsavedExitDescription,
      cancelLabel: write.unsavedExitCancelLabel,
      confirmLabel: write.unsavedExitConfirmLabel,
    };
    openConfirmDialog(confirmCopy).then((result) => {
      if (result.status !== 'unavailable') {
        isExitDialogOpenRef.current = false;
        if (result.status === 'resolved' && result.action === 'confirm') {
          leaveToList();
        }
        return;
      }

      overlay.open(({ isOpen, close }) => (
        <ConfirmDialog
          {...confirmCopy}
          isOpen={isOpen}
          onClose={() => {
            isExitDialogOpenRef.current = false;
            close();
          }}
          onConfirm={() => {
            isExitDialogOpenRef.current = false;
            close();
            leaveToList();
          }}
        />
      ));
    });
  }, [isDirty, isDraftSaving, isSubmitting, leaveToList, write]);

  useNativeBackHandler(handleBack);

  const openSettingsSheet = useCallback(() => {
    const focusedElement = document.activeElement;
    if (focusedElement instanceof HTMLInputElement || focusedElement instanceof HTMLTextAreaElement) {
      focusedElement.blur();
    }

    if (showBanner) {
      dismissOwnerKindergartenNewsSettingsBanner(kindergartenKey);
      setShowBanner(false);
    }

    overlay.open(({ isOpen, close }) => (
      <OwnerKindergartenNewsWriteSettingsSheet
        isOpen={isOpen}
        close={close}
        mode={mode}
        editingNewsId={newsId}
        schoolId={parsedSchoolId}
        isAnnouncement={isAnnouncement}
        notifyGuardiansOnUpload={notifyGuardiansOnUpload}
        onAnnouncementChange={setIsAnnouncement}
        onNotifyGuardiansChange={setNotifyGuardiansOnUpload}
      />
    ));
  }, [isAnnouncement, kindergartenKey, mode, newsId, notifyGuardiansOnUpload, parsedSchoolId, showBanner]);

  const handleTitleChange = (value: string) => {
    const next = value.replace(/\n/g, '').slice(0, TITLE_MAX);
    setTitle(next);
    setIsTitleLimitVisible(next.length >= TITLE_MAX);
  };

  const handlePickPhoto = async () => {
    const { imageUpload } = write;

    if (isPickingPhotoRef.current) return;
    const remaining = MAX_PHOTO_COUNT - imageSourcesRef.current.length;
    if (remaining <= 0) {
      showMaxPhotoCountToast();
      return;
    }

    isPickingPhotoRef.current = true;
    try {
      const result = await pickImage({
        source: 'library',
        mediaTypes: 'images',
        allowsFileSelection: true,
        allowsMultipleSelection: true,
        orderedSelection: true,
        selectionLimit: remaining,
        skipUpload: true,
        includePreview: true,
      });

      if (result.cancelled) return;

      const capacity = Math.max(0, MAX_PHOTO_COUNT - imageSourcesRef.current.length);
      const exceededLimit = result.exceededLimit || result.assets.length > capacity;
      if (exceededLimit) showMaxPhotoCountToast();

      if (capacity === 0) return;
      if (result.assets.length === 0) {
        if (exceededLimit) return;
        if (result.failure === 'network') {
          openOwnerKindergartenNewsImageAlert(
            imageUpload.networkFailedTitle,
            imageUpload.networkFailedDescription
          );
          return;
        }

        const hasUnreadablePhoto = (result.skipped?.unreadableCount ?? 0) > 0;
        openOwnerKindergartenNewsImageAlert(
          hasUnreadablePhoto ? imageUpload.unreadableTitle : imageUpload.noneValidTitle,
          hasUnreadablePhoto ? imageUpload.unreadableDescription : imageUpload.noneValidDescription
        );
        return;
      }

      const sources = result.assets.slice(0, capacity).map((asset, index) => toNewsImageSource(asset, index));
      imageSourcesRef.current = [...imageSourcesRef.current, ...sources];
      setImageUrls((current) => [...current, ...sources.map((source) => source.previewUrl)]);

      const invalidSpecCount = result.skipped?.invalidSpecCount ?? 0;
      const oversizedCount = result.skipped?.oversizedCount ?? 0;
      const unreadableCount = result.skipped?.unreadableCount ?? 0;
      const excludedCount = invalidSpecCount + oversizedCount + unreadableCount;

      if (excludedCount > 0) {
        const description = [
          invalidSpecCount > 0 || oversizedCount > 0 ? imageUpload.partialInvalidSpecDescription : null,
          unreadableCount > 0 ? imageUpload.partialUnreadableDescription : null,
        ].filter(Boolean).join('\n');

        openOwnerKindergartenNewsImageAlert(
          imageUpload.partialExcludedTitle(excludedCount),
          description
        );
      }
    } catch (error) {
      if (error === 'NO_PERMISSION_LIBRARY' || error === 'NO_PERMISSION_CAMERA') return;

      openOwnerKindergartenNewsImageAlert(imageUpload.unreadableTitle, imageUpload.unreadableDescription);
    } finally {
      isPickingPhotoRef.current = false;
    }
  };

  const handleRemoveImage = (index: number) => {
    imageSourcesRef.current = imageSourcesRef.current.filter((_, imageIndex) => imageIndex !== index);
    setImageUrls((current) => current.filter((_, imageIndex) => imageIndex !== index));
  };

  const handleDraftSave = async () => {
    if (isEditMode || !isDirty || isDraftSavingRef.current || isSubmitting) return;

    if (imageUrls.length > MAX_PHOTO_COUNT) {
      showMaxPhotoCountToast();
      return;
    }

    const images = collectComposerImages(imageUrls, imageSourcesRef.current);
    const savedSnapshot = {
      title,
      body,
      imageUrls: images.map((image) => image.previewUrl),
      isAnnouncement,
      notifyGuardiansOnUpload,
    };

    if (parsedSchoolId == null) {
      showDraftSaveFailedToast();
      return;
    }

    isDraftSavingRef.current = true;
    setIsDraftSaving(true);
    try {
      await saveSchoolNewsDraft({
        schoolId: parsedSchoolId,
        title,
        body,
        notice: isAnnouncement,
        sendNotification: notifyGuardiansOnUpload,
        images,
      });
      await queryClient.invalidateQueries({
        queryKey: schoolNewsDraftQueryKey(parsedSchoolId),
      });
      clearOwnerKindergartenNewsDraft(kindergartenKey);
      initialSnapshotRef.current = savedSnapshot;
      showDraftSaveToast();
    } catch (error) {
      if (error instanceof NewsImageUploadError) {
        showPhotoUploadError(error);
        return;
      }
      showDraftSaveFailedToast();
    } finally {
      isDraftSavingRef.current = false;
      setIsDraftSaving(false);
    }
  };

  const submitNews = useCallback(async () => {
    if (!canSubmit || isSubmitting) return;
    if (imageUrls.length > MAX_PHOTO_COUNT) {
      showMaxPhotoCountToast();
      return;
    }

    setIsSubmitting(true);
    try {
      if (parsedSchoolId == null) throw new Error('schoolId required');

      const images = collectComposerImages(imageUrls, imageSourcesRef.current);
      const resolveIdempotencyKey = (payload: {
        title: string;
        body: string;
        notice: boolean;
        sendNotification: boolean;
        images: unknown[];
      }) => {
        const signature = JSON.stringify(payload);
        const previous = createAttemptRef.current;
        const idempotencyKey =
          previous?.signature === signature ? previous.idempotencyKey : crypto.randomUUID();
        createAttemptRef.current = { signature, idempotencyKey };
        return idempotencyKey;
      };

      if (isEditMode) {
        if (!newsId || parsedNewsId == null) throw new Error('newsId required');

        await updateSchoolNews({
          schoolId: parsedSchoolId,
          newsId: parsedNewsId,
          title: title.trim(),
          body: body.trim(),
          notice: isAnnouncement,
          sendNotification: notifyGuardiansOnUpload,
          images,
          resolveIdempotencyKey,
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: [SCHOOL_NEWS_QUERY_KEY, parsedSchoolId] }),
          queryClient.invalidateQueries({ queryKey: [SCHOOL_NEWS_PREVIEW_QUERY_KEY, parsedSchoolId] }),
          queryClient.invalidateQueries({ queryKey: [SCHOOL_NEWS_SEARCH_QUERY_KEY, parsedSchoolId] }),
        ]);
        await queryClient.invalidateQueries({ queryKey: schoolNewsDetailQueryKey(parsedSchoolId, parsedNewsId) });
        if (getCurrentTxId()) {
          sendEditResult(true);
          if (await back()) return;
        }
        goToDetailAfterSubmit(newsId);
      } else {
        const { newsId: createdNewsId } = await createSchoolNews({
          schoolId: parsedSchoolId,
          title: title.trim(),
          body: body.trim(),
          notice: isAnnouncement,
          sendNotification: notifyGuardiansOnUpload,
          images,
          resolveIdempotencyKey,
        });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: [SCHOOL_NEWS_QUERY_KEY, parsedSchoolId] }),
          queryClient.invalidateQueries({ queryKey: [SCHOOL_NEWS_PREVIEW_QUERY_KEY, parsedSchoolId] }),
          queryClient.invalidateQueries({ queryKey: [SCHOOL_NEWS_SEARCH_QUERY_KEY, parsedSchoolId] }),
        ]);
        clearOwnerKindergartenNewsDraft(kindergartenKey);
        const draftCleanupFailed = await deleteSchoolNewsDraft(parsedSchoolId).then(
          () => false,
          () => true
        );
        await queryClient.invalidateQueries({ queryKey: schoolNewsDraftQueryKey(parsedSchoolId) });
        goToDetailAfterSubmit(createdNewsId, draftCleanupFailed);
      }
    } catch (error) {
      if (error instanceof NewsImageUploadError) {
        showPhotoUploadError(error);
        return;
      }
      const confirmCopy = {
        title: failedTitle,
        description: failedDescription,
        cancelLabel: failedCloseLabel,
        confirmLabel: failedRetryLabel,
      };
      openConfirmDialog(confirmCopy).then((result) => {
        if (result.status === 'resolved') {
          if (result.action === 'confirm') void submitNews();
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
              submitNews();
            }}
          />
        ));
      });
    } finally {
      setIsSubmitting(false);
    }
  }, [
    back,
    body,
    canSubmit,
    failedCloseLabel,
    failedDescription,
    failedRetryLabel,
    failedTitle,
    goToDetailAfterSubmit,
    imageUrls,
    isAnnouncement,
    isEditMode,
    isSubmitting,
    kindergartenKey,
    newsId,
    notifyGuardiansOnUpload,
    parsedNewsId,
    parsedSchoolId,
    queryClient,
    sendEditResult,
    title,
  ]);

  const titleLengthHint = useMemo(() => {
    if (!isTitleLimitVisible) return null;
    return write.titleMaxLengthGuide;
  }, [isTitleLimitVisible, write.titleMaxLengthGuide]);

  if (isEditMode && !newsId) return null;

  const initialQuery = isEditMode ? existingNewsQuery : draftQuery;
  const failedQuery = homeQuery.isError && !ownerHome
    ? homeQuery
    : initialQuery.isError && initialQuery.data === undefined
      ? initialQuery
      : null;

  if (failedQuery) {
    return (
      <div className='bg-bg-0 flex h-full flex-col'>
        <Header>
          <Header.LeftSection>
            <Header.BackButton onClick={leaveToList} />
          </Header.LeftSection>
          <Header.Title>
            {isEditMode ? ownerKindergartenNewsContent.editPageTitle : ownerKindergartenNewsContent.writePageTitle}
          </Header.Title>
        </Header>
        <PageError onRetry={() => void failedQuery.refetch()} isRetrying={failedQuery.isFetching} />
      </div>
    );
  }

  if (!isEditMode && (isHomePending || draftQuery.isLoading)) {
    return (
      <div className='bg-bg-0 flex h-full flex-col'>
        <Header>
          <Header.LeftSection>
            <Header.BackButton onClick={leaveToList} />
          </Header.LeftSection>
        </Header>
        <DelayedLoadingSpinner isLoading layout='content' />
      </div>
    );
  }

  if (isEditMode && newsId && (isHomePending || isExistingNewsResolving || !existingNews)) {
    return (
      <div className='bg-bg-0 flex h-full flex-col'>
        <Header>
          <Header.LeftSection>
            <Header.BackButton onClick={leaveToList} />
          </Header.LeftSection>
        </Header>
        {isHomePending || isExistingNewsResolving ? (
          <DelayedLoadingSpinner isLoading layout='content' />
        ) : (
          <main className='flex min-h-0 flex-1 items-center justify-center px-4'>
            <p className='body1-regular text-text-secondary text-center'>{edit.notFound}</p>
          </main>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid={
        isEditMode ? 'owner-kindergarten-news-edit-root' : 'owner-kindergarten-news-write-root'
      }
      data-demo-allowed
      className='bg-bg-0 flex h-full flex-col'
    >
      <Header>
        <Header.LeftSection>
          <Header.BackButton onClick={handleBack} />
        </Header.LeftSection>
        <Header.Title>
          {isEditMode ? ownerKindergartenNewsContent.editPageTitle : ownerKindergartenNewsContent.writePageTitle}
        </Header.Title>
        {!isEditMode ? (
          <Header.RightSection className='ml-auto flex items-center gap-x-3'>
            <button
              type='button'
              className='body1-bold text-text-primary disabled:text-primitive-neutral-500'
              disabled={!isDirty || isDraftSaving || isSubmitting}
              onClick={() => {
                handleDraftSave().catch(() => undefined);
              }}
            >
              {write.draftSaveLabel}
            </button>
          </Header.RightSection>
        ) : null}
      </Header>

      <main className='flex min-h-0 flex-1 flex-col'>
        <div className='flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 py-3'>
          <div className='relative flex flex-col gap-2'>
            <label htmlFor='owner-news-title' className='body2-bold text-text-primary'>
              {write.titleLabel} <span className='text-text-accent' aria-hidden>*</span>
            </label>
            <input
              id='owner-news-title'
              type='text'
              aria-required='true'
              ref={titleRef}
              value={title}
              maxLength={TITLE_MAX}
              placeholder={write.titlePlaceholder}
              className='body1-regular text-text-primary caret-text-accent placeholder:text-primitive-neutral-500 border-line-200 radius-r2 h-12 w-full truncate border px-4 outline-none focus:border-line-700 focus:text-clip'
              onChange={(event) => handleTitleChange(event.target.value)}
            />
            {titleLengthHint ? (
              <p className='caption1-regular text-error'>{titleLengthHint}</p>
            ) : null}
          </div>

          <textarea
            aria-label={write.bodyPlaceholder}
            value={body}
            placeholder={write.bodyPlaceholder}
            className='body1-regular text-text-primary caret-text-accent placeholder:text-primitive-neutral-500 border-line-200 radius-r2 min-h-40 w-full flex-1 resize-none border px-4 py-3 outline-none focus:border-line-700'
            onChange={(event) => setBody(event.target.value)}
          />
        </div>

        {imageUrls.length > 0 ? (
          <div className='scrollbar-hide flex shrink-0 gap-2 overflow-x-auto px-4 pt-2 pb-3'>
            {imageUrls.map((url, index) => (
              <MiniPhotoBox
                key={`${imageSourcesRef.current[index]?.uri ?? url}-${index}`}
                imageUrl={url}
                className='size-[60px]'
                onRemove={() => handleRemoveImage(index)}
              />
            ))}
          </div>
        ) : null}

        <div className='bg-bg-0 shrink-0'>
          <div className='border-line-200 radius-r3 relative flex items-center gap-4 rounded-b-none border-t px-4 pt-4 pb-3'>
            <button
              type='button'
              className='label-semibold text-text-secondary flex items-center gap-1'
              onClick={() => {
                void handlePickPhoto();
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- 정적 사진 아이콘 */}
              <img src='/images/ico_owner_kindergarten_news_photo.svg' alt='' width={24} height={24} />
              {write.photoLabel}
            </button>

            <div className='relative'>
              {showBanner ? (
                <button
                  type='button'
                  className='radius-r2 bg-fill-secondary-700 caption1-regular text-text-primary-inverse absolute bottom-[calc(100%+6px)] font-medium! leading-[18px]! -left-3 z-10 w-max max-w-[min(260px,calc(100vw-96px))] px-3 py-1.5 text-left after:absolute after:top-full after:left-4 after:border-x-[5px] after:border-t-[5px] after:border-x-transparent after:border-t-fill-secondary-700'
                  onClick={openSettingsSheet}
                >
                  {bannerText}
                </button>
              ) : null}
              <button
                type='button'
                className='label-semibold text-text-secondary flex items-center gap-1'
                aria-label={write.settingsAriaLabel}
                onClick={openSettingsSheet}
              >
                <Icon icon='Notification' className='size-6' aria-hidden />
                {write.settingsLabel}
              </button>
            </div>
          </div>
          <BottomCta className='px-4 pt-2'>
            <button
              type='button'
              data-tour='submit-news'
              disabled={!canSubmit || isSubmitting}
              className='radius-r3 body1-bold bg-text-accent text-text-primary-inverse h-14 w-full disabled:bg-fill-secondary-100 disabled:text-text-secondary-inverse'
              onClick={() => void submitNews()}
            >
              {submitLabel}
            </button>
          </BottomCta>
        </div>
      </main>
    </div>
  );
}

function OwnerKindergartenNewsWritePage() {
  return (
    <Suspense fallback={null}>
      <OwnerKindergartenNewsComposer mode='write' />
    </Suspense>
  );
}

export { OwnerKindergartenNewsWritePage, OwnerKindergartenNewsComposer };
