/// Leave / availability response record from PATCH confirm or POST leave.
class LeaveRequestRecord {
  const LeaveRequestRecord({
    required this.id,
    required this.driverId,
    required this.forDate,
    required this.responseStatus,
    required this.requestStatus,
    required this.reason,
    required this.reviewedByAdminId,
    required this.reviewedAt,
    required this.reviewReason,
    required this.promptSentAt,
    required this.escalatedAt,
    required this.createdAt,
    required this.updatedAt,
  });

  final String id;
  final String driverId;
  final DateTime forDate;
  final String responseStatus;
  final String requestStatus;
  final String? reason;
  final String? reviewedByAdminId;
  final DateTime? reviewedAt;
  final String? reviewReason;
  final DateTime? promptSentAt;
  final DateTime? escalatedAt;
  final DateTime? createdAt;
  final DateTime? updatedAt;
}
