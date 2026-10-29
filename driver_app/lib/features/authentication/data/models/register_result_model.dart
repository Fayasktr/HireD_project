import 'package:driver_app/features/authentication/domain/entities/register_result.dart';

/// Data model for the driver-register API response.
class RegisterResultModel extends RegisterResult {
  const RegisterResultModel({
    required super.success,
    required super.message,
    required super.driverId,
    required super.status,
    required super.nextStep,
    required super.onboardingToken,
    required super.refreshToken,
    super.timestamp,
  });

  factory RegisterResultModel.fromJson(Map<String, dynamic> json) {
    final data = json['data'];
    final map = data is Map<String, dynamic> ? data : <String, dynamic>{};

    return RegisterResultModel(
      success: json['success'] as bool? ?? false,
      message: json['message'] as String? ?? '',
      driverId: map['driverId'] as String? ?? '',
      status: map['status'] as String? ?? '',
      nextStep: map['nextStep'] as String? ?? '',
      onboardingToken: map['onboardingToken'] as String? ?? '',
      refreshToken: map['refreshToken'] as String? ?? '',
      timestamp: json['timestamp'] != null
          ? DateTime.tryParse(json['timestamp'] as String)
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'success': success,
      'message': message,
      'data': {
        'driverId': driverId,
        'status': status,
        'nextStep': nextStep,
        'onboardingToken': onboardingToken,
        'refreshToken': refreshToken,
      },
      'timestamp': timestamp?.toIso8601String(),
    };
  }
}
