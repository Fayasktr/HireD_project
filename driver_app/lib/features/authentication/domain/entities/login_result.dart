/// Domain result of `POST /driver-auth/login`.
class LoginResult {
  const LoginResult({
    required this.success,
    required this.message,
    required this.driverId,
    required this.phone,
    required this.status,
    required this.accessToken,
    required this.refreshToken,
    this.onboardingToken,
  });

  final bool success;
  final String message;
  final String driverId;
  final String phone;
  final String status;
  final String accessToken;
  final String refreshToken;
  final String? onboardingToken;

  bool get isPendingOnboarding =>
      status.toUpperCase() == 'PENDING_ONBOARDING';

  bool get isPendingReview => status.toUpperCase() == 'PENDING_REVIEW';

  bool get needsOnboardingToken =>
      isPendingOnboarding || isPendingReview;

  bool get isActive =>
      status.toUpperCase() == 'ACTIVE' || status.toUpperCase() == 'APPROVED';
}
