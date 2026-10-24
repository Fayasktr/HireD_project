import 'package:driver_app/features/history/domain/entities/trip_issue_summary.dart';
import 'package:driver_app/features/history/domain/entities/trip_payout.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';
import 'package:driver_app/features/history/presentation/content/history_strings.dart';
import 'package:driver_app/features/history/presentation/view_models/history_trip_view_model.dart';
import 'package:driver_app/features/history/presentation/view_models/outcome_presentation.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fixtures.dart';

void main() {
  group('HistoryTripViewModel payout text', () {
    test('should show credited amount from API when payout is credited', () {
      final vm = HistoryTripViewModel.fromEntity(
        historyTrip(
          payout: const TripPayout(
            amountRupees: 780,
            status: PayoutStatus.credited,
          ),
        ),
      );

      expect(vm.payoutKind, PayoutFooterKind.credited);
      expect(vm.payoutText, contains('780'));
      expect(vm.payoutText, isNot(contains('2600')));
    });

    test('should never invent an amount when payout is null', () {
      final vm = HistoryTripViewModel.fromEntity(
        historyTrip(payout: null, outcome: TripOutcome.missed),
      );

      expect(vm.payoutKind, PayoutFooterKind.none);
      expect(vm.payoutText, HistoryStrings.payoutNone);
      expect(RegExp(r'₹?\d').hasMatch(vm.payoutText), isFalse);
    });

    test('should show decided-by-HireD text when payout status is decidedByAdmin',
        () {
      final vm = HistoryTripViewModel.fromEntity(
        historyTrip(
          payout: const TripPayout(
            amountRupees: 0,
            status: PayoutStatus.decidedByAdmin,
          ),
        ),
      );

      expect(vm.payoutKind, PayoutFooterKind.decidedByAdmin);
      expect(vm.payoutText, HistoryStrings.payoutDecidedByHired);
    });

    test('should show released no-payout sentence when released with no payout',
        () {
      final vm = HistoryTripViewModel.fromEntity(
        historyTrip(outcome: TripOutcome.released, payout: null),
      );

      expect(vm.payoutText, HistoryStrings.payoutNoneReleased);
    });
  });

  group('HistoryTripViewModel issue strip', () {
    test('should omit issue strip when trip has no issue', () {
      final vm = HistoryTripViewModel.fromEntity(historyTrip(issue: null));
      expect(vm.issueStrip, isNull);
    });

    test('should hide note line when admin note is missing', () {
      final vm = HistoryTripViewModel.fromEntity(
        historyTrip(
          issue: issueSummary(adminNote: null),
        ),
      );

      expect(vm.issueStrip, isNotNull);
      expect(vm.issueStrip!.note, isNull);
    });

    test('should include issue type and status in strip title', () {
      final vm = HistoryTripViewModel.fromEntity(
        historyTrip(
          issue: issueSummary(
            type: IssueType.emergency,
            status: IssueStatus.accepted,
            adminNote: 'Approved',
          ),
        ),
      );

      expect(vm.issueStrip!.titleLine, contains('Emergency'));
      expect(vm.issueStrip!.titleLine, contains('Accepted'));
      expect(vm.issueStrip!.note, 'Approved');
    });
  });

  group('OutcomePresentation', () {
    test('should render unknown outcome as neutral Closed badge', () {
      final presentation = OutcomePresentation.from(TripOutcome.unknown);
      expect(presentation.label, HistoryStrings.outcomeUnknown);
    });
  });
}
