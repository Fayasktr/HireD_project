import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/concern/domain/entities/concern_location.dart';
import 'package:driver_app/features/concern/domain/entities/concern_reason.dart';
import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/domain/entities/create_concern_result.dart';
import 'package:driver_app/features/concern/domain/repositories/concern_repository.dart';
import 'package:driver_app/features/concern/domain/services/concern_location_service.dart';
import 'package:driver_app/features/concern/domain/validators/concern_input_validator.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/domain/entities/trip_status.dart';
import 'package:fpdart/fpdart.dart';

/// Creates an emergency concern for an ongoing trip.
///
/// Location is fetched when possible; submission proceeds without it.
class CreateEmergencyConcernUseCase {
  CreateEmergencyConcernUseCase(
    this._repository, {
    this.validator = const ConcernInputValidator(),
    this.locationService,
  });

  final ConcernRepository _repository;
  final ConcernInputValidator validator;
  final ConcernLocationService? locationService;
  bool _inFlight = false;

  bool get isInFlight => _inFlight;

  Future<Either<Failure, CreateConcernResult>> call({
    required Trip trip,
    required EmergencyConcernReason reason,
    required String description,
    ConcernLocation? location,
  }) async {
    if (_inFlight) {
      return const Left(
        ValidationFailure('Emergency submit already in progress'),
      );
    }
    if (trip.id.trim().isEmpty) {
      return const Left(ValidationFailure('A trip id is required'));
    }
    if (trip.status != TripStatus.ongoing) {
      return const Left(
        ValidationFailure('Emergencies can only be reported while Ongoing'),
      );
    }

    final validation = validator.validate(
      type: ConcernType.emergency,
      reason: reason.apiValue,
      description: description,
    );
    final validationFailure = validation.getLeft().toNullable();
    if (validationFailure != null) {
      return Left(validationFailure);
    }

    _inFlight = true;
    try {
      ConcernLocation? resolved = location;
      if (resolved == null && locationService != null) {
        try {
          resolved = await locationService!.currentLocation();
        } catch (_) {
          resolved = null;
        }
      }

      return await _repository.createConcern(
        tripId: trip.id,
        type: ConcernType.emergency,
        reason: reason.apiValue,
        description: description.trim(),
        location: resolved,
      );
    } finally {
      _inFlight = false;
    }
  }
}
