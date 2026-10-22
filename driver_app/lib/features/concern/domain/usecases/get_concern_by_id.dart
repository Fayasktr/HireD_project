import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/domain/entities/concern.dart';
import 'package:driver_app/features/concern/domain/repositories/concern_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Loads one concern with full review details for the authenticated driver.
class GetConcernByIdUseCase {
  GetConcernByIdUseCase(this._repository);

  final ConcernRepository _repository;

  Future<Either<Failure, Concern>> call(String concernId) async {
    final id = concernId.trim();
    if (id.isEmpty) {
      return const Left(ValidationFailure('Concern id is required'));
    }
    return _repository.getConcernById(id);
  }
}
