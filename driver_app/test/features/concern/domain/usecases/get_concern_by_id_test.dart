import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/domain/entities/concern_status.dart';
import 'package:driver_app/features/concern/domain/usecases/get_concern_by_id.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';

void main() {
  late FakeConcernRepository repository;
  late GetConcernByIdUseCase useCase;

  setUp(() {
    repository = FakeConcernRepository();
    useCase = GetConcernByIdUseCase(repository);
  });

  test('should return the concern from the repository', () async {
    repository.getByIdResult = Right(
      sampleConcern(
        id: 'con-1',
        status: ConcernStatus.approved,
      ),
    );

    final result = await useCase('con-1');

    expect(result.isRight(), isTrue);
    expect(repository.getByIdCallCount, 1);
    expect(repository.lastGetById, 'con-1');
    expect(
      result.getOrElse((_) => sampleConcern()).status,
      ConcernStatus.approved,
    );
  });

  test('should reject empty concern id', () async {
    final result = await useCase('  ');

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repository.getByIdCallCount, 0);
  });

  test('should return NetworkFailure when repository fails', () async {
    repository.getByIdResult = const Left(NetworkFailure());

    final result = await useCase('con-1');

    expect(result.getLeft().toNullable(), isA<NetworkFailure>());
  });
}
