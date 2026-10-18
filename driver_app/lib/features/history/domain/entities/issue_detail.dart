import 'package:driver_app/features/history/domain/entities/trip_issue_summary.dart';

/// Full issue record for the History details screen.
class IssueDetail {
  const IssueDetail({
    required this.type,
    required this.status,
    required this.reason,
    required this.message,
    required this.sentAt,
    this.adminResponse,
    this.reviewedAt,
  });

  final IssueType type;
  final IssueStatus status;
  final String reason;
  final String message;
  final String? adminResponse;
  final DateTime sentAt;
  final DateTime? reviewedAt;
}
