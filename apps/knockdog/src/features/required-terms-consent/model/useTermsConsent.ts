'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  useOptionalConsentsQuery,
  usePostUserAgreementsMutation,
  usePutOptionalConsentMutation,
  useUserAgreementsStatusQuery,
  useUserStore,
} from '@entities/user';
import { useRecordingSupportStore } from '@features/recording-consent';
import { useForcedUpdateStore } from '@shared/store/forcedUpdateStore';
import { clearPostSignUpRedirect, consumePostSignUpRedirect, peekPostSignUpRedirect } from '@shared/lib/auth/postSignUpRedirect';
import {
  consumePendingSignUpAnalytics,
  peekPendingSignUpAnalytics,
  trackSignUp,
  trackSignupStep,
} from '@shared/lib/analytics';
import { useStackNavigation } from '@shared/lib/bridge';
import { isNativeWebView } from '@shared/lib/device';
import { toast } from '@shared/ui/toast';

import { requiredTermsConsentContent, type RequiredTermsConsentItemId } from '../config/requiredTermsConsentContent';

import { shouldOpenTermsConsent } from '../lib/shouldOpenTermsConsent';
import { resolveTermsConsentScreen, type TermsConsentScreen } from '../lib/resolveTermsConsentScreen';
import { canSubmitA, initialCheckState, isMasterChecked, setMaster, type TermsCheckState } from '../lib/termsCheckState';

declare global {
  interface Window {
    __knockdogNativeTabFocused?: boolean;
  }
}

/**
 * 네이티브 focus 이벤트가 타이밍 이슈로 누락되면 시트가 영영 안 열리고,
 * 그 안에서 소비돼야 할 가입 후 리다이렉트(초대 가입신청서 등)도 영영 소비되지 못해
 * "내 주변" 화면에 멈춘 것처럼 보일 수 있다. 일정 시간 뒤엔 focus로 간주해 안전망을 둔다.
 */
const TAB_FOCUS_FALLBACK_MS = 2_000;

/** 스택 화면(권한 안내 등)이 탭 WebView를 덮는 동안 약관 시트를 열지 않는다. */
function useIsNativeTabFocused() {
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isNativeWebView()) {
      setIsFocused(true);
      return;
    }

    const handleFocus = () => setIsFocused(true);
    const handleBlur = () => setIsFocused(false);

    window.addEventListener('knockdog:native-tab-focus', handleFocus);
    window.addEventListener('knockdog:native-tab-blur', handleBlur);
    setIsFocused(window.__knockdogNativeTabFocused === true);

    const fallbackTimer = window.setTimeout(() => {
      if (window.__knockdogNativeTabFocused !== false) setIsFocused(true);
    }, TAB_FOCUS_FALLBACK_MS);

    return () => {
      window.removeEventListener('knockdog:native-tab-focus', handleFocus);
      window.removeEventListener('knockdog:native-tab-blur', handleBlur);
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  return isFocused;
}

function useTermsConsent() {
  const { reset } = useStackNavigation();
  const userId = useUserStore((state) => state.user?.userId);
  const isNativeTabFocused = useIsNativeTabFocused();
  const recordingSupported = useRecordingSupportStore((state) => state.supported);
  const isUpdateRequired = useForcedUpdateStore((state) => state.isRequired);
  const agreementsStatusQuery = useUserAgreementsStatusQuery(userId);
  const optionalConsentsQuery = useOptionalConsentsQuery(userId);
  const { mutateAsync: submitAgreements } = usePostUserAgreementsMutation();
  const { mutateAsync: putOptionalConsent } = usePutOptionalConsentMutation(userId);
  const [isSubmitting, setIsSubmitting] = useState(false);
  /** 제출하는 동안 화면 종류와 항목을 붙잡아 둔다(필수 동의가 반영되며 B로 바뀌거나 항목이 줄어 번쩍이지 않게). */
  const [frozenScreen, setFrozenScreen] = useState<TermsConsentScreen>(null);
  const [checkState, setCheckState] = useState<TermsCheckState>(() => initialCheckState([]));
  const previousUserIdRef = useRef(userId);
  const hasTrackedTermsViewRef = useRef(false);
  const documentIds = agreementsStatusQuery.data?.data?.currentLegalDocumentIds;
  const hasLegalDocumentIds = documentIds?.TERMS_OF_SERVICE != null && documentIds?.PRIVACY_POLICY != null;
  const documentKey = hasLegalDocumentIds ? `${documentIds.TERMS_OF_SERVICE}:${documentIds.PRIVACY_POLICY}` : null;

  const hasAgreedRequiredTerms = agreementsStatusQuery.isSuccess
    ? agreementsStatusQuery.data?.data?.hasAgreedRequiredTerms === true
    : undefined;
  // 앱이 분석을 지원하면 선택 동의 목록 조회가 끝날 때까지(실패 포함) 기다려, 선택 항목이 뒤늦게 끼어들지 않게 한다.
  const optionalConsentsSettled = optionalConsentsQuery.isSuccess || optionalConsentsQuery.isError;
  const isWaitingOptionalConsents = recordingSupported === true && !optionalConsentsSettled;
  const liveScreen = resolveTermsConsentScreen({
    hasAgreedRequiredTerms: isWaitingOptionalConsents ? undefined : hasAgreedRequiredTerms,
    recordingSupported,
    items: optionalConsentsQuery.data?.items,
  });
  const screen = isSubmitting ? frozenScreen : liveScreen;
  const isOpen = shouldOpenTermsConsent({
    hasScreen: screen !== null,
    userId,
    isSubmitting,
    isNativeTabFocused,
    isUpdateRequired,
  });
  const optionalItems = screen?.optionalItems ?? [];
  const screenKey = screen
    ? `${screen.type}:${documentKey}:${screen.optionalItems.map((item) => `${item.type}@${item.legalDocumentId}`).join(',')}`
    : null;

  // 이미 필수 약관에 동의한 상태라 화면이 뜨지 않는 경우, 제출 시점에만
  // 소비되던 가입 후 리다이렉트(초대 가입신청서 등)가 영영 소비되지 못해
  // "내 주변" 화면에 멈춘 것처럼 보일 수 있어 여기서도 한 번 더 소비를 시도한다.
  useEffect(() => {
    if (!userId || !agreementsStatusQuery.isSuccess || hasAgreedRequiredTerms !== true) return;

    // 이동이 성공한 뒤에만 지운다 — 실패 시 저장된 값을 남겨 다음 시도에서 다시 소비되게 한다.
    const redirectTo = peekPostSignUpRedirect();
    if (!redirectTo) return;

    reset(redirectTo)
      .then(() => clearPostSignUpRedirect())
      .catch(() => {
        toast({
          title: '다음 화면으로 이동하지 못했어요. 다시 시도해 주세요.',
          shape: 'square',
          position: 'top',
        });
      });
  }, [userId, agreementsStatusQuery.isSuccess, hasAgreedRequiredTerms, reset]);

  // 화면이 새로 열리거나 약관·항목 버전이 바뀌면 체크를 모두 비운다(선택 항목도 기본 미체크). 제출 중에는 화면이 고정이라 키가 바뀌지 않는다.
  useEffect(() => {
    if (previousUserIdRef.current !== userId) {
      previousUserIdRef.current = userId;
      hasTrackedTermsViewRef.current = false;
    }
    if (screenKey == null) return;
    setCheckState(initialCheckState(optionalItems.map((item) => item.type)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 키가 바뀔 때만 초기화한다.
  }, [screenKey, userId]);

  const shouldTrackTermsView = isOpen && screen?.type === 'A';
  useEffect(() => {
    if (!shouldTrackTermsView || hasTrackedTermsViewRef.current) return;
    hasTrackedTermsViewRef.current = true;
    const pending = peekPendingSignUpAnalytics();
    trackSignupStep({ flow_id: pending?.flow_id, step: 'terms', phase: 'view' });
  }, [shouldTrackTermsView, userId]);

  const isAllChecked =
    screen?.type === 'B'
      ? optionalItems.length > 0 && optionalItems.every((item) => checkState.optional[item.type])
      : isMasterChecked(checkState);

  const handleMasterCheckedChange = useCallback(
    (checked: boolean) => setCheckState(setMaster(checked, optionalItems.map((item) => item.type))),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 항목 종류가 바뀌면 screenKey가 바뀐다.
    [screenKey]
  );

  const handleRequiredCheckedChange = useCallback((id: RequiredTermsConsentItemId, checked: boolean) => {
    setCheckState((prev) => ({ ...prev, required: { ...prev.required, [id]: checked } }));
  }, []);

  const handleOptionalCheckedChange = useCallback((type: string, checked: boolean) => {
    setCheckState((prev) => ({ ...prev, optional: { ...prev.optional, [type]: checked } }));
  }, []);

  /** 보여 준 선택 항목마다 체크 값(미체크도 "동의 안 함"으로)을 서버에 보낸다. 모두 성공했는지 돌려준다. */
  const submitOptionalItems = useCallback(
    async (items: typeof optionalItems) => {
      const results = await Promise.allSettled(
        items.map((item) =>
          putOptionalConsent({
            type: item.type,
            legalDocumentId: item.legalDocumentId,
            agreed: checkState.optional[item.type] === true,
          })
        )
      );
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          console.error('[useTermsConsent] 선택 동의 저장 실패:', items[index]?.type, result.reason);
        }
      });
      return results.every((result) => result.status === 'fulfilled');
    },
    [checkState.optional, putOptionalConsent]
  );

  const handleSubmitA = useCallback(async () => {
    if (screen?.type !== 'A' || !canSubmitA(checkState) || isSubmitting) return;

    const agreedTerms = requiredTermsConsentContent.items.map((item) => item.id);
    const legalDocumentIds = agreementsStatusQuery.data?.data?.currentLegalDocumentIds;
    if (!hasLegalDocumentIds || !legalDocumentIds) {
      toast({
        title: '약관 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.',
        shape: 'square',
        position: 'top',
      });
      void agreementsStatusQuery.refetch();
      return;
    }

    const pending = peekPendingSignUpAnalytics();
    trackSignupStep({ flow_id: pending?.flow_id, step: 'terms', phase: 'submit' });

    setFrozenScreen(screen);
    setIsSubmitting(true);
    try {
      await submitAgreements({ agreedTerms, legalDocumentIds });
    } catch (error) {
      const pendingOnError = peekPendingSignUpAnalytics();
      trackSignupStep({
        flow_id: pendingOnError?.flow_id,
        step: 'terms',
        phase: 'result',
        result: 'failed',
      });
      console.error('[useTermsConsent] 약관 동의 실패:', error);
      toast({
        title: '약관 동의에 실패했어요. 잠시 후 다시 시도해 주세요.',
        shape: 'square',
        position: 'top',
      });
      setIsSubmitting(false);
      setFrozenScreen(null);
      return;
    }

    const completed = consumePendingSignUpAnalytics();
    const redirectTo = consumePostSignUpRedirect();
    trackSignupStep({
      flow_id: completed?.flow_id,
      step: 'terms',
      phase: 'result',
      result: 'success',
    });
    if (completed) {
      trackSignUp({
        method: completed.method,
        signup_source: completed.signup_source,
        flow_id: completed.flow_id,
      });
    }

    // 선택 항목 저장이 실패해도 필수 동의는 되돌리지 않는다. 남은 항목은 B 화면에서 다시 묻는다.
    await submitOptionalItems(screen.optionalItems);
    setIsSubmitting(false);
    setFrozenScreen(null);

    if (redirectTo) {
      try {
        await reset(redirectTo);
      } catch {
        toast({
          title: '다음 화면으로 이동하지 못했어요. 다시 시도해 주세요.',
          shape: 'square',
          position: 'top',
        });
      }
    }
  }, [agreementsStatusQuery, checkState, hasLegalDocumentIds, isSubmitting, reset, screen, submitAgreements, submitOptionalItems]);

  const handleSubmitB = useCallback(async () => {
    if (screen?.type !== 'B' || isSubmitting) return;

    setFrozenScreen(screen);
    setIsSubmitting(true);
    const allSucceeded = await submitOptionalItems(screen.optionalItems);
    setIsSubmitting(false);
    setFrozenScreen(null);
    if (!allSucceeded) {
      toast({ title: requiredTermsConsentContent.screenB.submitFailed, shape: 'square', position: 'top' });
    }
  }, [isSubmitting, screen, submitOptionalItems]);

  const handleSubmit = useCallback(
    () => (screen?.type === 'B' ? handleSubmitB() : handleSubmitA()),
    [handleSubmitA, handleSubmitB, screen?.type]
  );

  return {
    isOpen,
    screen,
    checkState,
    legalDocumentIds: documentIds,
    hasLegalDocumentIds,
    isAllChecked,
    isSubmitting,
    handleMasterCheckedChange,
    handleRequiredCheckedChange,
    handleOptionalCheckedChange,
    handleSubmit,
  };
}

export { useTermsConsent };
