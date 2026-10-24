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
