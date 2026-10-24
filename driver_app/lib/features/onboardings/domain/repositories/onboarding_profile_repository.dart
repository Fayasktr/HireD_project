import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_details.dart';
import 'package:fpdart/fpdart.dart';

/// Saves early onboarding profile steps (vehicle, location, then bank).
abstract class OnboardingProfileRepository {
  Future<Either<Failure, Unit>> saveVehicleDetails(VehicleDetails details);

  Future<Either<Failure, Unit>> saveOperatingLocation(OperatingLocation location);

  /// Uploads the passbook photo and saves account fields for payout settlement.
  Future<Either<Failure, Unit>> saveBankDetails(DriverBankDetails details);

  Future<bool> isBankDetailsSaved();

  Future<void> setBankDetailsSaved({required bool value});

  /// Loads bank details for the signed-in profile screen (`GET /driver/me/bank`).
  Future<Either<Failure, DriverBankAccount>> getBankDetails();
}
