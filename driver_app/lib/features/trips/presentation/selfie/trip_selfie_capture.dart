import 'dart:io';

import 'package:driver_app/features/trips/presentation/pages/selfie/selfie_preview_screen.dart';
import 'package:driver_app/features/trips/presentation/widgets/selfie/trip_selfie_consent_dialog.dart';
import 'package:material_ui/material_ui.dart';
import 'package:image_picker/image_picker.dart';

export 'package:driver_app/features/trips/presentation/widgets/selfie/trip_selfie_consent_dialog.dart'
    show TripSelfiePurpose;

/// Consent → camera → preview. Returns the confirmed local file, or `null`.
Future<File?> captureTripSelfie(
  BuildContext context, {
  required TripSelfiePurpose purpose,
  ImagePicker? picker,
}) async {
  final proceed = await TripSelfieConsentDialog.show(
    context,
    purpose: purpose,
  );
  if (proceed != true || !context.mounted) return null;

  final file = await (picker ?? ImagePicker()).pickImage(
    source: ImageSource.camera,
    imageQuality: 85,
    preferredCameraDevice: CameraDevice.front,
  );
  if (file == null || !context.mounted) return null;

  final confirmed = await SelfiePreviewScreen.show(
    context,
    imageFile: File(file.path),
  );
  if (confirmed != true || !context.mounted) return null;

  return File(file.path);
}
