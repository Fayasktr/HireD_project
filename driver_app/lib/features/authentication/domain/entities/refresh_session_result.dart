/// Domain result of `POST /driver-auth/refresh`.
class RefreshSessionResult {
  const RefreshSessionResult({
    required this.accessToken,
    required this.refreshToken,
    this.onboardingToken,
  });

  final String accessToken;
  final String refreshToken;

  /// Present for pending drivers while onboarding is still applicable.
  final String? onboardingToken;
}
