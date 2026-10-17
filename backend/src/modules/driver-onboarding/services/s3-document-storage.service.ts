import { GetObjectCommand, HeadObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { env } from '../../../config/env.config.js';

export interface StoredObjectMetadata {
  contentType: string | undefined;
  sizeBytes: number | undefined;
}

export interface PrivateObjectStorage {
  createUploadUrl(objectKey: string, contentType: string): Promise<{ uploadUrl: string; expiresAt: string }>;
  createDownloadUrl(objectKey: string): Promise<{ viewUrl: string; expiresAt: string }>;
  getObjectMetadata(objectKey: string): Promise<StoredObjectMetadata>;
}

export type DriverDocumentStorage = PrivateObjectStorage;

function bucket(): string {
  if (!env.S3_DRIVER_DOCUMENTS_BUCKET) throw new Error('S3_DRIVER_DOCUMENTS_BUCKET is required to use private driver uploads');
  return env.S3_DRIVER_DOCUMENTS_BUCKET;
}

function client(): S3Client {
  if (!env.AWS_REGION) throw new Error('AWS_REGION is required to use private driver uploads');
  return new S3Client({ region: env.AWS_REGION });
}

export class S3DriverDocumentStorage implements DriverDocumentStorage {
  async createUploadUrl(objectKey: string, contentType: string): Promise<{ uploadUrl: string; expiresAt: string }> {
    const expiresIn = env.S3_SIGNED_URL_EXPIRES_IN;
    const uploadUrl = await getSignedUrl(client(), new PutObjectCommand({ Bucket: bucket(), Key: objectKey, ContentType: contentType }), { expiresIn });
    return { uploadUrl, expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString() };
  }

  async createDownloadUrl(objectKey: string): Promise<{ viewUrl: string; expiresAt: string }> {
    const expiresIn = env.S3_SIGNED_URL_EXPIRES_IN;
    const viewUrl = await getSignedUrl(client(), new GetObjectCommand({ Bucket: bucket(), Key: objectKey }), { expiresIn });
    return { viewUrl, expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString() };
  }

  async getObjectMetadata(objectKey: string): Promise<StoredObjectMetadata> {
    const result = await client().send(new HeadObjectCommand({ Bucket: bucket(), Key: objectKey }));
    return { contentType: result.ContentType, sizeBytes: result.ContentLength };
  }
}
