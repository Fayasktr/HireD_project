import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';

/// Data model for an image returned by the device picker.
class PickedDocumentImageModel extends PickedDocumentImage {
  const PickedDocumentImageModel({
    required super.path,
    required super.name,
    required super.sizeInBytes,
  });
}
