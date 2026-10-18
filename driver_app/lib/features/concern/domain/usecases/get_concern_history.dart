import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/domain/entities/concern.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/repositories/concern_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Loads the authenticated driver's concern history.
class GetConcernHistoryUseCase {
  GetConcernHistoryUseCase(this._repository);

  final ConcernRepository _repository;

  Future<Either<Failure, List<Concern>>> call({
    String? tripId,
    ConcernType? type,
  }) {
    return _repository.getConcernHistory(tripId: tripId, type: type);
  }
}
