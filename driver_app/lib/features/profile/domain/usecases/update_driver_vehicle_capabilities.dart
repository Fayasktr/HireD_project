import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Partially updates vehicle capabilities via `PATCH /driver/me/vehicle-capabilities`.
///
/// Sends the full resolved capability sets from the form (all three arrays).
class UpdateDriverVehicleCapabilities {
  const UpdateDriverVehicleCapabilities(this._repository);

  final DriverProfileRepository _repository;

  Future<Either<Failure, Unit>> call(DriverVehicleCapabilities capabilities) {
    if (!capabilities.isComplete) {
      return Future.value(
        const Left(
          ValidationFailure(
            'Please select at least one option in every required section.',
          ),
        ),
      );
    }
    return _repository.updateVehicleCapabilities(capabilities);
  }
}
