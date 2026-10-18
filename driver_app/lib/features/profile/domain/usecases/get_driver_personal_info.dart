import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/profile/domain/entities/driver_personal_info.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Loads personal information for the Profile → Personal Info option.
class GetDriverPersonalInfo {
  const GetDriverPersonalInfo(this._repository);

  final DriverProfileRepository _repository;

  Future<Either<Failure, DriverPersonalInfo>> call() =>
      _repository.getPersonalInfo();
}
