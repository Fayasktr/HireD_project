import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../../../config/env.config.js';
import { StoredObjectMetadata } from '../../driver-onboarding/services/s3-document-storage.service.js';

export interface DriverProfileImageStorage {
  createUploadUrl(objectKey: string, contentType: string): Promise<{ uploadUrl: string; expiresAt: string }>;
  getObjectMetadata(objectKey: string): Promise<StoredObjectMetadata>;
  getPublicUrl(objectKey: string): string;
}

function bucket(): string {
  if (!env.S3_DRIVER_PROFILE_BUCKET) throw new Error('S3_DRIVER_PROFILE_BUCKET is required to use driver profile uploads');
  return env.S3_DRIVER_PROFILE_BUCKET;
}

function client(): S3Client {
  if (!env.AWS_REGION) throw new Error('AWS_REGION is required to use driver profile uploads');
  const credentials = env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY
    ? { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY, sessionToken: env.AWS_SESSION_TOKEN }
    : undefined;
  return new S3Client({ region: env.AWS_REGION, credentials });
}

export class S3DriverProfileImageStorage implements DriverProfileImageStorage {
  async createUploadUrl(objectKey: string, contentType: string): Promise<{ uploadUrl: string; expiresAt: string }> {
    const expiresIn = env.S3_SIGNED_URL_EXPIRES_IN;
    const uploadUrl = await getSignedUrl(client(), new PutObjectCommand({ Bucket: bucket(), Key: objectKey, ContentType: contentType }), { expiresIn });
    return { uploadUrl, expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString() };
  }

  async getObjectMetadata(objectKey: string): Promise<StoredObjectMetadata> {
    const result = await client().send(new HeadObjectCommand({ Bucket: bucket(), Key: objectKey }));
    return { contentType: result.ContentType, sizeBytes: result.ContentLength };
  }

  getPublicUrl(objectKey: string): string {
    const encodedKey = objectKey.split('/').map(encodeURIComponent).join('/');
    return `https://${bucket()}.s3.${env.AWS_REGION}.amazonaws.com/${encodedKey}`;
  }
}
