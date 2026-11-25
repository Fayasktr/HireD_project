import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/domain/usecases/confirm_availability_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeAvailabilityRepository repository;
  late ConfirmAvailabilityUseCase useCase;

  setUp(() {
    repository = FakeAvailabilityRepository();
    useCase = ConfirmAvailabilityUseCase(repository);
  });

  test('should confirm availability for an optional forDate', () async {
    final result = await useCase(
      forDate: day(2026, 11, 24),
      today: kToday,
    );

    expect(result.isRight(), isTrue);
    expect(repository.confirmCallCount, 1);
    expect(repository.lastConfirmForDate, day(2026, 11, 24));
    expect(
      result.getOrElse((l) => throw StateError(l.message)).responseStatus,
      'YES',
    );
  });

  test('should allow omitting forDate so the server defaults to tomorrow',
      () async {
    final result = await useCase();

    expect(result.isRight(), isTrue);
    expect(repository.lastConfirmForDate, isNull);
  });

  test('should reject a past forDate', () async {
    final result = await useCase(
      forDate: day(2026, 11, 22),
      today: kToday,
    );

    expect(result.isLeft(), isTrue);
    expect(result.fold((f) => f, (_) => null), isA<ValidationFailure>());
    expect(repository.confirmCallCount, 0);
  });

  test('should return NetworkFailure when repository is offline', () async {
    repository.confirmResult = const Left(NetworkFailure());

    final result = await useCase(
      forDate: day(2026, 11, 24),
      today: kToday,
    );

    expect(result.fold((f) => f, (_) => null), isA<NetworkFailure>());
  });
}
