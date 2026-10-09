import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_slot.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:flutter/foundation.dart';

/// Holds the images and consent chosen across the document onboarding flow.
class DocumentOnboardingController extends ChangeNotifier {
  DocumentOnboardingController({required this._pickDocumentImage});

  final PickDocumentImageUseCase _pickDocumentImage;

  final Map<DocumentSlot, PickedDocumentImage> _images = {};
  DocumentSlot? _pickingSlot;
  bool _consentAccepted = false;
  bool _disposed = false;

  @override
  void notifyListeners() {
    // A pick may finish after the flow was left; ignore it then.
    if (!_disposed) super.notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  bool get consentAccepted => _consentAccepted;

  /// Whether every document in the flow has all of its sides uploaded.
  bool get allDocumentsComplete => DocumentType.values.every(isComplete);

  PickedDocumentImage? imageFor(DocumentSlot slot) => _images[slot];

  bool isPicking(DocumentSlot slot) => _pickingSlot == slot;

  /// Whether every required side of [type] has an image.
  bool isComplete(DocumentType type) =>
      type.sides.every((side) => _images.containsKey(DocumentSlot(type, side)));

  /// Picks an image for [slot] from [source].
  ///
  /// Returns the [Failure] to surface, or `null` on success or when the user
  /// cancels the picker.
  Future<Failure?> pickImage(DocumentSlot slot, ImagePickSource source) async {
    if (_pickingSlot != null) return null;

    _pickingSlot = slot;
    notifyListeners();

    final outcome = await _pickDocumentImage(source);

    _pickingSlot = null;
    final failure = outcome.fold<Failure?>(
      (error) => error,
      (image) {
        if (image != null) _images[slot] = image;
        return null;
      },
    );
    notifyListeners();
    return failure;
  }

  void removeImage(DocumentSlot slot) {
    if (_images.remove(slot) != null) notifyListeners();
  }

  void setConsentAccepted(bool value) {
    if (_consentAccepted == value) return;
    _consentAccepted = value;
    notifyListeners();
  }
}
