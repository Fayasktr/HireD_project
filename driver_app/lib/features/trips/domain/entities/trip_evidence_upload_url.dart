/// Presigned evidence upload session from `.../evidence/upload-url`.
class TripEvidenceUploadUrl {
  const TripEvidenceUploadUrl({
    required this.objectKey,
    required this.uploadUrl,
    this.expiresAt,
  });

  final String objectKey;
  final String uploadUrl;
  final DateTime? expiresAt;
}
