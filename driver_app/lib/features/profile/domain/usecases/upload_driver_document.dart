import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Compresses and uploads one document side via profile document APIs.
class UploadDriverDocument {
  const UploadDriverDocument(this._repository);

  final DriverProfileRepository _repository;

  Future<Either<Failure, Unit>> call({
    required DriverDocumentType documentType,
    required DriverDocumentSide side,
    required PickedDocumentImage image,
  }) {
    return _repository.uploadDocument(
      documentType: documentType,
      side: side,
      image: image,
    );
  }
}
