import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_image_rules.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_image_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Picks a document image and checks it against [DocumentImageRules].
///
/// Resolves to `Right(null)` when the user cancels the picker.
class PickDocumentImageUseCase {
  const PickDocumentImageUseCase(this._repository);

  final DocumentImageRepository _repository;

  Future<Either<Failure, PickedDocumentImage?>> call(
    ImagePickSource source,
  ) async {
    final result = await _repository.pickImage(source);

    return result.flatMap<PickedDocumentImage?>((image) {
      if (image == null) return const Right(null);

      final failure = _validate(image);
      return failure == null ? Right(image) : Left(failure);
    });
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
    return null;
  }
}
