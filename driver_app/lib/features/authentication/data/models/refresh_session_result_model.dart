import 'package:driver_app/features/authentication/domain/entities/refresh_session_result.dart';

/// Data model for the driver-auth refresh API response.
class RefreshSessionResultModel extends RefreshSessionResult {
  const RefreshSessionResultModel({
    required super.accessToken,
    required super.refreshToken,
    super.onboardingToken,
  });

  factory RefreshSessionResultModel.fromJson(Map<String, dynamic> json) {
    final data = json['data'];
    final map = data is Map<String, dynamic> ? data : <String, dynamic>{};
    final onboardingToken = map['onboardingToken'] as String?;

    return RefreshSessionResultModel(
      accessToken: map['accessToken'] as String? ?? '',
      refreshToken: map['refreshToken'] as String? ?? '',
      onboardingToken:
          onboardingToken != null && onboardingToken.isNotEmpty
              ? onboardingToken
              : null,
    );
  }
}
