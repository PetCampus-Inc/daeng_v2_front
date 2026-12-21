import { formatDogName } from '@knockdog/ui/lib';

import { NOTIFICATION_INBOX_TYPE } from '@views/notification-inbox-page/config/notificationInboxTypes';
import { ellipsisText } from '@shared/utils';

interface NotificationInboxMessage {
  title: string;
  body: string;
}

interface BuildNotificationInboxMessageOptions {
  schoolName?: string;
  audience?: string;
  guardianName?: string;
  comment?: string;
  unsentCount?: number | null;
}

function toCommentPreview(comment: string | undefined) {
  const trimmed = comment?.trim() ?? '';
  if (!trimmed) return '알림장에서 댓글을 확인해 보세요.';
  return `'${ellipsisText(trimmed, 20)}'`;
}

/**
 * 알림장 PRD 알림 문구.
 * API 연동 시 서버 문구를 우선하고, 없으면 이 템플릿으로 폴백한다.
 */
function buildNotificationInboxMessage(
  type: string,
  petName: string,
  options: BuildNotificationInboxMessageOptions = {}
): NotificationInboxMessage {
  const schoolName = options.schoolName?.trim() || '유치원';
  const displaySchoolName = ellipsisText(schoolName, 10);
  const dogName = petName.trim() || '강아지';
  const guardianName = options.guardianName?.trim() ?? '';
  const unsentCount =
    typeof options.unsentCount === 'number' && options.unsentCount > 0 ? Math.floor(options.unsentCount) : null;

  switch (type) {
    case NOTIFICATION_INBOX_TYPE.CONNECTION_COMPLETED:
    case NOTIFICATION_INBOX_TYPE.SCHOOL_MEMBERSHIP_APPROVED:
      return {
        title: '유치원 연결이 완료됐어요',
        body: '이제 똑독에서 유치원 생활을 모아볼 수 있어요',
      };
    case NOTIFICATION_INBOX_TYPE.ATTENDANCE_COMMENT_CREATED:
      if (options.audience === 'GUARDIAN') {
        return {
          title: `${schoolName}에서 댓글을 남겼어요`,
          body: toCommentPreview(options.comment),
        };
      }
      return {
        title: guardianName ? `${guardianName} 보호자가 댓글을 남겼어요` : '보호자가 댓글을 남겼어요',
        body: toCommentPreview(options.comment),
      };
    case 'ATTENDANCE_RECORD_UNSENT_REMINDER':
      return {
        title: '아직 보내지 않은 알림장이 있어요',
        body: unsentCount
          ? `오늘 알림장 ${unsentCount}건을 23:59까지 보낼 수 있어요.`
          : '오늘 알림장을 23:59까지 보낼 수 있어요.',
      };
    case 'ATTENDANCE_RECORD_SCHEDULE_FAILED':
      return {
        title: '예약한 알림장을 보내지 못했어요',
        body: `${dogName} 알림장을 다시 보내 주세요.`,
      };
    case NOTIFICATION_INBOX_TYPE.DAILY_NOTICE_ARRIVED:
    case NOTIFICATION_INBOX_TYPE.ATTENDANCE_RECORD_CREATED:
    case NOTIFICATION_INBOX_TYPE.ATTENDANCE_RECORD_UPDATED:
      return {
        title: `${formatDogName(petName, '의')} 알림장이 도착했어요`,
        body: '우리 아이의 하루를 똑독에서 확인해 보세요.',
      };
    case NOTIFICATION_INBOX_TYPE.CONNECTION_APPLY_SENT:
    case NOTIFICATION_INBOX_TYPE.GUARDIAN_APPLICATION_REQUESTED:
      return {
        title: `유치원에 ${formatDogName(petName, '의')} 연결 신청을 보냈어요`,
        body: '원장님이 확인 중이에요. 연결이 완료 되면 알려드릴게요.',
      };
    case NOTIFICATION_INBOX_TYPE.ALBUM_PHOTO_UPLOADED:
      return {
        title: `${formatDogName(petName, '의')} 사진이 올라왔어요`,
        body: '우리 아이의 모습을 똑독에서 확인해 보세요.',
      };
    case NOTIFICATION_INBOX_TYPE.SCHOOL_MEMBERSHIP_DISCONNECTED:
      return {
        title: `${displaySchoolName}과의 연결이 해제됐어요`,
        body: `${formatDogName(petName, '의')} 유치원 소식을 더 이상 받아볼 수 없어요.`,
      };
    case NOTIFICATION_INBOX_TYPE.GUARDIAN_MEMBERSHIP_DISCONNECTED:
      return {
        title: '보호자가 유치원과의 연결을 해제했어요',
        body: `${formatDogName(petName, '가')} 구성원 목록에서 제외됐어요.`,
      };
    default:
      return {
        title: '알림이 도착했어요',
        body: '자세한 내용을 확인해 보세요.',
      };
  }
}

export { buildNotificationInboxMessage };
export type { NotificationInboxMessage };
