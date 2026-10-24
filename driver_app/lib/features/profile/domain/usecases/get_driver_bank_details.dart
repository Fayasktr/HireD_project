import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/profile/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Loads payout bank details for Profile → Bank details (`GET /driver/me/bank`).
class GetDriverBankDetails {
  const GetDriverBankDetails(this._repository);

  final DriverProfileRepository _repository;

  Future<Either<Failure, DriverBankDetails>> call() =>
      _repository.getBankDetails();
}
