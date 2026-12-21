import { STORAGE_KEYS } from '@shared/constants/storage';
import { safeLocalStorage, safeSessionStorage } from '@shared/lib/storage';

const ACCOUNT_STORAGE_KEYS = [
  STORAGE_KEYS.RECENTLY_VIEWED_PLACE,
  STORAGE_KEYS.RECENTLY_SEARCHED_KEYWORD,
  STORAGE_KEYS.KINDERGARTEN_NEWS_RECENT_SEARCH,
  STORAGE_KEYS.MYPAGE_ROLE_VIEW,
  STORAGE_KEYS.GUARDIAN_SELECTED_PET,
  STORAGE_KEYS.GUARDIAN_KINDERGARTEN_MOCK,
  STORAGE_KEYS.GUARDIAN_RESERVATION_BOOKINGS,
  STORAGE_KEYS.OWNER_DAILY_TAB,
  STORAGE_KEYS.OWNER_NOTICE_RETURN_AT,
  STORAGE_KEYS.OWNER_DAILY_ALL_SENT_TOAST,
  STORAGE_KEYS.OWNER_DAILY_VIEW,
  STORAGE_KEYS.LINKED_SOCIAL_USER,
  STORAGE_KEYS.POST_SIGN_UP_REDIRECT,
  STORAGE_KEYS.PENDING_SIGN_UP_ANALYTICS,
  STORAGE_KEYS.BASE_POINT_TYPE,
  'dog-neighbors:intro',
  'dog-neighbors:radius',
  'diary-onboarding-seen',
  'guardian-album-last-viewed-at',
  'guardian-diary-segment',
  'diary-records',
  'diary-home-return',
  'diary-removed-dates',
  'diary-generate-draft',
  'role_conversion_owner_verification',
  'role_conversion_register_form_draft',
  'role_conversion_release_permission_reason_draft',
  'role_conversion_kindergarten_draft',
  'owner_kindergarten_edit_form_draft',
  'owner_kindergarten_pricing_edit_form_draft',
  'checklist_answers',
];

const ACCOUNT_STORAGE_PREFIXES = [
  STORAGE_KEYS.OWNER_DAILY_NOTICE_DRAFT_PREFIX,
  `${STORAGE_KEYS.OWNER_NOTICE_TEMPLATE_LOAD}:`,
  `${STORAGE_KEYS.OWNER_NOTICE_TEMPLATE_ROUNDTRIP}:`,
  `${STORAGE_KEYS.OWNER_KINDERGARTEN_NEWS_DRAFT}:`,
  `${STORAGE_KEYS.OWNER_KINDERGARTEN_NEWS_SETTINGS_BANNER_DISMISSED}:`,
  'walk-mission-writer:',
];

const clearAccountStorage = () => {
  for (const key of ACCOUNT_STORAGE_KEYS) {
    safeLocalStorage.remove(key);
    safeSessionStorage.remove(key);
  }

  if (typeof window === 'undefined') return;

  for (const storageName of ['localStorage', 'sessionStorage'] as const) {
    try {
      const storage = window[storageName];
      for (const key of Object.keys(storage)) {
        if (ACCOUNT_STORAGE_PREFIXES.some((prefix) => key.startsWith(prefix))) {
          storage.removeItem(key);
        }
      }
    } catch (error) {
      console.warn('Failed to clear account storage:', error);
    }
  }
};

export { clearAccountStorage };
