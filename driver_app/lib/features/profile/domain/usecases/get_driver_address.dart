import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Loads residential address for Profile → Address (`GET /driver/me/address`).
class GetDriverAddress {
  const GetDriverAddress(this._repository);

  final DriverProfileRepository _repository;

  Future<Either<Failure, DriverResidentialAddress>> call() =>
      _repository.getAddress();
}
