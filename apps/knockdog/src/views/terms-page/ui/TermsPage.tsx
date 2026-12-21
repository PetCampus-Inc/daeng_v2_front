'use client';

import { Icon, Switch } from '@knockdog/ui';
import { Header } from '@widgets/Header';
import { useOptionalConsentToggles } from '@features/recording-consent';
import { useStackNavigation } from '@shared/lib/bridge';
import { route } from '@shared/constants/route';

const TERMS_URLS = [
  {
    title: '서비스 이용약관',
    href: route.terms.service.root,
  },
  {
    title: '개인정보 처리방침',
    href: route.terms.privacy.root,
  },
  {
    title: '위치기반서비스 이용약관',
    href: route.terms.location.root,
  },
];

function TermsPage() {
  const { push } = useStackNavigation();
  const optionalConsents = useOptionalConsentToggles();

  return (
    <div className='bg-bg-0 flex min-h-0 flex-1 flex-col'>
      <Header className='h-[66px] shrink-0'>
        <Header.BackButton />
        <Header.Title>이용약관</Header.Title>
      </Header>

      <main>
        {TERMS_URLS.map((term) => (
          <button
            key={term.title}
            type='button'
            className='flex h-[66px] w-full items-center justify-between px-4 text-left'
            onClick={() => push({ pathname: term.href })}
          >
            <span className='h3-medium text-text-primary'>{term.title}</span>
            <Icon icon='ChevronRight' className='text-text-primary size-6' />
          </button>
        ))}

        {optionalConsents.length > 0 ? (
          <section className='border-line-200 mt-4 border-t px-4 pt-6'>
            <h2 className='body1-bold text-text-primary'>선택 동의</h2>
            <div className='flex flex-col'>
              {optionalConsents.map((consent) => (
                <div key={consent.type} className='flex w-full items-center gap-2 py-4'>
                  <div className='flex flex-1 flex-col justify-center'>
                    <span className='body1-bold text-text-primary'>{consent.label}</span>
                    <button
                      type='button'
                      className='body2-regular text-text-secondary self-start underline'
                      onClick={() => push({ pathname: consent.detailPath })}
                    >
                      약관 내용 보기
                    </button>
                  </div>
                  <Switch
                    aria-label={consent.label}
                    pressed={consent.checked}
                    disabled={consent.disabled}
                    onPressedChange={consent.onChange}
                  />
                </div>
              ))}
            </div>
            <p className='body3-regular text-text-tertiary'>동의하지 않아도 똑독의 모든 기능을 이용할 수 있어요.</p>
          </section>
        ) : null}
      </main>
    </div>
  );
}

export { TermsPage };
