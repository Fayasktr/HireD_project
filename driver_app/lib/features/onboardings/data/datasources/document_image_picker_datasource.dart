import 'package:driver_app/core/error/exceptions.dart';
import 'package:driver_app/features/onboardings/data/models/picked_document_image_model.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';

/// Device access for picking document images.
abstract class DocumentImagePickerDataSource {
  /// Returns the chosen image, or `null` when the user cancels.
  ///
  /// Throws [PermissionException] when camera / photo access is denied and
  /// [ImagePickException] for any other picker failure.
  Future<PickedDocumentImageModel?> pickImage(ImagePickSource source);
}

/// [DocumentImagePickerDataSource] backed by the `image_picker` plugin.
class DocumentImagePickerDataSourceImpl
    implements DocumentImagePickerDataSource {
  DocumentImagePickerDataSourceImpl({ImagePicker? picker})
      : _picker = picker ?? ImagePicker();

  /// Keeps documents legible while avoiding multi-megabyte photos.
  static const double _maxDimension = 2048;
  static const int _imageQuality = 85;

  static const _deniedCodes = {'camera_access_denied', 'photo_access_denied'};

  final ImagePicker _picker;

  @override
  Future<PickedDocumentImageModel?> pickImage(ImagePickSource source) async {
    try {
      final file = await _picker.pickImage(
        source: _toPlatformSource(source),
        maxWidth: _maxDimension,
        maxHeight: _maxDimension,
        imageQuality: _imageQuality,
      );
      if (file == null) return null;

      return PickedDocumentImageModel(
        path: file.path,
        name: file.name,
        sizeInBytes: await file.length(),
      );
    } on PlatformException catch (e) {
      if (_deniedCodes.contains(e.code)) {
        throw PermissionException(_permissionMessage(source));
      }
      throw ImagePickException(e.message ?? 'Could not select the image');
    } catch (_) {
      throw const ImagePickException();
    }
  }

  ImageSource _toPlatformSource(ImagePickSource source) {
    switch (source) {
      case ImagePickSource.camera:
        return ImageSource.camera;
      case ImagePickSource.gallery:
        return ImageSource.gallery;
    }
  }

  String _permissionMessage(ImagePickSource source) {
    switch (source) {
      case ImagePickSource.camera:
        return 'Camera access is needed to take a photo. Enable it in Settings.';
      case ImagePickSource.gallery:
        return 'Photo access is needed to choose an image. Enable it in Settings.';
    }
  }
}
