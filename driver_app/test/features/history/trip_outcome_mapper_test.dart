import 'package:driver_app/features/history/data/mappers/trip_outcome_mapper.dart';
import 'package:driver_app/features/history/domain/entities/history_trip_details.dart';
import 'package:driver_app/features/history/domain/entities/trip_issue_summary.dart';
import 'package:driver_app/features/history/domain/entities/trip_payout.dart';
import 'package:driver_app/features/history/domain/value_objects/trip_outcome.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('TripOutcomeMapper.outcomeFromApi', () {
    test('should map known outcome strings to enums', () {
      expect(TripOutcomeMapper.outcomeFromApi('completed'), TripOutcome.completed);
      expect(
        TripOutcomeMapper.outcomeFromApi('closed_by_admin'),
        TripOutcome.closedByAdmin,
      );
      expect(TripOutcomeMapper.outcomeFromApi('released'), TripOutcome.released);
      expect(TripOutcomeMapper.outcomeFromApi('missed'), TripOutcome.missed);
      expect(TripOutcomeMapper.outcomeFromApi('cancelled'), TripOutcome.cancelled);
    });

    test('should map unknown outcome to unknown without throwing', () {
      expect(TripOutcomeMapper.outcomeFromApi('assigned'), TripOutcome.unknown);
      expect(TripOutcomeMapper.outcomeFromApi('ongoing'), TripOutcome.unknown);
      expect(TripOutcomeMapper.outcomeFromApi(null), TripOutcome.unknown);
      expect(TripOutcomeMapper.outcomeFromApi(''), TripOutcome.unknown);
    });
  });

  group('TripOutcomeMapper issue and payout', () {
    test('should map unknown issue type and status safely', () {
      expect(TripOutcomeMapper.issueTypeFromApi('foo'), IssueType.unknown);
      expect(TripOutcomeMapper.issueStatusFromApi('bar'), IssueStatus.unknown);
    });

    test('should map payout status strings', () {
      expect(
        TripOutcomeMapper.payoutStatusFromApi('credited'),
        PayoutStatus.credited,
      );
      expect(
        TripOutcomeMapper.payoutStatusFromApi('decided_by_admin'),
        PayoutStatus.decidedByAdmin,
      );
      expect(TripOutcomeMapper.payoutStatusFromApi(null), PayoutStatus.none);
    });

    test('should map closedBy strings', () {
      expect(TripOutcomeMapper.closedByFromApi('driver'), ClosedBy.driver);
      expect(TripOutcomeMapper.closedByFromApi('admin'), ClosedBy.admin);
      expect(TripOutcomeMapper.closedByFromApi(null), ClosedBy.none);
    });
  });
}
