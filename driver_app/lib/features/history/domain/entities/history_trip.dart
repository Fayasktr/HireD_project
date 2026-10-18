import 'package:driver_app/features/history/domain/entities/trip_issue_summary.dart';
import 'package:driver_app/features/history/domain/entities/trip_payout.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';

/// Terminal trip row for the History list.
class HistoryTrip {
  const HistoryTrip({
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
  final TripOutcome outcome;
  final DateTime scheduledAt;
  final DateTime endedAt;
  final String pickup;
  final String destination;
  final String companyName;
  final double? distanceKm;
  final TripPayout? payout;
  final TripIssueSummary? issue;
}
