import 'package:driver_app/features/authentication/domain/entities/password_reset_otp_result.dart';

/// Data model for `POST /driver-auth/verify-password-reset-otp`.
class PasswordResetOtpResultModel extends PasswordResetOtpResult {
  const PasswordResetOtpResultModel({
    required super.success,
    required super.message,
    required super.resetToken,
  });

  factory PasswordResetOtpResultModel.fromJson(Map<String, dynamic> json) {
    final data = json['data'];
    final resetToken = data is Map<String, dynamic>
        ? data['resetToken'] as String? ?? ''
        : '';

    return PasswordResetOtpResultModel(
      success: json['success'] as bool? ?? false,
      message: json['message'] as String? ?? '',
      resetToken: resetToken,
    );
  }
}
