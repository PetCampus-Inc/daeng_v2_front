import type { BUSINESS_STATUS_LABELS, OPERATION_STATUS, PICKUP, SERVICE_TAGS } from '../config/enum';

/** 보호자와 유치원의 연결 상태. ATTENDING=현재 연결(다니는 중), ATTENDED=연결 해제 이력(다녔던 곳) */
export type KindergartenConnectionStatus = 'ATTENDING' | 'ATTENDED';

export interface BusinessStatus {
  code?: keyof typeof BUSINESS_STATUS_LABELS | null;
  title: string;
  description: string;
}
export interface Kindergarten {
  id: string;
  /** 앱 리뷰 등 `/schools/{schoolId}` API 키. 미등록 유치원은 null */
  schoolId?: number | string | null;
  schoolStatus?: string;
  title: string;
  ctg: string;
  operationTimes: {
    startTime: string;
    endTime: string;
  };
  businessStatus: BusinessStatus;
  operationStatus: keyof typeof OPERATION_STATUS;
  price: number;
  /** 위치 정보가 없으면 서버가 null을 내려준다 */
  dist: number | null;
  coords: {
    lat: number;
    lng: number;
  };
  roadAddress: string;
  reviewCount: number;
  rating?: number;
  verified?: boolean;
  attending?: boolean;
  /** 서버가 아직 내려주지 않는 환경에서는 undefined, 연결 이력이 없으면 null */
  connectionStatus?: KindergartenConnectionStatus | null;
  serviceTags: (keyof typeof SERVICE_TAGS)[];
  pickupType: keyof typeof PICKUP;
  banner: string[];
  bookmarked: boolean;
  memoDate: string;
  phoneNumber: string;
}
