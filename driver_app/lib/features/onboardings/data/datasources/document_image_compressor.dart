import 'dart:io';

import 'package:driver_app/core/error/exceptions.dart';
import 'package:flutter_image_compress/flutter_image_compress.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

/// Compresses a document image to a new temp file on disk.
abstract class DocumentImageCompressor {
  /// Returns the compressed file path (always a new file, never [sourcePath]).
  Future<File> compress(String sourcePath);
}

/// [DocumentImageCompressor] backed by `flutter_image_compress`.
class DocumentImageCompressorImpl implements DocumentImageCompressor {
  static const int _quality = 85;
  static const int _minWidth = 1600;
  static const int _minHeight = 1600;

  @override
  Future<File> compress(String sourcePath) async {
    final source = File(sourcePath);
    if (!await source.exists()) {
      throw const ImagePickException('Selected image file is missing');
    }

    final dir = await getTemporaryDirectory();
    // Always emit JPEG so the on-disk bytes match `image/jpeg` in the API.
    final targetPath = p.join(
      dir.path,
      'onboarding_${DateTime.now().millisecondsSinceEpoch}.jpg',
    );

    final result = await FlutterImageCompress.compressAndGetFile(
      source.absolute.path,
      targetPath,
      quality: _quality,
      minWidth: _minWidth,
      minHeight: _minHeight,
      format: CompressFormat.jpeg,
    );

    if (result == null) {
      throw const ImagePickException('Could not compress the image');
    }

    return File(result.path);
  }
}
