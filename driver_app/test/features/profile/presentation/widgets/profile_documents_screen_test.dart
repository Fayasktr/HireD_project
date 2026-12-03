import 'dart:async';

import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_documents_by_type.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_documents_controller.dart';
import 'package:driver_app/features/profile/presentation/pages/driver_documents_screen.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';
import '../../fixtures.dart';

void main() {
  late FakeDriverProfileRepository repository;
  late ProfileDocumentsController controller;

  setUp(() {
    repository = FakeDriverProfileRepository();
    controller = ProfileDocumentsController(
      getDocuments: GetDriverDocuments(repository),
      getDocumentsByType: GetDriverDocumentsByType(repository),
    );
  });

  tearDown(() => controller.dispose());

  Future<void> pumpScreen(WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        // Must use app theme: FilledButton minimumSize is Size.fromHeight
        // (infinite width), which previously broke document-card Rows.
        theme: AppTheme.lightTheme,
        home: DriverDocumentsScreen(controller: controller),
      ),
    );
  }

  group('DriverDocumentsScreen', () {
    testWidgets('should show loading label while documents are loading',
        (tester) async {
      final gate = Completer<void>();
      repository.gate = () => gate.future;
      addTearDown(() {
        if (!gate.isCompleted) gate.complete();
      });

      await pumpScreen(tester);
      await tester.pump();

      expect(find.text(ProfileStrings.loadingLabel), findsOneWidget);
      expect(find.text(ProfileStrings.documentsTitle), findsOneWidget);

      gate.complete();
      await tester.pumpAndSettle();
    });

    testWidgets('should show grouped document cards when load succeeds',
        (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.documentsSubtitle), findsOneWidget);
      expect(find.text('PAN Card'), findsOneWidget);
      expect(find.text('Aadhaar Card'), findsOneWidget);
      expect(find.text('Driving Licence'), findsOneWidget);
      expect(find.text('Police Clearance'), findsOneWidget);
      expect(find.text(DocumentChecklistStatus.missing.label), findsOneWidget);
      expect(find.text(DocumentChecklistStatus.rejected.label), findsOneWidget);
      expect(find.text(ProfileStrings.documentsUpdateCta), findsWidgets);
      expect(find.text(ProfileStrings.documentsViewCta), findsWidgets);
      expect(find.text(ProfileStrings.documentsVerificationStatus), findsOneWidget);
    });

    testWidgets('should show rejection reason for rejected documents',
        (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.textContaining('Blurry image'), findsOneWidget);
    });

    testWidgets('should show no-internet state with retry when offline',
        (tester) async {
      repository.documentsResult = const Left(NetworkFailure('offline'));

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.errorNoInternetTitle), findsOneWidget);
      expect(find.text(ProfileStrings.errorNoInternetBody), findsOneWidget);
      expect(find.text(ProfileStrings.retry), findsOneWidget);
    });

    testWidgets('should show error state with retry when server fails',
        (tester) async {
      repository.documentsResult = const Left(ServerFailure('boom'));

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.errorTitle), findsOneWidget);
      expect(find.text(ProfileStrings.retry), findsOneWidget);
    });

    testWidgets('should show unauthorized state when session is expired',
        (tester) async {
      repository.documentsResult = const Left(UnauthorizedFailure());

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.unauthorizedTitle), findsOneWidget);
    });

    testWidgets('should load again when retry is tapped after network failure',
        (tester) async {
      repository.documentsResult = const Left(NetworkFailure());
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      repository.documentsResult = Right(sampleDocuments());
      await tester.tap(find.text(ProfileStrings.retry));
      await tester.pumpAndSettle();

      expect(repository.documentsCalls, greaterThanOrEqualTo(2));
      expect(find.text('PAN Card'), findsOneWidget);
    });

    testWidgets('should expose pull-to-refresh when loaded', (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.byType(RefreshIndicator), findsOneWidget);
    });

    testWidgets('shows Update for missing/rejected and View otherwise',
        (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.widgetWithText(AppButton, 'Update'), findsNWidgets(2));
      expect(find.widgetWithText(AppButton, 'View'), findsNWidgets(2));
    });

    testWidgets('opens update screen when Update is tapped', (tester) async {
      repository.documentsByTypeResult = Right([
        sampleDocuments().firstWhere(
          (d) => d.documentType == DriverDocumentType.pcc,
        ),
      ]);

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      await tester.tap(find.widgetWithText(AppButton, 'Update').first);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.updateDocumentTitle), findsOneWidget);
    });

    testWidgets('opens view screen when View is tapped', (tester) async {
      repository.documentsByTypeResult = Right([
        sampleDocuments().firstWhere(
          (d) => d.documentType == DriverDocumentType.pan,
        ),
      ]);

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      await tester.tap(find.widgetWithText(AppButton, 'View').first);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.viewDocumentTitle), findsOneWidget);
    });
  });
}
