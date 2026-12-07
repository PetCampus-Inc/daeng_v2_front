import type { MemoResponse } from '../api/getMemo';
import { countMemoCharacters, MEMO_INPUT_MAX_CONTENT_LENGTH } from './memoContent';

/**
 * 개편 전에 쓴 '레거시 메모'인지 판정한다.
 * 사진이 있거나 본문이 새 메모 한도(100자)를 넘으면 레거시이고, 이런 메모는 새 메모 입력 시트로 고칠 수 없다.
 */
const isLegacyMemo = (memo: Pick<MemoResponse, 'content' | 'photos'>): boolean => {
  const hasPhotos = (memo.photos ?? []).length > 0;
  const isOverInputLimit = countMemoCharacters(memo.content ?? '') > MEMO_INPUT_MAX_CONTENT_LENGTH;

  return hasPhotos || isOverInputLimit;
};

export { isLegacyMemo };
