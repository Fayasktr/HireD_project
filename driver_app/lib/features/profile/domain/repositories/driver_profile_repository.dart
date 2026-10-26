import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/profile/domain/entities/bank_account_update.dart';
import 'package:driver_app/features/profile/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_personal_info.dart';
import 'package:driver_app/features/profile/domain/entities/driver_vehicle_profile.dart';
import 'package:fpdart/fpdart.dart';

/// Profile APIs for the signed-in driver.
abstract class DriverProfileRepository {
  /// Personal Info menu — `GET /driver/me/personal-info`.
  Future<Either<Failure, DriverPersonalInfo>> getPersonalInfo();

  /// Vehicle Details menu — `GET /driver/me/vehicle`.
  Future<Either<Failure, DriverVehicleProfile>> getVehicleProfile();

  /// Bank details menu — `GET /driver/me/bank` (masked account + passbook URL).
  Future<Either<Failure, DriverBankDetails>> getBankDetails();

  /// Edit payout account fields — `PUT /driver/me/bank`.
  Future<Either<Failure, DriverBankDetails>> updateBankDetails(
    BankAccountUpdate update,
  );

  /// Documents menu — `GET /driver/me/documents` (always six checklist slots).
  Future<Either<Failure, List<DriverDocument>>> getDocuments();

  /// Single document type — `GET /driver/me/documents/{type}`.
  Future<Either<Failure, List<DriverDocument>>> getDocumentsByType(
    DriverDocumentType type,
  );

  /// Compresses then uploads via `/driver/me/profile-picture/*`.
  ///
  /// Returns the public `profileImageUrl` from complete.
  Future<Either<Failure, String>> uploadProfilePicture(
    PickedDocumentImage image,
  );
}
