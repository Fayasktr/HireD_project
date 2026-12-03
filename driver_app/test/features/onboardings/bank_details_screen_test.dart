import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_image_repository.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/save_bank_details_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/bank_details_controller.dart';
import 'package:driver_app/features/onboardings/presentation/pages/bank_details_screen.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

class _FakeImageRepository implements DocumentImageRepository {
  _FakeImageRepository(this.result);

  Either<Failure, PickedDocumentImage?> result;

  @override
  Future<Either<Failure, PickedDocumentImage?>> pickImage(
    ImagePickSource source,
  ) async =>
      result;
}

class _FakeProfileRepository implements OnboardingProfileRepository {
  Either<Failure, Unit> saveResult = const Right(unit);
  bool bankSaved = false;

  @override
  Future<Either<Failure, Unit>> saveBankDetails(
    DriverBankDetails details,
  ) async {
    return saveResult.fold(Left.new, (_) {
      bankSaved = true;
      return const Right(unit);
    });
  }

  @override
  Future<bool> isBankDetailsSaved() async => bankSaved;

  @override
  Future<void> setBankDetailsSaved({required bool value}) async {
    bankSaved = value;
  }

  @override
  Future<Either<Failure, DriverBankAccount>> getBankDetails() =>
      Future.value(const Left(ServerFailure('unused')));

  @override
  Future<Either<Failure, PickedDocumentImage>> compressProfilePicture(
    PickedDocumentImage image,
  ) async =>
      Right(image);

  @override
  Future<Either<Failure, Unit>> uploadProfilePicture(
    PickedDocumentImage image,
  ) =>
      Future.value(const Right(unit));

  @override
  Future<bool> isProfilePictureUploaded() async => false;
  @override
  Future<void> setProfilePictureUploaded({required bool value}) async {}

  @override
  Future<String?> readDriverName() async => null;

    @override
  Future<Either<Failure, Unit>> saveResidentialAddress(
    DriverResidentialAddress address,
  ) async => const Right(unit);

  @override
  Future<Either<Failure, DriverResidentialAddress>> getResidentialAddress() async =>
      Left(const ServerFailure('not implemented'));
@override
  Future<Either<Failure, Unit>> saveVehicleDetails(
    DriverVehicleCapabilities capabilities,
  ) =>
      Future.value(const Right(unit));

  @override
  Future<Either<Failure, Unit>> saveOperatingLocation(
    OperatingLocation location,
  ) =>
      Future.value(const Right(unit));
}

const _validPassbook = PickedDocumentImage(
  path: '/tmp/passbook.jpg',
  name: 'passbook.jpg',
  sizeInBytes: 4096,
);

BankDetailsController _controllerWith({
  Either<Failure, PickedDocumentImage?>? pickResult,
  Either<Failure, Unit>? saveResult,
}) {
  final images = _FakeImageRepository(pickResult ?? const Right(_validPassbook));
  final profile = _FakeProfileRepository()
    ..saveResult = saveResult ?? const Right(unit);
  return BankDetailsController(
    PickDocumentImageUseCase(images),
    SaveBankDetailsUseCase(profile),
  );
}

Future<void> _pump(
  WidgetTester tester, {
  required BankDetailsController controller,
  VoidCallback? onSaveSuccess,
  VoidCallback? onSkip,
  bool allowBack = true,
}) async {
  tester.view.physicalSize = const Size(390 * 3, 1200 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.lightTheme,
      home: BankDetailsScreen(
        controller: controller,
        onSaveSuccess: onSaveSuccess,
        onSkip: onSkip,
        allowBack: allowBack,
      ),
    ),
  );
  await tester.pump();
}

AppButton _cta(WidgetTester tester) =>
    tester.widget<AppButton>(find.byType(AppButton).last);

Future<void> _chooseGallery(WidgetTester tester) async {
  final slot = find.text(OnboardingStrings.bankPassbookHint);
  await tester.ensureVisible(slot);
  await tester.pumpAndSettle();
  await tester.tap(slot);
  await tester.pumpAndSettle();
  await tester.tap(find.text(OnboardingStrings.chooseFromGallery));
  await tester.pumpAndSettle();
}

Future<void> _fillFields(WidgetTester tester) async {
  await tester.enterText(
    find.byType(TextFormField).at(0),
    'Ravi Kumar',
  );
  await tester.enterText(
    find.byType(TextFormField).at(1),
    '123456789012',
  );
  await tester.enterText(
    find.byType(TextFormField).at(2),
    '123456789012',
  );
  await tester.enterText(
    find.byType(TextFormField).at(3),
    'SBIN0001234',
  );
  await tester.pump();
}

void main() {
  testWidgets('renders title, DPDP copy, tips, and disabled Continue',
      (tester) async {
    final controller = _controllerWith();
    addTearDown(controller.dispose);

    await _pump(tester, controller: controller);

    expect(find.text(OnboardingStrings.bankTitle), findsOneWidget);
    expect(find.text(OnboardingStrings.bankWhyWeNeedThis), findsOneWidget);
    expect(find.text(OnboardingStrings.bankPassbookTips.first), findsOneWidget);
    expect(find.text('DPDP Compliant'), findsOneWidget);
    expect(
      find.text(
        OnboardingStrings.stepLabel(
          AppDimensions.onboardingTotalSteps,
          AppDimensions.onboardingTotalSteps,
        ),
      ),
      findsOneWidget,
    );
    expect(_cta(tester).enabled, isFalse);
  });

  testWidgets('account number fields disable interactive selection',
      (tester) async {
    final controller = _controllerWith();
    addTearDown(controller.dispose);

    await _pump(tester, controller: controller);

    // Holder, account, confirm, IFSC — account + confirm are indices 1 and 2.
    final editables = tester
        .widgetList<EditableText>(find.byType(EditableText))
        .toList();
    expect(editables, hasLength(4));
    for (final field in editables.skip(1).take(2)) {
      expect(field.enableInteractiveSelection, isFalse);
      expect(field.obscureText, isTrue);
    }
  });

  testWidgets('eye icon reveals and hides account number fields',
      (tester) async {
    final controller = _controllerWith();
    addTearDown(controller.dispose);

    await _pump(tester, controller: controller);

    expect(find.byIcon(Icons.visibility_outlined), findsNWidgets(2));

    await tester.tap(find.byIcon(Icons.visibility_outlined).first);
    await tester.pump();

    final accountField = tester
        .widgetList<EditableText>(find.byType(EditableText))
        .elementAt(1);
    expect(accountField.obscureText, isFalse);
    expect(find.byIcon(Icons.visibility_off_outlined), findsOneWidget);

    await tester.tap(find.byIcon(Icons.visibility_off_outlined));
    await tester.pump();

    final hiddenAgain = tester
        .widgetList<EditableText>(find.byType(EditableText))
        .elementAt(1);
    expect(hiddenAgain.obscureText, isTrue);
  });

  testWidgets('Continue stays disabled until passbook and fields are filled',
      (tester) async {
    final controller = _controllerWith(pickResult: const Right(null));
    addTearDown(controller.dispose);

    await _pump(tester, controller: controller);
    await _chooseGallery(tester);
    await _fillFields(tester);

    expect(_cta(tester).enabled, isFalse);
  });

  testWidgets('selecting passbook and filling fields enables Continue',
      (tester) async {
    final controller = _controllerWith();
    addTearDown(controller.dispose);

    await _pump(tester, controller: controller);
    await _chooseGallery(tester);
    await _fillFields(tester);

    expect(_cta(tester).enabled, isTrue);
  });

  testWidgets('successful save shows success and runs completion callback',
      (tester) async {
    final controller = _controllerWith();
    addTearDown(controller.dispose);
    var completed = false;

    await _pump(
      tester,
      controller: controller,
      onSaveSuccess: () => completed = true,
    );
    await _chooseGallery(tester);
    await _fillFields(tester);

    await tester.tap(find.text(OnboardingStrings.bankContinueLabel));
    await tester.pumpAndSettle();

    expect(completed, isTrue);
    expect(find.text(OnboardingStrings.bankSaveSuccessMessage), findsOneWidget);
  });

  testWidgets('Skip for now is always available and runs skip callback',
      (tester) async {
    final controller = _controllerWith();
    addTearDown(controller.dispose);
    var skipped = false;

    await _pump(
      tester,
      controller: controller,
      onSkip: () => skipped = true,
    );

    expect(find.text(OnboardingStrings.bankSkipLabel), findsOneWidget);
    // The optional note now lives in the hero subtitle, not a hint block.
    expect(find.text(OnboardingStrings.bankSkipHint), findsNothing);
    expect(find.text(OnboardingStrings.bankSubtitle), findsOneWidget);
    // Skip is an outlined secondary button, distinct from the background.
    final skipButton = tester.widget<AppButton>(
      find.ancestor(
        of: find.text(OnboardingStrings.bankSkipLabel),
        matching: find.byType(AppButton),
      ),
    );
    expect(skipButton.variant, AppButtonVariant.secondary);

    await tester.tap(find.text(OnboardingStrings.bankSkipLabel));
    await tester.pumpAndSettle();

    expect(skipped, isTrue);
  });

  testWidgets('passbook is labelled optional, not required', (tester) async {
    final controller = _controllerWith();
    addTearDown(controller.dispose);

    await _pump(tester, controller: controller);

    expect(find.text(OnboardingStrings.bankPassbookLabel), findsOneWidget);
    expect(find.text('(optional)'), findsOneWidget);
    // Only holder name, account number, confirm and IFSC keep the star.
    expect(find.text('*'), findsNWidgets(4));
  });

  testWidgets('allowBack:false hides the back button and blocks pop',
      (tester) async {
    final controller = _controllerWith();
    addTearDown(controller.dispose);

    await _pump(tester, controller: controller, allowBack: false);

    expect(find.byTooltip('Back'), findsNothing);
    final popScope = tester.widget<PopScope>(
      find.ancestor(
        of: find.byType(Scaffold),
        matching: find.byType(PopScope),
      ),
    );
    expect(popScope.canPop, isFalse);
  });

  testWidgets('mismatched account numbers keep Continue disabled',
      (tester) async {
    final controller = _controllerWith();
    addTearDown(controller.dispose);

    await _pump(tester, controller: controller);
    await _chooseGallery(tester);

    await tester.enterText(find.byType(TextFormField).at(0), 'Ravi');
    await tester.enterText(find.byType(TextFormField).at(1), '123456789012');
    await tester.enterText(find.byType(TextFormField).at(2), '999999999999');
    await tester.enterText(find.byType(TextFormField).at(3), 'SBIN0001234');
    await tester.pump();

    expect(_cta(tester).enabled, isFalse);
  });
}
