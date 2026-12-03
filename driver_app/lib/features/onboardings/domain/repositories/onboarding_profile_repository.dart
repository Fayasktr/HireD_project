import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:fpdart/fpdart.dart';

/// Saves early onboarding profile steps (photo, vehicle capabilities, location, then bank).
abstract class OnboardingProfileRepository {
  /// Compresses [image] to JPEG before it is stored for preview / upload.
  Future<Either<Failure, PickedDocumentImage>> compressProfilePicture(
    PickedDocumentImage image,
  );

  /// Uploads the driver selfie and marks [didProfileUpdated] locally on success.
  Future<Either<Failure, Unit>> uploadProfilePicture(PickedDocumentImage image);

  Future<bool> isProfilePictureUploaded();

  Future<void> setProfilePictureUploaded({required bool value});

  /// Best-effort name for avatar initials (status API / local cache).
  Future<String?> readDriverName();

  /// `PUT /driver-onboarding/profile/address` — sets local [isAddressSubmitted].
  Future<Either<Failure, Unit>> saveResidentialAddress(
    DriverResidentialAddress address,
  );

  /// `GET /driver-onboarding/profile/address` — resume / profile view.
  Future<Either<Failure, DriverResidentialAddress>> getResidentialAddress();

  Future<Either<Failure, Unit>> saveVehicleDetails(
    DriverVehicleCapabilities capabilities,
  );

  Future<Either<Failure, Unit>> saveOperatingLocation(OperatingLocation location);

  /// Uploads the passbook photo and saves account fields for payout settlement.
  Future<Either<Failure, Unit>> saveBankDetails(DriverBankDetails details);

  Future<bool> isBankDetailsSaved();

  Future<void> setBankDetailsSaved({required bool value});

  /// Loads bank details for the signed-in profile screen (`GET /driver/me/bank`).
  Future<Either<Failure, DriverBankAccount>> getBankDetails();
}
