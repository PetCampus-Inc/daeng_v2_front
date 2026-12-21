import { METHODS } from '../../rpc';
import type {
  AnalyticsLogEventParams,
  AnalyticsLogEventResult,
  AnalyticsLogScreenViewParams,
  AnalyticsLogScreenViewResult,
  AnalyticsSetUserIdParams,
  AnalyticsSetUserIdResult,
  RecordingSupportResult,
  SetRecordingConsentParams,
  SetRecordingConsentResult,
} from './types';

interface AnalyticsRPCSchema {
  [METHODS.analyticsLogEvent]: {
    params: AnalyticsLogEventParams;
    result: AnalyticsLogEventResult;
  };
  [METHODS.analyticsLogScreenView]: {
    params: AnalyticsLogScreenViewParams;
    result: AnalyticsLogScreenViewResult;
  };
  [METHODS.analyticsSetUserId]: {
    params: AnalyticsSetUserIdParams;
    result: AnalyticsSetUserIdResult;
  };
  [METHODS.analyticsGetRecordingSupport]: {
    params: {};
    result: RecordingSupportResult;
  };
  [METHODS.analyticsSetRecordingConsent]: {
    params: SetRecordingConsentParams;
    result: SetRecordingConsentResult;
  };
}

export type { AnalyticsRPCSchema };
