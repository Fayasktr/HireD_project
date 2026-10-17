import 'package:driver_app/features/history/domain/entities/history_trip_details.dart';
import 'package:driver_app/features/history/domain/entities/trip_expense.dart';
import 'package:driver_app/features/history/domain/entities/trip_issue_summary.dart';
import 'package:driver_app/features/history/domain/entities/trip_payout.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';

/// Maps server strings to domain enums. Unknown values never crash.
class TripOutcomeMapper {
  TripOutcomeMapper._();

  static TripOutcome outcomeFromApi(String? raw) {
    switch (_norm(raw)) {
      case 'completed':
        return TripOutcome.completed;
      case 'closedbyadmin':
      case 'closed_by_admin':
        return TripOutcome.closedByAdmin;
      case 'released':
        return TripOutcome.released;
      case 'missed':
        return TripOutcome.missed;
      case 'cancelled':
      case 'canceled':
        return TripOutcome.cancelled;
      default:
        return TripOutcome.unknown;
    }
  }

  static PayoutStatus payoutStatusFromApi(String? raw) {
    switch (_norm(raw)) {
      case 'credited':
        return PayoutStatus.credited;
      case 'none':
        return PayoutStatus.none;
      case 'decidedbyadmin':
      case 'decided_by_admin':
        return PayoutStatus.decidedByAdmin;
      default:
        return PayoutStatus.none;
    }
  }

  static IssueType issueTypeFromApi(String? raw) {
    switch (_norm(raw)) {
      case 'concern':
        return IssueType.concern;
      case 'emergency':
        return IssueType.emergency;
      case 'otpproblem':
      case 'otp_problem':
        return IssueType.otpProblem;
      default:
        return IssueType.unknown;
    }
  }

  static IssueStatus issueStatusFromApi(String? raw) {
    switch (_norm(raw)) {
      case 'declined':
        return IssueStatus.declined;
      case 'accepted':
        return IssueStatus.accepted;
      case 'closedbyadmin':
      case 'closed_by_admin':
        return IssueStatus.closedByAdmin;
      case 'underreview':
      case 'under_review':
        return IssueStatus.underReview;
      default:
        return IssueStatus.unknown;
    }
  }

  static ClosedBy closedByFromApi(String? raw) {
    switch (_norm(raw)) {
      case 'driver':
        return ClosedBy.driver;
      case 'admin':
        return ClosedBy.admin;
      default:
        return ClosedBy.none;
    }
  }

  static ExpenseType expenseTypeFromApi(String? raw) {
    switch (_norm(raw)) {
      case 'fuel':
        return ExpenseType.fuel;
      case 'toll':
        return ExpenseType.toll;
      case 'parking':
        return ExpenseType.parking;
      case 'food':
        return ExpenseType.food;
      case 'accommodation':
        return ExpenseType.accommodation;
      default:
        return ExpenseType.other;
    }
  }

  static String _norm(String? raw) =>
      (raw ?? '').trim().toLowerCase().replaceAll('-', '').replaceAll(' ', '');
}
