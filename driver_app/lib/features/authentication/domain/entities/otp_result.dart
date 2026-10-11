/// Domain result of a send-OTP request.
class OtpResult {
  const OtpResult({
    required this.success,
    required this.message,
    this.timestamp,
  });

  final bool success;
  final String message;
  final DateTime? timestamp;
}
