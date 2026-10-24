import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../../config/env.config.js';
import { PrivateObjectStorage, StoredObjectMetadata } from '../../shared/storage/private-object-storage.js';

export type S3PrivateObjectStorageOptions = {
  getBucket: () => string;
  /** When true, pass explicit AWS credentials from env when present (profile-image bucket pattern). */
  useExplicitCredentials?: boolean;
};

function createClient(useExplicitCredentials: boolean): S3Client {
  if (!env.AWS_REGION) throw new Error('AWS_REGION is required to use private object storage');
  if (!useExplicitCredentials) {
    return new S3Client({ region: env.AWS_REGION });
  }
  const credentials = env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY
    ? { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY, sessionToken: env.AWS_SESSION_TOKEN }
    : undefined;
  return new S3Client({ region: env.AWS_REGION, credentials });
}

export class S3PrivateObjectStorage implements PrivateObjectStorage {
  private readonly getBucket: () => string;
  private readonly useExplicitCredentials: boolean;

  constructor(options: S3PrivateObjectStorageOptions) {
    this.getBucket = options.getBucket;
    this.useExplicitCredentials = options.useExplicitCredentials ?? false;
  }

  private client(): S3Client {
    return createClient(this.useExplicitCredentials);
  }

  private bucket(): string {
    return this.getBucket();
  }

  async createUploadUrl(objectKey: string, contentType: string): Promise<{ uploadUrl: string; expiresAt: string }> {
    const expiresIn = env.S3_SIGNED_URL_EXPIRES_IN;
    const uploadUrl = await getSignedUrl(
      this.client(),
      new PutObjectCommand({ Bucket: this.bucket(), Key: objectKey, ContentType: contentType }),
      { expiresIn },
    );
    return { uploadUrl, expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString() };
  }

  async createDownloadUrl(objectKey: string): Promise<{ viewUrl: string; expiresAt: string }> {
    const expiresIn = env.S3_SIGNED_URL_EXPIRES_IN;
    const viewUrl = await getSignedUrl(
      this.client(),
      new GetObjectCommand({ Bucket: this.bucket(), Key: objectKey }),
      { expiresIn },
    );
    return { viewUrl, expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString() };
  }

  async getObjectMetadata(objectKey: string): Promise<StoredObjectMetadata> {
    const result = await this.client().send(new HeadObjectCommand({ Bucket: this.bucket(), Key: objectKey }));
    return { contentType: result.ContentType, sizeBytes: result.ContentLength };
  }
}

export function createS3DriverDocumentStorage(): S3PrivateObjectStorage {
  return new S3PrivateObjectStorage({
    getBucket: () => {
      if (!env.S3_DRIVER_DOCUMENTS_BUCKET) {
        throw new Error('S3_DRIVER_DOCUMENTS_BUCKET is required to use private driver uploads');
      }
      return env.S3_DRIVER_DOCUMENTS_BUCKET;
    },
  });
}

/** Alias preserved for onboarding / details / trips composition roots. */
export class S3DriverDocumentStorage extends S3PrivateObjectStorage {
  constructor() {
    super({
      getBucket: () => {
        if (!env.S3_DRIVER_DOCUMENTS_BUCKET) {
          throw new Error('S3_DRIVER_DOCUMENTS_BUCKET is required to use private driver uploads');
        }
        return env.S3_DRIVER_DOCUMENTS_BUCKET;
      },
    });
  }
}
