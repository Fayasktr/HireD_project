import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/domain/usecases/save_availability_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeAvailabilityRepository repository;
  late SaveAvailabilityUseCase useCase;

  setUp(() {
    repository = FakeAvailabilityRepository();
    useCase = SaveAvailabilityUseCase(repository);
  });

  test('should save individual dates in one batched request', () async {
    final dates = [day(2026, 10, 14), day(2026, 10, 15), day(2026, 10, 21)];

    final result = await useCase(
      unavailableDates: dates,
      today: kToday,
      tripAssignedDates: {},
    );

    expect(result.isRight(), isTrue);
    expect(repository.saveCallCount, 1);
    expect(repository.lastSavedDates, dates);
  });

  test('should allow saving multiple unrelated dates', () async {
    final dates = [day(2026, 10, 14), day(2026, 10, 18), day(2026, 10, 27)];

    final result = await useCase(
      unavailableDates: dates,
      today: kToday,
      tripAssignedDates: {},
    );

    expect(result.isRight(), isTrue);
    expect(repository.lastSavedDates, dates);
  });

  test('should allow saving an empty list to clear unavailability', () async {
    final result = await useCase(
      unavailableDates: const [],
      today: kToday,
      tripAssignedDates: {},
    );

    expect(result.isRight(), isTrue);
    expect(repository.lastSavedDates, isEmpty);
  });

  test('should reject save when any date is today or earlier', () async {
    final result = await useCase(
      unavailableDates: [day(2026, 10, 2), day(2026, 10, 14)],
      today: kToday,
      tripAssignedDates: {},
    );

    expect(result.isLeft(), isTrue);
    expect(result.fold((f) => f, (_) => null), isA<ValidationFailure>());
    expect(repository.saveCallCount, 0);
  });

  test('should reject save when any date has an assigned trip', () async {
    final result = await useCase(
      unavailableDates: [day(2026, 10, 5), day(2026, 10, 14)],
      today: kToday,
      tripAssignedDates: {day(2026, 10, 5)},
    );

    expect(result.isLeft(), isTrue);
    expect(result.fold((f) => f, (_) => null), isA<ValidationFailure>());
    expect(repository.saveCallCount, 0);
  });

  test('should normalize duplicates before calling the repository', () async {
    final result = await useCase(
      unavailableDates: [
        day(2026, 10, 14),
        DateTime(2026, 10, 14, 9),
        day(2026, 10, 21),
      ],
      today: kToday,
      tripAssignedDates: {},
    );

    expect(result.isRight(), isTrue);
    expect(repository.lastSavedDates, [day(2026, 10, 14), day(2026, 10, 21)]);
  });

  test('should return NetworkFailure when save is offline', () async {
    repository.saveResult = const Left(NetworkFailure());

    final result = await useCase(
      unavailableDates: [day(2026, 10, 14)],
      today: kToday,
      tripAssignedDates: {},
    );

    expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
  });
}
