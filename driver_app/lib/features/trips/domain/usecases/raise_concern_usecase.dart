import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/trips/domain/entities/concern_reason.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:driver_app/features/trips/domain/repositories/trip_repository.dart';
import 'package:driver_app/features/trips/domain/validators/concern_input_validator.dart';
import 'package:fpdart/fpdart.dart';

/// Raises a pre-trip concern while the trip is Assigned.
class RaiseConcernUseCase {
  RaiseConcernUseCase(
    this._repository, {
    this.validator = const ConcernInputValidator(),
  });

  final TripRepository _repository;
  final ConcernInputValidator validator;
  bool _inFlight = false;

  bool get isInFlight => _inFlight;

  Future<Either<Failure, Unit>> call({
    required Trip trip,
    required ConcernReason reason,
    String? description,
  }) async {
    if (_inFlight) {
      return const Left(
        ValidationFailure('Concern submit already in progress'),
      );
    }
    if (trip.status != TripStatus.assigned) {
      return const Left(
        ValidationFailure('Concerns can only be raised while Assigned'),
      );
    }

    final validation = validator.validate(
      reason: reason,
      description: description,
    );
    if (validation.isLeft()) return validation;

    _inFlight = true;
    try {
      return await _repository.raiseConcern(
        tripId: trip.id,
        reason: reason,
        description: description,
      );
    } finally {
      _inFlight = false;
    }
  }
}
