/// Domain result of a driver registration request.
class RegisterResult {
  const RegisterResult({
    required this.success,
    required this.message,
    required this.driverId,
    required this.status,
    required this.nextStep,
    required this.onboardingToken,
    required this.refreshToken,
    this.timestamp,
  });

  final bool success;
  final String message;
  final String driverId;
  final String status;
  final String nextStep;
  final String onboardingToken;

  /// Used with `POST /driver-auth/refresh` when [onboardingToken] expires.
  final String refreshToken;
  final DateTime? timestamp;
}
