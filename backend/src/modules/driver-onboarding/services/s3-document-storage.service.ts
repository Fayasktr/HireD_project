/**
 * Compatibility re-export — implementation lives in infrastructure/storage.
 */
export type {
  PrivateObjectStorage,
  DriverDocumentStorage,
  StoredObjectMetadata,
} from '../../../shared/storage/private-object-storage';

export { S3DriverDocumentStorage, S3PrivateObjectStorage, createS3DriverDocumentStorage } from '../../../infrastructure/storage/s3-private-object-storage';
