import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Persists preferred driving district / pincode / locality before documents.
class SaveOperatingLocationUseCase {
  const SaveOperatingLocationUseCase(this._repository);

  final OnboardingProfileRepository _repository;

  Future<Either<Failure, Unit>> call(OperatingLocation location) {
    final district = location.district.trim();
    final pincode = location.pincode.trim();
    final locality = location.locality?.trim();

    if (district.isEmpty) {
      return Future.value(
        const Left(ValidationFailure('District is required')),
      );
    }
    if (!RegExp(r'^\d{6}$').hasMatch(pincode)) {
      return Future.value(
        const Left(ValidationFailure('Pincode must be exactly 6 digits')),
      );
    }

    return _repository.saveOperatingLocation(
      OperatingLocation(
        district: district,
        pincode: pincode,
        locality: (locality == null || locality.isEmpty) ? null : locality,
      ),
    );
  }
}
