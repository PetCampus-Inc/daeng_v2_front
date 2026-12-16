import { METHODS, type ImageAsset } from '@knockdog/bridge-core';

import {
  postSchoolNews,
  postSchoolNewsImageUploadUrls,
  putSchoolNews,
  putSchoolNewsDraft,
  toCreatedNewsId,
  type SchoolNewsImage,
  type SchoolNewsWriteRequest,
} from '@entities/school-news';

import { getBridgeInstance } from '@shared/lib/bridge';
import { isDemoModeActive } from '@shared/lib/demo-mode';

const DEMO_IMAGE_MAX_SIZE = 600;

interface NewsImageSource {
  previewUrl: string;
  file?: File;
  uri?: string;
  fileName: string;
  contentType: string;
  size: number;
  /** 이미 저장된 사진. 있으면 재업로드하지 않고 imageId로 수정 요청 */
  imageId?: number;
  tempKey?: string;
}

interface CreateSchoolNewsParams {
  schoolId: number;
  title: string;
  body: string;
  notice: boolean;
  sendNotification: boolean;
  images: NewsImageSource[];
  resolveIdempotencyKey: (payload: SchoolNewsWriteRequest) => string;
}

class NewsImageUploadError extends Error {
  constructor(readonly reason: 'upload_failed' | 'unreadable' = 'upload_failed') {
    super('소식 이미지를 업로드하지 못했습니다.');
    this.name = 'NewsImageUploadError';
  }
}

function normalizeContentType(mimeType: string) {
  const lower = mimeType.toLowerCase().trim();
  if (lower === 'image/jpg') return 'image/jpeg';
  return lower || 'image/jpeg';
}

function toKeptNewsImage(image: SchoolNewsImage): NewsImageSource {
  return {
    previewUrl: image.url,
    fileName: image.originalFilename || 'image.jpg',
    contentType: 'image/jpeg',
    size: 0,
    imageId: image.imageId ?? undefined,
    tempKey: image.tempKey ?? undefined,
  };
}

function toNewsImageSource(asset: ImageAsset & { file?: File }, index: number): NewsImageSource {
  const fileName = asset.file?.name?.trim() || asset.fileName?.trim() || `news-${Date.now()}-${index}.jpg`;
  const contentType = normalizeContentType(asset.file?.type || asset.mimeType || 'image/jpeg');
  const size = asset.file?.size || asset.fileSize || 0;
  const previewUrl = asset.previewUrl || asset.uri || asset.preSignedUrl;

  return {
    previewUrl,
    file: asset.file,
    uri: asset.uri || asset.preSignedUrl,
    fileName,
    contentType,
    size,
    tempKey: asset.key || undefined,
  };
}

async function putFileToS3Web(uploadUrl: string, file: File, contentType: string) {
  const { fetchWithUploadTimeout } = await import('@shared/api/lib/fetchWithUploadTimeout');
  const response = await fetchWithUploadTimeout(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: file,
  });

  if (!response.ok) throw new NewsImageUploadError();
}

async function putFileToS3Native(uri: string, uploadUrl: string, contentType: string) {
  const bridge = getBridgeInstance();
  if (!bridge) throw new NewsImageUploadError();

  await bridge.request(METHODS.putFileToPresignedUrl, {
    uri,
    uploadUrl,
    contentType,
  });
}

function toWriteImages(images: NewsImageSource[]) {
  return images.map((image) => {
    if (image.imageId != null) {
      return {
        imageId: image.imageId,
        originalFilename: image.fileName,
      };
    }

    return {
      tempKey: image.tempKey ?? '',
      originalFilename: image.fileName,
    };
  });
}

/** 체험 데이터(localStorage)에 담을 수 있게 긴 변 600px JPEG로 줄인다. */
async function toDemoImageDataUrl(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, DEMO_IMAGE_MAX_SIZE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  return canvas.toDataURL('image/jpeg', 0.7);
}

async function uploadPendingNewsImages(schoolId: number, images: NewsImageSource[]) {
  const pending = images.filter((image) => image.imageId == null && !image.tempKey);
  if (pending.length === 0) return;

  const hasUnreadable = pending.some((image) => image.size <= 0 || (!image.file && !image.uri));
  if (hasUnreadable) throw new NewsImageUploadError('unreadable');

  // 체험에서는 서버에 올리지 않고, 화면에 바로 그릴 수 있는 주소를 키로 쓴다.
  if (isDemoModeActive()) {
    for (const image of pending) {
      image.tempKey = image.file ? await toDemoImageDataUrl(image.file) : image.previewUrl;
    }
    return;
  }

  let targets: { tempKey?: string | null; uploadUrl?: string | null }[] = [];
  try {
    const response = await postSchoolNewsImageUploadUrls(
      schoolId,
      pending.map((image) => ({
        filename: image.fileName,
        contentType: image.contentType,
        size: image.size,
      }))
    );
    targets = response.data?.items ?? [];
  } catch {
    throw new NewsImageUploadError();
  }

  if (targets.length !== pending.length) throw new NewsImageUploadError();

  for (let index = 0; index < pending.length; index += 1) {
    const image = pending[index];
    const target = targets[index];
    if (!image || !target?.tempKey || !target.uploadUrl) throw new NewsImageUploadError();

    try {
      if (image.file) {
        await putFileToS3Web(target.uploadUrl, image.file, image.contentType);
      } else if (image.uri) {
        await putFileToS3Native(image.uri, target.uploadUrl, image.contentType);
      } else {
        throw new NewsImageUploadError();
      }
    } catch (error) {
      if (error instanceof NewsImageUploadError) throw error;
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'EINVALID') {
        throw new NewsImageUploadError('unreadable');
      }
      throw new NewsImageUploadError();
    }

    image.tempKey = target.tempKey;
  }
}

async function createSchoolNews({
  schoolId,
  title,
  body,
  notice,
  sendNotification,
  images,
  resolveIdempotencyKey,
}: CreateSchoolNewsParams) {
  await uploadPendingNewsImages(schoolId, images);

  const payload: SchoolNewsWriteRequest = {
    title,
    body,
    notice,
    sendNotification,
    images: toWriteImages(images),
  };

  if (payload.images.some((image) => image.imageId == null && !image.tempKey)) {
    throw new NewsImageUploadError();
  }

  const response = await postSchoolNews({
    schoolId,
    idempotencyKey: resolveIdempotencyKey(payload),
    body: payload,
  });
  const newsId = toCreatedNewsId(response.data);
  if (!newsId) throw new Error('소식 id가 없습니다.');

  return { newsId, payload };
}

interface UpdateSchoolNewsParams extends CreateSchoolNewsParams {
  newsId: number;
}

async function updateSchoolNews({
  schoolId,
  newsId,
  title,
  body,
  notice,
  sendNotification,
  images,
  resolveIdempotencyKey,
}: UpdateSchoolNewsParams) {
  await uploadPendingNewsImages(schoolId, images);

  const payload: SchoolNewsWriteRequest = {
    title,
    body,
    notice,
    sendNotification,
    images: toWriteImages(images),
  };

  if (payload.images.some((image) => image.imageId == null && !image.tempKey)) {
    throw new NewsImageUploadError();
  }

  await putSchoolNews({
    schoolId,
    newsId,
    idempotencyKey: resolveIdempotencyKey(payload),
    body: payload,
  });
}

async function saveSchoolNewsDraft({
  schoolId,
  newsId,
  title,
  body,
  notice,
  sendNotification,
  images,
}: Omit<CreateSchoolNewsParams, 'resolveIdempotencyKey'> & { newsId?: number }) {
  await uploadPendingNewsImages(schoolId, images);

  const payload: SchoolNewsWriteRequest = {
    title,
    body,
    notice,
    sendNotification,
    images: toWriteImages(images),
  };

  if (payload.images.some((image) => image.imageId == null && !image.tempKey)) {
    throw new NewsImageUploadError();
  }

  await putSchoolNewsDraft({ schoolId, newsId, body: payload });
}

export {
  createSchoolNews,
  NewsImageUploadError,
  saveSchoolNewsDraft,
  toKeptNewsImage,
  toNewsImageSource,
  updateSchoolNews,
};
export type { NewsImageSource };
