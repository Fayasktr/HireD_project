import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/profile/domain/entities/bank_account_update.dart';
import 'package:driver_app/features/profile/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';
import 'package:driver_app/features/profile/domain/entities/driver_personal_info.dart';
import 'package:driver_app/features/profile/domain/entities/driver_vehicle_profile.dart';
import 'package:fpdart/fpdart.dart';

/// Profile APIs for the signed-in driver.
abstract class DriverProfileRepository {
  /// Personal Info menu — `GET /driver/me/personal-info`.
  Future<Either<Failure, DriverPersonalInfo>> getPersonalInfo();

  /// Address menu — `GET /driver/me/address` (ACTIVE only).
  Future<Either<Failure, DriverResidentialAddress>> getAddress();

  /// Address edit — `PUT /driver/me/address` (ACTIVE only).
  Future<Either<Failure, DriverResidentialAddress>> updateAddress(
    DriverResidentialAddress address,
  );

  /// Vehicle Details menu — `GET /driver/me/vehicle`.
  Future<Either<Failure, DriverVehicleProfile>> getVehicleProfile();

  /// `GET /driver/me/vehicle-capabilities` — ACTIVE drivers only.
  Future<Either<Failure, DriverVehicleCapabilities>> getVehicleCapabilities();

  /// `PATCH /driver/me/vehicle-capabilities` — ACTIVE drivers only.
  Future<Either<Failure, Unit>> updateVehicleCapabilities(
    DriverVehicleCapabilities capabilities,
  );

  /// `PUT /driver/me/location` — ACTIVE drivers only.
  Future<Either<Failure, Unit>> updateLocation({
    required String zone,
    String? regionId,
    List<String> regionIds = const [],
  });

  /// Bank details menu — `GET /driver/me/bank` (masked account + passbook URL).
  Future<Either<Failure, DriverBankDetails>> getBankDetails();

  /// Edit payout account fields — `PUT /driver/me/bank`.
  Future<Either<Failure, DriverBankDetails>> updateBankDetails(
    BankAccountUpdate update,
  );

  /// Uploads a passbook photo via `/driver/me/bank/passbook/*` + S3.
  Future<Either<Failure, Unit>> uploadPassbook(PickedDocumentImage image);

  /// Documents menu — `GET /driver/me/documents` (always six checklist slots).
  Future<Either<Failure, List<DriverDocument>>> getDocuments();

  /// Single document type — `GET /driver/me/documents/{type}`.
  Future<Either<Failure, List<DriverDocument>>> getDocumentsByType(
    DriverDocumentType type,
  );

  /// Re-upload one document side via `/driver/me/documents/{type}/*`.
  ///
  /// Completes as `PENDING_REVIEW` on the server.
  Future<Either<Failure, Unit>> uploadDocument({
    required DriverDocumentType documentType,
    required DriverDocumentSide side,
    required PickedDocumentImage image,
  });

  /// Compresses then uploads via `/driver/me/profile-picture/*`.
  ///
  /// Returns the public `profileImageUrl` from complete.
  Future<Either<Failure, String>> uploadProfilePicture(
    PickedDocumentImage image,
  );

  /// `POST /driver/me/email/send-otp`
  Future<Either<Failure, Unit>> sendEmailUpdateOtp(String email);

  /// `POST /driver/me/email/verify-otp`
  Future<Either<Failure, Unit>> verifyEmailUpdateOtp({
    required String email,
    required String otp,
  });

  /// `POST /driver/me/phone/send-otp`
  Future<Either<Failure, Unit>> sendPhoneUpdateOtp(String phone);

  /// `POST /driver/me/phone/verify-otp`
  Future<Either<Failure, Unit>> verifyPhoneUpdateOtp({
    required String phone,
    required String otp,
  });

  /// `POST /driver/me/password` — verifies current password then sets new one.
  Future<Either<Failure, Unit>> changePassword({
    required String currentPassword,
    required String newPassword,
  });
}
