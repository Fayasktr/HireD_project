import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Persists multi-select vehicle / fuel / gear capabilities before location.
class SaveVehicleDetailsUseCase {
  const SaveVehicleDetailsUseCase(this._repository);

  final OnboardingProfileRepository _repository;

  Future<Either<Failure, Unit>> call(DriverVehicleCapabilities capabilities) {
    if (!capabilities.isComplete) {
      return Future.value(
        const Left(
          ValidationFailure(
            'Please select at least one option in every section before continuing.',
          ),
        ),
      );
    }

    return _repository.saveVehicleDetails(capabilities);
  }
}
