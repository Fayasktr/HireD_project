import 'package:driver_app/features/authentication/domain/entities/otp_result.dart';

/// Data model for the send-OTP API response.
class OtpResultModel extends OtpResult {
  const OtpResultModel({
    required super.success,
    required super.message,
    super.timestamp,
  });

  factory OtpResultModel.fromJson(Map<String, dynamic> json) {
    return OtpResultModel(
      success: json['success'] as bool? ?? false,
      message: json['message'] as String? ?? '',
      timestamp: json['timestamp'] != null
          ? DateTime.tryParse(json['timestamp'] as String)
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'success': success,
      'message': message,
      'data': null,
      'timestamp': timestamp?.toIso8601String(),
    };
  }
}
