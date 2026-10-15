/// Presigned upload session for a trip selfie or expense receipt.
class TripUploadUrlModel {
  const TripUploadUrlModel({
    required this.objectKey,
    required this.uploadUrl,
    this.expiresAt,
  });

  final String objectKey;
  final String uploadUrl;
  final String? expiresAt;

  factory TripUploadUrlModel.fromJson(Map<String, dynamic> json) {
    return TripUploadUrlModel(
      objectKey: json['objectKey'] as String? ?? '',
      uploadUrl: json['uploadUrl'] as String? ?? '',
      expiresAt: json['expiresAt'] as String?,
    );
  }
}
