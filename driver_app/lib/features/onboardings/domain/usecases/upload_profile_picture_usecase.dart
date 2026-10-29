import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Validates and uploads the onboarding profile selfie, then sets the local flag.
///
/// Server contract: JPEG / PNG / WebP, max 5 MB after S3 metadata check.
class UploadProfilePictureUseCase {
  const UploadProfilePictureUseCase(this._repository);

  final OnboardingProfileRepository _repository;

  static const int maxSizeInBytes = 5 * 1024 * 1024;
  static const int maxSizeInMegabytes = 5;
  static const Set<String> allowedExtensions = {'jpg', 'jpeg', 'png', 'webp'};

  Future<Either<Failure, Unit>> call(PickedDocumentImage image) {
    final failure = _validate(image);
    if (failure != null) {
      return Future.value(Left(failure));
    }
    return _repository.uploadProfilePicture(image);
  }

  ValidationFailure? _validate(PickedDocumentImage image) {
    if (!allowedExtensions.contains(image.extension)) {
      return const ValidationFailure(
        'Only JPG, PNG, or WebP images are supported',
      );
    }
    if (image.sizeInBytes > maxSizeInBytes) {
      return const ValidationFailure(
        'Image is too large. Max $maxSizeInMegabytes MB',
      );
    }
    if (image.path.trim().isEmpty) {
      return const ValidationFailure(
        'Please upload a clear selfie before continuing.',
      );
    }
    return null;
  }
}
