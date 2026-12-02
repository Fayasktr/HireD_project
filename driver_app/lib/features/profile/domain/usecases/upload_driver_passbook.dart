import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Uploads a passbook photo for Profile → Bank details.
class UploadDriverPassbook {
  const UploadDriverPassbook(this._repository);

  final DriverProfileRepository _repository;

  Future<Either<Failure, Unit>> call(PickedDocumentImage image) {
    return _repository.uploadPassbook(image);
  }
}
