import 'package:driver_app/features/history/data/mappers/trip_outcome_mapper.dart';
import 'package:driver_app/features/history/data/models/issue_detail_model.dart';
import 'package:driver_app/features/history/data/models/trip_expense_model.dart';
import 'package:driver_app/features/history/data/models/trip_payout_model.dart';
import 'package:driver_app/features/history/domain/entities/closure_note.dart';
import 'package:driver_app/features/history/domain/entities/history_trip_details.dart';

class HistoryTripDetailsModel {
  const HistoryTripDetailsModel({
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
    this.closureNoteText,
    this.closureNoteAt,
  });

  final String id;
  final String tripCode;
  final String outcome;
  final DateTime scheduledAt;
  final DateTime? startedAt;
  final DateTime endedAt;
  final String closedBy;
  final String pickup;
  final String destination;
  final String companyName;
  final double? distanceKm;
  final List<TripExpenseModel> expenses;
  final int totalExpensesRupees;
  final int? fareRupees;
  final int? driverRatePercent;
  final TripPayoutModel? payout;
  final IssueDetailModel? issue;
  final String? closureNoteText;
  final DateTime? closureNoteAt;

  factory HistoryTripDetailsModel.fromJson(Map<String, dynamic> json) {
    final expensesRaw = json['expenses'];
    final expenses = <TripExpenseModel>[];
    if (expensesRaw is List) {
      for (final item in expensesRaw) {
        if (item is Map<String, dynamic>) {
          expenses.add(TripExpenseModel.fromJson(item));
        }
      }
    }

    final payoutJson = json['payout'];
    final issueJson = json['issue'];
    final closureJson = json['closure_note'];

    return HistoryTripDetailsModel(
      id: json['id'] as String? ?? '',
      tripCode: json['trip_code'] as String? ?? '',
      outcome: json['outcome'] as String? ?? '',
      scheduledAt: _requireDate(json['scheduled_at']),
      startedAt: _asDateTime(json['started_at']),
      endedAt: _requireDate(json['ended_at']),
      closedBy: json['closed_by'] as String? ?? 'none',
      pickup: json['pickup'] as String? ?? '',
      destination: json['destination'] as String? ?? '',
      companyName: json['company_name'] as String? ?? '',
      distanceKm: _asDouble(json['distance_km']),
      expenses: expenses,
      totalExpensesRupees: _asInt(json['total_expenses']) ?? 0,
      fareRupees: _asInt(json['fare']),
      driverRatePercent: _asInt(json['driver_rate_percent']),
      payout: payoutJson is Map<String, dynamic>
          ? TripPayoutModel.fromJson(payoutJson)
          : null,
      issue: issueJson is Map<String, dynamic>
          ? IssueDetailModel.fromJson(issueJson)
          : null,
      closureNoteText: closureJson is Map<String, dynamic>
          ? closureJson['text'] as String?
          : null,
      closureNoteAt: closureJson is Map<String, dynamic>
          ? _asDateTime(closureJson['at'])
          : null,
    );
  }

  HistoryTripDetails toEntity() {
    ClosureNote? note;
    if (closureNoteText != null &&
        closureNoteText!.trim().isNotEmpty &&
        closureNoteAt != null) {
      note = ClosureNote(text: closureNoteText!, at: closureNoteAt!);
    }

    return HistoryTripDetails(
      id: id,
      tripCode: tripCode,
      outcome: TripOutcomeMapper.outcomeFromApi(outcome),
      scheduledAt: scheduledAt,
      startedAt: startedAt,
      endedAt: endedAt,
      closedBy: TripOutcomeMapper.closedByFromApi(closedBy),
      pickup: pickup,
      destination: destination,
      companyName: companyName,
      distanceKm: distanceKm,
      expenses: expenses.map((e) => e.toEntity()).toList(growable: false),
      totalExpensesRupees: totalExpensesRupees,
      fareRupees: fareRupees,
      driverRatePercent: driverRatePercent,
      payout: payout?.toEntity(),
      issue: issue?.toEntity(),
      closureNote: note,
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

int? _asInt(Object? value) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  if (value is String) return int.tryParse(value);
  return null;
}

double? _asDouble(Object? value) {
  if (value is double) return value;
  if (value is num) return value.toDouble();
  if (value is String) return double.tryParse(value);
  return null;
}
