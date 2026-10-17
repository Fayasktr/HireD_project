import 'package:driver_app/features/history/domain/entities/closure_note.dart';
import 'package:driver_app/features/history/domain/entities/history_trip_details.dart';
import 'package:driver_app/features/history/domain/entities/trip_expense.dart';
import 'package:driver_app/features/history/domain/entities/trip_issue_summary.dart';
import 'package:driver_app/features/history/domain/entities/trip_payout.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';
import 'package:driver_app/features/history/presentation/view_models/trip_details_view_model.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fixtures.dart';

void main() {
  group('TripDetailsViewModel card visibility', () {
    test('should never show issue card and closure note together', () {
      final withIssue = TripDetailsViewModel.fromDetails(
        historyTripDetails(
          outcome: TripOutcome.completed,
          issue: issueDetail(),
        ),
      );
      expect(withIssue.showIssueCard, isTrue);
      expect(withIssue.showClosureNote, isFalse);

      final closureOnly = TripDetailsViewModel.fromDetails(
        historyTripDetails(
          outcome: TripOutcome.closedByAdmin,
          issue: null,
          closureNote: ClosureNote(
            text: 'Closed by HireD',
            at: DateTime(2026, 9, 22, 19, 30),
          ),
          payout: const TripPayout(
            amountRupees: 0,
            status: PayoutStatus.decidedByAdmin,
          ),
        ),
      );
      expect(closureOnly.showIssueCard, isFalse);
      expect(closureOnly.showClosureNote, isTrue);
    });

    test('should show closure note for released missed and cancelled without issue',
        () {
      for (final outcome in [
        TripOutcome.released,
        TripOutcome.missed,
        TripOutcome.cancelled,
      ]) {
        final vm = TripDetailsViewModel.fromDetails(
          historyTripDetails(
            outcome: outcome,
            issue: null,
            includeStartedAt: false,
            closedBy: ClosedBy.none,
            includeDefaultPayout: false,
            closureNote: ClosureNote(text: 'note', at: DateTime(2026, 9, 1)),
          ),
        );
        expect(vm.showClosureNote, isTrue, reason: '$outcome');
        expect(vm.showIssueCard, isFalse, reason: '$outcome');
      }
    });

    test('should use closed route mode for completed and closedByAdmin', () {
      expect(
        TripDetailsViewModel.fromDetails(
          historyTripDetails(outcome: TripOutcome.completed),
        ).routeMode,
        RouteTimeMode.closed,
      );
      expect(
        TripDetailsViewModel.fromDetails(
          historyTripDetails(
            outcome: TripOutcome.closedByAdmin,
            closedBy: ClosedBy.admin,
            payout: const TripPayout(
              amountRupees: 0,
              status: PayoutStatus.decidedByAdmin,
            ),
          ),
        ).routeMode,
        RouteTimeMode.closed,
      );
    });

    test('should use scheduled route mode for released missed and cancelled', () {
      for (final outcome in [
        TripOutcome.released,
        TripOutcome.missed,
        TripOutcome.cancelled,
      ]) {
        final vm = TripDetailsViewModel.fromDetails(
          historyTripDetails(
            outcome: outcome,
            includeStartedAt: false,
            closedBy: ClosedBy.none,
            includeDefaultPayout: false,
          ),
        );
        expect(vm.routeMode, RouteTimeMode.scheduled, reason: '$outcome');
      }
    });

    test('should show expenses only when startedAt is present', () {
      final started = TripDetailsViewModel.fromDetails(
        historyTripDetails(startedAt: DateTime(2026, 10, 2, 18, 50)),
      );
      expect(started.showExpenses, isTrue);

      final neverStarted = TripDetailsViewModel.fromDetails(
        historyTripDetails(
          outcome: TripOutcome.released,
          includeStartedAt: false,
          includeDefaultPayout: false,
        ),
      );
      expect(neverStarted.showExpenses, isFalse);
    });

    test('should always show payout card', () {
      final vm = TripDetailsViewModel.fromDetails(
        historyTripDetails(
          outcome: TripOutcome.missed,
          includeStartedAt: false,
          includeDefaultPayout: false,
        ),
      );
      expect(vm.showPayout, isTrue);
      expect(vm.payout.kind, PayoutCardKind.none);
    });
  });

  group('TripDetailsViewModel route close chip', () {
    test('should label closed with OTP when closedBy is driver', () {
      final vm = TripDetailsViewModel.fromDetails(
        historyTripDetails(closedBy: ClosedBy.driver),
      );
      expect(vm.route.closeChip?.label, contains('OTP'));
    });

    test('should label closed by HireD admin when closedBy is admin', () {
      final vm = TripDetailsViewModel.fromDetails(
        historyTripDetails(
          outcome: TripOutcome.closedByAdmin,
          closedBy: ClosedBy.admin,
          payout: const TripPayout(
            amountRupees: 0,
            status: PayoutStatus.decidedByAdmin,
          ),
        ),
      );
      expect(vm.route.closeChip?.label.toLowerCase(), contains('hired'));
    });
  });

  group('TripDetailsViewModel issue card', () {
    test('should hide HireD response block when adminResponse is null', () {
      final vm = TripDetailsViewModel.fromDetails(
        historyTripDetails(
          issue: issueDetail(adminResponse: null),
        ),
      );
      expect(vm.issue, isNotNull);
      expect(vm.issue!.showResponse, isFalse);
    });

    test('should build three timeline steps for a resolved issue', () {
      final vm = TripDetailsViewModel.fromDetails(
        historyTripDetails(issue: issueDetail()),
      );
      expect(vm.issue!.timeline, hasLength(3));
    });
  });

  group('TripDetailsViewModel expenses', () {
    test('should hide receipt affordance when receiptUrl is null', () {
      final vm = TripDetailsViewModel.fromDetails(
        historyTripDetails(
          expenses: const [
            TripExpense(
              id: 'e1',
              type: ExpenseType.toll,
              amountRupees: 120,
              description: null,
              receiptUrl: null,
            ),
          ],
          totalExpensesRupees: 120,
        ),
      );
      expect(vm.expenses!.rows.single.receiptUrl, isNull);
    });

    test('should use API total expenses without recalculating', () {
      final vm = TripDetailsViewModel.fromDetails(
        historyTripDetails(
          expenses: const [
            TripExpense(
              id: 'e1',
              type: ExpenseType.toll,
              amountRupees: 100,
              description: null,
              receiptUrl: null,
            ),
          ],
          totalExpensesRupees: 999,
        ),
      );
      expect(vm.expenses!.totalLabel, contains('999'));
    });
  });

  group('TripDetailsViewModel payout', () {
    test('should expose only driver payout amount for credited payouts', () {
      final vm = TripDetailsViewModel.fromDetails(
        historyTripDetails(
          payout: const TripPayout(
            amountRupees: 855,
            status: PayoutStatus.credited,
          ),
        ),
      );
      expect(vm.payout.kind, PayoutCardKind.credited);
      expect(vm.payout.payoutAmountLabel, contains('855'));
    });

    test('should show none state when payout is null', () {
      final vm = TripDetailsViewModel.fromDetails(
        historyTripDetails(
          outcome: TripOutcome.cancelled,
          includeStartedAt: false,
          includeDefaultPayout: false,
        ),
      );
      expect(vm.payout.kind, PayoutCardKind.none);
    });
  });

  group('TripDetailsViewModel.fromListSummary', () {
    test('should paint header only while details are still loading', () {
      final vm = TripDetailsViewModel.fromListSummary(historyTrip());
      expect(vm.header.tripCodeLabel, contains('HD-1001'));
      expect(vm.showIssueCard, isFalse);
      expect(vm.showExpenses, isFalse);
      expect(vm.showPayout, isFalse);
    });
  });
}
