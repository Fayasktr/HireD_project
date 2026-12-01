import 'package:driver_app/features/trips/domain/entities/closure_progress.dart';

/// Response from `POST /api/v1/driver/trips/:tripId/closure-otp`.
class ClosureOtpDispatchResult {
  const ClosureOtpDispatchResult({
    required this.status,
    this.expiresAt,
    this.message,
  });

  final ClosureEmailStatus status;
  final DateTime? expiresAt;
  final String? message;

  factory ClosureOtpDispatchResult.fromJson(Map<String, dynamic> json) {
    final rawExpires = json['expiresAt'] ?? json['linkExpiresAt'];
    return ClosureOtpDispatchResult(
      status: ClosureEmailStatus.fromApi(
        json['status'] ?? json['emailRequestStatus'],
      ),
      expiresAt: rawExpires is String && rawExpires.isNotEmpty
          ? DateTime.tryParse(rawExpires)?.toUtc()
          : null,
      message: json['message'] as String?,
    );
  }
}
