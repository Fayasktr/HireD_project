import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_side_upload.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_slot.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_upload_phase.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_onboarding_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/submit_onboarding_documents_usecase.dart';
import 'package:flutter/foundation.dart';

/// Holds picked images, consent, and Accept & Submit upload progress.
class DocumentOnboardingController extends ChangeNotifier {
  DocumentOnboardingController({
    required this._pickDocumentImage,
    required this._submitOnboardingDocuments,
    required this._onboardingRepository,
  });

  final PickDocumentImageUseCase _pickDocumentImage;
  final SubmitOnboardingDocumentsUseCase _submitOnboardingDocuments;
  final DocumentOnboardingRepository _onboardingRepository;

  final Map<DocumentSlot, PickedDocumentImage> _images = {};
  final Map<DocumentType, DocumentUploadPhase> _phases = {
    for (final type in DocumentType.values) type: DocumentUploadPhase.idle,
  };

  DocumentSlot? _pickingSlot;
  bool _consentAccepted = false;
  bool _isSubmitting = false;
  bool _disposed = false;

  @override
  void notifyListeners() {
    if (!_disposed) super.notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  bool get consentAccepted => _consentAccepted;

  bool get isSubmitting => _isSubmitting;

  /// Whether every document has a local image for each required side.
  bool get allDocumentsComplete => DocumentType.values.every(isComplete);

  /// Accept is enabled when images + consent are ready and nothing is uploading.
  bool get canSubmit =>
      consentAccepted && allDocumentsComplete && !_isSubmitting;

  DocumentUploadPhase phaseFor(DocumentType type) =>
      _phases[type] ?? DocumentUploadPhase.idle;

  PickedDocumentImage? imageFor(DocumentSlot slot) => _images[slot];

  bool isPicking(DocumentSlot slot) => _pickingSlot == slot;

  /// Whether every required side of [type] has a locally selected image.
  bool hasAllSidesSelected(DocumentType type) => type.sides.every(
        (side) => _images.containsKey(DocumentSlot(type, side)),
      );

  /// Whether [type] is ready to continue: already uploaded, or all sides picked.
  bool isComplete(DocumentType type) =>
      _phases[type] == DocumentUploadPhase.uploaded ||
      hasAllSidesSelected(type);

  /// Next document that still needs images / upload, or `null` if all done.
  DocumentType? nextIncompleteAfter(DocumentType type) {
    var cursor = type.next;
    while (cursor != null) {
      if (!isComplete(cursor)) return cursor;
      cursor = cursor.next;
    }
    return null;
  }

  /// Restores per-document upload flags after an app restart.
  Future<void> hydrateUploadFlags() async {
    for (final type in DocumentType.values) {
      final uploaded = await _onboardingRepository.isDocumentUploaded(type);
      _phases[type] =
          uploaded ? DocumentUploadPhase.uploaded : DocumentUploadPhase.idle;
    }
    notifyListeners();
  }

  /// Picks an image for [slot] from [source].
  Future<Failure?> pickImage(DocumentSlot slot, ImagePickSource source) async {
    if (_pickingSlot != null || _isSubmitting) return null;

    _pickingSlot = slot;
    notifyListeners();

    final outcome = await _pickDocumentImage(source);

    _pickingSlot = null;
    final failure = outcome.fold<Failure?>(
      (error) => error,
      (image) {
        if (image != null) {
          _images[slot] = image;
          if (_phases[slot.type] == DocumentUploadPhase.failed) {
            _phases[slot.type] = DocumentUploadPhase.idle;
          }
        }
        return null;
      },
    );
    notifyListeners();
    return failure;
  }

  void removeImage(DocumentSlot slot) {
    if (_isSubmitting) return;
    if (_images.remove(slot) != null) notifyListeners();
  }

  void setConsentAccepted(bool value) {
    if (_isSubmitting || _consentAccepted == value) return;
    _consentAccepted = value;
    notifyListeners();
  }

  /// Uploads every required side of a single [type] (used by update-document).
  Future<Failure?> uploadSingleDocument({
    required DocumentType type,
    required List<DocumentSide> sides,
  }) async {
    if (_isSubmitting) return null;
    for (final side in sides) {
      if (!_images.containsKey(DocumentSlot(type, side))) {
        return const ValidationFailure('Please select an image first');
      }
    }

    _isSubmitting = true;
    _phases[type] = DocumentUploadPhase.uploading;
    notifyListeners();

    final outcome = await _onboardingRepository.uploadDocument(
      type: type,
      sides: [
        for (final side in sides)
          DocumentSideUpload(
            side: type.sides.length > 1 ? side : null,
            filePath: _images[DocumentSlot(type, side)]!.path,
            originalFileName: _images[DocumentSlot(type, side)]!.name,
          ),
      ],
    );

    final failure = outcome.fold<Failure?>((error) => error, (_) => null);
    _phases[type] = failure == null
        ? DocumentUploadPhase.uploaded
        : DocumentUploadPhase.failed;
    _isSubmitting = false;
    notifyListeners();
    return failure;
  }

  /// Compresses and uploads outstanding documents, then submits for review.
  Future<Failure?> submitDocuments() async {
    if (!canSubmit) return null;

    _isSubmitting = true;
    notifyListeners();

    final documents = <DocumentType, List<DocumentSideUpload>>{};
    for (final type in DocumentType.values) {
      if (_phases[type] == DocumentUploadPhase.uploaded) continue;
      documents[type] = [
        for (final side in type.sides)
          DocumentSideUpload(
            side: type.sides.length > 1 ? side : null,
            filePath: _images[DocumentSlot(type, side)]!.path,
            originalFileName: _images[DocumentSlot(type, side)]!.name,
          ),
      ];
    }

    final outcome = await _submitOnboardingDocuments(
      documents: documents,
      onDocumentStarted: (type) {
        _phases[type] = DocumentUploadPhase.uploading;
        notifyListeners();
      },
      onDocumentSucceeded: (type) {
        _phases[type] = DocumentUploadPhase.uploaded;
        notifyListeners();
      },
    );

    final failure = outcome.fold<Failure?>((error) => error, (_) => null);
    if (failure != null) {
      for (final type in DocumentType.values) {
        if (_phases[type] == DocumentUploadPhase.uploading) {
          _phases[type] = DocumentUploadPhase.failed;
        }
      }
    }

    _isSubmitting = false;
    notifyListeners();
    return failure;
  }
}
