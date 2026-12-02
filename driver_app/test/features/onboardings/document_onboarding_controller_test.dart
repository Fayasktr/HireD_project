import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_slot.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_upload_phase.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';

void main() {
  late FakeDocumentImageRepository repository;

  setUp(() {
    repository = FakeDocumentImageRepository(const Right(validImage));
  });

  const front = DocumentSlot(DocumentType.drivingLicence, DocumentSide.front);
  const back = DocumentSlot(DocumentType.drivingLicence, DocumentSide.back);

  test('stores the picked image and notifies listeners', () async {
    final controller = controllerWith(repository);
    var notifications = 0;
    controller.addListener(() => notifications++);

    final failure = await controller.pickImage(front, ImagePickSource.gallery);

    expect(failure, isNull);
    expect(controller.imageFor(front), validImage);
    expect(controller.isPicking(front), isFalse);
    expect(notifications, 2); // picking started + finished
  });

  test('a two-sided document needs both sides', () async {
    final controller = controllerWith(repository);

    await controller.pickImage(front, ImagePickSource.gallery);
    expect(controller.isComplete(DocumentType.drivingLicence), isFalse);

    await controller.pickImage(back, ImagePickSource.gallery);
    expect(controller.isComplete(DocumentType.drivingLicence), isTrue);
  });

  test('a single-sided document needs only the front', () async {
    final controller = controllerWith(repository);

    await controller.pickImage(
      const DocumentSlot(DocumentType.pan, DocumentSide.front),
      ImagePickSource.camera,
    );

    expect(controller.isComplete(DocumentType.pan), isTrue);
    expect(controller.allDocumentsComplete, isFalse);
  });

  test('returns the failure and keeps the previous image', () async {
    final controller = controllerWith(repository);
    await controller.pickImage(front, ImagePickSource.gallery);

    repository.result = const Left(PermissionFailure('denied'));
    final failure = await controller.pickImage(front, ImagePickSource.camera);

    expect(failure, isA<PermissionFailure>());
    expect(controller.imageFor(front), validImage);
  });

  test('cancelling leaves the slot untouched', () async {
    repository.result = const Right(null);
    final controller = controllerWith(repository);

    final failure = await controller.pickImage(front, ImagePickSource.camera);

    expect(failure, isNull);
    expect(controller.imageFor(front), isNull);
  });

  test('removeImage clears the slot', () async {
    final controller = controllerWith(repository);
    await controller.pickImage(front, ImagePickSource.gallery);

    controller.removeImage(front);

    expect(controller.imageFor(front), isNull);
  });

  test('allDocumentsComplete once every side is uploaded', () async {
    final controller = controllerWith(repository);

    for (final type in DocumentType.values) {
      for (final side in type.sides) {
        await controller.pickImage(
          DocumentSlot(type, side),
          ImagePickSource.gallery,
        );
      }
    }

    expect(controller.allDocumentsComplete, isTrue);
  });

  test('consent toggles', () {
    final controller = controllerWith(repository);

    controller.setConsentAccepted(true);

    expect(controller.consentAccepted, isTrue);
  });

  test('Continue stays disabled until every required side is selected', () async {
    final controller = controllerWith(repository);

    expect(controller.isComplete(DocumentType.aadhaar), isFalse);
    expect(controller.hasAllSidesSelected(DocumentType.aadhaar), isFalse);

    await controller.pickImage(
      const DocumentSlot(DocumentType.aadhaar, DocumentSide.front),
      ImagePickSource.gallery,
    );
    expect(controller.isComplete(DocumentType.aadhaar), isFalse);

    await controller.pickImage(
      const DocumentSlot(DocumentType.aadhaar, DocumentSide.back),
      ImagePickSource.gallery,
    );
    expect(controller.isComplete(DocumentType.aadhaar), isTrue);
  });

  test('nextIncompleteAfter skips already complete documents', () async {
    final controller = controllerWith(repository);

    for (final side in DocumentType.aadhaar.sides) {
      await controller.pickImage(
        DocumentSlot(DocumentType.aadhaar, side),
        ImagePickSource.gallery,
      );
    }
    for (final side in DocumentType.pan.sides) {
      await controller.pickImage(
        DocumentSlot(DocumentType.pan, side),
        ImagePickSource.gallery,
      );
    }

    expect(
      controller.nextIncompleteAfter(DocumentType.drivingLicence),
      DocumentType.policeClearance,
    );
    expect(controller.nextIncompleteAfter(DocumentType.pan), DocumentType.policeClearance);
    expect(controller.nextIncompleteAfter(DocumentType.policeClearance), isNull);
  });

  test('uploadCurrentDocument uploads only that document', () async {
    final onboarding = FakeDocumentOnboardingRepository();
    final controller = controllerWith(
      repository,
      onboardingRepository: onboarding,
    );

    await controller.pickImage(front, ImagePickSource.gallery);
    await controller.pickImage(back, ImagePickSource.gallery);

    final failure =
        await controller.uploadCurrentDocument(DocumentType.drivingLicence);

    expect(failure, isNull);
    expect(onboarding.uploadOrder, [DocumentType.drivingLicence]);
    expect(
      controller.phaseFor(DocumentType.drivingLicence),
      DocumentUploadPhase.uploaded,
    );
    expect(onboarding.submitCalled, isFalse);
  });

  test('upload failure marks the document failed and does not submit',
      () async {
    final onboarding = FakeDocumentOnboardingRepository(
      uploadResult: const Left(NetworkFailure()),
    );
    final controller = controllerWith(
      repository,
      onboardingRepository: onboarding,
    );

    await controller.pickImage(front, ImagePickSource.gallery);
    await controller.pickImage(back, ImagePickSource.gallery);

    final failure =
        await controller.uploadCurrentDocument(DocumentType.drivingLicence);

    expect(failure, isA<NetworkFailure>());
    expect(
      controller.phaseFor(DocumentType.drivingLicence),
      DocumentUploadPhase.failed,
    );
    expect(onboarding.submitCalled, isFalse);
  });

  test('re-picking a side of an uploaded document resets its phase',
      () async {
    final onboarding = FakeDocumentOnboardingRepository();
    final controller = controllerWith(
      repository,
      onboardingRepository: onboarding,
    );

    await controller.pickImage(front, ImagePickSource.gallery);
    await controller.pickImage(back, ImagePickSource.gallery);
    await controller.uploadCurrentDocument(DocumentType.drivingLicence);
    expect(
      controller.phaseFor(DocumentType.drivingLicence),
      DocumentUploadPhase.uploaded,
    );

    await controller.pickImage(front, ImagePickSource.camera);

    expect(
      controller.phaseFor(DocumentType.drivingLicence),
      DocumentUploadPhase.idle,
    );
  });

  test('submitForReview requires every document uploaded first', () async {
    final onboarding = FakeDocumentOnboardingRepository();
    final controller = controllerWith(
      repository,
      onboardingRepository: onboarding,
    );

    final failure = await controller.submitForReview();

    expect(failure, isA<ValidationFailure>());
    expect(onboarding.submitCalled, isFalse);
  });

  test('submitForReview submits once all documents are uploaded', () async {
    final onboarding = FakeDocumentOnboardingRepository();
    final controller = controllerWith(
      repository,
      onboardingRepository: onboarding,
    );

    for (final type in DocumentType.values) {
      for (final side in type.sides) {
        await controller.pickImage(
          DocumentSlot(type, side),
          ImagePickSource.gallery,
        );
      }
      await controller.uploadCurrentDocument(type);
    }

    final failure = await controller.submitForReview();

    expect(failure, isNull);
    expect(onboarding.submitCalled, isTrue);
    expect(onboarding.onboardingCompleted, isTrue);
    expect(onboarding.uploadOrder, DocumentType.values);
  });

  test('does not notify after dispose', () async {
    final controller = controllerWith(repository);
    final pending = controller.pickImage(front, ImagePickSource.gallery);

    controller.dispose();

    await expectLater(pending, completes);
  });
}
