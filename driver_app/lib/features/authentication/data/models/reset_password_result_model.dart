import 'package:driver_app/features/authentication/domain/entities/reset_password_result.dart';

/// Data model for the reset-password API response.
class ResetPasswordResultModel extends ResetPasswordResult {
  const ResetPasswordResultModel({
    required super.success,
    required super.message,
  });

  factory ResetPasswordResultModel.fromJson(Map<String, dynamic> json) {
    return ResetPasswordResultModel(
      success: json['success'] as bool? ?? false,
      message: json['message'] as String? ?? '',
    );
  }
}
