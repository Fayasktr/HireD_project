import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_side_upload.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_onboarding_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Uploads each outstanding document, then submits the onboarding checklist.
///
/// [onDocumentStarted] / [onDocumentSucceeded] let the UI show per-row progress.
/// Documents already flagged as uploaded are skipped (resume after app kill /
/// network failure).
class SubmitOnboardingDocumentsUseCase {
  const SubmitOnboardingDocumentsUseCase(this._repository);

  final DocumentOnboardingRepository _repository;

  Future<Either<Failure, Unit>> call({
    required Map<DocumentType, List<DocumentSideUpload>> documents,
    void Function(DocumentType type)? onDocumentStarted,
    void Function(DocumentType type)? onDocumentSucceeded,
  }) async {
    for (final type in DocumentType.values) {
      final alreadyUploaded = await _repository.isDocumentUploaded(type);
      if (alreadyUploaded) {
        onDocumentSucceeded?.call(type);
        continue;
      }

      final sides = documents[type];
      if (sides == null || sides.isEmpty) {
        return Left(
          ValidationFailure(
            'Missing images for ${type.name}. Please go back and upload them.',
          ),
        );
      }

      onDocumentStarted?.call(type);
      final uploadResult = await _repository.uploadDocument(
        type: type,
        sides: sides,
      );
      final uploadFailure = uploadResult.fold<Failure?>((f) => f, (_) => null);
      if (uploadFailure != null) return Left(uploadFailure);

      onDocumentSucceeded?.call(type);
    }

    final submitResult = await _repository.submitOnboarding();
    final submitFailure = submitResult.fold<Failure?>((f) => f, (_) => null);
    if (submitFailure != null) return Left(submitFailure);

    await _repository.markOnboardingCompleted();
    return const Right(unit);
  }
}
