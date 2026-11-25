import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/data/dto/availability_dto.dart';
import 'package:driver_app/features/availability/data/repositories/availability_repository_impl.dart';
import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../fakes.dart';

void main() {
  late FakeAvailabilityRemoteDataSource remote;
  late FakeTokenManager tokens;
  late AvailabilityRepositoryImpl repository;

  setUp(() {
    remote = FakeAvailabilityRemoteDataSource();
    tokens = FakeTokenManager();
    repository = AvailabilityRepositoryImpl(remote, tokens);
  });

  group('getAvailability', () {
    test('should return snapshot when remote fetch succeeds', () async {
      remote.fetchResult = AvailabilityDto(
        driverId: '11111111-1111-4111-8111-111111111111',
        driverCode: 'DRV-101',
        unavailableDates: const ['2026-11-26'],
        pendingLeaveDates: const ['2026-11-25'],
        rejectedLeaveDates: const ['2026-11-27'],
        tripAssignedDates: const ['2026-11-24'],
        tomorrow: const TomorrowAvailabilityDto(
          forDate: '2026-11-24',
          status: 'NOT_MARKED',
        ),
      );

      final result = await repository.getAvailability();

      expect(result.isRight(), isTrue);
      final snapshot = result.getOrElse((l) => throw StateError(l.message));
      expect(snapshot.availability.unavailableDates, [day(2026, 11, 26)]);
      expect(snapshot.availability.pendingLeaveDates, [day(2026, 11, 25)]);
      expect(snapshot.availability.rejectedLeaveDates, [day(2026, 11, 27)]);
      expect(snapshot.tripAssignedDates, [day(2026, 11, 24)]);
      expect(
        snapshot.tomorrow?.status,
        TomorrowAvailabilityStatus.notMarked,
      );
      expect(remote.fetchCount, 1);
      expect(remote.lastAccessToken, 'test-access-token');
    });

    test('should return UnauthorizedFailure when access token is missing',
        () async {
      tokens.accessToken = null;

      final result = await repository.getAvailability();

      expect(result.fold((f) => f, (_) => null), isA<UnauthorizedFailure>());
      expect(remote.fetchCount, 0);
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

  group('confirmAvailability', () {
    test('should send optional forDate as ISO string', () async {
      final result = await repository.confirmAvailability(
        forDate: day(2026, 11, 24),
      );

      expect(result.isRight(), isTrue);
      expect(remote.confirmCount, 1);
      expect(remote.lastConfirmForDate, '2026-11-24');
      expect(remote.lastAccessToken, 'test-access-token');
      expect(
        result.getOrElse((l) => throw StateError(l.message)).responseStatus,
        'YES',
      );
    });

    test('should map NetworkException to NetworkFailure', () async {
      remote.confirmError = networkError();

      final result = await repository.confirmAvailability();

      expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
    });
  });

  group('submitLeaveRequest', () {
    test('should send optional forDate and reason', () async {
      final result = await repository.submitLeaveRequest(
        forDate: day(2026, 11, 24),
        reason: 'Family medical appointment',
      );

      expect(result.isRight(), isTrue);
      expect(remote.leaveCount, 1);
      expect(remote.lastLeaveForDate, '2026-11-24');
      expect(remote.lastLeaveReason, 'Family medical appointment');
      expect(
        result.getOrElse((l) => throw StateError(l.message)).requestStatus,
        'PENDING',
      );
    });

    test('should map ServerException to ServerFailure', () async {
      remote.leaveError = serverError('past date');

      final result = await repository.submitLeaveRequest();

      expect(result.fold((f) => f, (_) => null), isA<ServerFailure>());
    });
  });
}
