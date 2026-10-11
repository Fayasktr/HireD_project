/// Domain result of a verify-OTP request.
class VerifyOtpResult {
  const VerifyOtpResult({
    required this.success,
    required this.message,
    required this.verified,
  });

  final bool success;
  final String message;
  final bool verified;
}
