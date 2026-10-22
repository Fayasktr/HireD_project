import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Loads one document type (FRONT/BACK or SINGLE) for detail / update flows.
class GetDriverDocumentsByType {
  const GetDriverDocumentsByType(this._repository);

  final DriverProfileRepository _repository;

  Future<Either<Failure, List<DriverDocument>>> call(
    DriverDocumentType type,
  ) =>
      _repository.getDocumentsByType(type);
}
