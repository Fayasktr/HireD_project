import 'package:driver_app/features/history/domain/entities/closure_note.dart';
import 'package:driver_app/features/history/domain/entities/history_trip.dart';
import 'package:driver_app/features/history/domain/entities/history_trip_details.dart';
import 'package:driver_app/features/history/domain/entities/issue_detail.dart';
import 'package:driver_app/features/history/domain/entities/trip_expense.dart';
import 'package:driver_app/features/history/domain/entities/trip_issue_summary.dart';
import 'package:driver_app/features/history/domain/entities/trip_payout.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';

HistoryTrip historyTrip({
  String id = 'trip-1',
  String tripCode = 'HD-1001',
  TripOutcome outcome = TripOutcome.completed,
  DateTime? scheduledAt,
  DateTime? endedAt,
  String pickup = 'Pickup',
  String destination = 'Drop',
  String companyName = 'Acme',
  TripPayout? payout,
  TripIssueSummary? issue,
}) {
  final scheduled = scheduledAt ?? DateTime(2026, 10, 2, 18, 45);
  return HistoryTrip(
    id: id,
    tripCode: tripCode,
    outcome: outcome,
    scheduledAt: scheduled,
    endedAt: endedAt ?? scheduled.add(const Duration(hours: 1)),
    pickup: pickup,
    destination: destination,
    companyName: companyName,
    payout: payout,
    issue: issue,
  );
}

HistoryTripDetails historyTripDetails({
  String id = 'trip-1',
  String tripCode = 'HD-1001',
  TripOutcome outcome = TripOutcome.completed,
  DateTime? scheduledAt,
  DateTime? startedAt,
  DateTime? endedAt,
  ClosedBy closedBy = ClosedBy.driver,
  TripPayout? payout,
  IssueDetail? issue,
  ClosureNote? closureNote,
  List<TripExpense>? expenses,
  int totalExpensesRupees = 0,
  bool includeStartedAt = true,
  bool includeDefaultPayout = true,
}) {
  final scheduled = scheduledAt ?? DateTime(2026, 10, 2, 18, 45);
  final started = includeStartedAt
      ? (startedAt ?? scheduled.add(const Duration(minutes: 5)))
      : startedAt;
  final ended = endedAt ??
      (started ?? scheduled).add(const Duration(minutes: 40));
  return HistoryTripDetails(
    id: id,
    tripCode: tripCode,
    outcome: outcome,
    scheduledAt: scheduled,
    startedAt: started,
    endedAt: ended,
    closedBy: closedBy,
    pickup: 'Vytilla',
    destination: 'Infopark',
    companyName: 'Nair Logistics',
    distanceKm: 11,
    expenses: expenses ?? const [],
    totalExpensesRupees: totalExpensesRupees,
    payout: includeDefaultPayout
        ? (payout ??
            TripPayout(
              amountRupees: 780,
              status: PayoutStatus.credited,
              creditedAt: ended,
            ))
        : payout,
    issue: issue,
    closureNote: closureNote,
  );
}

TripIssueSummary issueSummary({
  IssueType type = IssueType.concern,
  IssueStatus status = IssueStatus.declined,
  String? adminNote = 'Could not reassign',
}) {
  return TripIssueSummary(type: type, status: status, adminNote: adminNote);
}

IssueDetail issueDetail({
  IssueType type = IssueType.concern,
  IssueStatus status = IssueStatus.declined,
  String reason = 'Schedule clash',
  String message = 'Please reassign',
  String? adminResponse = 'We could not find another driver.',
  DateTime? sentAt,
  DateTime? reviewedAt,
}) {
  return IssueDetail(
    type: type,
    status: status,
    reason: reason,
    message: message,
    adminResponse: adminResponse,
    sentAt: sentAt ?? DateTime(2026, 9, 29, 21, 15),
    reviewedAt: reviewedAt ?? DateTime(2026, 9, 30, 11, 10),
  );
}
