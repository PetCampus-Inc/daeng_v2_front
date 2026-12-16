import type { Notification, NotificationAudience } from '@entities/notification';
import type { NotificationInboxItem } from '@views/notification-inbox-page/config/notificationInboxTypes';
import { buildNotificationInboxMessage } from '@views/notification-inbox-page/lib/buildNotificationInboxMessage';

function readPayloadText(payload: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = payload[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function readPayloadCount(value: unknown) {
  const parsed = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function toNotificationInboxItem(
  notification: Notification,
  fallbackAudience: NotificationAudience
): NotificationInboxItem {
  const audience = notification.audience || fallbackAudience;
  const fallback = buildNotificationInboxMessage(notification.type, notification.pet?.name ?? '', {
    schoolName: notification.school?.name ?? '',
    audience,
    guardianName: notification.pet?.guardianName || readPayloadText(notification.payload, ['guardianName']),
    comment: readPayloadText(notification.payload, ['comment', 'content', 'commentContent']),
    unsentCount: readPayloadCount(notification.payload.unsentCount),
  });

  return {
    id: notification.id,
    audience,
    type: notification.type,
    title: notification.title || fallback.title,
    body: notification.body || fallback.body,
    kindergartenName: notification.school?.name ?? '',
    kindergartenImageUrl: notification.school?.thumbnailUrl || undefined,
    petName: notification.pet?.name ?? '',
    guardianName: notification.pet?.guardianName ?? '',
    sentAt: notification.createdAt,
    isRead: notification.isRead,
    payload: notification.payload,
  };
}

export { toNotificationInboxItem };
