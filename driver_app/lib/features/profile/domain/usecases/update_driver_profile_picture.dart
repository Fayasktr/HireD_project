import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/profile/domain/repositories/driver_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Validates and uploads a profile selfie for the signed-in driver.
class UpdateDriverProfilePicture {
  const UpdateDriverProfilePicture(this._repository);

  final DriverProfileRepository _repository;

  static const int maxSizeInBytes = 5 * 1024 * 1024;
  static const Set<String> allowedExtensions = {'jpg', 'jpeg', 'png', 'webp'};

  Future<Either<Failure, String>> call(PickedDocumentImage image) {
    final failure = _validate(image);
    if (failure != null) return Future.value(Left(failure));
    return _repository.uploadProfilePicture(image);
  }

  ValidationFailure? _validate(PickedDocumentImage image) {
    if (!allowedExtensions.contains(image.extension)) {
      return const ValidationFailure(
        'Only JPG, PNG, or WebP images are supported',
      );
    }
    if (image.sizeInBytes > maxSizeInBytes) {
      return const ValidationFailure('Image is too large. Max 5 MB');
    }
    if (image.path.trim().isEmpty) {
      return const ValidationFailure('Please choose a profile photo.');
    }
    return null;
  }
}
