// @vitest-environment jsdom
import type { ButtonHTMLAttributes } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const consent = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));

vi.mock('../model/useTermsConsent', () => ({ useTermsConsent: () => consent.current }));
vi.mock('../lib/useSyncRequiredTermsOverlay', () => ({ useSyncRequiredTermsOverlay: () => {} }));
vi.mock('@shared/lib/bridge', () => ({ useStackNavigation: () => ({ push: () => {} }) }));
vi.mock('@entities/user', () => ({
  OPTIONAL_CONSENT_CONFIG: {},
  USER_AGREEMENT_TERM: {
    TERMS_OF_SERVICE: 'TERMS_OF_SERVICE',
    PRIVACY_POLICY: 'PRIVACY_POLICY',
    AGE_OVER_14: 'AGE_OVER_14',
  },
}));
vi.mock('@knockdog/ui', () => ({
  Icon: () => null,
  ActionButton: ({ variant, size, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & Record<string, unknown>) => (
    <button {...props} />
  ),
}));
vi.mock('@knockdog/ui/lib', () => ({ cn: (...values: unknown[]) => values.filter(Boolean).join(' ') }));

import { requiredTermsConsentContent } from '../config/requiredTermsConsentContent';
import { TermsConsentHost } from './TermsConsentHost';

const optional = { type: 'ANALYTICS_CONSENT', title: '분석 이용 동의', legalDocumentId: 1 };

function setConsent(overrides: Record<string, unknown> = {}) {
  consent.current = {
    isOpen: true,
    screen: { optionalItems: [optional] },
    checkState: {
      required: { TERMS_OF_SERVICE: false, PRIVACY_POLICY: false, AGE_OVER_14: false },
      optional: {},
    },
    legalDocumentIds: undefined,
    hasLegalDocumentIds: true,
    isAllChecked: false,
    isSubmitting: false,
    handleMasterCheckedChange: () => {},
    handleRequiredCheckedChange: () => {},
    handleOptionalCheckedChange: () => {},
    handleSubmit: () => {},
    ...overrides,
  };
}

describe('약관 동의 화면', () => {
  beforeEach(() => setConsent());
  afterEach(cleanup);

  test('선택 항목이 없으면 "동의하지 않아도" 안내를 숨긴다', () => {
    setConsent({ screen: { optionalItems: [] } });
    render(<TermsConsentHost />);
    expect(screen.queryByText(requiredTermsConsentContent.notice)).toBeNull();
  });

  test('선택 항목이 있으면 안내를 보여 준다', () => {
    render(<TermsConsentHost />);
    expect(screen.getByText(requiredTermsConsentContent.notice)).toBeTruthy();
  });

  test('선택 항목만 체크하면 제출할 수 없고 필수 항목만 체크하면 제출할 수 있다', () => {
    const setChecks = (required: boolean) => setConsent({
      checkState: {
        required: { TERMS_OF_SERVICE: required, PRIVACY_POLICY: required, AGE_OVER_14: required },
        optional: { ANALYTICS_CONSENT: !required },
      },
    });
    setChecks(false);
    const { rerender } = render(<TermsConsentHost />);
    const submit = screen.getByRole('button', { name: requiredTermsConsentContent.submitLabel }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    setChecks(true);
    rerender(<TermsConsentHost />);
    expect(submit.disabled).toBe(false);
  });

  test('제출 중에는 전체·개별 체크를 잠근다', () => {
    setConsent({ isSubmitting: true });
    render(<TermsConsentHost />);
    const checks = screen.getAllByRole('button').filter((button) => button.hasAttribute('aria-pressed'));
    expect(checks.length).toBeGreaterThan(3);
    expect(checks.every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
  });

  test('열리면 포커스가 화면 안으로 옮겨지고, Tab이 밖으로 나가지 않으며, 닫히면 돌아간다', () => {
    const outside = document.body.appendChild(document.createElement('button'));
    outside.focus();

    const view = render(<TermsConsentHost />);
    const dialog = screen.getByRole('dialog');
    expect(document.activeElement).toBe(dialog);

    const focusable = [...dialog.querySelectorAll<HTMLElement>('button:not(:disabled)')];
    focusable.at(-1)!.focus();
    fireEvent.keyDown(focusable.at(-1)!, { key: 'Tab' });
    expect(document.activeElement).toBe(focusable[0]);
    fireEvent.keyDown(focusable[0]!, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(focusable.at(-1));

    setConsent({ isOpen: false });
    view.rerender(<TermsConsentHost />);
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });
});
