/// Domain result of a reset-password request.
class ResetPasswordResult {
  const ResetPasswordResult({
    required this.success,
    required this.message,
  });

  final bool success;
  final String message;
}
