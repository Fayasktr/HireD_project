/// Domain result of verifying a forgot-password OTP.
///
/// [resetToken] is short-lived (10 minutes). Keep it in memory only —
/// never log, persist, or put it in a URL.
class PasswordResetOtpResult {
  const PasswordResetOtpResult({
    required this.success,
    required this.message,
    required this.resetToken,
  });

  final bool success;
  final String message;
  final String resetToken;
}
