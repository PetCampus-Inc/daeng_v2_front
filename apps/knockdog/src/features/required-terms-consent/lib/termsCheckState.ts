import { USER_AGREEMENT_TERM, type UserAgreementTerm } from '@entities/user';

type RequiredCheckState = Record<UserAgreementTerm, boolean>;

type TermsCheckState = {
  required: RequiredCheckState;
  optional: Record<string, boolean>;
};

const REQUIRED_IDS = Object.values(USER_AGREEMENT_TERM);

function build(checked: boolean, optionalTypes: string[]): TermsCheckState {
  return {
    required: Object.fromEntries(REQUIRED_IDS.map((id) => [id, checked])) as RequiredCheckState,
    optional: Object.fromEntries(optionalTypes.map((type) => [type, checked])),
  };
}

/** 모두 미체크. 선택 항목도 기본은 미체크다. */
const initialCheckState = (optionalTypes: string[]): TermsCheckState => build(false, optionalTypes);

/** 전체 동의 체크 상태로 모든 필수·선택 항목을 한꺼번에 맞춘다. */
const setMaster = (checked: boolean, optionalTypes: string[]): TermsCheckState => build(checked, optionalTypes);

/** 필수 3개와 모든 선택 항목이 체크되어야 전체 동의가 켜진다. */
const isMasterChecked = (state: TermsCheckState): boolean =>
  REQUIRED_IDS.every((id) => state.required[id]) && Object.values(state.optional).every(Boolean);

/** A 화면 제출은 필수 3개만 본다(선택은 미체크여도 된다). */
const canSubmitA = (state: TermsCheckState): boolean => REQUIRED_IDS.every((id) => state.required[id]);

export { canSubmitA, initialCheckState, isMasterChecked, setMaster, type TermsCheckState };
