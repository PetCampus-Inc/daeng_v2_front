const NOTICE_SNACK_OPTIONS_KEY = 'owner-notice-snack-options';

function readNoticeSnackOptions() {
  if (typeof window === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(NOTICE_SNACK_OPTIONS_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  } catch {
    return [];
  }
}

function writeNoticeSnackOptions(options: string[]) {
  window.localStorage.setItem(NOTICE_SNACK_OPTIONS_KEY, JSON.stringify(options));
  return options;
}

function saveNoticeSnackOption(value: string) {
  const next = value.trim();
  if (!next) return readNoticeSnackOptions();
  return writeNoticeSnackOptions([next, ...readNoticeSnackOptions().filter((item) => item !== next)]);
}

function removeNoticeSnackOption(value: string) {
  return writeNoticeSnackOptions(readNoticeSnackOptions().filter((item) => item !== value));
}

export { readNoticeSnackOptions, removeNoticeSnackOption, saveNoticeSnackOption };
