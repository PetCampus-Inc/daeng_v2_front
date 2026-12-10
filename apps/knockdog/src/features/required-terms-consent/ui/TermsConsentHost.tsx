'use client';

import { ActionButton, Icon } from '@knockdog/ui';

import { OPTIONAL_CONSENT_CONFIG } from '@entities/user';
import { useStackNavigation } from '@shared/lib/bridge';

import { requiredTermsConsentContent } from '../config/requiredTermsConsentContent';
import { useSyncRequiredTermsOverlay } from '../lib/useSyncRequiredTermsOverlay';
import { canSubmitA } from '../lib/termsCheckState';
import { useModalFocus } from '../lib/useModalFocus';
import { useTermsConsent } from '../model/useTermsConsent';
import { TermsItemCheckControl, TermsMasterCheckControl } from './TermsCheckControl';

/** 약관 동의 전체 화면. A: 필수(+선택) 약관, B: 선택 항목만. 뒤로가기가 없고 탭 화면 위에 덮인다. */
function TermsConsentHost() {
  const { push } = useStackNavigation();
  const {
    isOpen,
    screen,
    checkState,
    legalDocumentIds,
    hasLegalDocumentIds,
    isAllChecked,
    isSubmitting,
    handleMasterCheckedChange,
    handleRequiredCheckedChange,
    handleOptionalCheckedChange,
    handleSubmit,
  } = useTermsConsent();

  useSyncRequiredTermsOverlay(isOpen);
  const dialogRef = useModalFocus<HTMLDivElement>(isOpen && screen !== null);

  if (!isOpen || !screen) return null;

  const isScreenA = screen.type === 'A';
  const { screenB } = requiredTermsConsentContent;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role='dialog'
      aria-modal='true'
      aria-label={requiredTermsConsentContent.header}
      className='z-modal bg-bg-0 fixed inset-0 flex flex-col outline-none'
    >
      <header className='flex h-14 shrink-0 items-center justify-center pt-[env(safe-area-inset-top)]'>
        <h1 className='body1-bold text-text-primary'>{requiredTermsConsentContent.header}</h1>
      </header>

      <div className='flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 pt-6'>
        <div className='flex flex-col gap-2'>
          <h2 className='title2-bold text-text-primary'>
            {isScreenA ? requiredTermsConsentContent.titleA : screenB.title}
          </h2>
          {isScreenA ? null : <p className='body2-regular text-text-secondary'>{screenB.description}</p>}
        </div>

        <div className='flex flex-col gap-2'>
          <button
            type='button'
            className='border-line-200 radius-r2 flex w-full items-center gap-2 border bg-bg-0 p-4 text-left'
            aria-pressed={isAllChecked}
            disabled={isSubmitting}
            onClick={() => handleMasterCheckedChange(!isAllChecked)}
          >
            <TermsMasterCheckControl checked={isAllChecked} />
            <span className='body1-bold text-text-secondary min-w-0 flex-1'>
              {requiredTermsConsentContent.masterLabel}
            </span>
          </button>

          <div className='flex w-full flex-col'>
            {isScreenA
              ? requiredTermsConsentContent.items.map((item) => {
                  const isChecked = checkState.required[item.id];
                  const hasDetailUrl = 'detailUrl' in item && Boolean(item.detailUrl);

                  return (
                    <div key={item.id} className='flex items-center gap-2 px-4 py-3'>
                      <button
                        type='button'
                        className='flex min-w-0 flex-1 items-center gap-2 text-left'
                        aria-pressed={isChecked}
                        disabled={isSubmitting}
                        onClick={() => handleRequiredCheckedChange(item.id, !isChecked)}
                      >
                        <TermsItemCheckControl checked={isChecked} />
                        <span className='body2-semibold text-text-secondary min-w-0 flex-1'>{item.label}</span>
                      </button>
                      {hasDetailUrl ? (
                        <button
                          type='button'
                          className='text-text-secondary flex size-6 shrink-0 items-center justify-center'
                          aria-label={`${item.label} 상세 보기`}
                          onClick={() => {
                            const versionId =
                              'legalDocumentKey' in item ? legalDocumentIds?.[item.legalDocumentKey] : undefined;
                            void push({ pathname: item.detailUrl!, query: versionId != null ? { versionId } : undefined });
                          }}
                        >
                          <Icon icon='ChevronRight' className='size-6' />
                        </button>
                      ) : null}
                    </div>
                  );
                })
              : null}

            {screen.optionalItems.map((item) => {
              const isChecked = checkState.optional[item.type] === true;
              const config = OPTIONAL_CONSENT_CONFIG[item.type];

              return (
                <div key={item.type} className='flex items-center gap-2 px-4 py-3'>
                  <button
                    type='button'
                    className='flex min-w-0 flex-1 items-center gap-2 text-left'
                    aria-pressed={isChecked}
                    disabled={isSubmitting}
                    onClick={() => handleOptionalCheckedChange(item.type, !isChecked)}
                  >
                    <TermsItemCheckControl checked={isChecked} />
                    <span className='body2-semibold text-text-secondary min-w-0 flex-1'>{item.title}</span>
                  </button>
                  {config ? (
                    <button
                      type='button'
                      className='text-text-secondary flex size-6 shrink-0 items-center justify-center'
                      aria-label={`${item.title} 상세 보기`}
                      onClick={() =>
                        void push({ pathname: config.detailPath, query: { versionId: item.legalDocumentId } })
                      }
                    >
                      <Icon icon='ChevronRight' className='size-6' />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>

          {/* "동의하지 않아도"는 선택 항목 이야기라, 필수만 보일 때는 숨긴다. */}
          {isScreenA && screen.optionalItems.length === 0 ? null : (
            <p className='body3-regular text-text-tertiary px-4'>
              {isScreenA ? requiredTermsConsentContent.notice : screenB.footnote}
            </p>
          )}
        </div>
      </div>

      <div className='px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]'>
        <ActionButton
          type='button'
          variant='primaryFill'
          size='large'
          className='w-full'
          disabled={isScreenA ? !canSubmitA(checkState) || isSubmitting || !hasLegalDocumentIds : isSubmitting}
          onClick={() => void handleSubmit()}
        >
          {requiredTermsConsentContent.submitLabel}
        </ActionButton>
      </div>
    </div>
  );
}

export { TermsConsentHost };
