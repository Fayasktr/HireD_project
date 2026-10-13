import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/data/dto/availability_dto.dart';
import 'package:driver_app/features/availability/data/repositories/availability_repository_impl.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  late FakeAvailabilityRemoteDataSource remote;
  late AvailabilityRepositoryImpl repository;

  setUp(() {
    remote = FakeAvailabilityRemoteDataSource();
    repository = AvailabilityRepositoryImpl(remote);
  });

  group('getAvailability', () {
    test('should return snapshot when remote fetch succeeds', () async {
      remote.fetchResult = const AvailabilityDto(
        driverId: 'DRV-001',
        unavailableDates: ['2026-10-14'],
        tripAssignedDates: ['2026-10-05'],
      );

      final result = await repository.getAvailability();

      expect(result.isRight(), isTrue);
      final snapshot = result.getOrElse((l) => throw StateError(l.message));
      expect(snapshot.availability.unavailableDates, [day(2026, 10, 14)]);
      expect(snapshot.tripAssignedDates, [day(2026, 10, 5)]);
      expect(remote.fetchCount, 1);
    });

    test('should map NetworkException to NetworkFailure', () async {
      remote.fetchError = networkError();

      final result = await repository.getAvailability();

      expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
    });

    test('should map UnauthorizedException to UnauthorizedFailure', () async {
      remote.fetchError = unauthorizedError();

      final result = await repository.getAvailability();

      expect(result.fold((f) => f, (_) => null), isA<UnauthorizedFailure>());
    });

    test('should map ServerException to ServerFailure', () async {
      remote.fetchError = serverError('boom');

      final result = await repository.getAvailability();

      expect(result.fold((f) => f, (_) => null), isA<ServerFailure>());
    });
  });

  group('saveUnavailableDates', () {
    test('should send individual ISO dates to the remote data source', () async {
      final result = await repository.saveUnavailableDates([
        day(2026, 10, 14),
        day(2026, 10, 15),
        day(2026, 10, 16),
      ]);

      expect(result.isRight(), isTrue);
      expect(remote.lastSavedIsoDates, [
        '2026-10-14',
        '2026-10-15',
        '2026-10-16',
      ]);
    });

    test('should map NetworkException to NetworkFailure on save', () async {
      remote.saveError = networkError();

      final result = await repository.saveUnavailableDates([day(2026, 10, 14)]);

      expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
    });
  });

  group('removeUnavailableDate', () {
    test('should send a single ISO date to the remote data source', () async {
      final result = await repository.removeUnavailableDate(day(2026, 10, 14));

      expect(result.isRight(), isTrue);
      expect(remote.lastRemovedIsoDate, '2026-10-14');
    });

    test('should map ServerException to ServerFailure on remove', () async {
      remote.removeError = serverError();

      final result = await repository.removeUnavailableDate(day(2026, 10, 14));

      expect(result.fold((f) => f, (_) => null), isA<ServerFailure>());
    });
  });
}
