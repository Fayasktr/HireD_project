import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_side_upload.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:fpdart/fpdart.dart';

/// Contract for driver document onboarding API + local onboarding flags.
abstract class DocumentOnboardingRepository {
  /// Compresses and uploads every side of [type], then marks the document flag.
  Future<Either<Failure, Unit>> uploadDocument({
    required DocumentType type,
    required List<DocumentSideUpload> sides,
  });

  /// Submits the completed checklist for admin review.
  Future<Either<Failure, Unit>> submitOnboarding();

  Future<bool> isDocumentUploaded(DocumentType type);

  Future<bool> isOnboardingCompleted();

  /// Clears the onboarding token and sets the completed flag after submit.
  Future<void> markOnboardingCompleted();
}
