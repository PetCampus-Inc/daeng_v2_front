const NEWS_READ_STATUS = {
  noGuardian: 'noGuardian',
  noneRead: 'noneRead',
  partialRead: 'partialRead',
  allRead: 'allRead',
} as const;

type NewsReadStatus =
  (typeof NEWS_READ_STATUS)[keyof typeof NEWS_READ_STATUS];

interface GetNewsReadStatusParams {
  readCount: number;
  guardianTotalCount: number;
}

/**
 * 소식 읽음 요약 바·알림 전송 시트가 보여 줄 상태를 판단한다.
 * - 연결된 보호자(원생)가 없으면 noGuardian (요약 바 미노출)
 * - 읽은 보호자가 0명이면 noneRead
 * - 전체 보호자가 모두 읽었으면 allRead
 * - 그 외는 partialRead
 */
const getNewsReadStatus = ({
  readCount,
  guardianTotalCount,
}: GetNewsReadStatusParams): NewsReadStatus => {
  if (guardianTotalCount <= 0) return NEWS_READ_STATUS.noGuardian;
  if (readCount <= 0) return NEWS_READ_STATUS.noneRead;
  if (readCount >= guardianTotalCount) return NEWS_READ_STATUS.allRead;

  return NEWS_READ_STATUS.partialRead;
};

export { NEWS_READ_STATUS, getNewsReadStatus };
export type { NewsReadStatus };
