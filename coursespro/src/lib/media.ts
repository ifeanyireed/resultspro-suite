import { coursesApi } from './api';

export interface MediaUsage {
  plan: string;
  used_bytes: number;
  quota_bytes: number;
  max_file_size_bytes: number;
  asset_count: number;
  s3_configured: boolean;
  cloudfront_configured?: boolean;
  region: string;
}

export interface UploadedMediaAsset {
  id: string;
  provider: string;
  storage_key: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  status: string;
}

export interface PlaybackMediaResponse {
  asset_id: string;
  url: string;
  expires_in: number;
  mime_type: string;
  original_name: string;
  size_bytes: number;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 10 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export async function uploadCourseMedia(
  file: File,
  scopeType: 'MODULE_CONTENT' | 'COHORT_RESOURCE' | 'STORE_PRODUCT' | 'SUBMISSION',
  scopeId: string,
  onProgress?: (percent: number) => void
): Promise<UploadedMediaAsset> {
  const mimeType = file.type || 'application/octet-stream';

  let presignRes;
  try {
    presignRes = await coursesApi.post('/api/admin/media/presign', {
      filename: file.name,
      mime_type: mimeType,
      size_bytes: file.size,
      scope_type: scopeType,
      scope_id: scopeId,
    });
  } catch (err: any) {
    const msg = err?.response?.data?.error || err?.message || 'Failed to initialize media upload';
    throw new Error(msg);
  }

  const { asset_id, upload_url, required_headers } = presignRes.data;

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', upload_url, true);

    if (required_headers && typeof required_headers === 'object') {
      Object.entries(required_headers).forEach(([k, v]) => {
        if (typeof v === 'string' && k.toLowerCase() !== 'content-length') {
          xhr.setRequestHeader(k, v);
        }
      });
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error(`Storage provider upload failed (HTTP ${xhr.status})`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading to storage provider'));
    xhr.send(file);
  });

  try {
    const confirmRes = await coursesApi.post(`/api/admin/media/${asset_id}/confirm`);
    return confirmRes.data.asset as UploadedMediaAsset;
  } catch (err: any) {
    const msg = err?.response?.data?.error || err?.message || 'Failed to confirm uploaded media';
    throw new Error(msg);
  }
}

export async function getMediaPlaybackUrl(assetId: string): Promise<PlaybackMediaResponse> {
  const res = await coursesApi.get(`/api/media/${encodeURIComponent(assetId)}/playback`);
  return res.data;
}

export async function deleteCourseMedia(assetId: string): Promise<void> {
  await coursesApi.delete(`/api/admin/media/${encodeURIComponent(assetId)}`);
}

export async function getMediaUsage(): Promise<MediaUsage> {
  const res = await coursesApi.get('/api/admin/media/usage');
  return res.data;
}
