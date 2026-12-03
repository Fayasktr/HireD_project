import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_image_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/profile/domain/entities/bank_rejected_field.dart';
import 'package:driver_app/features/profile/domain/entities/bank_verification_status.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_bank_details.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/bank_details_controller.dart';
import 'package:driver_app/features/profile/presentation/pages/bank_details_screen.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';
import '../../fixtures.dart';

class _FakeImageRepository implements DocumentImageRepository {
  @override
  Future<Either<Failure, PickedDocumentImage?>> pickImage(
    ImagePickSource source,
  ) async =>
      const Right(null);
}

BankDetailsController _buildController(FakeDriverProfileRepository repository) {
  return BankDetailsController(
    GetDriverBankDetails(repository),
    UpdateDriverBankDetails(repository),
    PickDocumentImageUseCase(_FakeImageRepository()),
  );
}

void main() {
  late FakeDriverProfileRepository repository;
  late BankDetailsController controller;

  setUp(() {
    repository = FakeDriverProfileRepository();
    controller = _buildController(repository);
  });

  tearDown(() => controller.dispose());

  Future<void> pumpScreen(WidgetTester tester) async {
    tester.view.physicalSize = const Size(390 * 3, 1200 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      MaterialApp(
        home: BankDetailsScreen(controller: controller),
      ),
    );
  }

  group('BankDetailsScreen', () {
    testWidgets('should show loading while bank details are loading',
        (tester) async {
      final gate = Completer<void>();
      repository.gate = () => gate.future;
      addTearDown(() {
        if (!gate.isCompleted) gate.complete();
      });

      await pumpScreen(tester);
      await tester.pump();

      expect(find.text(ProfileStrings.loadingLabel), findsOneWidget);
      expect(find.text(ProfileStrings.bankDetailsTitle), findsOneWidget);

      gate.complete();
      await tester.pumpAndSettle();
    });

    testWidgets(
        'should show read-only account details and hide Update CTA when bank is clean',
        (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.bankDetailsSubtitle), findsOneWidget);
      expect(find.text(ProfileStrings.bankInfoBanner), findsOneWidget);
      expect(find.text('Ravi Kumar'), findsOneWidget);
      expect(find.text('XXXXXXXX9012'), findsOneWidget);
      expect(find.text('SBIN0001234'), findsOneWidget);
      expect(find.text(ProfileStrings.bankPassbookUploadedBadge), findsOneWidget);
      expect(find.text(ProfileStrings.bankViewPassbookCta), findsOneWidget);
      // The update CTA button must NOT be shown when details are not rejected:
      expect(find.text(ProfileStrings.bankUpdateCta), findsNothing);
      expect(find.text(ProfileStrings.sectionPayoutAccount), findsNothing);
    });

    testWidgets('should show Update CTA and open edit form when bank is rejected',
        (tester) async {
      repository.bankResult = Right(
        sampleBankDetails(
          verificationStatus: BankVerificationStatus.rejected,
          rejectionReason: 'Invalid details',
        ),
      );
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.bankUpdateCta), findsOneWidget);

      await tester.tap(find.text(ProfileStrings.bankUpdateCta));
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.sectionPayoutAccount), findsOneWidget);
      expect(find.text(ProfileStrings.bankSaveAccountLabel), findsOneWidget);
      expect(find.text(ProfileStrings.sectionPassbook), findsOneWidget);
    });

    testWidgets('should show Update CTA when passbook document is rejected',
        (tester) async {
      repository.bankResult = Right(
        sampleBankDetails(
          rejectedFields: [BankRejectedField.passbook],
        ),
      );
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.bankUpdateCta), findsOneWidget);
    });

    testWidgets('should show Update CTA when passbookStatus is REJECTED',
        (tester) async {
      repository.bankResult = Right(
        sampleBankDetails(
          passbookStatus: 'REJECTED',
        ),
      );
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.bankUpdateCta), findsOneWidget);
    });

    testWidgets('should enable Save after valid account fields are entered in edit mode',
        (tester) async {
      repository.bankResult = Right(
        sampleBankDetails(
          verificationStatus: BankVerificationStatus.rejected,
        ),
      );
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      await tester.tap(find.text(ProfileStrings.bankUpdateCta));
      await tester.pumpAndSettle();

      final cta = tester.widget<AppButton>(find.byType(AppButton).last);
      expect(cta.enabled, isFalse);

      await tester.enterText(find.byType(TextFormField).at(0), 'Ravi Kumar');
      await tester.enterText(find.byType(TextFormField).at(1), '123456789012');
      await tester.enterText(find.byType(TextFormField).at(2), '123456789012');
      await tester.enterText(find.byType(TextFormField).at(3), 'SBIN0001234');
      await tester.pump();

      final enabled =
          tester.widget<AppButton>(find.byType(AppButton).last);
      expect(enabled.enabled, isTrue);
    });

    testWidgets('should show Not provided when passbook URL is missing',
        (tester) async {
      repository.bankResult = Right(sampleBankDetails(nullPassbook: true));

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.labelPassbookImage), findsOneWidget);
      expect(find.text(ProfileStrings.notProvided), findsOneWidget);
      expect(find.text(ProfileStrings.bankViewPassbookCta), findsNothing);
    });

    testWidgets('should open the add-bank form on 404', (tester) async {
      repository.bankResult = const Left(NotFoundFailure());

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.bankNotFoundBody), findsOneWidget);
      expect(find.text(ProfileStrings.labelAccountHolder), findsOneWidget);
      expect(find.text(ProfileStrings.bankSaveAccountLabel), findsOneWidget);
    });

    testWidgets('back from the add-bank form returns to the previous screen',
        (tester) async {
      repository.bankResult = const Left(NotFoundFailure());

      tester.view.physicalSize = const Size(390 * 3, 1200 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);

      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) => Scaffold(
              body: TextButton(
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => BankDetailsScreen(controller: controller),
                  ),
                ),
                child: const Text('open bank'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('open bank'));
      await tester.pumpAndSettle();
      expect(find.byType(BankDetailsScreen), findsOneWidget);
      expect(controller.isAdding, isTrue);

      // Add mode must not trap the driver — back leaves without saving.
      await tester.tap(find.byIcon(Icons.arrow_back));
      await tester.pumpAndSettle();

      expect(find.byType(BankDetailsScreen), findsNothing);
      expect(find.text('open bank'), findsOneWidget);
    });
  });
}
