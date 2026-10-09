import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:fpdart/fpdart.dart';

/// Contract for selecting document images on the device.
abstract class DocumentImageRepository {
  /// Opens [source] and returns the chosen image, or `null` when the user
  /// cancels the picker.
  Future<Either<Failure, PickedDocumentImage?>> pickImage(
    ImagePickSource source,
  );
}
