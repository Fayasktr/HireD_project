import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Loads the driver's saved bank / passbook details for the profile screen.
class GetBankDetailsUseCase {
  const GetBankDetailsUseCase(this._repository);

  final OnboardingProfileRepository _repository;

  Future<Either<Failure, DriverBankAccount>> call() =>
      _repository.getBankDetails();
}
