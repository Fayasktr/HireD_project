import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/domain/entities/concern_reason.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/entities/create_concern_result.dart';
import 'package:driver_app/features/concern/domain/repositories/concern_repository.dart';
import 'package:driver_app/features/concern/domain/validators/concern_input_validator.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:fpdart/fpdart.dart';

/// Creates a pre-trip concern for an assigned trip.
class CreateConcernUseCase {
  CreateConcernUseCase(
    this._repository, {
    this.validator = const ConcernInputValidator(),
  });

  final ConcernRepository _repository;
  final ConcernInputValidator validator;
  bool _inFlight = false;

  bool get isInFlight => _inFlight;

  Future<Either<Failure, CreateConcernResult>> call({
    required Trip trip,
    required PreTripConcernReason reason,
    required String description,
  }) async {
    if (_inFlight) {
      return const Left(
        ValidationFailure('Concern submit already in progress'),
      );
    }
    if (trip.id.trim().isEmpty) {
      return const Left(ValidationFailure('A trip id is required'));
    }
    if (trip.status != TripStatus.assigned) {
      return const Left(
        ValidationFailure('Concerns can only be raised while Assigned'),
      );
    }

    final validation = validator.validate(
      type: ConcernType.preTrip,
      reason: reason.apiValue,
      description: description,
    );
    final validationFailure = validation.getLeft().toNullable();
    if (validationFailure != null) {
      return Left(validationFailure);
    }

    _inFlight = true;
    try {
      return await _repository.createConcern(
        tripId: trip.id,
        type: ConcernType.preTrip,
        reason: reason.apiValue,
        description: description.trim(),
      );
    } finally {
      _inFlight = false;
    }
  }
}
