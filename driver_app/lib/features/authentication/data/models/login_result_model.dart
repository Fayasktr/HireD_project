import 'package:driver_app/features/authentication/domain/entities/login_result.dart';

/// Data model for the driver-login API response.
class LoginResultModel extends LoginResult {
  const LoginResultModel({
    required super.success,
    required super.message,
    required super.driverId,
    required super.phone,
    required super.status,
    required super.accessToken,
    required super.refreshToken,
    super.onboardingToken,
  });

  factory LoginResultModel.fromJson(Map<String, dynamic> json) {
    final data = json['data'];
    final map = data is Map<String, dynamic> ? data : <String, dynamic>{};
    final driver = map['driver'];
    final driverMap =
        driver is Map<String, dynamic> ? driver : <String, dynamic>{};

    final onboardingToken = map['onboardingToken'] as String?;

    return LoginResultModel(
      success: json['success'] as bool? ?? false,
      message: json['message'] as String? ?? '',
      driverId: driverMap['id'] as String? ?? '',
      phone: driverMap['phone'] as String? ?? '',
      status: driverMap['status'] as String? ?? '',
      accessToken: map['accessToken'] as String? ?? '',
      refreshToken: map['refreshToken'] as String? ?? '',
      onboardingToken:
          onboardingToken != null && onboardingToken.isNotEmpty
              ? onboardingToken
              : null,
    );
  }
}
