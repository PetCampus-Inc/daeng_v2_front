import { USER_AGREEMENT_TERM, type UserAgreementTerm } from '@entities/user';
import { route } from '@shared/constants/route';

const requiredTermsConsentContent = {
  header: '약관 동의',
  titleA: '똑독 이용을 위해 약관에 동의해 주세요',
  masterLabel: '약관 전체 동의',
  notice: '동의하지 않아도 똑독의 모든 기능을 이용할 수 있어요.',
  submitLabel: '시작하기',
  items: [
    {
      id: USER_AGREEMENT_TERM.TERMS_OF_SERVICE,
      label: '[필수] 서비스 이용약관 동의',
      detailUrl: route.terms.service.root,
      legalDocumentKey: 'TERMS_OF_SERVICE',
    },
    {
      id: USER_AGREEMENT_TERM.PRIVACY_POLICY,
      label: '[필수] 개인정보 수집·이용 동의',
      detailUrl: route.terms.privacy.root,
      legalDocumentKey: 'PRIVACY_POLICY',
    },
    {
      id: USER_AGREEMENT_TERM.AGE_OVER_14,
      label: '[필수] 만 14세 이상입니다',
    },
  ],
  screenB: {
    title: '새로운 이용 약관이 추가됐어요',
    description:
      '똑독을 더 편하게 고치기 위한 앱 이용 분석 항목이에요. 동의하지 않아도 모든 기능을 그대로 쓸 수 있어요.',
    footnote: '나중에 마이페이지에서 동의를 철회할 수 있어요.',
    submitFailed: '동의 설정에 실패했어요. 잠시 후 다시 시도해 주세요.',
  },
} as const satisfies {
  header: string;
  titleA: string;
  masterLabel: string;
  notice: string;
  submitLabel: string;
  items: ReadonlyArray<{
    id: UserAgreementTerm;
    label: string;
    detailUrl?: string;
    legalDocumentKey?: 'TERMS_OF_SERVICE' | 'PRIVACY_POLICY';
  }>;
  screenB: { title: string; description: string; footnote: string; submitFailed: string };
};

type RequiredTermsConsentItemId = UserAgreementTerm;

export { requiredTermsConsentContent, type RequiredTermsConsentItemId };
