import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/data/repositories/trip_repository_impl.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  late FakeTripRemoteDataSource remote;
  late TripRepositoryImpl repository;

  setUp(() {
    remote = FakeTripRemoteDataSource(
      trips: [
        sampleTrip(id: '1', status: TripStatus.assigned),
        sampleTrip(id: '2', status: TripStatus.closed),
      ],
    );
    repository = TripRepositoryImpl(remote);
  });

  // Rule 1 / 16 — repository maps remote data and failures
  test(
    'should return trips from the remote data source on success',
    () async {
      final result = await repository.getDriverTrips();

      expect(result.isRight(), isTrue);
      expect(remote.fetchCount, 1);
    },
  );

  test(
    'should map a remote exception to NetworkFailure',
    () async {
      remote.shouldThrowNetwork = true;

      final result = await repository.getDriverTrips();

      expect(result.getLeft().toNullable(), isA<NetworkFailure>());
    },
  );
}
