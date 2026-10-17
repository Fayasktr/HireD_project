import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/history/domain/usecases/get_trip_history_details.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';
import 'fixtures.dart';

void main() {
  group('GetTripHistoryDetails', () {
    test('should return details when repository succeeds', () async {
      final details = historyTripDetails();
      final repo = FakeTripHistoryRepository(
        detailsResult: Right(details),
      );
      final useCase = GetTripHistoryDetails(repo);

      final result = await useCase('trip-1');

      expect(repo.lastDetailsId, 'trip-1');
      result.fold((_) => fail('expected success'), (value) {
        expect(value.id, details.id);
      });
    });

    test('should return not-found failure when trip is missing', () async {
      final repo = FakeTripHistoryRepository(
        detailsResult: const Left(NotFoundFailure()),
      );
      final useCase = GetTripHistoryDetails(repo);

      final result = await useCase('missing');

      expect(result, const Left(NotFoundFailure()));
    });

    test('should return network failure when repository cannot reach API',
        () async {
      final repo = FakeTripHistoryRepository(
        detailsResult: const Left(NetworkFailure()),
      );
      final useCase = GetTripHistoryDetails(repo);

      final result = await useCase('trip-1');

      expect(result, const Left(NetworkFailure()));
    });
  });
}
