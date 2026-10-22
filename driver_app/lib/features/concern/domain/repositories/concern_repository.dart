import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/domain/entities/concern.dart';
import 'package:driver_app/features/concern/domain/entities/concern_location.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/entities/create_concern_result.dart';
import 'package:fpdart/fpdart.dart';

/// Contract for creating and listing trip concerns.
abstract class ConcernRepository {
  Future<Either<Failure, CreateConcernResult>> createConcern({
    required String tripId,
    required ConcernType type,
    required String reason,
    required String description,
    ConcernLocation? location,
  });

  Future<Either<Failure, List<Concern>>> getConcernHistory({
    String? tripId,
    ConcernType? type,
  });

  Future<Either<Failure, Concern>> getConcernById(String concernId);
}
