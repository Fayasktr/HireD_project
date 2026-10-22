import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_image_rules.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Validates and uploads the onboarding profile selfie, then sets the local flag.
class UploadProfilePictureUseCase {
  const UploadProfilePictureUseCase(this._repository);

  final OnboardingProfileRepository _repository;

  Future<Either<Failure, Unit>> call(PickedDocumentImage image) {
    final failure = _validate(image);
    if (failure != null) {
      return Future.value(Left(failure));
    }
    return _repository.uploadProfilePicture(image);
  }

  ValidationFailure? _validate(PickedDocumentImage image) {
    if (!DocumentImageRules.allowedExtensions.contains(image.extension)) {
      return const ValidationFailure('Only JPG or PNG images are supported');
    }
    if (image.sizeInBytes > DocumentImageRules.maxSizeInBytes) {
      return const ValidationFailure(
        'Image is too large. Max ${DocumentImageRules.maxSizeInMegabytes} MB',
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
