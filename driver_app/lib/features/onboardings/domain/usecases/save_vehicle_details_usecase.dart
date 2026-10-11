import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_details.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Persists vehicle type / number / model before the location step.
class SaveVehicleDetailsUseCase {
  const SaveVehicleDetailsUseCase(this._repository);

  final OnboardingProfileRepository _repository;

  Future<Either<Failure, Unit>> call(VehicleDetails details) {
    final number = details.vehicleNumber.trim();
    if (number.isEmpty) {
      return Future.value(
        const Left(ValidationFailure('Vehicle number is required')),
      );
    }

    final model = details.vehicleModel?.trim();
    return _repository.saveVehicleDetails(
      VehicleDetails(
        vehicleType: details.vehicleType,
        vehicleNumber: number,
        vehicleModel: (model == null || model.isEmpty) ? null : model,
      ),
    );
  }
}
