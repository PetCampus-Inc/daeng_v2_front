import type { AttendanceRecordPoop } from '@entities/owner-attendance-record';

import {
  STOOL_STATUS,
  STOOL_STATUS_DEFAULT_IMAGE,
  STOOL_STATUS_IMAGE,
  STOOL_STATUS_LABEL,
  STOOL_STATUS_OPTIONS,
} from '@shared/ui/stool-status';

export const ownerDailyNoticeWriteContent = Object.freeze({
  pageTitle: '알림장 작성',
  pageTitleReadOnly: '알림장 보기',
  draftSaveLabel: '임시 저장',
  editButtonLabel: '수정하기',
  conditionSectionLabel: '컨디션',
  snackSectionLabel: '간식',
  snackPlaceholder: '선택',
  snackCustomPlaceholder: '내용을 입력해 주세요',
  snackCustomLabel: '직접 입력하기',
  snackMaxLength: 300,
  stoolSectionLabel: '배변',
  stoolMemoPlaceholder: '최대 50자까지 작성 가능해요',
  stoolMemoMaxLength: 50,
  noticeSectionLabel: '알림장',
  noticePlaceholder: '700자 이내로 작성해 주세요',
  noticeMaxLength: 700,
  noticeAiDisclosure:
    '작성하신 내용은 AI 강아지 일기 생성에 활용될 수 있어요. 연락처, 주소와 같은 개인정보 작성에 유의해주세요.',
  loadTemplateLabel: '템플릿 불러오기',
  sendButtonLabel: '알림장 보내기',
  scheduleButtonLabel: '보내기 예약',
  scheduleSheetTitle: '예약 발송',
  scheduleChangeTitle: '예약 시간 변경',
  scheduleCustomLabel: '직접 선택',
  scheduleHelp: '오늘 23:59까지 예약할 수 있어요.\n보내기 전까지 수정하거나 예약을 취소할 수 있어요.',
  scheduleBannerHelp: '보내기 전까지 수정하거나 예약을 취소할 수 있어요.',
  scheduleChangeLabel: '시간 변경',
  scheduleCancelLabel: '예약 취소',
  scheduleCancelTitle: '예약을 취소할까요?',
  scheduleCancelDescription: '취소하면 임시저장 상태로 돌아가요.',
  sentBadgeLabel: '보냄',
  readBadgeLabel: '읽음',
  allSentToast: '오늘 알림장을 모두 보냈어요',
  requiredToast: '필수 항목을 작성해주세요',
  requiredFieldHint: '작성해 주세요',
  requiredSelectHint: '선택해 주세요',
  emptyDogOption: '오늘 알림장을 쓸 다른 강아지가 없어요',
  guardianLabel: '보호자',
  emptyDraftTitle: '작성한 내용이 없어요',
  emptyDraftDescription: '내용을 입력한 뒤 다시 시도해 주세요.',
  emptyDraftConfirmLabel: '확인',
  sendConfirmTitle: '알림장을 보낼까요?',
  sendConfirmDescription: '빠진 내용은 없는지 다시 한번 확인해 주세요.',
  editSendConfirmTitle: '수정한 알림장을 보낼까요?',
  editSendConfirmDescription: '보내면 보호자에게 수정 알림이 가요.',
  sendConfirmCloseLabel: '닫기',
  sendConfirmActionLabel: '보내기',
  sendFailedTitle: '알림장을 보내지 못했어요',
  sendFailedDescription: '작성한 내용은 임시저장했어요.\n잠시 후 다시 시도해 주세요.',
  editSendFailedDescription: '잠시 후 다시 시도해 주세요.',
  sendFailedCloseLabel: '닫기',
  sendFailedRetryLabel: '다시 시도',
  loadTemplateConfirmTitle: '템플릿을 불러올까요?',
  loadTemplateConfirmDescription: '불러오면 현재 작성 중인 내용이 사라져요.',
  loadTemplateConfirmNoLabel: '아니요',
  loadTemplateConfirmYesLabel: '예',
  resumeDraftTitle: '작성하던 알림장이 있어요.',
  resumeDraftDescription: '임시저장한 내용을 이어서 쓸까요?',
  resumeDraftNewLabel: '새로 쓰기',
  resumeDraftContinueLabel: '이어 쓰기',
  unsavedExitTitle: '저장하지 않고 나갈까요?',
  unsavedExitDescription: '변경한 내용이 저장되지 않아요.',
  unsavedExitCancelLabel: '닫기',
  unsavedExitConfirmLabel: '나가기',
  expiredTitle: '작성 가능한 시간이 지났어요',
  expiredDescription: '지난 알림장은\n원생 프로필에서 확인할 수 있어요.',
  expiredConfirmLabel: '확인',
});

const CONDITION_OPTIONS = [
  { id: 'ENERGETIC', label: '활력 넘치게 지냈어요' },
  { id: 'USUAL', label: '평소와 비슷했어요' },
  { id: 'RESTED', label: '차분히 휴식했어요' },
  { id: 'WATCH_AFTER_RETURN', label: '기운이 없어 보였어요' },
] as const;

type ConditionOptionId = (typeof CONDITION_OPTIONS)[number]['id'];

const NOTICE_WRITE_STOOL_OPTIONS = STOOL_STATUS_OPTIONS.map((id) => ({
  id,
  label: STOOL_STATUS_LABEL[id],
  image: STOOL_STATUS_IMAGE[id],
  defaultImage: STOOL_STATUS_DEFAULT_IMAGE[id],
})) as ReadonlyArray<{
  id: AttendanceRecordPoop;
  label: string;
  image: string;
  defaultImage: string;
}>;

type NoticeWriteStoolStatus = AttendanceRecordPoop;

export {
  CONDITION_OPTIONS,
  NOTICE_WRITE_STOOL_OPTIONS,
  STOOL_STATUS,
  type ConditionOptionId,
  type NoticeWriteStoolStatus,
};
