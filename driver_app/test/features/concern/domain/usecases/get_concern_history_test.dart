import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/usecases/get_concern_history.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeConcernRepository repository;
  late GetConcernHistoryUseCase useCase;

  setUp(() {
    repository = FakeConcernRepository();
    useCase = GetConcernHistoryUseCase(repository);
  });

  test('should return concerns from the repository', () async {
    repository.historyResult = Right([
      sampleConcern(id: 'CON-001'),
      sampleConcern(id: 'CON-002', type: ConcernType.emergency),
    ]);

    final result = await useCase();

    expect(result.isRight(), isTrue);
    expect(result.getRight().toNullable()?.length, 2);
    expect(repository.historyCallCount, 1);
  });

  test('should forward tripId and type filters', () async {
    repository.historyResult = const Right([]);

    await useCase(tripId: 'trip-1024', type: ConcernType.preTrip);

    expect(repository.historyCallCount, 1);
    expect(repository.lastHistoryTripId, 'trip-1024');
    expect(repository.lastHistoryType, ConcernType.preTrip);
  });

  test('should return NetworkFailure when repository fails', () async {
    repository.historyResult = const Left(NetworkFailure());

    final result = await useCase();

    expect(result.getLeft().toNullable(), isA<NetworkFailure>());
  });

  test('should return empty list when driver has no concerns', () async {
    repository.historyResult = const Right([]);

    final result = await useCase();

    expect(result.isRight(), isTrue);
    expect(result.getRight().toNullable(), isEmpty);
  });
}
