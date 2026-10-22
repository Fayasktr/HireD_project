import 'package:driver_app/features/history/data/mappers/trip_outcome_mapper.dart';
import 'package:driver_app/features/history/domain/entities/issue_detail.dart';

class IssueDetailModel {
  const IssueDetailModel({
    required this.type,
    required this.status,
    required this.reason,
    required this.message,
    required this.sentAt,
    this.adminResponse,
    this.reviewedAt,
  });

  final String type;
  final String status;
  final String reason;
  final String message;
  final String? adminResponse;
  final DateTime sentAt;
  final DateTime? reviewedAt;

  factory IssueDetailModel.fromJson(Map<String, dynamic> json) {
    return IssueDetailModel(
      type: json['type'] as String? ?? '',
      status: json['status'] as String? ?? '',
      reason: json['reason'] as String? ?? '',
      message: json['message'] as String? ?? '',
      adminResponse: json['admin_response'] as String?,
      sentAt: _requireDate(json['sent_at']),
      reviewedAt: _asDateTime(json['reviewed_at']),
    );
  }

  IssueDetail toEntity() {
    return IssueDetail(
      type: TripOutcomeMapper.issueTypeFromApi(type),
      status: TripOutcomeMapper.issueStatusFromApi(status),
      reason: reason,
      message: message,
      adminResponse: adminResponse,
      sentAt: sentAt,
      reviewedAt: reviewedAt,
    );
  }
}

DateTime _requireDate(Object? value) {
  if (value is String && value.isNotEmpty) {
    final parsed = DateTime.tryParse(value);
    if (parsed != null) return parsed.toLocal();
  }
  return DateTime.fromMillisecondsSinceEpoch(0);
}

DateTime? _asDateTime(Object? value) {
  if (value is! String || value.isEmpty) return null;
  return DateTime.tryParse(value)?.toLocal();
}
