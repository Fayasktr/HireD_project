import 'package:driver_app/features/trips/domain/entities/closure_progress.dart';

/// Response from `POST /api/v1/driver/trips/:tripId/closure-otp`.
///
/// Backend returns the full `TripClosureProgress` object (same shape as
/// `closureProgress` on trip payloads), not a slim dispatch DTO.
class ClosureOtpDispatchResult {
  const ClosureOtpDispatchResult({
    required this.status,
    this.expiresAt,
    this.message,
    this.progress,
  });

  final ClosureEmailStatus status;
  final DateTime? expiresAt;
  final String? message;

  /// Full progress hydrated when the payload carries `nextStep`.
  final ClosureProgress? progress;

  factory ClosureOtpDispatchResult.fromJson(Map<String, dynamic> json) {
    final rawExpires =
        json['emailLinkExpiresAt'] ?? json['expiresAt'] ?? json['linkExpiresAt'];
    return ClosureOtpDispatchResult(
      status: ClosureEmailStatus.fromApi(
        json['emailStatus'] ?? json['status'] ?? json['emailRequestStatus'],
      ),
      expiresAt: rawExpires is String && rawExpires.isNotEmpty
          ? DateTime.tryParse(rawExpires)?.toUtc()
          : null,
      message: json['message'] as String?,
      progress: json.containsKey('nextStep')
          ? ClosureProgress.fromJson(json)
          : null,
    );
  }
}
