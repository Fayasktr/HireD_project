import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_slot.dart';
import 'package:driver_app/features/onboardings/domain/entities/document_type.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_steps.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/document_onboarding_controller.dart';
import 'package:driver_app/features/onboardings/presentation/pages/consent_screen.dart';
import 'package:driver_app/features/onboardings/presentation/pages/document_upload_screen.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/cancel_onboarding_button.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import 'fakes.dart';

Future<void> _pumpScreen(WidgetTester tester, Widget screen) async {
  // Figma frame width; tall enough that nothing is hidden by the viewport.
  tester.view.physicalSize = const Size(390 * 3, 844 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(
    MaterialApp(theme: AppTheme.lightTheme, home: screen),
  );
  await tester.pump();
}

AppButton _ctaButton(WidgetTester tester) =>
    tester.widget<AppButton>(find.byType(AppButton));

Finder get _ctaFinder => find.byType(AppButton);

void main() {
  late DocumentOnboardingController controller;

  setUp(() {
    controller = controllerWith(
      FakeDocumentImageRepository(const Right(validImage)),
    );
  });

  group('DocumentUploadScreen', () {
    for (final type in DocumentType.values) {
      testWidgets('renders ${type.name} without layout errors', (tester) async {
        await _pumpScreen(
          tester,
          DocumentUploadScreen(type: type, controller: controller),
        );

        expect(tester.takeException(), isNull);
        expect(find.text('Upload Documents'), findsOneWidget);
        expect(find.byType(CancelOnboardingButton), findsOneWidget);
        expect(
          find.text(
            OnboardingStrings.stepLabel(
              type.step,
              AppDimensions.onboardingTotalSteps,
            ),
          ),
          findsOneWidget,
        );
        expect(find.text('Tap to upload'), findsNWidgets(type.sides.length));
        expect(_ctaButton(tester).enabled, isFalse);
      });
    }

    testWidgets('two-sided document enables Continue after both sides',
        (tester) async {
      await _pumpScreen(
        tester,
        DocumentUploadScreen(
          type: DocumentType.drivingLicence,
          controller: controller,
        ),
      );

      await _chooseGallery(tester, find.text('Front side'));
      expect(_ctaButton(tester).enabled, isFalse);

      await _chooseGallery(tester, find.text('Back side'));
      expect(_ctaButton(tester).enabled, isTrue);
    });

    testWidgets('single-sided document enables Continue after one pick',
        (tester) async {
      await _pumpScreen(
        tester,
        DocumentUploadScreen(type: DocumentType.pan, controller: controller),
      );

      await _chooseGallery(tester, find.text('PAN card (front)'));

      expect(_ctaButton(tester).enabled, isTrue);
    });

    testWidgets('shows an error snackbar when picking fails', (tester) async {
      final failing = controllerWith(
        FakeDocumentImageRepository(
          Left(const ValidationFailure('Only JPG or PNG images are supported')),
        ),
      );
      await _pumpScreen(
        tester,
        DocumentUploadScreen(type: DocumentType.pan, controller: failing),
      );

      await _chooseGallery(tester, find.text('PAN card (front)'));

      expect(find.text('Only JPG or PNG images are supported'), findsOneWidget);
      expect(_ctaButton(tester).enabled, isFalse);
    });

    testWidgets('Continue walks through every step to the consent screen',
        (tester) async {
      await _pumpScreen(
        tester,
        DocumentUploadScreen(
          type: DocumentType.drivingLicence,
          controller: controller,
        ),
      );

      DocumentType? type = DocumentType.drivingLicence;
      while (type != null) {
        for (final label in _slotLabels(type)) {
          await _chooseGallery(tester, find.text(label));
        }
        await tester.tap(find.byType(AppButton));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        type = type.next;
      }

      expect(find.text('Your consent'), findsOneWidget);
      expect(find.text('Before we submit'), findsOneWidget);
    });
  });

  group('ConsentScreen', () {
    testWidgets('renders without layout errors', (tester) async {
      await _pumpScreen(tester, ConsentScreen(controller: controller));

      expect(tester.takeException(), isNull);
      expect(find.text('Accept and submit'), findsOneWidget);
      expect(find.byType(CancelOnboardingButton), findsOneWidget);
      expect(
        find.text(
          OnboardingStrings.stepLabel(
            OnboardingSteps.consent,
            OnboardingSteps.total,
          ),
        ),
        findsOneWidget,
      );
      expect(_ctaButton(tester).enabled, isFalse);
    });

    testWidgets('Accept stays disabled until documents and consent are done',
        (tester) async {
      for (final type in DocumentType.values) {
        for (final side in type.sides) {
          await controller.pickImage(
            DocumentSlot(type, side),
            ImagePickSource.gallery,
          );
        }
      }
      await _pumpScreen(tester, ConsentScreen(controller: controller));
      expect(find.text('Ready'), findsNWidgets(DocumentType.values.length));
      expect(_ctaButton(tester).enabled, isFalse);

      await _tickConsent(tester);

      expect(_ctaButton(tester).enabled, isTrue);
    });

    testWidgets('Accept stays disabled when a document is missing',
        (tester) async {
      await _pumpScreen(tester, ConsentScreen(controller: controller));

      await _tickConsent(tester);

      expect(find.text('Missing'), findsNWidgets(DocumentType.values.length));
      expect(_ctaButton(tester).enabled, isFalse);
    });
  });
}

List<String> _slotLabels(DocumentType type) {
  switch (type) {
    case DocumentType.drivingLicence:
    case DocumentType.aadhaar:
      return ['Front side', 'Back side'];
    case DocumentType.pan:
      return ['PAN card (front)'];
    case DocumentType.policeClearance:
      return ['Certificate photo'];
  }
}

Future<void> _tickConsent(WidgetTester tester) async {
  final checkbox = find.textContaining('I understand how my documents');
  await tester.ensureVisible(checkbox);
  await tester.pump();
  await tester.tap(checkbox);
  await tester.pump();
}

Future<void> _chooseGallery(WidgetTester tester, Finder slot) async {
  await tester.tap(slot);
  await tester.pumpAndSettle();
  await tester.tap(find.text('Choose from gallery'));
  await tester.pumpAndSettle();
}
