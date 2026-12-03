import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_onboarding_repository.dart';
import 'package:fpdart/fpdart.dart';

/// Submits onboarding for review once every document is already uploaded.
///
/// Documents are uploaded one by one from each document screen, so by the
/// time this runs there is nothing left to upload — only `POST /submit`.
class SubmitOnboardingDocumentsUseCase {
  const SubmitOnboardingDocumentsUseCase(this._repository);

  final DocumentOnboardingRepository _repository;

  Future<Either<Failure, Unit>> call() async {
    final submitResult = await _repository.submitOnboarding();
    final submitFailure = submitResult.fold<Failure?>((f) => f, (_) => null);
    if (submitFailure != null) return Left(submitFailure);

    await _repository.markOnboardingCompleted();
    return const Right(unit);
  }
}
