import 'package:driver_app/features/history/data/mappers/trip_outcome_mapper.dart';
import 'package:driver_app/features/history/data/models/trip_issue_summary_model.dart';
import 'package:driver_app/features/history/data/models/trip_payout_model.dart';
import 'package:driver_app/features/history/domain/entities/history_trip.dart';

class HistoryTripModel {
  const HistoryTripModel({
    required this.id,
    required this.tripCode,
    required this.outcome,
    required this.scheduledAt,
    required this.endedAt,
    required this.pickup,
    required this.destination,
    required this.companyName,
    this.distanceKm,
    this.payout,
    this.issue,
  });

  final String id;
  final String tripCode;
  final String outcome;
  final DateTime scheduledAt;
  final DateTime endedAt;
  final String pickup;
  final String destination;
  final String companyName;
  final double? distanceKm;
  final TripPayoutModel? payout;
  final TripIssueSummaryModel? issue;

  factory HistoryTripModel.fromJson(Map<String, dynamic> json) {
    final payoutJson = json['payout'];
    final issueJson = json['issue'];
    return HistoryTripModel(
      id: json['id'] as String? ?? '',
      tripCode: json['trip_code'] as String? ?? '',
      outcome: json['outcome'] as String? ?? '',
      scheduledAt: _requireDate(json['scheduled_at']),
      endedAt: _requireDate(json['ended_at']),
      pickup: json['pickup'] as String? ?? '',
      destination: json['destination'] as String? ?? '',
      companyName: json['company_name'] as String? ?? '',
      distanceKm: _asDouble(json['distance_km']),
      payout: payoutJson is Map<String, dynamic>
          ? TripPayoutModel.fromJson(payoutJson)
          : null,
      issue: issueJson is Map<String, dynamic>
          ? TripIssueSummaryModel.fromJson(issueJson)
          : null,
    );
  }

  HistoryTrip toEntity() {
    return HistoryTrip(
      id: id,
      tripCode: tripCode,
      outcome: TripOutcomeMapper.outcomeFromApi(outcome),
      scheduledAt: scheduledAt,
      endedAt: endedAt,
      pickup: pickup,
      destination: destination,
      companyName: companyName,
      distanceKm: distanceKm,
      payout: payout?.toEntity(),
      issue: issue?.toEntity(),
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

double? _asDouble(Object? value) {
  if (value is double) return value;
  if (value is num) return value.toDouble();
  if (value is String) return double.tryParse(value);
  return null;
}
