import 'package:driver_app/features/history/data/mappers/trip_outcome_mapper.dart';
import 'package:driver_app/features/history/domain/entities/trip_issue_summary.dart';

class TripIssueSummaryModel {
  const TripIssueSummaryModel({
    required this.type,
    required this.status,
    this.adminNote,
  });

  final String type;
  final String status;
  final String? adminNote;

  factory TripIssueSummaryModel.fromJson(Map<String, dynamic> json) {
    return TripIssueSummaryModel(
      type: json['type'] as String? ?? '',
      status: json['status'] as String? ?? '',
      adminNote: json['admin_note'] as String?,
    );
  }

  TripIssueSummary toEntity() {
    return TripIssueSummary(
      type: TripOutcomeMapper.issueTypeFromApi(type),
      status: TripOutcomeMapper.issueStatusFromApi(status),
      adminNote: adminNote,
    );
  }
}
