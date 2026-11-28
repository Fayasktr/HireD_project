import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Saves residential address during onboarding and sets [isAddressSubmitted].
class SaveResidentialAddressUseCase {
  const SaveResidentialAddressUseCase(this._repository);

  final OnboardingProfileRepository _repository;

  Future<Either<Failure, Unit>> call(DriverResidentialAddress address) {
    final pin = address.permanent.pinCode.trim();
    if (!RegExp(r'^\d{6}$').hasMatch(pin)) {
      return Future.value(
        const Left(ValidationFailure('PIN code must be exactly 6 digits.')),
      );
    }
    if (!address.sameAsPermanent) {
      final currentPin = address.current.pinCode.trim();
      if (!RegExp(r'^\d{6}$').hasMatch(currentPin)) {
        return Future.value(
          const Left(ValidationFailure('PIN code must be exactly 6 digits.')),
        );
      }
    }
    return _repository.saveResidentialAddress(address);
  }
}
