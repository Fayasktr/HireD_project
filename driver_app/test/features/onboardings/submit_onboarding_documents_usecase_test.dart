import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_side_upload.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/usecases/submit_onboarding_documents_usecase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';

Map<DocumentType, List<DocumentSideUpload>> _allDocuments() {
  return {
    for (final type in DocumentType.values)
      type: [
        for (final side in type.sides)
          DocumentSideUpload(
            side: type.sides.length > 1 ? side : null,
            filePath: '/tmp/${type.name}_${side.name}.jpg',
            originalFileName: '${type.name}_${side.name}.jpg',
          ),
      ],
  };
}

void main() {
  late FakeDocumentOnboardingRepository repository;
  late SubmitOnboardingDocumentsUseCase useCase;

  setUp(() {
    repository = FakeDocumentOnboardingRepository();
    useCase = SubmitOnboardingDocumentsUseCase(repository);
  });

  test('uploads every document then submits and marks completed', () async {
    final started = <DocumentType>[];
    final succeeded = <DocumentType>[];

    final result = await useCase(
      documents: _allDocuments(),
      onDocumentStarted: started.add,
      onDocumentSucceeded: succeeded.add,
    );

    expect(result.isRight(), isTrue);
    expect(repository.uploadOrder, DocumentType.values);
    expect(started, DocumentType.values);
    expect(succeeded, DocumentType.values);
    expect(repository.submitCalled, isTrue);
    expect(repository.onboardingCompleted, isTrue);
  });

  test('skips documents already flagged as uploaded', () async {
    repository.uploaded.add(DocumentType.drivingLicence);
    repository.uploaded.add(DocumentType.aadhaar);

    final result = await useCase(documents: _allDocuments());

    expect(result.isRight(), isTrue);
    expect(
      repository.uploadOrder,
      [DocumentType.pan, DocumentType.policeClearance],
    );
  });

  test('stops on the first upload failure and does not submit', () async {
    repository.uploadResult = const Left(NetworkFailure());

    final result = await useCase(documents: _allDocuments());

    expect(result.getLeft().toNullable(), isA<NetworkFailure>());
    expect(repository.uploadOrder, [DocumentType.drivingLicence]);
    expect(repository.submitCalled, isFalse);
    expect(repository.onboardingCompleted, isFalse);
  });

  test('returns validation failure when images are missing for a document',
      () async {
    final documents = _allDocuments()..remove(DocumentType.pan);

    final result = await useCase(documents: documents);

    expect(result.getLeft().toNullable(), isA<ValidationFailure>());
    expect(repository.submitCalled, isFalse);
  });

  test('does not mark completed when submit fails', () async {
    repository.submitResult = const Left(ConflictFailure());

    final result = await useCase(documents: _allDocuments());

    expect(result.getLeft().toNullable(), isA<ConflictFailure>());
    expect(repository.submitCalled, isTrue);
    expect(repository.onboardingCompleted, isFalse);
  });
}
