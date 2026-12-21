const MEMO_MAX_CONTENT_LENGTH = 2000;
const MEMO_MAX_PHOTO_COUNT = 5;
/** 저장한 유치원 메모를 새로 쓰거나 고칠 때 입력할 수 있는 최대 글자 수 (바텀시트 입력용) */
const MEMO_INPUT_MAX_CONTENT_LENGTH = 100;

function countMemoCharacters(value: string) {
  return Array.from(value).length;
}

function truncateMemoContent(value: string, maxLength = MEMO_MAX_CONTENT_LENGTH) {
  return Array.from(value).slice(0, maxLength).join('');
}

function normalizeMemoContent(value: string) {
  return value.trim();
}

export {
  countMemoCharacters,
  MEMO_INPUT_MAX_CONTENT_LENGTH,
  MEMO_MAX_CONTENT_LENGTH,
  MEMO_MAX_PHOTO_COUNT,
  normalizeMemoContent,
  truncateMemoContent,
};
