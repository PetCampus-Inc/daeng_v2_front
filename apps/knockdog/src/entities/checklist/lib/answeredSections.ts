import type { AnswersResponse } from '../api/answers';
import { getChecklistChip } from '../config/questionMap';

/**
 * 저장된 체크리스트 응답에서 화면에 보여줄 항목(칩·메모)이 있는 섹션만 뽑는다.
 * 체크리스트 화면과 상담 체크리스트 배너가 '저장된 체크리스트가 있는지'를 같은 기준으로 판단하기 위해 함께 쓴다.
 */
const toAnsweredChecklistSections = (checklist: AnswersResponse | undefined) =>
  checklist?.sections
    ?.map((section) => ({
      ...section,
      chips: section.answers.flatMap((answer) => {
        const chip = getChecklistChip(answer.questionId, answer.question, String(answer.value ?? ''));
        return chip ? [{ ...chip, key: answer.questionId }] : [];
      }),
      memos: section.answers.flatMap((answer) => {
        const memo = answer.memo?.trim() ?? '';
        return memo ? [{ key: answer.questionId, question: answer.question, memo }] : [];
      }),
    }))
    .filter((section) => section.chips.length > 0 || section.memos.length > 0) ?? [];

export { toAnsweredChecklistSections };
