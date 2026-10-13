/// Persists the short-lived onboarding bearer token.
abstract class OnboardingTokenRepository {
  Future<void> saveOnBoardingToken(String token);

  Future<String?> readOnBoardingToken();

  Future<void> clearOnBoardingToken();
}
