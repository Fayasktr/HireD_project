import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Loads saved residential address during onboarding (`GET .../profile/address`).
class GetResidentialAddressUseCase {
  GetResidentialAddressUseCase(this._repository);

  final OnboardingProfileRepository _repository;

  Future<Either<Failure, DriverResidentialAddress>> call() {
    return _repository.getResidentialAddress();
  }
}
