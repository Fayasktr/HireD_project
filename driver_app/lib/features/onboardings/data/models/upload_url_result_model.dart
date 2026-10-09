import 'package:driver_app/features/onboardings/domain/entities/upload_url_result.dart';

/// Data model for the upload-url API response.
class UploadUrlResultModel extends UploadUrlResult {
  const UploadUrlResultModel({
    required super.objectKey,
    required super.uploadUrl,
    super.expiresAt,
  });

  factory UploadUrlResultModel.fromJson(Map<String, dynamic> json) {
    final data = json['data'];
    final map = data is Map<String, dynamic> ? data : <String, dynamic>{};

    return UploadUrlResultModel(
      objectKey: map['objectKey'] as String? ?? '',
      uploadUrl: map['uploadUrl'] as String? ?? '',
      expiresAt: map['expiresAt'] != null
          ? DateTime.tryParse(map['expiresAt'] as String)
          : null,
    );
  }
}
