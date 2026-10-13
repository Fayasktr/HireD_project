import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/domain/entities/driver_availability.dart';
import 'package:driver_app/features/availability/domain/usecases/remove_unavailable_date_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeAvailabilityRepository repository;
  late RemoveUnavailableDateUseCase useCase;

  setUp(() {
    repository = FakeAvailabilityRepository();
    useCase = RemoveUnavailableDateUseCase(repository);
  });

  test('should remove the date through the repository', () async {
    final target = day(2026, 10, 14);
    repository.removeResult = Right(
      DriverAvailability(
        driverId: 'DRV-001',
        unavailableDates: [day(2026, 10, 15)],
      ),
    );

    final result = await useCase(target);

    expect(result.isRight(), isTrue);
    expect(repository.removeCallCount, 1);
    expect(repository.lastRemovedDate, target);
    expect(
      result.getOrElse((l) => throw StateError(l.message)).unavailableDates,
      [day(2026, 10, 15)],
    );
  });

  test('should return NetworkFailure when remove is offline', () async {
    repository.removeResult = const Left(NetworkFailure());

    final result = await useCase(day(2026, 10, 14));

    expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
  });

  test('should return ServerFailure when remove fails on the server', () async {
    repository.removeResult = const Left(ServerFailure());

    final result = await useCase(day(2026, 10, 14));

    expect(result.fold((f) => f, (_) => null), isA<ServerFailure>());
  });
}
