import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_image_repository.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/upload_profile_picture_usecase.dart';
import 'package:fpdart/fpdart.dart';

/// Picks a selfie, validates type, compresses to JPEG, then returns it for UI.
///
/// Compression runs before the controller stores the selection for preview.
class PickProfilePictureUseCase {
  const PickProfilePictureUseCase(
    this._images,
    this._profile,
  );

  final DocumentImageRepository _images;
  final OnboardingProfileRepository _profile;

  Future<Either<Failure, PickedDocumentImage?>> call(
    ImagePickSource source,
  ) async {
    final picked = await _images.pickImage(source);

    Failure? pickFailure;
    PickedDocumentImage? rawImage;
    picked.fold(
      (failure) => pickFailure = failure,
      (value) => rawImage = value,
    );
    if (pickFailure != null) return Left(pickFailure!);
    final image = rawImage;
    if (image == null) return const Right(null);

    final typeFailure = _validateRaw(image);
    if (typeFailure != null) return Left(typeFailure);

    final compressed = await _profile.compressProfilePicture(image);
    return compressed.fold(Left.new, (ready) {
      if (ready.sizeInBytes > UploadProfilePictureUseCase.maxSizeInBytes) {
        return Left(
          ValidationFailure(
            'Image is too large. Max '
            '${UploadProfilePictureUseCase.maxSizeInMegabytes} MB',
          ),
        );
      }
      return Right(ready);
    });
  }

  ValidationFailure? _validateRaw(PickedDocumentImage image) {
    if (!UploadProfilePictureUseCase.allowedExtensions
        .contains(image.extension)) {
      return const ValidationFailure(
        'Only JPG, PNG, or WebP images are supported',
      );
    }
    return null;
  }
}
