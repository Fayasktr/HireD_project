import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Loads saved vehicle capabilities for Profile → Vehicle details.
class GetDriverVehicleCapabilities {
  const GetDriverVehicleCapabilities(this._repository);

  final DriverProfileRepository _repository;

  Future<Either<Failure, DriverVehicleCapabilities>> call() =>
      _repository.getVehicleCapabilities();
}
