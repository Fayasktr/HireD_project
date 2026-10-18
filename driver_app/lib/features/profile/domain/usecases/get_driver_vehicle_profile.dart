import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/profile/domain/entities/driver_vehicle_profile.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Loads vehicle + preferred location for the Profile → Vehicle Details option.
class GetDriverVehicleProfile {
  const GetDriverVehicleProfile(this._repository);

  final DriverProfileRepository _repository;

  Future<Either<Failure, DriverVehicleProfile>> call() =>
      _repository.getVehicleProfile();
}
