import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:driver_app/features/availability/domain/entities/tomorrow_availability.dart';
import 'package:driver_app/features/availability/domain/usecases/get_availability_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeAvailabilityRepository repository;
  late GetAvailabilityUseCase useCase;

  setUp(() {
    repository = FakeAvailabilityRepository();
    useCase = GetAvailabilityUseCase(repository);
  });

  test('should return calendar snapshot when repository succeeds', () async {
    final result = await useCase();

    expect(result.isRight(), isTrue);
    final snapshot = result.getOrElse(
      (l) => throw StateError(l.message),
    );
    expect(snapshot.availability.driverCode, 'DRV-101');
    expect(snapshot.availability.unavailableDates, [day(2026, 11, 26)]);
    expect(snapshot.availability.pendingLeaveDates, [day(2026, 11, 25)]);
    expect(snapshot.tripAssignedDates, [day(2026, 11, 24)]);
    expect(snapshot.tomorrow?.status, TomorrowAvailabilityStatus.notMarked);
    expect(repository.getCallCount, 1);
  });

  test('should return empty lists when driver has none saved', () async {
    repository.getResult = Right(
      AvailabilityCalendarSnapshot(
        availability: const DriverAvailability(
          driverId: 'DRV-001',
          unavailableDates: [],
          pendingLeaveDates: [],
          rejectedLeaveDates: [],
        ),
        tripAssignedDates: const [],
        tomorrow: TomorrowAvailability(
          forDate: day(2026, 11, 24),
          status: TomorrowAvailabilityStatus.notMarked,
        ),
      ),
    );

    final result = await useCase();

    expect(result.isRight(), isTrue);
    expect(
      result
          .getOrElse((l) => throw StateError(l.message))
          .availability
          .unavailableDates,
      isEmpty,
    );
  });

  test('should return NetworkFailure when repository reports offline',
      () async {
    repository.getResult = const Left(NetworkFailure());

    final result = await useCase();

    expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
  });

  test('should return UnauthorizedFailure when session is expired', () async {
    repository.getResult = const Left(UnauthorizedFailure());

    final result = await useCase();

    expect(result.fold((f) => f, (_) => null), isA<UnauthorizedFailure>());
  });

  test('should return ServerFailure when repository reports server error',
      () async {
    repository.getResult = const Left(ServerFailure('unavailable'));

    final result = await useCase();

    expect(result.fold((f) => f, (_) => null), isA<ServerFailure>());
  });
}
