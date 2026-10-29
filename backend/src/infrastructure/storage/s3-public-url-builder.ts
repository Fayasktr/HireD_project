import { env } from '../../config/env.config.js';

/**
 * Builds a public object URL. Prefer CDN_BASE_URL when configured; otherwise the regional S3 virtual-hosted URL.
 */
export function buildS3PublicObjectUrl(bucket: string, objectKey: string, region = env.AWS_REGION): string {
  const encodedKey = objectKey.split('/').map(encodeURIComponent).join('/');
  const cdnBase = env.CDN_BASE_URL?.replace(/\/$/, '');
  if (cdnBase) {
    return `${cdnBase}/${encodedKey}`;
  }
  if (!region) {
    throw new Error('AWS_REGION is required to build public S3 object URLs when CDN_BASE_URL is unset');
  }
  return `https://${bucket}.s3.${region}.amazonaws.com/${encodedKey}`;
}
