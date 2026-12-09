import { describe, expect, it } from 'vitest';

import { canSubmitA, initialCheckState, isMasterChecked, setMaster } from './termsCheckState';

const OPT = ['ANALYTICS_CONSENT'];

describe('termsCheckState', () => {
  it('initialCheckState_allFalse_withOptionalKeys', () => {
    expect(initialCheckState(OPT)).toEqual({
      required: { TERMS_OF_SERVICE: false, PRIVACY_POLICY: false, AGE_OVER_14: false },
      optional: { ANALYTICS_CONSENT: false },
    });
  });

  it('setMaster_true_checksAllRequiredAndOptional', () => {
    const state = setMaster(true, OPT);
    expect(Object.values(state.required).every(Boolean)).toBe(true);
    expect(state.optional).toEqual({ ANALYTICS_CONSENT: true });
  });

  it('setMaster_false_clearsAll', () => {
    const state = setMaster(false, OPT);
    expect(Object.values(state.required).some(Boolean)).toBe(false);
    expect(state.optional).toEqual({ ANALYTICS_CONSENT: false });
  });

  it('isMasterChecked_falseWhenOptionalUnchecked', () => {
    const state = { ...setMaster(true, OPT), optional: { ANALYTICS_CONSENT: false } };
    expect(isMasterChecked(state)).toBe(false);
  });

  it('isMasterChecked_trueWhenRequiredOnlyAndNoOptionalItems', () => {
    expect(isMasterChecked(setMaster(true, []))).toBe(true);
  });

  it('canSubmitA_requiresThreeRequired_ignoresOptional', () => {
    const all = { ...setMaster(true, OPT), optional: { ANALYTICS_CONSENT: false } };
    expect(canSubmitA(all)).toBe(true);
    expect(canSubmitA({ ...all, required: { ...all.required, AGE_OVER_14: false } })).toBe(false);
  });
});
