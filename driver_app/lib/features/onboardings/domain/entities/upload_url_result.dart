/// Presigned S3 upload session returned by the upload-url endpoint.
class UploadUrlResult {
  const UploadUrlResult({
    required this.objectKey,
    required this.uploadUrl,
    required this.expiresAt,
  });

  final String objectKey;
  final String uploadUrl;
  final DateTime? expiresAt;
}
