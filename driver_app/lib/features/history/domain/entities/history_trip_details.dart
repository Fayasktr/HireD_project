import 'package:driver_app/features/history/domain/entities/closure_note.dart';
import 'package:driver_app/features/history/domain/entities/issue_detail.dart';
import 'package:driver_app/features/history/domain/entities/trip_expense.dart';
import 'package:driver_app/features/history/domain/entities/trip_payout.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';

/// Who closed the trip (OTP by driver, admin force-close, or never started).
enum ClosedBy {
  driver,
  admin,
  none,
}

/// Full read-only History details for one terminal trip.
class HistoryTripDetails {
  const HistoryTripDetails({
    required this.id,
    required this.tripCode,
    required this.outcome,
    required this.scheduledAt,
    required this.endedAt,
    required this.closedBy,
    required this.pickup,
    required this.destination,
    required this.companyName,
    required this.expenses,
    required this.totalExpensesRupees,
    this.startedAt,
    this.distanceKm,
    this.fareRupees,
    this.driverRatePercent,
    this.payout,
    this.issue,
    this.closureNote,
  });

  final String id;
  final String tripCode;
  final TripOutcome outcome;
  final DateTime scheduledAt;
  final DateTime? startedAt;
  final DateTime endedAt;
  final ClosedBy closedBy;
  final String pickup;
  final String destination;
  final String companyName;
  final double? distanceKm;
  final List<TripExpense> expenses;
  final int totalExpensesRupees;
  final int? fareRupees;
  final int? driverRatePercent;
  final TripPayout? payout;
  final IssueDetail? issue;
  final ClosureNote? closureNote;
}
