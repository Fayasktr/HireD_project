import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_personal_info.dart';
import 'package:driver_app/features/profile/domain/entities/driver_vehicle_profile.dart';
import 'package:fpdart/fpdart.dart';

/// Read-only profile APIs for the signed-in driver.
abstract class DriverProfileRepository {
  /// Personal Info menu — `GET /driver/me/personal-info`.
  Future<Either<Failure, DriverPersonalInfo>> getPersonalInfo();

  /// Vehicle Details menu — `GET /driver/me/vehicle`.
  Future<Either<Failure, DriverVehicleProfile>> getVehicleProfile();

  /// Documents menu — `GET /driver/me/documents` (always six checklist slots).
  Future<Either<Failure, List<DriverDocument>>> getDocuments();

  /// Single document type — `GET /driver/me/documents/{type}`.
  Future<Either<Failure, List<DriverDocument>>> getDocumentsByType(
    DriverDocumentType type,
  );
}
