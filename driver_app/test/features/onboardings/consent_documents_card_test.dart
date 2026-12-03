import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_slot.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/consent_documents_card.dart';
import 'package:driver_app/shared/widgets/check_badge.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';

Future<void> _seedAllDocuments(WidgetTester tester) async {
  final controller = controllerWith(
    FakeDocumentImageRepository(const Right(validImage)),
  );
  for (final type in DocumentType.values) {
    for (final side in type.sides) {
      await controller.pickImage(
        DocumentSlot(type, side),
        ImagePickSource.gallery,
      );
    }
  }
  addTearDown(controller.dispose);

  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(
        body: ConsentDocumentsCard(controller: controller),
      ),
    ),
  );
}

void main() {
  testWidgets('ready documents show Ready label without green CheckBadge',
      (tester) async {
    await _seedAllDocuments(tester);

    expect(find.text(OnboardingStrings.documentReady), findsNWidgets(4));
    expect(find.byType(CheckBadge), findsNothing);
    expect(find.byIcon(Icons.upload_outlined), findsNWidgets(4));
  });

  testWidgets('failed document shows Failed label and close icon',
      (tester) async {
    final onboarding = FakeDocumentOnboardingRepository(
      uploadResult: const Left(NetworkFailure('Failed to create upload URL')),
    );
    final controller = controllerWith(
      FakeDocumentImageRepository(const Right(validImage)),
      onboardingRepository: onboarding,
    );
    addTearDown(controller.dispose);

    for (final type in DocumentType.values) {
      for (final side in type.sides) {
        await controller.pickImage(
          DocumentSlot(type, side),
          ImagePickSource.gallery,
        );
      }
    }
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: ConsentDocumentsCard(controller: controller),
        ),
      ),
    );

    final failure = await controller
        .uploadCurrentDocument(DocumentType.drivingLicence);
    expect(failure, isNotNull);
    await tester.pump();

    expect(find.text(OnboardingStrings.documentUploadFailed), findsWidgets);
    expect(find.byIcon(Icons.close_rounded), findsWidgets);
    expect(find.text(OnboardingStrings.documentReady), findsWidgets);
    expect(find.byIcon(Icons.upload_outlined), findsWidgets);
  });

  testWidgets('uploaded document shows green CheckBadge', (tester) async {
    final onboarding = FakeDocumentOnboardingRepository();
    final controller = controllerWith(
      FakeDocumentImageRepository(const Right(validImage)),
      onboardingRepository: onboarding,
    );
    addTearDown(controller.dispose);

    for (final type in DocumentType.values) {
      for (final side in type.sides) {
        await controller.pickImage(
          DocumentSlot(type, side),
          ImagePickSource.gallery,
        );
      }
    }
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: ConsentDocumentsCard(controller: controller),
        ),
      ),
    );

    for (final type in DocumentType.values) {
      final failure = await controller.uploadCurrentDocument(type);
      expect(failure, isNull);
    }
    await tester.pump();

    expect(find.text(OnboardingStrings.documentUploaded), findsNWidgets(4));
    expect(find.byType(CheckBadge), findsNWidgets(4));
    expect(find.byIcon(Icons.upload_outlined), findsNothing);
    expect(find.byIcon(Icons.close_rounded), findsNothing);
  });
}
