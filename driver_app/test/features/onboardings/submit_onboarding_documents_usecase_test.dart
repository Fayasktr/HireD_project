import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/usecases/submit_onboarding_documents_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';

void main() {
  late FakeDocumentOnboardingRepository repository;
  late SubmitOnboardingDocumentsUseCase useCase;

  setUp(() {
    repository = FakeDocumentOnboardingRepository();
    useCase = SubmitOnboardingDocumentsUseCase(repository);
  });

  test('submits and marks completed without uploading anything', () async {
    final result = await useCase();

    expect(result.isRight(), isTrue);
    expect(repository.uploadOrder, isEmpty);
    expect(repository.submitCalled, isTrue);
    expect(repository.onboardingCompleted, isTrue);
  });

  test('does not mark completed when submit fails', () async {
    repository.submitResult = const Left(ConflictFailure());

    final result = await useCase();

    expect(result.getLeft().toNullable(), isA<ConflictFailure>());
    expect(repository.submitCalled, isTrue);
    expect(repository.onboardingCompleted, isFalse);
  });
}
