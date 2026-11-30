import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document.dart';
import 'package:driver_app/features/profile/domain/entities/driver_document_side.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents_by_type.dart';
import 'package:driver_app/features/profile/domain/usecases/upload_driver_document.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_documents_controller.dart';
import 'package:driver_app/features/profile/presentation/pages/view_document_screen.dart';
import 'package:driver_app/shared/widgets/primary_bottom_bar.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../../onboardings/fakes.dart';
import '../../fakes.dart';

void main() {
  late FakeDriverProfileRepository repository;
  late ProfileDocumentsController controller;
  late FakeDocumentImageRepository images;

  setUp(() {
    repository = FakeDriverProfileRepository();
    images = FakeDocumentImageRepository(const Right(validImage));
    controller = ProfileDocumentsController(
      getDocuments: GetDriverDocuments(repository),
      getDocumentsByType: GetDriverDocumentsByType(repository),
    );
  });

  tearDown(() => controller.dispose());

  Future<void> pumpView(
    WidgetTester tester, {
    required DriverDocumentType type,
    required bool updateMode,
  }) async {
    tester.view.physicalSize = const Size(800, 1600);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      MaterialApp(
        home: updateMode
            ? ViewDocumentScreen.update(
                controller: controller,
                documentType: type,
                uploadDocument: UploadDriverDocument(repository),
                pickImage: PickDocumentImageUseCase(images),
              )
            : ViewDocumentScreen.view(
                controller: controller,
                documentType: type,
              ),
      ),
    );
  }

  Future<void> pickFromGallery(WidgetTester tester) async {
    final uploadFinder = find.text(ProfileStrings.documentUploadCta);
    await tester.ensureVisible(uploadFinder);
    await tester.tap(uploadFinder);
    await tester.pumpAndSettle();
    await tester.tap(find.text(OnboardingStrings.chooseFromGallery));
    await tester.pumpAndSettle();
  }

  group('ViewDocumentScreen.view', () {
    testWidgets('shows view title and side labels for approved PAN',
        (tester) async {
      repository.documentsByTypeResult = const Right([
        DriverDocument(
          documentType: DriverDocumentType.pan,
          side: DriverDocumentSide.single,
          status: DocumentChecklistStatus.approved,
          contentType: 'application/pdf',
          viewUrl: 'https://signed.example/pan.pdf',
        ),
      ]);

      await pumpView(
        tester,
        type: DriverDocumentType.pan,
        updateMode: false,
      );
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.viewDocumentTitle), findsOneWidget);
      expect(find.text(ProfileStrings.documentViewFile), findsOneWidget);
      expect(find.text('Current'), findsNothing);
      expect(find.byType(PrimaryBottomBar), findsNothing);
    });

    testWidgets('shows empty placeholder when side is missing', (tester) async {
      repository.documentsByTypeResult = const Right([
        DriverDocument(
          documentType: DriverDocumentType.pan,
          side: DriverDocumentSide.single,
          status: DocumentChecklistStatus.missing,
        ),
      ]);

      await pumpView(
        tester,
        type: DriverDocumentType.pan,
        updateMode: false,
      );
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.documentEmptyPlaceholder), findsOneWidget);
      expect(find.text(ProfileStrings.documentViewFile), findsNothing);
    });

    testWidgets('shows error state when by-type load fails', (tester) async {
      repository.documentsByTypeResult = const Left(ServerFailure('boom'));

      await pumpView(
        tester,
        type: DriverDocumentType.pan,
        updateMode: false,
      );
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.errorTitle), findsOneWidget);
      expect(find.text(ProfileStrings.retry), findsOneWidget);
    });
  });

  group('ViewDocumentScreen.update', () {
    testWidgets('shows update chrome and requires photo before submit',
        (tester) async {
      repository.documentsByTypeResult = const Right([
        DriverDocument(
          documentType: DriverDocumentType.pcc,
          side: DriverDocumentSide.single,
          status: DocumentChecklistStatus.rejected,
          rejectionReason: 'Blurry image',
        ),
      ]);

      await pumpView(
        tester,
        type: DriverDocumentType.pcc,
        updateMode: true,
      );
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.updateDocumentTitle), findsOneWidget);
      expect(
        find.text(ProfileStrings.documentRejectionReasonTitle),
        findsOneWidget,
      );
      expect(find.text('Blurry image'), findsOneWidget);
      expect(find.text(DocumentChecklistStatus.rejected.label), findsOneWidget);
      expect(find.text(ProfileStrings.documentUploadCta), findsOneWidget);
      expect(find.text(ProfileStrings.documentSubmitUpdateCta), findsOneWidget);

      final bar = tester.widget<PrimaryBottomBar>(find.byType(PrimaryBottomBar));
      expect(bar.enabled, isFalse);
    });

    testWidgets('shows a rejection reason card under each rejected side',
        (tester) async {
      const longReason =
          'Merged enhancements to the Admin Panel including document '
          'verification workflow updates and clearer feedback for drivers.';
      repository.documentsByTypeResult = const Right([
        DriverDocument(
          documentType: DriverDocumentType.aadhaar,
          side: DriverDocumentSide.front,
          status: DocumentChecklistStatus.rejected,
          rejectionReason: longReason,
        ),
        DriverDocument(
          documentType: DriverDocumentType.aadhaar,
          side: DriverDocumentSide.back,
          status: DocumentChecklistStatus.rejected,
          rejectionReason: 'Cropped edges',
        ),
      ]);

      await pumpView(
        tester,
        type: DriverDocumentType.aadhaar,
        updateMode: true,
      );
      await tester.pumpAndSettle();

      expect(
        find.text(ProfileStrings.documentRejectionReasonTitle),
        findsNWidgets(2),
      );
      expect(find.text(longReason), findsOneWidget);
      expect(find.text('Cropped edges'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('only rejected side requires upload when other side approved',
        (tester) async {
      repository.documentsByTypeResult = const Right([
        DriverDocument(
          documentType: DriverDocumentType.aadhaar,
          side: DriverDocumentSide.front,
          status: DocumentChecklistStatus.rejected,
          rejectionReason: 'Unreadable',
        ),
        DriverDocument(
          documentType: DriverDocumentType.aadhaar,
          side: DriverDocumentSide.back,
          status: DocumentChecklistStatus.approved,
          contentType: 'application/pdf',
          viewUrl: 'https://signed.example/aadhaar-back.pdf',
        ),
      ]);

      await pumpView(
        tester,
        type: DriverDocumentType.aadhaar,
        updateMode: true,
      );
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.documentUploadCta), findsOneWidget);
      expect(find.text(ProfileStrings.documentViewBack), findsOneWidget);
      expect(find.text(ProfileStrings.documentFrontSide), findsOneWidget);
      expect(find.text(ProfileStrings.documentBackSide), findsOneWidget);
      expect(
        find.text(ProfileStrings.documentRejectionReasonTitle),
        findsOneWidget,
      );
      expect(find.text('Unreadable'), findsOneWidget);
    });

    testWidgets('pick then submit uploads and pops', (tester) async {
      repository.documentsByTypeResult = const Right([
        DriverDocument(
          documentType: DriverDocumentType.pcc,
          side: DriverDocumentSide.single,
          status: DocumentChecklistStatus.missing,
        ),
      ]);
      repository.documentsResult = const Right([
        DriverDocument(
          documentType: DriverDocumentType.pcc,
          side: DriverDocumentSide.single,
          status: DocumentChecklistStatus.pendingReview,
          viewUrl: 'https://signed.example/pcc.jpg',
        ),
      ]);

      await pumpView(
        tester,
        type: DriverDocumentType.pcc,
        updateMode: true,
      );
      await tester.pumpAndSettle();

      await pickFromGallery(tester);

      final bar = tester.widget<PrimaryBottomBar>(find.byType(PrimaryBottomBar));
      expect(bar.enabled, isTrue);

      await tester.ensureVisible(find.text(ProfileStrings.documentSubmitUpdateCta));
      await tester.tap(find.text(ProfileStrings.documentSubmitUpdateCta));
      await tester.pumpAndSettle();

      expect(repository.uploadDocumentCalls, 1);
      expect(repository.lastDocumentType, DriverDocumentType.pcc);
      expect(repository.lastUploadedDocumentSide, DriverDocumentSide.single);
      expect(find.byType(ViewDocumentScreen), findsNothing);
    });

    testWidgets('shows snackbar when upload fails', (tester) async {
      repository.documentsByTypeResult = const Right([
        DriverDocument(
          documentType: DriverDocumentType.pcc,
          side: DriverDocumentSide.single,
          status: DocumentChecklistStatus.rejected,
        ),
      ]);
      repository.uploadDocumentResult = const Left(ServerFailure('upload failed'));

      await pumpView(
        tester,
        type: DriverDocumentType.pcc,
        updateMode: true,
      );
      await tester.pumpAndSettle();

      await pickFromGallery(tester);

      await tester.ensureVisible(find.text(ProfileStrings.documentSubmitUpdateCta));
      await tester.tap(find.text(ProfileStrings.documentSubmitUpdateCta));
      await tester.pumpAndSettle();

      expect(find.text('upload failed'), findsOneWidget);
      expect(find.byType(ViewDocumentScreen), findsOneWidget);
    });
  });
}
