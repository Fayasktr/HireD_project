/// Persists the short-lived onboarding bearer (+ registration refresh token).
abstract class OnboardingTokenRepository {
  Future<void> saveOnBoardingToken(String token);

  /// Saves onboarding bearer and refresh token from registration.
  Future<void> saveOnboardingSession({
    required String onboardingToken,
    required String refreshToken,
  });

  Future<String?> readOnBoardingToken();

  Future<void> clearOnBoardingToken();
}
