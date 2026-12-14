import { METHODS } from '@knockdog/bridge-core';

import { postWalkMissionPhotoUrl } from '@entities/walk-mission';
import { API_TIMEOUT_MS, fetchWithUploadTimeout } from '@shared/api';
import { getBridgeInstance } from '@shared/lib/bridge';
import type { WebImageAsset } from '@shared/lib/media';

const WALK_MISSION_PHOTO_MAX_BYTES = 3 * 1024 * 1024;

const getPhotoUploadParams = (asset: WebImageAsset) => {
  const type = asset.file?.type || asset.mimeType;
  const contentType = type === 'image/jpg' ? 'image/jpeg' : type;
  const size = asset.file?.size ?? asset.fileSize;
  if ((contentType !== 'image/jpeg' && contentType !== 'image/png') || !size || size > WALK_MISSION_PHOTO_MAX_BYTES) return null;
  const filename = asset.file?.name || asset.fileName || (contentType === 'image/png' ? 'walk-mission.png' : 'walk-mission.jpg');
  return { filename, contentType, size } as const;
};

const uploadWalkMissionPhoto = async (asset: WebImageAsset) => {
  const params = getPhotoUploadParams(asset);
  if (!params) throw new Error('Invalid walk mission photo');
  const { photoKey, uploadUrl } = await postWalkMissionPhotoUrl(params);
  if (asset.file) {
    const response = await fetchWithUploadTimeout(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': params.contentType },
      body: asset.file,
    });
    if (!response.ok) throw new Error('Walk mission photo upload failed');
  } else {
    const bridge = getBridgeInstance();
    if (!bridge || !asset.uri) throw new Error('Missing walk mission photo');
    await bridge.request(
      METHODS.putFileToPresignedUrl,
      { uri: asset.uri, uploadUrl, contentType: params.contentType },
      { timeoutMs: API_TIMEOUT_MS.upload }
    );
  }
  return photoKey;
};

export { getPhotoUploadParams, uploadWalkMissionPhoto, WALK_MISSION_PHOTO_MAX_BYTES };
