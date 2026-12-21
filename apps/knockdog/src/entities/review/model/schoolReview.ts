import { resolvePublicImageSrc } from '@shared/lib';

type SchoolReviewSort = 'LATEST' | 'RATING_HIGH' | 'RATING_LOW' | 'HELPFUL';

type ReviewReportStatus = 'RECEIVED' | 'NO_ACTION';

interface SchoolReviewItemDto {
  id?: number | null;
  schoolId?: number | string | null;
  schoolName?: string | null;
  schoolAddress?: string | null;
  schoolThumbnailS3Key?: string | null;
  rating?: number | null;
  content?: string | null;
  createdAt?: string | number[] | null;
  displayedAt?: string | number[] | null;
  images?: unknown;
  version?: number | null;
  helpfulCount?: number | null;
  helpedByMe?: boolean | null;
  reportedByMe?: boolean | null;
  myReportStatus?: ReviewReportStatus | null;
  mine?: boolean | null;
  isCurrentlyAttending?: boolean | null;
}

interface SchoolReviewListDto {
  totalCount?: number | null;
  page?: number | null;
  hasNext?: boolean | null;
  items?: SchoolReviewItemDto[] | null;
}

interface SchoolReviewPhoto {
  imageId: number | null;
  url: string;
}

interface SchoolReview {
  id: string;
  rating: number;
  createdAt: string;
  content: string;
  photos: SchoolReviewPhoto[];
  version: number;
  helpfulCount: number;
  helpedByMe: boolean;
  reportedByMe: boolean;
  myReportStatus: ReviewReportStatus | null;
  mine: boolean;
  isCurrentlyAttending: boolean | null;
}

interface SchoolReviewPage {
  totalCount: number;
  page: number;
  hasNext: boolean;
  items: SchoolReview[];
}

const SCHOOL_REVIEW_PAGE_SIZE = 10;

function parseSchoolId(value: string | number | null | undefined) {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return value;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

function toCount(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0;
}

/** ISO 문자열 또는 Jackson LocalDateTime 배열(KST wall time) */
function toDateTime(value: string | number[] | null | undefined) {
  if (typeof value === 'string' && value.length > 0) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toISOString();
  }

  if (!Array.isArray(value) || value.length < 3) return '';

  const [year, month, day, hour = 0, minute = 0, second = 0, nano = 0] = value;
  if (typeof year !== 'number' || typeof month !== 'number' || typeof day !== 'number') return '';

  const millisecond = typeof nano === 'number' && Number.isFinite(nano) ? Math.floor(nano / 1_000_000) : 0;
  const date = new Date(
    Date.UTC(
      year,
      month - 1,
      day,
      (typeof hour === 'number' ? hour : 0) - 9,
      typeof minute === 'number' ? minute : 0,
      typeof second === 'number' ? second : 0,
      millisecond
    )
  );

  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

interface ReviewableSchoolDto {
  schoolId?: number | string | null;
  id?: number | string | null;
  placeId?: number | string | null;
  kindergartenPlaceId?: number | string | null;
  name?: string | null;
  schoolName?: string | null;
  thumbnailImageUrl?: string | null;
  thumbnailUrl?: string | null;
  thumbnailS3Key?: string | null;
  schoolThumbnailS3Key?: string | null;
  status?: string | null;
  disconnectedAt?: string | number[] | null;
  isCurrentlyAttending?: boolean | null;
}

interface ReviewableSchool {
  schoolId: number | null;
  placeId: string;
  name: string;
  imageUrl: string;
  isAttending: boolean;
  disconnectedAt: string;
}

function toPlaceId(value: number | string | null | undefined) {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return String(value);
  if (typeof value !== 'string') return '';

  const placeId = value.trim();
  if (!placeId || placeId === 'null' || placeId === 'undefined') return '';
  return placeId;
}

/** 연결 이력/리뷰 학교 필드를 함께 읽는다. */
function toReviewableSchool(dto: ReviewableSchoolDto): ReviewableSchool | null {
  const placeId = toPlaceId(dto.placeId) || toPlaceId(dto.kindergartenPlaceId);
  const name = (dto.name ?? dto.schoolName ?? '').trim();
  if (!placeId || !name) return null;

  const disconnectedAt = toDateTime(dto.disconnectedAt);
  const isAttending =
    dto.isCurrentlyAttending === true ||
    dto.status === 'ACTIVE' ||
    dto.status === 'approved' ||
    (dto.isCurrentlyAttending == null && dto.status == null && !disconnectedAt);

  return {
    schoolId: parseSchoolId(dto.schoolId) ?? parseSchoolId(dto.id),
    placeId,
    name,
    imageUrl: dto.thumbnailImageUrl || dto.thumbnailUrl || dto.schoolThumbnailS3Key || dto.thumbnailS3Key || '',
    isAttending,
    disconnectedAt,
  };
}

function toImageId(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function toReviewPhoto(record: Record<string, unknown>): SchoolReviewPhoto | null {
  const imageId = toImageId(record.imageId);
  const rawKey = [record.s3Key, record.key, record.imageKey, record.tempKey].find(
    (item): item is string => typeof item === 'string' && item.length > 0
  );
  const rawUrl = [record.url, record.imageUrl].find(
    (item): item is string => typeof item === 'string' && item.length > 0
  );
  const url =
    rawUrl && /^(https?:|blob:|data:)/i.test(rawUrl) ? rawUrl : resolvePublicImageSrc(rawKey || rawUrl);

  if (!url && imageId == null) return null;
  return { imageId, url: url || '' };
}

function toReviewPhotos(value: unknown): SchoolReviewPhoto[] {
  if (typeof value === 'string') {
    const photo = toReviewPhoto({ key: value.trim() });
    return photo ? [photo] : [];
  }

  if (Array.isArray(value)) return value.flatMap((item) => toReviewPhotos(item));
  if (!value || typeof value !== 'object') return [];
  const photo = toReviewPhoto(value as Record<string, unknown>);
  return photo ? [photo] : [];
}

function toSchoolReview(dto: SchoolReviewItemDto): SchoolReview | null {
  if (typeof dto.id !== 'number' || !Number.isFinite(dto.id)) return null;

  const displayedAt = toDateTime(dto.displayedAt);
  const createdAt = toDateTime(dto.createdAt);

  return {
    id: String(dto.id),
    rating: toCount(dto.rating),
    createdAt: displayedAt || createdAt,
    content: dto.content ?? '',
    photos: toReviewPhotos(dto.images),
    version: toCount(dto.version),
    helpfulCount: toCount(dto.helpfulCount),
    helpedByMe: dto.helpedByMe === true,
    reportedByMe: dto.reportedByMe === true,
    myReportStatus: dto.myReportStatus ?? null,
    mine: dto.mine === true,
    isCurrentlyAttending: dto.isCurrentlyAttending ?? null,
  };
}

interface MySchoolReview extends SchoolReview {
  schoolId: number | null;
  schoolName: string;
  schoolAddress: string;
  schoolThumbnailUrl: string;
}

interface MySchoolReviewPage {
  totalCount: number;
  page: number;
  hasNext: boolean;
  items: MySchoolReview[];
}

function toMySchoolReview(dto: SchoolReviewItemDto): MySchoolReview | null {
  const review = toSchoolReview(dto);
  if (!review) return null;

  return {
    ...review,
    schoolId: parseSchoolId(dto.schoolId),
    schoolName: dto.schoolName?.trim() || '',
    schoolAddress: dto.schoolAddress?.trim() || '',
    schoolThumbnailUrl: resolvePublicImageSrc(dto.schoolThumbnailS3Key),
  };
}

function toMySchoolReviewPage(dto: SchoolReviewListDto | null | undefined, page: number): MySchoolReviewPage {
  const items = (dto?.items ?? []).flatMap((item) => {
    const review = toMySchoolReview(item);
    return review ? [review] : [];
  });

  return {
    totalCount: toCount(dto?.totalCount),
    page: typeof dto?.page === 'number' && Number.isFinite(dto.page) ? dto.page : page,
    hasNext: dto?.hasNext === true,
    items,
  };
}

interface SchoolReviewSummaryDistributionDto {
  rating?: number | null;
  count?: number | null;
  percentage?: number | null;
}

interface SchoolReviewSummaryDto {
  schoolId?: number | string | null;
  totalCount?: number | null;
  averageRating?: number | null;
  filledStarCount?: number | null;
  distribution?: SchoolReviewSummaryDistributionDto[] | null;
  canWrite?: boolean | null;
  myReviewId?: number | string | null;
  /** 보이는 리뷰가 3개 미만이거나 아직 요약이 만들어지지 않았으면 null */
  aiSummary?: SchoolReviewAiSummaryDto | null;
}

interface SchoolReviewAiSummaryDto {
  lines?: (string | null)[] | null;
  reviewCount?: number | null;
  generatedAt?: string | number[] | null;
}

/** AI 리뷰 요약. 화면에는 lines를 한 줄씩 보여 주고 reviewCount를 '리뷰 N개 기준'으로 쓴다. */
interface SchoolReviewAiSummary {
  /** 1~3줄 */
  lines: string[];
  reviewCount: number;
  generatedAt: string;
}

interface SchoolReviewSummary {
  totalCount: number;
  averageRating: number;
  filledStarCount: number;
  /** 5점부터 1점 순 */
  percentages: [number, number, number, number, number];
  canWrite: boolean;
  myReviewId: number | null;
  aiSummary: SchoolReviewAiSummary | null;
}

const AI_SUMMARY_MAX_LINES = 3;

/** 요약 문장이 하나도 없으면 요약이 없는 것으로 본다. */
function toSchoolReviewAiSummary(dto: SchoolReviewAiSummaryDto | null | undefined): SchoolReviewAiSummary | null {
  const lines = (dto?.lines ?? []).flatMap((line) => {
    const text = typeof line === 'string' ? line.trim() : '';
    return text ? [text] : [];
  });
  if (lines.length === 0) return null;

  return {
    lines: lines.slice(0, AI_SUMMARY_MAX_LINES),
    reviewCount: toCount(dto?.reviewCount),
    generatedAt: toDateTime(dto?.generatedAt),
  };
}

function toPercent(value: number | null | undefined) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

function toSchoolReviewSummary(dto: SchoolReviewSummaryDto | null | undefined): SchoolReviewSummary {
  const averageRating =
    typeof dto?.averageRating === 'number' && Number.isFinite(dto.averageRating)
      ? Math.round(Math.min(5, Math.max(0, dto.averageRating)) * 10) / 10
      : 0;
  const filledStarCount =
    typeof dto?.filledStarCount === 'number' && Number.isFinite(dto.filledStarCount)
      ? Math.min(5, Math.max(0, Math.floor(dto.filledStarCount)))
      : Math.floor(averageRating);
  const percentages: [number, number, number, number, number] = [0, 0, 0, 0, 0];

  for (const item of dto?.distribution ?? []) {
    if (typeof item.rating !== 'number' || item.rating < 1 || item.rating > 5) continue;
    percentages[5 - item.rating] = toPercent(item.percentage);
  }

  return {
    totalCount: toCount(dto?.totalCount),
    averageRating,
    filledStarCount,
    percentages,
    canWrite: dto?.canWrite !== false,
    myReviewId: parseSchoolId(dto?.myReviewId),
    aiSummary: toSchoolReviewAiSummary(dto?.aiSummary),
  };
}

function toSchoolReviewPage(dto: SchoolReviewListDto | null | undefined, page: number): SchoolReviewPage {
  const items = (dto?.items ?? []).flatMap((item) => {
    const review = toSchoolReview(item);
    return review ? [review] : [];
  });

  return {
    totalCount: toCount(dto?.totalCount),
    page: typeof dto?.page === 'number' && Number.isFinite(dto.page) ? dto.page : page,
    hasNext: dto?.hasNext === true,
    items,
  };
}

export {
  parseSchoolId,
  SCHOOL_REVIEW_PAGE_SIZE,
  toMySchoolReviewPage,
  toReviewableSchool,
  toSchoolReview,
  toSchoolReviewPage,
  toSchoolReviewSummary,
};
export type {
  MySchoolReview,
  MySchoolReviewPage,
  ReviewableSchool,
  ReviewableSchoolDto,
  SchoolReview,
  SchoolReviewAiSummary,
  SchoolReviewItemDto,
  SchoolReviewListDto,
  SchoolReviewPage,
  SchoolReviewPhoto,
  SchoolReviewSort,
  SchoolReviewSummary,
  SchoolReviewSummaryDto,
};
