import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/availability/domain/usecases/submit_leave_request_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeAvailabilityRepository repository;
  late SubmitLeaveRequestUseCase useCase;

  setUp(() {
    repository = FakeAvailabilityRepository();
    useCase = SubmitLeaveRequestUseCase(repository);
  });

  test('should submit leave with optional forDate and reason', () async {
    final result = await useCase(
      forDate: day(2026, 11, 24),
      reason: 'Family medical appointment',
      today: kToday,
    );

    expect(result.isRight(), isTrue);
    expect(repository.leaveCallCount, 1);
    expect(repository.lastLeaveForDate, day(2026, 11, 24));
    expect(repository.lastLeaveReason, 'Family medical appointment');
  });

  test('should allow omitting reason', () async {
    final result = await useCase(
      forDate: day(2026, 11, 24),
      today: kToday,
    );

    expect(result.isRight(), isTrue);
    expect(repository.lastLeaveReason, isNull);
  });

  test('should reject a past forDate', () async {
    final result = await useCase(
      forDate: day(2026, 11, 20),
      today: kToday,
    );

    expect(result.isLeft(), isTrue);
    expect(result.fold((f) => f, (_) => null), isA<ValidationFailure>());
    expect(repository.leaveCallCount, 0);
  });

  test('should reject reason longer than 1000 characters', () async {
    final result = await useCase(
      forDate: day(2026, 11, 24),
      reason: 'x' * 1001,
      today: kToday,
    );

    expect(result.isLeft(), isTrue);
    expect(result.fold((f) => f, (_) => null), isA<ValidationFailure>());
    expect(repository.leaveCallCount, 0);
  });

  test('should trim blank reason to null before calling repository', () async {
    final result = await useCase(
      forDate: day(2026, 11, 24),
      reason: '   ',
      today: kToday,
    );

    expect(result.isRight(), isTrue);
    expect(repository.lastLeaveReason, isNull);
  });

  test('should return ServerFailure when repository reports error', () async {
    repository.leaveResult = const Left(ServerFailure('already approved'));

    final result = await useCase(
      forDate: day(2026, 11, 24),
      today: kToday,
    );

    expect(result.fold((f) => f, (_) => null), isA<ServerFailure>());
  });
}
