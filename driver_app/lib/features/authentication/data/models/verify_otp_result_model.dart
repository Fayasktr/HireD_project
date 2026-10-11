import 'package:driver_app/features/authentication/domain/entities/verify_otp_result.dart';

/// Data model for the verify-OTP API response.
class VerifyOtpResultModel extends VerifyOtpResult {
  const VerifyOtpResultModel({
    required super.success,
    required super.message,
    required super.verified,
  });

  factory VerifyOtpResultModel.fromJson(Map<String, dynamic> json) {
    final data = json['data'];
    final verified = data is Map<String, dynamic>
        ? data['verified'] as bool? ?? false
        : false;

    return VerifyOtpResultModel(
      success: json['success'] as bool? ?? false,
      message: json['message'] as String? ?? '',
      verified: verified,
    );
  }
}
