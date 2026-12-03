import 'dart:io';

import 'package:driver_app/features/trips/domain/entities/evidence_capture_source.dart';
import 'package:material_ui/material_ui.dart';
import 'package:image_picker/image_picker.dart';

/// Camera-only evidence capture (gallery is never offered).
Future<File?> captureTripEvidencePhoto(
  BuildContext context, {
  ImagePicker? picker,
  CameraDevice preferredCamera = CameraDevice.rear,
}) async {
  // Domain rule mirrored here for UI callers.
  assert(EvidenceCaptureSource.isAllowed(EvidenceCaptureSource.camera));

  final file = await (picker ?? ImagePicker()).pickImage(
    source: ImageSource.camera,
    imageQuality: 85,
    preferredCameraDevice: preferredCamera,
  );
  if (file == null || !context.mounted) return null;
  return File(file.path);
}
